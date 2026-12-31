import { test, expect, Page } from "@playwright/test";

/**
 * Phòng học + trình phát Vidstack với dữ liệu bài học thật lấy từ /catalog.
 * Backend không chạy trong CI nên API danh mục được giả lập bằng page.route; tệp video cũng được
 * chặn lại (trả rỗng) để test không phụ thuộc mạng ngoài.
 */

const SUBJECT = { subjectId: "s-math-5", subjectName: "Toán 5", subjectColor: "#1865F2", gradeName: "Lớp 5", gradeCode: "GRADE_5" };
const LESSONS = [
  {
    id: "11111111-aaaa-4bbb-8ccc-000000000001",
    title: "Khái niệm phân số",
    description: "Tử số, mẫu số và ý nghĩa của phân số.",
    videoUrl: "https://media.test/lessons/phan-so-720p.mp4",
    durationSeconds: 600,
    thumbnailUrl: null,
    displayOrder: 1,
    ...SUBJECT,
  },
  {
    id: "11111111-aaaa-4bbb-8ccc-000000000002",
    title: "Quy đồng mẫu số",
    description: "Đưa hai phân số về cùng mẫu số.",
    videoUrl: "https://media.test/lessons/quy-dong/stream.m3u8",
    durationSeconds: 540,
    thumbnailUrl: null,
    displayOrder: 2,
    ...SUBJECT,
  },
  {
    id: "11111111-aaaa-4bbb-8ccc-000000000003",
    title: "Bài ôn tập chưa quay video",
    description: "Bài chỉ có trắc nghiệm.",
    videoUrl: null,
    durationSeconds: 0,
    thumbnailUrl: null,
    displayOrder: 3,
    ...SUBJECT,
  },
];

const ok = (data: unknown) => ({
  status: 200,
  contentType: "application/json",
  body: JSON.stringify({ success: true, data }),
});

async function mockCatalog(page: Page) {
  await page.route("**/api/public/featured", (route) => route.fulfill(ok(LESSONS)));
  await page.route("**/api/v1/catalog/lessons/search**", (route) => route.fulfill(ok(LESSONS.slice(0, 1))));
  await page.route(/\/api\/v1\/catalog\/lessons\/[0-9a-f-]{36}$/, (route) => {
    const id = route.request().url().split("/").pop();
    const lesson = LESSONS.find((l) => l.id === id);
    return lesson
      ? route.fulfill(ok({ lesson, playlist: LESSONS }))
      : route.fulfill({ status: 404, contentType: "application/json", body: '{"success":false}' });
  });
  await page.route("**/api/v1/lessons/*/quiz", (route) => route.fulfill(ok([])));
  await page.route("https://media.test/**", (route) => route.fulfill({ status: 200, body: "" }));
}

async function openFirstLesson(page: Page) {
  await page.getByRole("button", { name: "Em là học sinh" }).click();
  await expect(page.locator("h1")).toContainText(LESSONS[0].title);
}

test.describe("Phòng học & trình phát Vidstack (dữ liệu danh mục thật, API giả lập)", () => {
  let pageErrors: string[] = [];

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await mockCatalog(page);
    // Nút "Em là học sinh" mở bài nổi bật đầu tiên: đợi danh sách đó về rồi mới bấm.
    const featuredLoaded = page.waitForResponse((res) => res.url().includes("/api/public/featured"));
    await page.goto("/");
    await featuredLoaded;
  });

  test("1. Mở bài từ trang chủ: trình phát, danh sách bài cùng môn và nút Hỏi AI", async ({ page }) => {
    await openFirstLesson(page);

    const container = page.locator(".dmklab-vidstack-container");
    await expect(container).toBeVisible({ timeout: 10000 });
    await expect(container.locator("[data-media-player]")).toBeVisible();
    await expect(container.locator("video")).toBeAttached();

    await expect(page.getByText("Bài học môn Toán 5")).toBeVisible();
    await expect(page.getByText(`${LESSONS.length} bài`, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /hỏi ai/i }).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test("1b. Trắc nghiệm: câu hỏi tải về không có đáp án, kết quả và lời giải lấy từ server khi nộp", async ({ page }) => {
    const Q1 = "22222222-aaaa-4bbb-8ccc-000000000001";
    const Q2 = "22222222-aaaa-4bbb-8ccc-000000000002";
    await page.route("**/api/v1/lessons/*/quiz", (route) =>
      route.fulfill(ok([
        { id: Q1, question: "1/2 bằng phân số nào?", optionA: "2/4", optionB: "1/3", optionC: "2/3", optionD: "3/4", displayOrder: 1 },
        { id: Q2, question: "Tử số của 3/5 là?", optionA: "5", optionB: "3", displayOrder: 2 },
      ]))
    );
    let sent: unknown = null;
    await page.route("**/api/v1/lessons/*/quiz/submit", (route) => {
      sent = route.request().postDataJSON();
      return route.fulfill(ok({
        totalQuestions: 2, correctAnswersCount: 1, scorePercentage: 50, passed: false, energyPointsAwarded: 0,
        feedbackMessage: "Bạn đạt 50%.",
        details: [
          { questionId: Q1, selectedOption: "A", correctAnswer: "A", correct: true, explanation: "Nhân cả tử và mẫu với 2." },
          { questionId: Q2, selectedOption: "A", correctAnswer: "B", correct: false, explanation: "Tử số nằm trên gạch ngang." },
        ],
      }));
    });

    await openFirstLesson(page);
    await page.getByRole("tab", { name: /Trắc nghiệm\s*2/ }).click();
    // Mỗi đáp án là một nút "chữ cái + nội dung", ví dụ "A 2/4".
    const option = (letter: string, text: string) =>
      page.getByRole("button", { name: new RegExp(`^${letter}\\s*${text.replace("/", "\\/")}`) });
    await option("A", "2/4").click();
    await option("A", "5").click();
    await page.getByRole("button", { name: "Nộp bài", exact: true }).click();

    await expect(page.getByText("Chưa đạt, xem lời giải rồi làm lại nhé.")).toBeVisible();
    await expect(page.getByText("Tử số nằm trên gạch ngang.")).toBeVisible();
    // Đáp án đúng do server báo được tô xanh, đáp án chọn sai tô cam.
    await expect(option("B", "3")).toHaveClass(/ring-\[#2F8F6F\]/);
    await expect(option("A", "5")).toHaveClass(/ring-\[#CC4A25\]/);
    // Câu sai có nút hỏi gia sư vì sao sai.
    await expect(page.getByRole("button", { name: /Hỏi gia sư vì sao sai/ })).toHaveCount(1);
    expect(sent).toEqual({ answers: [{ questionId: Q1, selectedOption: "A" }, { questionId: Q2, selectedOption: "A" }] });
  });

  test("2. Đổi bài trong danh sách: tiêu đề và nguồn video (MP4 → HLS) cập nhật", async ({ page }) => {
    await openFirstLesson(page);
    const video = page.locator(".dmklab-vidstack-container video");
    await expect(video).toBeAttached();

    const srcOf = () =>
      video.evaluate((v: HTMLVideoElement) => {
        const s = v.querySelector("source");
        return v.currentSrc || v.src || s?.getAttribute("src") || "";
      });
    await expect.poll(srcOf).toMatch(/phan-so-720p\.mp4/);

    await page.getByText(LESSONS[1].title, { exact: true }).last().click();
    await expect(page.locator("h1")).toContainText(LESSONS[1].title);
    await expect(page.locator(".dmklab-vidstack-container [data-media-player]")).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test("3. Bài chưa có video hiện thông báo thay vì trình phát hỏng", async ({ page }) => {
    await openFirstLesson(page);
    await page.getByText(LESSONS[2].title, { exact: true }).last().click();
    await expect(page.locator("h1")).toContainText(LESSONS[2].title);
    await expect(page.getByText("Bài này chưa có video")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("4. Chế độ rạp chiếu bật/tắt được", async ({ page }) => {
    await openFirstLesson(page);
    await page.getByRole("button", { name: "Rạp chiếu" }).first().click();
    await expect(page.getByRole("button", { name: "Bố cục chuẩn" }).first()).toBeVisible();
    await expect(page.locator(".lg\\:col-span-12").first()).toBeVisible();
    await page.getByRole("button", { name: "Bố cục chuẩn" }).first().click();
    await expect(page.getByRole("button", { name: "Rạp chiếu" }).first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("5. Nhấp đúp hai bên trình phát hiện nhãn tua lùi / tua nhanh", async ({ page }) => {
    await openFirstLesson(page);
    const container = page.locator(".dmklab-vidstack-container");
    await expect(container).toBeVisible({ timeout: 10000 });
    const box = await container.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.dblclick(box.x + box.width * 0.15, box.y + box.height * 0.5);
      await expect(container.getByText("Lùi lại")).toBeVisible({ timeout: 2000 });
      await page.mouse.dblclick(box.x + box.width * 0.85, box.y + box.height * 0.5);
      await expect(container.getByText("Tua nhanh")).toBeVisible({ timeout: 2000 });
    }
    expect(pageErrors).toEqual([]);
  });
});

test.describe("Trang chủ: học theo lớp (danh mục giả lập)", () => {
  const GRADES = [
    { id: "g-5", name: "Lớp 5", code: "GRADE_5", level: "PRIMARY", displayOrder: 5 },
    { id: "g-6", name: "Lớp 6", code: "GRADE_6", level: "SECONDARY", displayOrder: 6 },
  ];

  const SUBJECTS = [
    { id: "s-math-5", gradeId: "g-5", name: "Toán 5", code: "MATH_5", color: "#1865F2" },
    { id: "s-empty-5", gradeId: "g-5", name: "Âm nhạc 5", code: "MUSIC_5", color: "#7C3AED" },
  ];
  // Mọi request hỏi môn theo từng lớp: trang chủ phải lấy môn của mọi lớp trong 1 lần gọi /subjects.
  let perGradeCalls = 0;

  test.beforeEach(async ({ page }) => {
    perGradeCalls = 0;
    await mockCatalog(page);
    await page.route(/\/api\/public\/grades$/, (route) => route.fulfill(ok(GRADES)));
    await page.route(/\/api\/public\/subjects$/, (route) => route.fulfill(ok(SUBJECTS)));
    await page.route(/\/api\/v1\/grades\/[^/]+\/subjects$/, (route) => {
      perGradeCalls++;
      return route.abort();
    });
    await page.route("**/api/v1/subjects/s-math-5/lessons", (route) => route.fulfill(ok(LESSONS)));
    await page.route("**/api/v1/subjects/s-empty-5/lessons", (route) => route.fulfill(ok([])));
  });

  test("1. Bấm môn mở bài đầu tiên; môn chưa có bài thì báo rõ; lớp chưa có môn thì báo rõ", async ({ page }) => {
    await page.goto("/");
    const explorer = page.locator("#chon-lop");
    await explorer.scrollIntoViewIfNeeded();

    await explorer.getByRole("button", { name: /Âm nhạc 5/ }).click();
    await expect(explorer.getByText("Môn Âm nhạc 5 chưa có bài học nào.")).toBeVisible();

    await explorer.getByRole("tab", { name: /THCS/ }).click();
    await expect(explorer.getByText(/Lớp 6 chưa có môn học nào/)).toBeVisible();

    await explorer.getByRole("tab", { name: /Tiểu học/ }).click();
    expect(perGradeCalls).toBe(0);
    await explorer.getByRole("button", { name: /Toán 5/ }).click();
    await expect(page.locator("h1")).toContainText(LESSONS[0].title);
  });

  test("2. Mất kết nối thì báo rõ (không nói lớp chưa có môn) và Thử lại tải được", async ({ page }) => {
    await page.route(/\/api\/public\/subjects$/, (route) => route.abort());
    await page.goto("/");
    const explorer = page.locator("#chon-lop");
    await explorer.scrollIntoViewIfNeeded();
    await expect(explorer.getByRole("alert")).toContainText("Không kết nối được máy chủ");
    await expect(explorer.getByText(/chưa có môn học nào/)).toHaveCount(0);

    await page.unroute(/\/api\/public\/subjects$/);
    await page.unroute(/\/api\/v1\/grades\/[^/]+\/subjects$/);
    await page.route(/\/api\/public\/subjects$/, (route) => route.fulfill(ok(SUBJECTS)));
    await page.route("**/api/v1/grades/g-5/subjects", (route) => route.fulfill(ok(SUBJECTS)));
    await explorer.getByRole("button", { name: "Thử lại" }).click();
    await expect(explorer.getByRole("button", { name: /Toán 5/ })).toBeVisible();
  });
});
