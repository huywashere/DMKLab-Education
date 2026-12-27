import type { AdminQuizInput } from "@/lib/api";

/**
 * Đọc nhiều câu trắc nghiệm dán từ Word/Docs, dạng:
 *   Câu 1: Câu hỏi?
 *   A. lựa chọn
 *   *B. lựa chọn đúng      (hoặc "B. lựa chọn đúng *", hoặc dòng "Đáp án: B")
 *   C. ...
 *   Giải thích: ...        (không bắt buộc, có thể nhiều dòng)
 * Câu mới bắt đầu ở dòng chữ thường đầu tiên sau các lựa chọn (dòng trống giữa các câu là tuỳ ý).
 */
const OPTION = /^(\*)?\s*([A-Da-d])\s*[.):]\s*(.+?)\s*(\*)?$/;
const ANSWER = /^(?:đáp án|dap an|answer)\s*[:：]\s*([A-Da-d])\b/i;
const EXPLAIN = /^(?:giải thích|lời giải|giai thich|loi giai)\s*[:：]\s*(.*)$/i;
const NUMBER = /^(?:câu\s*\d+\s*[:.)]?|\d+\s*[.)])\s*/i;

type Letter = "A" | "B" | "C" | "D";
type Draft = { question: string; options: Partial<Record<Letter, string>>; correct?: Letter; explanation?: string };

export function parseQuizPaste(text: string): { items: AdminQuizInput[]; errors: string[] } {
  const items: AdminQuizInput[] = [];
  const errors: string[] = [];
  let cur: Draft | null = null;
  let inExplanation = false;

  const flush = () => {
    if (!cur) return;
    const n = items.length + errors.length + 1;
    const o = cur.options;
    const problem = !cur.question
      ? "thiếu nội dung câu hỏi"
      : !o.A || !o.B
      ? "cần ít nhất hai lựa chọn A và B"
      : o.D && !o.C
      ? "có D nhưng thiếu C"
      : !cur.correct
      ? "chưa đánh dấu đáp án đúng (thêm * trước lựa chọn đúng hoặc dòng \"Đáp án: B\")"
      : !o[cur.correct]
      ? `đáp án ${cur.correct} đang để trống`
      : null;
    if (problem) errors.push(`Câu ${n}: ${problem}.`);
    else
      items.push({
        question: cur.question,
        optionA: o.A!,
        optionB: o.B!,
        optionC: o.C ?? "",
        optionD: o.D ?? "",
        correctAnswer: cur.correct!,
        explanation: cur.explanation ?? "",
      });
    cur = null;
    inExplanation = false;
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const opt = line.match(OPTION);
    const ans = line.match(ANSWER);
    const exp = line.match(EXPLAIN);
    const hasOptions = cur !== null && Object.keys((cur as Draft).options).length > 0;

    if (ans && cur) {
      cur.correct = ans[1].toUpperCase() as Letter;
      inExplanation = false;
    } else if (exp && cur) {
      cur.explanation = exp[1];
      inExplanation = true;
    } else if (opt && cur && !inExplanation) {
      const letter = opt[2].toUpperCase() as Letter;
      cur.options[letter] = opt[3];
      if (opt[1] || opt[4]) cur.correct = letter;
    } else if (inExplanation && cur && !NUMBER.test(line)) {
      cur.explanation = `${cur.explanation ?? ""} ${line}`.trim();
    } else if (cur && !hasOptions && !inExplanation) {
      cur.question = `${cur.question} ${line.replace(NUMBER, "")}`.trim();
    } else {
      flush();
      cur = { question: line.replace(NUMBER, "").trim(), options: {} };
    }
  }
  flush();
  return { items, errors };
}
