import assert from "node:assert/strict";
import { lessonIdFromUrl, lessonPath, slugify } from "../src/lib/lesson-path.ts";

const id = "c0000001-0000-0000-0000-000000000001";

assert.equal(slugify("Bài 1: Mệnh đề toán học & Mệnh đề chứa biến"), "bai-1-menh-de-toan-hoc-menh-de-chua-bien");
assert.equal(slugify("Đường tròn"), "duong-tron");
assert.equal(lessonPath(id, "Bài 1: Mệnh đề"), `/bai-hoc/bai-1-menh-de-${id}`);
assert.equal(lessonPath(id), `/bai-hoc/${id}`);
assert.equal(lessonPath(id, "!!!"), `/bai-hoc/${id}`);

assert.equal(lessonIdFromUrl(`/bai-hoc/bai-1-menh-de-${id}`), id);
assert.equal(lessonIdFromUrl(`/bai-hoc/${id}`), id);
assert.equal(lessonIdFromUrl(`/bai-hoc/${id}/`), id);
assert.equal(lessonIdFromUrl("/bai-hoc/khong-co-id"), null);
assert.equal(lessonIdFromUrl("/", `?lessonId=${id}`), id);
assert.equal(lessonIdFromUrl("/", "?view=books"), null);
assert.equal(lessonIdFromUrl("/books"), null);

console.log("✓ lesson-path: tạo và đọc đường dẫn bài học đúng");
