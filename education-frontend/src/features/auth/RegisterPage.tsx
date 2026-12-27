"use client";


import React, { useState, useEffect } from "react";
import { User } from "@/types";
import { api, MfaRequiredError } from "@/lib/api";
import { GoogleSignInButton, GOOGLE_CLIENT_ID } from "@/components/GoogleSignInButton";
import { getErrorMessage } from "@/lib/utils";
import { AuthArt } from "./AuthArt";
import { Loader } from "@/components/ui/Loader";
import {
  Eye,
  EyeOff,
  Lock,
  User as UserIcon,
  Mail,
  ArrowLeft,
  AlertCircle,
  GraduationCap,
  Briefcase,
  Heart,
  Clock,
  ShieldAlert,
} from "@/components/icons";

interface RegisterPageProps {
  onSuccess: (user: User) => void;
  onGoToLogin: () => void;
  onBackToHome: () => void;
  onOpenAiChat?: () => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({
  onSuccess,
  onGoToLogin,
  onBackToHome,
}) => {
  const [selectedRole, setSelectedRole] = useState<"STUDENT" | "TEACHER" | "PARENT">("STUDENT");
  const [selectedGrade, setSelectedGrade] = useState<number>(5);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Nghị định 13/2023: học sinh dưới 16 tuổi cần phụ huynh xác nhận đồng ý qua email.
  const [birthYear, setBirthYear] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const birthYearNum = Number(birthYear);
  const needsParent =
    selectedRole === "STUDENT" && birthYear.length === 4 && new Date().getFullYear() - birthYearNum < 16;
  const [honeypot, setHoneypot] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState<number>(0);
  const [submitAttempts, setSubmitAttempts] = useState<number>(0);

  // Google: tạo tài khoản mới với vai trò đang chọn, hoặc đăng nhập nếu email đã có tài khoản.
  const handleGoogleCredential = async (token: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const { user } = await api.loginWithOAuth({ provider: "GOOGLE", token, role: selectedRole });
      onSuccess(user);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof MfaRequiredError
          ? "Tài khoản này đã bật xác minh 2 bước. Hãy đăng nhập ở trang Đăng nhập."
          : getErrorMessage(err, "Đăng ký bằng Google không thành công. Vui lòng thử lại.")
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Rate-limiting countdown timer
  useEffect(() => {
    if (cooldownSec <= 0) return;
    const interval = setInterval(() => {
      setCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldownSec]);

  // Password strength calculation
  const getPasswordStrength = () => {
    if (!password) return 0;
    let score = 0;
    if (password.length >= 6) score += 25;
    if (password.length >= 10) score += 25;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 25;
    if (/[^A-Za-z0-9]/.test(password)) score += 25;
    return score;
  };

  const strength = getPasswordStrength();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // 1. Kiểm tra Cooldown
    if (cooldownSec > 0) {
      setErrorMessage(
        `Hệ thống đang tạm khóa tạo tài khoản để chống spam. Vui lòng đợi ${cooldownSec} giây.`
      );
      return;
    }

    // 2. Kiểm tra Honeypot Bot Trap
    if (honeypot.trim().length > 0) {
      setErrorMessage("Yêu cầu bị từ chối do phát hiện hành vi tự động (Anti-bot honeypot).");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Mật khẩu phải có ít nhất 8 ký tự.");
      return;
    }

    setIsLoading(true);
    try {
      const { user } = await api.register({
        username: username.trim(),
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        role: selectedRole,
        birthYear: selectedRole === "STUDENT" && birthYear ? birthYearNum : undefined,
        parentEmail: needsParent ? parentEmail.trim() : undefined,
      });
      onSuccess(user);
    } catch (err: unknown) {
      const message = getErrorMessage(
        err,
        "Đăng ký không thành công. Vui lòng kiểm tra lại thông tin."
      );
      const newAttempts = submitAttempts + 1;
      setSubmitAttempts(newAttempts);

      if (message.includes("429")) {
        setCooldownSec(180); // 3 phút nếu backend trả 429
        setErrorMessage(message);
      } else if (newAttempts >= 3) {
        setCooldownSec(60); // 1 phút cooldown sau 3 lần thử
        setErrorMessage(
          "Bạn đã gửi yêu cầu quá nhiều lần. Vui lòng đợi 60 giây trước khi thử lại."
        );
      } else {
        setErrorMessage(message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-120px)] bg-[#FBFAF3] flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-6xl grid lg:grid-cols-[minmax(0,1fr)_36rem] gap-6 lg:gap-10 items-start">
        <AuthArt
          src="/img-web/illustrations/register-mathematics.svg"
          width={690}
          height={800}
          tone="bg-[#E8E4FC]"
          title="Một tài khoản, cả 12 lớp học."
          note="Chọn lớp của em, DMKLab sẽ xếp bài theo đúng chương trình sách giáo khoa."
        />
        <div className="w-full max-w-xl mx-auto">
      {/* Top navigation */}
      <div className="w-full max-w-xl mb-4">
        <button
          onClick={onBackToHome}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#525569] hover:text-[#1D2540] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Về trang chủ</span>
        </button>
      </div>

      <div className="w-full max-w-xl bg-white rounded-[28px] ring-1 ring-[#E8E5DA] p-7 sm:p-10">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#5146C9] dark:text-[#B4ACF7]">Tạo tài khoản</p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-[-0.015em] text-[#1D2540]">
            Bắt đầu học cùng DMKLab
          </h1>
          <p className="mt-2 text-[15px] text-[#525569]">Miễn phí, mất chưa tới một phút.</p>
        </div>

        {/* Chọn vai trò: ba thẻ pastel. */}
        <fieldset className="mb-7">
          <legend className="block text-sm font-semibold text-[#1D2540] mb-3">Em là</legend>
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                ["STUDENT", "Học sinh", GraduationCap, "bg-[#E8E4FC] text-[#3A2F8F]", "ring-[#5146C9]"],
                ["TEACHER", "Giáo viên", Briefcase, "bg-[#DDF0E9] text-[#1F5B48]", "ring-[#1F5B48]"],
                ["PARENT", "Phụ huynh", Heart, "bg-[#FCE4DB] text-[#8A3A22]", "ring-[#B8431F]"],
              ] as const
            ).map(([role, label, Icon, tone, ring]) => {
              const on = selectedRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSelectedRole(role)}
                  className={`${tone} p-4 rounded-[20px] flex flex-col items-start gap-3 text-left transition cursor-pointer ${
                    on ? `ring-2 ${ring}` : "opacity-70 hover:opacity-100"
                  }`}
                >
                  <span className="w-10 h-10 rounded-[12px] bg-white/80 grid place-items-center">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="font-bold text-sm text-[#1D2540]">{label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Chọn lớp (chỉ học sinh). */}
        {selectedRole === "STUDENT" && (
          <fieldset className="mb-6">
            <legend className="block text-sm font-semibold text-[#1D2540] mb-3">Em học lớp mấy?</legend>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={selectedGrade === g}
                  onClick={() => setSelectedGrade(g)}
                  className={`h-10 rounded-full text-center font-bold text-sm transition cursor-pointer ${
                    selectedGrade === g
                      ? "bg-[#1D2540] text-white"
                      : "bg-[#FBFAF3] hover:bg-[#F4F2EA] text-[#1D2540] ring-1 ring-inset ring-[#E8E5DA]"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <div className="mb-5 p-3 rounded-2xl bg-[#FCE4DB] text-[#8A3A22] text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Chưa có Client ID thì ẩn hẳn, không để học sinh thấy thông báo cấu hình dành cho quản trị viên. */}
        {GOOGLE_CLIENT_ID && (
          <>
            <GoogleSignInButton
              text="signup_with"
              disabled={isLoading}
              onCredential={handleGoogleCredential}
              onError={setErrorMessage}
            />
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#E8E5DA]" />
              </div>
              <div className="relative flex justify-center text-xs font-semibold">
                <span className="bg-white px-3 text-[#6B6B7B]">hoặc điền thông tin</span>
              </div>
            </div>
          </>
        )}

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg_fullname" className="block text-sm font-semibold text-[#1D2540] mb-2">
                Họ và tên
              </label>
              <div className="relative">
                <input
                  id="reg_fullname"
                  name="fullName"
                  autoComplete="name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh An"
                  required
                  className="pl-10 pr-4 w-full h-12 bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[15px] text-[#1D2540] placeholder:text-[#9A99A6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition"
                />
                <UserIcon className="w-4 h-4 text-[#9A99A6] absolute left-4 top-4" />
              </div>
            </div>

            <div>
              <label htmlFor="reg_username" className="block text-sm font-semibold text-[#1D2540] mb-2">
                Tên đăng nhập (Username)
              </label>
              <div className="relative">
                <input
                  id="reg_username"
                  name="username"
                  autoComplete="username"
                  type="text"
                  value={username}
                  onChange={(e) =>
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                  }
                  placeholder="minhan2026"
                  required
                  className="pl-10 pr-4 w-full h-12 bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[15px] text-[#1D2540] placeholder:text-[#9A99A6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition font-mono"
                />
                <span className="text-[#9A99A6] font-bold absolute left-4 top-3 text-[15px]">@</span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="reg_email" className="block text-sm font-semibold text-[#1D2540] mb-2">
              Địa chỉ Email
            </label>
            <div className="relative">
              <input
                id="reg_email"
                name="email"
                autoComplete="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                required
                className="pl-10 pr-4 w-full h-12 bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[15px] text-[#1D2540] placeholder:text-[#9A99A6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition"
              />
              <Mail className="w-4 h-4 text-[#9A99A6] absolute left-4 top-4" />
            </div>
          </div>

          {selectedRole === "STUDENT" && (
            <div>
              <label htmlFor="reg_birth_year" className="block text-sm font-semibold text-[#1D2540] mb-2">
                Năm sinh
              </label>
              <input
                id="reg_birth_year"
                name="birthYear"
                inputMode="numeric"
                autoComplete="bday-year"
                maxLength={4}
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, ""))}
                placeholder="Ví dụ: 2014"
                required
                className="px-4 w-full h-12 bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[15px] text-[#1D2540] placeholder:text-[#9A99A6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition"
              />
            </div>
          )}

          {needsParent && (
            <div className="p-4 rounded-[20px] bg-[#E8E4FC]">
              <label htmlFor="reg_parent_email" className="block text-sm font-semibold text-[#1D2540] mb-1">
                Email của bố mẹ hoặc người giám hộ
              </label>
              <p id="reg_parent_email_hint" className="text-[11px] text-slate-600 mb-2">
                Em dưới 16 tuổi nên DMKLab sẽ gửi email để bố mẹ xác nhận đồng ý. Em vẫn học được ngay trong lúc chờ.
              </p>
              <input
                id="reg_parent_email"
                name="parentEmail"
                type="email"
                autoComplete="off"
                aria-describedby="reg_parent_email_hint"
                value={parentEmail}
                onChange={(e) => setParentEmail(e.target.value)}
                placeholder="bome@example.com"
                required
                className="w-full h-12 px-4 bg-white ring-1 ring-inset ring-[#D3CCF8] rounded-2xl text-[15px] text-[#1D2540] placeholder:text-[#9A99A6] focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition"
              />
            </div>
          )}

          <div>
            <label htmlFor="reg_password" className="block text-sm font-semibold text-[#1D2540] mb-2">
              Mật khẩu
            </label>
            <div className="relative">
              <input
                id="reg_password"
                name="password"
                autoComplete="new-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự, nên là một cụm từ dễ nhớ"
                required
                minLength={8}
                maxLength={72}
                className="pl-10 pr-11 w-full h-12 bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] rounded-2xl text-[15px] text-[#1D2540] placeholder:text-[#9A99A6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition"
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

            {/* Password Strength Meter */}
            {password && (
              <div className="mt-2 space-y-1">
                <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      strength <= 25
                        ? "bg-rose-500 w-1/4"
                        : strength <= 50
                          ? "bg-amber-500 w-2/4"
                          : strength <= 75
                            ? "bg-blue-500 w-3/4"
                            : "bg-emerald-500 w-full"
                    }`}
                  />
                </div>
                <div className="flex justify-between items-center text-[10px] text-slate-500">
                  <span>Độ bảo mật mật khẩu:</span>
                  <span
                    className={`font-bold ${
                      strength <= 25
                        ? "text-rose-600"
                        : strength <= 50
                          ? "text-amber-600"
                          : strength <= 75
                            ? "text-blue-600"
                            : "text-emerald-600"
                    }`}
                  >
                    {strength <= 25
                      ? "Yếu"
                      : strength <= 50
                        ? "Trung bình"
                        : strength <= 75
                          ? "Mạnh"
                          : "Rất an toàn"}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Anti-spam Honeypot Bot Trap */}
          <div className="hidden" aria-hidden="true" style={{ display: "none" }}>
            <label htmlFor="reg_hp_field">Bot Check</label>
            <input
              id="reg_hp_field"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          {/* Rate Limit Cooldown Notice */}
          {cooldownSec > 0 && (
            <div className="p-3 rounded-2xl bg-[#EEF7B8] text-[#3D4A0B] text-sm flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Hệ thống tạm khóa đăng ký chống bot: Vui lòng đợi{" "}
                <strong>{cooldownSec} giây</strong> trước khi thử lại.
              </span>
            </div>
          )}

          <div className="pt-2 text-[11px] text-slate-500 leading-relaxed">
            Bằng cách đăng ký, bạn đồng ý với{" "}
            <a href="#" className="text-[#5146C9] hover:underline">
              Điều khoản dịch vụ
            </a>{" "}
            và{" "}
            <a href="#" className="text-[#5146C9] hover:underline">
              Chính sách quyền riêng tư
            </a>{" "}
            của DMKLab Education.
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isLoading || cooldownSec > 0}
            className="w-full h-12 px-4 bg-[#CC4A25] hover:bg-[#B53F1E] text-white font-bold text-[15px] rounded-full transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <Loader size={16} />
            ) : cooldownSec > 0 ? (
              <>
                <Clock className="w-4 h-4 text-amber-300" />
                <span>Vui lòng đợi ({cooldownSec}s)...</span>
              </>
            ) : (
              <span>Tạo tài khoản và bắt đầu học</span>
            )}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-[#525569] pt-5 border-t border-[#E8E5DA]">
          <span>Đã có tài khoản? </span>
          <button
            onClick={onGoToLogin}
            className="font-bold text-[#B8431F] hover:underline cursor-pointer"
          >
            Đăng nhập
          </button>
        </div>
      </div>
        </div>
      </div>
    </div>
  );
};
