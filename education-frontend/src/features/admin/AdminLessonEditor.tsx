"use client";

import { useEffect, useState } from "react";
import { Edit3, Plus, Trash2, X } from "@/components/icons";
import { Loader } from "@/components/ui/Loader";
import { api, type AdminLesson, type AdminQuizInput, type AdminQuizQuestion } from "@/lib/api";

type Props = {
  lesson: AdminLesson;
  onClose: () => void;
  onSaved: (lesson: AdminLesson) => void;
};

const field = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#1865F2] focus:ring-2 focus:ring-[#1865F2]/20 dark:border-slate-700 dark:bg-[#161616] dark:text-white";
const label = "mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300";
const LETTERS = ["A", "B", "C", "D"] as const;
const emptyQuestion: AdminQuizInput = { question: "", optionA: "", optionB: "", optionC: "", optionD: "", correctAnswer: "A", explanation: "" };

/** Sửa thông tin bài giảng và soạn câu hỏi trắc nghiệm của bài. */
export function AdminLessonEditor({ lesson, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(lesson.title);
  const [description, setDescription] = useState(lesson.description ?? "");
  const [videoUrl, setVideoUrl] = useState(lesson.videoUrl ?? "");
  const [minutes, setMinutes] = useState(String(Math.round(lesson.durationSeconds / 60)));
  const [displayOrder, setDisplayOrder] = useState(String(lesson.displayOrder ?? 0));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [questions, setQuestions] = useState<AdminQuizQuestion[] | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdminQuizInput | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [savingQuestion, setSavingQuestion] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.getAdminQuiz(lesson.id)
      .then((list) => { if (!cancelled) setQuestions(list); })
      .catch((err) => { if (!cancelled) { setQuestions([]); setQuizError(err instanceof Error ? err.message : "Không thể tải câu hỏi."); } });
    return () => { cancelled = true; };
  }, [lesson.id]);

  // Esc closes the open question form first, so a half-typed question is not lost with the whole dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (draft) { setDraft(null); setEditingId(undefined); } else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draft, onClose]);

  const saveLesson = async () => {
    if (!title.trim()) { setError("Tiêu đề không được để trống."); return; }
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updateAdminLesson(lesson.id, {
        subjectId: lesson.subjectId,
        title: title.trim(),
        description,
        videoUrl,
        durationSeconds: Math.max(0, (parseInt(minutes) || 0) * 60),
        displayOrder: Math.max(0, parseInt(displayOrder) || 0),
      });
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể lưu bài giảng.");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (q?: AdminQuizQuestion) => {
    setQuizError(null);
    setEditingId(q?.id);
    setDraft(q
      ? { question: q.question, optionA: q.optionA, optionB: q.optionB, optionC: q.optionC ?? "", optionD: q.optionD ?? "", correctAnswer: q.correctAnswer, explanation: q.explanation ?? "" }
      : { ...emptyQuestion });
  };

  const saveQuestion = async () => {
    if (!draft) return;
    if (!draft.question.trim() || !draft.optionA.trim() || !draft.optionB.trim()) {
      setQuizError("Cần nhập câu hỏi và ít nhất hai lựa chọn A, B.");
      return;
    }
    setSavingQuestion(true);
    setQuizError(null);
    try {
      const saved = await api.saveAdminQuizQuestion(lesson.id, draft, editingId);
      setQuestions((prev) => {
        const list = prev ?? [];
        const next = editingId ? list.map((q) => (q.id === editingId ? saved : q)) : [...list, saved];
        return next.sort((a, b) => a.displayOrder - b.displayOrder);
      });
      setDraft(null);
      setEditingId(undefined);
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : "Không thể lưu câu hỏi.");
    } finally {
      setSavingQuestion(false);
    }
  };

  const removeQuestion = async (q: AdminQuizQuestion) => {
    if (!confirm(`Xóa câu hỏi "${q.question}"?`)) return;
    try {
      await api.deleteAdminQuizQuestion(lesson.id, q.id);
      setQuestions((prev) => (prev ?? []).filter((item) => item.id !== q.id));
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : "Không thể xóa câu hỏi.");
    }
  };

  const optionKey = (letter: (typeof LETTERS)[number]) => `option${letter}` as "optionA" | "optionB" | "optionC" | "optionD";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="lesson-editor-title">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111]">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h4 id="lesson-editor-title" className="text-base font-semibold text-slate-900 dark:text-white">Sửa bài giảng</h4>
            <p className="text-xs text-slate-500">{lesson.subject} · {lesson.grade}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-8 overflow-y-auto px-6 py-5 text-sm">
          <section className="space-y-3" aria-label="Thông tin bài giảng">
            <div>
              <label htmlFor="le-title" className={label}>Tiêu đề</label>
              <input id="le-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="le-desc" className={label}>Mô tả</label>
              <textarea id="le-desc" value={description} maxLength={2000} rows={3} onChange={(e) => setDescription(e.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="le-video" className={label}>URL video (HLS hoặc MP4)</label>
              <input id="le-video" value={videoUrl} maxLength={1000} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://..." className={field} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="le-min" className={label}>Thời lượng (phút)</label>
                <input id="le-min" type="number" min={0} value={minutes} onChange={(e) => setMinutes(e.target.value)} className={field} />
              </div>
              <div>
                <label htmlFor="le-order" className={label}>Thứ tự trong môn</label>
                <input id="le-order" type="number" min={0} value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} className={field} />
              </div>
            </div>
            {error && <p role="alert" className="text-xs font-medium text-rose-600">{error}</p>}
            <div className="flex justify-end">
              <button type="button" onClick={saveLesson} disabled={saving} className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-semibold text-white hover:bg-[#333] disabled:opacity-50">
                {saving && <Loader size={14} label="Đang lưu" />}
                Lưu thông tin bài
              </button>
            </div>
          </section>

          <section className="space-y-3 border-t border-slate-100 pt-6 dark:border-slate-800" aria-label="Câu hỏi trắc nghiệm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h5 className="font-semibold text-slate-900 dark:text-white">Câu hỏi trắc nghiệm</h5>
                <p className="text-xs text-slate-500">Học sinh cần đúng từ 80% để đạt. Đáp án chỉ hiện cho học sinh sau khi nộp bài.</p>
              </div>
              {!draft && (
                <button type="button" onClick={() => startEdit()} className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Thêm câu hỏi
                </button>
              )}
            </div>

            {quizError && <p role="alert" className="text-xs font-medium text-rose-600">{quizError}</p>}
            {questions === null && <p className="text-xs text-slate-500">Đang tải câu hỏi...</p>}
            {questions?.length === 0 && !draft && <p className="text-xs text-slate-500">Bài này chưa có câu hỏi nào.</p>}

            <ol className="space-y-2">
              {questions?.map((q, idx) => (
                <li key={q.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white">{idx + 1}. {q.question}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {LETTERS.filter((l) => q[optionKey(l)]).map((l) => `${l}. ${q[optionKey(l)]}`).join(" · ")}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">Đáp án đúng: {q.correctAnswer}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => startEdit(q)} aria-label={`Sửa câu ${idx + 1}`} className="grid h-8 w-8 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => removeQuestion(q)} aria-label={`Xóa câu ${idx + 1}`} className="grid h-8 w-8 place-items-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ol>

            {draft && (
              <div className="space-y-3 rounded-xl border border-[#1865F2]/40 bg-blue-50/40 p-4 dark:bg-blue-950/20">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{editingId ? "Sửa câu hỏi" : "Câu hỏi mới"}</p>
                <div>
                  <label htmlFor="q-text" className={label}>Câu hỏi</label>
                  <textarea id="q-text" rows={2} maxLength={2000} value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} className={field} />
                </div>
                <fieldset className="grid gap-2 sm:grid-cols-2">
                  <legend className={label}>Các lựa chọn (chọn nút tròn ở đáp án đúng; C, D có thể để trống)</legend>
                  {LETTERS.map((l) => (
                    <div key={l} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correct-answer"
                        id={`q-correct-${l}`}
                        checked={draft.correctAnswer === l}
                        onChange={() => setDraft({ ...draft, correctAnswer: l })}
                        aria-label={`Đáp án ${l} là đúng`}
                        className="h-4 w-4 accent-emerald-600"
                      />
                      <input
                        aria-label={`Lựa chọn ${l}`}
                        placeholder={`Lựa chọn ${l}`}
                        maxLength={500}
                        value={draft[optionKey(l)] ?? ""}
                        onChange={(e) => setDraft({ ...draft, [optionKey(l)]: e.target.value })}
                        className={field}
                      />
                    </div>
                  ))}
                </fieldset>
                <div>
                  <label htmlFor="q-expl" className={label}>Lời giải (hiện sau khi học sinh nộp bài)</label>
                  <textarea id="q-expl" rows={2} maxLength={2000} value={draft.explanation ?? ""} onChange={(e) => setDraft({ ...draft, explanation: e.target.value })} className={field} />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => { setDraft(null); setEditingId(undefined); setQuizError(null); }} className="rounded-full bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200">Hủy</button>
                  <button type="button" onClick={saveQuestion} disabled={savingQuestion} className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-semibold text-white hover:bg-[#333] disabled:opacity-50">
                    {savingQuestion && <Loader size={14} label="Đang lưu câu hỏi" />}
                    Lưu câu hỏi
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
