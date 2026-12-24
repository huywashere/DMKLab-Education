"use client";

import Image from "next/image";

import { useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck, User as UserIcon } from "lucide-react";
import { api } from "@/lib/api";
import type { User } from "@/types";

interface LoginPageProps {
  onSuccess: (user: User) => void;
  onGoToRegister: () => void;
  onBackToHome: () => void;
}

export function LoginPage({ onSuccess, onGoToRegister, onBackToHome }: LoginPageProps) {
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const { user } = await api.login(usernameOrEmail.trim(), password);
      onSuccess(user);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Đăng nhập không thành công.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-120px)] items-center justify-center bg-[#F7F8FA] px-4 py-12">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBackToHome}
          className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#1865F2]"
        >
          <ArrowLeft className="h-4 w-4" /> Về trang chủ
        </button>
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl sm:p-10">
          <div className="mb-7 text-center">
            <Image
              src="/img-web/duc_mai_khoi_lab-removebg-removebg-preview.png"
              alt="DMKLab"
              className="mx-auto mb-3 h-11 w-auto"
              width={793}
              height={315}
            />
            <h1 className="text-2xl font-black text-[#0A2540]">Đăng nhập vào DMKLab Education</h1>
            <p className="mt-2 text-xs text-slate-500">Hệ sinh thái học tập trực tuyến K–12</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="mb-1.5 block text-xs font-bold text-slate-700"
              >
                Email hoặc tên đăng nhập
              </label>
              <div className="relative">
                <UserIcon className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="login-username"
                  autoComplete="username"
                  required
                  value={usernameOrEmail}
                  onChange={(event) => setUsernameOrEmail(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1865F2]"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-bold text-slate-700"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1865F2]"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3 text-slate-500"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {errorMessage && (
              <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
                {errorMessage}
              </p>
            )}
            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#1865F2] px-4 py-3 text-sm font-extrabold text-white hover:bg-[#1557D0] disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" /> {isLoading ? "Đang đăng nhập..." : "Đăng nhập"}
            </button>
          </form>
          <p className="mt-6 text-center text-xs text-slate-500">
            Chưa có tài khoản?{" "}
            <button
              type="button"
              onClick={onGoToRegister}
              className="font-bold text-[#1865F2] hover:underline"
            >
              Đăng ký tham gia ngay
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
