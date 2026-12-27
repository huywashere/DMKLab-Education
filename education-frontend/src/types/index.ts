export type UserRole = "SUPER_ADMIN" | "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";

export interface User {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
  bio?: string;
  gradeLevel?: number; // Ví dụ: Lớp 5
  energyPoints: number; // Điểm năng lượng DMKLab
  streakDays: number;
  createdAt?: string;
  twoFactorEnabled?: boolean;
  emailVerified?: boolean;
  /** NOT_REQUIRED | PENDING | GRANTED | DENIED: phụ huynh xác nhận đồng ý (học sinh dưới 16 tuổi). */
  consentStatus?: "NOT_REQUIRED" | "PENDING" | "GRANTED" | "DENIED";
}

export type MasteryLevel = "NOT_STARTED" | "FAMILIAR" | "PROFICIENT" | "MASTERED";

export interface Grade {
  id: string;
  name: string;
  code: string;
  level: "PRIMARY" | "SECONDARY" | "HIGH_SCHOOL";
  displayOrder: number;
}

export interface Subject {
  id: string;
  gradeId: string;
  name: string;
  code: string;
  color: string;
  icon: string;
  totalLessons: number;
  completedLessons: number;
}

export interface Course {
  id: string;
  subjectId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  chapters: Chapter[];
}

export interface Chapter {
  id: string;
  courseId: string;
  title: string;
  orderNum: number;
  lessons: Lesson[];
}

export interface Lesson {
  id: string;
  chapterId: string;
  title: string;
  description: string;
  contentType: "VIDEO" | "ARTICLE" | "QUIZ";
  videoUrl?: string;
  durationSeconds: number;
  orderNum: number;
  isCompleted: boolean;
  positionSeconds: number;
  masteryLevel: MasteryLevel;
  quiz?: Quiz;
  articleBody?: string;
  /** Có khi bài lấy từ danh mục thật (/catalog): dùng cho nhãn môn/lớp và danh sách bài cùng môn. */
  subjectId?: string;
  subjectName?: string;
  subjectColor?: string;
  gradeName?: string;
  gradeCode?: string;
  thumbnailUrl?: string;
}

export interface QuestionOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface Question {
  id: string;
  questionText: string;
  options: QuestionOption[];
  explanation: string;
  points: number;
}

export interface Quiz {
  id: string;
  title: string;
  passingScore: number;
  questions: Question[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  /** Câu trả lời trực tiếp của thầy/cô (gửi từ trang quản trị), không phải của gia sư AI. */
  fromTeacher?: boolean;
  content: string;
  timestamp: string;
  isSocraticHint?: boolean;
  mode?: "SOCRATIC" | "GRADE_ADAPTED" | "PRACTICE" | "ERROR_DIAGNOSIS" | "CITE_LESSON";
  gradeLevel?: number;
  stepByStepHints?: string[];
  /** Kết quả cuối cùng của bài tập, hiện nổi bật dưới lời giải. */
  finalAnswer?: string | null;
  interactiveQuiz?: {
    id: string;
    question: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
    points: number;
  };
  citations?: {
    title: string;
    chapter: string;
    sourceBook: string;
    videoTime: string;
    targetUrl?: string;
  }[];
  misconceptionReason?: string;
  safetyWarning?: string;
  backendMessageId?: string;
  feedbackRating?: "HELPFUL" | "UNHELPFUL";
  quickReplies?: string[];
  engine?: "OPENAI" | "FALLBACK";
  /** Model đã trả lời (vd gemini-2.5-flash). */
  model?: string | null;
  /** Ảnh học sinh gửi kèm (chỉ để hiển thị trong phiên, không lưu). */
  imageUrl?: string;
}

export interface MediaAsset {
  id: string;
  storageKey: string;
  originalFilename: string;
  contentType: string;
  fileSizeBytes: number;
  status: "READY" | "TRANSCODING" | "UPLOADED" | "FAILED";
  hlsUrl?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
  createdAt: string;
}
