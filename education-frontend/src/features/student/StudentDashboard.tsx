"use client";

import React, { useEffect, useState } from "react";
import { User, Grade, Lesson } from "@/types";
import { api, DashboardData, DashboardSubject } from "@/lib/api";
import {
  Play,
  Award,
  CheckCircle2,
  ArrowRight,
  Calculator,
  Atom,
  BookOpen,
  Globe,
  Compass,
  Flame,
  Target,
  TrendingUp,
  BrainCircuit,
  AlertCircle,
} from "@/components/icons";
import { PASTEL, EYEBROW, HEADING, CORAL_BTN } from "./home/pastel";
import { ReviewQueue } from "./ReviewQueue";

interface StudentDashboardProps {
  currentUser: User;
  selectedGrade: Grade;
  onOpenLesson: (lesson: Lesson) => void;
  /** Mở khung chat gia sư; draft (nếu có) được điền sẵn vào ô nhập. */
  onOpenAiChat: (draft?: string) => void;
}

const formatClock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

const MASTERY_LABEL: Record<string, string> = {
  MASTERED: "Tinh thông",
  PROFICIENT: "Thành thạo",
  FAMILIAR: "Làm quen",
  NOT_STARTED: "Chưa học",
};
const MASTERY_TONE: Record<string, string> = {
  MASTERED: `${PASTEL[3].chip} ${PASTEL[3].ink}`,
  PROFICIENT: `${PASTEL[1].chip} ${PASTEL[1].ink}`,
  FAMILIAR: `${PASTEL[0].chip} ${PASTEL[0].ink}`,
  NOT_STARTED: "bg-[#F3F1E7] text-[#1D2540]/70 dark:bg-white/10 dark:text-slate-300",
};

/** Bài nên mở khi bấm vào một môn: bài đầu tiên chưa hoàn thành, nếu hết thì bài đầu tiên. */
const nextLessonOf = (subject: DashboardSubject): Lesson | null =>
  (subject.lessons.find((it) => !it.completed) ?? subject.lessons[0])?.lesson ?? null;

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  currentUser,
  selectedGrade,
  onOpenLesson,
  onOpenAiChat,
}) => {
  // Số liệu thật từ /progress/dashboard cho lớp đang chọn.
  // Kết quả gắn với khóa (lớp + lần tải lại): khóa khác khóa hiện tại nghĩa là đang tải.
  const [reloadKey, setReloadKey] = useState(0);
  // Lớp đang chọn chưa có bài nào nhưng học sinh vừa học bài ở lớp khác: hiển thị lớp của bài đó,
  // thay vì báo "chưa có bài học" ngay dưới thẻ bài vừa học.
  const [gradeFallback, setGradeFallback] = useState<{ from: string; to: string } | null>(null);
  const gradeCode =
    gradeFallback && gradeFallback.from === selectedGrade.code ? gradeFallback.to : selectedGrade.code;
  const requestKey = `${gradeCode}#${reloadKey}`;
  const [loaded, setLoaded] = useState<{ key: string; data: DashboardData | null; error: string | null }>({
    key: "",
    data: null,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    const requestedFor = selectedGrade.code;
    api
      .getDashboard(gradeCode)
      .then((d) => {
        if (cancelled) return;
        const resumeGrade = d.resume?.lesson.gradeCode;
        if (d.totalLessons === 0 && resumeGrade && resumeGrade !== gradeCode && gradeCode === requestedFor) {
          setGradeFallback({ from: requestedFor, to: resumeGrade });
          return;
        }
        setLoaded({ key: requestKey, data: d, error: null });
      })
      .catch((err: Error) => {
        if (!cancelled)
          setLoaded({ key: requestKey, data: null, error: err.message || "Không tải được bảng học tập." });
      });
    return () => {
      cancelled = true;
    };
  }, [gradeCode, selectedGrade.code, requestKey]);

  const isLoading = loaded.key !== requestKey;
  const data = isLoading ? null : loaded.data;
  const loadError = isLoading ? null : loaded.error;

  const resume = data?.resume ?? null;
  const gradeLabel = data?.gradeName || selectedGrade.name;
  const weeklyGoal = data?.weeklyGoal ?? 4;
  const completedThisWeek = data?.completedThisWeek ?? 0;
  const weeklyPercent = Math.min(100, Math.round((completedThisWeek / (weeklyGoal || 1)) * 100));

  const getSubjectIcon = (iconName?: string | null) => {
    switch (iconName) {
      case "Calculator":
        return <Calculator className="w-5 h-5" />;
      case "Atom":
        return <Atom className="w-5 h-5" />;
      case "BookOpen":
        return <BookOpen className="w-5 h-5" />;
      case "Globe":
        return <Globe className="w-5 h-5" />;
      default:
        return <Compass className="w-5 h-5" />;
    }
  };

  return (
    <div className="space-y-8 pb-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {loadError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {loadError}
          </span>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Lời chào và số liệu thật của em: thẻ tím nhạt + bốn ô pastel. */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-[32px] bg-[#E8E4FC] dark:bg-[#272347] p-7 sm:p-10 flex flex-col justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#B8431F] dark:text-[#FF9C7F]">
              Mục tiêu tuần: {weeklyGoal} bài
            </p>
            <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-[-0.015em] text-[#1D2540] dark:text-white leading-[1.15] text-balance">
              Chào {currentUser.fullName}, học tiếp nhé!
            </h1>
            <p className="mt-4 max-w-lg text-[15px] sm:text-base text-[#3B3F55] dark:text-slate-300 leading-relaxed">
              Mỗi bài một chút. Bí chỗ nào thì hỏi gia sư AI, gia sư sẽ gợi ý từng bước.
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            {resume && (
              <button
                type="button"
                onClick={() => onOpenLesson(resume.lesson)}
                className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[#CC4A25] hover:bg-[#B53F1E] text-white text-sm font-bold transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Học tiếp bài gần nhất
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenAiChat()}
              className={`inline-flex items-center gap-2 h-12 px-6 rounded-full text-sm font-bold transition-colors cursor-pointer ${
                resume ? "bg-white hover:bg-[#FBFAF3] text-[#1D2540]" : "bg-[#CC4A25] hover:bg-[#B53F1E] text-white"
              }`}
            >
              <BrainCircuit className="w-4 h-4" />
              Hỏi gia sư AI
            </button>
            <button
              type="button"
              onClick={() => (window.location.href = "/books")}
              className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-white hover:bg-[#FBFAF3] text-[#1D2540] text-sm font-bold transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              Tủ sách
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 gap-4">
          {(
            [
              {
                label: "Chuỗi ngày",
                icon: Flame,
                value: String(currentUser.streakDays),
                unit: "ngày",
                note: "Giữ chuỗi mỗi ngày",
              },
              {
                label: "Điểm",
                icon: Award,
                value: currentUser.energyPoints.toLocaleString("vi-VN"),
                note: data ? `${data.completedAllTime} bài đã xong` : "\u00a0",
              },
              {
                label: "Tuần này",
                icon: Target,
                value: isLoading ? "–" : String(completedThisWeek),
                unit: `/ ${weeklyGoal}`,
                bar: weeklyPercent,
              },
              {
                label: "Cả lớp",
                icon: TrendingUp,
                value: isLoading ? "–" : `${Math.round(data?.masteryPercent ?? 0)}%`,
                note: data ? `${data.completedLessons}/${data.totalLessons} bài · ${gradeLabel}` : gradeLabel,
              },
            ] as { label: string; icon: React.ComponentType<{ className?: string }>; value: string; unit?: string; note?: string; bar?: number }[]
          ).map(({ label, icon: Icon, value, unit, note, bar }, i) => {
            const tone = [
              "bg-[#EEF7B8] text-[#3D4A0B] dark:bg-[#2A3214] dark:text-[#E4F2A0]",
              "bg-[#FCE4DB] text-[#8A3A22] dark:bg-[#3A2420] dark:text-[#F8CDBF]",
              "bg-[#DDF0E9] text-[#1F5B48] dark:bg-[#17312A] dark:text-[#BFE7D8]",
              "bg-white text-[#3A2F8F] ring-1 ring-[#E8E5DA] dark:bg-white/5 dark:text-[#D6D0FA] dark:ring-white/10",
            ][i];
            return (
              <div key={label} className={`${tone} rounded-[24px] p-5 flex flex-col justify-between min-h-40`}>
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-[10px] bg-white/80 dark:bg-white/10 grid place-items-center shrink-0">
                    <Icon className="w-[18px] h-[18px]" />
                  </span>
                  <span className="text-sm font-bold whitespace-nowrap">{label}</span>
                </div>
                <div>
                  <p className="mt-4 flex items-baseline gap-1 text-3xl sm:text-4xl font-extrabold tracking-[-0.015em] text-[#1D2540] dark:text-white tabular-nums">
                    {value}
                    {unit && <span className="text-sm font-semibold text-[#525569] dark:text-slate-400">{unit}</span>}
                  </p>
                  {bar !== undefined ? (
                    <div className="mt-2 h-2 rounded-full bg-white/80 dark:bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-[#1F5B48] dark:bg-[#BFE7D8]" style={{ width: `${bar}%` }} />
                    </div>
                  ) : (
                    <p className="mt-1 text-xs leading-snug text-[#525569] dark:text-slate-400 line-clamp-2">{note}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. TIẾP TỤC BÀI GẦN NHẤT */}
      <section className="rounded-[28px] bg-white dark:bg-[#0F1A2E] p-6 sm:p-8 ring-1 ring-[#1D2540]/10 dark:ring-white/10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={EYEBROW}>Tiếp tục bài gần nhất</h2>
          {resume && (
            <span className="text-xs text-[#1D2540]/60 dark:text-slate-400">
              {resume.completed
                ? "Đã hoàn thành · xem lại bất cứ lúc nào"
                : `Đang ở phút ${formatClock(resume.positionSeconds)}${
                    resume.lesson.durationSeconds > 0 ? ` / ${formatClock(resume.lesson.durationSeconds)}` : ""
                  }`}
            </span>
          )}
        </div>

        {isLoading ? (
          <p className="mt-4 text-sm text-[#1D2540]/60">Đang tải…</p>
        ) : !resume ? (
          <p className="mt-4 text-sm text-[#1D2540]/70 dark:text-slate-400">
            Em chưa mở bài học nào. Chọn một môn bên dưới để bắt đầu nhé.
          </p>
        ) : (
          <div className="mt-4 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="flex-1 min-w-0 space-y-3">
              <div className="flex flex-wrap gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${PASTEL[1].chip} ${PASTEL[1].ink}`}>
                  {[resume.lesson.subjectName, resume.lesson.gradeName].filter(Boolean).join(" · ") || "Bài học"}
                </span>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${MASTERY_TONE[resume.masteryLevel] ?? MASTERY_TONE.NOT_STARTED}`}>
                  {MASTERY_LABEL[resume.masteryLevel] ?? resume.masteryLevel}
                </span>
              </div>
              <h3 className={`${HEADING} text-xl sm:text-2xl`}>{resume.lesson.title}</h3>
              {resume.lesson.description && (
                <p className="text-sm leading-relaxed text-[#1D2540]/70 dark:text-slate-300 line-clamp-2">{resume.lesson.description}</p>
              )}
              <div className="max-w-lg space-y-1.5 pt-1">
                <div className="flex justify-between text-xs font-semibold text-[#1D2540]/70 dark:text-slate-400">
                  <span>Tiến độ xem video</span>
                  <span className="text-[#1D2540] dark:text-white">{resume.percent}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#F3F1E7] dark:bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full bg-[#CC4A25] transition-[width] duration-500" style={{ width: `${resume.percent}%` }} />
                </div>
              </div>
            </div>
            <button type="button" onClick={() => onOpenLesson(resume.lesson)} className={`${CORAL_BTN} w-full sm:w-auto shrink-0`}>
              {resume.completed ? "Xem lại bài này" : "Học tiếp bài này"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* 2.5 CÂU LÀM SAI CẦN ÔN LẠI */}
      <ReviewQueue onAskTutor={(draft) => onOpenAiChat(draft)} />

      {/* 3. MÔN HỌC CỦA LỚP ĐANG CHỌN */}
      <section className="space-y-5">
        <div>
          <p className={EYEBROW}>Môn học</p>
          <h2 className={`${HEADING} mt-1 text-2xl sm:text-3xl`}>Môn học · {gradeLabel}</h2>
          <p className="mt-1 text-sm text-[#1D2540]/70 dark:text-slate-400">Tiến độ tính theo số bài đã hoàn thành trong từng môn</p>
        </div>

        {!isLoading && data && data.subjects.length === 0 && (
          <p className="text-sm text-[#1D2540]/70 dark:text-slate-400">{gradeLabel} chưa có bài học nào được xuất bản.</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data?.subjects ?? []).map((sub, i) => {
            const percent = sub.totalLessons ? Math.round((sub.completedLessons / sub.totalLessons) * 100) : 0;
            const next = nextLessonOf(sub);
            const tone = PASTEL[i % PASTEL.length];
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => next && onOpenLesson(next)}
                disabled={!next}
                className={`group flex min-h-[200px] flex-col justify-between gap-6 rounded-[28px] p-6 text-left transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 cursor-pointer disabled:cursor-default ${tone.card}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className={`grid h-12 w-12 place-items-center rounded-2xl ${tone.chip} ${tone.ink}`}>{getSubjectIcon(sub.icon)}</span>
                  <span className={`inline-flex h-9 items-center gap-1 rounded-full bg-white/70 px-4 text-sm font-semibold dark:bg-white/10 ${tone.ink}`}>
                    {sub.completedLessons > 0 ? "Học tiếp" : "Bắt đầu"}
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
                <div>
                  <h3 className={`text-lg font-bold tracking-[-0.01em] ${tone.ink}`}>{sub.name}</h3>
                  <p className={`mt-1 text-xs opacity-80 ${tone.ink}`}>
                    {sub.completedLessons}/{sub.totalLessons} bài đã hoàn thành · {percent}%
                  </p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/60 dark:bg-white/10">
                    <div className="h-full rounded-full bg-[#1D2540] dark:bg-white transition-[width] duration-300" style={{ width: `${percent}%` }} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3.5 TỦ SÁCH */}
      <section className={`flex flex-col justify-between gap-5 rounded-[28px] p-6 sm:flex-row sm:items-center sm:p-8 ${PASTEL[1].card}`}>
        <div>
          <p className={EYEBROW}>Tủ sách</p>
          <h2 className={`${HEADING} mt-1 text-xl sm:text-2xl`}>Sách giáo khoa và tài liệu, đọc ngay trên web</h2>
          <p className="mt-1 text-sm text-[#1D2540]/75 dark:text-slate-300">
            Sách giáo khoa, chuyên đề học tập và sách khoa học tiếng Anh. Đọc chỗ nào chưa hiểu thì hỏi gia sư AI.
          </p>
        </div>
        <a href="/books" className={`${CORAL_BTN} shrink-0`}>
          Mở tủ sách
          <ArrowRight className="w-4 h-4" />
        </a>
      </section>

      {/* 4. CHƯƠNG TRÌNH HỌC CỦA LỚP (THEO MÔN, DỮ LIỆU THẬT) */}
      {data && data.subjects.length > 0 && (
        <section className="space-y-5 rounded-[28px] bg-white p-6 ring-1 ring-[#1D2540]/10 dark:bg-[#0F1A2E] dark:ring-white/10 sm:p-8">
          <div>
            <p className={EYEBROW}>Chương trình học</p>
            <h2 className={`${HEADING} mt-1 text-xl sm:text-2xl`}>{gradeLabel}</h2>
            <p className="mt-1 text-sm text-[#1D2540]/70 dark:text-slate-400">
              {data.totalLessons} bài giảng đã xuất bản · em đã hoàn thành {data.completedLessons}
            </p>
          </div>

          {data.subjects.map((sub) => (
            <div key={sub.id} className="overflow-hidden rounded-3xl bg-[#FBFAF3] ring-1 ring-[#1D2540]/8 dark:bg-white/[0.03] dark:ring-white/10">
              <div className="flex items-center justify-between px-5 py-3.5">
                <span className="font-bold text-[#1D2540] dark:text-white">{sub.name}</span>
                <span className="text-xs text-[#1D2540]/60 dark:text-slate-400">{sub.lessons.length} bài giảng</span>
              </div>
              <ul className="divide-y divide-[#1D2540]/8 bg-white dark:divide-white/10 dark:bg-transparent">
                {sub.lessons.map(({ lesson, completed, masteryLevel }) => (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson)}
                      className="group flex w-full items-center justify-between gap-4 p-4 text-left transition hover:bg-[#FBFAF3] dark:hover:bg-white/5 sm:px-5 cursor-pointer"
                    >
                      <span className="flex min-w-0 items-center gap-3.5">
                        <span
                          aria-hidden="true"
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors ${
                            completed
                              ? `${PASTEL[3].chip} ${PASTEL[3].ink}`
                              : "bg-[#F3F1E7] text-[#1D2540] group-hover:bg-[#1D2540] group-hover:text-white dark:bg-white/10 dark:text-white"
                          }`}
                        >
                          {completed ? <CheckCircle2 className="w-5 h-5" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-[#1D2540] dark:text-white">{lesson.title}</span>
                          <span className="mt-0.5 block text-xs text-[#1D2540]/60 dark:text-slate-400">
                            {lesson.videoUrl
                              ? `Video bài giảng${lesson.durationSeconds > 0 ? ` · ${Math.max(1, Math.round(lesson.durationSeconds / 60))} phút` : ""}`
                              : "Chưa có video"}
                          </span>
                        </span>
                      </span>
                      <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${MASTERY_TONE[masteryLevel] ?? MASTERY_TONE.NOT_STARTED}`}>
                        {MASTERY_LABEL[masteryLevel] ?? "Chưa học"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </div>
  );
};
