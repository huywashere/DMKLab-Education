"use client";

import { lessonPath } from "@/lib/lesson-path";
import { useRouter } from "next/navigation";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { User, Grade, Lesson } from "@/types";
import { MOCK_GRADES } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { StudentDashboard } from "@/features/student/StudentDashboard";
import { SocraticChatbot } from "@/features/student/SocraticChatbot";
import { ShieldCheck, ArrowLeft, LogIn } from "@/components/icons";

export default function DedicatedDashboardPage() {
  const router = useRouter();
  // Chỉ hiện bảng điều khiển cho người đã đăng nhập thật (backend xác nhận token qua /auth/me).
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [selectedGrade, setSelectedGrade] = useState<Grade>(MOCK_GRADES[4]);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState<string | undefined>(undefined);

  useEffect(() => {
    api
      .getMyProfile()
      .then((profile) => setCurrentUser(profile))
      .catch(() => setCurrentUser(null))
      .finally(() => setIsCheckingSession(false));
  }, []);

  const handleOpenLesson = (lesson: Lesson) => {
    router.push(lessonPath(lesson.id, lesson.title));
  };

  const isAdmin = currentUser?.role === "ADMIN" || currentUser?.role === "SUPER_ADMIN";

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FA]">
      <Header
        currentUser={currentUser}
        activeView="dashboard"
        onChangeView={(v) => {
          if (v === "student") router.push("/");
          else if (v === "admin") router.push("/admin");
          else if (v === "profile") router.push("/");
        }}
        selectedGrade={selectedGrade}
        onSelectGrade={setSelectedGrade}
        onOpenAiChat={() => setIsAiChatOpen(true)}
        onOpenLogin={() => {
          router.push("/");
        }}
        onOpenRegister={() => {
          router.push("/");
        }}
        onOpenProfile={() => {
          router.push("/");
        }}
        onLogout={() => {
          api.clearToken();
          setCurrentUser(null);
          router.push("/");
        }}
      />

      {/* Breadcrumb & Navigation Sub-bar */}
      <div className="bg-[#FBFAF3] border-b border-[#E8E5DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#525569] hover:text-[#1D2540] transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Về trang chủ</span>
            </Link>
            <span className="text-[#D5D1C3]">/</span>
            <span className="text-sm font-bold text-[#1D2540]">Bảng điều khiển</span>
          </div>

          {isAdmin && (
            <button
              onClick={() => router.push("/admin")}
              className="flex items-center gap-1.5 h-9 px-4 text-sm font-semibold rounded-full transition cursor-pointer bg-white ring-1 ring-[#E8E5DA] text-[#1D2540] hover:bg-[#F4F2EA] dark:bg-white/5 dark:text-white dark:ring-white/10"
              title="Mở trang quản trị"
            >
              <ShieldCheck className="w-4 h-4 text-[#5146C9] dark:text-[#B4AAF2]" />
              <span>Trang quản trị</span>
            </button>
          )}
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isCheckingSession ? (
          <div className="max-w-md mx-auto py-16 text-center text-sm text-slate-500">Đang kiểm tra phiên đăng nhập…</div>
        ) : currentUser ? (
          <StudentDashboard
            currentUser={currentUser}
            selectedGrade={selectedGrade}
            onOpenLesson={handleOpenLesson}
            onOpenAiChat={(draft) => {
              if (draft) setChatDraft(draft);
              setIsAiChatOpen(true);
            }}
          />
        ) : (
          <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
            <h1 className="text-lg font-extrabold text-[#1D2540]">Bạn cần đăng nhập</h1>
            <p className="text-sm text-slate-500 mt-2">
              Đăng nhập để xem tiến độ học tập, bài đang học và điểm năng lượng của bạn.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#5146C9] hover:bg-[#4239A8] text-white text-sm font-bold rounded-xl"
            >
              <LogIn className="w-4 h-4" />
              <span>Về trang chủ để đăng nhập</span>
            </Link>
          </div>
        )}
      </main>

      <SocraticChatbot
        currentUser={currentUser}
        isOpen={isAiChatOpen}
        onClose={() => setIsAiChatOpen(false)}
        onOpen={() => setIsAiChatOpen(true)}
        onRequireLogin={() => router.push("/")}
        draftPrompt={chatDraft}
        onDraftConsumed={() => setChatDraft(undefined)}
      />

      <Footer />
    </div>
  );
}