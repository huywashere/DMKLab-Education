"use client";

import React, { useState } from "react";
import { User } from "@/types";
import { api } from "@/lib/api";
import {
  Eye,
  EyeOff,
  Lock,
  User as UserIcon,
  ShieldCheck,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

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

  // 1. Bảo vệ tài khoản: Brute-force lockout states
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [lockoutRemainingSec, setLockoutRemainingSec] = useState(0);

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
      setForgotStep(2);
    } catch (err: any) {
      setForgotError(err.message || "Không thể gửi mã OTP.");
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
    } catch (err: any) {
      setForgotError(err.message || "Đặt lại mật khẩu thất bại.");
    } finally {
      setForgotLoading(false);
    }
  };
  // Countdown timer cho Lockout
  React.useEffect(() => {
    if (!lockedUntil) {
      setLockoutRemainingSec(0);
      return;
    }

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
    } catch (err: any) {
      const nextFail = failedAttempts + 1;
      setFailedAttempts(nextFail);

      if (nextFail >= 5) {
        const lockoutTime = Date.now() + 15 * 60 * 1000; // Khóa 15 phút
        setLockedUntil(lockoutTime);
        setLockoutRemainingSec(15 * 60);
        setErrorMessage(
          "🔒 BẢO VỆ BRUTE-FORCE: Bạn đã nhập sai mật khẩu 5 lần liên tiếp. Tài khoản đã bị tạm khóa 15 phút!"
        );
      } else {
        const remain = 5 - nextFail;
        setErrorMessage(
          `${err.message || "Tài khoản hoặc mật khẩu không chính xác."} (Còn ${remain} lần thử trước khi tài khoản bị khóa 15 phút)`
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-120px)] bg-[#F7F8FA] flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Back button */}
      <div className="w-full max-w-md mb-4 flex items-center justify-between">
        <button
          onClick={onBackToHome}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#1865F2] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Về trang chủ</span>
        </button>

        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Xác thực JWT HMAC-512</span>
        </div>
      </div>

      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 p-8 sm:p-10 relative overflow-hidden">
        {/* Khan Top Accent Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#14BF96] via-[#1865F2] to-[#8B5CF6]" />

        {/* Brand Logo & Title */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-3">
            <img
              src="/img-web/duc_mai_khoi_lab-removebg-removebg-preview.png"
              alt="DMKLab"
              className="h-11 w-auto object-contain"
            />
          </div>
          <h1 className="text-2xl font-black text-[#0A2540] tracking-tight">
            Đăng nhập vào DMKLab Education
          </h1>
          <p className="text-xs text-slate-500 mt-1.5 font-medium">
            Hệ sinh thái học tập trực tuyến thông minh K–12
          </p>
        </div>

        <p className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">Đăng nhập Google và Microsoft đang tạm dừng cho đến khi cấu hình xác minh danh tính với nhà cung cấp.</p>

        {/* Lockout Banner */}
        {lockedUntil && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-900 shadow-sm animate-pulse">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-rose-200 text-rose-700 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <h4 className="font-extrabold text-xs text-rose-800">
                  TÀI KHOẢN ĐANG BỊ TẠM KHÓA BẢO VỆ
                </h4>
                <p className="text-[11px] text-rose-700 mt-1">
                  Đã nhập sai mật khẩu quá 5 lần liên tiếp. Hệ thống kích hoạt cơ chế chống tấn công
                  dò quét Brute-force/Credential Stuffing.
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
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Cảnh báo bảo mật:</strong> Bạn đã nhập sai {failedAttempts}/5 lần. Tài khoản
              sẽ tự động khóa 15 phút nếu nhập sai tiếp!
            </span>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && !lockedUntil && (
          <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login_username" className="block text-xs font-bold text-slate-700 mb-1.5">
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
                  placeholder="Nhập username hoặc email..."
                  required
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1865F2] focus:border-transparent transition disabled:opacity-50"
                />
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login_password" className="block text-xs font-bold text-slate-700">Mật khẩu</label>
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    setIsForgotPasswordOpen(true);
                    setForgotError(null);
                    setForgotSuccess(null);
                    setForgotStep(1);
                  }}
                  className="text-[11px] font-bold text-[#1865F2] hover:underline"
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
                  placeholder="Nhập mật khẩu của bạn..."
                  required
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1865F2] focus:border-transparent transition disabled:opacity-50"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 transition"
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
              className="w-full mt-2 py-3 px-4 bg-[#1865F2] hover:bg-[#1557D0] active:scale-[0.99] text-white font-extrabold text-sm rounded-full shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <span>Đăng nhập</span>
              )}
            </button>
        </form>

        {/* Footer switch to Register */}
        <div className="mt-6 text-center text-xs text-slate-500">
          <span>Chưa có tài khoản? </span>
          <button
            onClick={onGoToRegister}
            className="font-bold text-[#1865F2] hover:underline cursor-pointer"
          >
            Đăng ký tham gia ngay
          </button>
        </div>
      </div>

      {/* MODAL QUÊN MẬT KHẨU & ĐẶT LẠI VỚI OTP 6 SỐ */}
      {isForgotPasswordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#1865F2]" />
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
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{forgotError}</span>
              </div>
            )}

            {forgotSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{forgotSuccess}</span>
              </div>
            )}

            {forgotStep === 1 ? (
              <form onSubmit={handleRequestOtp} className="space-y-4 text-xs">
                <p className="text-slate-600 leading-relaxed">
                  Nhập địa chỉ email tài khoản đã đăng ký. Nếu dịch vụ email hoạt động, mã xác thực sẽ có hiệu lực trong 15 phút.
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
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#1865F2] outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsForgotPasswordOpen(false)}
                    className="px-4 py-2 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="px-4 py-2 bg-[#1865F2] hover:bg-[#1557D0] text-white font-extrabold rounded-xl shadow-md cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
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
                    className="w-full text-center tracking-widest font-mono text-lg font-black p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#1865F2] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="forgot_new_password" className="block font-bold text-slate-700 mb-1">
                    Mật khẩu mới (tối thiểu 6 ký tự):
                  </label>
                  <input
                    id="forgot_new_password"
                    name="newPassword"
                    autoComplete="new-password"
                    type="password"
                    required
                    minLength={6}
                    placeholder="Nhập mật khẩu mới..."
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#1865F2] outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setForgotStep(1)}
                    className="px-4 py-2 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 cursor-pointer"
                  >
                    Quay lại
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl shadow-md cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {forgotLoading ? "Đang cập nhật..." : "Xác Nhận Đổi Mật Khẩu"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

          </div>
  );
};
