"use client";

import React, { useState } from "react";
import { useBookmarks } from "@/lib/bookmarks/BookmarksContext";
import { X, Trash2, Search } from "@/components/icons";
import { PASTEL, EYEBROW, HEADING } from "@/features/student/home/pastel";

interface BookmarksModalProps {
  onSelectLesson?: (lessonId: string) => void;
}

const TAB = "flex-1 sm:flex-none h-10 px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer";
const TAB_ON = "bg-[#1D2540] text-white dark:bg-white dark:text-[#1D2540]";
const TAB_OFF = "text-[#1D2540]/70 hover:text-[#1D2540] dark:text-slate-300 dark:hover:text-white";

export const BookmarksModal: React.FC<BookmarksModalProps> = ({ onSelectLesson }) => {
  const {
    isBookmarksModalOpen,
    closeBookmarksModal,
    bookmarkedLessons,
    toggleBookmark,
    notes,
    deleteNote,
  } = useBookmarks();

  const [activeTab, setActiveTab] = useState<"bookmarks" | "notes">("bookmarks");
  const [searchTerm, setSearchTerm] = useState("");

  if (!isBookmarksModalOpen) return null;

  const filteredBookmarks = bookmarkedLessons.filter(
    (b) =>
      b.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.subject.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredNotes = notes.filter(
    (n) =>
      n.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
      n.lessonTitle.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleLessonClicked = (lessonId: string) => {
    closeBookmarksModal();
    if (onSelectLesson) {
      onSelectLesson(lessonId);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1D2540]/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className="bg-[#FBFAF3] dark:bg-[#0B1120] rounded-[28px] max-w-2xl w-full p-5 sm:p-6 shadow-2xl ring-1 ring-[#1D2540]/10 dark:ring-white/10 space-y-5 text-[#1D2540] dark:text-slate-100 max-h-[88vh] flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bookmarks-title"
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div>
            <p className={EYEBROW}>Ôn tập</p>
            <h2 id="bookmarks-title" className={`${HEADING} mt-1 text-xl sm:text-2xl`}>Bài đã lưu & ghi chú</h2>
          </div>
          <button
            type="button"
            onClick={closeBookmarksModal}
            aria-label="Đóng"
            className="grid place-items-center h-10 w-10 rounded-full text-[#1D2540]/60 hover:bg-white hover:text-[#1D2540] dark:text-slate-400 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div role="tablist" className="flex rounded-full bg-[#F3F1E7] dark:bg-white/5 p-1">
            <button type="button" role="tab" aria-selected={activeTab === "bookmarks"} onClick={() => setActiveTab("bookmarks")} className={`${TAB} ${activeTab === "bookmarks" ? TAB_ON : TAB_OFF}`}>
              Bài đã lưu ({bookmarkedLessons.length})
            </button>
            <button type="button" role="tab" aria-selected={activeTab === "notes"} onClick={() => setActiveTab("notes")} className={`${TAB} ${activeTab === "notes" ? TAB_ON : TAB_OFF}`}>
              Ghi chú ({notes.length})
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#1D2540]/40 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm trong mục đã lưu..."
              aria-label="Tìm trong mục đã lưu"
              className="w-full sm:w-60 h-10 pl-10 pr-4 rounded-full bg-white dark:bg-white/5 ring-1 ring-[#1D2540]/12 dark:ring-white/10 text-sm text-[#1D2540] dark:text-slate-100 placeholder:text-[#1D2540]/40 outline-none focus:ring-2 focus:ring-[#1D2540] dark:focus:ring-white"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {activeTab === "bookmarks" ? (
            filteredBookmarks.length > 0 ? (
              filteredBookmarks.map((item, i) => (
                <div key={item.id} className="p-4 rounded-3xl bg-white dark:bg-white/5 ring-1 ring-[#1D2540]/8 dark:ring-white/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span aria-hidden="true" className={`grid place-items-center w-10 h-10 rounded-2xl shrink-0 text-sm font-bold ${PASTEL[i % PASTEL.length].chip} ${PASTEL[i % PASTEL.length].ink}`}>
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs text-[#1D2540]/60 dark:text-slate-400 truncate">
                        {[item.subject, item.grade, item.savedAt].filter(Boolean).join(" · ")}
                      </p>
                      <h3 className="font-semibold text-sm sm:text-base truncate">{item.title}</h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLessonClicked(item.id)}
                      className="h-10 px-4 rounded-full bg-[#CC4A25] hover:bg-[#B53F1E] text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Học ngay
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(item)}
                      aria-label={`Bỏ lưu bài ${item.title}`}
                      title="Bỏ lưu bài học"
                      className="grid place-items-center h-10 w-10 rounded-full text-[#1D2540]/50 hover:text-[#CC4A25] hover:bg-[#FCE4DB] dark:text-slate-400 dark:hover:bg-white/10 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12 space-y-1">
                <p className="font-semibold">Chưa có bài học nào được lưu.</p>
                <p className="text-sm text-[#1D2540]/60 dark:text-slate-400">Bấm “Lưu xem lại” khi đang xem bài giảng để ôn lại sau.</p>
              </div>
            )
          ) : filteredNotes.length > 0 ? (
            filteredNotes.map((note) => (
              <div key={note.id} className="p-4 rounded-3xl bg-white dark:bg-white/5 ring-1 ring-[#1D2540]/8 dark:ring-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-sm truncate">{note.lessonTitle}</span>
                    {typeof note.timestampSeconds === "number" && (
                      <span className="px-2 py-0.5 rounded-full bg-[#F3F1E7] dark:bg-white/10 font-mono text-xs font-semibold shrink-0">
                        {Math.floor(note.timestampSeconds / 60)}:{(note.timestampSeconds % 60).toString().padStart(2, "0")}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-xs text-[#1D2540]/50 dark:text-slate-500">{note.createdAt}</span>
                    <button
                      type="button"
                      onClick={() => deleteNote(note.id)}
                      aria-label="Xóa ghi chú"
                      title="Xóa ghi chú"
                      className="grid place-items-center h-9 w-9 rounded-full text-[#1D2540]/50 hover:text-[#CC4A25] hover:bg-[#FCE4DB] dark:text-slate-400 dark:hover:bg-white/10 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[#1D2540]/85 dark:text-slate-200">{note.content}</p>

                <button
                  type="button"
                  onClick={() => handleLessonClicked(note.lessonId)}
                  className="text-sm font-semibold text-[#B8431F] dark:text-[#FF9C7F] hover:underline cursor-pointer"
                >
                  Mở lại bài học →
                </button>
              </div>
            ))
          ) : (
            <div className="text-center py-12 space-y-1">
              <p className="font-semibold">Em chưa ghi chú cho bài học nào.</p>
              <p className="text-sm text-[#1D2540]/60 dark:text-slate-400">Mở bài học, vào tab “Lý thuyết & ghi chú” để lưu ý chính.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
