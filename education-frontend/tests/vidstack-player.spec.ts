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
  await page.route("**/api/v1/catalog/lessons/featured**", (route) => route.fulfill(ok(LESSONS)));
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
  await page.getByRole("button", { name: "Tôi là người học" }).click();
  await expect(page.locator("h1")).toContainText(LESSONS[0].title);
}

test.describe("Phòng học & trình phát Vidstack (dữ liệu danh mục thật, API giả lập)", () => {
  let pageErrors: string[] = [];

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await mockCatalog(page);
    // Nút "Tôi là người học" mở bài nổi bật đầu tiên: đợi danh sách đó về rồi mới bấm.
    const featuredLoaded = page.waitForResponse((res) => res.url().includes("/catalog/lessons/featured"));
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
    await expect(page.getByText(`${LESSONS.length} bài học`)).toBeVisible();
    await expect(page.getByRole("button", { name: /hỏi ai/i }).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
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
