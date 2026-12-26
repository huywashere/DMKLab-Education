"use client";

import { useEffect, useState } from "react";
import { MICROSOFT_CALLBACK_MESSAGE } from "@/components/MicrosoftSignInButton";

/**
 * Trang Microsoft chuyển về sau khi đăng nhập (trong cửa sổ bật lên). Chỉ chuyển mã và state về
 * cửa sổ gốc cùng origin rồi tự đóng; việc đổi mã lấy token do cửa sổ gốc làm.
 */
export default function MicrosoftCallbackPage() {
  const [message] = useState(() =>
    typeof window !== "undefined" && window.opener ? "Đang hoàn tất đăng nhập..." : "Bạn có thể đóng cửa sổ này."
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = {
      code: params.get("code") ?? undefined,
      state: params.get("state") ?? undefined,
      error: params.get("error") ?? undefined,
      errorDescription: params.get("error_description") ?? undefined,
    };
    if (window.opener) {
      window.opener.postMessage({ type: MICROSOFT_CALLBACK_MESSAGE, result }, window.location.origin);
      window.close();
    }
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center text-sm text-slate-600">
      <p>{message}</p>
    </main>
  );
}
