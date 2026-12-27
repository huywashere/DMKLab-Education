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
    await expect(page.getByLabel("Email hoặc tên đăng nhập")).toBeVisible();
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

  test("8. Tài khoản bật 2FA: nhập mật khẩu xong phải nhập mã, mã gửi kèm mfaToken", async ({ page }) => {
    await page.route("**/api/v1/auth/login", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { mfaRequired: true, mfaToken: "mfa-token-123" } }),
      })
    );
    let secondStep: { mfaToken?: string; code?: string } = {};
    await page.route("**/api/v1/auth/2fa/login", (route) => {
      secondStep = route.request().postDataJSON();
      return route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Mã xác thực không đúng." }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /^đăng nhập$/i }).first().click();
    await page.getByLabel("Email hoặc tên đăng nhập").fill("co_lan");
    await page.getByPlaceholder(/mật khẩu/i).fill("Mat-khau-cua-co");
    await page.getByRole("button", { name: /^đăng nhập$/i }).last().click();

    const codeInput = page.getByLabel("Mã xác thực");
    await expect(codeInput).toBeVisible();
    await codeInput.fill("12a34");
    await expect(codeInput).toHaveValue("1234"); // chỉ giữ chữ số
    await codeInput.fill("123456");
    await page.getByRole("button", { name: "Xác nhận" }).click();
    await expect(page.getByText("Mã xác thực không đúng.")).toBeVisible();
    expect(secondStep).toEqual({ mfaToken: "mfa-token-123", code: "123456" });
    // Sai mã không bị tính là sai mật khẩu.
    await expect(page.getByText(/nhập sai \d\/5 lần/i)).toHaveCount(0);
  });

  test("9. Phụ huynh mở link đồng ý từ email", async ({ page }) => {
    await page.route("**/api/v1/auth/consent/tok-abc", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { fullName: "Bé Na", username: "be_na", status: "PENDING" } }),
      })
    );
    let decision: { token?: string; approve?: boolean } = {};
    await page.route("**/api/v1/auth/consent", (route) => {
      decision = route.request().postDataJSON();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: "Cảm ơn Quý phụ huynh đã xác nhận." }),
      });
    });

    await page.goto("/parent-consent?token=tok-abc");
    await expect(page.getByText("Bé Na")).toBeVisible();
    await page.getByRole("button", { name: "Đồng ý cho con học" }).click();
    await expect(page.getByText("Cảm ơn Quý phụ huynh đã xác nhận.")).toBeVisible();
    expect(decision).toEqual({ token: "tok-abc", approve: true });
  });

  test("10. Link đồng ý thiếu token báo lỗi rõ ràng", async ({ page }) => {
    await page.goto("/parent-consent");
    await expect(page.getByText(/link xác nhận không đầy đủ/i)).toBeVisible();
  });

  test("7. Navbar có tab Video và Tài liệu, mở đúng trang", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });

    await nav.getByRole("button", { name: "Video", exact: true }).click();
    await expect(page).toHaveURL(/\/video$/);
    await expect(page.getByRole("heading", { level: 1, name: "Học qua video" })).toBeVisible();
    await expect(nav.getByRole("button", { name: "Video", exact: true })).toHaveAttribute("aria-current", "page");

    await nav.getByRole("button", { name: "Tài liệu", exact: true }).click();
    await expect(page).toHaveURL(/\/books$/);
    await expect(page.getByRole("heading", { name: "Thư viện tài liệu" })).toBeVisible();
  });
});
