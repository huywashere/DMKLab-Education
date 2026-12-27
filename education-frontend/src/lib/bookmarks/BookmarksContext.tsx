"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";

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

interface BookmarksContextType {
  bookmarkedLessons: BookmarkedLesson[];
  bookmarks: BookmarkedLesson[];
  toggleBookmark: (lesson: { id: string; title: string; grade?: string; subject?: string }) => void;
  isBookmarked: (lessonId: string) => boolean;
  notes: LessonNote[];
  addNote: (
    lessonId: string,
    lessonTitle: string,
    content: string,
    timestampSeconds?: number
  ) => void;
  deleteNote: (id: string) => void;
  getNotesForLesson: (lessonId: string) => LessonNote[];
  isBookmarksModalOpen: boolean;
  openBookmarksModal: () => void;
  openModal: () => void;
  closeBookmarksModal: () => void;
}

const BookmarksContext = createContext<BookmarksContextType | undefined>(undefined);

const STORAGE_KEY = "dmklab_bookmarks_data";
const NOTES_STORAGE_KEY = "dmklab_notes_data";

export const BookmarksProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [bookmarkedLessons, setBookmarkedLessons] = useState<BookmarkedLesson[]>([]);
  const [notes, setNotes] = useState<LessonNote[]>([]);

  const [isBookmarksModalOpen, setIsBookmarksModalOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedB = localStorage.getItem(STORAGE_KEY);
        // Bản cũ tự thêm 2 bài lưu và 2 ghi chú mẫu (id les-0x/note-0x) cho mọi người: bỏ chúng khi đọc lại.
        const isDemo = (id: string) => /^(les|note)-0[12]$/.test(id);
        if (savedB) setBookmarkedLessons((JSON.parse(savedB) as BookmarkedLesson[]).filter((l) => !isDemo(l.id)));
        const savedN = localStorage.getItem(NOTES_STORAGE_KEY);
        if (savedN) setNotes((JSON.parse(savedN) as LessonNote[]).filter((n) => !isDemo(n.id)));
      } catch {
        // Keep defaults when storage is unavailable
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const toggleBookmark = (lesson: {
    id: string;
    title: string;
    grade?: string;
    subject?: string;
  }) => {
    setBookmarkedLessons((prev) => {
      const exists = prev.some((l) => l.id === lesson.id);
      let updated: BookmarkedLesson[];
      if (exists) {
        updated = prev.filter((l) => l.id !== lesson.id);
      } else {
        updated = [
          ...prev,
          {
            id: lesson.id,
            title: lesson.title,
            grade: lesson.grade || "",
            subject: lesson.subject || "",
            savedAt: "Vừa xong",
          },
        ];
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const isBookmarked = (lessonId: string) => {
    return bookmarkedLessons.some((l) => l.id === lessonId);
  };

  const addNote = (
    lessonId: string,
    lessonTitle: string,
    content: string,
    timestampSeconds?: number
  ) => {
    const newNote: LessonNote = {
      id: `note-${Date.now()}`,
      lessonId,
      lessonTitle,
      timestampSeconds,
      content,
      createdAt:
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + " - Hôm nay",
    };
    setNotes((prev) => {
      const updated = [newNote, ...prev];
      try {
        localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const deleteNote = (id: string) => {
    setNotes((prev) => {
      const updated = prev.filter((n) => n.id !== id);
      try {
        localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const getNotesForLesson = (lessonId: string) => {
    return notes.filter((n) => n.lessonId === lessonId);
  };

  const openBookmarksModal = () => setIsBookmarksModalOpen(true);
  const closeBookmarksModal = () => setIsBookmarksModalOpen(false);

  return (
    <BookmarksContext.Provider
      value={{
        bookmarkedLessons,
        bookmarks: bookmarkedLessons,
        toggleBookmark,
        isBookmarked,
        notes,
        addNote,
        deleteNote,
        getNotesForLesson,
        isBookmarksModalOpen,
        openBookmarksModal,
        openModal: openBookmarksModal,
        closeBookmarksModal,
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
