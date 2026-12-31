"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, FileText, Search, Sparkles, X } from "@/components/icons";
import { api, type LibraryDocument } from "@/lib/api";
import fallbackLibrary from "@/data/library-fallback.json";

const PAGE = 24;
const ALL = "Tất cả";
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const CATEGORY_TONE: Record<string, string> = {
  "Sách giáo khoa": "bg-blue-50 text-blue-800 ring-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:ring-blue-900",
  "Chuyên đề học tập": "bg-violet-50 text-violet-800 ring-violet-200 dark:bg-violet-950 dark:text-violet-200 dark:ring-violet-900",
  "Sách khoa học tiếng Anh": "bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:ring-amber-900",
};
const toneOf = (category: string) =>
  CATEGORY_TONE[category] ?? "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700";

/** Hàng nút lọc; nút đang chọn có aria-pressed để trình đọc màn hình biết. */
function FilterRow({ label, options, value, onChange }: { label: string; options: [string, number][]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</span>
      {options.map(([name, count]) => (
        <button
          key={name}
          type="button"
          aria-pressed={value === name}
          onClick={() => onChange(name)}
          className="h-9 rounded-full border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 aria-pressed:border-[#0B2147] aria-pressed:bg-[#0B2147] aria-pressed:text-white dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:aria-pressed:border-white dark:aria-pressed:bg-white dark:aria-pressed:text-slate-900"
        >
          {name} <span className="opacity-60">{count}</span>
        </button>
      ))}
    </div>
  );
}

const countBy = (books: LibraryDocument[], key: (b: LibraryDocument) => string | null): [string, number][] => {
  const counts = new Map<string, number>();
  books.forEach((b) => { const k = key(b); if (k) counts.set(k, (counts.get(k) ?? 0) + 1); });
  return [[ALL, books.length], ...counts.entries()];
};

/** Thư viện tài liệu: mọi sách đã tải lên Cloudinary, chia theo loại và môn; học sinh đọc ngay trên web (không cần đăng nhập). */
export function CloudLibrary({ onAskTutor }: { onAskTutor?: (book: LibraryDocument) => void }) {
  // Hiện danh mục đã xuất bản ngay; bản mới hơn được lấy từ API đệm ở nền.
  const [books, setBooks] = useState<LibraryDocument[]>(fallbackLibrary);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);
  const [subject, setSubject] = useState(ALL);
  const [shown, setShown] = useState(PAGE);
  const [reading, setReading] = useState<LibraryDocument | null>(null);
  const [part, setPart] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let alive = true;
    api.getLibraryDocuments()
      .then((d) => {
        if (!alive) return;
        setBooks(d);
        // Ô tìm kiếm trên thanh điều hướng mở thẳng một cuốn bằng /books?sach=<id>.
        const id = new URLSearchParams(window.location.search).get("sach");
        const hit = id ? d.find((b) => b.id === id) : undefined;
        if (hit) setReading(hit);
      })
      .catch((e) => { if (alive) { setBooks([]); setError(e instanceof Error ? e.message : "Không tải được thư viện."); } });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!reading) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setReading(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [reading]);

  const inCategory = useMemo(() => (books ?? []).filter((b) => category === ALL || b.category === category), [books, category]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inCategory.filter((b) =>
      (subject === ALL || b.subject === subject) &&
      (!q || b.title.toLowerCase().includes(q) || b.preview?.toLowerCase().includes(q)));
  }, [inCategory, subject, query]);

  const open = (b: LibraryDocument) => {
    const first = b.parts[0];
    if (first.format !== "pdf" && b.parts.length === 1) {
      window.open(first.fileUrl, "_blank", "noopener,noreferrer"); // Word và tệp khác không đọc được trong trang.
      return;
    }
    setPart(0);
    setReading(b);
  };
  const current = reading?.parts[part];
  const resetPaging = () => setShown(PAGE);

  return (
    <section aria-labelledby="library-heading" className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#5146C9] dark:text-[#B4ACF7]">Tủ sách</p>
          <h2 id="library-heading" className="mt-1 text-2xl sm:text-3xl font-bold tracking-[-0.015em] text-[#1D2540] dark:text-white">Thư viện tài liệu</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {books === null
              ? "Đang tải tài liệu…"
              : `${books.length} cuốn sách (${books.reduce((n, b) => n + b.parts.length, 0)} tệp). Bấm vào sách để đọc ngay trên trang.`}
          </p>
        </div>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Tìm sách</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); resetPaging(); }}
            placeholder="Tìm theo tên sách…"
            className="h-11 w-full rounded-full border border-slate-200 bg-white pl-9 pr-4 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </label>
      </div>

      {books && books.length > 0 && (
        <div className="mt-5 space-y-3">
          <FilterRow label="Loại sách" options={countBy(books, (b) => b.category)} value={category}
            onChange={(v) => { setCategory(v); setSubject(ALL); resetPaging(); }} />
          <FilterRow label="Môn" options={countBy(inCategory, (b) => b.subject)} value={subject}
            onChange={(v) => { setSubject(v); resetPaging(); }} />
        </div>
      )}

      {error && <p role="alert" className="mt-6 text-sm font-medium text-rose-600">{error}</p>}
      {books && filtered.length === 0 && !error && (
        <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">{books.length ? "Không có sách nào khớp bộ lọc." : "Chưa có tài liệu nào."}</p>
      )}

      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {books === null &&
          Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" aria-hidden="true" />
          ))}
        {filtered.slice(0, shown).map((b) => (
          <li key={b.id}>
            <button
              type="button"
              onClick={() => open(b)}
              aria-label={`Đọc ${b.title}`}
              className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="relative block aspect-[3/4] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                {b.coverUrl ? (
                  // Ảnh bìa là trang 1 của PDF do Cloudinary tạo; ảnh ngoài nên dùng <img> thường.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.coverUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top transition group-hover:scale-[1.02]" />
                ) : (
                  <FileText className="absolute inset-0 m-auto h-10 w-10 text-slate-400" aria-hidden="true" />
                )}
                {b.readByTutor && (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-xs font-semibold text-[#0B7A5F] shadow-sm">
                    <Sparkles className="h-3 w-3" aria-hidden="true" /> Gia sư AI đã đọc
                  </span>
                )}
              </span>
              <span className="flex flex-1 flex-col gap-1.5 p-3">
                <span className={`self-start rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${toneOf(b.category)}`}>{b.category}</span>
                <span className="text-sm font-semibold leading-snug text-slate-900 dark:text-white">{b.title}</span>
                <span className="mt-auto pt-1 text-xs text-slate-500 dark:text-slate-400">
                  {[b.subject, b.grade ? `Lớp ${b.grade}` : null, `${b.parts.length} phần`, mb(b.bytes)].filter(Boolean).join(" · ")}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {filtered.length > shown && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE)}
            className="h-11 rounded-full border border-slate-300 px-6 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
          >
            Xem thêm ({filtered.length - shown} cuốn)
          </button>
        </div>
      )}

      {reading && current && (
        <div role="dialog" aria-modal="true" aria-label={`Đọc ${reading.title}`} className="fixed inset-0 z-[60] flex flex-col bg-slate-950/80 p-2 sm:p-6">
          <div className="flex flex-col gap-2 rounded-t-2xl bg-white px-4 py-3 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <div className="mr-auto min-w-0">
                <p className="truncate font-semibold text-slate-900 dark:text-white">{reading.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{[reading.category, reading.subject, reading.grade ? `Lớp ${reading.grade}` : null].filter(Boolean).join(" · ")}</p>
              </div>
              {onAskTutor && (
                <button
                  type="button"
                  onClick={() => onAskTutor(reading)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0B2147] px-4 text-xs font-semibold text-white hover:bg-[#13306a]"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" /> Hỏi gia sư AI
                </button>
              )}
              <a
                href={current.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-300 px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" /> Mở tab mới
              </a>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setReading(null)}
                aria-label="Đóng"
                className="grid h-10 w-10 place-items-center rounded-full hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {reading.parts.length > 1 && (
              <div role="tablist" aria-label="Các phần của sách" className="flex gap-1.5 overflow-x-auto pb-1">
                {reading.parts.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={i === part}
                    onClick={() => setPart(i)}
                    className="h-8 shrink-0 rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-700 aria-selected:border-[#0B2147] aria-selected:bg-[#0B2147] aria-selected:text-white dark:border-slate-700 dark:text-slate-200"
                  >
                    Phần {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
          {current.format === "pdf" ? (
            <iframe key={current.id} src={current.fileUrl} title={`${reading.title}, phần ${part + 1}`} className="w-full flex-1 rounded-b-2xl bg-white" />
          ) : (
            <div className="grid flex-1 place-items-center rounded-b-2xl bg-white p-6 text-center dark:bg-slate-900">
              <a href={current.fileUrl} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#0B2147] px-5 py-3 text-sm font-semibold text-white">
                Tải về tệp {current.format.toUpperCase()} để đọc
              </a>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
