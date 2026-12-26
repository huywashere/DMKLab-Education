import { test, expect } from "@playwright/test";

/**
 * Hành trình của khách (chưa đăng nhập) — chạy được trong CI mà không cần backend.
 * Kiểm tra những bảo đảm bảo mật phía giao diện: không có tài khoản demo, không lưu token trong
 * localStorage, /dashboard đòi đăng nhập, SSO chỉ hiện khi đã cấu hình.
 */
test.describe("Hành trình khách & đăng nhập", () => {
  test.beforeEach(async ({ page }) => {
    // Không có backend trong CI: danh mục trả rỗng thay vì lỗi kết nối.
    await page.route("**/api/v1/catalog/**", (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: '{"success":true,"data":[]}' })
    );
    await page.route("**/api/v1/auth/refresh", (route) =>
      route.fulfill({ status: 401, contentType: "application/json", body: '{"success":false}' })
    );
  });

  test("1. Trang chủ tải được, mặc định là khách", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/DMKLab/i);
    await expect(page.locator("header")).toBeVisible();
    await expect(page.getByRole("button", { name: /^đăng nhập$/i }).first()).toBeVisible();
  });

  test("2. Trang đăng nhập không còn tài khoản demo, đổi vai trò hay 2FA giả", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^đăng nhập$/i }).first().click();
    await expect(page.getByPlaceholder(/username hoặc email/i)).toBeVisible();
    await expect(page.getByPlaceholder(/mật khẩu/i)).toBeVisible();

    const body = page.locator("body");
    await expect(body).not.toContainText(/password123/i);
    await expect(body).not.toContainText(/Chuyển vai trò test/i);
    await expect(body).not.toContainText(/Clever|Facebook|Apple/);
  });

  test("3. /dashboard yêu cầu đăng nhập khi là khách", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByText(/đăng nhập/i).first()).toBeVisible();
    await expect(page.getByText(/Chào mừng trở lại/i)).toHaveCount(0);
  });

  test("4. Quên mật khẩu mở hộp thoại nhập email (mã OTP chỉ gửi qua email)", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^đăng nhập$/i }).first().click();
    await page.getByText(/quên mật khẩu/i).first().click();
    await expect(page.getByPlaceholder(/email/i).last()).toBeVisible();
  });

  test("5. Token không bao giờ nằm trong localStorage", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("khan_k12_jwt_token", "stale-token-from-old-version"));
    await page.reload();
    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => /token|jwt|refresh/i.test(k)));
    expect(keys).toEqual([]);
  });

  test("6. Trang callback Microsoft tải được khi mở trực tiếp", async ({ page }) => {
    await page.goto("/auth/microsoft/callback");
    await expect(page.getByText(/đóng cửa sổ này|hoàn tất đăng nhập/i)).toBeVisible();
  });

  test("7. Tủ sách K-12 vẫn mở được", async ({ page }) => {
    await page.goto("/books");
    await expect(page).toHaveURL(/books/);
    await expect(page.getByText(/Tủ Sách|Sách Giáo Khoa/i).first()).toBeVisible();
  });
});
