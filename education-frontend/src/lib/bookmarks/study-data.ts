/** Dữ liệu ôn tập của học sinh: bài đã lưu, ghi chú, câu trắc nghiệm làm sai cần ôn. Hàm ở đây không đụng tới trình duyệt để test được. */

export interface LessonNote {
  id: string;
  lessonId: string;
  lessonTitle: string;
  timestampSeconds?: number;
  content: string;
  createdAt: string;
}

export interface BookmarkedLesson {
  id: string;
  title: string;
  grade: string;
  subject: string;
  savedAt: string;
}

/** Một câu làm sai, kèm đủ đề và đáp án để ôn ngay trên bảng điều khiển mà không cần tải lại bài. */
export interface ReviewItem {
  id: string; // id câu hỏi
  lessonId: string;
  lessonTitle: string;
  question: string;
  options: { key: string; text: string }[];
  correctAnswer: string;
  explanation?: string;
  lastChosen: string;
  /** Số lần trả lời đúng liên tiếp khi ôn; đúng thêm một lần sau lượt 7 ngày là coi như đã thuộc. */
  streak: number;
  dueAt: number;
  addedAt: number;
}

export interface StudyData {
  /** Id tài khoản sở hữu dữ liệu trên máy này; null là của khách. */
  owner: string | null;
  updatedAt: number;
  bookmarks: BookmarkedLesson[];
  notes: LessonNote[];
  reviews: ReviewItem[];
}

const DAY = 24 * 60 * 60 * 1000;
/** Ôn ngay, rồi sau 1, 3, 7 ngày; trả lời đúng cả 4 lần liên tiếp thì bỏ khỏi danh sách. */
export const REVIEW_STEPS_DAYS = [1, 3, 7];

export const emptyStudyData = (owner: string | null = null): StudyData => ({
  owner,
  updatedAt: 0,
  bookmarks: [],
  notes: [],
  reviews: [],
});

/** Đọc khối JSON (từ máy chủ hay trình duyệt) mà không tin cấu trúc của nó. */
export function parseStudyData(raw: unknown, owner: string | null): StudyData {
  const o = raw && typeof raw === "object" ? (raw as Partial<StudyData>) : {};
  return {
    owner,
    updatedAt: typeof o.updatedAt === "number" ? o.updatedAt : 0,
    bookmarks: Array.isArray(o.bookmarks) ? o.bookmarks : [],
    notes: Array.isArray(o.notes) ? o.notes : [],
    reviews: Array.isArray(o.reviews) ? o.reviews : [],
  };
}

const unionById = <T extends { id: string }>(a: T[], b: T[]): T[] => {
  const seen = new Set(a.map((x) => x.id));
  return [...a, ...b.filter((x) => !seen.has(x.id))];
};

/**
 * Gộp dữ liệu trên máy với dữ liệu trên máy chủ khi học sinh đã đăng nhập.
 * - Máy đang giữ dữ liệu của khách: gộp vào tài khoản (khách lưu bài rồi mới đăng nhập).
 * - Máy giữ dữ liệu của chính tài khoản: bản nào sửa sau thì dùng bản đó (không làm sống lại mục đã xoá).
 * - Máy giữ dữ liệu của tài khoản khác: bỏ, chỉ dùng của máy chủ (máy dùng chung).
 * push = cần gửi kết quả lên máy chủ.
 */
export function reconcile(local: StudyData, server: StudyData, userId: string): { data: StudyData; push: boolean } {
  if (local.owner === null) {
    const hasLocal = local.bookmarks.length + local.notes.length + local.reviews.length > 0;
    if (!hasLocal) return { data: { ...server, owner: userId }, push: false };
    return {
      data: {
        owner: userId,
        updatedAt: Math.max(local.updatedAt, server.updatedAt),
        bookmarks: unionById(server.bookmarks, local.bookmarks),
        notes: unionById(server.notes, local.notes),
        reviews: unionById(server.reviews, local.reviews),
      },
      push: true,
    };
  }
  if (local.owner === userId && local.updatedAt > server.updatedAt) return { data: local, push: true };
  return { data: { ...server, owner: userId }, push: false };
}

/** Ghi kết quả một lần nộp trắc nghiệm: câu sai vào danh sách ôn (ôn ngay), câu đã làm đúng thì bỏ ra. */
export function recordQuiz(
  reviews: ReviewItem[],
  results: (Omit<ReviewItem, "streak" | "dueAt" | "addedAt"> & { correct: boolean })[],
  now: number
): ReviewItem[] {
  const byId = new Map(reviews.map((r) => [r.id, r]));
  for (const { correct, ...item } of results) {
    if (correct) {
      byId.delete(item.id);
    } else {
      byId.set(item.id, { ...item, streak: 0, dueAt: now, addedAt: byId.get(item.id)?.addedAt ?? now });
    }
  }
  return [...byId.values()];
}

/** Trả lời một câu khi ôn: đúng thì giãn lịch ôn (1 → 3 → 7 ngày rồi bỏ), sai thì ôn lại vào ngày mai. Trả null khi đã thuộc. */
export function answerReview(item: ReviewItem, chosen: string, now: number): ReviewItem | null {
  if (chosen !== item.correctAnswer) return { ...item, lastChosen: chosen, streak: 0, dueAt: now + DAY };
  const streak = item.streak + 1;
  if (streak >= REVIEW_STEPS_DAYS.length + 1) return null;
  return { ...item, lastChosen: chosen, streak, dueAt: now + REVIEW_STEPS_DAYS[streak - 1] * DAY };
}

/** Câu hỏi soạn sẵn gửi gia sư: đề, các lựa chọn, đáp án em chọn và đáp án đúng. */
export function whyWrongPrompt(item: Pick<ReviewItem, "question" | "options" | "correctAnswer" | "lastChosen">): string {
  const opts = item.options.map((o) => `${o.key}. ${o.text}`).join("\n");
  const chosen = item.lastChosen ? `Em chọn ${item.lastChosen}` : "Em chưa chọn";
  return `Thầy/cô giải thích giúp em vì sao em sai câu này nhé:\n${item.question}\n${opts}\n${chosen}, đáp án đúng là ${item.correctAnswer}.`;
}
