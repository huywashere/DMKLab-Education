"use client";

import React, { useState } from "react";

/**
 * Đăng nhập Microsoft 365 (Entra ID) bằng Authorization Code + PKCE trong cửa sổ bật lên.
 * Không cần client secret: app Entra phải đăng ký platform "Single-page application" với
 * redirect URI = <origin>/auth/microsoft/callback. Trình duyệt chỉ nhận ID token rồi gửi lên
 * backend; backend kiểm tra chữ ký (JWKS), audience và tenant trước khi đăng nhập.
 */
export const MICROSOFT_CLIENT_ID = process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID ?? "";
const MICROSOFT_TENANT = process.env.NEXT_PUBLIC_MICROSOFT_TENANT || "organizations";
const AUTHORITY = `https://login.microsoftonline.com/${encodeURIComponent(MICROSOFT_TENANT)}/oauth2/v2.0`;
export const MICROSOFT_CALLBACK_MESSAGE = "dmklab-microsoft-callback";

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const randomString = (size = 32) => base64Url(crypto.getRandomValues(new Uint8Array(size)));

async function pkceChallenge(verifier: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

/** Đọc claim "nonce" trong ID token (chỉ để so khớp phía trình duyệt; backend tự kiểm chữ ký). */
function readNonce(idToken: string): string | null {
  try {
    const payload = idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(decodeURIComponent(escape(atob(payload))));
    return typeof json.nonce === "string" ? json.nonce : null;
  } catch {
    return null;
  }
}

interface CallbackResult {
  code?: string;
  state?: string;
  error?: string;
  errorDescription?: string;
}

function waitForCallback(popup: Window, expectedState: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      clearInterval(closedTimer);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; result?: CallbackResult };
      if (data?.type !== MICROSOFT_CALLBACK_MESSAGE || !data.result) return;
      cleanup();
      const r = data.result;
      if (r.error) {
        reject(new Error(r.errorDescription || "Microsoft từ chối đăng nhập."));
      } else if (!r.code || r.state !== expectedState) {
        reject(new Error("Phản hồi đăng nhập Microsoft không hợp lệ. Vui lòng thử lại."));
      } else {
        resolve(r.code);
      }
    };
    const closedTimer = setInterval(() => {
      if (popup.closed) {
        cleanup();
        reject(new Error("Bạn đã đóng cửa sổ đăng nhập Microsoft."));
      }
    }, 500);
    window.addEventListener("message", onMessage);
  });
}

interface MicrosoftSignInButtonProps {
  /** Nhận ID token Microsoft vừa cấp. */
  onCredential: (idToken: string) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
}

export const MicrosoftSignInButton: React.FC<MicrosoftSignInButtonProps> = ({
  onCredential,
  onError,
  disabled = false,
}) => {
  const [busy, setBusy] = useState(false);

  if (!MICROSOFT_CLIENT_ID) {
    return (
      <p className="text-[11px] text-slate-500 text-center">
        Đăng nhập Microsoft 365 chưa được cấu hình. Quản trị viên cần đặt NEXT_PUBLIC_MICROSOFT_CLIENT_ID (frontend)
        và MICROSOFT_OAUTH_CLIENT_ID (backend) cùng một Application ID.
      </p>
    );
  }

  const handleClick = async () => {
    const redirectUri = `${window.location.origin}/auth/microsoft/callback`;
    const state = randomString();
    const nonce = randomString();
    const verifier = randomString(48);
    // Mở cửa sổ ngay trong sự kiện click để trình duyệt không chặn popup.
    const popup = window.open("about:blank", "dmklab-microsoft-login", "width=520,height=680");
    if (!popup) {
      onError?.("Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép popup cho trang này rồi thử lại.");
      return;
    }
    setBusy(true);
    try {
      const params = new URLSearchParams({
        client_id: MICROSOFT_CLIENT_ID,
        response_type: "code",
        redirect_uri: redirectUri,
        response_mode: "query",
        scope: "openid profile email",
        state,
        nonce,
        code_challenge: await pkceChallenge(verifier),
        code_challenge_method: "S256",
        prompt: "select_account",
      });
      popup.location.href = `${AUTHORITY}/authorize?${params.toString()}`;
      const code = await waitForCallback(popup, state);

      // Đổi mã lấy ID token (app SPA được Microsoft cho phép gọi /token từ trình duyệt kèm PKCE).
      const res = await fetch(`${AUTHORITY}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: MICROSOFT_CLIENT_ID,
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
          code_verifier: verifier,
          scope: "openid profile email",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || typeof json.id_token !== "string") {
        throw new Error(json.error_description?.split("\n")[0] || "Không lấy được token từ Microsoft.");
      }
      if (readNonce(json.id_token) !== nonce) {
        throw new Error("Token Microsoft không khớp phiên đăng nhập này. Vui lòng thử lại.");
      }
      onCredential(json.id_token);
    } catch (err) {
      if (!popup.closed) popup.close();
      onError?.(err instanceof Error ? err.message : "Đăng nhập Microsoft thất bại.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || busy}
      className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-sm font-semibold text-slate-800 transition cursor-pointer"
    >
      <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true">
        <rect x="1" y="1" width="9" height="9" fill="#f25022" />
        <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
        <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
        <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
      </svg>
      <span>{busy ? "Đang chờ Microsoft..." : "Tiếp tục với Microsoft 365"}</span>
    </button>
  );
};
