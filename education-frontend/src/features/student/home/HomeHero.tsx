"use client";

import React from "react";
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

/** Một thẻ bài tập nhỏ trong dải thẻ nghiêng ở đầu trang (chỉ để minh hoạ). */
const ProblemCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="shrink-0 w-44 sm:w-56 h-56 sm:h-72 rounded-[22px] sm:rounded-[28px] bg-white dark:bg-slate-900 border border-black/[0.04] dark:border-slate-800 shadow-[0_40px_60px_-36px_rgba(40,30,10,0.28),0_2px_6px_rgba(0,0,0,0.04)] p-4 sm:p-5 flex flex-col gap-3 text-[#111111] dark:text-slate-100">
    <p className="text-[11px] sm:text-xs text-[#8A8A8A] dark:text-slate-400 leading-snug">{title}</p>
    <div className="flex-1 grid place-items-center">{children}</div>
  </div>
);

/** Dải thẻ bài tập xếp nghiêng, vẽ bằng mã với nội dung của DMKLab (không dùng ảnh của trang khác). */
const ProblemStrip: React.FC<{ isVi: boolean }> = ({ isVi }) => {
  const option = "w-full px-3 py-1.5 rounded-lg border text-xs sm:text-sm";
  const cards: { title: string; body: React.ReactNode }[] = [
    {
      title: isVi ? "Tính tổng hai phân số." : "Add the two fractions.",
      body: (
        <div className="w-full space-y-2 text-xs sm:text-sm">
          <div className="flex h-6 rounded-md overflow-hidden border border-[#E5E5E5] dark:border-slate-700">
            <span className="w-1/2 bg-[#F5B83D]" />
            <span className="w-1/2" />
          </div>
          <div className="flex h-6 rounded-md overflow-hidden border border-[#E5E5E5] dark:border-slate-700">
            <span className="w-1/3 bg-[#5B8DEF]" />
            <span className="w-2/3" />
          </div>
          <p className="pt-1 text-center font-semibold">1/2 + 1/3 = <span className="px-2 py-0.5 rounded bg-[#E8F7EF] text-[#15803D]">5/6</span></p>
        </div>
      ),
    },
    {
      title: isVi ? "Tìm góc còn thiếu của tam giác." : "Find the missing angle.",
      body: (
        <svg viewBox="0 0 160 120" className="w-full max-w-[170px]">
          <polygon points="10,110 150,110 60,15" fill="#FDECEC" stroke="#E25C5C" strokeWidth="2" strokeLinejoin="round" />
          <text x="22" y="104" fontSize="12" fill="currentColor">60°</text>
          <text x="118" y="104" fontSize="12" fill="currentColor">70°</text>
          <text x="54" y="42" fontSize="13" fontWeight="700" fill="#E25C5C">?</text>
        </svg>
      ),
    },
    {
      title: isVi ? "Từ nào viết đúng chính tả?" : "Which word is spelled correctly?",
      body: (
        <div className="w-full space-y-1.5">
          <span className={`${option} block border-[#E5E5E5] dark:border-slate-700`}>{isVi ? "sạch sẻ" : "recieve"}</span>
          <span className={`${option} block border-[#15803D] bg-[#E8F7EF] text-[#15803D] font-semibold dark:bg-emerald-950/50`}>
            {isVi ? "sạch sẽ" : "receive"}
          </span>
          <span className={`${option} block border-[#E5E5E5] dark:border-slate-700`}>{isVi ? "xạch sẽ" : "receeve"}</span>
        </div>
      ),
    },
    {
      title: isVi ? "Quãng đường xe đi được theo thời gian." : "Distance travelled over time.",
      body: (
        <svg viewBox="0 0 160 120" className="w-full max-w-[170px]" fill="none">
          <path d="M20 10 V100 H150" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
          {[0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx={34 + i * 26} cy={92 - i * 18} r="4" fill="#5B8DEF" />
          ))}
          <path d="M34 92 L138 20" stroke="#5B8DEF" strokeWidth="2" strokeDasharray="4 4" />
          <text x="112" y="114" fontSize="10" fill="currentColor" fillOpacity="0.6">{isVi ? "giờ" : "hours"}</text>
          <text x="24" y="12" fontSize="10" fill="currentColor" fillOpacity="0.6">km</text>
        </svg>
      ),
    },
    {
      title: isVi ? "Điền số còn thiếu." : "Fill in the missing number.",
      body: (
        <div className="space-y-3 text-center">
          <div className="grid grid-cols-4 gap-1.5 mx-auto w-fit">
            {Array.from({ length: 12 }).map((_, i) => (
              <span key={i} className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#8E6CEF]" />
            ))}
          </div>
          <p className="text-sm sm:text-base font-semibold">
            3 × <span className="inline-block w-7 border-b-2 border-[#8E6CEF] text-[#8E6CEF]">4</span> = 12
          </p>
        </div>
      ),
    },
    {
      title: isVi ? "Tin học 10: đoạn chương trình in ra gì?" : "What does this program print?",
      body: (
        <div className="w-full rounded-xl bg-[#1E1E2E] p-3 font-mono text-[11px] sm:text-xs leading-relaxed text-[#CDD6F4]">
          <p>
            <span className="text-[#CBA6F7]">for</span> i <span className="text-[#CBA6F7]">in</span> <span className="text-[#89B4FA]">range</span>(
            <span className="text-[#FAB387]">3</span>):
          </p>
          <p className="pl-4">
            <span className="text-[#89B4FA]">print</span>(i * <span className="text-[#FAB387]">2</span>)
          </p>
          <p className="mt-2 pt-2 border-t border-white/10 text-[#A6E3A1]">0 2 4</p>
        </div>
      ),
    },
    {
      title: isVi ? "Diện tích hình chữ nhật 4 × 3." : "Area of a 4 × 3 rectangle.",
      body: (
        <div className="space-y-3 text-center">
          <div className="grid grid-cols-4 gap-1 w-fit mx-auto">
            {Array.from({ length: 12 }).map((_, i) => (
              <span key={i} className={`w-6 h-6 sm:w-7 sm:h-7 rounded-[5px] ${i < 4 ? "bg-[#F5B83D]" : i < 8 ? "bg-[#F7CB6B]" : "bg-[#FADC9A]"}`} />
            ))}
          </div>
          <p className="text-sm sm:text-base font-semibold">4 × 3 = 12 ô</p>
        </div>
      ),
    },
    {
      title: isVi ? "Chọn từ đúng: She ___ to school." : "Pick the word: She ___ to school.",
      body: (
        <div className="w-full space-y-1.5">
          <span className={`${option} block border-[#E5E5E5] dark:border-slate-700`}>go</span>
          <span className={`${option} block border-[#15803D] bg-[#E8F7EF] text-[#15803D] font-semibold dark:bg-emerald-950/50`}>goes</span>
          <span className={`${option} block border-[#E5E5E5] dark:border-slate-700`}>going</span>
        </div>
      ),
    },
  ];

  return (
    <figure className="dmk-strip relative overflow-hidden pt-16 pb-12 sm:pt-[104px] sm:pb-16">
      <figcaption className="sr-only">
        {isVi
          ? "Ví dụ các dạng bài tập trên DMKLab: phân số, hình học, chính tả, đồ thị, phép nhân, lập trình, diện tích, tiếng Anh"
          : "Sample DMKLab exercises"}
      </figcaption>
      {/* Mặt phẳng nghiêng 3D; bên trong là hai lượt thẻ nối tiếp để trôi vòng liền mạch (CSS .dmk-strip trong globals.css). */}
      <div aria-hidden="true" className="dmk-strip-plane">
        <div className="dmk-strip-track">
          {[...cards, ...cards].map((card, i) => (
            <ProblemCard key={i} title={card.title}>
              {card.body}
            </ProblemCard>
          ))}
        </div>
      </div>
    </figure>
  );
};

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
      <div className="-mt-16 pt-16 bg-[#F2F1EE] dark:bg-[#0B1120]">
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
          <p className="mt-5 mx-auto max-w-xl text-base sm:text-lg leading-relaxed text-black/45 dark:text-slate-400">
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
            <p className="mt-6 text-sm text-black/45 dark:text-slate-400">
              <button type="button" onClick={onOpenContact} className="underline underline-offset-4 hover:text-[#111111] dark:hover:text-white cursor-pointer">
                {isVi ? "Trường học muốn triển khai? Liên hệ DMKLab" : "Schools: contact DMKLab"}
              </button>
            </p>
          )}
        </div>

        <ProblemStrip isVi={isVi} />
      </div>

      {/* Giới thiệu gia sư AI: biểu tượng bong bóng chat trên một cột sáng mờ, tiêu đề chữ có chân. */}
      <div className="relative bg-gradient-to-b from-[#F2F1EE] to-white dark:from-[#0B1120] dark:to-[#0B1120] pt-16 sm:pt-20 pb-4 text-center">
        <span aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 top-24 w-16 h-36 rounded-t-2xl bg-gradient-to-b from-black/[0.04] to-transparent dark:from-white/[0.05]" />
        <svg aria-hidden="true" viewBox="0 0 64 64" className="relative mx-auto w-16 h-16 drop-shadow-[0_10px_14px_rgba(245,165,36,0.35)]">
          <defs>
            <linearGradient id="dmk-tutor-mark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#F5A524" />
              <stop offset="1" stopColor="#FCD34D" />
            </linearGradient>
          </defs>
          <path d="M14 8h36a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10H30l-12 10v-10h-4A10 10 0 0 1 4 38V18A10 10 0 0 1 14 8z" fill="url(#dmk-tutor-mark)" />
          <circle cx="22" cy="28" r="4" fill="#fff" />
          <circle cx="32" cy="28" r="4" fill="#fff" />
          <circle cx="42" cy="28" r="4" fill="#fff" />
        </svg>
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
