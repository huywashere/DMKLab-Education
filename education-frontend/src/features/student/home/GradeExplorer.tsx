"use client";

import React, { useEffect, useRef, useState } from "react";
import { Grade, Lesson, Subject } from "@/types";
import { api } from "@/lib/api";
import { ChevronRight } from "@/components/icons";
import { Loader } from "@/components/ui/Loader";

interface GradeExplorerProps {
  isVi: boolean;
  selectedGrade: Grade;
  onOpenLesson: (lesson: Lesson) => void;
}

const GRADE_KEY = "dmk_explore_grade";

const LEVELS:{ key: Grade["level"]; vi: string; en: string; range: string }[] = [
  { key: "PRIMARY", vi: "Tiểu học", en: "Primary", range: "1–5" },
  { key: "SECONDARY", vi: "THCS", en: "Lower secondary", range: "6–9" },
  { key: "HIGH_SCHOOL", vi: "THPT", en: "Upper secondary", range: "10–12" },
];

/** Chữ đầu các từ trong tên môn, dừng ở "Lớp"/số/dấu: "Tiếng Việt Lớp 1" → "TV", "Toán 6 · Số học" → "T". */
const subjectMark = (name: string) => {
  const words = name.replace(/^Môn\s+/i, "").split(/\s+/);
  const stop = words.findIndex((w) => /^(lớp|\d|[^\p{L}])/iu.test(w));
  return (stop === -1 ? words : words.slice(0, stop))
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || name.charAt(0).toUpperCase();
};

/** Khám phá theo cấp học → lớp → môn, lấy từ danh mục thật; bấm môn để mở bài đầu tiên của môn đó. */
export const GradeExplorer: React.FC<GradeExplorerProps> = ({ isVi, selectedGrade, onOpenLesson }) => {
  const [grades, setGrades] = useState<Grade[]>([]);
  const [gradeId, setGradeId] = useState<string>(selectedGrade.id);
  const [result, setResult] = useState<{ gradeId: string; subjects: Subject[] } | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Id các lớp đã có môn học; null khi chưa biết (lúc đó không làm mờ lớp nào).
  const [gradesWithSubjects, setGradesWithSubjects] = useState<Set<string> | null>(null);

  // Lớp mặc định lúc vào trang không ghi đè lớp đã lưu; một khi lớp đổi (chọn từ thanh điều hướng) thì nó được ưu tiên.
  const initialCode = useRef(selectedGrade.code);
  const pickedFromNav = useRef(false);

  useEffect(() => {
    let alive = true;
    if (selectedGrade.code !== initialCode.current) pickedFromNav.current = true;
    api.getGrades().then(async (list) => {
      if (!alive) return;
      const sorted = [...list].sort((a, b) => a.displayOrder - b.displayOrder);
      setGrades(sorted);
      // Lớp đang chọn có thể là bản ghi mặc định (id giả): đổi sang bản ghi thật cùng mã.
      setGradeId((prev) => sorted.find((g) => g.id === prev)?.id ?? sorted.find((g) => g.code === selectedGrade.code)?.id ?? sorted[0]?.id ?? prev);

      // Hỏi môn của mọi lớp (12 yêu cầu nhỏ, có cache) để không mở sẵn một lớp trống.
      const counts = await Promise.all(sorted.map((g) => api.getSubjects(g.id).then((s) => s.length, () => 0)));
      if (!alive) return;
      const filled = new Set(sorted.filter((_, i) => counts[i] > 0).map((g) => g.id));
      setGradesWithSubjects(filled);
      if (filled.size === 0) return;
      // Ưu tiên lớp em chọn lần trước, rồi lớp đang chọn, rồi lớp đầu tiên có môn.
      const saved = localStorage.getItem(GRADE_KEY);
      const navPick = pickedFromNav.current
        ? sorted.find((g) => g.code === selectedGrade.code && filled.has(g.id)) ??
          sorted.find((g) => g.level === selectedGrade.level && filled.has(g.id))
        : undefined;
      setGradeId((prev) =>
        navPick ? navPick.id : saved && filled.has(saved) ? saved : filled.has(prev) ? prev : sorted.find((g) => filled.has(g.id))!.id
      );
    });
    return () => {
      alive = false;
    };
  }, [selectedGrade.code]);

  const chooseGrade = (id: string) => {
    setGradeId(id);
    setNotice(null);
    localStorage.setItem(GRADE_KEY, id);
  };

  useEffect(() => {
    let alive = true;
    api
      .getSubjects(gradeId)
      .then((subjects) => alive && setResult({ gradeId, subjects }))
      .catch(() => alive && setResult({ gradeId, subjects: [] }));
    return () => {
      alive = false;
    };
  }, [gradeId]);

  const activeGrade = grades.find((g) => g.id === gradeId);
  const level = activeGrade?.level ?? selectedGrade.level;
  const loading = result?.gradeId !== gradeId;
  const subjects = loading ? [] : (result?.subjects ?? []);

  const pickLevel = (key: Grade["level"]) => {
    const inLevel = grades.filter((g) => g.level === key);
    const first = inLevel.find((g) => gradesWithSubjects?.has(g.id)) ?? inLevel[0];
    if (first) chooseGrade(first.id);
  };

  const openSubject = async (subject: Subject) => {
    setOpeningId(subject.id);
    setNotice(null);
    try {
      const lessons = await api.getLessons(subject.id);
      if (lessons.length > 0) onOpenLesson(lessons[0]);
      else setNotice(isVi ? `Môn ${subject.name} chưa có bài học nào.` : `${subject.name} has no lessons yet.`);
    } catch {
      setNotice(isVi ? "Không tải được bài học, em thử lại nhé." : "Could not load lessons, please try again.");
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <section id="chon-lop" className="scroll-mt-20 bg-white dark:bg-[#0B1120] text-[#111111] dark:text-white py-16 sm:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="space-y-1.5">
          <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{isVi ? "Học theo lớp của em" : "Learn by grade"}</h2>
          <p className="text-[15px] text-[#6B6B6B] dark:text-slate-400">
            {isVi
              ? "Chọn cấp học và lớp, rồi chọn môn để vào bài đầu tiên."
              : "Pick a level and grade, then a subject to open its first lesson."}
          </p>
        </div>

        {/* Cấp học */}
        <div role="tablist" className="flex gap-2 flex-wrap">
          {LEVELS.map((lv) => {
            const active = lv.key === level;
            return (
              <button
                key={lv.key}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => pickLevel(lv.key)}
                className={`min-h-11 px-5 py-2.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#111111] dark:bg-white text-white dark:text-[#111111]"
                    : "bg-[#F3F3F3] dark:bg-slate-800 text-[#111111] dark:text-slate-200 hover:bg-[#E8E8E8] dark:hover:bg-slate-700"
                }`}
              >
                {isVi ? lv.vi : lv.en}
                <span className={`ml-1.5 font-medium ${active ? "opacity-70" : "text-[#6B6B6B] dark:text-slate-400"}`}>
                  {isVi ? "Lớp" : "Gr."} {lv.range}
                </span>
              </button>
            );
          })}
        </div>

        {/* Lớp trong cấp đang chọn */}
        <div className="flex gap-2 flex-wrap">
          {grades
            .filter((g) => g.level === level)
            .map((g) => {
              const active = g.id === gradeId;
              const empty = gradesWithSubjects !== null && !gradesWithSubjects.has(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => chooseGrade(g.id)}
                  title={empty ? (isVi ? "Lớp này chưa có môn học" : "No subjects yet") : undefined}
                  className={`min-w-[76px] min-h-10 px-4 py-2 rounded-full text-sm font-medium border transition-colors cursor-pointer ${
                    active
                      ? "border-[#111111] dark:border-white text-[#111111] dark:text-white font-semibold"
                      : empty
                        ? "border-dashed border-[#D4D4D4] dark:border-slate-700 text-[#9A9A9A] dark:text-slate-500 hover:border-[#9A9A9A]"
                        : "border-[#E5E5E5] dark:border-slate-700 text-[#444444] dark:text-slate-300 hover:border-[#9A9A9A]"
                  }`}
                >
                  {g.name}
                  {empty && <span className="sr-only">{isVi ? " (chưa có môn)" : " (no subjects yet)"}</span>}
                </button>
              );
            })}
        </div>

        {/* Môn học của lớp */}
        <div className="min-h-[120px]">
          {loading ? (
            <div className="flex py-10 text-[#9A9A9A]">
              <Loader size={32} label={isVi ? "Đang tải môn học" : "Loading subjects"} />
            </div>
          ) : subjects.length === 0 ? (
            <p className="text-sm text-[#6B6B6B] dark:text-slate-400 py-10">
              {isVi ? `${activeGrade?.name ?? "Lớp này"} chưa có môn học nào. Em thử lớp khác nhé.` : "No subjects for this grade yet."}
            </p>
          ) : (
            <div className="pt-4 grid grid-cols-2 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-8">
              {subjects.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => openSubject(s)}
                  disabled={openingId !== null}
                  className="group text-left cursor-pointer disabled:cursor-wait"
                >
                  <span className="h-32 sm:h-44 rounded-[20px] bg-[#F3F3F3] dark:bg-slate-900 grid place-items-center group-hover:bg-[#EBEBEB] dark:group-hover:bg-slate-800 transition-colors">
                    {openingId === s.id ? (
                      <Loader size={32} label={isVi ? "Đang mở bài học" : "Opening lesson"} />
                    ) : (
                      <span
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-[20px] grid place-items-center font-bold text-2xl sm:text-3xl"
                        style={{ backgroundColor: `${s.color}1F`, color: s.color }}
                      >
                        {subjectMark(s.name)}
                      </span>
                    )}
                  </span>
                  <span className="mt-3 block text-sm sm:text-base font-semibold leading-snug line-clamp-2">{s.name}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-xs sm:text-sm text-[#6B6B6B] dark:text-slate-400">
                    {isVi ? "Vào bài đầu tiên" : "Open first lesson"}
                    <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>
              ))}
            </div>
          )}
          {notice && <p className="mt-6 text-sm font-medium text-amber-600 dark:text-amber-400">{notice}</p>}
        </div>
      </div>
    </section>
  );
};
