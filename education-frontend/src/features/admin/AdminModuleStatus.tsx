"use client";

import { Activity, BookOpen, Database, HardDrive, LockKeyhole, School, ShieldCheck, Sparkles, Users, Video } from "lucide-react";
import type { AdminOverviewReport } from "@/lib/api";

type Module = "media" | "security" | "reliability" | "ai_quality" | "teacher" | "parent";
type Props = { module: Module; overview: AdminOverviewReport | null; auditCount: number };

const modules = {
  media: { title: "Media & video", description: "Quản lý nguồn lưu trữ và video bài học.", icon: Video, note: "Cloudflare R2 chưa được kích hoạt. Chưa có dữ liệu lưu trữ hoặc chuyển mã để hiển thị." },
  security: { title: "Bảo vệ dữ liệu", description: "Theo dõi sự kiện kiểm toán và trạng thái bảo vệ dữ liệu.", icon: LockKeyhole, note: "Chưa có nguồn đo độc lập cho trạng thái mã hóa, chính sách lưu trữ và kiểm thử bảo mật." },
  reliability: { title: "Độ tin cậy", description: "Theo dõi sức khỏe backend, cơ sở dữ liệu và bộ nhớ đệm.", icon: Activity, note: "Chưa kết nối hệ thống sao lưu, RTO/RPO, kiểm thử tải hoặc điều phối rollback. Không có thao tác phục hồi trực tiếp trên màn hình này." },
  ai_quality: { title: "Chất lượng AI", description: "Theo dõi kết quả đánh giá trợ lý học tập.", icon: Sparkles, note: "Chưa có bộ dữ liệu đánh giá và kết quả kiểm định được kết nối với dashboard." },
  teacher: { title: "Giáo viên", description: "Không gian dành cho quản lý lớp và bài tập.", icon: School, note: "Dữ liệu lớp học và bài tập chưa được kết nối cho tài khoản quản trị này." },
  parent: { title: "Phụ huynh", description: "Không gian theo dõi tài khoản liên kết.", icon: Users, note: "Dữ liệu liên kết phụ huynh và học sinh chưa được kết nối cho tài khoản quản trị này." },
} as const;

export function AdminModuleStatus({ module, overview, auditCount }: Props) {
  const config = modules[module];
  const Icon = config.icon;
  const facts = module === "reliability" ? [
    { label: "PostgreSQL", value: overview?.postgresStatus || "Chưa có dữ liệu", icon: Database },
    { label: "Flyway", value: overview?.flywayStatus || "Chưa có dữ liệu", icon: ShieldCheck },
    { label: "Bộ nhớ đệm", value: overview?.redisStatus || "Chưa có dữ liệu", icon: HardDrive },
    { label: "Bộ nhớ JVM", value: overview ? `${overview.jvmMemoryUsedMb} / ${overview.jvmMemoryMaxMb} MB` : "Chưa có dữ liệu", icon: Activity },
  ] : module === "security" ? [
    { label: "Sự kiện kiểm toán đã tải", value: String(auditCount), icon: ShieldCheck },
    { label: "Tài khoản", value: overview ? String(overview.totalUsers) : "Chưa có dữ liệu", icon: Users },
  ] : module === "ai_quality" ? [
    { label: "Bài học hiện có", value: overview ? String(overview.totalLessons) : "Chưa có dữ liệu", icon: BookOpen },
    { label: "Kết quả đánh giá AI", value: "Chưa có dữ liệu", icon: Sparkles },
  ] : [];

  return <section className="min-h-[65vh] bg-white text-[#171717] dark:bg-[#111] dark:text-white" aria-label={config.title}>
    <div className="flex flex-col gap-3 border-b border-[#e9e9e9] px-6 py-7 dark:border-[#292929] sm:px-8">
      <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg border border-[#e9e9e9] dark:border-[#333]"><Icon className="h-5 w-5" aria-hidden="true" /></span><div><h2 className="text-xl font-semibold tracking-tight">{config.title}</h2><p className="mt-0.5 text-sm text-[#777] dark:text-[#aaa]">{config.description}</p></div></div>
    </div>
    {facts.length > 0 && <div className="grid border-b border-[#e9e9e9] dark:border-[#292929] sm:grid-cols-2 xl:grid-cols-4">{facts.map(({ label, value, icon: FactIcon }) => <div key={label} className="min-h-36 border-b border-r border-[#e9e9e9] p-6 dark:border-[#292929]"><div className="flex items-center justify-between gap-2 text-sm text-[#666] dark:text-[#bbb]"><span>{label}</span><FactIcon className="h-4 w-4" aria-hidden="true" /></div><p className="mt-7 text-lg font-semibold leading-snug" title={value}>{value}</p></div>)}</div>}
    <div className="p-6 sm:p-8"><div className="max-w-2xl rounded-xl border border-[#e9e9e9] bg-[#fafafa] p-5 dark:border-[#333] dark:bg-[#191919]"><p className="text-xs font-semibold uppercase tracking-wide text-[#777] dark:text-[#aaa]">Trạng thái tích hợp</p><p className="mt-2 text-sm leading-6">{config.note}</p></div></div>
  </section>;
}
