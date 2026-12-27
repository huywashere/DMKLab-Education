"use client";

import React from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import "./HomeHero.css";
import { AiTutorMascot } from "./AiTutorMascot";
import { Lesson } from "@/types";
import { Play } from "@/components/icons";
import {
  PiArrowUpRightBold,
  PiChatsCircleDuotone,
  PiCheckCircleFill,
  PiListChecksDuotone,
  PiPlantDuotone,
  PiVideoDuotone,
  PiXCircleFill,
} from "react-icons/pi";
import { CORAL_OUTLINE, CREAM, EYEBROW, HEADING, PASTEL } from "./pastel";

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
  <figure className="dmk-hero-art relative mt-14 overflow-hidden sm:mt-20">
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
  const reduceMotion = useReducedMotion();
  const lessons = featuredLessons.slice(0, 4);
  // Nút nổi khối: viền đậm ở đáy, bấm xuống thì nút lún xuống.
  const chunky =
    "inline-flex items-center justify-center h-12 px-8 rounded-full text-base font-semibold transition-[transform,box-shadow,background-color] active:translate-y-1 active:shadow-none cursor-pointer whitespace-nowrap";

  return (
    <section className="text-[#111111] dark:text-white">
      {/* Ảnh nền trời của DMKLab phủ cả tiêu đề lẫn dải thẻ, kéo lên dưới thanh điều hướng trong suốt (cao 64px). */}
      <div className="relative isolate -mt-16 pt-16 overflow-hidden bg-[#F2F1EE] dark:bg-[#0B1120]">
        <Image
          src="/img-web/hero-sky.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="-z-10 object-cover object-[right_bottom]"
        />
        <span aria-hidden="true" className="absolute inset-0 -z-10 hidden dark:block bg-[#0B1120]/75" />
        <div className="relative isolate">
          {/* Quầng sáng mờ sau khối chữ để chữ vẫn đọc rõ khi hình vẽ nằm phía sau (màn hẹp, ~1000px). */}
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 dark:hidden"
            style={{ background: "radial-gradient(ellipse 42% 58% at 50% 48%, rgba(188,190,250,0.94), rgba(188,190,250,0.7) 55%, transparent 82%)" }}
          />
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

      {/* Phần thân kiểu thẻ pastel trên nền kem: 4 điểm mạnh → 3 bước học → bài học mới. */}
      <div className={`${CREAM} pb-6`}>
        {/* Bốn điểm mạnh dạng thẻ nhỏ. */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { icon: PiVideoDuotone, t: isVi ? "Video ngắn theo SGK" : "Short textbook videos", d: isVi ? "Mỗi bài vài phút, xem lại bao nhiêu cũng được" : "A few minutes each, rewatch anytime" },
              { icon: PiListChecksDuotone, t: isVi ? "Trắc nghiệm có giải thích" : "Quizzes with explanations", d: isVi ? "Sai ở đâu, hiểu ngay vì sao" : "See why an answer is wrong" },
              { icon: PiChatsCircleDuotone, t: isVi ? "Gia sư AI 24/7" : "AI tutor 24/7", d: isVi ? "Bí bài thì hỏi, giải từng bước" : "Ask when stuck, step by step" },
              { icon: PiPlantDuotone, t: isVi ? "Học theo nhịp của em" : "Learn at your pace", d: isVi ? "Dừng ở đâu, học tiếp ở đó" : "Resume where you stopped" },
            ].map((f, i) => (
              <li key={f.t} className={`flex items-center gap-3 rounded-2xl p-3.5 ${PASTEL[i].card}`}>
                <span className="w-11 h-11 rounded-xl bg-white dark:bg-white/10 grid place-items-center shrink-0 text-[#1D2540] dark:text-white">
                  <f.icon className="w-5 h-5" />
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm font-bold ${PASTEL[i].ink}`}>{f.t}</span>
                  <span className={`block text-[13px] leading-snug opacity-80 ${PASTEL[i].ink}`}>{f.d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Giới thiệu gia sư AI với linh vật động và tiêu đề chữ có chân (giữ như bản cũ). */}
        <div className="relative pt-20 sm:pt-24 text-center">
          <span aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 top-28 w-16 h-36 rounded-t-2xl bg-gradient-to-b from-black/[0.04] to-transparent dark:from-white/[0.05]" />
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 48, scale: 0.88 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: false, amount: 0.55 }}
            transition={{ duration: reduceMotion ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto h-20 w-20 drop-shadow-[0_8px_10px_rgba(75,185,81,0.18)]"
          >
            <AiTutorMascot interactive />
          </motion.div>
          <h2 className="relative mt-8 px-4 font-[family-name:var(--font-serif-display)] text-[34px] sm:text-5xl font-medium leading-[1.1] tracking-[-0.02em] text-balance">
            {isVi ? "Gặp gia sư AI, người bạn học riêng của em" : "Meet your AI tutor"}
          </h2>
        </div>

        {/* Học trong 3 bước: tiêu đề trái, mô tả phải; ba thẻ màu có hình. */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28">
          <div className="grid lg:grid-cols-2 gap-6 lg:gap-16 items-end">
            <div>
              <p className={EYEBROW}>{isVi ? "Cách học ở DMKLab" : "How DMKLab works"}</p>
              <h2 className={`mt-3 text-4xl sm:text-5xl leading-[1.15] ${HEADING}`}>
                {isVi ? "Học hiểu trong 3 bước nhỏ" : "Understand in 3 small steps"}
              </h2>
            </div>
            <p className="text-base sm:text-lg leading-relaxed text-[#4A5068] dark:text-slate-300 lg:pb-1">
              {isVi
                ? "Học hiểu thay vì học thuộc: mỗi bài một video ngắn, vài câu trắc nghiệm có giải thích, và một gia sư chỉ gợi ý chứ không làm hộ."
                : "Understand, don't memorise: a short video, a few explained quiz questions and a tutor that hints instead of answering."}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                n: "01",
                t: isVi ? "Xem video ngắn" : "Watch a short video",
                d: isVi ? "Bài giảng bám sát sách giáo khoa, chia nhỏ từng ý cho dễ nhớ." : "Lessons follow the textbook, one idea at a time.",
                art: (
                  <span className="relative block h-full w-full">
                    <Image src="/img-web/background-hoc-tap-001.webp" alt="" fill unoptimized className="object-cover" />
                    <span className="absolute inset-0 grid place-items-center">
                      <span className="w-14 h-14 rounded-full bg-white/95 grid place-items-center shadow-lg">
                        <Play className="w-6 h-6 ml-0.5 text-[#1D2540] fill-[#1D2540]" />
                      </span>
                    </span>
                  </span>
                ),
              },
              {
                n: "02",
                t: isVi ? "Làm trắc nghiệm" : "Take the quiz",
                d: isVi ? "Biết ngay đúng sai, đọc lời giải để hiểu vì sao." : "Instant feedback with an explanation.",
                art: (
                  <span className="h-full w-full grid place-items-center bg-white/70 dark:bg-white/5 p-5">
                    <span className="w-full max-w-[15rem] space-y-2 text-sm font-semibold text-[#1D2540] dark:text-white">
                      <span className="block">1/2 + 1/3 = ?</span>
                      <span className="flex items-center justify-between rounded-xl px-3 py-2 bg-white dark:bg-white/10 ring-1 ring-[#F3B4A2] text-[#A93A1B] dark:text-[#FFB39C]">
                        2/5 <PiXCircleFill className="w-4 h-4" />
                      </span>
                      <span className="flex items-center justify-between rounded-xl px-3 py-2 bg-white dark:bg-white/10 ring-1 ring-[#8CCDB5] text-[#1F5B48] dark:text-[#9FE1CB]">
                        5/6 <PiCheckCircleFill className="w-4 h-4" />
                      </span>
                    </span>
                  </span>
                ),
              },
              {
                n: "03",
                t: isVi ? "Hỏi gia sư AI khi bí" : "Ask the AI tutor",
                d: isVi ? "Gia sư gợi ý từng bước, em tự tìm ra đáp án." : "Step-by-step hints so you find the answer.",
                art: (
                  <span className="h-full w-full grid place-items-center bg-white/60 dark:bg-white/5">
                    <span className="h-24 w-24">
                      <AiTutorMascot interactive />
                    </span>
                  </span>
                ),
              },
            ].map((s, i) => (
              <div key={s.n} className={`rounded-[28px] p-5 sm:p-6 flex flex-col ${PASTEL[i].card}`}>
                <div className="flex items-start justify-between gap-3">
                  <h3 className={`text-xl sm:text-2xl font-bold ${PASTEL[i].ink}`}>{s.t}</h3>
                  <span className={`shrink-0 w-10 h-10 rounded-xl grid place-items-center text-sm font-extrabold ${PASTEL[i].chip} ${PASTEL[i].ink}`}>{s.n}</span>
                </div>
                <p className={`mt-2 text-sm leading-relaxed opacity-85 ${PASTEL[i].ink}`}>{s.d}</p>
                <div className="mt-5 h-44 rounded-2xl overflow-hidden">{s.art}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Bài mới xuất bản (từ /catalog): chỉ hiện khi có bài thật. */}
        {lessons.length > 0 && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28">
            <p className={EYEBROW}>{isVi ? "Vừa xuất bản" : "Just published"}</p>
            <h2 className={`mt-3 text-4xl sm:text-5xl leading-[1.15] ${HEADING}`}>{isVi ? "Bài học mới" : "New lessons"}</h2>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {lessons.map((lesson, i) => {
                const tone = PASTEL[i % PASTEL.length];
                const duration = formatDuration(lesson.durationSeconds, isVi);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onOpenLesson(lesson)}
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
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
