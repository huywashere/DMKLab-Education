package com.example.learning.platform.library;

import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.storage.CloudinaryDocumentSource;
import com.example.learning.platform.storage.CloudinaryDocumentSource.StoredDocument;
import com.example.learning.platform.storage.StorageProperties;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.io.InputStream;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Thư viện tài liệu công khai: mọi tệp PDF/.txt/.md/.docx trên Cloudinary, gộp theo cuốn sách để học sinh đọc.
 * Nằm dưới /api/v1/public/** (không cần đăng nhập). Tên, loại, môn, lớp của sách có sẵn lấy từ library-catalog.json.
 */
@Slf4j
@RestController
public class DocumentLibraryController {

    // Ngắn để tệp admin vừa tải lên sớm hiện ra; mỗi lượt làm mới tốn 2 lệnh Admin API của Cloudinary.
    static final Duration CACHE_TTL = Duration.ofMinutes(2);
    static final String OTHER = "Tài liệu khác";
    private static final List<String> CATEGORY_ORDER = List.of("Sách giáo khoa", "Chuyên đề học tập", "Sách khoa học tiếng Anh", OTHER);
    private static final Pattern NUMBERED = Pattern.compile("(?i)^dmklab-doc-(\\d+)$");
    private static final int PREVIEW_CHARS = 220;

    /** Một phần (một tệp) của cuốn sách. format: pdf đọc ngay trong trang; loại khác thì tải về. */
    public record Part(String id, String format, String fileUrl, long bytes, boolean readByTutor) {
    }

    public record Book(String id, String title, String category, String subject, Integer grade, String coverUrl,
                       long bytes, String preview, boolean readByTutor, List<Part> parts) {
    }

    record CatalogEntry(int from, int to, String title, String category, String subject, Integer grade) {
    }

    record KnowledgeInfo(String title, String filename, int charCount, String firstChunk) {
    }

    private record Snapshot(Instant at, List<Book> books) {
    }

    private final CloudinaryDocumentSource source;
    private final StorageProperties storage;
    private final JdbcTemplate jdbc;
    private final List<CatalogEntry> catalog;
    Clock clock = Clock.systemUTC();
    // shortcut: bộ nhớ đệm riêng mỗi tiến trình, đủ cho vài máy chủ; nhiều máy hơn thì chuyển sang Redis.
    private volatile Snapshot cache;

    public DocumentLibraryController(CloudinaryDocumentSource source, StorageProperties storage, JdbcTemplate jdbc,
                                     ObjectMapper objectMapper) throws IOException {
        this.source = source;
        this.storage = storage;
        this.jdbc = jdbc;
        this.catalog = loadCatalog(objectMapper);
    }

    static List<CatalogEntry> loadCatalog(ObjectMapper objectMapper) throws IOException {
        try (InputStream in = new ClassPathResource("library-catalog.json").getInputStream()) {
            return objectMapper.readValue(in, new TypeReference<List<CatalogEntry>>() { });
        }
    }

    @GetMapping("/api/v1/public/library")
    public ResponseEntity<ApiResponse<List<Book>>> list() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(1, TimeUnit.MINUTES).cachePublic())
                .body(ApiResponse.success(books()));
    }

    List<Book> books() {
        Snapshot s = cache;
        if (s != null && s.at().plus(CACHE_TTL).isAfter(clock.instant())) return s.books();
        if (!source.isEnabled()) return List.of();
        try {
            List<Book> fresh = build(source.listDocuments(4), catalog, knowledgeByRef(), uploadedNames(),
                    storage.getCloudinary().getCloudName());
            cache = new Snapshot(clock.instant(), fresh);
            return fresh;
        } catch (RuntimeException e) {
            // Cloudinary lỗi tạm thời: giữ danh sách cũ còn hơn trang trống.
            log.warn("[LIBRARY] Không lấy được danh sách tài liệu từ Cloudinary: {}", e.getMessage());
            return s != null ? s.books() : List.of();
        }
    }

    private Map<String, KnowledgeInfo> knowledgeByRef() {
        Map<String, KnowledgeInfo> out = new HashMap<>();
        jdbc.query("""
                SELECT d.source_ref, d.title, d.original_filename, d.char_count, c.content
                FROM knowledge_documents d
                LEFT JOIN knowledge_chunks c ON c.document_id = d.id AND c.chunk_index = 0
                WHERE d.source_type = 'STORAGE' AND d.source_ref IS NOT NULL
                """, rs -> {
            out.put(rs.getString(1), new KnowledgeInfo(rs.getString(2), rs.getString(3), rs.getInt(4), rs.getString(5)));
        });
        return out;
    }

    /** Tên gốc (giữ dấu tiếng Việt) của tệp admin tải qua tab Media, theo storage_key. */
    private Map<String, String> uploadedNames() {
        Map<String, String> out = new HashMap<>();
        jdbc.query("SELECT storage_key, original_filename FROM media_assets WHERE category = 'DOCUMENT'",
                rs -> { out.put(rs.getString(1), rs.getString(2)); });
        return out;
    }

    static List<Book> build(List<StoredDocument> docs, List<CatalogEntry> catalog, Map<String, KnowledgeInfo> knowledge,
                            Map<String, String> uploadedNames, String cloud) {
        // Tệp cùng một mục danh mục gộp thành một cuốn; tệp ngoài danh mục là một cuốn riêng.
        Map<Object, List<StoredDocument>> groups = new LinkedHashMap<>();
        Map<Object, CatalogEntry> entryOf = new HashMap<>();
        docs.stream().sorted(Comparator.comparing(StoredDocument::publicId)).forEach(d -> {
            CatalogEntry e = find(catalog, d.publicId());
            Object key = e != null ? e : d.ref();
            if (e != null) entryOf.put(key, e);
            groups.computeIfAbsent(key, k -> new ArrayList<>()).add(d);
        });

        List<Book> books = new ArrayList<>();
        groups.forEach((key, files) -> {
            CatalogEntry e = entryOf.get(key);
            List<Part> parts = files.stream().map(d -> {
                KnowledgeInfo k = knowledge.get(d.ref());
                return new Part(d.publicId(), extension(d.filename()), d.url(), d.bytes(), k != null && k.charCount() > 0);
            }).toList();
            StoredDocument first = files.get(0);
            String title = e != null ? e.title() : otherTitle(first, knowledge.get(first.ref()), uploadedNames);
            String preview = files.stream().map(d -> knowledge.get(d.ref()))
                    .filter(k -> k != null && k.charCount() > 0).findFirst()
                    .map(k -> preview(k.firstChunk())).orElse(null);
            String cover = "image".equals(first.resourceType())
                    ? "https://res.cloudinary.com/" + cloud + "/image/upload/pg_1,w_320,c_limit,f_jpg,q_auto/" + first.publicId() + ".jpg"
                    : null;
            books.add(new Book(first.publicId(), title,
                    e != null ? e.category() : OTHER, e != null ? e.subject() : null, e != null ? e.grade() : null,
                    cover, parts.stream().mapToLong(Part::bytes).sum(), preview,
                    parts.stream().anyMatch(Part::readByTutor), parts));
        });
        books.sort(Comparator.comparingInt((Book b) -> CATEGORY_ORDER.indexOf(b.category()))
                .thenComparing(b -> b.subject() == null ? "" : b.subject())
                .thenComparingInt(b -> b.grade() == null ? 99 : b.grade())
                .thenComparing(Book::title));
        return books;
    }

    private static CatalogEntry find(List<CatalogEntry> catalog, String publicId) {
        Matcher m = NUMBERED.matcher(publicId.substring(publicId.lastIndexOf('/') + 1));
        if (!m.matches()) return null;
        int n = Integer.parseInt(m.group(1));
        return catalog.stream().filter(e -> n >= e.from() && n <= e.to()).findFirst().orElse(null);
    }

    /** Tệp ngoài danh mục: tên admin đặt trong Kho tri thức, rồi tên gốc lúc tải lên, rồi tên tệp trên Cloudinary. */
    private static String otherTitle(StoredDocument d, KnowledgeInfo k, Map<String, String> uploadedNames) {
        if (k != null && k.charCount() > 0 && k.title() != null && !k.title().equals(k.filename())) return k.title();
        boolean image = "image".equals(d.resourceType());
        String uploaded = uploadedNames.get(d.resourceType() + "/upload/" + d.publicId() + (image ? "." + extension(d.filename()) : ""));
        return uploaded != null ? stripExtension(uploaded) : readableName(d.publicId());
    }

    /** "dmklab-doc-0068" thành "Tài liệu 0068"; tên khác bỏ thư mục, mã UUID đầu tên, đuôi tệp và gạch nối. */
    static String readableName(String publicId) {
        String name = stripExtension(publicId.substring(publicId.lastIndexOf('/') + 1))
                .replaceFirst("(?i)^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}_", "");
        if (name.matches("(?i)dmklab-doc-\\d+")) return "Tài liệu " + name.substring(name.lastIndexOf('-') + 1);
        return name.replaceAll("[-_]+", " ").trim();
    }

    static String preview(String text) {
        if (text == null) return null;
        String t = text.replaceAll("\\s+", " ").trim();
        return t.length() <= PREVIEW_CHARS ? t : t.substring(0, PREVIEW_CHARS).replaceAll("\\s\\S*$", "") + "…";
    }

    private static String extension(String filename) {
        int dot = filename.lastIndexOf('.');
        return dot < 0 ? "" : filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private static String stripExtension(String name) {
        int dot = name.lastIndexOf('.');
        return dot > 0 && name.length() - dot <= 5 ? name.substring(0, dot) : name;
    }
}
