"use client";

import React from "react";
import Image from "next/image";
import "./HomeHero.css";
import { AiTutorMascot } from "./AiTutorMascot";
import { Lesson } from "@/types";
import { Play } from "@/components/icons";

interface HomeHeroProps {
  isVi: boolean;
  featuredLessons: Lesson[];
  onOpenLesson: (lesson: Lesson) => void;
  onChooseGrade: () => void;
  onOpenRegister?: () => void;
  onOpenContact?: () => void;
}

const formatDuration = (secs: number, isVi: boolean) => {
  if (!secs) return null;
  const m = Math.max(1, Math.round(secs / 60));
  return isVi ? `${m} phút` : `${m} min`;
};

/** Ảnh minh hoạ do người dùng cung cấp, đã nén WebP và giữ nền trong suốt. */
const ProblemStrip: React.FC<{ isVi: boolean }> = ({ isVi }) => (
  <figure className="dmk-hero-art relative mt-14 overflow-hidden bg-[#F5F4F1] sm:mt-20 dark:bg-[#0B1120]">
    <Image
      src="/img-web/clean-3d-tilt.webp"
      alt={isVi ? "Các thẻ bài tập Toán và lập trình xếp nghiêng" : "Tilted math and coding practice cards"}
      width={3840}
      height={1158}
      sizes="100vw"
      className="block h-auto w-full"
    />
  </figure>
);

export const HomeHero: React.FC<HomeHeroProps> = ({
  isVi,
  featuredLessons,
  onOpenLesson,
  onChooseGrade,
  onOpenRegister,
  onOpenContact,
}) => {
  const lessons = featuredLessons.slice(0, 4);
  // Nút nổi khối: viền đậm ở đáy, bấm xuống thì nút lún xuống.
  const chunky =
    "inline-flex items-center justify-center h-12 px-8 rounded-full text-base font-semibold transition-[transform,box-shadow,background-color] active:translate-y-1 active:shadow-none cursor-pointer whitespace-nowrap";

  return (
    <section className="text-[#111111] dark:text-white">
      {/* Nền xám ấm kéo lên dưới thanh điều hướng trong suốt (thanh cao 64px). */}
      <div className="bg-[#F2F1EE] dark:bg-[#0B1120]">
        {/* Ảnh nền trời của DMKLab phủ khoảng sau tiêu đề, kéo lên dưới thanh điều hướng trong suốt (cao 64px). */}
        <div className="relative isolate -mt-16 pt-16 pb-16 sm:pb-28 overflow-hidden">
          <Image
            src="/img-web/hero-sky.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            className="-z-10 object-cover object-[right_bottom]"
          />
          {/* Quầng sáng mờ sau khối chữ để chữ vẫn đọc rõ khi hình vẽ nằm phía sau (màn hẹp, ~1000px). */}
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 dark:hidden"
            style={{ background: "radial-gradient(ellipse 42% 58% at 50% 48%, rgba(188,190,250,0.94), rgba(188,190,250,0.7) 55%, transparent 82%)" }}
          />
          <span aria-hidden="true" className="absolute inset-0 -z-10 hidden dark:block bg-[#0B1120]/75" />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 text-center">
          <h1 className="font-[family-name:var(--font-serif-display)] text-[40px] sm:text-6xl font-medium leading-[1.08] tracking-[-0.02em] text-balance">
            {isVi ? (
              <>
                Gia sư riêng cho em, từ <em>lớp 1</em> đến <em>lớp 12</em>
              </>
            ) : (
              <>
                Your personal tutor, from <em>grade 1</em> to <em>grade 12</em>
              </>
            )}
          </h1>
          <p className="mt-5 mx-auto max-w-xl text-base sm:text-lg leading-relaxed text-[#3B3770] dark:text-slate-300">
            {isVi
              ? "Bài học theo chương trình GDPT 2018: video ngắn, trắc nghiệm có giải thích và gia sư AI gợi ý khi em bí."
              : "Lessons that follow the national curriculum: short videos, quizzes with explanations and an AI tutor that hints when you're stuck."}
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
            <button
              type="button"
              onClick={() => (lessons.length > 0 ? onOpenLesson(lessons[0]) : onChooseGrade())}
              className={`${chunky} bg-[#15803D] hover:bg-[#178A42] text-white shadow-[0_4px_0_#0E5A2B]`}
            >
              {isVi ? "Em là học sinh" : "I'm a learner"}
            </button>
            <button
              type="button"
              onClick={onOpenRegister || onOpenContact || onChooseGrade}
              className={`${chunky} bg-white hover:bg-[#FAFAFA] text-[#4A4A4A] dark:bg-slate-800 dark:text-slate-200 shadow-[0_4px_0_#DEDCD8] dark:shadow-[0_4px_0_#020617]`}
            >
              {isVi ? "Tôi là phụ huynh hoặc giáo viên" : "I'm a parent or teacher"}
            </button>
          </div>
          {onOpenContact && (
            <p className="mt-6 text-sm text-[#3B3770] dark:text-slate-300">
              <button type="button" onClick={onOpenContact} className="underline underline-offset-4 hover:text-[#111111] dark:hover:text-white cursor-pointer">
                {isVi ? "Trường học muốn triển khai? Liên hệ DMKLab" : "Schools: contact DMKLab"}
              </button>
            </p>
          )}
        </div>
        </div>

        <ProblemStrip isVi={isVi} />
      </div>

      {/* Giới thiệu gia sư AI với linh vật động và tiêu đề chữ có chân. */}
      <div className="relative bg-gradient-to-b from-[#F2F1EE] to-white dark:from-[#0B1120] dark:to-[#0B1120] pt-16 sm:pt-20 pb-4 text-center">
        <span aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 top-24 w-16 h-36 rounded-t-2xl bg-gradient-to-b from-black/[0.04] to-transparent dark:from-white/[0.05]" />
        <div className="relative mx-auto h-20 w-20 drop-shadow-[0_8px_10px_rgba(75,185,81,0.18)]">
          <AiTutorMascot interactive />
        </div>
        <h2 className="relative mt-8 px-4 font-[family-name:var(--font-serif-display)] text-[34px] sm:text-5xl font-medium leading-[1.1] tracking-[-0.02em] text-balance">
          {isVi ? "Gặp gia sư AI, người bạn học riêng của em" : "Meet your AI tutor"}
        </h2>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28 pb-4">
        <h2 className="max-w-3xl text-3xl sm:text-5xl font-semibold leading-[1.12] tracking-[-0.04em] text-balance">
          {isVi ? "Học hiểu thay vì học thuộc." : "Understand, don't memorise."}{" "}
          <span className="text-[#9A9A9A] dark:text-slate-500">
            {isVi
              ? "Mỗi bài một video ngắn, vài câu trắc nghiệm có giải thích, và một gia sư chỉ gợi ý, không làm hộ."
              : "Each lesson has a short video, a few quiz questions with explanations, and a tutor that hints instead of answering."}
          </span>
        </h2>
      </div>

      {/* Bài mới xuất bản (từ /catalog): chỉ hiện khi có bài thật */}
      {lessons.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-16">
          <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{isVi ? "Bài học mới" : "New lessons"}</h2>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {lessons.map((lesson) => {
              const color = lesson.subjectColor || "#3B5BDB";
              const duration = formatDuration(lesson.durationSeconds, isVi);
              return (
                <button key={lesson.id} type="button" onClick={() => onOpenLesson(lesson)} className="group text-left cursor-pointer">
                  <span className="relative h-44 rounded-[20px] bg-[#F3F3F3] dark:bg-slate-900 grid place-items-center group-hover:bg-[#EBEBEB] dark:group-hover:bg-slate-800 transition-colors">
                    <span className="w-16 h-16 rounded-2xl grid place-items-center" style={{ backgroundColor: `${color}1F`, color }}>
                      <Play className="w-6 h-6 ml-0.5" style={{ fill: color }} />
                    </span>
                    {duration && (
                      <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 text-xs font-semibold">{duration}</span>
                    )}
                  </span>
                  <span className="mt-3 block text-base font-semibold leading-snug line-clamp-2">{lesson.title}</span>
                  <span className="mt-0.5 block text-sm text-[#6B6B6B] dark:text-slate-400 truncate">
                    {[lesson.subjectName, lesson.gradeName].filter(Boolean).join(" · ") || (isVi ? "Bài học" : "Lesson")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
