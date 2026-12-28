"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Lesson } from "@/types";
import { api } from "@/lib/api";
import { useLiveLesson } from "@/lib/useLiveLesson";
import confetti from "canvas-confetti";
import {
  ArrowLeft,
  Play,
  CheckCircle2,
  Clock,
  ChevronRight,
  Bookmark,
  Trash2,
  Maximize2,
  Minimize2,
  Video,
} from "@/components/icons";
import { VidstackPlayer, VidstackPlayerHandle } from "@/components/VidstackPlayer";
import { useBookmarks } from "@/lib/bookmarks/BookmarksContext";
import { whyWrongPrompt } from "@/lib/bookmarks/study-data";
import { useAccessibility } from "@/lib/a11y/AccessibilityContext";
import { ShimmerButton } from "@/components/ui";
import { FractionVisualizerWidget } from "./FractionVisualizerWidget";
import { PASTEL, EYEBROW, HEADING, CORAL_BTN, CORAL_OUTLINE } from "./home/pastel";
import { AiTutorMascot } from "./home/AiTutorMascot";

const formatTime = (secs: number) => {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
};

interface LessonRoomProps {
  currentLesson: Lesson;
  /** Các bài cùng môn (từ /catalog/lessons/{id}); rỗng thì chỉ hiện bài đang học. */
  playlist?: Lesson[];
  onBack: () => void;
  /** Mở khung chat AI; draft (nếu có) được điền sẵn vào ô nhập để học sinh sửa rồi gửi. */
  onOpenAiChat: (draft?: string) => void;
  onCompleteLesson: (lessonId: string) => void;
  /** Báo bài đang học (kể cả khi đổi bài trong danh sách) để gia sư AI trả lời đúng chủ đề. */
  onActiveLessonChange?: (lesson: Lesson) => void;
}

const TAB_LABEL = {
  visualizer: "Mô phỏng",
  quiz: "Trắc nghiệm",
  notes: "Lý thuyết & ghi chú",
} as const;

// Bài học chưa có dữ liệu mục lục chương: không hiện mốc giả (trước đây mọi bài đều dùng chung
// mục lục của bài phân số).
const NO_CHAPTERS: { time: number; title: string }[] = [];

export const LessonRoom: React.FC<LessonRoomProps> = ({
  currentLesson: initialLesson,
  playlist = [],
  onBack,
  onOpenAiChat,
  onCompleteLesson,
  onActiveLessonChange,
}) => {
  const [activeLesson, setActiveLesson] = useState<Lesson>(initialLesson);
  const live = useLiveLesson(activeLesson.id);
  const { sendHeartbeat } = live;
  const lessonList = playlist.length > 0 ? playlist : [initialLesson];

  // Mở bài khác từ bên ngoài (ví dụ từ trang chủ) khi đang ở phòng học: chuyển sang bài mới.
  // Điều chỉnh state ngay khi render thấy prop đổi (cách React khuyên dùng), không qua useEffect.
  const [lastInitialLesson, setLastInitialLesson] = useState(initialLesson);
  if (initialLesson !== lastInitialLesson) {
    setLastInitialLesson(initialLesson);
    setActiveLesson(initialLesson);
  }

  // Bài lấy từ danh mục chưa kèm câu hỏi: tải bộ trắc nghiệm thật của bài từ backend.
  useEffect(() => {
    if (activeLesson.quiz) return;
    const lessonId = activeLesson.id;
    let cancelled = false;
    api
      .getLessonQuiz(lessonId)
      .then((questions) => {
        if (cancelled || questions.length === 0) return;
        setActiveLesson((prev) =>
          prev.id === lessonId && !prev.quiz
            ? {
                ...prev,
                quiz: { id: `quiz-${lessonId}`, title: `Trắc nghiệm: ${prev.title}`, passingScore: 80, questions },
              }
            : prev
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeLesson.id, activeLesson.quiz]);

  useEffect(() => {
    onActiveLessonChange?.(activeLesson);
  }, [activeLesson, onActiveLessonChange]);
  const [selectedTab, setActiveTab] = useState<"quiz" | "visualizer" | "notes">("visualizer");
  const isFractionLesson = /phân số|fraction/i.test(
    `${activeLesson.title} ${activeLesson.description ?? ""} ${activeLesson.subjectName ?? ""}`
  );
  const quizCount = activeLesson.quiz?.questions.length ?? 0;
  const availableTabs = [
    ...(isFractionLesson ? (["visualizer"] as const) : []),
    ...(quizCount > 0 ? (["quiz"] as const) : []),
    "notes" as const,
  ];
  const activeTab = (availableTabs as readonly string[]).includes(selectedTab) ? selectedTab : availableTabs[0];
  const breadcrumb = [activeLesson.subjectName, activeLesson.gradeName].filter(Boolean) as string[];

  // Vidstack Video Player Reference & States
  const playerRef = useRef<VidstackPlayerHandle>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(activeLesson.positionSeconds || 0);
  const [duration, setDuration] = useState(activeLesson.durationSeconds || 600);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [isTheaterMode, setIsTheaterMode] = useState<boolean>(false);

  // Bookmarks & Personal Notes
  const { isBookmarked, toggleBookmark, addNote, getNotesForLesson, deleteNote, recordQuizResult, isSynced } = useBookmarks();
  const { subtitlesDefault } = useAccessibility();
  const [newNoteText, setNewNoteText] = useState("");
  const [noteCooldownSec, setNoteCooldownSec] = useState<number>(0);
  const [noteRateLimitAlert, setNoteRateLimitAlert] = useState<string | null>(null);
  const lessonNotes = getNotesForLesson(activeLesson.id);

  useEffect(() => {
    if (noteCooldownSec <= 0) return;
    const interval = setInterval(() => {
      setNoteCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [noteCooldownSec]);

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;

    if (noteCooldownSec > 0) {
      setNoteRateLimitAlert(
        `Chống spam: Vui lòng đợi ${noteCooldownSec}s trước khi tạo ghi chú tiếp theo.`
      );
      return;
    }

    addNote(activeLesson.id, activeLesson.title, newNoteText.trim(), Math.floor(currentTime));
    setNewNoteText("");
    setNoteCooldownSec(3); // 3s cooldown between notes
    setNoteRateLimitAlert(null);
  };

  const CHAPTERS = NO_CHAPTERS;

  const jumpToChapter = (seconds: number) => {
    if (playerRef.current) {
      playerRef.current.seekTo(seconds);
      setCurrentTime(seconds);
      playerRef.current.play();
      setIsPlaying(true);
    }
  };

  // Quiz States
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState<Record<string, boolean>>({});
  const [quizScore, setQuizScore] = useState<number | null>(null);
  // Đáp án đúng và lời giải server trả về sau khi nộp, theo id câu hỏi.
  const [quizFeedback, setQuizFeedback] = useState<
    Record<string, { correctAnswer: string; explanation?: string }>
  >({});
  const [masteryState, setMasteryState] = useState(activeLesson.masteryLevel);
  const answeredCount = activeLesson.quiz?.questions.filter((q) => selectedOptions[q.id]).length ?? 0;
  const resetQuiz = () => {
    setSelectedOptions({});
    setIsAnswerSubmitted({});
    setQuizFeedback({});
    setQuizScore(null);
  };

  // Vị trí xem mới nhất của bài đang mở (ref để còn đọc được khi đổi bài / đóng tab).
  const positionRef = useRef(0);
  const durationRef = useRef(0);
  const lastSavedRef = useRef(-1);

  useEffect(() => {
    positionRef.current = activeLesson.positionSeconds || 0;
    durationRef.current = activeLesson.durationSeconds || 0;
    // Vị trí ban đầu đã có trên server: chưa xem thêm thì không gửi lại.
    lastSavedRef.current = Math.floor(activeLesson.positionSeconds || 0);
  }, [activeLesson.id, activeLesson.positionSeconds, activeLesson.durationSeconds]);

  /**
   * Lưu vị trí đang xem; bỏ qua nếu chưa xem hoặc vị trí không đổi so với lần lưu trước.
   * Đang xem: gửi qua live gateway (gom lại, ghi DB mỗi phút) nếu đã kết nối, không thì REST.
   * Rời bài / đóng tab (keepalive): luôn REST, vì tin WebSocket có thể chưa kịp đi khi trang đóng.
   */
  const saveProgress = useCallback(
    (lessonId: string, keepalive = false) => {
      const pos = Math.floor(positionRef.current);
      if (pos <= 0 || pos === lastSavedRef.current) return false;
      lastSavedRef.current = pos;
      if (keepalive || !sendHeartbeat(pos)) {
        api.updateLessonProgress(lessonId, pos, Math.floor(durationRef.current), false, keepalive);
      }
      return true;
    },
    [sendHeartbeat]
  );

  // Heartbeat tiến độ xem video mỗi 12s khi đang phát
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      if (saveProgress(activeLesson.id)) {
        setSaveStatus(`Đã lưu tiến độ lúc ${formatTime(positionRef.current)}`);
        setTimeout(() => setSaveStatus(null), 3000);
      }
    }, 12000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, activeLesson.id, saveProgress]);

  // Lưu khi đổi bài / rời phòng học, và khi đóng tab hoặc ẩn trang (keepalive để request
  // vẫn được gửi khi trang đang đóng).
  useEffect(() => {
    const lessonId = activeLesson.id;
    const onHide = () => {
      if (document.visibilityState === "hidden") saveProgress(lessonId, true);
    };
    const onPageHide = () => saveProgress(lessonId, true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      saveProgress(lessonId, true);
    };
  }, [activeLesson.id, saveProgress]);

  const handleSelectOption = (questionId: string, optionId: string) => {
    if (isAnswerSubmitted[questionId]) return;
    setSelectedOptions((prev) => ({ ...prev, [questionId]: optionId }));
  };

  /** "opt-b" → "B": chữ cái đáp án máy chủ dùng. */
  const optionKey = (optId: string) => optId.replace("opt-", "").toUpperCase();

  const handleSubmitQuiz = async () => {
    if (!activeLesson.quiz) return;

    const questions = activeLesson.quiz.questions;
    const submittedState: Record<string, boolean> = {};
    questions.forEach((q) => {
      submittedState[q.id] = true;
    });

    // Chấm cục bộ chỉ dùng được cho bài mẫu có sẵn đáp án; bài thật lấy đáp án từ server sau khi nộp.
    let correctCount = questions.filter((q) => {
      const correctOpt = q.options.find((o) => o.isCorrect);
      return correctOpt && selectedOptions[q.id] === correctOpt.id;
    }).length;

    try {
      const answersPayload = Object.entries(selectedOptions).map(([qId, optId]) => ({
        questionId: qId,
        selectedOption: optionKey(optId),
      }));
      const result = await api.submitQuiz(activeLesson.id, answersPayload);
      const feedback: Record<string, { correctAnswer: string; explanation?: string }> = {};
      result.details?.forEach((d) => {
        feedback[d.questionId] = { correctAnswer: d.correctAnswer, explanation: d.explanation };
      });
      if (questions.some((q) => feedback[q.id])) {
        setQuizFeedback(feedback);
        correctCount = result.correctAnswersCount;
        // Câu sai (kể cả câu bỏ trống) vào mục "Cần ôn lại" trên bảng điều khiển; câu lần này làm đúng thì bỏ ra.
        recordQuizResult(
          questions
            .filter((q) => feedback[q.id])
            .map((q) => {
              const chosen = optionKey(selectedOptions[q.id] ?? "");
              const correctAnswer = feedback[q.id].correctAnswer.toUpperCase();
              return {
                id: q.id,
                lessonId: activeLesson.id,
                lessonTitle: activeLesson.title,
                question: q.questionText,
                options: q.options.map((o) => ({ key: optionKey(o.id), text: o.text })),
                correctAnswer,
                explanation: feedback[q.id].explanation,
                lastChosen: chosen,
                correct: chosen === correctAnswer,
              };
            })
        );
      }
    } catch {
      // Ngoại tuyến hoặc bài mẫu: giữ kết quả chấm cục bộ.
    }

    setIsAnswerSubmitted(submittedState);
    const score = Math.round((correctCount / (questions.length || 1)) * 100);
    setQuizScore(score);

    try {
      const pos = playerRef.current ? Math.floor(playerRef.current.getCurrentTime()) : 0;
      await api.updateLessonProgress(
        activeLesson.id,
        pos,
        duration,
        score >= activeLesson.quiz.passingScore
      );
    } catch {
      // Chưa đăng nhập hoặc lỗi mạng: tiến độ chỉ giữ trên máy.
    }

    if (score >= activeLesson.quiz.passingScore) {
      confetti({
        particleCount: 120,
        spread: 70,
        origin: { y: 0.6 },
        colors: ["#14BF96", "#FFC700", "#5146C9", "#059669"],
      });
      setMasteryState("MASTERED");
      onCompleteLesson(activeLesson.id);
    } else {
      setMasteryState("FAMILIAR");
    }
  };

  return (
    <div className="space-y-6 pb-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* ─────────────────────────────────────────────────────────────
          1. TOP BAR: BREADCRUMB, ACTIONS & SOLID STATUS BADGE
      ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#F7F7F7] dark:bg-[#0B172E] p-4 sm:p-5 rounded-3xl">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <button
            onClick={onBack}
            className="shrink-0 whitespace-nowrap min-h-10 px-3.5 py-2 rounded-full bg-white hover:bg-[#EBEBEB] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#111111] dark:text-slate-200 transition-colors flex items-center gap-1.5 text-sm font-medium cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại</span>
          </button>

          <div className="min-w-0">
            {breadcrumb.length > 0 && (
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#6B6B6B] dark:text-slate-400 truncate">
                {breadcrumb.map((part, i) => (
                  <React.Fragment key={part}>
                    {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                    <span>{part}</span>
                  </React.Fragment>
                ))}
              </div>
            )}
            <h1 title={activeLesson.title} className="text-base sm:text-xl font-semibold text-[#111111] dark:text-white line-clamp-2 tracking-[-0.02em]">
              {activeLesson.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 shrink-0 self-end md:self-auto">

          {live.activeStudents > 1 && (
            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full ${PASTEL[1].chip} ${PASTEL[1].ink}`}>
              <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#22C55E] motion-safe:animate-pulse" />
              Đang học cùng {live.activeStudents - 1} bạn
            </span>
          )}

          {saveStatus && (
            <span role="status" className={`text-xs font-semibold px-3 py-1 rounded-full ${PASTEL[3].chip} ${PASTEL[3].ink}`}>
              {saveStatus}
            </span>
          )}

          {activeLesson.videoUrl && (
          <button
            onClick={() => setIsTheaterMode((prev) => !prev)}
            className={`hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap h-10 px-4 rounded-full transition-colors text-sm font-semibold cursor-pointer ${
              isTheaterMode
                ? "bg-[#1D2540] text-white dark:bg-white dark:text-[#1D2540]"
                : "bg-white ring-1 ring-[#1D2540]/12 text-[#1D2540] hover:ring-[#1D2540]/40 dark:bg-white/5 dark:ring-white/10 dark:text-white"
            }`}
            title={isTheaterMode ? "Trở về bố cục chuẩn" : "Mở rộng Chế độ Rạp chiếu"}
          >
            {isTheaterMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Bố cục chuẩn</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Rạp chiếu</span>
              </>
            )}
          </button>
          )}

          <button
            onClick={() => toggleBookmark({ id: activeLesson.id, title: activeLesson.title, grade: activeLesson.gradeName, subject: activeLesson.subjectName })}
            aria-pressed={isBookmarked(activeLesson.id)}
            className={`whitespace-nowrap h-10 px-4 rounded-full transition-colors flex items-center gap-1.5 text-sm font-semibold cursor-pointer ${
              isBookmarked(activeLesson.id)
                ? "bg-[#1D2540] text-white dark:bg-white dark:text-[#1D2540]"
                : "bg-white ring-1 ring-[#1D2540]/12 text-[#1D2540] hover:ring-[#1D2540]/40 dark:bg-white/5 dark:ring-white/10 dark:text-white"
            }`}
          >
            <Bookmark
              className={`w-3.5 h-3.5 ${isBookmarked(activeLesson.id) ? "fill-current" : ""}`}
            />
            <span>{isBookmarked(activeLesson.id) ? "Đã lưu bài học" : "Lưu xem lại"}</span>
          </button>

          <span
            className={`whitespace-nowrap inline-flex items-center h-10 px-4 rounded-full text-sm font-semibold ${
              masteryState === "MASTERED"
                ? `${PASTEL[3].chip} ${PASTEL[3].ink}`
                : masteryState === "PROFICIENT"
                  ? `${PASTEL[1].chip} ${PASTEL[1].ink}`
                  : `${PASTEL[0].chip} ${PASTEL[0].ink}`
            }`}
          >
            {masteryState === "MASTERED"
              ? "Đã tinh thông"
              : masteryState === "PROFICIENT"
                ? "Thành thạo"
                : "Đang làm quen"}
          </span>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. MAIN CONTENT GRID (VIDEO + SIDE CURRICULUM)
      ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start transition-all duration-300">
        {/* Left Column: Video Player + Interactive Workspace (8 cols or 12 cols in Theater Mode) */}
        <div
          className={`${
            isTheaterMode ? "lg:col-span-12" : "lg:col-span-8"
          } space-y-6 transition-all duration-300`}
        >
          {/* Vidstack Video Player with Modern Ambient Glow and Top Overlay HUD */}
          {activeLesson.videoUrl ? (
          <VidstackPlayer
            ref={playerRef}
            src={activeLesson.videoUrl}
            title={activeLesson.title}
            ambientGlow={false}
            initialTime={activeLesson.positionSeconds || 0}
            chapters={CHAPTERS}
            defaultSubtitles={subtitlesDefault}
            onTimeUpdate={(curTime, dur) => {
              setCurrentTime(curTime);
              positionRef.current = curTime;
              if (dur > 0) durationRef.current = dur;
              if (dur > 0 && dur !== duration) {
                setDuration(dur);
              }
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => {
              setIsPlaying(false);
              saveProgress(activeLesson.id);
            }}
            onEnded={() => {
              setIsPlaying(false);
              const total = Math.floor(durationRef.current || duration);
              lastSavedRef.current = total;
              api.updateLessonProgress(activeLesson.id, total, total, true);
            }}
          />
          ) : (
            <div className="w-full rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-4 py-3.5 flex items-start gap-3">
              <Video className="w-5 h-5 mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Bài này chưa có video</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Em vẫn có thể làm bài tập, xem ghi chú và hỏi gia sư AI ngay bên dưới.
                </p>
              </div>
            </div>
          )}

          {/* Solid Chapter Timeline Markers Bar (chỉ hiện khi bài có mục lục chương thật) */}
          {CHAPTERS.length > 0 && (
          <div className="bg-[#2B2668] dark:bg-[#071328] text-white p-3 sm:p-3.5 rounded-2xl flex items-center gap-2 overflow-x-auto text-xs no-scrollbar shadow-xs border border-slate-700/60 dark:border-slate-800">
            <span className="text-slate-400 font-bold shrink-0 text-[11px] uppercase tracking-wider flex items-center gap-1.5 px-2">
              <Clock className="w-3.5 h-3.5 text-[#5146C9]" /> Chương học:
            </span>
            {CHAPTERS.map((ch, idx) => (
              <button
                key={idx}
                onClick={() => jumpToChapter(ch.time)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all shrink-0 cursor-pointer border ${
                  currentTime >= ch.time &&
                  (idx === CHAPTERS.length - 1 || currentTime < CHAPTERS[idx + 1].time)
                    ? "bg-[#111111] text-white border-[#111111] dark:bg-white dark:text-[#111111] dark:border-white"
                    : "bg-[#352E86] hover:bg-[#4239A8] text-slate-200 border-[#4B42B0]"
                }`}
              >
                {ch.title}
              </button>
            ))}
          </div>
          )}

          {/* Khung bài tập: mô phỏng / trắc nghiệm / lý thuyết & ghi chú */}
          <div className="rounded-[28px] bg-white dark:bg-[#0F1A2E] ring-1 ring-[#1D2540]/10 dark:ring-white/10 overflow-hidden">
            <div className="px-4 sm:px-6 pt-4 sm:pt-5">
              <div role="tablist" aria-label="Nội dung bài học" className="flex w-full sm:w-auto sm:inline-flex gap-1 rounded-full bg-[#F3F1E7] dark:bg-white/5 p-1 overflow-x-auto">
                {availableTabs.map((tab) => {
                  const selected = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(tab)}
                      className={`flex-1 sm:flex-none whitespace-nowrap inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#1D2540] text-white dark:bg-white dark:text-[#1D2540]"
                          : "text-[#1D2540]/70 hover:text-[#1D2540] dark:text-slate-300 dark:hover:text-white"
                      }`}
                    >
                      {TAB_LABEL[tab]}
                      {tab === "quiz" && (
                        <span className={`min-w-6 h-6 px-1.5 grid place-items-center rounded-full text-xs font-bold ${selected ? "bg-white/20" : "bg-[#1D2540]/10 dark:bg-white/10"}`}>
                          {quizCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 sm:p-6">
              {/* MÔ PHỎNG TƯƠNG TÁC (chỉ bài phân số) */}
              {activeTab === "visualizer" && (
                <div className="space-y-4">
                  <FractionVisualizerWidget />
                </div>
              )}

              {/* TRẮC NGHIỆM */}
              {activeTab === "quiz" && (
                <div className="space-y-5">
                  {activeLesson.quiz ? (
                    <>
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <p className={EYEBROW}>Luyện tập nhanh</p>
                          <h3 className={`${HEADING} text-lg sm:text-xl mt-1`}>Kiểm tra em hiểu bài tới đâu</h3>
                        </div>
                        <p className="text-sm text-[#1D2540]/70 dark:text-slate-300">
                          Đã chọn <strong className="text-[#1D2540] dark:text-white">{answeredCount}/{quizCount}</strong> · cần đúng {activeLesson.quiz.passingScore}% để đạt
                        </p>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#F3F1E7] dark:bg-white/10 overflow-hidden" aria-hidden="true">
                        <div className="h-full rounded-full bg-[#CC4A25] transition-[width] duration-300" style={{ width: `${(answeredCount / (quizCount || 1)) * 100}%` }} />
                      </div>

                      <ol className="space-y-4">
                        {activeLesson.quiz.questions.map((q, idx) => {
                          const isSubmitted = isAnswerSubmitted[q.id];
                          const selected = selectedOptions[q.id];
                          const serverCorrect = quizFeedback[q.id]?.correctAnswer;
                          const isCorrectOpt = (optId: string, local: boolean) =>
                            serverCorrect ? optId === `opt-${serverCorrect.toLowerCase()}` : local;
                          const explanation = quizFeedback[q.id]?.explanation ?? q.explanation;
                          const tone = PASTEL[idx % PASTEL.length];

                          return (
                            <li key={q.id} className="rounded-3xl bg-[#FBFAF3] dark:bg-white/[0.03] ring-1 ring-[#1D2540]/8 dark:ring-white/10 p-4 sm:p-5 space-y-4">
                              <div className="flex items-start gap-3">
                                <span className={`shrink-0 grid place-items-center h-9 w-9 rounded-full text-sm font-bold ${tone.chip} ${tone.ink}`}>
                                  {idx + 1}
                                </span>
                                <h4 className="flex-1 pt-1.5 font-bold text-base leading-snug text-[#1D2540] dark:text-white text-pretty">
                                  {q.questionText}
                                </h4>
                                <span className="shrink-0 pt-2 text-xs font-semibold text-[#1D2540]/60 dark:text-slate-400 whitespace-nowrap">
                                  {q.points} điểm
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {q.options.map((opt, optIdx) => {
                                  const isSelected = selected === opt.id;
                                  const correct = isSubmitted && isCorrectOpt(opt.id, opt.isCorrect);
                                  const wrong = isSubmitted && isSelected && !correct;
                                  const look = correct
                                    ? "bg-[#DDF0E9] ring-2 ring-[#2F8F6F] text-[#1F5B48] dark:bg-[#17312A] dark:text-[#BFE7D8]"
                                    : wrong
                                    ? "bg-[#FCE4DB] ring-2 ring-[#CC4A25] text-[#8A3A22] dark:bg-[#3A2420] dark:text-[#F8CDBF]"
                                    : isSelected
                                    ? "bg-white ring-2 ring-[#1D2540] text-[#1D2540] dark:bg-white/10 dark:ring-white dark:text-white"
                                    : "bg-white ring-1 ring-[#1D2540]/12 text-[#1D2540] hover:ring-[#1D2540]/40 dark:bg-white/5 dark:ring-white/10 dark:text-slate-100 dark:hover:ring-white/30";
                                  const bubble = correct
                                    ? "bg-[#2F8F6F] text-white"
                                    : wrong
                                    ? "bg-[#CC4A25] text-white"
                                    : isSelected
                                    ? "bg-[#1D2540] text-white dark:bg-white dark:text-[#1D2540]"
                                    : "bg-[#F3F1E7] text-[#1D2540] dark:bg-white/10 dark:text-white";
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      aria-pressed={isSelected}
                                      disabled={isSubmitted}
                                      onClick={() => handleSelectOption(q.id, opt.id)}
                                      className={`flex items-center gap-3 min-h-12 p-3 rounded-2xl text-left text-sm font-medium transition disabled:cursor-default cursor-pointer ${look}`}
                                    >
                                      <span className={`shrink-0 grid place-items-center h-7 w-7 rounded-full text-xs font-bold ${bubble}`}>
                                        {"ABCD"[optIdx] ?? optIdx + 1}
                                      </span>
                                      <span className="flex-1">{opt.text}</span>
                                      {correct && <span className="sr-only">(đáp án đúng)</span>}
                                      {wrong && <span className="sr-only">(em chọn, chưa đúng)</span>}
                                    </button>
                                  );
                                })}
                              </div>

                              {isSubmitted && explanation && (
                                <div className="rounded-2xl bg-white dark:bg-white/5 ring-1 ring-[#1D2540]/8 dark:ring-white/10 p-4 text-sm leading-relaxed text-[#1D2540]/85 dark:text-slate-200">
                                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#2F8F6F] dark:text-[#7FD3B4] mb-1">Lời giải</p>
                                  {explanation}
                                </div>
                              )}
                              {isSubmitted && serverCorrect && optionKey(selected ?? "") !== serverCorrect.toUpperCase() && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenAiChat(
                                      whyWrongPrompt({
                                        question: q.questionText,
                                        options: q.options.map((o) => ({ key: optionKey(o.id), text: o.text })),
                                        correctAnswer: serverCorrect.toUpperCase(),
                                        lastChosen: optionKey(selected ?? ""),
                                      })
                                    )
                                  }
                                  className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-[#B8431F] ring-1 ring-[#E9A28C] hover:bg-[#CC4A25] hover:text-white hover:ring-[#CC4A25] dark:text-[#FF9C7F] dark:ring-[#7A3A28] transition-colors cursor-pointer"
                                >
                                  Hỏi gia sư vì sao sai →
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ol>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                        {quizScore !== null ? (
                          <div role="status" className={`flex items-center gap-4 rounded-2xl px-4 py-3 ${quizScore >= activeLesson.quiz.passingScore ? PASTEL[3].card : PASTEL[2].card}`}>
                            <span className={`text-3xl font-bold tracking-tight ${quizScore >= activeLesson.quiz.passingScore ? PASTEL[3].ink : PASTEL[2].ink}`}>
                              {quizScore}<span className="text-base font-semibold">/100</span>
                            </span>
                            <span className="text-sm font-semibold text-[#1D2540] dark:text-white">
                              {quizScore >= activeLesson.quiz.passingScore
                                ? "Đạt rồi, em nắm bài tốt!"
                                : "Chưa đạt, xem lời giải rồi làm lại nhé."}
                            </span>
                          </div>
                        ) : (
                          <p className="text-sm text-[#1D2540]/70 dark:text-slate-300">
                            Chọn đáp án cho từng câu rồi bấm nộp bài.
                          </p>
                        )}

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <button type="button" onClick={() => onOpenAiChat()} className={`group ${CORAL_OUTLINE} h-12 flex-1 sm:flex-none justify-center`}>
                            Hỏi gia sư AI
                          </button>
                          {quizScore !== null ? (
                            <button type="button" onClick={resetQuiz} className={`${CORAL_BTN} flex-1 sm:flex-none`}>
                              Làm lại
                            </button>
                          ) : (
                            <button type="button" onClick={handleSubmitQuiz} disabled={answeredCount === 0} className={`${CORAL_BTN} flex-1 sm:flex-none disabled:opacity-50 disabled:cursor-not-allowed`}>
                              Nộp bài
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-center py-8 text-sm text-[#1D2540]/70 dark:text-slate-300">
                      Bài học này chưa có câu hỏi trắc nghiệm.
                    </p>
                  )}
                </div>
              )}

              {/* LÝ THUYẾT & GHI CHÚ */}
              {activeTab === "notes" && (
                <div className="space-y-6 text-sm leading-relaxed text-[#1D2540]/85 dark:text-slate-300">
                  <section className="space-y-3">
                    <p className={EYEBROW}>Trọng tâm kiến thức</p>
                    <h3 className={`${HEADING} text-lg sm:text-xl`}>{activeLesson.title}</h3>
                    {activeLesson.description && <p>{activeLesson.description}</p>}
                    {activeLesson.articleBody && <div className="whitespace-pre-line">{activeLesson.articleBody}</div>}
                    {!activeLesson.description && !activeLesson.articleBody && !isFractionLesson && (
                      <p className="text-[#1D2540]/60 dark:text-slate-400">
                        Bài này chưa có phần lý thuyết. Em có thể hỏi Gia sư AI hoặc ghi chú ý chính bên dưới.
                      </p>
                    )}
                    {isFractionLesson && (
                      <div className={`rounded-2xl p-4 space-y-2 ${PASTEL[1].card} ${PASTEL[1].ink}`}>
                        <p className="font-bold">Quy tắc cần nhớ</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>Tử số chỉ số phần được lấy ra hoặc đề cập đến.</li>
                          <li>Mẫu số chỉ tổng số phần bằng nhau được chia ra từ một đơn vị (mẫu số luôn khác 0).</li>
                          <li>Khi nhân hoặc chia cả tử số và mẫu số cho cùng một số tự nhiên khác 0, ta được một phân số bằng phân số đã cho.</li>
                        </ul>
                      </div>
                    )}
                  </section>

                  <section className="pt-5 border-t border-[#1D2540]/10 dark:border-white/10 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className={`${HEADING} text-base`}>Sổ tay của em ({lessonNotes.length})</h4>
                      <span className="text-xs text-[#1D2540]/60 dark:text-slate-400">{isSynced ? "Lưu theo tài khoản, xem được trên mọi máy" : "Lưu trên trình duyệt này (đăng nhập để dùng trên mọi máy)"}</span>
                    </div>

                    <form onSubmit={handleSaveNote} className="space-y-2.5 rounded-3xl bg-[#FBFAF3] dark:bg-white/[0.03] ring-1 ring-[#1D2540]/8 dark:ring-white/10 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor="lesson_note_textarea" className="text-sm font-semibold text-[#1D2540] dark:text-white">
                          Thêm ghi chú
                        </label>
                        <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-white/10 ring-1 ring-[#1D2540]/10 text-xs font-semibold font-mono text-[#1D2540] dark:text-white">
                          tại {formatTime(Math.floor(currentTime))}
                        </span>
                      </div>
                      <textarea
                        id="lesson_note_textarea"
                        name="lessonNote"
                        value={newNoteText}
                        onChange={(e) => setNewNoteText(e.target.value)}
                        placeholder="Ghi lại công thức hoặc ý chính em vừa nghe trong video..."
                        rows={2}
                        className="w-full p-3 rounded-2xl bg-white dark:bg-[#0B1120] ring-1 ring-[#1D2540]/12 dark:ring-white/10 text-sm text-[#1D2540] dark:text-slate-100 placeholder:text-[#1D2540]/40 outline-none focus:ring-2 focus:ring-[#1D2540] dark:focus:ring-white transition"
                      />
                      {noteRateLimitAlert && <p className="text-xs font-medium text-[#B8431F] dark:text-[#FF9C7F]">{noteRateLimitAlert}</p>}
                      <div className="flex justify-end items-center gap-2">
                        {noteCooldownSec > 0 && <span className="text-xs text-[#1D2540]/60 font-mono">Chờ {noteCooldownSec}s</span>}
                        <button
                          type="submit"
                          disabled={!newNoteText.trim() || noteCooldownSec > 0}
                          className="h-10 px-5 rounded-full bg-[#1D2540] hover:bg-[#2B3557] dark:bg-white dark:text-[#1D2540] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                        >
                          {noteCooldownSec > 0 ? `Chờ (${noteCooldownSec}s)` : "Lưu ghi chú"}
                        </button>
                      </div>
                    </form>

                    <ul className="space-y-2">
                      {lessonNotes.map((note) => (
                        <li key={note.id} className="flex items-start justify-between gap-3 rounded-2xl bg-white dark:bg-white/5 ring-1 ring-[#1D2540]/8 dark:ring-white/10 p-3.5">
                          <div className="space-y-1 flex-1 min-w-0">
                            {typeof note.timestampSeconds === "number" && (
                              <button
                                type="button"
                                onClick={() => jumpToChapter(note.timestampSeconds!)}
                                className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#F3F1E7] dark:bg-white/10 text-xs font-semibold font-mono text-[#1D2540] dark:text-white hover:bg-[#E9E6D6] cursor-pointer"
                                title="Phát video từ mốc này"
                              >
                                ▶ {formatTime(note.timestampSeconds)}
                              </button>
                            )}
                            <p className="font-medium text-[#1D2540] dark:text-slate-100 break-words">{note.content}</p>
                            <span className="text-xs text-[#1D2540]/50 dark:text-slate-500 block">{note.createdAt}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteNote(note.id)}
                            aria-label="Xóa ghi chú"
                            title="Xóa ghi chú"
                            className="grid place-items-center h-9 w-9 rounded-full text-[#1D2540]/50 hover:text-[#CC4A25] hover:bg-[#FCE4DB] dark:text-slate-400 dark:hover:bg-white/10 transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
              )}

            </div>
          </div>
        </div>

        {/* Right Column: Curriculum Progress & Socratic AI Card */}
        <div
          className={`${
            isTheaterMode
              ? "lg:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-6 space-y-0"
              : "lg:col-span-4 space-y-5"
          } transition-all duration-300`}
        >
          {/* Danh sách bài cùng môn */}
          <div className="rounded-[28px] bg-white dark:bg-[#0F1A2E] ring-1 ring-[#1D2540]/10 dark:ring-white/10 p-5 sm:p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className={`${HEADING} text-base`}>
                {activeLesson.subjectName ? `Bài học môn ${activeLesson.subjectName}` : "Danh sách bài học"}
              </h3>
              <span className="shrink-0 text-xs text-[#1D2540]/60 dark:text-slate-400">{lessonList.length} bài</span>
            </div>

            <ul className="space-y-1.5">
              {lessonList.map((les) => {
                const isActive = les.id === activeLesson.id;
                return (
                  <li key={les.id}>
                    <button
                      type="button"
                      aria-current={isActive}
                      onClick={() => {
                        setActiveLesson(les);
                        setSelectedOptions({});
                        setIsAnswerSubmitted({});
                        setQuizFeedback({});
                        setQuizScore(null);
                      }}
                      className={`w-full p-3 rounded-2xl text-left text-sm transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        isActive
                          ? "bg-[#1D2540] text-white dark:bg-white dark:text-[#1D2540] font-semibold"
                          : "text-[#1D2540] hover:bg-[#FBFAF3] dark:text-slate-200 dark:hover:bg-white/5"
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`grid place-items-center w-7 h-7 rounded-full shrink-0 ${
                            les.isCompleted
                              ? `${PASTEL[3].chip} ${PASTEL[3].ink}`
                              : isActive
                                ? "bg-white/15 dark:bg-[#1D2540]/10"
                                : "bg-[#F3F1E7] dark:bg-white/10"
                          }`}
                        >
                          {les.isCompleted ? <CheckCircle2 className="w-4 h-4" /> : <Play className="w-3 h-3 fill-current ml-0.5" />}
                        </span>
                        <span className="line-clamp-1">{les.title}</span>
                      </span>
                      {les.durationSeconds > 0 && (
                        <span className={`text-xs shrink-0 ${isActive ? "opacity-70" : "text-[#1D2540]/50 dark:text-slate-400"}`}>
                          {Math.max(1, Math.round(les.durationSeconds / 60))} phút
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Gia sư AI */}
          <div className={`rounded-[28px] p-6 space-y-4 ${PASTEL[3].card}`}>
            <div className="flex items-center gap-3">
              <AiTutorMascot className="!h-11 !w-11" />
              <div>
                <h4 className={`font-bold text-base ${PASTEL[3].ink}`}>Gia sư AI</h4>
                <p className={`text-xs opacity-80 ${PASTEL[3].ink}`}>Giải từng bước, có đáp án</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[#1D2540]/80 dark:text-slate-200">
              Em chưa hiểu chỗ nào trong video hay bài tập? Hỏi ngay, gia sư biết em đang học bài này.
            </p>
            <button
              type="button"
              onClick={() => onOpenAiChat()}
              className="w-full h-12 rounded-full bg-[#1D2540] hover:bg-[#2B3557] dark:bg-white dark:text-[#1D2540] text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              Hỏi gia sư AI
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
