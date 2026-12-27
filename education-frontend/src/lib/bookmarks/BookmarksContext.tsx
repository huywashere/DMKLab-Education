"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { api } from "@/lib/api";
import {
  answerReview,
  emptyStudyData,
  parseStudyData,
  reconcile,
  recordQuiz,
  type BookmarkedLesson,
  type LessonNote,
  type ReviewItem,
  type StudyData,
} from "./study-data";

export type { BookmarkedLesson, LessonNote, ReviewItem } from "./study-data";

export type QuizResultEntry = Parameters<typeof recordQuiz>[1][number];

interface BookmarksContextType {
  bookmarkedLessons: BookmarkedLesson[];
  bookmarks: BookmarkedLesson[];
  toggleBookmark: (lesson: { id: string; title: string; grade?: string; subject?: string }) => void;
  isBookmarked: (lessonId: string) => boolean;
  notes: LessonNote[];
  addNote: (lessonId: string, lessonTitle: string, content: string, timestampSeconds?: number) => void;
  deleteNote: (id: string) => void;
  getNotesForLesson: (lessonId: string) => LessonNote[];
  /** Câu trắc nghiệm làm sai cần ôn lại. */
  reviews: ReviewItem[];
  recordQuizResult: (results: QuizResultEntry[]) => void;
  /** Trả lời một câu khi ôn; trả về đúng hay sai. */
  answerReviewItem: (id: string, chosen: string) => boolean;
  removeReview: (id: string) => void;
  /** true khi đang lưu trên máy chủ theo tài khoản (đã đăng nhập). */
  isSynced: boolean;
  isBookmarksModalOpen: boolean;
  openBookmarksModal: () => void;
  openModal: () => void;
  closeBookmarksModal: () => void;
}

const BookmarksContext = createContext<BookmarksContextType | undefined>(undefined);

const STORAGE_KEY = "dmklab_study_v2";
// Khoá cũ (chỉ bài lưu và ghi chú, không biết của ai): đọc một lần rồi chuyển sang khoá mới như dữ liệu của khách.
const OLD_BOOKMARKS_KEY = "dmklab_bookmarks_data";
const OLD_NOTES_KEY = "dmklab_notes_data";

function readLocal(): StudyData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const raw = JSON.parse(saved);
      return parseStudyData(raw, typeof raw?.owner === "string" ? raw.owner : null);
    }
    // Bản cũ tự thêm 2 bài lưu và 2 ghi chú mẫu (id les-0x/note-0x) cho mọi người: bỏ chúng khi chuyển.
    const isDemo = (id: string) => /^(les|note)-0[12]$/.test(id);
    const oldB = JSON.parse(localStorage.getItem(OLD_BOOKMARKS_KEY) || "[]") as BookmarkedLesson[];
    const oldN = JSON.parse(localStorage.getItem(OLD_NOTES_KEY) || "[]") as LessonNote[];
    localStorage.removeItem(OLD_BOOKMARKS_KEY);
    localStorage.removeItem(OLD_NOTES_KEY);
    return {
      ...emptyStudyData(null),
      updatedAt: Date.now(),
      bookmarks: oldB.filter((b) => !isDemo(b.id)),
      notes: oldN.filter((n) => !isDemo(n.id)),
    };
  } catch {
    return emptyStudyData(null);
  }
}

export const BookmarksProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [data, setData] = useState<StudyData>(() => emptyStudyData(null));
  const [isBookmarksModalOpen, setIsBookmarksModalOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  const loadedRef = useRef(false);
  const dirtyRef = useRef(false);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSync = useRef(0);

  /** Hỏi máy chủ đang đăng nhập ai, rồi gộp dữ liệu trên máy với dữ liệu của tài khoản đó. */
  const sync = useCallback(async () => {
    lastSync.current = Date.now();
    const me = await api.getMyProfile().catch(() => null);
    if (!me) {
      setUserId(null);
      // Đã đăng xuất: không để người dùng máy sau thấy bài lưu của tài khoản trước (dữ liệu vẫn còn trên máy chủ).
      if (dataRef.current.owner !== null) setData(emptyStudyData(null));
      return;
    }
    let server: StudyData;
    try {
      server = parseStudyData(await api.getStudyData(), me.id);
    } catch {
      return; // máy chủ lỗi: giữ dữ liệu trên máy, lần sau gộp tiếp
    }
    const { data: merged, push } = reconcile(dataRef.current, server, me.id);
    dirtyRef.current = push;
    setUserId(me.id);
    setData(merged);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const local = readLocal();
      dataRef.current = local; // sync() bên dưới đọc ngay, trước khi effect cập nhật ref
      setData(local);
      loadedRef.current = true;
      void sync();
    }, 0);
    // Quay lại tab sau một lúc (có thể vừa đăng nhập ở tab khác hay sửa trên máy khác): đồng bộ lại.
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastSync.current > 60_000) void sync();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sync]);

  // Mỗi lần dữ liệu đổi: ghi vào trình duyệt; nếu là thay đổi của em và đã đăng nhập thì gửi lên máy chủ (gộp các lần sửa sát nhau).
  useEffect(() => {
    if (!loadedRef.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
    if (!dirtyRef.current || !userId || data.owner !== userId) return;
    dirtyRef.current = false;
    if (pushTimer.current) clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(() => {
      const { updatedAt, bookmarks, notes, reviews } = dataRef.current;
      api.saveStudyData({ updatedAt, bookmarks, notes, reviews }).catch(() => {
        dirtyRef.current = true; // lần sửa sau sẽ gửi lại cả khối
      });
    }, 1200);
  }, [data, userId]);

  const update = (fn: (d: StudyData) => Partial<StudyData>) => {
    dirtyRef.current = true;
    setData((prev) => ({ ...prev, ...fn(prev), updatedAt: Date.now() }));
  };

  const toggleBookmark = (lesson: { id: string; title: string; grade?: string; subject?: string }) =>
    update((d) => ({
      bookmarks: d.bookmarks.some((l) => l.id === lesson.id)
        ? d.bookmarks.filter((l) => l.id !== lesson.id)
        : [
            ...d.bookmarks,
            {
              id: lesson.id,
              title: lesson.title,
              grade: lesson.grade || "",
              subject: lesson.subject || "",
              savedAt: new Date().toLocaleDateString("vi-VN"),
            },
          ],
    }));

  const addNote = (lessonId: string, lessonTitle: string, content: string, timestampSeconds?: number) =>
    update((d) => ({
      notes: [
        {
          id: `note-${Date.now()}`,
          lessonId,
          lessonTitle,
          timestampSeconds,
          content,
          createdAt: new Date().toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }),
        },
        ...d.notes,
      ],
    }));

  const deleteNote = (id: string) => update((d) => ({ notes: d.notes.filter((n) => n.id !== id) }));

  const recordQuizResult = (results: QuizResultEntry[]) => update((d) => ({ reviews: recordQuiz(d.reviews, results, Date.now()) }));

  const answerReviewItem = (id: string, chosen: string) => {
    const item = data.reviews.find((r) => r.id === id);
    if (!item) return false;
    const next = answerReview(item, chosen, Date.now());
    update((d) => ({
      reviews: next ? d.reviews.map((r) => (r.id === id ? next : r)) : d.reviews.filter((r) => r.id !== id),
    }));
    return chosen === item.correctAnswer;
  };

  const removeReview = (id: string) => update((d) => ({ reviews: d.reviews.filter((r) => r.id !== id) }));

  return (
    <BookmarksContext.Provider
      value={{
        bookmarkedLessons: data.bookmarks,
        bookmarks: data.bookmarks,
        toggleBookmark,
        isBookmarked: (lessonId) => data.bookmarks.some((l) => l.id === lessonId),
        notes: data.notes,
        addNote,
        deleteNote,
        getNotesForLesson: (lessonId) => data.notes.filter((n) => n.lessonId === lessonId),
        reviews: data.reviews,
        recordQuizResult,
        answerReviewItem,
        removeReview,
        isSynced: Boolean(userId),
        isBookmarksModalOpen,
        openBookmarksModal: () => setIsBookmarksModalOpen(true),
        openModal: () => setIsBookmarksModalOpen(true),
        closeBookmarksModal: () => setIsBookmarksModalOpen(false),
      }}
    >
      {children}
    </BookmarksContext.Provider>
  );
};

export const useBookmarks = (): BookmarksContextType => {
  const context = useContext(BookmarksContext);
  if (!context) {
    throw new Error("useBookmarks must be used within a BookmarksProvider");
  }
  return context;
};
