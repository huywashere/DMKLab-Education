"use client";

import React from "react";
import Image from "next/image";
import { Lesson } from "@/types";
import { Play } from "@/components/icons";
import { PiArrowUpRightBold } from "react-icons/pi";
import { CORAL_OUTLINE, PASTEL } from "./pastel";

const formatDuration = (secs: number, isVi: boolean) => {
  if (!secs) return null;
  const m = Math.max(1, Math.round(secs / 60));
  return isVi ? `${m} phút` : `${m} min`;
};

/** Thẻ bài học (ảnh/biểu tượng phát, thời lượng, môn, lớp): dùng ở "Bài học mới" trang chủ và trang Video. */
export const LessonCard: React.FC<{ lesson: Lesson; index: number; isVi: boolean; onOpen: (lesson: Lesson) => void }> = ({
  lesson,
  index,
  isVi,
  onOpen,
}) => {
  const tone = PASTEL[index % PASTEL.length];
  const duration = formatDuration(lesson.durationSeconds, isVi);
  return (
    <button
      type="button"
      onClick={() => onOpen(lesson)}
      className="group text-left cursor-pointer rounded-[24px] bg-white dark:bg-[#121B30] ring-1 ring-black/[0.06] dark:ring-white/10 p-2.5 hover:-translate-y-1 hover:shadow-[0_18px_40px_-24px_rgba(29,37,64,0.45)] transition-[transform,box-shadow] duration-300"
    >
      <span className={`relative block h-40 rounded-[18px] overflow-hidden ${tone.card}`}>
        {lesson.thumbnailUrl ? (
          <Image src={lesson.thumbnailUrl} alt="" fill unoptimized className="object-cover" />
        ) : (
          <span className={`absolute inset-0 grid place-items-center ${tone.ink}`}>
            <span className="w-14 h-14 rounded-2xl bg-white/80 dark:bg-white/10 grid place-items-center">
              <Play className="w-6 h-6 ml-0.5 fill-current" />
            </span>
          </span>
        )}
        {duration && (
          <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-white/95 dark:bg-slate-900/90 text-xs font-semibold text-[#1D2540] dark:text-white">
            {duration}
          </span>
        )}
      </span>
      <span className="block px-2 pt-3 pb-2">
        {lesson.subjectName && (
          <span className={`inline-block max-w-full truncate px-2.5 py-0.5 rounded-full text-xs font-semibold ${tone.chip} ${tone.ink}`}>
            {lesson.subjectName}
          </span>
        )}
        <span className="mt-2 block text-base font-bold leading-snug line-clamp-2 text-[#1D2540] dark:text-white">{lesson.title}</span>
        <span className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs text-[#6B7088] dark:text-slate-400 truncate">{lesson.gradeName ?? (isVi ? "Bài học" : "Lesson")}</span>
          <span className={CORAL_OUTLINE}>
            {isVi ? "Vào học" : "Start"}
            <PiArrowUpRightBold className="w-3.5 h-3.5" />
          </span>
        </span>
      </span>
    </button>
  );
};
