"use client";

import { Activity, ArrowDownToLine, BookOpenText, Database, GraduationCap, HardDrive, ShieldCheck, Users } from "@/components/icons";
import type { AdminOverviewReport, AdminUserItem } from "@/lib/api";

type Props = {
  overview: AdminOverviewReport | null;
  users: AdminUserItem[];
  loading: boolean;
  onExport: () => void;
  onOpenUsers: () => void;
  onOpenCurriculum: () => void;
};

const card = "border border-[#e9e9e9] bg-white p-6 dark:border-[#292929] dark:bg-[#111]";
const muted = "text-slate-500 dark:text-slate-400";

export function AdminOverviewPanel({ overview, users, loading, onExport, onOpenUsers, onOpenCurriculum }: Props) {
  const totalUsers = overview?.totalUsers ?? null;
  const roleRows = [
    { label: "Học sinh", count: overview?.totalStudents ?? null, tone: "bg-blue-600" },
    { label: "Giáo viên", count: overview?.totalTeachers ?? null, tone: "bg-violet-600" },
    { label: "Vai trò khác", count: overview ? Math.max(0, overview.totalUsers - overview.totalStudents - overview.totalTeachers) : null, tone: "bg-slate-500" },
  ];
  const recentUsers = [...users].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, 5);

  return (
    <section className="space-y-0" aria-label="Tổng quan hệ thống">
      {!overview && !loading && <div role="status" className="border-b border-amber-200 bg-amber-50 px-6 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">Chưa tải được báo cáo từ API. Hãy kiểm tra kết nối backend rồi thử làm mới.</div>}

      <div className="grid gap-0 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Người dùng", value: overview?.totalUsers, detail: overview ? `${overview.totalStudents} học sinh` : "Chưa có dữ liệu", icon: Users, action: onOpenUsers },
          { label: "Bài học", value: overview?.totalLessons, detail: overview ? `${overview.totalQuizzesCompleted} lượt hoàn thành quiz` : "Chưa có dữ liệu", icon: BookOpenText, action: onOpenCurriculum },
          { label: "Hoạt động hôm nay", value: overview?.activeUsersToday, detail: "Tài khoản hoạt động", icon: Activity, action: onOpenUsers },
          { label: "Điểm năng lượng", value: overview?.totalEnergyPoints, detail: "Tổng điểm đã ghi nhận", icon: GraduationCap, action: onOpenUsers },
        ].map(({ label, value, detail, icon: Icon, action }) => (
          <button key={label} type="button" onClick={action} className={`${card} min-h-44 text-left transition hover:bg-[#fafafa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:hover:bg-[#1b1b1b]`}>
            <div className="flex items-center justify-between gap-3"><span className="text-sm font-medium text-slate-600 dark:text-slate-300">{label}</span><Icon className="h-4 w-4 text-slate-500" aria-hidden="true" /></div>
            <div className="mt-8 text-3xl font-semibold tabular-nums tracking-tight text-slate-950 dark:text-white">{typeof value === "number" ? value.toLocaleString("vi-VN") : "—"}</div>
            <p className={`mt-1 text-xs ${muted}`}>{detail}</p>
          </button>
        ))}
      </div>

      <div className="grid gap-0 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,1fr)]">
        <div className={card}>
          <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-950 dark:text-white">Phân bổ người dùng</h2><p className={`mt-1 text-sm ${muted}`}>Theo vai trò trong cơ sở dữ liệu</p></div><Users className="h-4 w-4 text-slate-400" aria-hidden="true" /></div>
          <div className="mt-8 space-y-6">
            {roleRows.map((row) => <div key={row.label}>
              <div className="mb-2 flex items-center justify-between text-sm"><span className="font-medium text-slate-700 dark:text-slate-200">{row.label}</span><span className="tabular-nums text-slate-600 dark:text-slate-300">{row.count === null ? "—" : row.count.toLocaleString("vi-VN")}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className={`h-full rounded-full ${row.tone}`} style={{ width: `${row.count !== null && totalUsers ? Math.max(0, Math.min(100, row.count / totalUsers * 100)) : 0}%` }} /></div>
            </div>)}
          </div>
          <p className={`mt-8 text-xs ${muted}`}>Tỷ lệ được tính từ số lượng tài khoản hiện có.</p>
        </div>

        <div className={card}>
          <h2 className="font-semibold text-slate-950 dark:text-white">Trạng thái hệ thống</h2><p className={`mt-1 text-sm ${muted}`}>Thông tin backend đang cung cấp</p>
          <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
            {[
              { label: "PostgreSQL", value: overview?.postgresStatus, icon: Database },
              { label: "Flyway", value: overview?.flywayStatus, icon: ShieldCheck },
              { label: "Bộ nhớ đệm", value: overview?.redisStatus, icon: HardDrive },
              { label: "Bộ nhớ JVM", value: overview ? `${overview.jvmMemoryUsedMb} / ${overview.jvmMemoryMaxMb} MB` : null, icon: Activity },
            ].map(({ label, value, icon: Icon }) => <div key={label} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200"><Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />{label}</span><span className={`max-w-[55%] truncate text-right text-xs ${muted}`} title={value || undefined}>{value || "Chưa có dữ liệu"}</span></div>)}
          </div>
        </div>
      </div>

      <div className={card}>
        <div className="flex items-center justify-between gap-4"><div><h2 className="font-semibold text-slate-950 dark:text-white">Tài khoản gần đây</h2><p className={`mt-1 text-sm ${muted}`}>Các tài khoản mới trong danh sách quản trị</p></div><div className="flex items-center gap-3"><button type="button" onClick={onExport} disabled={!overview} className="inline-flex items-center gap-1.5 rounded-full border border-[#e9e9e9] px-3 py-1.5 text-xs font-medium disabled:opacity-50 dark:border-[#333]"><ArrowDownToLine className="h-3.5 w-3.5" /> Xuất CSV</button><button type="button" onClick={onOpenUsers} className="text-sm font-medium text-[#111] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:text-white">Xem tất cả</button></div></div>
        <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400"><th className="pb-3 font-medium">Người dùng</th><th className="pb-3 font-medium">Vai trò</th><th className="pb-3 font-medium">Trạng thái</th><th className="pb-3 font-medium">Ngày tạo</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-slate-800">{recentUsers.map(user => <tr key={user.id}><td className="py-3"><span className="font-medium text-slate-900 dark:text-white">{user.fullName || user.username}</span><span className={`block text-xs ${muted}`}>@{user.username}</span></td><td className="py-3 text-slate-600 dark:text-slate-300">{user.role}</td><td className="py-3"><span className={`rounded-full px-2 py-1 text-xs font-medium ${user.active ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{user.active ? "Hoạt động" : "Tạm khóa"}</span></td><td className={`py-3 ${muted}`}>{user.createdAt ? new Date(user.createdAt).toLocaleDateString("vi-VN") : "—"}</td></tr>)}</tbody></table>{recentUsers.length === 0 && <p className={`py-10 text-center text-sm ${muted}`}>Chưa có tài khoản để hiển thị.</p>}</div>
      </div>
    </section>
  );
}
