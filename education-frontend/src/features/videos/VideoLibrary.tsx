"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Lesson } from "@/types";
import { api } from "@/lib/api";
import { Loader } from "@/components/ui/Loader";
import { PiMagnifyingGlassBold } from "react-icons/pi";
import { LessonCard } from "@/features/student/home/LessonCard";
import { EYEBROW, HEADING } from "@/features/student/home/pastel";

const LIMIT = 24; // tối đa của /catalog/lessons/featured
const ALL = "";
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

/** Video bài giảng mới nhất: tìm theo tên/môn, lọc theo lớp. Xem đủ mọi môn ở khối "Học theo lớp" bên dưới trang. */
export const VideoLibrary: React.FC<{ onOpenLesson: (lesson: Lesson) => void }> = ({ onOpenLesson }) => {
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [grade, setGrade] = useState(ALL);

  useEffect(() => {
    let alive = true;
    api
      .getFeaturedLessons(LIMIT)
      .then((list) => alive && setLessons(list.filter((l) => l.videoUrl)))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const grades = useMemo(
    () => [...new Set((lessons ?? []).map((l) => l.gradeName).filter((g): g is string => !!g))].sort((a, b) => a.localeCompare(b, "vi", { numeric: true })),
    [lessons]
  );
  const shown = useMemo(() => {
    const q = fold(query.trim());
    return (lessons ?? []).filter(
      (l) => (grade === ALL || l.gradeName === grade) && (!q || fold(`${l.title} ${l.subjectName ?? ""}`).includes(q))
    );
  }, [lessons, grade, query]);

  const chip = (active: boolean) =>
    `min-h-10 px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
      active
        ? "bg-[#1D2540] dark:bg-white text-white dark:text-[#1D2540]"
        : "bg-white ring-1 ring-black/[0.08] dark:bg-slate-800 dark:ring-0 text-[#1D2540] dark:text-slate-200 hover:bg-[#F1EFE4] dark:hover:bg-slate-700"
    }`;

  return (
    <section aria-labelledby="video-heading" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-6">
      <p className={EYEBROW}>Video bài giảng</p>
      <h1 id="video-heading" className={`mt-3 text-4xl sm:text-5xl leading-[1.15] ${HEADING}`}>
        Học qua video
      </h1>
      <p className="mt-3 text-base sm:text-lg text-[#4A5068] dark:text-slate-400">
        Các video mới nhất ở trên. Muốn xem đủ mọi môn, em chọn lớp ở phần &ldquo;Học theo lớp&rdquo; bên dưới.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative sm:w-80">
          <span className="sr-only">Tìm video theo tên bài hoặc môn</span>
          <PiMagnifyingGlassBold aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7088]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm bài, ví dụ: phân số"
            className="w-full h-11 pl-10 pr-4 rounded-full bg-white dark:bg-slate-800 ring-1 ring-black/[0.08] dark:ring-white/10 text-sm text-[#1D2540] dark:text-white placeholder:text-[#8A8FA3] focus:outline-none focus:ring-2 focus:ring-[#5146C9]"
          />
        </label>
        {grades.length > 1 && (
          <div role="group" aria-label="Lọc theo lớp" className="flex flex-wrap gap-2">
            {[ALL, ...grades].map((g) => (
              <button key={g || "all"} type="button" aria-pressed={grade === g} onClick={() => setGrade(g)} className={chip(grade === g)}>
                {g || "Tất cả"}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 min-h-[160px]">
        {failed ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-[#4A5068] dark:text-slate-300">
            Không kết nối được máy chủ nên chưa tải được video.
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setLessons(null);
                setAttempt((n) => n + 1);
              }}
              className="min-h-10 px-4 rounded-full bg-[#1D2540] dark:bg-white text-white dark:text-[#1D2540] font-semibold cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : lessons === null ? (
          <div className="flex py-10 text-[#9A9A9A]">
            <Loader size={32} label="Đang tải video" />
          </div>
        ) : shown.length === 0 ? (
          <p className="py-10 text-sm text-[#6B6B6B] dark:text-slate-400">
            {lessons.length === 0 ? "Chưa có video nào được xuất bản." : "Không có video khớp. Em thử từ khoá khác hoặc chọn lớp ở dưới nhé."}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {shown.map((lesson, i) => (
              <LessonCard key={lesson.id} lesson={lesson} index={i} isVi onOpen={onOpenLesson} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
