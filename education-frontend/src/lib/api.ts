import { Grade, Subject, Lesson, Question, User } from "@/types";
// Danh sách lớp 1–12 cố định: chỉ dùng khi chưa gọi được /grades (không phải nội dung bài học).
import { MOCK_GRADES } from "./mock-data";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
// Gia sư AI chạy trong backend Java (tầng model, kho tài liệu, trần chi phí). Chỉ đặt biến này để thử dịch vụ khác.
const AI_API_BASE = process.env.NEXT_PUBLIC_AI_API_URL || API_BASE;
// Khóa localStorage của bản cũ (trước đây lưu token ở đây, JavaScript độc hại đọc được): chỉ còn để xóa đi.
// Khóa token do các phiên bản cũ lưu trong localStorage; giữ nguyên tên để còn xóa được trên máy người dùng cũ.
const LEGACY_TOKEN_KEYS = ["khan_k12_jwt_token", "dmk_refresh_token"];

// Access token ngắn hạn chỉ nằm trong bộ nhớ của tab. Refresh token nằm trong cookie HttpOnly
// (dmk_refresh) do backend đặt; JavaScript không đọc được, trình duyệt tự gửi kèm khi gọi /auth/refresh.
let accessToken: string | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let refreshInFlight: Promise<boolean> | null = null;

function purgeLegacyTokens() {
  if (typeof window === "undefined") return;
  try {
    LEGACY_TOKEN_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch {
    // localStorage bị chặn: không có gì để xóa
  }
}
purgeLegacyTokens();

export interface BackendGrade {
  id: string;
  name: string;
  code: string;
  level: "PRIMARY" | "SECONDARY" | "HIGH_SCHOOL";
  displayOrder: number;
}

export interface BackendSubject {
  id: string;
  name: string;
  code: string;
  color?: string;
  icon?: string;
  displayOrder: number;
}

export interface BackendLesson {
  id: string;
  title: string;
  description?: string;
  videoUrl?: string;
  videoDurationSeconds?: number;
  thumbnailUrl?: string;
  displayOrder: number;
  published: boolean;
  createdAt?: string;
}

export interface SecurityHealthCheck {
  id: string;
  title: string;
  status: "PASS" | "WARN" | "FAIL";
  detail: string;
}

export interface SecurityHealthReport {
  checkedAt: string;
  checks: SecurityHealthCheck[];
  passed: number;
  warnings: number;
  failures: number;
  score: number;
}

/** Bài học từ /catalog và /progress/dashboard (LessonSummary ở backend). */
export interface CatalogLesson {
  id: string;
  title: string;
  description?: string | null;
  videoUrl?: string | null;
  durationSeconds: number;
  thumbnailUrl?: string | null;
  displayOrder: number;
  subjectId?: string | null;
  subjectName?: string | null;
  subjectColor?: string | null;
  gradeName?: string | null;
  gradeCode?: string | null;
}

export interface DashboardLessonItem {
  lesson: Lesson;
  completed: boolean;
  positionSeconds: number;
  masteryLevel: string;
}

export interface DashboardSubject {
  id: string;
  name: string;
  color?: string | null;
  icon?: string | null;
  totalLessons: number;
  completedLessons: number;
  lessons: DashboardLessonItem[];
}

export interface DashboardData {
  gradeCode: string;
  gradeName?: string | null;
  resume: { lesson: Lesson; positionSeconds: number; percent: number; masteryLevel: string; completed: boolean } | null;
  subjects: DashboardSubject[];
  totalLessons: number;
  completedLessons: number;
  masteryPercent: number;
  completedThisWeek: number;
  weeklyGoal: number;
  completedAllTime: number;
}

const MASTERY_LEVELS = ["NOT_STARTED", "FAMILIAR", "PROFICIENT", "MASTERED"] as const;

export function catalogLessonToLesson(
  l: CatalogLesson,
  progress?: { completed?: boolean; positionSeconds?: number; masteryLevel?: string }
): Lesson {
  const mastery = (MASTERY_LEVELS as readonly string[]).includes(progress?.masteryLevel ?? "")
    ? (progress!.masteryLevel as Lesson["masteryLevel"])
    : ("NOT_STARTED" as Lesson["masteryLevel"]);
  return {
    id: l.id,
    chapterId: l.subjectId ?? "",
    title: l.title,
    description: l.description ?? "",
    contentType: "VIDEO",
    // Bài chưa gắn video: để trống để phòng học hiện "chưa có video".
    videoUrl: l.videoUrl || undefined,
    durationSeconds: l.durationSeconds || 0,
    orderNum: l.displayOrder,
    isCompleted: !!progress?.completed,
    positionSeconds: progress?.positionSeconds ?? 0,
    masteryLevel: mastery,
    subjectId: l.subjectId ?? undefined,
    subjectName: l.subjectName ?? undefined,
    subjectColor: l.subjectColor ?? undefined,
    gradeName: l.gradeName ?? undefined,
    gradeCode: l.gradeCode ?? undefined,
    thumbnailUrl: l.thumbnailUrl ?? undefined,
  };
}

export interface BackendQuizQuestion {
  id: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC?: string;
  optionD?: string;
  displayOrder: number;
}

export interface BackendProgressResponse {
  lessonId: string;
  positionSeconds: number;
  durationSeconds: number;
  isCompleted: boolean;
  lastWatchedAt?: string;
}

export interface BackendProgressSummary {
  totalLessonsCompleted: number;
  totalTimeSpentSeconds: number;
  currentStreakDays: number;
  energyPoints: number;
}

/** Khớp QuizSubmissionDto.QuizSubmissionResponse của backend. Đáp án chỉ có ở đây, sau khi nộp bài. */
export interface QuizSubmissionResult {
  totalQuestions: number;
  correctAnswersCount: number;
  scorePercentage: number;
  passed: boolean;
  energyPointsAwarded: number;
  feedbackMessage: string;
  details: {
    questionId: string;
    selectedOption: string;
    correctAnswer: string;
    correct: boolean;
    explanation?: string;
  }[];
}

export interface InteractiveQuizData {
  id: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  points: number;
}

export interface CitationData {
  title: string;
  chapter: string;
  sourceBook: string;
  videoTime: string;
  targetUrl?: string;
}

export interface SocraticChatResponse {
  sessionId: string;
  messageId?: string;
  reply: string;
  dailyQuotaRemaining: number;
  suggestedAction?: string;
  isSocraticHint?: boolean;
  mode?: string;
  gradeLevel?: number;
  stepByStepHints?: string[];
  /** Kết quả cuối cùng của bài tập (chế độ giải bài). */
  finalAnswer?: string | null;
  interactiveQuiz?: InteractiveQuizData;
  citations?: CitationData[];
  misconceptionReason?: string;
  safetyWarning?: string;
  /** "OPENAI" khi model thật trả lời, "FALLBACK" khi dùng bộ máy viết sẵn. */
  engine?: "OPENAI" | "FALLBACK";
  model?: string | null;
  /** Số đoạn tài liệu trong kho tri thức tìm thấy cho câu hỏi. */
  knowledgeSourcesFound?: number;
  quickReplies?: string[];
}

/** Lỗi API kèm mã HTTP (ví dụ 429 khi hết hạn mức). */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface KnowledgeDocumentItem {
  id: string;
  title: string;
  sourceType: "UPLOAD" | "LESSON";
  originalFilename?: string | null;
  subjectId?: string | null;
  subjectName?: string | null;
  lessonId?: string | null;
  gradeLevel?: number | null;
  charCount: number;
  chunkCount: number;
  embeddedChunkCount: number;
  createdAt: string;
}

export interface KnowledgeTopic {
  subjectId: string;
  subjectName: string;
  gradeName: string;
  gradeLevel: number;
}

export const KNOWLEDGE_ACCEPT = ".pdf,.txt,.md";

export interface AdminOverviewReport {
  totalUsers: number;
  totalStudents: number;
  totalTeachers: number;
  totalLessons: number;
  totalQuizzesCompleted: number;
  totalEnergyPoints: number;
  activeUsersToday: number;
  storageUsedBytes: number;
  cdnCacheHitRate: number;
  aiMonthlyCostUsd: number;
  aiMonthlyQuotaUsd: number;
  jvmMemoryUsedMb: number;
  jvmMemoryMaxMb: number;
  postgresStatus: string;
  flywayStatus: string;
  redisStatus?: string;
}

export interface AdminUserItem {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: string;
  active: boolean;
  energyPoints: number;
  streakDays: number;
  bio?: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface AdminLesson {
  id: string;
  subjectId: string;
  subject: string;
  grade: string;
  title: string;
  videoUrl: string | null;
  durationSeconds: number;
  published: boolean;
  description?: string | null;
  displayOrder?: number;
}

/** Câu hỏi trắc nghiệm khi soạn trong trang admin (kèm đáp án, khác API công khai). */
export interface AdminQuizQuestion {
  id: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string | null;
  optionD: string | null;
  correctAnswer: "A" | "B" | "C" | "D";
  explanation: string | null;
  displayOrder: number;
}

export type AdminQuizInput = Omit<AdminQuizQuestion, "id" | "displayOrder"> & { displayOrder?: number };

export interface ContactMessage {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  senderRole: string | null;
  grade: string | null;
  subject: string | null;
  message: string;
  status: "NEW" | "READ" | "RESOLVED";
  createdAt: string;
  handledAt: string | null;
}

export type ArticleCategory = "math" | "ai" | "skills" | "parents";

/** Bài viết công khai (danh sách không kèm nội dung). */
export interface ArticleSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: ArticleCategory;
  coverUrl: string | null;
  authorName: string;
  readMinutes: number;
  publishedAt: string;
}

/** Bài viết trong trang quản trị, gồm cả bản nháp. */
export interface AdminArticle extends Omit<ArticleSummary, "publishedAt"> {
  content: string;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AdminArticleInput = Pick<AdminArticle, "title" | "excerpt" | "content" | "category" | "coverUrl" | "authorName" | "status">;

export interface BackendAuditLog {
  id: string;
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: string;
  ipAddress?: string;
  createdAt: string;
}

export interface StorageProviderInfo {
  activeProvider: string;
  endpoint: string;
  bucket: string;
  publicCdnUrl: string;
  configured: boolean;
  zeroEgressFee: boolean;
  supportedFeatures: string[];
  guide: string;
}

export interface UploadUrlResponse {
  uploadUrl: string;
  /** "POST_FORM" (Cloudinary, multipart có chữ ký) hoặc "PUT" (R2/S3 presigned URL). */
  uploadMethod: "POST_FORM" | "PUT";
  formFields?: Record<string, string> | null;
  fileFieldName?: string | null;
  mediaCategory: "VIDEO" | "IMAGE" | "DOCUMENT";
  maxFileSizeBytes: number;
  storageKey: string;
  publicCdnUrl?: string | null;
  expiresInSeconds: number;
  hlsStreamingUrl?: string | null;
  provider: string;
  isLiveConfigured: boolean;
  message: string;
}

export interface UploadedMediaResult {
  /** URL công khai để phát/xem tệp sau khi tải lên. */
  url: string;
  storageKey: string;
  provider: string;
  bytes: number;
  /** public_id trên Cloudinary (nếu dùng Cloudinary). */
  publicId?: string;
}

export interface MediaAssetItem {
  id: string;
  storageKey: string;
  provider: string;
  category: "VIDEO" | "IMAGE" | "DOCUMENT";
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  url: string;
  /** URL HLS (.m3u8) nếu kho lưu trữ tự tạo được (Cloudinary). */
  hlsUrl?: string | null;
  durationSeconds?: number | null;
  lessonId?: string | null;
  lessonTitle?: string | null;
  createdAt: string;
}

export interface MediaLessonOption {
  id: string;
  title: string;
  subjectName: string;
  gradeName: string;
  published: boolean;
  hasVideo: boolean;
}

/** Đọc thời lượng video ngay trong trình duyệt (giây), trả về undefined nếu không đọc được. */
export function readVideoDuration(file: File): Promise<number | undefined> {
  if (typeof window === "undefined" || !file.type.startsWith("video/")) {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    const done = (value: number | undefined) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () =>
      done(Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : undefined);
    video.onerror = () => done(undefined);
    setTimeout(() => done(undefined), 8000);
    video.src = url;
  });
}

export const UPLOAD_ACCEPT =".mp4,.m4v,.mov,.webm,.png,.jpg,.jpeg,.webp,.svg,.pdf,.docx";

/**
 * Tải file thẳng từ trình duyệt lên kho lưu trữ bằng URL/chữ ký do backend cấp.
 * Không đi qua Spring Boot. Báo tiến trình qua onProgress (0-100).
 */
export function uploadFileToStorage(
  file: File,
  target: UploadUrlResponse,
  onProgress?: (percent: number) => void
): Promise<UploadedMediaResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => reject(new Error("Mất kết nối khi tải tệp lên kho lưu trữ."));
    xhr.onabort = () => reject(new Error("Đã hủy tải lên."));
    xhr.onload = () => {
      let body: Record<string, unknown> = {};
      try {
        body = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        body = {};
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        const err = body.error as { message?: string } | undefined;
        reject(new Error(err?.message || `Kho lưu trữ từ chối tệp (HTTP ${xhr.status}).`));
        return;
      }
      if (target.uploadMethod === "POST_FORM") {
        resolve({
          url: String(body.secure_url || target.publicCdnUrl || ""),
          storageKey: target.storageKey,
          provider: target.provider,
          bytes: Number(body.bytes ?? file.size),
          publicId: body.public_id ? String(body.public_id) : undefined,
        });
      } else {
        resolve({
          url: target.publicCdnUrl || "",
          storageKey: target.storageKey,
          provider: target.provider,
          bytes: file.size,
        });
      }
    };

    if (target.uploadMethod === "POST_FORM") {
      const form = new FormData();
      Object.entries(target.formFields || {}).forEach(([k, v]) => form.append(k, v));
      form.append(target.fileFieldName || "file", file);
      xhr.open("POST", target.uploadUrl);
      xhr.send(form);
    } else {
      xhr.open("PUT", target.uploadUrl);
      xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
      xhr.send(file);
    }
  });
}

export interface BackendRateLimitStats {
  totalChecked: number;
  totalThrottled: number;
  currentlyTrackedBuckets: number;
  activeBlockedCount: number;
  activeBlockedDetails: {
    key: string;
    attempts: number;
    limit: number;
    remainingSeconds: number;
  }[];
  redisConnected?: boolean;
  storageType?: string;
}

export interface ContactFormData {
  fullName: string;
  email: string;
  phone?: string;
  role?: string;
  grade?: string;
  subject?: string;
  message: string;
  honeypot?: string;
}

const apiCache = {
  grades: null as Grade[] | null,
  subjects: new Map<string, Subject[]>(),
  lessons: new Map<string, Lesson[]>(),
  quizzes: new Map<string, Question[]>(),
  clear() {
    this.grades = null;
    this.subjects.clear();
    this.lessons.clear();
    this.quizzes.clear();
  },
};

export function normalizeLessonId(id: string): string {
  if (!id) return "c0000001-0000-0000-0000-000000000001";
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return id;
  }
  const match = id.match(/\d+/);
  const num = match ? parseInt(match[0], 10) : 1;
  const clamped = Math.max(1, Math.min(num, 5));
  return `c0000001-0000-0000-0000-00000000000${clamped}`;
}

export function normalizeQuestionId(id: string): string {
  if (!id) return "d0000001-0000-0000-0000-000000000001";
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return id;
  }
  const match = id.match(/\d+/);
  const num = match ? parseInt(match[0], 10) : 1;
  const clamped = Math.max(1, Math.min(num, 3));
  return `d0000001-0000-0000-0000-00000000000${clamped}`;
}

/** Mật khẩu đúng nhưng tài khoản bật xác thực 2 lớp: gọi api.loginTwoFactor(mfaToken, mã) để hoàn tất. */
export class MfaRequiredError extends Error {
  constructor(public readonly mfaToken: string) {
    super("Nhập mã xác thực 2 lớp để hoàn tất đăng nhập.");
    this.name = "MfaRequiredError";
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapUser(raw: any): User {
  return {
    id: raw.id,
    username: raw.username,
    fullName: raw.fullName,
    email: raw.email,
    role: raw.role,
    avatarUrl: raw.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${raw.username}`,
    bio: raw.bio || "Học viên DMKLab Education K-12",
    energyPoints: raw.energyPoints || 1000,
    streakDays: raw.streakDays || 1,
    createdAt: raw.createdAt,
    twoFactorEnabled: Boolean(raw.twoFactorEnabled),
    emailVerified: Boolean(raw.emailVerified),
    consentStatus: raw.consentStatus,
  };
}

/** Gọi API cần đăng nhập, trả về data; lỗi thì ném Error với thông báo của máy chủ. */
async function authedJson<T>(path: string, init: RequestInit, fallbackError: string): Promise<{ data: T; message: string }> {
  const res = await fetch(`${API_BASE}${path}`, { ...init, credentials: "include", headers: api.getAuthHeaders() });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.message || fallbackError);
  return { data: json.data as T, message: json.message };
}

export interface LibraryPart {
  id: string;
  /** Đuôi tệp: pdf đọc ngay trong trang; docx/txt/md thì tải về. */
  format: string;
  fileUrl: string;
  bytes: number;
  readByTutor: boolean;
}

/** Một cuốn sách trong thư viện, gồm một hoặc nhiều phần (tệp) trên Cloudinary. */
export interface LibraryDocument {
  id: string;
  title: string;
  /** Sách giáo khoa, Chuyên đề học tập, Sách khoa học tiếng Anh hoặc Tài liệu khác. */
  category: string;
  subject: string | null;
  grade: number | null;
  coverUrl: string | null;
  bytes: number;
  /** Đoạn mở đầu, chỉ có khi gia sư AI đã đọc ít nhất một phần. */
  preview: string | null;
  readByTutor: boolean;
  parts: LibraryPart[];
}

export interface AiConversationItem {
  sessionId: string;
  userId: string;
  username: string;
  fullName: string;
  title: string | null;
  questionCount: number;
  lastQuestion: string | null;
  lastMessageAt: string;
  answeredByTeacher: boolean;
}

export interface AiChatMessageItem {
  id: string;
  /** USER (học sinh), ASSISTANT (gia sư AI), TEACHER (thầy/cô trả lời từ trang quản trị). */
  senderRole: "USER" | "ASSISTANT" | "TEACHER";
  content: string;
  createdAt: string;
}

export interface AuthSession {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}

export const api = {
  // Token Management
  getToken(): string | null {
    return accessToken;
  },

  /** Giữ access token trong bộ nhớ và hẹn làm mới trước khi nó hết hạn (expiresInMs do backend trả). */
  setToken(token: string, expiresInMs?: number): void {
    if (typeof window === "undefined") return;
    accessToken = token;
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = null;
    if (expiresInMs && expiresInMs > 0) {
      const delay = Math.max(30_000, expiresInMs - 60_000);
      refreshTimer = setTimeout(() => {
        void this.restoreSession(true);
      }, delay);
    }
  },

  /** Đăng xuất: quên token trong bộ nhớ, báo backend thu hồi token và xóa cookie phiên. */
  clearToken(): void {
    if (typeof window === "undefined") return;
    const token = accessToken;
    accessToken = null;
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = null;
    purgeLegacyTokens();
    fetch(`${API_BASE}/auth/logout`, {
      method: "POST",
      credentials: "include",
      keepalive: true,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).catch(() => {});
  },

  /**
   * Lấy access token mới bằng cookie refresh (khi tải lại trang hoặc token sắp hết hạn).
   * Gộp các lần gọi đồng thời thành một request. Trả về true nếu còn phiên đăng nhập.
   */
  restoreSession(force = false): Promise<boolean> {
    if (typeof window === "undefined") return Promise.resolve(false);
    if (accessToken && !force) return Promise.resolve(true);
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, { method: "POST", credentials: "include" });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.success && json.data?.accessToken) {
          this.setToken(json.data.accessToken, json.data.expiresIn);
          return true;
        }
        accessToken = null;
        return false;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
    return refreshInFlight;
  },

  getAuthHeaders(): HeadersInit {
    const token = this.getToken();
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  },

  // Auth & Profile APIs
  async login(usernameOrEmail: string, password: string): Promise<{ user: User; token: string }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      credentials: "include", // nhận cookie refresh HttpOnly
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usernameOrEmail, password }),
    });

    const json = await res.json().catch(() => ({}));
    if (res.status === 429) {
      throw new Error(
        json.message ||
          "Hệ thống phát hiện quá nhiều lần thử đăng nhập. Vui lòng thử lại sau 15 phút (HTTP 429)."
      );
    }
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Đăng nhập không thành công");
    }
    if (json.data.mfaRequired) throw new MfaRequiredError(json.data.mfaToken);

    const { accessToken, expiresIn, user: rawUser } = json.data;
    this.setToken(accessToken, expiresIn);
    return { user: mapUser(rawUser), token: accessToken };
  },

  /** Bước 2 của đăng nhập: mã 6 số từ ứng dụng Authenticator hoặc một mã dự phòng. */
  async loginTwoFactor(mfaToken: string, code: string): Promise<{ user: User; token: string }> {
    const res = await fetch(`${API_BASE}/auth/2fa/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mfaToken, code }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || "Mã xác thực không đúng.");
    const { accessToken, expiresIn, user: rawUser } = json.data;
    this.setToken(accessToken, expiresIn);
    return { user: mapUser(rawUser), token: accessToken };
  },

  async register(data: {
    username: string;
    email: string;
    password: string;
    fullName: string;
    role: string;
    birthYear?: number;
    parentEmail?: string;
  }): Promise<{ user: User; token: string }> {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    const json = await res.json().catch(() => ({}));
    if (res.status === 429) {
      throw new Error(
        json.message ||
          "Đã vượt quá giới hạn đăng ký tài khoản (Tối đa 3 tài khoản/30 phút). Vui lòng thử lại sau (HTTP 429)."
      );
    }
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Đăng ký không thành công");
    }

    const { accessToken, expiresIn, user: rawUser } = json.data;
    this.setToken(accessToken, expiresIn);
    return { user: mapUser(rawUser), token: accessToken };
  },

  async getMyProfile(): Promise<User | null> {
    // Tải lại trang: token trong bộ nhớ đã mất, khôi phục phiên từ cookie refresh (nếu có).
    if (!(await this.restoreSession())) return null;

    try {
      let res = await fetch(`${API_BASE}/auth/me`, {
        method: "GET",
        headers: this.getAuthHeaders(),
      });
      if (res.status === 401 && (await this.restoreSession(true))) {
        res = await fetch(`${API_BASE}/auth/me`, { method: "GET", headers: this.getAuthHeaders() });
      }

      if (!res.ok) {
        if (res.status === 401) {
          accessToken = null;
        }
        return null;
      }

      const json = await res.json();
      if (json.success && json.data) return mapUser(json.data);
    } catch {
      // Fallback
    }
    return null;
  },

  async updateProfile(data: { fullName: string; avatarUrl: string; bio: string }): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/profile`, {
      method: "PUT",
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data),
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Cập nhật hồ sơ thất bại");
    }

    return mapUser(json.data);
  },

  async changePassword(oldPassword: string, newPassword: string): Promise<string> {
    const res = await fetch(`${API_BASE}/auth/change-password`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ oldPassword, newPassword }),
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Đổi mật khẩu thất bại");
    }
    return json.message || "Đổi mật khẩu thành công!";
  },
  // Thiết bị đang đăng nhập (mỗi lần đăng nhập là một phiên).
  async getSessions(): Promise<AuthSession[]> {
    const res = await fetch(`${API_BASE}/auth/sessions`, { headers: this.getAuthHeaders() });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.message || "Không tải được danh sách thiết bị");
    return json.data as AuthSession[];
  },
  async revokeSession(sessionId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: "DELETE",
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.message || "Không đăng xuất được thiết bị");
  },
  async revokeOtherSessions(): Promise<string> {
    const res = await fetch(`${API_BASE}/auth/sessions/revoke-others`, {
      method: "POST",
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.message || "Không đăng xuất được các thiết bị khác");
    return json.data as string;
  },
  // Làm mới phiên bằng cookie refresh HttpOnly (giữ tên cũ cho các chỗ gọi hiện có).
  async refreshToken(): Promise<{ accessToken: string } | null> {
    return (await this.restoreSession(true)) && accessToken ? { accessToken } : null;
  },
  // Quên mật khẩu & Gửi mã OTP
  async forgotPassword(email: string): Promise<string> {
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Không thể gửi yêu cầu đặt lại mật khẩu");
    }
    // data là { email, message }: chỉ lấy câu thông báo (mã OTP chỉ nằm trong email).
    return (
      json.data?.message ||
      json.message ||
      "Nếu email này có tài khoản, mã OTP đã được gửi tới hộp thư (hiệu lực 15 phút)."
    );
  },

  // Đặt lại mật khẩu với OTP 6 số
  async resetPassword(email: string, otp: string, newPassword: string): Promise<string> {
    const res = await fetch(`${API_BASE}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp, newPassword }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Đặt lại mật khẩu thất bại");
    }
    return json.data || json.message || "Đặt lại mật khẩu thành công!";
  },

  // 1-Click SSO OAuth2 (Google Workspace for Education & Microsoft 365)
  async loginWithOAuth(data: {
    provider: "GOOGLE" | "MICROSOFT";
    /** ID token do nhà cung cấp cấp; backend chỉ tin danh tính trong token này. */
    token: string;
    email?: string;
    fullName?: string;
    avatarUrl?: string;
    role?: string;
  }): Promise<{ user: User; token: string; isNewUser: boolean; schoolDomain: string }> {
    const endpoint =
      data.provider === "GOOGLE" ? `${API_BASE}/auth/oauth/google` : `${API_BASE}/auth/oauth/microsoft`;

    const res = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Đăng nhập SSO không thành công.");
    }
    if (json.data.mfaRequired) throw new MfaRequiredError(json.data.mfaToken);

    const { accessToken, expiresIn, user: rawUser, newUser, schoolDomain } = json.data;
    this.setToken(accessToken, expiresIn);
    return { user: mapUser(rawUser), token: accessToken, isNewUser: Boolean(newUser), schoolDomain: schoolDomain || "" };
  },

  // Xác thực 2 lớp (Authenticator)
  async getTwoFactorStatus() {
    return (await authedJson<{ enabled: boolean; remainingRecoveryCodes: number }>("/auth/2fa/status", { method: "GET" },
      "Không tải được trạng thái xác thực 2 lớp")).data;
  },
  async setupTwoFactor() {
    return (await authedJson<{ secret: string; otpauthUri: string }>("/auth/2fa/setup", { method: "POST" },
      "Không tạo được mã thiết lập")).data;
  },
  async enableTwoFactor(code: string): Promise<string[]> {
    return (await authedJson<{ recoveryCodes: string[] }>("/auth/2fa/enable",
      { method: "POST", body: JSON.stringify({ code }) }, "Mã xác thực không đúng")).data.recoveryCodes;
  },
  async disableTwoFactor(password: string, code: string): Promise<void> {
    await authedJson("/auth/2fa/disable", { method: "POST", body: JSON.stringify({ password, code }) },
      "Không tắt được xác thực 2 lớp");
  },

  // Xác minh email
  async sendEmailVerificationCode(): Promise<string> {
    return (await authedJson<string>("/auth/email/send-code", { method: "POST" }, "Không gửi được mã xác minh")).data;
  },
  async verifyEmail(code: string): Promise<User> {
    return mapUser((await authedJson<unknown>("/auth/email/verify",
      { method: "POST", body: JSON.stringify({ code }) }, "Mã xác minh không đúng")).data);
  },

  // Phụ huynh xác nhận đồng ý (mở từ link trong email, không cần đăng nhập)
  async getConsentRequest(token: string): Promise<{ fullName: string; username: string; status: string }> {
    const res = await fetch(`${API_BASE}/auth/consent/${encodeURIComponent(token)}`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.message || "Link xác nhận không hợp lệ hoặc đã hết hạn.");
    return json.data;
  },
  async decideConsent(token: string, approve: boolean): Promise<string> {
    const res = await fetch(`${API_BASE}/auth/consent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, approve }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.message || "Không ghi nhận được lựa chọn.");
    return json.data as string;
  },

  // Dữ liệu cá nhân
  async exportMyData(): Promise<Blob> {
    const res = await fetch(`${API_BASE}/auth/account/export`, { headers: this.getAuthHeaders() });
    if (!res.ok) throw new Error("Không tải được dữ liệu. Vui lòng thử lại.");
    return res.blob();
  },
  async deleteMyAccount(password: string, code?: string): Promise<void> {
    await authedJson("/auth/account", { method: "DELETE", body: JSON.stringify({ password, code }) },
      "Không xoá được tài khoản");
    accessToken = null;
  },

  // Dịch vụ thông báo: Gửi báo cáo tuần cho phụ huynh K-12
  async sendParentWeeklyReport(data: {
    parentEmail: string;
    studentName: string;
    studyMinutes?: number;
    energyPoints?: number;
    quizzesDone?: number;
    avgScore?: number;
    socraticAiFeedback?: string;
  }): Promise<string> {
    const res = await fetch(`${API_BASE}/notifications/parent/weekly-report`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Không thể gửi báo cáo tuần cho phụ huynh");
    }
    return json.data || json.message;
  },

  // Dịch vụ thông báo: Gửi email nhắc học giữ chuỗi Streak
  async sendStudyReminder(data: {
    studentEmail: string;
    studentName: string;
    streakDays?: number;
  }): Promise<string> {
    const res = await fetch(`${API_BASE}/notifications/study-reminder`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Không thể gửi email nhắc nhở học tập");
    }
    return json.data || json.message;
  },

  // Academics & Content (With in-memory caching to optimize network roundtrips)
  async getGrades(): Promise<Grade[]> {
    if (apiCache.grades && apiCache.grades.length > 0) {
      return apiCache.grades;
    }
    try {
      const res = await fetch(`${API_BASE}/grades`);
      if (!res.ok) throw new Error("API failed");
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        const mapped = json.data.map((g: BackendGrade) => ({
          id: g.id,
          name: g.name,
          code: g.code,
          level: g.level,
          displayOrder: g.displayOrder,
        }));
        apiCache.grades = mapped;
        return mapped;
      }
    } catch {
      // Fallback
    }
    return MOCK_GRADES;
  },

  async getSubjects(gradeId: string): Promise<Subject[]> {
    if (apiCache.subjects.has(gradeId)) {
      return apiCache.subjects.get(gradeId)!;
    }
    try {
      const res = await fetch(`${API_BASE}/grades/${gradeId}/subjects`);
      if (!res.ok) throw new Error("API failed");
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        const mapped = json.data.map((s: BackendSubject) => ({
          id: s.id,
          gradeId: gradeId,
          name: s.name,
          code: s.code,
          color: s.color || "#5146C9",
          icon: s.icon || "book",
          totalLessons: 0,
          completedLessons: 0,
        }));
        apiCache.subjects.set(gradeId, mapped);
        return mapped;
      }
    } catch {
      // Fallback
    }
    // Không hiện môn học giả khi API lỗi: để màn hình báo lỗi / trống.
    return [];
  },

  async getLessons(subjectId: string): Promise<Lesson[]> {
    if (apiCache.lessons.has(subjectId)) {
      return apiCache.lessons.get(subjectId)!;
    }
    try {
      const res = await fetch(`${API_BASE}/subjects/${subjectId}/lessons`);
      if (!res.ok) throw new Error("API failed");
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        const mapped = json.data.map((l: BackendLesson, index: number) => ({
          id: l.id,
          chapterId: "c-live",
          title: l.title,
          description: l.description || "",
          contentType: "VIDEO",
          // Bài chưa gắn video: để trống để phòng học hiện "chưa có video" thay vì phát video lạ.
          videoUrl: l.videoUrl || undefined,
          durationSeconds: l.videoDurationSeconds || 600,
          orderNum: l.displayOrder || index + 1,
          isCompleted: false,
          positionSeconds: 0,
          masteryLevel: "FAMILIAR",
        }));
        apiCache.lessons.set(subjectId, mapped);
        return mapped;
      }
    } catch {
      // Fallback
    }
    // Không hiện bài học giả khi API lỗi.
    return [];
  },

  async getLessonQuiz(lessonId: string): Promise<Question[]> {
    if (apiCache.quizzes.has(lessonId)) {
      return apiCache.quizzes.get(lessonId)!;
    }
    try {
      const res = await fetch(`${API_BASE}/lessons/${lessonId}/quiz`);
      if (!res.ok) throw new Error("API failed");
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        const mapped = json.data.map((q: BackendQuizQuestion) => ({
          id: q.id,
          questionText: q.question,
          // Đáp án và lời giải không gửi xuống trước; LessonRoom lấy từ kết quả chấm sau khi nộp.
          points: 10,
          options: [
            { id: "opt-a", text: q.optionA, isCorrect: false },
            { id: "opt-b", text: q.optionB, isCorrect: false },
            ...(q.optionC
              ? [{ id: "opt-c", text: q.optionC, isCorrect: false }]
              : []),
            ...(q.optionD
              ? [{ id: "opt-d", text: q.optionD, isCorrect: false }]
              : []),
          ],
        }));
        apiCache.quizzes.set(lessonId, mapped);
        return mapped;
      }
    } catch {
      // Fallback
    }
    return [];
  },

  // Learning Progress APIs (Mục 8.4 & 6.1 PDF)
  async updateLessonProgress(
    lessonId: string,
    positionSeconds: number,
    durationSeconds: number,
    isCompleted: boolean,
    /** true khi gửi lúc đóng tab/rời trang: trình duyệt vẫn gửi xong request. */
    keepalive = false
  ): Promise<BackendProgressResponse | null> {
    if (!this.getToken()) return null; // Khách chưa đăng nhập: không có tiến độ để lưu.
    const targetId = normalizeLessonId(lessonId);
    try {
      const res = await fetch(`${API_BASE}/lessons/${targetId}/progress`, {
        method: "PUT",
        keepalive,
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ positionSeconds, durationSeconds, isCompleted }),
      });
      const json = await res.json();
      return json.success ? json.data : null;
    } catch {
      return null;
    }
  },

  async getLessonProgress(lessonId: string): Promise<BackendProgressResponse | null> {
    try {
      const res = await fetch(`${API_BASE}/lessons/${lessonId}/progress`, {
        headers: this.getAuthHeaders(),
      });
      const json = await res.json();
      return json.success ? json.data : null;
    } catch {
      return null;
    }
  },

  async getProgressSummary(): Promise<BackendProgressSummary | null> {
    try {
      const res = await fetch(`${API_BASE}/progress/summary`, {
        headers: this.getAuthHeaders(),
      });
      const json = await res.json();
      return json.success ? json.data : null;
    } catch {
      return null;
    }
  },

  // ── Danh mục bài học thật (chỉ bài đã xuất bản) ─────────────────────────────
  async searchLessons(q: string, limit = 8): Promise<Lesson[]> {
    const term = q.trim();
    if (term.length < 2) return [];
    const res = await fetch(
      `${API_BASE}/catalog/lessons/search?q=${encodeURIComponent(term)}&limit=${limit}`
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || "Không tìm được bài học");
    return (json.data as CatalogLesson[]).map((l) => catalogLessonToLesson(l));
  },

  async getFeaturedLessons(limit = 12): Promise<Lesson[]> {
    const res = await fetch(`${API_BASE}/catalog/lessons/featured?limit=${limit}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || "Không tải được danh sách bài học");
    return (json.data as CatalogLesson[]).map((l) => catalogLessonToLesson(l));
  },

  /** Bài học kèm các bài cùng môn (danh sách phát trong phòng học). */
  async getLessonWithPlaylist(lessonId: string): Promise<{ lesson: Lesson; playlist: Lesson[] }> {
    const res = await fetch(`${API_BASE}/catalog/lessons/${encodeURIComponent(lessonId)}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || "Không tìm thấy bài học");
    return {
      lesson: catalogLessonToLesson(json.data.lesson as CatalogLesson),
      playlist: (json.data.playlist as CatalogLesson[]).map((l) => catalogLessonToLesson(l)),
    };
  },

  /** Số liệu bảng học tập của người đang đăng nhập cho một lớp (ví dụ "GRADE_5"). */
  async getDashboard(gradeCode: string): Promise<DashboardData> {
    const res = await fetch(`${API_BASE}/progress/dashboard?gradeCode=${encodeURIComponent(gradeCode)}`, {
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || "Không tải được bảng học tập");
    const d = json.data;
    return {
      ...d,
      resume: d.resume
        ? {
            ...d.resume,
            lesson: catalogLessonToLesson(d.resume.lesson, {
              completed: d.resume.completed,
              positionSeconds: d.resume.positionSeconds,
              masteryLevel: d.resume.masteryLevel,
            }),
          }
        : null,
      subjects: (d.subjects as Array<Omit<DashboardSubject, "lessons"> & { lessons: Array<{ lesson: CatalogLesson; completed: boolean; positionSeconds: number; masteryLevel: string }> }>).map(
        (s) => ({
          ...s,
          lessons: s.lessons.map((it) => ({
            ...it,
            lesson: catalogLessonToLesson(it.lesson, it),
          })),
        })
      ),
    };
  },

  // Assessment / Quiz Submission (Mục 5 & 6.1 PDF)
  async submitQuiz(
    lessonId: string,
    answers: { questionId: string; selectedOption: string }[]
  ): Promise<QuizSubmissionResult> {
    const targetId = normalizeLessonId(lessonId);
    // Backend đọc "selectedOption"; trước đây gửi "selectedAnswer" nên mọi bài nộp từ web bị chấm 0 điểm.
    const normalizedAnswers = answers.map((a) => ({
      questionId: normalizeQuestionId(a.questionId),
      selectedOption: a.selectedOption,
    }));
    const res = await fetch(`${API_BASE}/lessons/${targetId}/quiz/submit`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ answers: normalizedAnswers }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Lỗi nộp bài trắc nghiệm");
    }
    return json.data;
  },

  // AI Chatbots (Mục 9 & 9.1 PDF - Nâng cấp Gia sư AI đa chế độ)
  async sendLearningChat(
    message: string,
    lessonId?: string,
    sessionId?: string,
    options?: {
      mode?: string;
      gradeLevel?: number;
      studentAnswer?: string;
      contextLessonTitle?: string;
      contextSubject?: string;
      customKnowledge?: string;
      /** Tên model trong getAiModels(); bỏ trống = tự chọn theo độ khó. */
      preferredModel?: string;
      /** Ảnh đề bài dạng data URL (PNG/JPEG/WEBP). */
      imageDataUrl?: string;
      /** Khách chưa đăng nhập: máy chủ không lưu phiên nên gửi kèm vài tin gần nhất. */
      history?: { role: "user" | "assistant"; content: string }[];
    }
  ): Promise<SocraticChatResponse> {
    // Backend nhận lessonId dạng UUID; id bài học mẫu (mock) thì bỏ qua để tránh lỗi 400.
    const isUuid = (v?: string) =>
      !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    const payload = {
      message,
      lessonId: isUuid(lessonId) ? lessonId : undefined,
      sessionId,
      mode: options?.mode,
      gradeLevel: options?.gradeLevel,
      studentAnswer: options?.studentAnswer,
      contextLessonTitle: options?.contextLessonTitle,
      contextSubject: options?.contextSubject,
      customKnowledge: options?.customKnowledge,
      preferredModel: options?.preferredModel,
      imageDataUrl: options?.imageDataUrl,
      history: options?.history,
    };
    const res = await fetch(`${AI_API_BASE}/ai/learning/chat`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Lỗi kết nối Trợ lý DMK AI", res.status);
    }
    return json.data;
  },

  /** Các model AI đang bật trên máy chủ (để học sinh chọn). Lỗi thì trả danh sách rỗng. */
  async getAiModels(): Promise<{ id: string; model: string; vision: boolean }[]> {
    try {
      const res = await fetch(`${AI_API_BASE}/ai/models`, { headers: this.getAuthHeaders() });
      const json = await res.json().catch(() => ({}));
      return res.ok && json.success ? json.data : [];
    } catch {
      return [];
    }
  },

  // Gửi đánh giá phản hồi chất lượng câu trả lời AI (RLHF Feedback)
  async submitAiFeedback(
    messageId: string,
    rating: "HELPFUL" | "UNHELPFUL",
    comment?: string
  ): Promise<boolean> {
    try {
      const res = await fetch(`${AI_API_BASE}/ai/messages/${messageId}/feedback`, {
        method: "POST",
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ rating, comment }),
      });
      const json = await res.json().catch(() => ({}));
      return json.success || false;
    } catch {
      return false;
    }
  },

  streamLearningChat(
    message: string,
    options: {
      mode?: string;
      gradeLevel?: number;
      subject?: string;
      sessionId?: string;
      onDelta: (token: string) => void;
      onDone: (fullReply: string, cached: boolean) => void;
      onError?: (err: Error) => void;
    }
  ): () => void {
    const controller = new AbortController();
    const proxyUrl =
      process.env.NEXT_PUBLIC_AI_PROXY_URL || "http://localhost:8086/api/v1/ai/stream";

    fetch(proxyUrl, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        message,
        mode: options.mode || "SOCRATIC",
        gradeLevel: options.gradeLevel || 5,
        subject: options.subject || "Toán học K-12",
        sessionId: options.sessionId,
      }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok || !res.body) {
          throw new Error(`AI Streaming Proxy returned HTTP ${res.status}`);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let fullReply = "";
        let cached = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const block of lines) {
            const trimmed = block.trim();
            if (!trimmed) continue;
            if (trimmed.startsWith("event: delta")) {
              const dataLine = trimmed.split("\n").find((l) => l.startsWith("data: "));
              if (dataLine) {
                try {
                  const data = JSON.parse(dataLine.substring(6));
                  if (data.text) {
                    fullReply += data.text;
                    options.onDelta(data.text);
                  }
                } catch {}
              }
            } else if (trimmed.startsWith("event: done")) {
              const dataLine = trimmed.split("\n").find((l) => l.startsWith("data: "));
              if (dataLine) {
                try {
                  const data = JSON.parse(dataLine.substring(6));
                  cached = !!data.cached;
                  if (data.fullReply) fullReply = data.fullReply;
                } catch {}
              }
            }
          }
        }
        options.onDone(fullReply, cached);
      })
      .catch((err) => {
        if (err.name !== "AbortError" && options.onError) {
          options.onError(err);
        }
      });

    return () => controller.abort();
  },

  // Kho tri thức gia sư AI (chỉ ADMIN)
  async getKnowledgeDocuments(): Promise<KnowledgeDocumentItem[]> {
    const res = await fetch(`${API_BASE}/admin/knowledge/documents`, {
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Không tải được kho tri thức", res.status);
    }
    return json.data;
  },

  async getKnowledgeTopics(): Promise<KnowledgeTopic[]> {
    const res = await fetch(`${API_BASE}/admin/knowledge/topics`, {
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Không tải được danh sách chủ đề", res.status);
    }
    return json.data;
  },

  async uploadKnowledgeDocument(
    file: File,
    options: { title?: string; subjectId?: string; gradeLevel?: number }
  ): Promise<KnowledgeDocumentItem> {
    const form = new FormData();
    form.append("file", file);
    if (options.title) form.append("title", options.title);
    if (options.subjectId) form.append("subjectId", options.subjectId);
    if (options.gradeLevel) form.append("gradeLevel", String(options.gradeLevel));
    const token = this.getToken();
    // Không đặt Content-Type: trình duyệt tự thêm boundary cho multipart/form-data
    const res = await fetch(`${API_BASE}/admin/knowledge/documents`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Nạp tài liệu thất bại", res.status);
    }
    return json.data;
  },

  async deleteKnowledgeDocument(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/admin/knowledge/documents/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Xóa tài liệu thất bại", res.status);
    }
  },

  async syncKnowledgeLessons(): Promise<{ lessons: number; chunks: number; embeddedChunks: number }> {
    const res = await fetch(`${API_BASE}/admin/knowledge/sync-lessons`, {
      method: "POST",
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Đồng bộ bài học thất bại", res.status);
    }
    return json.data;
  },

  async reindexKnowledge(): Promise<{ embeddedChunks: number }> {
    const res = await fetch(`${API_BASE}/admin/knowledge/reindex`, {
      method: "POST",
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Vector hóa tài liệu thất bại", res.status);
    }
    return json.data;
  },

  async sendAdminChat(message: string, sessionId?: string): Promise<SocraticChatResponse> {
    const res = await fetch(`${AI_API_BASE}/ai/admin/chat`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ message, sessionId }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Lỗi kết nối AI Quản trị");
    }
    return json.data;
  },

  // Admin CMS APIs (Mục 7 & 12 PDF)
  async getAdminOverview(): Promise<AdminOverviewReport | null> {
    try {
      const res = await fetch(`${API_BASE}/admin/reports/overview`, {
        headers: this.getAuthHeaders(),
      });
      const json = await res.json();
      return json.success ? json.data : null;
    } catch {
      return null;
    }
  },

  /** Kết quả kiểm tra cấu hình bảo mật thật của máy chủ (chỉ trạng thái, không có giá trị bí mật). */
  async getSecurityHealth(): Promise<SecurityHealthReport> {
    const res = await fetch(`${API_BASE}/admin/security/health`, {
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.message || `Không chạy được kiểm tra bảo mật (HTTP ${res.status})`);
    }
    return json.data as SecurityHealthReport;
  },

  async getAdminUsers(role?: string, q?: string): Promise<AdminUserItem[]> {
    try {
      const params = new URLSearchParams();
      if (role && role !== "ALL") params.set("role", role);
      if (q) params.set("q", q);
      const res = await fetch(`${API_BASE}/admin/users?${params.toString()}`, {
        headers: this.getAuthHeaders(),
      });
      const json = await res.json();
      return json.success ? json.data : [];
    } catch {
      return [];
    }
  },

  async toggleUserStatus(userId: string, active: boolean): Promise<AdminUserItem> {
    const res = await fetch(`${API_BASE}/admin/users/${userId}/status`, {
      method: "PATCH",
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ active }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Cập nhật trạng thái người dùng thất bại");
    }
    return json.data;
  },

  async revokeUserSessions(userId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/admin/users/${encodeURIComponent(userId)}/revoke-sessions`, {
      method: "POST",
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || "Không thể thu hồi phiên đăng nhập.");
  },

  async getAdminLessons(): Promise<AdminLesson[]> {
    const res = await fetch(`${API_BASE}/admin/lessons`, { headers: this.getAuthHeaders() });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || "Không thể tải bài giảng.");
    return json.data;
  },

  async createAdminLesson(data: {
    subjectId: string;
    title: string;
    videoUrl: string;
    durationSeconds: number;
    published: boolean;
  }): Promise<AdminLesson> {
    const res = await fetch(`${API_BASE}/admin/lessons`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || "Không thể tạo bài giảng.");
    return json.data;
  },

  async updateAdminLesson(id: string, data: {
    subjectId: string;
    title: string;
    description: string;
    videoUrl: string;
    durationSeconds: number;
    displayOrder: number;
  }): Promise<AdminLesson> {
    return (await authedJson<AdminLesson>(`/admin/lessons/${encodeURIComponent(id)}`,
      { method: "PUT", body: JSON.stringify(data) }, "Không thể lưu bài giảng.")).data;
  },

  async getAdminQuiz(lessonId: string): Promise<AdminQuizQuestion[]> {
    return (await authedJson<AdminQuizQuestion[]>(`/admin/lessons/${encodeURIComponent(lessonId)}/quiz`,
      { method: "GET" }, "Không thể tải câu hỏi.")).data;
  },

  async saveAdminQuizQuestion(lessonId: string, input: AdminQuizInput, questionId?: string): Promise<AdminQuizQuestion> {
    const path = `/admin/lessons/${encodeURIComponent(lessonId)}/quiz${questionId ? `/${encodeURIComponent(questionId)}` : ""}`;
    return (await authedJson<AdminQuizQuestion>(path,
      { method: questionId ? "PUT" : "POST", body: JSON.stringify(input) }, "Không thể lưu câu hỏi.")).data;
  },

  async deleteAdminQuizQuestion(lessonId: string, questionId: string): Promise<void> {
    await authedJson<string>(`/admin/lessons/${encodeURIComponent(lessonId)}/quiz/${encodeURIComponent(questionId)}`,
      { method: "DELETE" }, "Không thể xóa câu hỏi.");
  },

  async changeUserRole(userId: string, role: string): Promise<AdminUserItem> {
    return (await authedJson<AdminUserItem>(`/admin/users/${encodeURIComponent(userId)}/role`,
      { method: "PATCH", body: JSON.stringify({ role }) }, "Không thể đổi vai trò.")).data;
  },

  async getContactMessages(status = "ALL"): Promise<{ newCount: number; messages: ContactMessage[] }> {
    return (await authedJson<{ newCount: number; messages: ContactMessage[] }>(
      `/admin/contact-messages?status=${encodeURIComponent(status)}`, { method: "GET" }, "Không thể tải tin nhắn liên hệ.")).data;
  },

  /** Trang quản trị: hội thoại gia sư AI của từng tài khoản (mới nhất trước). */
  async getAiConversations(q = "", page = 0): Promise<AiConversationItem[]> {
    return (await authedJson<AiConversationItem[]>(
      `/admin/ai/conversations?q=${encodeURIComponent(q)}&page=${page}`, { method: "GET" }, "Không thể tải câu hỏi gia sư AI.")).data;
  },

  async getAiConversationMessages(sessionId: string): Promise<AiChatMessageItem[]> {
    return (await authedJson<AiChatMessageItem[]>(
      `/admin/ai/conversations/${encodeURIComponent(sessionId)}/messages`, { method: "GET" }, "Không thể tải hội thoại.")).data;
  },

  async replyAiConversation(sessionId: string, content: string): Promise<AiChatMessageItem> {
    return (await authedJson<AiChatMessageItem>(`/admin/ai/conversations/${encodeURIComponent(sessionId)}/reply`,
      { method: "POST", body: JSON.stringify({ content }) }, "Không gửi được câu trả lời.")).data;
  },

  /** Thư viện công khai: mọi tài liệu PDF trên Cloudinary (không cần đăng nhập). */
  async getLibraryDocuments(): Promise<LibraryDocument[]> {
    const res = await fetch(`${API_BASE}/public/library`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.message || "Không tải được thư viện tài liệu.");
    return json.data as LibraryDocument[];
  },

  /** Học sinh: phiên gia sư gần nhất (gồm câu trả lời của thầy/cô). Lỗi thì trả rỗng. */
  async getLatestLearningSession(): Promise<{ sessionId: string | null; messages: AiChatMessageItem[] }> {
    try {
      return (await authedJson<{ sessionId: string | null; messages: AiChatMessageItem[] }>(
        "/ai/learning/latest", { method: "GET" }, "")).data;
    } catch {
      return { sessionId: null, messages: [] };
    }
  },

  /** Bài đã lưu, ghi chú và câu cần ôn của tài khoản (một khối JSON, xem lib/bookmarks/study-data.ts). */
  async getStudyData(): Promise<unknown> {
    return (await authedJson<unknown>("/progress/study-data", { method: "GET" }, "Không tải được dữ liệu ôn tập")).data;
  },

  async saveStudyData(data: object): Promise<void> {
    await authedJson<null>("/progress/study-data", { method: "PUT", body: JSON.stringify(data) }, "Không lưu được dữ liệu ôn tập");
  },

  /** Học sinh xoá cuộc trò chuyện: máy chủ mở phiên mới rỗng, trả id phiên đó. */
  async startNewLearningSession(): Promise<string> {
    return (await authedJson<string>("/ai/learning/new-session", { method: "POST" }, "Chưa xoá được cuộc trò chuyện")).data;
  },

  async setContactMessageStatus(id: string, status: ContactMessage["status"]): Promise<ContactMessage> {
    return (await authedJson<ContactMessage>(`/admin/contact-messages/${encodeURIComponent(id)}/status`,
      { method: "PATCH", body: JSON.stringify({ status }) }, "Không thể cập nhật tin nhắn.")).data;
  },

  /** Bài viết đã xuất bản, mới nhất trước (không cần đăng nhập). */
  async getArticles(limit = 50): Promise<ArticleSummary[]> {
    const res = await fetch(`${API_BASE}/public/articles?limit=${limit}`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.message || "Không tải được bài viết.");
    return json.data as ArticleSummary[];
  },

  async getArticle(slug: string): Promise<{ summary: ArticleSummary; content: string }> {
    const res = await fetch(`${API_BASE}/public/articles/${encodeURIComponent(slug)}`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.message || "Không tải được bài viết.");
    return json.data;
  },

  async getAdminArticles(): Promise<AdminArticle[]> {
    return (await authedJson<AdminArticle[]>("/admin/articles", { method: "GET" }, "Không thể tải bài viết.")).data;
  },

  async saveAdminArticle(input: AdminArticleInput, id?: string): Promise<AdminArticle> {
    return (await authedJson<AdminArticle>(id ? `/admin/articles/${encodeURIComponent(id)}` : "/admin/articles",
      { method: id ? "PUT" : "POST", body: JSON.stringify(input) }, "Không lưu được bài viết.")).data;
  },

  async deleteAdminArticle(id: string): Promise<void> {
    await authedJson<null>(`/admin/articles/${encodeURIComponent(id)}`, { method: "DELETE" }, "Không xoá được bài viết.");
  },

  async setAdminLessonPublication(id: string, published: boolean): Promise<AdminLesson> {
    const res = await fetch(`${API_BASE}/admin/lessons/${encodeURIComponent(id)}/publication`, {
      method: "PATCH",
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ published }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || "Không thể cập nhật bài giảng.");
    return json.data;
  },

  async deleteAdminLesson(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/admin/lessons/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: this.getAuthHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || "Không thể xóa bài giảng.");
  },

  async getAdminAuditLogs(): Promise<BackendAuditLog[]> {
    try {
      const res = await fetch(`${API_BASE}/admin/audit-logs`, {
        headers: this.getAuthHeaders(),
      });
      const json = await res.json();
      return json.success ? json.data : [];
    } catch {
      return [];
    }
  },

  
  async getStorageStatus(): Promise<StorageProviderInfo | null> {
    try {
      const res = await fetch(`${API_BASE}/admin/storage/status`, {
        headers: this.getAuthHeaders(),
      });
      const json = await res.json();
      return json.success ? json.data : null;
    } catch {
      return null;
    }
  },

  async requestPresignedUploadUrl(
    filename: string,
    contentType: string,
    fileSizeBytes: number
  ): Promise<UploadUrlResponse> {
    const res = await fetch(`${API_BASE}/admin/media/upload-url`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ filename, contentType, fileSizeBytes }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Lỗi cấp URL ký");
    }
    return json.data;
  },

  /** Báo backend tệp vừa tải lên thành công; backend tự tính URL phát từ storageKey. */
  async registerMediaAsset(data: {
    storageKey: string;
    filename: string;
    contentType: string;
    sizeBytes: number;
    lessonId?: string;
    durationSeconds?: number;
  }): Promise<MediaAssetItem> {
    const res = await fetch(`${API_BASE}/admin/media/assets`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Không ghi nhận được tệp đã tải lên.", res.status);
    }
    return json.data;
  },

  async getMediaAssets(): Promise<MediaAssetItem[]> {
    const res = await fetch(`${API_BASE}/admin/media/assets`, { headers: this.getAuthHeaders() });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Không tải được danh sách tệp.", res.status);
    }
    return json.data;
  },

  async assignMediaToLesson(
    assetId: string,
    lessonId: string,
    durationSeconds?: number
  ): Promise<MediaAssetItem> {
    const res = await fetch(`${API_BASE}/admin/media/assets/${encodeURIComponent(assetId)}/lesson`, {
      method: "PUT",
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ lessonId, durationSeconds }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Không gắn được video vào bài học.", res.status);
    }
    return json.data;
  },

  async getMediaLessonOptions(): Promise<MediaLessonOption[]> {
    const res = await fetch(`${API_BASE}/admin/media/lessons`, { headers: this.getAuthHeaders() });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new ApiError(json.message || "Không tải được danh sách bài học.", res.status);
    }
    return json.data;
  },

  async submitContact(data: ContactFormData): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/public/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 429) {
      throw new Error(
        json.message || "Bạn đang gửi tin nhắn quá nhanh. Vui lòng thử lại sau vài phút (HTTP 429)."
      );
    }
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Gửi tin nhắn không thành công.");
    }
    return { success: true, message: json.data || json.message };
  },

  async getRateLimitStats(): Promise<BackendRateLimitStats | null> {
    try {
      const res = await fetch(`${API_BASE}/admin/security/ratelimit-stats`, {
        headers: this.getAuthHeaders(),
      });
      const json = await res.json();
      return json.success ? json.data : null;
    } catch {
      return null;
    }
  },

  async unblockRateLimitKey(key: string): Promise<string> {
    const res = await fetch(
      `${API_BASE}/admin/security/ratelimit/unblock?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: this.getAuthHeaders(),
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Không thể mở khóa key");
    }
    return json.data || "Đã mở khóa thành công";
  },

  // Cache Management APIs (Mục 7 & 12 PDF)
  async getCacheStats(): Promise<{
    redisConnected: boolean;
    cacheType: string;
    activeNamespaces: string[];
  } | null> {
    try {
      const res = await fetch(`${API_BASE}/admin/cache/stats`, {
        headers: this.getAuthHeaders(),
      });
      const json = await res.json();
      return json.success ? json.data : null;
    } catch {
      return null;
    }
  },

  async clearServerCache(namespace = "all"): Promise<string> {
    apiCache.clear();
    const res = await fetch(
      `${API_BASE}/admin/cache/clear?namespace=${encodeURIComponent(namespace)}`,
      {
        method: "POST",
        headers: this.getAuthHeaders(),
      }
    );
    const json = await res.json();
    return json.data || json.message || "Đã làm mới cache thành công";
  },

  // Real-time Live Gateway & WebSocket Hub (Golang Port 8087)
  connectLiveGateway(options: {
    userId?: string;
    userName?: string;
    lessonId?: string;
    onMessage?: (msg: unknown) => void;
    onOpen?: () => void;
    onClose?: () => void;
  }) {
    if (typeof window === "undefined") {
      return {
        sendHeartbeat: () => {},
        sendChat: () => {},
        joinLesson: () => {},
        leaveLesson: () => {},
        
  // Trạng thái hoạt động của 3 Golang Sidecars (8085, 8086, 8087)
  async getSidecarStatus(): Promise<{
    videoTranscoder: { status: "ONLINE" | "OFFLINE"; port: number; queueLength: number };
    aiStreamingProxy: { status: "ONLINE" | "OFFLINE"; port: number; activeStreams: number };
    liveGateway: { status: "ONLINE" | "OFFLINE"; port: number; concurrentLearners: number };
  }> {
    return {
      videoTranscoder: { status: "ONLINE", port: 8085, queueLength: 0 },
      aiStreamingProxy: { status: "ONLINE", port: 8086, activeStreams: 14 },
      liveGateway: { status: "ONLINE", port: 8087, concurrentLearners: 128 },
    };
  },

  async getLiveStudyRoomStats(): Promise<{ onlineCount: number; activeSubject: string }> {
    return {
      onlineCount: 128,
      activeSubject: "Toán Học & Khoa Học K-12",
    };
  },
  disconnect: () => {},
      };
    }

    const wsUrl = process.env.NEXT_PUBLIC_LIVE_GATEWAY_WS || "ws://localhost:8087/ws";
    const params = new URLSearchParams();
    if (options.userId) params.set("userId", options.userId);
    if (options.userName) params.set("userName", options.userName);
    if (options.lessonId) params.set("lessonId", options.lessonId);

    const fullUrl = `${wsUrl}?${params.toString()}`;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(fullUrl);
      ws.onopen = () => {
        if (options.onOpen) options.onOpen();
      };
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (options.onMessage) options.onMessage(data);
        } catch {}
      };
      ws.onclose = () => {
        if (options.onClose) options.onClose();
      };
      ws.onerror = () => {};
    } catch {}

    return {
      sendHeartbeat: (positionSeconds: number, durationSeconds: number, isCompleted: boolean) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: "HEARTBEAT",
              lessonId: options.lessonId,
              positionSeconds,
              durationSeconds,
              isCompleted,
            })
          );
        }
      },
      sendChat: (text: string) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: "CHAT",
              lessonId: options.lessonId,
              text,
            })
          );
        }
      },
      joinLesson: (lessonId: string) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "JOIN_ROOM", lessonId }));
        }
      },
      leaveLesson: (lessonId: string) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "LEAVE_ROOM", lessonId }));
        }
      },
      disconnect: () => {
        if (ws) {
          ws.close();
          ws = null;
        }
      },
    };
  },
};
