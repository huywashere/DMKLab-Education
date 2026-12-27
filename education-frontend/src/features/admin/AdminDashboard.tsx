"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileText,
  GraduationCap,
  Mail,
  MessageSquare,
  History,
  ListChecks,
  Plus,
  RefreshCw,
  Search,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Video,
  X,
} from "@/components/icons";
import { User } from "@/types";
import { api, AdminLesson, AdminOverviewReport, AdminUserItem, BackendAuditLog } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";
import { AdminOverviewPanel } from "@/features/admin/AdminOverviewPanel";
import { AdminModuleStatus } from "@/features/admin/AdminModuleStatus";
import { AdminMediaPanel } from "@/features/admin/AdminMediaPanel";
import { AdminSecurityPanel } from "@/features/admin/AdminSecurityPanel";
import { KnowledgeBasePanel } from "@/features/admin/KnowledgeBasePanel";
import { AdminLessonEditor } from "@/features/admin/AdminLessonEditor";
import { AdminContactInbox } from "@/features/admin/AdminContactInbox";
import { AdminArticles } from "@/features/admin/AdminArticles";
import { AdminQuizBuilder } from "@/features/admin/AdminQuizBuilder";
import { AdminAiConversations } from "@/features/admin/AdminAiConversations";
import { CloudLibrary } from "@/features/books/CloudLibrary";
import { AdminOpsPanel } from "@/features/admin/AdminOpsPanel";

/** Báo cáo tổng quan, người dùng (theo vai trò) và nhật ký kiểm toán, tải song song. */
const fetchDashboardData = (role: string) =>
  Promise.all([api.getAdminOverview(), api.getAdminUsers(role, ""), api.getAdminAuditLogs()]);
type DashboardData = Awaited<ReturnType<typeof fetchDashboardData>>;

export type AdminTabType =
  | "overview"
  | "media"
  | "curriculum"
  | "rbac"
  | "contact"
  | "articles"
  | "quiz"
  | "ai_questions"
  | "teacher"
  | "parent"
  | "audit"
  | "ai"
  | "security"
  | "reliability"
  | "ai_quality";

interface AdminDashboardProps {
  currentUser: User;
  onExitAdmin: () => void;
  currentTab?: AdminTabType;
  onTabChange?: (tab: AdminTabType) => void;
  hideHeaderBanner?: boolean;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  onExitAdmin,
  currentTab,
  onTabChange,
  hideHeaderBanner = false,
}) => {
  const [internalTab, setInternalTab] = useState<AdminTabType>("overview");
  const activeTab = currentTab !== undefined ? currentTab : internalTab;
  const setActiveTab = (t: AdminTabType) => {
    setInternalTab(t);
    if (onTabChange) onTabChange(t);
  };

  // Live Backend Data States
  const [overview, setOverview] = useState<AdminOverviewReport | null>(null);
  const [userList, setUserList] = useState<AdminUserItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<BackendAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState("ALL");

  // Audit Log & Analytics States
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<
    "ALL" | "RBAC" | "CONTENT" | "SECURITY"
  >("ALL");
  const [auditSearchQuery, setAuditSearchQuery] = useState("");
  const [selectedAuditLog, setSelectedAuditLog] = useState<BackendAuditLog | null>(null);

  // 1. Audit PII Masking State (Bảo vệ dữ liệu & thông tin cá nhân)
  const [isPiiMasked, setIsPiiMasked] = useState(true);

  // 2. Pagination States (Tối ưu nội dung: Phân trang bài học & người dùng)
  const [curriculumPage, setCurriculumPage] = useState(1);
  const [curriculumPageSize, setCurriculumPageSize] = useState(10);
  const [rbacPage, setRbacPage] = useState(1);
  const [rbacPageSize, setRbacPageSize] = useState(10);

  // Session Revocation for RBAC users (Thu hồi phiên đăng nhập)
  const [revokedUserIds, setRevokedUserIds] = useState<string[]>([]);

  const handleExportAdminReportCsv = () => {
    if (!overview) return;
    const rows = [
      ["Chỉ số", "Giá trị"],
      ["Tổng người dùng", String(overview.totalUsers)],
      ["Học sinh", String(overview.totalStudents)],
      ["Giáo viên", String(overview.totalTeachers)],
      ["Bài học đã xuất bản", String(overview.totalLessons)],
      ["Bài kiểm tra hoàn thành", String(overview.totalQuizzesCompleted)],
      ["Tổng điểm năng lượng", String(overview.totalEnergyPoints)],
    ];
    const csv = "\uFEFF" + rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `DMKLab_Admin_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  // Content Management (Curriculum) States (Mục 5 PDF)
  const [managedLessons, setManagedLessons] = useState<AdminLesson[]>([]);
  const [curriculumSubjects, setCurriculumSubjects] = useState<{ id: string; name: string }[]>([]);
  const [curriculumError, setCurriculumError] = useState<string | null>(null);

  const [showAddLessonModal, setShowAddLessonModal] = useState(false);
  const [editingLesson, setEditingLesson] = useState<AdminLesson | null>(null);
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonGrade, setNewLessonGrade] = useState("Lớp 5");
  const [newLessonSubject, setNewLessonSubject] = useState("Toán học");
  const [newLessonDuration, setNewLessonDuration] = useState("12");
  const [newLessonUrl, setNewLessonUrl] = useState("");
  const [selectedCurriculumGrade, setSelectedCurriculumGrade] = useState("Lớp 5");
  useEffect(() => {
    if (activeTab !== "curriculum") return;
    api.getAdminLessons()
      .then((lessons) => { setManagedLessons(lessons); setCurriculumError(null); })
      .catch((error) => setCurriculumError(error instanceof Error ? error.message : "Không thể tải bài giảng."));
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "curriculum") return;
    api.getGrades().then(async (grades) => {
      const grade = grades.find((item) => item.name === newLessonGrade);
      if (!grade) { setCurriculumSubjects([]); return; }
      const subjects = await api.getSubjects(grade.id);
      setCurriculumSubjects(subjects.map(({ id, name }) => ({ id, name })));
      if (subjects.length > 0) setNewLessonSubject(subjects[0].name);
    }).catch(() => setCurriculumSubjects([]));
  }, [activeTab, newLessonGrade]);

  // Admin AI Chat State
  const [adminAiMessages, setAdminAiMessages] = useState<
    { role: "user" | "assistant"; text: string; time: string }[]
  >([
    {
      role: "assistant",
      text: "Xin chào Quản trị viên! Tôi là Trợ lý AI Quản trị K-12. Tôi có thể hỗ trợ giải thích quy trình vận hành, chính sách bảo mật RBAC, hoặc hướng dẫn kiểm tra hiệu năng hệ thống.",
      time: "09:00",
    },
  ]);
  const [adminAiInput, setAdminAiInput] = useState("");
  const [isAdminAiTyping, setIsAdminAiTyping] = useState(false);

  // Tải dữ liệu thật từ backend: báo cáo tổng quan, người dùng (theo vai trò) và nhật ký kiểm toán.
  const applyDashboardData = ([ovData, usersData, logsData]: DashboardData) => {
    setOverview(ovData);
    setUserList(usersData);
    setAuditLogs(logsData);
    setLoadError(null);
  };

  const loadDashboardData = () => {
    setIsLoading(true);
    fetchDashboardData(roleFilter)
      .then(applyDashboardData)
      .catch((err) => setLoadError(getErrorMessage(err, "Không tải được dữ liệu quản trị.")))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    let cancelled = false;
    fetchDashboardData(roleFilter)
      .then(([ovData, usersData, logsData]) => {
        if (cancelled) return;
        setOverview(ovData);
        setUserList(usersData);
        setAuditLogs(logsData);
        setLoadError(null);
      })
      .catch((err) => !cancelled && setLoadError(getErrorMessage(err, "Không tải được dữ liệu quản trị.")))
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [roleFilter]);

  const refreshAuditLogs = () => {
    api.getAdminAuditLogs().then(setAuditLogs).catch(() => undefined);
  };

  // Bật/tắt tài khoản (ghi nhật ký kiểm toán ở backend)
  const handleToggleUser = async (userId: string, currentActive: boolean) => {
    try {
      const updated = await api.toggleUserStatus(userId, !currentActive);
      setUserList((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      refreshAuditLogs();
    } catch (err) {
      alert("Không thể thay đổi trạng thái: " + getErrorMessage(err, "lỗi không xác định"));
    }
  };

  // Cùng quy tắc với AdminController.checkCanManage ở backend; backend vẫn là nơi kiểm tra cuối cùng.
  const isSuperAdmin = currentUser.role === "SUPER_ADMIN";
  const canManage = (u: AdminUserItem) =>
    u.id !== currentUser.id && (isSuperAdmin || (u.role !== "ADMIN" && u.role !== "SUPER_ADMIN"));
  const assignableRoles = isSuperAdmin
    ? ["STUDENT", "TEACHER", "PARENT", "ADMIN", "SUPER_ADMIN"]
    : ["STUDENT", "TEACHER", "PARENT"];

  const handleChangeRole = async (u: AdminUserItem, role: string) => {
    if (role === u.role) return;
    if (!confirm(`Đổi vai trò của @${u.username} từ ${u.role} sang ${role}? Người này sẽ bị đăng xuất khỏi mọi thiết bị.`)) return;
    try {
      const updated = await api.changeUserRole(u.id, role);
      setUserList((prev) => prev.map((item) => (item.id === u.id ? updated : item)));
      refreshAuditLogs();
    } catch (err) {
      alert("Không thể đổi vai trò: " + getErrorMessage(err, "lỗi không xác định"));
    }
  };

  // Tên hiển thị của người thực hiện trong nhật ký: tra theo danh sách người dùng đã tải.
  const actorOf = (userId?: string) => {
    const user = userId ? userList.find((u) => u.id === userId) : undefined;
    return user
      ? { name: user.fullName || user.username, role: user.role }
      : { name: userId ? `Người dùng ${userId.slice(0, 8)}` : "Hệ thống", role: "" };
  };

  // Send message to Admin AI Assistant (Mục 9.2 PDF)
  const handleSendAdminAi = async (promptText?: string) => {
    const text = promptText || adminAiInput;
    if (!text.trim()) return;

    const userMsg = {
      role: "user" as const,
      text,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setAdminAiMessages((prev) => [...prev, userMsg]);
    if (!promptText) setAdminAiInput("");
    setIsAdminAiTyping(true);

    try {
      const res = await api.sendAdminChat(text);
      if (res && res.reply) {
        setAdminAiMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: res.reply,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
        setIsAdminAiTyping(false);
        return;
      }
    } catch {
      // Show the service failure to the administrator.
    }

      setAdminAiMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "Trợ lý AI hiện không phản hồi. Vui lòng kiểm tra kết nối backend và thử lại.",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
      setIsAdminAiTyping(false);
  };

  // Helper to mask IP address
  const maskIp = (ip?: string) => {
    if (!ip) return "N/A";
    if (!isPiiMasked) return ip;
    if (ip.includes(":")) {
      // IPv6: chỉ giữ 2 nhóm đầu (loopback "::1" / "0:0:...:1" vẫn hiện là địa chỉ nội bộ).
      if (ip === "::1" || /^(0:){7}1$/.test(ip)) return "localhost";
      return ip.split(":").slice(0, 2).join(":") + ":****";
    }
    return ip.replace(/\.\d+\.\d+$/, ".***.***");
  };

  // Helper to mask PII in details
  const maskPiiDetails = (text?: string) => {
    if (!text) return "";
    if (!isPiiMasked) return text;
    return text
      .replace(
        /([a-zA-Z0-9_\-\.]+)@([a-zA-Z0-9_\-\.]+)\.([a-zA-Z]{2,5})/g,
        (_m, u, d, e) => `${u.slice(0, 1)}***@${d}.${e}`
      )
      .replace(/\b(\+84|0)(3|5|7|8|9)[0-9]{8}\b/g, "$1***")
      .replace(/\b[0-9]{9,12}\b/g, (m) => m.slice(0, 3) + "******");
  };

  // Handler for Session Revocation on RBAC User
  const handleAdminRevokeUserSession = async (userId: string, username: string) => {
    try {
      await api.revokeUserSessions(userId);
      setRevokedUserIds((prev) => [...prev, userId]);
      refreshAuditLogs();
      alert(`Đã thu hồi phiên đăng nhập của tài khoản @${username}.`);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Không thể thu hồi phiên đăng nhập.");
    }
  };

  return (
    <div className={activeTab === "overview" || ["media", "teacher", "parent", "security", "reliability", "ai_quality"].includes(activeTab) ? "pb-12" : "crm-admin-subpage pb-12"}>
      {/* Top Banner Header & Nav Tabs (Only show if not in standalone admin portal) */}
      {!hideHeaderBanner && (
        <>
          <div className="bg-[#0B2147] text-white p-6 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded text-[11px] font-extrabold bg-[#14BF96] text-white uppercase tracking-wider">
                  Cổng Quản Trị Hệ Thống (CMS)
                </span>
                <span className="text-xs text-slate-300">
                  Modular Monolith Architecture · Spring Boot 3.3.4
                </span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight mt-1">
                Trung Tâm Vận Hành & Quản Lý K–12
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                Quản trị nội dung, media streaming HLS, phân quyền RBAC và kiểm soát chi phí AI.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start md:self-auto">
              <button
                onClick={loadDashboardData}
                title="Làm mới dữ liệu từ Database"
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
              </button>
              <button onClick={onExitAdmin} className="dmk-btn-secondary text-xs cursor-pointer">
                Quay lại giao diện Học sinh
              </button>
            </div>
          </div>

          <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pb-2 no-scrollbar text-xs font-bold">
            {[
              { key: "overview", label: "Tổng Quan Hệ Thống", icon: Activity },
              { key: "audit", label: "Nhật Ký Kiểm Toán (Audit & PII)", icon: ShieldCheck },
              { key: "security", label: "Bảo Vệ Dữ Liệu & Quyền Riêng Tư", icon: ShieldAlert },
              { key: "reliability", label: "Độ Tin Cậy, Backup & Rollback", icon: Server },
              { key: "ai_quality", label: "Kiểm Định Chất Lượng AI K-12", icon: CheckCircle2 },
              { key: "curriculum", label: "Quản Lý Bài Học & Phân Trang", icon: BookOpen },
              { key: "media", label: "Tối Ưu CDN, HLS & Caching", icon: Video },
              { key: "quiz", label: "Câu hỏi trắc nghiệm", icon: ListChecks },
              { key: "articles", label: "Bài viết", icon: FileText },
              { key: "rbac", label: "Người Dùng & Phân Quyền", icon: Users },
    { key: "contact", label: "Hộp Thư Liên Hệ", icon: Mail },
              { key: "ai_questions", label: "Hỏi Đáp Gia Sư AI", icon: MessageSquare },
              { key: "teacher", label: "Không Gian Giáo Viên", icon: GraduationCap },
              { key: "parent", label: "Cổng Phụ Huynh", icon: UserCheck },
              { key: "ai", label: "Trợ Lý AI Quản Trị", icon: Bot },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as AdminTabType)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? "bg-[#0B2147] text-white shadow-sm"
                      : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? "text-[#14BF96]" : "text-slate-400"}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {loadError && (
        <div role="alert" className="border-b border-rose-200 bg-rose-50 px-6 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">
          {loadError}
        </div>
      )}

      {activeTab === "overview" && (
        <AdminOverviewPanel
          overview={overview}
          users={userList}
          loading={isLoading}
          onExport={handleExportAdminReportCsv}
          onOpenUsers={() => setActiveTab("rbac")}
          onOpenCurriculum={() => setActiveTab("curriculum")}
        />
      )}

      {/* 2. Tab Quản Lý Media & Video */}
      {/* Bên dưới: mọi tài liệu đang có trên Cloudinary (kể cả tệp tải thẳng trên trang Cloudinary), như học sinh thấy ở trang Sách. */}
      {activeTab === "media" && (<><AdminMediaPanel onActivity={refreshAuditLogs} /><CloudLibrary /></>)}
      {activeTab === "contact" && <AdminContactInbox onActivity={refreshAuditLogs} />}
      {activeTab === "articles" && <AdminArticles onActivity={refreshAuditLogs} />}
      {activeTab === "quiz" && <AdminQuizBuilder onActivity={refreshAuditLogs} />}
      {activeTab === "ai_questions" && <AdminAiConversations onActivity={refreshAuditLogs} />}

      {activeTab === "security" && (<><AdminSecurityPanel /><AdminOpsPanel onActivity={refreshAuditLogs} /></>)}

      {activeTab === "rbac" && (
        <div className="space-y-5 bg-white p-4 text-sm dark:bg-[#111] sm:p-6 lg:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-xl tracking-tight text-slate-900 dark:text-white">
                Người dùng
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Quản lý tài khoản, vai trò và trạng thái truy cập.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white dark:border-[#333] dark:bg-[#1a1a1a] dark:text-slate-200"
              >
                <option value="ALL">Tất cả vai trò</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                <option value="ADMIN">ADMIN</option>
                <option value="TEACHER">TEACHER</option>
                <option value="STUDENT">STUDENT</option>
                <option value="PARENT">PARENT</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden dark:border-[#2a2a2a]">
              <thead className="bg-slate-100 text-slate-700 font-bold dark:bg-[#1a1a1a] dark:text-slate-300 dark:border-[#2a2a2a]">
                <tr>
                  <th className="p-3">Họ và Tên</th>
                  <th className="p-3">Tên đăng nhập / Email</th>
                  <th className="p-3">Vai Trò (Role)</th>
                  <th className="p-3">Điểm Năng Lượng</th>
                  <th className="p-3">Trạng Thái</th>
                  <th className="p-3 text-right">Phiên & Hành Động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-[#262626] dark:text-slate-300">
                {userList
                  .filter((u) => roleFilter === "ALL" || u.role === roleFilter)
                  .slice((rbacPage - 1) * rbacPageSize, rbacPage * rbacPageSize)
                  .map((u) => {
                    const isRevoked = revokedUserIds.includes(u.id);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition dark:hover:bg-white/5">
                        <td className="p-3 font-bold text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-2">
                            <img
                              src={
                                u.avatarUrl ||
                                `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`
                              }
                              alt=""
                              className="w-7 h-7 rounded-full bg-slate-100"
                            />
                            <span>{u.fullName}</span>
                          </div>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          <div>@{u.username}</div>
                          <div className="text-slate-400 dark:text-slate-500">{maskPiiDetails(u.email)}</div>
                        </td>
                        <td className="p-3">
                          {canManage(u) ? (
                            <select
                              value={u.role}
                              onChange={(e) => handleChangeRole(u, e.target.value)}
                              aria-label={`Vai trò của @${u.username}`}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 dark:border-[#333] dark:bg-[#1a1a1a] dark:text-slate-200"
                            >
                              {(assignableRoles.includes(u.role) ? assignableRoles : [u.role, ...assignableRoles]).map((r) => (
                                <option key={r} value={r}>{r}</option>
                              ))}
                            </select>
                          ) : (
                          <span
                            className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                              u.role === "SUPER_ADMIN"
                                ? "bg-purple-100 text-purple-800"
                                : u.role === "ADMIN"
                                  ? "bg-indigo-100 text-indigo-800"
                                  : u.role === "TEACHER"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-blue-100 text-blue-800"
                            }`}
                          >
                            {u.role}
                          </span>
                          )}
                        </td>
                        <td className="p-3 font-bold text-amber-600">
                          {u.energyPoints.toLocaleString()} pts
                        </td>
                        <td className="p-3">
                          <span
                            className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                              u.active
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {u.active ? "Hoạt động" : "Đã khóa"}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAdminRevokeUserSession(u.id, u.username)}
                              disabled={isRevoked}
                              className={`text-[10px] font-bold px-2 py-1 rounded transition cursor-pointer border ${
                                isRevoked
                                  ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                                  : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                              }`}
                              title="Buộc đăng xuất khỏi tất cả thiết bị"
                            >
                              {isRevoked ? "Đã thu hồi phiên" : "Thu hồi phiên"}
                            </button>
                            <button
                              onClick={() => handleToggleUser(u.id, u.active)}
                              disabled={!canManage(u)}
                              title={canManage(u) ? undefined : "Không thể khoá tài khoản này"}
                              className={`text-[10px] font-bold px-2.5 py-1 rounded transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                                u.active
                                  ? "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#222] dark:text-slate-300 dark:hover:bg-[#2e2e2e]"
                                  : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                              }`}
                            >
                              {u.active ? "Khóa" : "Kích hoạt"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {/* RBAC Pagination Controls */}
          {(() => {
            const filteredUsers = userList.filter(
              (u) => roleFilter === "ALL" || u.role === roleFilter
            );
            const totalPages = Math.max(1, Math.ceil(filteredUsers.length / rbacPageSize));
            return (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <span>Hiển thị</span>
                  <select
                    value={rbacPageSize}
                    onChange={(e) => {
                      setRbacPageSize(Number(e.target.value));
                      setRbacPage(1);
                    }}
                    className="px-2 py-1 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 dark:border-[#333] dark:bg-[#1a1a1a] dark:text-slate-200"
                  >
                    <option value={10}>10 tài khoản / trang</option>
                    <option value={25}>25 tài khoản / trang</option>
                    <option value={50}>50 tài khoản / trang</option>
                  </select>
                  <span>trên tổng {filteredUsers.length} người dùng</span>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                  <button
                    disabled={rbacPage <= 1}
                    onClick={() => setRbacPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 dark:border-[#333] dark:hover:bg-white/10 disabled:opacity-40 transition cursor-pointer font-bold flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Trang trước</span>
                  </button>
                  <span className="px-3 py-1 font-mono font-bold bg-slate-100 rounded-lg text-slate-800 dark:bg-[#1f1f1f] dark:text-slate-200">
                    Trang {rbacPage} / {totalPages}
                  </span>
                  <button
                    disabled={rbacPage >= totalPages}
                    onClick={() => setRbacPage((p) => p + 1)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 dark:border-[#333] dark:hover:bg-white/10 disabled:opacity-40 transition cursor-pointer font-bold flex items-center gap-1"
                  >
                    <span>Trang sau</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 4. Tab Nhật Ký Kiểm Toán (Audit Logs - Mục 5 & 10.1 PDF) */}
      {activeTab === "audit" && (
        <div className="space-y-5 bg-white p-4 dark:bg-[#111] sm:p-6 lg:p-8">
          {/* Header & Description */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  Audit Trail & Compliance
                </span>
                <span className="text-[11px] text-slate-400">
                  Ghi tự động bởi máy chủ
                </span>
              </div>
              <h3 className="mt-1 flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                <ShieldCheck className="w-5 h-5 text-[#14BF96]" />
                Nhật ký kiểm toán
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Theo dõi ai đã sửa nội dung, thay đổi quyền hoặc xóa dữ liệu nhằm đảm bảo tính minh
                bạch và an toàn K–12.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsPiiMasked(!isPiiMasked)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer border ${
                  isPiiMasked
                    ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950 dark:text-rose-300"
                }`}
                title="Chính sách bảo vệ K-12: Ẩn thông tin cá nhân (Email, IP, SĐT) trong log"
              >
                {isPiiMasked ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                )}
                <span>
                  {isPiiMasked
                    ? "🛡️ PII Masking: Bật (Che Giấu IP/Email)"
                    : "⚠️ PII Unmasked (Hiển Thị Đầy Đủ)"}
                </span>
              </button>
              <span className="text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold">
                {auditLogs.length} sự kiện kiểm toán
              </span>
            </div>
          </div>

          {/* Search Bar & Category Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search query input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={auditSearchQuery}
                onChange={(e) => setAuditSearchQuery(e.target.value)}
                placeholder="Tìm theo hành động, người thực hiện, tài nguyên hoặc IP..."
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-[#5146C9]"
              />
              {auditSearchQuery && (
                <button
                  onClick={() => setAuditSearchQuery("")}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 text-xs font-bold"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Category filter pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { key: "ALL", label: `Tất cả (${auditLogs.length})` },
                { key: "RBAC", label: "Thay đổi quyền & RBAC" },
                { key: "CONTENT", label: "Sửa/Xóa nội dung" },
                { key: "SECURITY", label: "Bảo mật & Cấp quyền" },
              ].map((cat) => (
                <button
                  key={cat.key}
                  onClick={() => setAuditCategoryFilter(cat.key as typeof auditCategoryFilter)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    auditCategoryFilter === cat.key
                      ? "bg-[#5146C9] text-white shadow-2xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Audit Records Table */}
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-750">
                <tr>
                  <th className="p-3.5 whitespace-nowrap">Thời Gian (GMT+7)</th>
                  <th className="p-3.5 whitespace-nowrap">Người Thực Hiện (Actor)</th>
                  <th className="p-3.5 whitespace-nowrap">Thao Tác</th>
                  <th className="p-3.5 whitespace-nowrap">Tài Nguyên Tác Động</th>
                  <th className="p-3.5">Chi Tiết Vết Thay Đổi</th>
                  <th className="p-3.5 whitespace-nowrap">Địa Chỉ IP</th>
                  <th className="p-3.5 text-right whitespace-nowrap">Chi Tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {(() => {
                  const filtered = auditLogs.filter((log) => {
                    if (auditCategoryFilter === "RBAC") {
                      const isRbac = [
                        "UPDATE_USER_ROLE",
                        "ENABLE_USER",
                        "DISABLE_USER",
                        "ROLE",
                        "STATUS",
                      ].some((k) => log.action.includes(k) || log.resourceType === "USER");
                      if (!isRbac) return false;
                    } else if (auditCategoryFilter === "CONTENT") {
                      const isContent = [
                        "LESSON",
                        "DELETE",
                        "UPDATE",
                        "CREATE",
                        "PUBLISH",
                        "MEDIA",
                      ].some(
                        (k) =>
                          log.action.includes(k) ||
                          log.resourceType === "LESSON" ||
                          log.resourceType === "COURSE"
                      );
                      if (!isContent) return false;
                    } else if (auditCategoryFilter === "SECURITY") {
                      const isSec = [
                        "TOKEN",
                        "REQUEST_UPLOAD_URL",
                        "AUTH",
                        "LOGIN",
                        "SECURITY",
                      ].some((k) => log.action.includes(k) || log.resourceType === "MEDIA_ASSET");
                      if (!isSec) return false;
                    }

                    if (auditSearchQuery.trim()) {
                      const q = auditSearchQuery.toLowerCase();
                      const match =
                        log.action.toLowerCase().includes(q) ||
                        (log.details && log.details.toLowerCase().includes(q)) ||
                        log.resourceType.toLowerCase().includes(q) ||
                        (log.resourceId && log.resourceId.toLowerCase().includes(q)) ||
                        (log.ipAddress && log.ipAddress.toLowerCase().includes(q));
                      if (!match) return false;
                    }

                    return true;
                  });

                  if (filtered.length === 0) {
                    return (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-400">
                          Không tìm thấy bản ghi kiểm toán nào phù hợp với bộ lọc hiện tại.
                        </td>
                      </tr>
                    );
                  }

                  return filtered.map((log) => {
                    const isDanger =
                      log.action.includes("DELETE") || log.action.includes("DISABLE");
                    const isWarning = log.action.includes("ROLE") || log.action.includes("STATUS");
                    const isSuccess =
                      log.action.includes("CREATE") ||
                      log.action.includes("ENABLE") ||
                      log.action.includes("PUBLISH");

                    return (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                      >
                        <td className="p-3.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString("vi-VN")}
                        </td>
                        <td className="p-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <img
                              src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${log.userId || "admin"}`}
                              alt=""
                              className="w-6 h-6 rounded-full bg-slate-100 shrink-0"
                            />
                            <div>
                              <p className="font-bold text-slate-900 dark:text-slate-100 text-[11px]">
                                {actorOf(log.userId).name}
                              </p>
                              {actorOf(log.userId).role && (
                                <span className="text-[9px] font-bold text-slate-400 uppercase">
                                  {actorOf(log.userId).role}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold font-mono border ${
                              isDanger
                                ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900"
                                : isWarning
                                  ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900"
                                  : isSuccess
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900"
                                    : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900"
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="p-3.5 whitespace-nowrap">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {log.resourceType}
                          </span>
                          {log.resourceId && (
                            <span className="block text-[10px] text-slate-400 font-mono">
                              #{log.resourceId}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 max-w-xs md:max-w-md">
                          <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                            {maskPiiDetails(log.details) || "Thực hiện thao tác trên hệ thống"}
                          </p>
                        </td>
                        <td className="p-3.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {maskIp(log.ipAddress)}
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap">
                          <button
                            onClick={() => setSelectedAuditLog(log)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#5146C9] dark:text-blue-400 font-bold text-[11px] transition cursor-pointer"
                          >
                            Chi tiết
                          </button>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>

          {/* Audit Log Diff / Snapshot Modal */}
          {selectedAuditLog && (
            <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-[#131E35] rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 animate-in fade-in zoom-in-95 text-slate-800 dark:text-slate-100">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <History className="w-5 h-5 text-[#5146C9]" />
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-slate-100">
                      Chi tiết bản ghi kiểm toán
                    </h4>
                  </div>
                  <button
                    onClick={() => setSelectedAuditLog(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 font-mono">
                    <div>
                      <span className="text-slate-400 block text-[10px]">MÃ LOG:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {selectedAuditLog.id}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">THỜI GIAN:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {new Date(selectedAuditLog.createdAt).toLocaleString("vi-VN")}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">THAO TÁC:</span>
                      <span className="font-bold text-[#5146C9]">{selectedAuditLog.action}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">IP TRUY CẬP:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {maskIp(selectedAuditLog.ipAddress)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Mô tả hành động:
                    </span>
                    <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800 text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                      {maskPiiDetails(selectedAuditLog.details) || "Không có mô tả."}
                    </p>
                  </div>

                  <div>
                    <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Bản ghi gốc (JSON):
                    </span>
                    <pre className="p-3 rounded-xl bg-slate-900 text-emerald-400 font-mono text-[11px] overflow-x-auto max-h-40">
                      {JSON.stringify(
                        {
                          ...selectedAuditLog,
                          ipAddress: maskIp(selectedAuditLog.ipAddress),
                          details: maskPiiDetails(selectedAuditLog.details),
                          actor: actorOf(selectedAuditLog.userId),
                        },
                        null,
                        2
                      )}
                    </pre>
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => setSelectedAuditLog(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. Tab Trợ Lý AI Quản Trị (Admin AI) */}
      {activeTab === "ai" && (
        <div className="space-y-5 bg-white p-4 dark:bg-[#111] sm:p-6 lg:p-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#171717] text-white flex items-center justify-center">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Trợ lý AI quản trị
              </h3>
              <p className="text-xs text-slate-500">
                Hỗ trợ tra cứu tài liệu vận hành và hướng dẫn cấu hình hệ thống (Không tự ý thực thi
                SQL).
              </p>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#e9e9e9] bg-[#fafafa] p-4 text-xs text-[#333] dark:border-[#333] dark:bg-[#191919] dark:text-white">
            <p className="font-bold">Các câu hỏi mẫu dành cho quản trị viên:</p>
            <div className="flex flex-wrap gap-2">
              {[
                "Làm thế nào để tăng hạn mức token OpenAI cho kỳ thi?",
                "Quy trình thu hồi quyền của tài khoản giáo viên đã nghỉ việc?",
                "Hướng dẫn kiểm tra log truy vấn chậm qua PostgreSQL EXPLAIN",
                "Cách xem báo cáo tổng quan hệ thống qua API",
              ].map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendAdminAi(q)}
                  className="cursor-pointer rounded-full border border-[#e9e9e9] bg-white px-3 py-1.5 text-left text-[#333] transition hover:bg-[#eee] dark:border-[#333] dark:bg-[#222] dark:text-white"
                >
                  &ldquo;{q}&rdquo;
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Chat Messages */}
          <div className="max-h-80 space-y-3 overflow-y-auto rounded-xl border border-[#e9e9e9] bg-[#fafafa] p-4 dark:border-[#333] dark:bg-[#191919]">
            {adminAiMessages.map((m, idx) => (
              <div
                key={idx}
                className={`flex gap-3 text-xs ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {m.role === "assistant" && (
                  <div className="w-7 h-7 rounded-lg bg-[#171717] text-white flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`p-3.5 rounded-2xl max-w-[80%] space-y-1 ${
                    m.role === "user"
                      ? "bg-[#171717] text-white rounded-tr-none"
                      : "bg-white text-slate-800 border border-slate-200 shadow-sm rounded-tl-none"
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                  <span
                    className={`text-[10px] block text-right ${m.role === "user" ? "text-slate-300" : "text-slate-400"}`}
                  >
                    {m.time}
                  </span>
                </div>
              </div>
            ))}

            {isAdminAiTyping && (
              <div className="flex gap-2 items-center text-xs text-slate-600 italic">
                <Bot className="w-4 h-4 animate-spin" />
                <span>Trợ lý AI đang tra cứu hướng dẫn hệ thống...</span>
              </div>
            )}
          </div>

          {/* Chat Input */}
          <div className="flex gap-2">
            <input
              type="text"
              value={adminAiInput}
              onChange={(e) => setAdminAiInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendAdminAi()}
              placeholder="Nhập câu hỏi quản trị hoặc yêu cầu hướng dẫn nghiệp vụ..."
              className="flex-1 px-4 py-2.5 rounded-lg border border-[#e9e9e9] text-xs focus:ring-2 focus:ring-black outline-none dark:border-[#333] dark:bg-[#191919]"
            />
            <button
              onClick={() => handleSendAdminAi()}
              disabled={!adminAiInput.trim() || isAdminAiTyping}
              className="px-4 py-2.5 rounded-full bg-[#171717] hover:bg-[#333] disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Gửi</span>
            </button>
          </div>

          {/* Kho tài liệu cho gia sư AI: tài liệu tải lên được dùng để trả lời đúng chủ đề bài học. */}
          <div className="border-t border-[#e9e9e9] pt-6 dark:border-[#292929]">
            <KnowledgeBasePanel />
          </div>
        </div>
      )}

      {/* 6. Tab Quản Lý Nội Dung & Bài Học (Content Management CRUD - Mục 5 PDF) */}
      {activeTab === "curriculum" && (
        <div className="space-y-6 bg-white p-4 text-sm dark:bg-[#111] sm:p-6 lg:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                <BookOpen className="w-5 h-5 text-[#14BF96]" />
                Bài học & khóa học
              </h3>
              <p className="text-slate-500 mt-0.5">
                Quản lý bài giảng video, câu hỏi quiz và trạng thái xuất bản theo từng khối lớp
                K-12.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowAddLessonModal(true)}
              className="bg-[#171717] hover:bg-[#333] text-white font-semibold text-xs px-3.5 py-2 rounded-full flex items-center gap-1.5 cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm Bài Giảng Mới</span>
            </button>
          </div>
          </div>

          <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{curriculumError || "Danh sách bài giảng được tải từ cơ sở dữ liệu. Chỉ bài đã xuất bản mới hiện cho học sinh."}</p>

          {/* Grade Selector Pills */}
          <div className="space-y-2">
            <p className="font-bold text-slate-400 uppercase tracking-wider text-[11px]">
              Chọn khối lớp quản lý:
            </p>
            <div className="flex overflow-x-auto gap-1.5 pb-2 no-scrollbar">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                <button
                  key={g}
                  onClick={() => {
                    setSelectedCurriculumGrade(`Lớp ${g}`);
                    setCurriculumPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs transition shrink-0 cursor-pointer ${
                    selectedCurriculumGrade === `Lớp ${g}`
                      ? "bg-[#5146C9] text-white shadow-xs"
                      : "bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-[#222] dark:hover:bg-[#2e2e2e] dark:text-slate-200"
                  }`}
                >
                  Lớp {g}
                </button>
              ))}
            </div>
          </div>

          {/* Lessons Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden dark:border-[#2a2a2a]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 font-bold dark:bg-[#1a1a1a] dark:text-slate-300 dark:border-[#2a2a2a] border-b border-slate-200">
                <tr>
                  <th className="p-3">Tên Bài Giảng</th>
                  <th className="p-3">Môn & Khối Lớp</th>
                  <th className="p-3">Thời Lượng</th>
                  <th className="p-3">Trạng Thái Xuất Bản</th>
                  <th className="p-3 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-[#262626] dark:text-slate-300">
                {(() => {
                  const filteredLessons = managedLessons.filter(
                    (l) => l.grade === selectedCurriculumGrade
                  );
                  const pagedLessons = filteredLessons.slice(
                    (curriculumPage - 1) * curriculumPageSize,
                    curriculumPage * curriculumPageSize
                  );

                  if (pagedLessons.length === 0) {
                    return (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-slate-400">
                          Chưa có bài giảng nào trong {selectedCurriculumGrade}.
                        </td>
                      </tr>
                    );
                  }

                  return pagedLessons.map((lesson) => (
                    <tr key={lesson.id} className="hover:bg-slate-50 transition dark:hover:bg-white/5">
                      <td className="p-3 font-bold text-slate-900 dark:text-slate-100">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-md bg-blue-50 text-[#5146C9] flex items-center justify-center shrink-0 dark:bg-blue-500/15 dark:text-blue-300">
                            <Video className="w-3.5 h-3.5" />
                          </div>
                          <span>{lesson.title}</span>
                        </div>
                      </td>
                      <td className="p-3 font-medium text-slate-600 dark:text-slate-400">
                        {lesson.subject} · {lesson.grade}
                      </td>
                      <td className="p-3 text-slate-500 font-mono dark:text-slate-400">
                        {Math.round(lesson.durationSeconds / 60)} phút
                      </td>
                      <td className="p-3">
                        <button
                          onClick={async () => {
                            try {
                              const updated = await api.setAdminLessonPublication(lesson.id, !lesson.published);
                              setManagedLessons((prev) => prev.map((item) => item.id === lesson.id ? updated : item));
                              refreshAuditLogs();
                            } catch (error) {
                              alert(error instanceof Error ? error.message : "Không thể cập nhật bài giảng.");
                            }
                          }}
                          className={`flex items-center gap-1 font-bold px-2.5 py-1 rounded transition cursor-pointer ${
                            lesson.published
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                          }`}
                        >
                          {lesson.published ? <Check className="w-3 h-3" /> : null}
                          <span>
                            {lesson.published ? "Đã Xuất Bản" : "Bản Nháp (Chưa công khai)"}
                          </span>
                        </button>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => setEditingLesson(lesson)}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#222] dark:text-slate-200 dark:hover:bg-[#2e2e2e] transition cursor-pointer"
                          title="Sửa bài giảng và câu hỏi"
                          aria-label={`Sửa bài giảng ${lesson.title}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={async () => {
                            if (!confirm(`Bạn có chắc chắn muốn xóa bài giảng: "${lesson.title}"?`)) return;
                            try {
                              await api.deleteAdminLesson(lesson.id);
                              setManagedLessons((prev) => prev.filter((item) => item.id !== lesson.id));
                              refreshAuditLogs();
                            } catch (error) {
                              alert(error instanceof Error ? error.message : "Không thể xóa bài giảng.");
                            }
                          }}
                          className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25 transition cursor-pointer"
                          title="Xóa bài giảng"
                          aria-label={`Xóa bài giảng ${lesson.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        </div>
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>

          {/* Curriculum Pagination Controls */}
          {(() => {
            const totalItems = managedLessons.filter(
              (l) => l.grade === selectedCurriculumGrade
            ).length;
            const totalPages = Math.max(1, Math.ceil(totalItems / curriculumPageSize));
            return (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <span>Hiển thị</span>
                  <select
                    value={curriculumPageSize}
                    onChange={(e) => {
                      setCurriculumPageSize(Number(e.target.value));
                      setCurriculumPage(1);
                    }}
                    className="px-2 py-1 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 dark:border-[#333] dark:bg-[#1a1a1a] dark:text-slate-200"
                  >
                    <option value={10}>10 bài học / trang</option>
                    <option value={25}>25 bài học / trang</option>
                    <option value={50}>50 bài học / trang</option>
                  </select>
                  <span>
                    trên tổng {totalItems} bài ({selectedCurriculumGrade})
                  </span>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                  <button
                    disabled={curriculumPage <= 1}
                    onClick={() => setCurriculumPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 dark:border-[#333] dark:hover:bg-white/10 disabled:opacity-40 transition cursor-pointer font-bold flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Trang trước</span>
                  </button>
                  <span className="px-3 py-1 font-mono font-bold bg-slate-100 rounded-lg text-slate-800 dark:bg-[#1f1f1f] dark:text-slate-200">
                    Trang {curriculumPage} / {totalPages}
                  </span>
                  <button
                    disabled={curriculumPage >= totalPages}
                    onClick={() => setCurriculumPage((p) => p + 1)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 dark:border-[#333] dark:hover:bg-white/10 disabled:opacity-40 transition cursor-pointer font-bold flex items-center gap-1"
                  >
                    <span>Trang sau</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}

          {editingLesson && (
            <AdminLessonEditor
              key={editingLesson.id}
              lesson={editingLesson}
              onClose={() => setEditingLesson(null)}
              onSaved={(updated) => {
                setManagedLessons((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
                setEditingLesson(updated);
                refreshAuditLogs();
              }}
            />
          )}

          {/* Modal Thêm Bài Giảng Mới */}
          {showAddLessonModal && (
            <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="font-extrabold text-slate-900 text-base">
                    Thêm Bài Giảng Mới Vào Chương Trình K-12
                  </h4>
                  <button
                    onClick={() => setShowAddLessonModal(false)}
                    className="text-slate-400 hover:text-slate-600 font-bold"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Tiêu đề bài giảng:
                    </label>
                    <input
                      type="text"
                      value={newLessonTitle}
                      onChange={(e) => setNewLessonTitle(e.target.value)}
                      placeholder="VD: Phép nhân và chia hai phân số"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#5146C9]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">Khối lớp:</label>
                      <select
                        value={newLessonGrade}
                        onChange={(e) => setNewLessonGrade(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                          <option key={g} value={`Lớp ${g}`}>
                            Lớp {g}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-bold mb-1">Môn học:</label>
                      <select
                        value={newLessonSubject}
                        onChange={(e) => setNewLessonSubject(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                      >
                        {curriculumSubjects.map((subject) => <option key={subject.id} value={subject.name}>{subject.name}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Thời lượng ước tính (phút):
                    </label>
                    <input
                      type="number"
                      value={newLessonDuration}
                      onChange={(e) => setNewLessonDuration(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#5146C9]"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      URL Video (HLS CDN hoặc MP4):
                    </label>
                    <input
                      type="text"
                      value={newLessonUrl}
                      onChange={(e) => setNewLessonUrl(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#5146C9]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => setShowAddLessonModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 transition cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    onClick={async () => {
                      if (!newLessonTitle.trim()) { alert("Vui lòng nhập tiêu đề bài giảng!"); return; }
                      const subject = curriculumSubjects.find((item) => item.name === newLessonSubject);
                      if (!subject) { alert("Hãy chọn môn học đã có trong cơ sở dữ liệu."); return; }
                      try {
                        const created = await api.createAdminLesson({
                          subjectId: subject.id, title: newLessonTitle.trim(), videoUrl: newLessonUrl,
                          durationSeconds: (parseInt(newLessonDuration) || 0) * 60, published: true,
                        });
                        setManagedLessons((prev) => [created, ...prev]);
                        refreshAuditLogs();
                        setShowAddLessonModal(false);
                        setNewLessonTitle("");
                      } catch (error) {
                        alert(error instanceof Error ? error.message : "Không thể tạo bài giảng.");
                      }
                    }}
                    className="dmk-btn-primary text-xs px-5 py-2 cursor-pointer"
                  >
                    Lưu & Xuất Bản Ngay
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. Tab Không Gian Giáo Viên (Teacher Workspace) */}
      {(["teacher", "parent", "reliability", "ai_quality"] as const).map((module) =>
        activeTab === module ? <AdminModuleStatus key={module} module={module} overview={overview} auditCount={auditLogs.length} /> : null
      )}

    </div>
  );
};
