"use client";

import React from "react";
import Image from "next/image";
import { CheckCircle2, Play, Sparkles, XCircle } from "@/components/icons";
import { PiArrowUpRightBold } from "react-icons/pi";
import { CORAL_BTN, CREAM, EYEBROW, HEADING, PASTEL } from "./pastel";

interface FeatureShowcaseProps {
  isVi: boolean;
  onTryLesson: () => void;
  onOpenAiChat: () => void;
}

// Hai ảnh học tập dùng file gốc (unoptimized): ảnh đã là webp nhỏ, nén lại làm giảm nét, nhất là khi cắt khung vuông.
/** Khung minh hoạ: vẽ bằng mã để khớp đúng giao diện phòng học thật của DMKLab. */
const Frame: React.FC<{ children: React.ReactNode; tone?: string }> = ({ children, tone = PASTEL[1].card }) => (
  <div className={`relative rounded-[28px] p-5 sm:p-8 ${tone}`}>
    <div className="rounded-2xl bg-white dark:bg-[#0B172E] shadow-[0_1px_2px_rgba(0,0,0,0.06)] overflow-hidden">{children}</div>
  </div>
);

const VideoMock: React.FC<{ isVi: boolean }> = ({ isVi }) => (
  <Frame tone={PASTEL[1].card}>
    <div className="aspect-video bg-slate-900 relative flex items-center justify-center overflow-hidden">
      <Image
        src="/img-web/background-hoc-tap-001.webp"
        alt=""
        fill
        unoptimized
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
      <span className="relative w-14 h-14 rounded-full bg-white/95 flex items-center justify-center shadow-lg">
        <Play className="w-6 h-6 text-[#111111] fill-[#111111] ml-0.5" />
      </span>
      <div className="absolute inset-x-4 bottom-3 space-y-1.5">
        <div className="h-1.5 rounded-full bg-white/25 overflow-hidden">
          <div className="h-full w-[42%] bg-white rounded-full" />
        </div>
        <div className="flex justify-between text-[10px] font-semibold text-white/80">
          <span>04:12</span>
          <span>10:00</span>
        </div>
      </div>
    </div>
    <div className="p-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-[#6B6B6B] dark:text-slate-400">{isVi ? "Ví dụ minh hoạ" : "Illustration"}</p>
        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{isVi ? "Học tiếp từ phút 04:12" : "Resume at 04:12"}</p>
      </div>
      <span className="px-3 py-1.5 rounded-full bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-xs font-semibold shrink-0">{isVi ? "Học tiếp" : "Resume"}</span>
    </div>
  </Frame>
);

const ChatMock: React.FC<{ isVi: boolean }> = ({ isVi }) => (
  <Frame tone={PASTEL[3].card}>
    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
      <span className="w-7 h-7 rounded-full bg-[#111111] dark:bg-white flex items-center justify-center">
        <Sparkles className="w-4 h-4 text-white dark:text-[#111111]" />
      </span>
      <span className="text-sm font-bold text-slate-900 dark:text-white">{isVi ? "Gia sư AI" : "AI tutor"}</span>
    </div>
    <div className="p-4 space-y-3 text-sm">
      <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-[#111111] text-white px-3.5 py-2.5">
        {isVi ? "Em không biết cộng 1/2 với 1/3 thế nào ạ." : "How do I add 1/2 and 1/3?"}
      </div>
      <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5">
        {isVi
          ? "Hai phân số này có cùng mẫu số chưa? Nếu chưa, em thử tìm một số chia hết cho cả 2 và 3 xem."
          : "Do they have the same denominator? If not, find a number both 2 and 3 divide into."}
      </div>
      <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-[#111111] text-white px-3.5 py-2.5">
        {isVi ? "Là 6 ạ!" : "It's 6!"}
      </div>
    </div>
  </Frame>
);

const QuizMock: React.FC<{ isVi: boolean }> = ({ isVi }) => {
  const levels = [
    { label: isVi ? "Chưa học" : "Not started", width: "12%", color: "bg-slate-300 dark:bg-slate-600" },
    { label: isVi ? "Làm quen" : "Familiar", width: "40%", color: "bg-amber-400" },
    { label: isVi ? "Thành thạo" : "Proficient", width: "72%", color: "bg-[#5146C9]" },
    { label: isVi ? "Tinh thông" : "Mastered", width: "100%", color: "bg-[#14BF96]" },
  ];
  return (
    <Frame tone={PASTEL[0].card}>
      <div className="p-4 sm:p-5 space-y-3">
        <p className="text-sm font-bold text-slate-900 dark:text-white">{isVi ? "1/2 + 1/3 bằng bao nhiêu?" : "What is 1/2 + 1/3?"}</p>
        <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border-2 border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 text-rose-700 dark:text-rose-300">
            <XCircle className="w-4 h-4" /> 2/5
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border-2 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4" /> 5/6
          </div>
        </div>
      </div>
      <div className="px-4 sm:px-5 pb-5 pt-1 space-y-2.5 border-t border-slate-100 dark:border-slate-800" role="img" aria-label={isVi ? "4 mức độ thành thạo" : "4 mastery levels"}>
        <p className="pt-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{isVi ? "Mức độ thành thạo" : "Mastery"}</p>
        {levels.map((lv) => (
          <div key={lv.label} className="flex items-center gap-3">
            <span className="w-20 text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">{lv.label}</span>
            <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className={`h-full rounded-full ${lv.color}`} style={{ width: lv.width }} />
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
};

const ProgressMock: React.FC<{ isVi: boolean }> = ({ isVi }) => (
  <div className={`relative mx-auto w-full max-w-md rounded-[32px] p-3 ${PASTEL[2].card}`}>
    <Image
      src="/img-web/background-hoc-tap-1-002.webp"
      alt={isVi ? "Học sinh học tập" : "Student learning"}
      width={1000}
      height={625}
      unoptimized
      className="w-full aspect-square rounded-[28px] object-cover"
    />
    <div className="absolute -bottom-5 -right-3 sm:-right-5 bg-white dark:bg-[#131E35] rounded-2xl shadow-lg p-3">
      <div className="w-36 space-y-1.5" aria-hidden="true">
        <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {isVi ? "Tiến độ bài học" : "Lesson progress"}
        </p>
        <div className="flex items-end gap-1 h-12">
          {[30, 45, 40, 62, 70, 85].map((h, i) => (
            <div key={i} className="flex-1 rounded-t bg-[#14BF96]" style={{ height: `${h}%`, opacity: 0.45 + i * 0.1 }} />
          ))}
        </div>
      </div>
    </div>
  </div>
);

/** Mỗi mục một ý, chữ và hình xen kẽ trái/phải. */
export const FeatureShowcase: React.FC<FeatureShowcaseProps> = ({ isVi, onTryLesson, onOpenAiChat }) => {
  const rows = [
    {
      eyebrow: isVi ? "Bài giảng video" : "Video lessons",
      title: isVi ? "Dừng ở đâu, học tiếp ở đó" : "Pick up right where you stopped",
      desc: isVi
        ? "Mỗi bài có video ngắn theo đúng nội dung sách giáo khoa. DMKLab lưu vị trí em đang xem, lần sau mở lại là học tiếp, trên máy tính hay điện thoại đều được."
        : "Short videos follow the textbook. DMKLab saves where you stopped so you continue next time, on any device.",
      cta: isVi ? "Xem thử một bài" : "Watch a lesson",
      onClick: onTryLesson,
      visual: <VideoMock isVi={isVi} />,
    },
    {
      eyebrow: isVi ? "Gia sư AI" : "AI tutor",
      title: isVi ? "Bí bài thì hỏi, gia sư giải từng bước" : "Stuck? Get step-by-step solutions",
      desc: isVi
        ? "Gõ câu hỏi hoặc chụp ảnh đề bài, gia sư AI giải từng bước và ghi rõ đáp án. Khi đang ở trong một bài học, gia sư trả lời dựa trên đúng nội dung bài đó."
        : "Type a question or snap a photo; the AI tutor solves it step by step, using the lesson you are on.",
      cta: isVi ? "Hỏi gia sư AI" : "Ask the AI tutor",
      onClick: onOpenAiChat,
      visual: <ChatMock isVi={isVi} />,
    },
    {
      eyebrow: isVi ? "Trắc nghiệm & thành thạo" : "Quizzes & mastery",
      title: isVi ? "Làm bài ngay sau khi học, biết mình đang ở mức nào" : "Practice right away and see your level",
      desc: isVi
        ? "Trắc nghiệm cuối bài cho biết ngay câu đúng câu sai. Kết quả đưa em đi qua 4 mức: Chưa học, Làm quen, Thành thạo, Tinh thông."
        : "End-of-lesson quizzes show right and wrong at once and move you through 4 mastery levels.",
      cta: isVi ? "Vào học thử" : "Try it",
      onClick: onTryLesson,
      visual: <QuizMock isVi={isVi} />,
    },
    {
      eyebrow: isVi ? "Theo dõi tiến bộ" : "Track progress",
      title: isVi ? "Biết rõ mình đang ở đâu" : "Know exactly where you are",
      desc: isVi
        ? "Mỗi bài học ghi lại vị trí xem video, kết quả trắc nghiệm và mức độ thành thạo. Em quay lại đúng chỗ đang học, còn chỗ nào chưa vững thì thấy ngay."
        : "Every lesson records your video position, quiz results and mastery, so you return to the right place and see gaps at once.",
      cta: isVi ? "Vào học thử" : "Try it",
      onClick: onTryLesson,
      visual: <ProgressMock isVi={isVi} />,
    },
  ];

  return (
    <section className={`${CREAM} text-[#1D2540] dark:text-white py-20 sm:py-28`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <p className={EYEBROW}>{isVi ? "Mọi thứ trong một nơi" : "Everything in one place"}</p>
          <h2 className={`mt-3 text-4xl sm:text-5xl leading-[1.15] ${HEADING}`}>{isVi ? "Học vui hơn, hiểu sâu hơn" : "More fun, deeper understanding"}</h2>
        </div>

        <div className="mt-16 sm:mt-20 space-y-20 sm:space-y-28">
          {rows.map((row, i) => (
            <div key={row.eyebrow} className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
              <div className={`space-y-4 ${i % 2 === 1 ? "lg:order-2" : ""}`}>
                <div className="flex items-center gap-3">
                  <span className={`w-10 h-10 rounded-xl grid place-items-center text-sm font-extrabold ${PASTEL[i].chip} ${PASTEL[i].ink}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <p className={EYEBROW}>{row.eyebrow}</p>
                </div>
                <h3 className={`text-[28px] sm:text-4xl leading-[1.2] ${HEADING}`}>{row.title}</h3>
                <p className="text-base sm:text-lg text-[#4A5068] dark:text-slate-300 leading-relaxed">{row.desc}</p>
                <button
                  type="button"
                  onClick={row.onClick}
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-full ring-1 ring-[#E9A28C] dark:ring-[#7A3A28] text-[#B8431F] dark:text-[#FF9C7F] hover:bg-[#CC4A25] hover:text-white hover:ring-[#CC4A25] text-sm font-bold transition-colors cursor-pointer"
                >
                  {row.cta}
                  <PiArrowUpRightBold className="w-4 h-4" />
                </button>
              </div>
              <div className={i % 2 === 1 ? "lg:order-1" : ""}>{row.visual}</div>
            </div>
          ))}
        </div>

        {/* Lời mời cuối trang: thẻ tím oải hương với vài nét vẽ tay. */}
        <div className={`relative mt-24 sm:mt-32 overflow-hidden rounded-[32px] px-6 py-14 sm:py-20 text-center ${PASTEL[1].card}`}>
          <svg aria-hidden="true" viewBox="0 0 64 64" className="absolute left-6 top-6 w-12 sm:w-16 text-[#6D63D9] opacity-70" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="M6 30 58 8 40 56 30 36Z" />
            <path d="M30 36 58 8" />
            <path d="M8 50c6-2 10-6 12-12" strokeDasharray="3 4" />
          </svg>
          <svg aria-hidden="true" viewBox="0 0 64 64" className="absolute right-6 bottom-6 w-14 sm:w-20 text-[#CC4A25] opacity-60" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="M32 4l7 18 19 1-15 12 5 19-16-11-16 11 5-19L6 23l19-1Z" />
          </svg>
          <p className={EYEBROW}>{isVi ? "Bắt đầu ngay hôm nay" : "Start today"}</p>
          <h2 className={`mt-3 text-3xl sm:text-5xl leading-[1.15] ${HEADING}`}>{isVi ? "Sẵn sàng học bài đầu tiên chưa?" : "Ready for your first lesson?"}</h2>
          <p className="mt-4 text-base sm:text-lg text-[#4A5068] dark:text-slate-300">
            {isVi ? "Chọn một bài, xem video vài phút, rồi hỏi gia sư AI nếu còn bí." : "Pick a lesson, watch for a few minutes, then ask the AI tutor if you're stuck."}
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
            <button type="button" onClick={onTryLesson} className={CORAL_BTN}>
              {isVi ? "Vào học thử" : "Try a lesson"}
              <PiArrowUpRightBold className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenAiChat}
              className="inline-flex items-center justify-center h-12 px-6 rounded-full bg-white dark:bg-white/10 text-[#1D2540] dark:text-white text-sm font-bold ring-1 ring-black/[0.06] hover:bg-[#F8F7FF] dark:hover:bg-white/15 transition-colors cursor-pointer"
            >
              {isVi ? "Hỏi gia sư AI" : "Ask the AI tutor"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
