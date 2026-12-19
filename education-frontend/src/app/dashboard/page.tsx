"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, Grade, Subject } from "@/types";
import { api, BackendProgressSummary } from "@/lib/api";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SocraticChatbot } from "@/features/student/SocraticChatbot";

export default function DedicatedDashboardPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<Grade | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [progress, setProgress] = useState<BackendProgressSummary | null>(null);

  useEffect(() => {
    Promise.all([api.getMyProfile(), api.getGrades()]).then(([profile, grades]) => {
      setCurrentUser(profile);
      setSelectedGrade(grades[0] ?? null);
      setGrades(grades);
      setIsLoading(false);
    }).catch(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedGrade) return;
    api.getSubjects(selectedGrade.id).then(setSubjects).catch(() => setSubjects([]));
  }, [selectedGrade]);

  useEffect(() => {
    if (!currentUser) return;
    api.getProgressSummary().then(setProgress).catch(() => setProgress(null));
  }, [currentUser]);

  if (isLoading) return <main className="grid min-h-screen place-items-center">Đang tải bảng điều khiển...</main>;
  if (!currentUser) return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4 text-center">
      <div>
        <h1 className="text-2xl font-bold">Vui lòng đăng nhập để xem tiến độ học tập</h1>
        <Link className="mt-4 inline-block rounded-lg bg-blue-700 px-5 py-3 text-white" href="/">Về trang đăng nhập</Link>
      </div>
    </main>
  );
  if (currentUser.role === "ADMIN" || currentUser.role === "SUPER_ADMIN") {
    return <main className="grid min-h-screen place-items-center"><Link href="/admin" className="text-blue-700 underline">Mở cổng quản trị</Link></main>;
  }
  if (currentUser.role !== "STUDENT") {
    return <main className="grid min-h-screen place-items-center px-4 text-center">Bảng điều khiển cho vai trò này đang được hoàn thiện.</main>;
  }
  if (!selectedGrade) {
    return <main className="grid min-h-screen place-items-center px-4 text-center">Chưa tải được danh sách khối lớp. Vui lòng thử lại sau.</main>;
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header
        currentUser={currentUser}
        activeView="dashboard"
        onChangeView={(view) => router.push(view === "admin" ? "/admin" : "/")}
        selectedGrade={selectedGrade}
        onSelectGrade={setSelectedGrade}
        onOpenAiChat={() => setIsAiChatOpen(true)}
        onOpenLogin={() => router.push("/")}
        onOpenRegister={() => router.push("/")}
        onOpenProfile={() => router.push("/")}
        onLogout={() => { api.clearToken(); router.push("/"); }}
      />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-bold">Xin chào, {currentUser.fullName}</h1>
        <p className="mt-2 text-slate-600">Tiến độ học tập được đồng bộ từ tài khoản của bạn.</p>
        {progress ? (
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Bài đã hoàn thành", progress.totalLessonsCompleted],
              ["Thời gian học", `${Math.round(progress.totalTimeSpentSeconds / 60)} phút`],
              ["Ngày học liên tiếp", progress.currentStreakDays],
              ["Điểm năng lượng", progress.energyPoints],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-sm text-slate-600">{label}</p>
                <p className="mt-2 text-2xl font-bold text-blue-800">{value}</p>
              </div>
            ))}
          </div>
        ) : <p className="mt-7 rounded-xl bg-amber-50 p-4 text-amber-900">Chưa tải được tiến độ. Vui lòng thử lại sau.</p>}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-bold">Môn học</h2>
          <label className="text-sm">Khối lớp
            <select value={selectedGrade.id} onChange={(event) => setSelectedGrade(grades.find((grade) => grade.id === event.target.value) ?? selectedGrade)} className="ml-2 rounded-lg border border-slate-300 bg-white px-3 py-2">
              {grades.map((grade) => <option key={grade.id} value={grade.id}>{grade.name}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => <div key={subject.id} className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-semibold">{subject.name}</h3><p className="mt-2 text-sm text-slate-600">Nội dung theo {selectedGrade.name}</p></div>)}
          {subjects.length === 0 && <p className="text-slate-600">Chưa có môn học hoặc chưa tải được dữ liệu.</p>}
        </div>
      </main>
      <SocraticChatbot
        currentUser={currentUser}
        isOpen={isAiChatOpen}
        onClose={() => setIsAiChatOpen(false)}
        onOpen={() => setIsAiChatOpen(true)}
      />
      <Footer />
    </div>
  );
}
