"use client";

import React, { useState } from "react";
import { User } from "@/types";
import { api, MfaRequiredError } from "@/lib/api";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { MicrosoftSignInButton } from "@/components/MicrosoftSignInButton";
import { AuthArt } from "./AuthArt";
import { Loader } from "@/components/ui/Loader";
import {
  Eye,
  EyeOff,
  Lock,
  User as UserIcon,
  ShieldCheck,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
} from "@/components/icons";

interface LoginPageProps {
  onSuccess: (user: User) => void;
  onGoToRegister: () => void;
  onBackToHome: () => void;
  onOpenAiChat?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onSuccess,
  onGoToRegister,
  onBackToHome,
}) => {
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Bước 2 khi tài khoản bật xác thực 2 lớp: máy chủ trả mfaToken (5 phút) thay vì phiên đăng nhập.
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken || !mfaCode.trim()) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const { user } = await api.loginTwoFactor(mfaToken, mfaCode.trim());
      onSuccess(user);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Mã xác thực không đúng.";
      setErrorMessage(message);
      // Token 2FA hết hạn: quay lại bước mật khẩu.
      if (message.includes("hết hạn")) {
        setMfaToken(null);
        setMfaCode("");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // 1. Bảo vệ tài khoản: Brute-force lockout states
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [lockoutRemainingSec, setLockoutRemainingSec] = useState(0);

  // 4. Đăng nhập SSO 1-Click (Google Workspace for Education & Microsoft 365)
  const [isSsoModalOpen, setIsSsoModalOpen] = useState(false);
  const [ssoLoading, setSsoLoading] = useState(false);
  const [ssoError, setSsoError] = useState<string | null>(null);
  // Vai trò chỉ dùng khi tạo tài khoản mới lần đầu; backend không bao giờ cấp quyền quản trị qua SSO.
  const [customSsoRole, setCustomSsoRole] = useState<"STUDENT" | "TEACHER" | "PARENT">("STUDENT");

  // Google / Microsoft trả về ID token đã ký; email, họ tên do backend đọc từ token đã xác minh.
  const [ssoProvider, setSsoProvider] = useState<"GOOGLE" | "MICROSOFT">("GOOGLE");
  const handleSsoCredential = async (provider: "GOOGLE" | "MICROSOFT", idToken: string) => {
    setSsoProvider(provider);
    setSsoLoading(true);
    setSsoError(null);
    try {
      const { user } = await api.loginWithOAuth({
        provider,
        token: idToken,
        role: customSsoRole,
      });

      setFailedAttempts(0);
      setIsSsoModalOpen(false);
      onSuccess(user);
    } catch (err: unknown) {
      if (err instanceof MfaRequiredError) {
        setIsSsoModalOpen(false);
        setMfaToken(err.mfaToken);
        return;
      }
      setSsoError((err instanceof Error && err.message) || "Đăng nhập SSO thất bại. Vui lòng kiểm tra lại kết nối.");
    } finally {
      setSsoLoading(false);
    }
  };

  // 3. Quên mật khẩu & Đặt lại mật khẩu với OTP
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotOtp, setForgotOtp] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    setForgotLoading(true);
    setForgotError(null);
    try {
      const res = await api.forgotPassword(forgotEmail.trim());
      setForgotSuccess(res);
      // Mã OTP chỉ được gửi tới email, không bao giờ nằm trong phản hồi của máy chủ.
      setForgotStep(2);
    } catch (err: unknown) {
      setForgotError((err instanceof Error && err.message) || "Không thể gửi mã OTP.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotOtp.trim() || !newPasswordInput) return;
    setForgotLoading(true);
    setForgotError(null);
    try {
      const res = await api.resetPassword(forgotEmail.trim(), forgotOtp.trim(), newPasswordInput);
      setForgotSuccess(res);
      setPassword(newPasswordInput);
      setUsernameOrEmail(forgotEmail.trim());
      setTimeout(() => {
        setIsForgotPasswordOpen(false);
        setForgotStep(1);
        setForgotSuccess(null);
      }, 2000);
    } catch (err: unknown) {
      setForgotError((err instanceof Error && err.message) || "Đặt lại mật khẩu thất bại.");
    } finally {
      setForgotLoading(false);
    }
  };
  // Countdown timer cho Lockout
  React.useEffect(() => {
    if (!lockedUntil) return; // mọi chỗ hiện số giây còn lại đều chỉ hiện khi đang khoá

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setLockoutRemainingSec(remaining);
      if (remaining <= 0) {
        setLockedUntil(null);
        setFailedAttempts(0);
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [lockedUntil]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (lockedUntil && Date.now() < lockedUntil) {
      setErrorMessage(
        `Tài khoản tạm thời bị khóa. Vui lòng thử lại sau ${Math.ceil(lockoutRemainingSec / 60)} phút!`
      );
      return;
    }

    if (!usernameOrEmail.trim() || !password) {
      setErrorMessage("Vui lòng điền đầy đủ tên đăng nhập và mật khẩu.");
      return;
    }

    setIsLoading(true);
    try {
      const { user } = await api.login(usernameOrEmail.trim(), password);

      setFailedAttempts(0);
      onSuccess(user);
    } catch (err: unknown) {
      if (err instanceof MfaRequiredError) {
        // Mật khẩu đúng: không tính là lần sai, chuyển sang bước nhập mã.
        setFailedAttempts(0);
        setMfaToken(err.mfaToken);
        setMfaCode("");
        return;
      }
      const nextFail = failedAttempts + 1;
      setFailedAttempts(nextFail);

      if (nextFail >= 5) {
        const lockoutTime = Date.now() + 15 * 60 * 1000; // Khóa 15 phút
        setLockedUntil(lockoutTime);
        setLockoutRemainingSec(15 * 60);
        setErrorMessage(
          "🔒 Bạn đã đăng nhập sai 5 lần liên tiếp. Vui lòng thử lại sau 15 phút."
        );
      } else {
        const remain = 5 - nextFail;
        setErrorMessage(
          `${(err instanceof Error && err.message) || "Tài khoản hoặc mật khẩu không chính xác."} (Còn ${remain} lần thử trước khi phải chờ 15 phút)`
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-120px)] bg-[#FBFAF3] flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-5xl grid lg:grid-cols-[minmax(0,1fr)_28rem] gap-6 lg:gap-10 items-center">
        <AuthArt
          src="/img-web/illustrations/login-education.svg"
          width={744}
          height={539}
          tone="bg-[#FCE4DB]"
          title="Mỗi ngày một bài nhỏ, cuối kỳ thấy khác."
          note="Video ngắn, trắc nghiệm có giải thích và gia sư AI luôn chờ em ở đây."
        />
        <div className="w-full max-w-md mx-auto">
      {/* Back button */}
      <div className="w-full max-w-md mb-4 flex items-center justify-between">
        <button
          onClick={onBackToHome}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#525569] hover:text-[#1D2540] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Về trang chủ</span>
        </button>

      </div>

      <div className="w-full max-w-md bg-white rounded-[28px] ring-1 ring-[#E8E5DA] p-7 sm:p-10">

        {/* Brand Logo & Title */}
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#5146C9] dark:text-[#B4ACF7]">Đăng nhập</p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-[-0.015em] text-[#1D2540]">
            Chào em, học tiếp nhé!
          </h1>
          <p className="mt-2 text-[15px] text-[#525569]">Bài học dở dang vẫn đang chờ em.</p>
        </div>

        {/* Nút đăng nhập bằng mạng xã hội */}
        <div className="space-y-2.5 mb-6">
          <button
            type="button"
            onClick={() => {
              setSsoError(null);
              setIsSsoModalOpen(true);
            }}
            className="w-full h-12 flex items-center justify-center gap-3 px-4 bg-white hover:bg-[#FBFAF3] ring-1 ring-[#E8E5DA] rounded-full font-bold text-sm text-[#1D2540] transition cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span className="truncate">Tiếp tục với Google</span>
          </button>

        </div>

        {/* Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#E8E5DA]" />
          </div>
          <div className="relative flex justify-center text-xs font-semibold">
            <span className="bg-white px-3 text-[#9A99A6]">hoặc dùng tài khoản</span>
          </div>
        </div>

        {/* Lockout Banner */}
        {lockedUntil && (
          <div className="mb-6 p-4 rounded-2xl bg-[#FCE4DB] text-[#8A3A22]">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-rose-200 text-rose-700 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <h4 className="font-extrabold text-xs text-rose-800">
                  Tài khoản đang tạm khoá
                </h4>
                <p className="text-[11px] text-rose-700 mt-1">
                  Mật khẩu bị nhập sai 5 lần liên tiếp, nên tài khoản tạm khoá để giữ an toàn.
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-mono font-bold text-xs bg-rose-100 px-2.5 py-1 rounded-lg text-rose-800 border border-rose-200">
                    Thời gian mở lại: {Math.floor(lockoutRemainingSec / 60)}:
                    {(lockoutRemainingSec % 60).toString().padStart(2, "0")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Failed attempts warning (3 or 4 failures) */}
        {!lockedUntil && failedAttempts >= 3 && (
          <div className="mb-4 p-3 rounded-2xl bg-[#EEF7B8] text-[#3D4A0B] text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Em đã nhập sai {failedAttempts}/5 lần. Sai thêm thì tài khoản
              sẽ tạm khoá 15 phút.
            </span>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && !lockedUntil && (
          <div className="mb-5 p-3 rounded-2xl bg-[#FCE4DB] text-[#8A3A22] text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        {mfaToken ? (
          <form onSubmit={handleMfaSubmit} className="space-y-4" aria-labelledby="mfa_title">
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#E8E4FC]">
              <ShieldCheck className="w-5 h-5 text-[#5146C9] shrink-0 mt-0.5" />
              <div>
                <h2 id="mfa_title" className="text-base font-extrabold text-[#1D2540]">Xác thực 2 lớp</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {useRecoveryCode
                    ? "Nhập một mã dự phòng bạn đã lưu khi bật xác thực 2 lớp. Mỗi mã chỉ dùng được một lần."
                    : "Mở ứng dụng Authenticator trên điện thoại và nhập mã 6 số của DMKLab."}
                </p>
              </div>
            </div>
            <div>
              <label htmlFor="mfa_code" className="block text-sm font-semibold text-[#1D2540] mb-2">
                {useRecoveryCode ? "Mã dự phòng" : "Mã xác thực"}
              </label>
              <input
                id="mfa_code"
                name="one-time-code"
                autoComplete="one-time-code"
                inputMode={useRecoveryCode ? "text" : "numeric"}
                autoFocus
                maxLength={useRecoveryCode ? 9 : 6}
                value={mfaCode}
                onChange={(e) =>
                  setMfaCode(useRecoveryCode ? e.target.value.trim() : e.target.value.replace(/\D/g, ""))
                }
                placeholder={useRecoveryCode ? "abcd-efgh" : "123456"}
                required
                className="w-full h-14 text-center tracking-[0.4em] font-mono text-xl font-bold bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[#1D2540] focus:bg-white focus:ring-2 focus:ring-[#5146C9] outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 px-4 bg-[#CC4A25] hover:bg-[#B53F1E] text-white font-bold text-[15px] rounded-full transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <Loader size={16} />
              ) : (
                <span>Xác nhận</span>
              )}
            </button>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setUseRecoveryCode(!useRecoveryCode);
                  setMfaCode("");
                }}
                className="min-h-11 font-bold text-[#5146C9] hover:underline cursor-pointer"
              >
                {useRecoveryCode ? "Dùng mã từ ứng dụng" : "Không có điện thoại? Dùng mã dự phòng"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMfaToken(null);
                  setMfaCode("");
                  setErrorMessage(null);
                }}
                className="min-h-11 font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                Quay lại
              </button>
            </div>
          </form>
        ) : (
        /* Đăng nhập bằng email / tên đăng nhập và mật khẩu */
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login_username" className="block text-sm font-semibold text-[#1D2540] mb-2">
                Email hoặc tên đăng nhập
              </label>
              <div className="relative">
                <input
                  id="login_username"
                  name="username"
                  autoComplete="username"
                  type="text"
                  disabled={Boolean(lockedUntil)}
                  value={usernameOrEmail}
                  onChange={(e) => setUsernameOrEmail(e.target.value)}
                  placeholder="ten.dang.nhap hoặc email"
                  required
                  className="pl-11 pr-4 w-full h-12 bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[15px] text-[#1D2540] placeholder:text-[#9A99A6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition disabled:opacity-50"
                />
                <UserIcon className="w-4 h-4 text-[#9A99A6] absolute left-4 top-4" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login_password" className="block text-sm font-semibold text-[#1D2540]">Mật khẩu</label>
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    setIsForgotPasswordOpen(true);
                    setForgotError(null);
                    setForgotSuccess(null);
                    setForgotStep(1);
                  }}
                  className="text-sm font-semibold text-[#B8431F] hover:underline"
                >
                  Quên mật khẩu?
                </a>
              </div>
              <div className="relative">
                <input
                  id="login_password"
                  name="password"
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  disabled={Boolean(lockedUntil)}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mật khẩu"
                  required
                  className="pl-11 pr-11 w-full h-12 bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[15px] text-[#1D2540] placeholder:text-[#9A99A6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition disabled:opacity-50"
                />
                <Lock className="w-4 h-4 text-[#9A99A6] absolute left-4 top-4" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2 w-8 h-8 grid place-items-center text-[#9A99A6] hover:text-[#1D2540] transition"
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading || Boolean(lockedUntil)}
              className="w-full mt-2 h-12 px-4 bg-[#CC4A25] hover:bg-[#B53F1E] text-white font-bold text-[15px] rounded-full transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <Loader size={16} />
              ) : (
                <span>Đăng nhập</span>
              )}
            </button>
          </form>
        )}

        {/* Footer switch to Register */}
        <div className="mt-6 text-center text-sm text-[#525569]">
          <span>Chưa có tài khoản? </span>
          <button
            onClick={onGoToRegister}
            className="font-bold text-[#B8431F] hover:underline cursor-pointer"
          >
            Tạo tài khoản
          </button>
        </div>
      </div>
        </div>
      </div>

      {/* MODAL QUÊN MẬT KHẨU & ĐẶT LẠI VỚI OTP 6 SỐ */}
      {isForgotPasswordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade">
          <div className="bg-[#FBFAF3] rounded-[28px] max-w-md w-full p-6 sm:p-8 ring-1 ring-[#E8E5DA] shadow-[0_30px_80px_-24px_rgba(29,37,64,0.5)] space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-[#1D2540] text-xl tracking-[-0.01em] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#5146C9]" />
                <span>Khôi Phục Mật Khẩu An Toàn K-12</span>
              </h3>
              <button
                onClick={() => setIsForgotPasswordOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {forgotError && (
              <div className="p-3 rounded-2xl bg-[#FCE4DB] text-[#8A3A22] text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{forgotError}</span>
              </div>
            )}

            {forgotSuccess && (
              <div className="p-3 rounded-2xl bg-[#DDF0E9] text-[#1F5B48] text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{forgotSuccess}</span>
              </div>
            )}

            {forgotStep === 1 ? (
              <form onSubmit={handleRequestOtp} className="space-y-4 text-xs">
                <p className="text-slate-600 leading-relaxed">
                  Nhập địa chỉ email tài khoản đã đăng ký trên hệ thống DMKLab. Hệ thống sẽ tạo mã OTP xác thực 6 chữ số có hiệu lực trong 15 phút.
                </p>
                <div>
                  <label htmlFor="forgot_email" className="block font-bold text-slate-700 mb-1">
                    Email của bạn:
                  </label>
                  <input
                    id="forgot_email"
                    name="email"
                    autoComplete="email"
                    type="email"
                    required
                    placeholder="ví dụ: an.student@dmklab.edu.vn"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="w-full h-12 px-4 text-[15px] bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[#1D2540] focus:bg-white focus:ring-2 focus:ring-[#5146C9] outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsForgotPasswordOpen(false)}
                    className="h-11 px-5 ring-1 ring-[#E8E5DA] bg-white text-[#1D2540] font-bold rounded-full hover:bg-[#F4F2EA] cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="h-11 px-5 bg-[#CC4A25] hover:bg-[#B53F1E] text-white font-bold rounded-full cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {forgotLoading ? "Đang tạo mã OTP..." : "Gửi Mã OTP Xác Thực"}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
                <div>
                  <label htmlFor="forgot_otp" className="block font-bold text-slate-700 mb-1">
                    Mã OTP 6 chữ số:
                  </label>
                  <input
                    id="forgot_otp"
                    name="otp"
                    type="text"
                    maxLength={6}
                    required
                    placeholder="123456"
                    value={forgotOtp}
                    onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ""))}
                    className="w-full h-14 text-center tracking-widest font-mono text-xl font-bold bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[#1D2540] focus:bg-white focus:ring-2 focus:ring-[#5146C9] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="forgot_new_password" className="block font-bold text-slate-700 mb-1">
                    Mật khẩu mới (tối thiểu 8 ký tự):
                  </label>
                  <input
                    id="forgot_new_password"
                    name="newPassword"
                    autoComplete="new-password"
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    placeholder="Nhập mật khẩu mới..."
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    className="w-full h-12 px-4 text-[15px] bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[#1D2540] focus:bg-white focus:ring-2 focus:ring-[#5146C9] outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setForgotStep(1)}
                    className="h-11 px-5 ring-1 ring-[#E8E5DA] bg-white text-[#1D2540] font-bold rounded-full hover:bg-[#F4F2EA] cursor-pointer"
                  >
                    Quay lại
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="h-11 px-5 bg-[#CC4A25] hover:bg-[#B53F1E] text-white font-bold rounded-full cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {forgotLoading ? "Đang cập nhật..." : "Xác Nhận Đổi Mật Khẩu"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL SSO OAUTH CHO TRƯỜNG HỌC & TỔ CHỨC GIÁO DỤC */}
      {isSsoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade">
          <div className="bg-[#FBFAF3] rounded-[28px] max-w-md w-full p-6 sm:p-8 ring-1 ring-[#E8E5DA] shadow-[0_30px_80px_-24px_rgba(29,37,64,0.5)] space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-[#1D2540] text-xl tracking-[-0.01em] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#5146C9]" />
                <span>Đăng nhập bằng Google</span>
              </h3>
              <button
                onClick={() => setIsSsoModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {ssoError && (
              <div className="p-3 rounded-2xl bg-[#FCE4DB] text-[#8A3A22] text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{ssoError}</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <p className="text-slate-600 leading-relaxed">
                Đăng nhập bằng tài khoản Google của nhà trường (Google Workspace for Education) hoặc Gmail cá nhân. Mật khẩu
                Google không đi qua DMKLab: Google xác thực bạn rồi gửi cho hệ thống một chứng nhận đã ký.
              </p>

              <div>
                <label htmlFor="sso_role_select" className="block font-bold text-slate-700 mb-1">
                  Nếu đây là lần đầu, tạo tài khoản với vai trò:
                </label>
                <select
                  id="sso_role_select"
                  value={customSsoRole}
                  disabled={ssoLoading}
                  onChange={(e) => setCustomSsoRole(e.target.value as "STUDENT" | "TEACHER" | "PARENT")}
                  className="w-full h-12 px-4 text-[15px] bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[#1D2540] focus:bg-white focus:ring-2 focus:ring-[#5146C9] outline-none"
                >
                  <option value="STUDENT">Học sinh K-12</option>
                  <option value="TEACHER">Giáo viên bộ môn</option>
                  <option value="PARENT">Phụ huynh học sinh</option>
                </select>
                <p className="text-[11px] text-slate-400 mt-1">Tài khoản đã có sẽ giữ nguyên vai trò hiện tại.</p>
              </div>

              <div className="pt-1">
                <GoogleSignInButton
                  disabled={ssoLoading}
                  onCredential={(token) => handleSsoCredential("GOOGLE", token)}
                  onError={(message) => setSsoError(message)}
                />
                <div className="mt-2.5">
                  <MicrosoftSignInButton
                    disabled={ssoLoading}
                    onCredential={(token) => handleSsoCredential("MICROSOFT", token)}
                    onError={(message) => setSsoError(message)}
                  />
                </div>
                {ssoLoading && (
                  <p className="flex items-center justify-center gap-2 text-[11px] text-slate-500 mt-2">
                    <Loader size={14} />
                    {ssoProvider === "GOOGLE" ? "Đang xác minh với Google…" : "Đang xác minh với Microsoft…"}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsSsoModalOpen(false)}
                className="w-full h-11 ring-1 ring-[#E8E5DA] bg-white text-[#1D2540] font-bold rounded-full hover:bg-[#F4F2EA] cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
