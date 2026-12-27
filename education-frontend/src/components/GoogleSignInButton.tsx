"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * Nút "Đăng nhập bằng Google" chính chủ (Google Identity Services).
 * Google trả về một ID token đã ký; frontend chỉ chuyển token đó cho backend,
 * backend tự kiểm tra với Google (aud / iss / email_verified / exp) rồi mới cấp phiên.
 */

const GIS_SRC = "https://accounts.google.com/gsi/client";

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

type GoogleCredentialResponse = { credential?: string };

type GoogleIdApi = {
  initialize: (config: {
    client_id: string;
    callback: (res: GoogleCredentialResponse) => void;
    ux_mode?: "popup" | "redirect";
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_button?: boolean;
  }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
  disableAutoSelect: () => void;
};

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdApi } };
  }
}

let gisPromise: Promise<GoogleIdApi> | null = null;

function loadGis(): Promise<GoogleIdApi> {
  if (typeof window === "undefined") return Promise.reject(new Error("Không chạy trên máy chủ"));
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (gisPromise) return gisPromise;

  gisPromise = new Promise<GoogleIdApi>((resolve, reject) => {
    const done = () => {
      const api = window.google?.accounts?.id;
      if (api) resolve(api);
      else reject(new Error("Không tải được Google Sign-In"));
    };
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", done, { once: true });
      existing.addEventListener("error", () => reject(new Error("Không tải được Google Sign-In")), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = GIS_SRC;
    s.async = true;
    s.defer = true;
    s.onload = done;
    s.onerror = () => reject(new Error("Không tải được Google Sign-In"));
    document.head.appendChild(s);
  }).catch((err) => {
    gisPromise = null; // cho phép thử lại lần sau (ví dụ mạng chập chờn)
    throw err;
  });
  return gisPromise;
}

interface GoogleSignInButtonProps {
  /** Nhận ID token (JWT) Google vừa cấp. */
  onCredential: (idToken: string) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
  text?: "signin_with" | "continue_with" | "signup_with";
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  onCredential,
  onError,
  disabled = false,
  text = "continue_with",
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  // Giữ callback mới nhất mà không phải khởi tạo lại Google mỗi lần render.
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
  });
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;

    loadGis()
      .then((gis) => {
        if (cancelled || !containerRef.current) return;
        gis.initialize({
          client_id: GOOGLE_CLIENT_ID,
          ux_mode: "popup",
          auto_select: false,
          cancel_on_tap_outside: true,
          use_fedcm_for_button: true,
          callback: (res) => {
            if (res.credential) onCredentialRef.current(res.credential);
            else onErrorRef.current?.("Google không trả về thông tin đăng nhập. Vui lòng thử lại.");
          },
        });
        containerRef.current.innerHTML = "";
        const width = Math.min(Math.max(containerRef.current.offsetWidth || 320, 200), 400);
        gis.renderButton(containerRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          logo_alignment: "left",
          locale: "vi",
          width,
        });
        setStatus("ready");
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setStatus("failed");
        onErrorRef.current?.(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [text]);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5 leading-relaxed">
        Đăng nhập Google chưa được cấu hình. Quản trị viên cần đặt NEXT_PUBLIC_GOOGLE_CLIENT_ID (frontend) và
        GOOGLE_OAUTH_CLIENT_ID (backend) cùng một Client ID.
      </p>
    );
  }

  return (
    <div className={disabled ? "pointer-events-none opacity-50" : undefined} aria-busy={status === "loading"}>
      <div ref={containerRef} className="flex justify-center min-h-[44px] w-full" />
      {status === "loading" && (
        <p className="text-center text-[11px] text-slate-400 mt-1">Đang tải nút Google…</p>
      )}
      {status === "failed" && (
        <p className="text-center text-[11px] text-rose-600 mt-1">
          Không tải được Google Sign-In. Kiểm tra mạng hoặc trình chặn quảng cáo rồi tải lại trang.
        </p>
      )}
    </div>
  );
};
