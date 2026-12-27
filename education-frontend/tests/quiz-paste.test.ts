import assert from "node:assert";
import { parseQuizPaste } from "../src/features/admin/quizPaste.ts";

// Hai câu liền nhau không cần dòng trống; đáp án đánh dấu bằng * hoặc dòng "Đáp án".
const { items, errors } = parseQuizPaste(`Câu 1: Câu nào là mệnh đề?
A. Hôm nay trời đẹp quá!
*B. Số 17 là số nguyên tố.
C. Bạn đang làm gì đấy?
Giải thích: Mệnh đề là câu khẳng định
có tính đúng sai.
Câu 2: 2 + 2 = ?
A) 3
B) 4
Đáp án: B

3. Câu thiếu đáp án
A. x
B. y`);

assert.strictEqual(items.length, 2, "đọc được 2 câu hợp lệ");
assert.deepStrictEqual(items[0], {
  question: "Câu nào là mệnh đề?",
  optionA: "Hôm nay trời đẹp quá!",
  optionB: "Số 17 là số nguyên tố.",
  optionC: "Bạn đang làm gì đấy?",
  optionD: "",
  correctAnswer: "B",
  explanation: "Mệnh đề là câu khẳng định có tính đúng sai.",
});
assert.strictEqual(items[1].question, "2 + 2 = ?");
assert.strictEqual(items[1].correctAnswer, "B");
assert.strictEqual(items[1].optionC, "");
assert.deepStrictEqual(errors, [
  'Câu 3: chưa đánh dấu đáp án đúng (thêm * trước lựa chọn đúng hoặc dòng "Đáp án: B").',
]);

// Dấu * ở cuối lựa chọn; D mà thiếu C thì báo lỗi.
assert.strictEqual(parseQuizPaste("Hỏi?\nA. a\nB. b *").items[0].correctAnswer, "B");
assert.deepStrictEqual(parseQuizPaste("Hỏi?\nA. a\n*B. b\nD. d").errors, ["Câu 1: có D nhưng thiếu C."]);
assert.deepStrictEqual(parseQuizPaste("   \n").items, []);

console.log("✓ quiz-paste: đọc câu hỏi dán vào đúng");
