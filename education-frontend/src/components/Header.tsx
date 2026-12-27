"use client";

import React, { useState, useEffect, useRef } from "react";
import { AiTutorMascot } from "@/features/student/home/AiTutorMascot";
import { User, Grade, Lesson } from "@/types";
import {
  Search,
  ChevronDown,
  User as UserIcon,
  PlayCircle,
  Bookmark,
  BookOpen,
  BookOpenText,
  Building2,
  Compass,
  FileText,
  Globe,
  GraduationCap,
  Keyboard,
  MessageSquare,
  Moon,
  Sparkles,
  Sun,
  TrendingUp,
  Sliders,
  Home,
  Menu,
  X,
  ArrowRight,
} from "@/components/icons";
import {
  PiMagnifyingGlassDuotone,
  PiSignOutBold,
  PiSquaresFourFill,
  PiTranslateDuotone,
} from "react-icons/pi";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useTheme } from "@/lib/theme/ThemeContext";
import { useBookmarks } from "@/lib/bookmarks/BookmarksContext";
import { useAccessibility } from "@/lib/a11y/AccessibilityContext";

interface HeaderProps {
  currentUser: User | null;
  activeView:
    | "student"
    | "dashboard"
    | "lesson"
    | "admin"
    | "login"
    | "register"
    | "profile"
    | "about"
    | "articles"
    | "books"
    | "contact";
  onChangeView: (
    view:
      | "student"
      | "dashboard"
      | "lesson"
      | "admin"
      | "login"
      | "register"
      | "profile"
      | "about"
      | "articles"
      | "books"
      | "contact"
  ) => void;
  selectedGrade: Grade;
  onSelectGrade: (grade: Grade) => void;
  onOpenAiChat: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
  onSelectLesson?: (lesson: Lesson) => void;
  /** Bài mới xuất bản (gợi ý trong ô tìm kiếm và lối tắt). */
  featuredLessons?: Lesson[];
  onOpenAbout?: () => void;
  onOpenArticles?: () => void;
  onOpenContact?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  activeView,
  onChangeView,
  selectedGrade,
  onSelectGrade,
  onOpenAiChat,
  onOpenLogin,
  onOpenRegister,
  onOpenProfile,
  onLogout,
  onSelectLesson,
  featuredLessons = [],
  onOpenAbout,
  onOpenArticles,
  onOpenContact,
}) => {
  const { lang, setLang, t } = useLanguage();
  const { theme, toggleTheme, isDark } = useTheme();
  const [activeDropdown, setActiveDropdown] = useState<"products" | "resources" | null>(null);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const drawerOpenerRef = useRef<HTMLButtonElement>(null);

  // Menu dọc mở: khoá cuộn trang phía sau và đưa focus vào nút đóng; đóng thì trả focus về nút ☰.
  const drawerWasOpen = useRef(false);
  useEffect(() => {
    if (mobileDrawerOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      drawerCloseRef.current?.focus({ preventScroll: true });
      drawerWasOpen.current = true;
      return () => {
        document.body.style.overflow = prev;
      };
    }
    if (drawerWasOpen.current) drawerOpenerRef.current?.focus({ preventScroll: true });
  }, [mobileDrawerOpen]);

  // Command Palette & Search State (Linear / Raycast developer pattern)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { bookmarks, openModal: openBookmarksModal } = useBookmarks();
  const { openShortcuts } = useAccessibility();

  // Hotkey listener for Cmd+K / Ctrl+K (Linear / Raycast standard)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCommandPaletteOpen(false);
        setActiveDropdown(null);
        setShowUserDropdown(false);
        setShowLangMenu(false);
        setMobileDrawerOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Auto-focus input when Command Palette opens
  useEffect(() => {
    if (commandPaletteOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearchTerm("");
    }
  }, [commandPaletteOpen]);


  // Tìm bài thật trên backend (chờ 250ms sau khi ngừng gõ); khi ô trống thì gợi ý bài mới xuất bản.
  // Kết quả gắn với từ khóa đã tìm: khác từ khóa đang gõ nghĩa là đang chờ kết quả mới.
  const [remoteSearch, setRemoteSearch] = useState<{ term: string; lessons: Lesson[]; error: string | null }>({
    term: "",
    lessons: [],
    error: null,
  });
  const trimmedTerm = searchTerm.trim();
  useEffect(() => {
    if (trimmedTerm.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .searchLessons(trimmedTerm)
        .then((lessons) => {
          if (!cancelled) setRemoteSearch({ term: trimmedTerm, lessons, error: null });
        })
        .catch(() => {
          if (!cancelled)
            setRemoteSearch({ term: trimmedTerm, lessons: [], error: "Không tìm được bài học. Vui lòng thử lại." });
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedTerm]);

  const isSearching = trimmedTerm.length >= 2 && remoteSearch.term !== trimmedTerm;
  const searchError = isSearching ? null : remoteSearch.error;
  const searchResults: Lesson[] =
    trimmedTerm.length < 2 ? featuredLessons.slice(0, 4) : isSearching ? [] : remoteSearch.lessons;
  const activeResult = Math.min(activeIndex, searchResults.length - 1);
  const pickResult = (lesson: Lesson) => {
    onSelectLesson?.(lesson);
    setCommandPaletteOpen(false);
    setSearchTerm("");
  };
  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (searchResults.length === 0) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((activeResult + step + searchResults.length) % searchResults.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      pickResult(searchResults[activeResult]);
    }
  };
  const isEn = lang === "en";
  // Chọn cấp học: đặt lớp đầu cấp rồi cuộn tới khu "Học theo lớp" trên trang chủ.
  const pickGrade = (g: number) => {
    onSelectGrade({
      id: `g-${g}`,
      name: `Lớp ${g}`,
      code: `GRADE_${g}`,
      level: g <= 5 ? "PRIMARY" : g <= 9 ? "SECONDARY" : "HIGH_SCHOOL",
      displayOrder: g,
    });
    onChangeView("student");
    setTimeout(() => document.getElementById("chon-lop")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  type MenuItem = { icon: React.ComponentType<{ className?: string }>; label: string; desc: string; onClick: () => void };
  type MenuDef = { columns: MenuItem[][]; footerTitle: string; footer: MenuItem[] };
  const learnMenu: MenuDef = {
    columns: [
      [
        { icon: BookOpen, label: isEn ? "Primary" : "Tiểu học", desc: isEn ? "Grades 1–5" : "Lớp 1 đến lớp 5", onClick: () => pickGrade(1) },
        { icon: Compass, label: isEn ? "Lower secondary" : "THCS", desc: isEn ? "Grades 6–9" : "Lớp 6 đến lớp 9", onClick: () => pickGrade(6) },
        { icon: GraduationCap, label: isEn ? "Upper secondary" : "THPT", desc: isEn ? "Grades 10–12" : "Lớp 10 đến lớp 12", onClick: () => pickGrade(10) },
      ],
      [
        { icon: Sparkles, label: isEn ? "AI tutor" : "Gia sư AI", desc: isEn ? "Step-by-step solutions" : "Giải từng bước, có đáp án", onClick: onOpenAiChat },
        { icon: TrendingUp, label: isEn ? "My roadmap" : "Lộ trình của em", desc: isEn ? "See your progress" : "Xem tiến độ học", onClick: () => onChangeView("dashboard") },
        { icon: Bookmark, label: isEn ? "Saved lessons" : "Bài đã lưu", desc: bookmarks.length > 0 ? (isEn ? `${bookmarks.length} saved` : `${bookmarks.length} bài đã lưu`) : isEn ? "Review what you marked" : "Ôn lại bài đã đánh dấu", onClick: openBookmarksModal },
      ],
    ],
    footerTitle: isEn ? "New lessons" : "Bài mới",
    footer: onSelectLesson
      ? featuredLessons.slice(0, 2).map((lesson) => ({
          icon: PlayCircle,
          label: lesson.title,
          desc: [lesson.subjectName, lesson.gradeName].filter(Boolean).join(" · "),
          onClick: () => onSelectLesson(lesson),
        }))
      : [],
  };
  const resourceMenu: MenuDef = {
    columns: [
      [
        { icon: FileText, label: isEn ? "Articles" : "Bài viết", desc: isEn ? "How to learn better" : "Cách học và ôn thi", onClick: () => onChangeView("articles") },
        { icon: BookOpenText, label: isEn ? "K–12 textbooks" : "Tủ sách K–12", desc: isEn ? "Books by grade" : "Sách theo từng lớp", onClick: () => onChangeView("books") },
      ],
      [
        { icon: Building2, label: isEn ? "About us" : "Giới thiệu", desc: isEn ? "Who builds DMKLab" : "Về DMKLab", onClick: () => onChangeView("about") },
        { icon: MessageSquare, label: isEn ? "Contact & support" : "Liên hệ & hỗ trợ", desc: isEn ? "Send us a question" : "Gửi câu hỏi cho đội ngũ", onClick: () => onChangeView("contact") },
      ],
    ],
    footerTitle: isEn ? "Preferences" : "Tuỳ chỉnh",
    footer: [
      { icon: isDark ? Sun : Moon, label: isDark ? (isEn ? "Light mode" : "Giao diện sáng") : isEn ? "Dark mode" : "Giao diện tối", desc: "", onClick: toggleTheme },
      { icon: Globe, label: isEn ? "Tiếng Việt" : "English", desc: "", onClick: () => setLang(isEn ? "vi" : "en") },
      { icon: Keyboard, label: isEn ? "Shortcuts" : "Phím tắt", desc: "", onClick: openShortcuts },
    ],
  };
  const menuRow = (item: MenuItem) => (
    <button
      key={item.label}
      type="button"
      onClick={() => {
        item.onClick();
        setActiveDropdown(null);
        setMobileDrawerOpen(false);
      }}
      className="group w-full flex items-start gap-3 p-2.5 rounded-xl text-left hover:bg-[#F7F6F3] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
    >
      <span className="shrink-0 grid place-items-center w-9 h-9 rounded-lg bg-[#F2F1EE] dark:bg-white/[0.08] text-[#111111] dark:text-white group-hover:bg-white dark:group-hover:bg-white/[0.12] group-hover:shadow-sm transition">
        <item.icon className="w-[18px] h-[18px]" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-[#111111] dark:text-white">{item.label}</span>
        <span className="block text-[13px] text-[#6B6B6B] dark:text-[#A1A1A1] leading-snug">{item.desc}</span>
      </span>
    </button>
  );
  const menuPanel = (menu: MenuDef) => (
    <div className="absolute left-0 top-full mt-3 w-[540px] rounded-2xl bg-white dark:bg-[#111111] border border-black/[0.06] dark:border-white/10 shadow-[0_24px_60px_-20px_rgba(40,30,10,0.28)] p-2 animate-in fade-in zoom-in-95 duration-150 origin-top-left">
      <div className="grid grid-cols-2 gap-1">
        {menu.columns.map((col, i) => (
          <div key={i} className="flex flex-col gap-0.5">
            {col.map(menuRow)}
          </div>
        ))}
      </div>
      {menu.footer.length > 0 && (
        <div className="mt-2 rounded-xl bg-[#F7F6F3] dark:bg-white/[0.04] px-3 py-2.5">
          <p className="text-xs text-[#6B6B6B] dark:text-[#A1A1A1] mb-1">{menu.footerTitle}</p>
          <div className={menu.footer[0].desc ? "flex flex-col" : "flex flex-wrap gap-x-4"}>
            {menu.footer.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  item.onClick();
                  setActiveDropdown(null);
                }}
                className="group flex items-center gap-2 py-1 text-left text-sm text-[#111111] dark:text-white hover:text-[#6B6B6B] dark:hover:text-[#A1A1A1] transition-colors cursor-pointer min-w-0"
              >
                <item.icon className="w-4 h-4 shrink-0 text-[#6B6B6B] dark:text-[#A1A1A1]" />
                <span className="truncate shrink-0 max-w-[72%]">{item.label}</span>
                {item.desc && <span className="min-w-0 truncate text-xs text-[#9A9A9A]">{item.desc}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
  return (
    <>
      {/* Thanh điều hướng theo bố cục kiểu Vercel: logo + mục chữ nhỏ bên trái, nút viền bên phải.
          Mục có mũi tên mở một thẻ nổi (icon + mô tả) ngay dưới mục đó. */}
      <header
        className="sticky top-0 z-50 w-full px-2 sm:px-4 pt-2"
        onMouseLeave={() => setActiveDropdown(null)}
      >
        {/* Thanh kính bo tròn nổi; 8px + 56px = 64px, giữ đúng chiều cao cũ mà các trang dùng để kéo nền lên dưới thanh (-mt-16). */}
        <div className="max-w-[1200px] mx-auto pl-4 pr-2 sm:pl-6 sm:pr-3 h-14 rounded-full flex items-center justify-between gap-6 bg-white/55 dark:bg-[#0B1120]/55 backdrop-blur-xl backdrop-saturate-150 ring-1 ring-inset ring-white/70 dark:ring-white/10 shadow-[0_8px_30px_-12px_rgba(30,26,80,0.28),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.6)]">
          <div className="flex items-center gap-6 lg:gap-8 min-w-0">
            <button
              ref={drawerOpenerRef}
              type="button"
              aria-expanded={mobileDrawerOpen}
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 rounded-md text-[#666666] dark:text-[#A1A1A1] hover:text-[#111111] dark:hover:text-white cursor-pointer"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveDropdown(null);
                onChangeView("student");
              }}
              className="shrink-0 cursor-pointer"
              aria-label="DMKLab Education - Về trang chủ"
            >
              <img
                src="/img-web/duc_mai_khoi_lab-removebg-removebg-preview.png"
                alt="DMKLab Education"
                className="h-7 w-auto object-contain dark:brightness-0 dark:invert"
              />
            </button>

            <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-1 text-sm font-semibold">
              {(
                [
                  ["products", lang === "en" ? "Learn" : "Học tập"],
                  ["resources", lang === "en" ? "Resources" : "Tài nguyên"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="relative">
                <button
                  type="button"
                  aria-expanded={activeDropdown === key}
                  onMouseEnter={() => setActiveDropdown(key)}
                  onClick={() => setActiveDropdown(activeDropdown === key ? null : key)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                    activeDropdown === key ? "text-[#111111] dark:text-white" : "text-[#3D3D3D] dark:text-[#C8C8C8] hover:text-[#111111] dark:hover:text-white"
                  }`}
                >
                  {label}
                  <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${activeDropdown === key ? "rotate-180" : ""}`} />
                </button>
                {activeDropdown === key && menuPanel(key === "products" ? learnMenu : resourceMenu)}
                </div>
              ))}
              {(
                [
                  ["books", lang === "en" ? "Textbooks" : "Tủ sách"],
                  ["articles", lang === "en" ? "Articles" : "Bài viết"],
                ] as const
              ).map(([view, label]) => (
                <button
                  key={view}
                  type="button"
                  onMouseEnter={() => setActiveDropdown(null)}
                  onClick={() => onChangeView(view)}
                  className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                    activeView === view ? "text-[#111111] dark:text-white" : "text-[#3D3D3D] dark:text-[#C8C8C8] hover:text-[#111111] dark:hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden md:grid place-items-center w-8 h-8 rounded-md text-[#666666] dark:text-[#A1A1A1] hover:text-[#111111] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition cursor-pointer"
              aria-label="Tìm bài học (⌘K)"
              title="Tìm bài học (⌘K)"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenAiChat}
              className="hidden sm:inline-flex items-center h-8 px-3 rounded-md border border-[#EAEAEA] dark:border-[#333333] text-sm font-medium text-[#111111] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition cursor-pointer"
            >
              <AiTutorMascot className="mr-1.5 !h-5 !w-5" />
              {lang === "en" ? "Ask AI" : "Hỏi AI"}
            </button>
            {currentUser && (
              <button
                type="button"
                onClick={() => {
                  if (currentUser.role === "ADMIN" || currentUser.role === "SUPER_ADMIN") window.location.href = "/admin";
                  else onChangeView("dashboard");
                }}
                className="hidden sm:inline-flex items-center h-8 px-3 rounded-md border border-[#EAEAEA] dark:border-[#333333] text-sm font-medium text-[#111111] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition cursor-pointer"
              >
                {currentUser.role === "ADMIN" || currentUser.role === "SUPER_ADMIN"
                  ? lang === "en" ? "Admin" : "Quản trị"
                  : lang === "en" ? "Dashboard" : "Bảng điều khiển"}
              </button>
            )}
            {/* User Profile / Auth State */}
            {currentUser ? (
              <div className="relative shrink-0">
                <button
                  onClick={() => setShowUserDropdown(!showUserDropdown)}
                  className="flex items-center gap-1.5 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  title={currentUser.fullName}
                >
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.fullName}
                    className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${showUserDropdown ? "rotate-180" : ""}`} />
                </button>

                {/* Consolidated Developer-First User Menu */}
                {showUserDropdown && (
                  <div
                    className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#0B172E] text-slate-800 dark:text-slate-100 rounded-2xl shadow-2xl border border-slate-200/90 dark:border-slate-800 p-2 z-50 text-xs animate-in fade-in zoom-in-95 duration-150"
                    onMouseLeave={() => setShowUserDropdown(false)}
                  >
                    {/* User Header */}
                    <div className="p-3 border-b border-slate-100 dark:border-slate-800">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {currentUser.fullName}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">@{currentUser.username}</p>
                      <span className="inline-block mt-1 px-2 py-0.5 text-[9px] font-mono font-bold rounded bg-slate-100 dark:bg-slate-800 text-[#5146C9] dark:text-blue-400">
                        {currentUser.role}
                      </span>
                    </div>

                    {/* Quick Tools & Shortcuts */}
                    <div className="py-1 space-y-0.5">
                      <button
                        onClick={() => {
                          if (currentUser.role === "ADMIN" || currentUser.role === "SUPER_ADMIN") {
                            window.location.href = "/admin";
                          } else {
                            onChangeView("dashboard");
                          }
                          setShowUserDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-between font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition"
                      >
                        <span className="flex items-center gap-2">
                          <PiSquaresFourFill className="w-4 h-4 text-[#5146C9]" />
                          <span>{currentUser.role === "ADMIN" ? "Cổng Quản Trị" : "Bảng Điều Khiển"}</span>
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      </button>

                      <button
                        onClick={() => {
                          onOpenProfile();
                          setShowUserDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition"
                      >
                        <UserIcon className="w-4 h-4 text-emerald-500" />
                        <span>Hồ sơ & Huy hiệu</span>
                      </button>

                      <button
                        onClick={() => {
                          openBookmarksModal();
                          setShowUserDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-between font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition"
                      >
                        <span className="flex items-center gap-2">
                          <Bookmark className="w-4 h-4 text-amber-500" />
                          <span>Bài học đã lưu</span>
                        </span>
                        {bookmarks.length > 0 && (
                          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            {bookmarks.length}
                          </span>
                        )}
                      </button>

                      <button
                        onClick={() => {
                          openShortcuts();
                          setShowUserDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition"
                      >
                        <Sliders className="w-4 h-4 text-slate-500" />
                        <span>Phím tắt & Trợ năng (?)</span>
                      </button>

                      <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                      {/* Language Switch */}
                      <button
                        onClick={() => {
                          setLang(lang === "vi" ? "en" : "vi");
                          setShowUserDropdown(false);
                        }}
                        className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-between font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition"
                      >
                        <span className="flex items-center gap-2">
                          <PiTranslateDuotone className="w-4 h-4 text-blue-500" />
                          <span>Ngôn ngữ</span>
                        </span>
                        <span className="font-bold text-[10px] text-slate-500 uppercase">
                          {lang === "vi" ? "Tiếng Việt" : "English"}
                        </span>
                      </button>

                      <div className="border-t border-slate-100 dark:border-slate-800 my-1" />


                      {/* Logout */}
                      <button
                        onClick={() => {
                          onLogout();
                          setShowUserDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center gap-2 font-semibold cursor-pointer transition"
                      >
                        <PiSignOutBold className="w-3.5 h-3.5" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Logged Out Actions */
              <div className="flex items-center gap-2">
                <button
                  onClick={onOpenLogin}
                  // Điện thoại: "Đăng nhập" đã có ở thanh dưới, ẩn ở đây để thanh trên không tràn ngang.
                  className="hidden sm:inline-flex items-center h-8 px-3 rounded-md border border-[#EAEAEA] dark:border-[#333333] text-sm font-medium text-[#111111] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition cursor-pointer"
                >
                  {lang === "en" ? "Sign in" : "Đăng nhập"}
                </button>
                <button
                  onClick={onOpenRegister}
                  className="whitespace-nowrap inline-flex items-center h-8 px-3 text-sm font-medium bg-[#111111] hover:bg-[#333333] dark:bg-white dark:hover:bg-[#E5E5E5] text-white dark:text-[#111111] rounded-md transition-colors cursor-pointer"
                >
                  {lang === "en" ? "Get started" : "Bắt đầu"}
                </button>
              </div>
            )}
          </div>
        </div>

      </header>

      {/* ─────────────────────────────────────────────────────────────
          COMMAND PALETTE DIALOG (Linear / Raycast Hotkey Modal)
          Triggered with ⌘K or click on search bar
      ───────────────────────────────────────────────────────────── */}
      {commandPaletteOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1A3F]/45 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 p-4 animate-in fade-in duration-100"
          onClick={() => setCommandPaletteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? "Search" : "Tìm kiếm"}
            className="w-full max-w-2xl bg-white dark:bg-[#0F1A30] text-[#111111] dark:text-white rounded-3xl shadow-[0_30px_80px_-20px_rgba(40,30,110,0.45)] ring-1 ring-black/5 dark:ring-white/10 overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ô nhập: to, không viền; dải tím nhạt cho hợp nền trời ở trang chủ. */}
            <div className="flex items-center gap-3 px-5 sm:px-6 h-16 bg-[#F4F3FF] dark:bg-[#151F3A]">
              <Search className="w-5 h-5 text-[#6D63D9] shrink-0" />
              <input
                id="global_command_search"
                ref={searchInputRef}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls="global_command_results"
                aria-activedescendant={searchResults.length > 0 ? `search-opt-${activeResult}` : undefined}
                aria-label={isEn ? "Search lessons, topics and subjects" : "Tìm bài học, chủ đề, môn học"}
                autoComplete="off"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={onSearchKeyDown}
                placeholder={isEn ? "Search lessons, topics, subjects…" : "Em muốn học gì hôm nay?"}
                // Viền focus chung (globals.css, không nằm trong layer) thắng class Tailwind; ô này là ô duy nhất và luôn được focus khi mở hộp.
                style={{ outline: "none" }}
                className="flex-1 min-w-0 bg-transparent text-base sm:text-lg font-medium placeholder:text-[#8F89C9] dark:placeholder:text-slate-500"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label={isEn ? "Clear" : "Xoá chữ"}
                  className="w-8 h-8 grid place-items-center rounded-full text-[#6D63D9] hover:bg-white dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(false)}
                className="hidden sm:inline-flex items-center h-7 px-2 rounded-lg text-[11px] font-semibold text-[#6D63D9] bg-white dark:bg-white/10 ring-1 ring-[#DCD9FB] dark:ring-white/10 cursor-pointer"
              >
                Esc
              </button>
            </div>

            {/* Lối tắt dạng thẻ: luôn thấy, khỏi cuộn xuống tìm. */}
            <div className="flex flex-wrap gap-2 px-5 sm:px-6 pt-4">
              {(
                [
                  [isEn ? "Ask the AI tutor" : "Hỏi gia sư AI", <AiTutorMascot key="m" className="!h-4 !w-4" />, () => onOpenAiChat()],
                  [isEn ? "Textbooks" : "Tủ sách", <BookOpenText key="b" className="w-4 h-4 text-[#0C7C59]" />, () => onChangeView("books")],
                  [isEn ? "Dashboard" : "Bảng điều khiển", <PiSquaresFourFill key="d" className="w-4 h-4 text-[#5146C9]" />, () => onChangeView("dashboard")],
                ] as const
              ).map(([label, icon, run]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setCommandPaletteOpen(false);
                    run();
                  }}
                  className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full text-sm font-semibold bg-white dark:bg-white/5 ring-1 ring-[#E6E4F5] dark:ring-white/10 hover:ring-[#B9B3F5] hover:bg-[#F8F7FF] dark:hover:bg-white/10 transition cursor-pointer"
                >
                  {icon}
                  {label}
                </button>
              ))}
            </div>

            <div className="px-3 sm:px-4 pt-4 pb-3 max-h-[min(60vh,26rem)] overflow-y-auto">
              <p className="px-2 sm:px-3 mb-1.5 text-xs font-semibold text-[#6B6B6B] dark:text-slate-400" aria-live="polite">
                {trimmedTerm.length >= 2
                  ? isSearching
                    ? isEn ? "Searching…" : "Đang tìm…"
                    : searchError ?? (isEn ? `${searchResults.length} results` : `${searchResults.length} kết quả cho “${trimmedTerm}”`)
                  : isEn ? "New lessons" : "Bài học mới"}
              </p>

              {!isSearching && !searchError && trimmedTerm.length >= 2 && searchResults.length === 0 && (
                <div className="px-3 py-8 text-center">
                  <p className="text-sm font-semibold">{isEn ? "No lessons found" : "Chưa có bài học nào khớp"}</p>
                  <p className="mt-1 text-sm text-[#6B6B6B] dark:text-slate-400">
                    {isEn ? "Try another word, or ask the AI tutor." : "Thử từ khác, hoặc hỏi gia sư AI nhé."}
                  </p>
                </div>
              )}

              <ul id="global_command_results" role="listbox" className="space-y-1">
                {searchResults.map((lesson, i) => {
                  const subject = (lesson.subjectName ?? "").toLowerCase();
                  // Màu ô biểu tượng theo nhóm môn, cùng tông pastel với nền trời trang chủ.
                  const tone = /toán|math/.test(subject)
                    ? "bg-[#EEEDFE] text-[#4B42B8]"
                    : /hoá|hóa|lý|sinh|khoa học|công nghệ|tin/.test(subject)
                      ? "bg-[#E3F1FB] text-[#185FA5]"
                      : /văn|anh|sử|địa/.test(subject)
                        ? "bg-[#FBEAF0] text-[#993556]"
                        : "bg-[#F1F1EF] text-[#555555]";
                  const active = i === activeResult;
                  return (
                    <li
                      key={lesson.id}
                      id={`search-opt-${i}`}
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIndex(i)}
                      onClick={() => pickResult(lesson)}
                      className={`flex items-center gap-3 px-2 sm:px-3 py-2.5 rounded-2xl cursor-pointer transition-colors ${
                        active ? "bg-[#F4F3FF] dark:bg-white/[0.07]" : ""
                      }`}
                    >
                      <span className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${tone}`}>
                        <PlayCircle className="w-5 h-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold truncate">{lesson.title}</span>
                        <span className="block text-xs text-[#6B6B6B] dark:text-slate-400 truncate">
                          {[lesson.subjectName, lesson.gradeName].filter(Boolean).join(" · ") || lesson.description || "Bài học"}
                        </span>
                      </span>
                      <ArrowRight className={`w-4 h-4 shrink-0 text-[#6D63D9] transition-opacity ${active ? "opacity-100" : "opacity-0"}`} />
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="hidden sm:flex items-center gap-4 px-6 py-3 border-t border-[#F0EFF7] dark:border-white/10 text-xs text-[#6B6B6B] dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <kbd className="font-mono px-1.5 rounded-md bg-[#F4F3FF] dark:bg-white/10 text-[#4B42B8] dark:text-slate-200">↑↓</kbd>
                {isEn ? "move" : "di chuyển"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <kbd className="font-mono px-1.5 rounded-md bg-[#F4F3FF] dark:bg-white/10 text-[#4B42B8] dark:text-slate-200">↵</kbd>
                {isEn ? "open" : "mở bài"}
              </span>
              <span className="inline-flex items-center gap-1.5 ml-auto">
                <kbd className="font-mono px-1.5 rounded-md bg-[#F4F3FF] dark:bg-white/10 text-[#4B42B8] dark:text-slate-200">Ctrl K</kbd>
                {isEn ? "open search anywhere" : "mở tìm kiếm ở mọi trang"}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MOBILE SLIDE-OUT DRAWER
      ───────────────────────────────────────────────────────────── */}
      {/* Luôn có trong DOM để chạy hiệu ứng cả lúc mở lẫn lúc đóng; khi đóng thì visibility:hidden (không bấm/Tab được). */}
      {(
        <div className={`dmk-drawer fixed inset-0 z-50 lg:hidden flex ${mobileDrawerOpen ? "is-open" : ""}`}>
          <div className="dmk-drawer-backdrop fixed inset-0 bg-black/40" onClick={() => setMobileDrawerOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu điều hướng"
            className="dmk-drawer-panel relative w-80 max-w-[86vw] h-full bg-white dark:bg-[#111111] flex flex-col"
          >
            <div className="h-16 shrink-0 flex items-center justify-between px-4 border-b border-black/[0.06] dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  onChangeView("student");
                  setMobileDrawerOpen(false);
                }}
                className="cursor-pointer"
                aria-label="DMKLab Education - Về trang chủ"
              >
                <img
                  src="/img-web/duc_mai_khoi_lab-removebg-removebg-preview.png"
                  alt="DMKLab Education"
                  className="h-7 w-auto object-contain dark:brightness-0 dark:invert"
                />
              </button>
              <button
                ref={drawerCloseRef}
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="grid place-items-center w-9 h-9 rounded-lg text-[#6B6B6B] hover:bg-[#F2F1EE] dark:hover:bg-white/[0.08] cursor-pointer"
                aria-label="Đóng menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {(
                [
                  [isEn ? "Learn" : "Học tập", learnMenu],
                  [isEn ? "Resources" : "Tài nguyên", resourceMenu],
                ] as const
              ).map(([title, menu], s) => (
                <section key={title} className="pb-2">
                  <p className="dmk-drawer-item px-2.5 pt-3 pb-1 text-xs text-[#6B6B6B] dark:text-[#A1A1A1]" style={{ "--i": s * 7 } as React.CSSProperties}>
                    {title}
                  </p>
                  {menu.columns.flat().map((item, j) => (
                    <div key={item.label} className="dmk-drawer-item" style={{ "--i": s * 7 + j + 1 } as React.CSSProperties}>
                      {menuRow(item)}
                    </div>
                  ))}
                </section>
              ))}
              {learnMenu.footer.length > 0 && (
                <section className="dmk-drawer-item pb-2" style={{ "--i": 14 } as React.CSSProperties}>
                  <p className="px-2.5 pt-3 pb-1 text-xs text-[#6B6B6B] dark:text-[#A1A1A1]">{learnMenu.footerTitle}</p>
                  {learnMenu.footer.map(menuRow)}
                </section>
              )}
            </div>

            <div className="dmk-drawer-item shrink-0 border-t border-black/[0.06] dark:border-white/10 p-3 space-y-3" style={{ "--i": 6 } as React.CSSProperties}>
              <div className="flex flex-wrap gap-2">
                {resourceMenu.footer.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-black/[0.08] dark:border-white/15 text-sm text-[#111111] dark:text-white hover:bg-[#F7F6F3] dark:hover:bg-white/[0.06] cursor-pointer"
                  >
                    <item.icon className="w-4 h-4 text-[#6B6B6B] dark:text-[#A1A1A1]" />
                    {item.label}
                  </button>
                ))}
              </div>
              {!currentUser && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenLogin();
                      setMobileDrawerOpen(false);
                    }}
                    className="h-10 rounded-lg border border-[#EAEAEA] dark:border-[#333333] text-sm font-medium text-[#111111] dark:text-white cursor-pointer"
                  >
                    {isEn ? "Sign in" : "Đăng nhập"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenRegister();
                      setMobileDrawerOpen(false);
                    }}
                    className="h-10 rounded-lg bg-[#111111] dark:bg-white text-sm font-medium text-white dark:text-[#111111] cursor-pointer"
                  >
                    {isEn ? "Get started" : "Bắt đầu"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* ─────────────────────────────────────────────────────────────
          MOBILE BOTTOM NAVIGATION (Persistent thumb bar)
      ───────────────────────────────────────────────────────────── */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#070D18] border-t border-slate-200 dark:border-slate-800 py-1.5 px-3 flex items-center justify-around shadow-lg"
      >
        <button
          onClick={() => onChangeView("student")}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold transition cursor-pointer ${
            activeView === "student" ? "text-[#111111] dark:text-white font-bold" : "text-[#6B6B6B] dark:text-slate-400"
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Trang chủ</span>
        </button>

        <button
          onClick={() => setCommandPaletteOpen(true)}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 transition cursor-pointer"
        >
          <PiMagnifyingGlassDuotone className="w-4 h-4" />
          <span>Tìm kiếm</span>
        </button>

        <button
          onClick={onOpenAiChat}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-[#111111] dark:text-white transition cursor-pointer"
        >
          <div className="w-7 h-7 -mt-2 rounded-full bg-[#111111] dark:bg-white flex items-center justify-center">
            <AiTutorMascot className="!h-6 !w-6" />
          </div>
          <span>Gia sư AI</span>
        </button>

        <button
          onClick={openBookmarksModal}
          className="relative flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 transition cursor-pointer"
        >
          <Bookmark className="w-4 h-4" />
          {bookmarks.length > 0 && (
            <span className="absolute -top-1 right-2 min-w-3 h-3 px-0.5 rounded-full bg-amber-500 text-white text-[8px] font-bold flex items-center justify-center">
              {bookmarks.length}
            </span>
          )}
          <span>Đã lưu</span>
        </button>

        <button
          onClick={() => {
            if (currentUser) {
              onOpenProfile();
            } else {
              onOpenLogin();
            }
          }}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 transition cursor-pointer"
        >
          <UserIcon className="w-4 h-4" />
          <span>{currentUser ? "Cá nhân" : "Đăng nhập"}</span>
        </button>
      </nav>
    </>
  );
};
