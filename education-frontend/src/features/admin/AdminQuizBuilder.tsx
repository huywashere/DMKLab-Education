"use client";

import { lessonPath } from "@/lib/lesson-path";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Edit3, Plus, RefreshCw, Trash2 } from "@/components/icons";
import { api, type AdminLesson, type AdminQuizInput, type AdminQuizQuestion } from "@/lib/api";
import { parseQuizPaste } from "./quizPaste";

const FIELD =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5146C9] dark:border-slate-700 dark:bg-[#161616] dark:text-white";
const LABEL = "mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300";
const LETTERS = ["A", "B", "C", "D"] as const;
type Letter = (typeof LETTERS)[number];
const EMPTY: AdminQuizInput = { question: "", optionA: "", optionB: "", optionC: "", optionD: "", correctAnswer: "A", explanation: "" };
const optionKey = (l: Letter) => `option${l}` as "optionA" | "optionB" | "optionC" | "optionD";
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();
const toInput = (q: AdminQuizQuestion): AdminQuizInput => ({
  question: q.question,
  optionA: q.optionA,
  optionB: q.optionB,
  optionC: q.optionC ?? "",
  optionD: q.optionD ?? "",
  correctAnswer: q.correctAnswer,
  explanation: q.explanation ?? "",
});
const PASTE_SAMPLE = `Câu 1: Câu nào sau đây là một mệnh đề?
A. Hôm nay trời đẹp quá!
*B. Số 17 là số nguyên tố.
C. Bạn đang làm gì đấy?
Giải thích: Mệnh đề là câu khẳng định có tính đúng hoặc sai.

Câu 2: ...
A. ...
B. ...
Đáp án: A`;

/** Bộ soạn câu hỏi trắc nghiệm: chọn bài, soạn/sửa có xem trước, đổi thứ tự, nhân bản, dán nhanh nhiều câu. */
export function AdminQuizBuilder({ onActivity }: { onActivity?: () => void }) {
  const [lessons, setLessons] = useState<AdminLesson[] | null>(null);
  const [query, setQuery] = useState("");
  const [grade, setGrade] = useState("");
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<AdminQuizQuestion[] | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id?: string; form: AdminQuizInput } | null>(null);
  const [paste, setPaste] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.getAdminLessons()
      .then((list) => { if (!cancelled) setLessons(list); })
      .catch((err) => { if (!cancelled) { setLessons([]); setError(err instanceof Error ? err.message : "Không thể tải bài giảng."); } });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!lessonId) return;
    let cancelled = false;
    api.getAdminQuiz(lessonId)
      .then((list) => { if (!cancelled) setQuestions(list); })
      .catch((err) => { if (!cancelled) { setQuestions([]); setError(err instanceof Error ? err.message : "Không thể tải câu hỏi."); } });
    return () => { cancelled = true; };
  }, [lessonId, reloadKey]);

  const grades = useMemo(() => [...new Set((lessons ?? []).map((l) => l.grade))], [lessons]);
  const shown = useMemo(() => {
    const q = fold(query.trim());
    return (lessons ?? []).filter((l) => (!grade || l.grade === grade) && (!q || fold(`${l.title} ${l.subject}`).includes(q)));
  }, [lessons, query, grade]);
  const lesson = lessons?.find((l) => l.id === lessonId) ?? null;

  const pickLesson = (id: string) => {
    setLessonId(id);
    setQuestions(null);
    setEditing(null);
    setPaste(null);
    setError(null);
  };

  /** Chạy một thao tác ghi, báo lỗi nếu hỏng, rồi tải lại danh sách câu hỏi. */
  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
      onActivity?.();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Thao tác chưa thành công.");
      return false;
    } finally {
      setBusy(false);
      setReloadKey((k) => k + 1);
    }
  };

  const save = async () => {
    if (!editing || !lessonId) return;
    const f = editing.form;
    if (!f.question.trim() || !f.optionA.trim() || !f.optionB.trim()) { setError("Cần nhập câu hỏi và ít nhất hai lựa chọn A, B."); return; }
    if (!f[optionKey(f.correctAnswer)]?.trim()) { setError(`Đáp án đúng ${f.correctAnswer} đang để trống.`); return; }
    if (await run(() => api.saveAdminQuizQuestion(lessonId, f, editing.id))) setEditing(null);
  };

  const remove = (q: AdminQuizQuestion) => {
    if (!lessonId || !window.confirm(`Xoá câu hỏi "${q.question}"?`)) return;
    void run(() => api.deleteAdminQuizQuestion(lessonId, q.id));
  };

  const duplicate = (q: AdminQuizQuestion) => {
    if (lessonId) void run(() => api.saveAdminQuizQuestion(lessonId, toInput(q)));
  };

  // Đổi chỗ hai câu rồi đánh số lại 1..n; chỉ gửi những câu có số thứ tự thay đổi.
  const move = (index: number, delta: -1 | 1) => {
    if (!lessonId || !questions) return;
    const next = [...questions];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setQuestions(next);
    void run(async () => {
      for (const [i, q] of next.entries()) {
        if (q.displayOrder !== i + 1) await api.saveAdminQuizQuestion(lessonId, { ...toInput(q), displayOrder: i + 1 }, q.id);
      }
    });
  };

  const parsed = paste !== null ? parseQuizPaste(paste) : null;
  const importPaste = async () => {
    if (!lessonId || !parsed || parsed.items.length === 0) return;
    // Gửi lần lượt để máy chủ xếp thứ tự đúng như lúc dán.
    if (await run(async () => { for (const item of parsed.items) await api.saveAdminQuizQuestion(lessonId, item); })) setPaste(null);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      {/* Danh sách bài giảng */}
      <aside className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111] lg:sticky lg:top-4 lg:self-start">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Chọn bài giảng</h3>
        <div className="mt-3 space-y-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm bài hoặc môn (gõ không dấu được)" aria-label="Tìm bài giảng" className={FIELD} />
          <select value={grade} onChange={(e) => setGrade(e.target.value)} aria-label="Lọc theo lớp" className={FIELD}>
            <option value="">Tất cả các lớp</option>
            {grades.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <ul className="mt-3 max-h-[60vh] space-y-1 overflow-y-auto pr-1">
          {lessons === null && <li className="px-2 py-3 text-xs text-slate-500">Đang tải bài giảng...</li>}
          {lessons !== null && shown.length === 0 && <li className="px-2 py-3 text-xs text-slate-500">Không có bài nào khớp.</li>}
          {shown.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => pickLesson(l.id)}
                aria-current={l.id === lessonId}
                className={`w-full rounded-xl px-3 py-2 text-left transition ${l.id === lessonId ? "bg-[#1D2540] text-white" : "hover:bg-slate-100 dark:hover:bg-slate-800"}`}
              >
                <span className="block text-sm font-medium leading-snug">{l.title}</span>
                <span className={`block text-xs ${l.id === lessonId ? "text-white/70" : "text-slate-500"}`}>
                  {l.subject} · {l.grade}{!l.published && " · nháp"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Câu hỏi của bài đang chọn */}
      <section className="min-w-0 space-y-4">
        {!lesson ? (
          <div className="grid min-h-[320px] place-items-center rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
            <div>
              <p className="text-base font-semibold text-slate-900 dark:text-white">Chọn một bài giảng bên trái</p>
              <p className="mt-1 text-sm text-slate-500">Câu hỏi soạn ở đây hiện trong tab Trắc nghiệm của bài đó.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111]">
              <div className="min-w-0">
                <p className="text-xs text-slate-500">{lesson.subject} · {lesson.grade}</p>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{lesson.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {questions === null ? "Đang tải..." : `${questions.length} câu hỏi`} · học sinh cần đúng 80% để đạt
                  {" · "}
                  <a href={lessonPath(lesson.id, lesson.title)} target="_blank" rel="noreferrer" className="font-semibold text-[#5146C9] hover:underline">Xem như học sinh ↗</a>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setReloadKey((k) => k + 1)} aria-label="Tải lại câu hỏi" className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => { setEditing(null); setPaste(paste === null ? "" : null); }} className="h-9 rounded-full border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                  {paste === null ? "Dán nhanh nhiều câu" : "Đóng dán nhanh"}
                </button>
                <button type="button" onClick={() => { setPaste(null); setEditing({ form: { ...EMPTY } }); }} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D2540] px-4 text-xs font-semibold text-white hover:bg-[#2B3557]">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Thêm câu hỏi
                </button>
              </div>
            </div>

            {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}

            {paste !== null && (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111]">
                <div>
                  <label htmlFor="quiz-paste" className={LABEL}>Dán câu hỏi từ Word/Docs</label>
                  <p className="mb-2 text-xs text-slate-500">
                    Mỗi lựa chọn một dòng bắt đầu bằng A. B. C. D. Đánh dấu đáp án đúng bằng dấu * (ví dụ <code>*B. ...</code>) hoặc thêm dòng <code>Đáp án: B</code>. Dòng <code>Giải thích: ...</code> là tuỳ chọn.
                  </p>
                  <textarea id="quiz-paste" rows={10} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={PASTE_SAMPLE} className={`${FIELD} font-mono`} />
                </div>
                {parsed && paste.trim() && (
                  <div className="text-xs">
                    <p className="font-semibold text-emerald-700 dark:text-emerald-400">Đọc được {parsed.items.length} câu hợp lệ.</p>
                    {parsed.errors.map((e) => <p key={e} className="text-rose-600">{e}</p>)}
                  </div>
                )}
                <div className="flex justify-end">
                  <button type="button" onClick={importPaste} disabled={busy || !parsed?.items.length} className="h-9 rounded-full bg-[#1D2540] px-4 text-xs font-semibold text-white hover:bg-[#2B3557] disabled:opacity-50">
                    {busy ? "Đang thêm..." : `Thêm ${parsed?.items.length ?? 0} câu vào bài`}
                  </button>
                </div>
              </div>
            )}

            {editing && (
              <QuestionForm
                form={editing.form}
                isNew={!editing.id}
                busy={busy}
                onChange={(form) => setEditing({ ...editing, form })}
                onCancel={() => { setEditing(null); setError(null); }}
                onSave={save}
              />
            )}

            {questions?.length === 0 && !editing && paste === null && (
              <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
                Bài này chưa có câu hỏi. Bấm “Thêm câu hỏi” hoặc “Dán nhanh nhiều câu”.
              </p>
            )}

            <ol className="space-y-3">
              {questions?.map((q, idx) => (
                <li key={q.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111]">
                  <div className="flex items-start gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F3F1E7] text-sm font-bold text-[#1D2540] dark:bg-white/10 dark:text-white">{idx + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-snug text-slate-900 dark:text-white">{q.question}</p>
                      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                        {LETTERS.filter((l) => q[optionKey(l)]).map((l) => (
                          <li key={l} className={`rounded-lg px-2.5 py-1.5 text-sm ${q.correctAnswer === l ? "bg-[#DDF0E9] font-semibold text-[#1F5B48] dark:bg-[#17312A] dark:text-[#BFE7D8]" : "bg-slate-50 text-slate-700 dark:bg-white/5 dark:text-slate-300"}`}>
                            {l}. {q[optionKey(l)]}{q.correctAnswer === l && <span className="sr-only"> (đáp án đúng)</span>}
                          </li>
                        ))}
                      </ul>
                      {q.explanation && <p className="mt-2 text-xs text-slate-500"><span className="font-semibold">Lời giải:</span> {q.explanation}</p>}
                    </div>
                    <div className="grid shrink-0 grid-cols-2 gap-1 sm:flex">
                      <IconBtn label={`Đưa câu ${idx + 1} lên`} onClick={() => move(idx, -1)} disabled={busy || idx === 0}><ArrowUp className="h-4 w-4" /></IconBtn>
                      <IconBtn label={`Đưa câu ${idx + 1} xuống`} onClick={() => move(idx, 1)} disabled={busy || idx === questions.length - 1}><ArrowDown className="h-4 w-4" /></IconBtn>
                      <IconBtn label={`Nhân bản câu ${idx + 1}`} onClick={() => duplicate(q)} disabled={busy}><Copy className="h-4 w-4" /></IconBtn>
                      <IconBtn label={`Sửa câu ${idx + 1}`} onClick={() => { setPaste(null); setEditing({ id: q.id, form: toInput(q) }); }} disabled={busy}><Edit3 className="h-4 w-4" /></IconBtn>
                      <IconBtn label={`Xoá câu ${idx + 1}`} onClick={() => remove(q)} disabled={busy} danger><Trash2 className="h-4 w-4" /></IconBtn>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    </div>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid h-9 w-9 place-items-center rounded-lg transition disabled:opacity-30 ${danger ? "text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
    >
      {children}
    </button>
  );
}

/** Ô soạn một câu hỏi, bên phải là bản xem trước giống phía học sinh. */
function QuestionForm({ form, isNew, busy, onChange, onCancel, onSave }: {
  form: AdminQuizInput; isNew: boolean; busy: boolean;
  onChange: (f: AdminQuizInput) => void; onCancel: () => void; onSave: () => void;
}) {
  const set = <K extends keyof AdminQuizInput>(k: K, v: AdminQuizInput[K]) => onChange({ ...form, [k]: v });
  const filled = LETTERS.filter((l) => form[optionKey(l)]?.trim());
  return (
    <div
      className="grid gap-5 rounded-2xl border-2 border-[#1D2540]/20 bg-white p-4 dark:border-white/20 dark:bg-[#111] xl:grid-cols-2"
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) onSave();
      }}
    >
      <div className="space-y-3">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">{isNew ? "Câu hỏi mới" : "Sửa câu hỏi"}</p>
        <div>
          <label htmlFor="qb-question" className={LABEL}>Câu hỏi</label>
          <textarea id="qb-question" autoFocus rows={3} maxLength={2000} value={form.question} onChange={(e) => set("question", e.target.value)} className={FIELD} />
        </div>
        <fieldset className="space-y-2">
          <legend className={LABEL}>Lựa chọn (bấm chữ cái để chọn đáp án đúng; C, D có thể bỏ trống)</legend>
          {LETTERS.map((l) => {
            const correct = form.correctAnswer === l;
            return (
              <div key={l} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => set("correctAnswer", l)}
                  aria-pressed={correct}
                  aria-label={`Đáp án ${l} là đúng`}
                  title={correct ? "Đáp án đúng" : "Đặt làm đáp án đúng"}
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold transition ${correct ? "bg-[#2F8F6F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300"}`}
                >
                  {l}
                </button>
                <input
                  aria-label={`Lựa chọn ${l}`}
                  placeholder={l === "C" || l === "D" ? `Lựa chọn ${l} (tuỳ chọn)` : `Lựa chọn ${l}`}
                  maxLength={500}
                  value={form[optionKey(l)] ?? ""}
                  onChange={(e) => set(optionKey(l), e.target.value)}
                  className={`${FIELD} ${correct ? "border-[#2F8F6F]" : ""}`}
                />
              </div>
            );
          })}
        </fieldset>
        <div>
          <label htmlFor="qb-expl" className={LABEL}>Lời giải (hiện cho học sinh sau khi nộp bài)</label>
          <textarea id="qb-expl" rows={2} maxLength={2000} value={form.explanation ?? ""} onChange={(e) => set("explanation", e.target.value)} className={FIELD} />
        </div>
        <div className="flex items-center justify-end gap-2">
          <span className="mr-auto text-xs text-slate-400">Ctrl+Enter để lưu</span>
          <button type="button" onClick={onCancel} className="h-9 rounded-full bg-slate-100 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200">Huỷ</button>
          <button type="button" onClick={onSave} disabled={busy} className="h-9 rounded-full bg-[#1D2540] px-4 text-xs font-semibold text-white hover:bg-[#2B3557] disabled:opacity-50">
            {busy ? "Đang lưu..." : "Lưu câu hỏi"}
          </button>
        </div>
      </div>

      {/* Xem trước: cùng kiểu thẻ câu hỏi trong tab Trắc nghiệm của học sinh */}
      <div aria-label="Xem trước" className="rounded-3xl bg-[#FBFAF3] p-4 ring-1 ring-[#1D2540]/10 dark:bg-white/[0.03] dark:ring-white/10">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-[#5146C9] dark:text-[#B4ACF7]">Xem trước</p>
        <p className="font-bold leading-snug text-[#1D2540] dark:text-white">{form.question.trim() || "Nội dung câu hỏi..."}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {(filled.length ? filled : (["A", "B"] as Letter[])).map((l) => {
            const correct = form.correctAnswer === l;
            return (
              <div key={l} className={`flex min-h-11 items-center gap-2.5 rounded-2xl p-2.5 text-sm ${correct ? "bg-[#DDF0E9] text-[#1F5B48] ring-2 ring-[#2F8F6F] dark:bg-[#17312A] dark:text-[#BFE7D8]" : "bg-white text-[#1D2540] ring-1 ring-[#1D2540]/12 dark:bg-white/5 dark:text-slate-100"}`}>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${correct ? "bg-[#2F8F6F] text-white" : "bg-[#F3F1E7] text-[#1D2540] dark:bg-white/10 dark:text-white"}`}>{l}</span>
                {form[optionKey(l)]?.trim() || `Lựa chọn ${l}`}
              </div>
            );
          })}
        </div>
        {form.explanation?.trim() && (
          <div className="mt-3 rounded-2xl bg-white p-3 text-sm text-[#1D2540]/85 ring-1 ring-[#1D2540]/8 dark:bg-white/5 dark:text-slate-200">
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.12em] text-[#2F8F6F]">Lời giải</p>
            {form.explanation}
          </div>
        )}
      </div>
    </div>
  );
}
