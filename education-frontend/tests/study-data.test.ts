import assert from "node:assert/strict";
import {
  answerReview,
  emptyStudyData,
  parseStudyData,
  reconcile,
  recordQuiz,
  whyWrongPrompt,
  type ReviewItem,
  type StudyData,
} from "../src/lib/bookmarks/study-data.ts";

const DAY = 86_400_000;
const now = 1_000 * DAY;
const q = (id: string) => ({
  id,
  lessonId: "L1",
  lessonTitle: "Bài 1",
  question: `Câu ${id}?`,
  options: [
    { key: "A", text: "Một" },
    { key: "B", text: "Hai" },
  ],
  correctAnswer: "B",
  lastChosen: "A",
});
const bm = (id: string) => ({ id, title: id, grade: "", subject: "", savedAt: "" });
const data = (owner: string | null, updatedAt: number, ids: string[]): StudyData => ({
  ...emptyStudyData(owner),
  updatedAt,
  bookmarks: ids.map(bm),
});

// recordQuiz: câu sai vào danh sách ôn ngay, câu làm đúng thì bỏ ra
let reviews = recordQuiz([], [{ ...q("1"), correct: false }, { ...q("2"), correct: true }], now);
assert.deepEqual(reviews.map((r) => r.id), ["1"]);
assert.equal(reviews[0].dueAt, now);
reviews = recordQuiz(reviews, [{ ...q("1"), correct: true }], now + 1);
assert.equal(reviews.length, 0);

// answerReview: sai → ngày mai; đúng → 1, 3, 7 ngày rồi bỏ
let item: ReviewItem | null = { ...q("1"), streak: 0, dueAt: now, addedAt: now };
assert.equal(answerReview(item, "A", now)!.dueAt, now + DAY);
for (const days of [1, 3, 7]) {
  item = answerReview(item!, "B", now);
  assert.equal(item!.dueAt, now + days * DAY);
}
assert.equal(answerReview(item!, "B", now), null);

// reconcile
assert.deepEqual(reconcile(data(null, 5, ["a"]), data("u1", 3, ["b"]), "u1").data.bookmarks.map((b) => b.id), ["b", "a"]);
assert.equal(reconcile(data(null, 5, ["a"]), data("u1", 3, ["b"]), "u1").push, true);
assert.equal(reconcile(data(null, 0, []), data("u1", 3, ["b"]), "u1").push, false);
assert.deepEqual(reconcile(data("u1", 9, ["a"]), data("u1", 3, ["b"]), "u1").data.bookmarks.map((b) => b.id), ["a"]);
assert.deepEqual(reconcile(data("u1", 2, ["a"]), data("u1", 3, ["b"]), "u1").data.bookmarks.map((b) => b.id), ["b"]);
const other = reconcile(data("u2", 99, ["secret"]), data("u1", 3, ["b"]), "u1");
assert.deepEqual(other.data.bookmarks.map((b) => b.id), ["b"]);
assert.equal(other.data.owner, "u1");
assert.equal(other.push, false);

// parseStudyData không tin cấu trúc lạ
assert.deepEqual(parseStudyData("rác", null), emptyStudyData(null));
assert.deepEqual(parseStudyData({ bookmarks: "x", updatedAt: "y" }, "u").bookmarks, []);

assert.match(whyWrongPrompt(q("1")), /Em chọn A, đáp án đúng là B/);

console.log("✓ study-data: ôn câu sai, lịch ôn và gộp dữ liệu đúng");
