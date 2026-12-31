"use client";

import React, { useState, useEffect } from "react";
import { BookOpen, Bot, CalendarDays, ChartNoAxesCombined, ClipboardList, Database, ExternalLink, FileText, GraduationCap, Layers3, LayoutDashboard, ListChecks, LogOut, Mail, Menu, MessageSquare, Moon, PanelLeftClose, PanelLeftOpen, Plus, RefreshCw, ShieldCheck, Sun, Users, Video, X } from "@/components/icons";
import Link from "next/link";
import { User } from "@/types";
import { api, MfaRequiredError } from "@/lib/api";
import { AdminDashboard, AdminTabType } from "@/features/admin/AdminDashboard";
import { useTheme } from "@/lib/theme/ThemeContext";


export default function StandaloneAdminPortalPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [activeTab, setActiveTab] = useState<AdminTabType>("overview");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { toggleTheme, isDark } = useTheme();

  useEffect(() => {
    const initAdmin = async () => {
      const profile = await api.getMyProfile();
      if (profile && (profile.role === "ADMIN" || profile.role === "SUPER_ADMIN")) {
        setCurrentUser(profile);
      }
      setCheckingAuth(false);
    };

    initAdmin();
  }, []);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const auth = mfaToken ? await api.loginTwoFactor(mfaToken, mfaCode.trim()) : await api.login(username, password);
      if (auth.user.role !== "ADMIN" && auth.user.role !== "SUPER_ADMIN") {
        api.clearToken();
        throw new Error("Tài khoản này không có quyền quản trị.");
      }
      setCurrentUser(auth.user);
      setPassword("");
      setMfaToken(null);
    } catch (error) {
      if (error instanceof MfaRequiredError) {
        setMfaToken(error.mfaToken);
        setMfaCode("");
        return;
      }
      setLoginError(error instanceof Error ? error.message : "Đăng nhập thất bại.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    setRefreshKey((prev) => prev + 1);
    setTimeout(() => setIsRefreshing(false), 700);
  };

  const navMenuItems = [
    {
      group: "HỆ THỐNG",
      items: [
        {
          key: "overview" as AdminTabType,
          label: "Tổng quan",
          icon: LayoutDashboard,
        },
        {
          key: "audit" as AdminTabType,
          label: "Nhật ký kiểm toán",
          icon: ClipboardList,
          iconColor: "text-emerald-400 group-hover:text-emerald-300",
        },
        {
          key: "security" as AdminTabType,
          label: "Bảo vệ dữ liệu",
          icon: ShieldCheck,
          iconColor: "text-purple-400 group-hover:text-purple-300",
        },
        {
          key: "reliability" as AdminTabType,
          label: "Độ tin cậy",
          icon: Database,
          iconColor: "text-amber-400 group-hover:text-amber-300",
        },
      ],
    },
    {
      group: "TRÍ TUỆ NHÂN TẠO",
      items: [
        {
          key: "ai_quality" as AdminTabType,
          label: "Chất lượng AI",
          icon: ChartNoAxesCombined,
          iconColor: "text-sky-400 group-hover:text-sky-300",
        },
        {
          key: "ai" as AdminTabType,
          label: "Trợ lý AI",
          icon: Bot,
          iconColor: "text-indigo-400 group-hover:text-indigo-300",
        },
      ],
    },
    {
      group: "NỘI DUNG",
      items: [
        {
          key: "curriculum" as AdminTabType,
          label: "Bài học & khóa học",
          icon: BookOpen,
          iconColor: "text-blue-400 group-hover:text-blue-300",
        },
        {
          key: "media" as AdminTabType,
          label: "Media & video",
          icon: Video,
          iconColor: "text-rose-400 group-hover:text-rose-300",
        },
        {
          key: "quiz" as AdminTabType,
          label: "Câu hỏi trắc nghiệm",
          icon: ListChecks,
          iconColor: "text-emerald-400 group-hover:text-emerald-300",
        },
        {
          key: "articles" as AdminTabType,
          label: "Bài viết",
          icon: FileText,
          iconColor: "text-orange-400 group-hover:text-orange-300",
        },
      ],
    },
    {
      group: "CỘNG ĐỒNG",
      items: [
        {
          key: "rbac" as AdminTabType,
          label: "Người dùng",
          icon: Users,
          iconColor: "text-violet-400 group-hover:text-violet-300",
        },
        {
          key: "contact" as AdminTabType,
          label: "Hộp thư liên hệ",
          icon: Mail,
          iconColor: "text-sky-400 group-hover:text-sky-300",
        },
        {
          key: "ai_questions" as AdminTabType,
          label: "Hỏi đáp gia sư AI",
          icon: MessageSquare,
          iconColor: "text-emerald-400 group-hover:text-emerald-300",
        },
        {
          key: "teacher" as AdminTabType,
          label: "Giáo viên",
          icon: GraduationCap,
          iconColor: "text-teal-400 group-hover:text-teal-300",
        },
        {
          key: "parent" as AdminTabType,
          label: "Phụ huynh",
          icon: Users,
          iconColor: "text-amber-400 group-hover:text-amber-300",
        },
      ],
    },
  ];

  const currentTabLabel =
    navMenuItems.flatMap((g) => g.items).find((item) => item.key === activeTab)?.label ||
    "Tổng Quan Hệ Thống";

  if (!currentUser) return (
    <main className="grid min-h-screen place-items-center bg-slate-100 px-4">
      <form onSubmit={handleLogin} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-8 shadow-lg">
        <h1 className="text-2xl font-bold">Đăng nhập quản trị</h1>
        {checkingAuth && <p role="status" className="text-sm text-slate-500">Đang kiểm tra phiên đăng nhập; bạn vẫn có thể đăng nhập ngay.</p>}
        {mfaToken ? (
          <label className="block text-sm font-medium">Mã xác thực 2 lớp (6 số từ ứng dụng, hoặc mã dự phòng)
            <input required autoFocus autoComplete="one-time-code" maxLength={9} value={mfaCode} onChange={(event) => setMfaCode(event.target.value)} className="mt-1 w-full rounded-lg border p-2 text-center font-mono tracking-widest" />
          </label>
        ) : (
          <>
            <label className="block text-sm font-medium">Tên đăng nhập hoặc email
              <input required autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} className="mt-1 w-full rounded-lg border p-2" />
            </label>
            <label className="block text-sm font-medium">Mật khẩu
              <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border p-2" />
            </label>
          </>
        )}
        {loginError && <p role="alert" className="text-sm text-red-700">{loginError}</p>}
        <button disabled={loggingIn} className="w-full rounded-lg bg-blue-700 p-2 font-semibold text-white disabled:opacity-50">{loggingIn ? "Đang đăng nhập..." : "Đăng nhập"}</button>
      </form>
    </main>
  );

  return (
    <div className="crm-admin min-h-screen flex bg-white dark:bg-[#0b0b0b] text-[#171717] dark:text-slate-100 font-sans antialiased">
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Standalone Admin Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-[#0b0b0b] text-[#b3b3b3] border-r border-[#222] transition-all duration-300 ${
          mobileMenuOpen ? "translate-x-0 w-72" : "-translate-x-full lg:translate-x-0"
        } ${isSidebarOpen ? "lg:w-64" : "lg:w-[72px]"}`}
      >
        {/* Sidebar Header: Logo & Branding */}
        <div className="h-[60px] px-4 flex items-center justify-between border-b border-[#222] shrink-0">
          <Link href="/admin" className="flex items-center gap-3 overflow-hidden group">
            <Layers3 className="h-5 w-5 shrink-0 text-white" aria-hidden="true" />
            {isSidebarOpen && (
              <div className="flex flex-col min-w-0 transition-opacity duration-200">
                <div className="flex items-center gap-1.5 leading-none">
                  <span className="text-sm font-semibold tracking-tight text-white truncate">
                    DMKLab Admin
                  </span>
                </div>
                <span className="text-[10px] text-[#888] font-medium tracking-tight truncate mt-1">
                  Không gian quản trị
                </span>
              </div>
            )}
          </Link>

          {/* Toggle sidebar button (desktop) */}
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="hidden lg:flex p-1.5 rounded-md text-[#888] hover:text-white hover:bg-[#242424] transition cursor-pointer focus-visible:ring-2 focus-visible:ring-white"
            title={isSidebarOpen ? "Thu gọn thanh menu" : "Mở rộng thanh menu"}
          >
            {isSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>

          {/* Close button (mobile) */}
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-[#aaa] hover:text-white hover:bg-[#242424] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sidebar Navigation */}
        <div className="flex-1 overflow-y-auto px-2 py-5 space-y-6 custom-scrollbar">
          {navMenuItems.map((group, gIdx) => (
            <div key={gIdx} className="space-y-1">
              {isSidebarOpen && (
                <p className="px-3 text-[11px] font-medium text-[#747474] tracking-wide mb-3">
                  {group.group}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setActiveTab(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-full text-[13px] font-medium transition cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      isActive
                        ? "bg-[#262626] text-white"
                        : "text-[#a7a7a7] hover:bg-[#1d1d1d] hover:text-white"
                    }`}
                    title={!isSidebarOpen ? item.label : undefined}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-5 h-5 shrink-0 transition ${
                          isActive ? "text-white" : "text-[#777] group-hover:text-white"
                        }`}
                      />
                      {isSidebarOpen && <span className="truncate">{item.label}</span>}
                    </div>

                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Sidebar Footer: System Status & User Info */}
        <div className="p-3 border-t border-[#222] bg-[#0b0b0b] shrink-0 space-y-3">
          {isSidebarOpen ? (
            <>
              {/* Admin User Card */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.fullName}
                    className="w-8 h-8 rounded-full object-cover border border-[#333] bg-[#222] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{currentUser.fullName}</p>
                    <span className="inline-block text-[10px] font-medium text-[#999]">
                      {currentUser.role}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    api.clearToken();
                    window.location.href = "/";
                  }}
                  className="p-1.5 text-[#888] hover:text-white hover:bg-[#262626] rounded-lg transition cursor-pointer"
                  title="Đăng xuất khỏi Admin"
                >
                  <LogOut className="w-4.5 h-4.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"
                title="Hệ thống Online"
              />
              <button
                onClick={() => {
                  api.clearToken();
                  window.location.href = "/";
                }}
                className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg transition cursor-pointer"
                title="Đăng xuất"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Admin Workspace Area */}
      <div
        className={`flex-1 min-w-0 flex flex-col min-h-screen transition-all duration-300 ${
          isSidebarOpen ? "lg:ml-64" : "lg:ml-[72px]"
        }`}
      >
        {/* CRM-style navbar with actions mapped to real admin screens. */}
        <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between gap-3 border-b border-[#e9e9e9] bg-white px-4 dark:border-[#292929] dark:bg-[#111] sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e9e9e9] text-[#555] hover:bg-[#f4f4f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:border-[#333] dark:text-white dark:hover:bg-[#242424] lg:hidden"
              aria-label="Mở thanh điều hướng"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="truncate text-base font-semibold tracking-tight text-[#171717] dark:text-white sm:text-lg">
              {activeTab === "overview" ? `Chào mừng, ${currentUser.fullName || currentUser.username}` : currentTabLabel}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full border border-[#e9e9e9] px-3 py-2 text-xs font-medium text-[#666] dark:border-[#333] dark:text-[#ccc] md:inline-flex">
              <CalendarDays className="h-4 w-4" aria-hidden="true" /> Dữ liệu hiện tại
            </span>
            <button type="button" onClick={handleRefresh} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e9e9e9] text-[#555] hover:bg-[#f4f4f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:border-[#333] dark:text-white dark:hover:bg-[#242424]" aria-label="Làm mới dữ liệu" title="Làm mới dữ liệu">
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
            </button>
            <button type="button" onClick={toggleTheme} className="hidden h-9 w-9 items-center justify-center rounded-full border border-[#e9e9e9] text-[#555] hover:bg-[#f4f4f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:border-[#333] dark:text-white dark:hover:bg-[#242424] sm:inline-flex" aria-label={isDark ? "Bật giao diện sáng" : "Bật giao diện tối"} title={isDark ? "Giao diện sáng" : "Giao diện tối"}>
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <div className="relative">
              <button type="button" onClick={() => setQuickMenuOpen(!quickMenuOpen)} aria-expanded={quickMenuOpen} aria-haspopup="menu" aria-label="Mở thao tác nhanh" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e9e9e9] text-[#111] hover:bg-[#f4f4f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:border-[#333] dark:text-white dark:hover:bg-[#242424]">
                <Plus className="h-4 w-4" />
              </button>
              {quickMenuOpen && <div role="menu" className="absolute right-0 top-11 z-50 w-56 rounded-xl border border-[#e9e9e9] bg-white p-1.5 shadow-lg dark:border-[#333] dark:bg-[#191919]">
                <button type="button" role="menuitem" onClick={() => { setActiveTab("curriculum"); setQuickMenuOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f4f4f4] dark:hover:bg-[#292929]"><BookOpen className="h-4 w-4" /> Quản lý bài học</button>
                <button type="button" role="menuitem" onClick={() => { setActiveTab("rbac"); setQuickMenuOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f4f4f4] dark:hover:bg-[#292929]"><Users className="h-4 w-4" /> Quản lý người dùng</button>
                <button type="button" role="menuitem" onClick={() => { setActiveTab("audit"); setQuickMenuOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f4f4f4] dark:hover:bg-[#292929]"><ClipboardList className="h-4 w-4" /> Nhật ký kiểm toán</button>
                <div className="my-1 border-t border-[#e9e9e9] dark:border-[#333]" />
                <Link href="/" role="menuitem" onClick={() => setQuickMenuOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[#f4f4f4] dark:hover:bg-[#292929]"><ExternalLink className="h-4 w-4" /> Website học viên</Link>
              </div>}
            </div>
            <button type="button" onClick={() => setActiveTab("curriculum")} className="inline-flex h-9 items-center gap-2 rounded-full bg-[#111] px-3.5 text-xs font-semibold text-white hover:bg-[#333] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:bg-white dark:text-[#111] dark:hover:bg-[#ddd] sm:px-4">
              <Plus className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Quản lý bài học</span><span className="sm:hidden">Bài học</span>
            </button>
          </div>
        </header>

        {/* Content Body: Embedded Admin Engine with standalone configuration */}
        <main className="flex-1 w-full">
          <AdminDashboard
            key={refreshKey}
            currentUser={currentUser}
            onExitAdmin={() => {
              window.location.href = "/";
            }}
            hideHeaderBanner={true}
            currentTab={activeTab}
            onTabChange={setActiveTab}
          />
        </main>

        {/* Dedicated Admin Footer */}
        <footer className="py-4 px-6 border-t border-[#e7e7e7] dark:border-[#292929] text-xs text-slate-400 dark:text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© 2026 DMKLab Education System. Cổng Quản Trị Vận Hành K–12.</p>
          <div className="flex items-center gap-4 text-[11px]">
            <span>Phiên bản: CMS v2.4.0</span>
            <span>•</span>
            <span>Spring Boot 3.3.4 Modular Monolith</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
