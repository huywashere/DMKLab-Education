"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { AiTutorMascot } from "@/features/student/home/AiTutorMascot";
import { User, Grade, Lesson } from "@/types";
import {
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
  Home,
  Menu,
  X,
} from "@/components/icons";
import {
  PiArrowRightBold,
  PiArticleDuotone,
  PiBookBookmarkDuotone,
  PiChatsCircleDuotone,
  PiEnvelopeSimpleDuotone,
  PiHouseDuotone,
  PiInfoDuotone,
  PiNewspaperDuotone,
  PiBookmarkSimpleDuotone,
  PiBookOpenTextDuotone,
  PiBooksDuotone,
  PiChartLineUpDuotone,
  PiFlaskDuotone,
  PiKeyboardDuotone,
  PiMagnifyingGlassBold,
  PiMathOperationsDuotone,
  PiPlayCircleDuotone,
  PiSignOutDuotone,
  PiSquaresFourDuotone,
  PiTranslateDuotone,
  PiUserCircleDuotone,
} from "react-icons/pi";
import { api, type ArticleSummary, type LibraryDocument } from "@/lib/api";
import type { IconType } from "react-icons";

/** Một dòng kết quả trong hộp tìm kiếm (trang, bài học, bài viết hoặc sách). */
type SearchHit = { key: string; title: string; sub: string; Icon: IconType; tone: string; run: () => void };

/** Bỏ dấu tiếng Việt để "phan so" khớp "phân số". */
const foldVi = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();
const matchesAll = (words: string[], text: string) => {
  const folded = foldVi(text);
  return words.every((w) => folded.includes(w));
};

/** Các trang của web, kèm từ khoá hay gõ; href rỗng nghĩa là mở gia sư AI. */
const SITE_PAGES: { vi: string; en: string; keywords: string; href?: string; Icon: IconType }[] = [
  { vi: "Trang chủ", en: "Home", keywords: "home bat dau hoc", href: "/", Icon: PiHouseDuotone },
  { vi: "Bài viết", en: "Articles", keywords: "blog meo hoc cam nang phu huynh tin tuc", href: "/articles", Icon: PiNewspaperDuotone },
  { vi: "Video bài giảng", en: "Videos", keywords: "video bai giang xem bai hoc clip", href: "/video", Icon: PiPlayCircleDuotone },
  { vi: "Tài liệu", en: "Documents", keywords: "tai lieu sach giao khoa sgk thu vien tu sach pdf word", href: "/books", Icon: PiBooksDuotone },
  { vi: "Bảng điều khiển", en: "Dashboard", keywords: "tien do hoc tap chuoi ngay diem", href: "/dashboard", Icon: PiChartLineUpDuotone },
  { vi: "Giới thiệu", en: "About", keywords: "ve chung toi doi ngu su menh dmklab", href: "/about", Icon: PiInfoDuotone },
  { vi: "Liên hệ", en: "Contact", keywords: "ho tro email dien thoai gop y truong hoc hop tac", href: "/contact", Icon: PiEnvelopeSimpleDuotone },
  { vi: "Hỏi gia sư AI", en: "Ask the AI tutor", keywords: "ai chatbot tro ly hoi bai giai bai", Icon: PiChatsCircleDuotone },
];import { useLanguage } from "@/lib/i18n/LanguageContext";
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
    | "videos"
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
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();
  const { theme, toggleTheme, isDark } = useTheme();
  const [activeDropdown, setActiveDropdown] = useState<"products" | "resources" | null>(null);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const drawerOpenerRef = useRef<HTMLButtonElement>(null);

  // Chuẩn bị ba trang công khai khi trình duyệt rảnh; lần bấm đầu không phải tải lại toàn bộ ứng dụng.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      router.prefetch("/video");
      router.prefetch("/books");
      router.prefetch("/articles");
    }, 250);
    return () => window.clearTimeout(timer);
  }, [router]);

  const openPublicPage = (path: "/video" | "/books" | "/articles") => {
    setActiveDropdown(null);
    setMobileDrawerOpen(false);
    router.push(path);
  };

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

  // Đóng hộp tìm thì xoá từ khoá (đổi state ngay khi render, không qua effect).
  const [paletteWasOpen, setPaletteWasOpen] = useState(commandPaletteOpen);
  if (paletteWasOpen !== commandPaletteOpen) {
    setPaletteWasOpen(commandPaletteOpen);
    if (!commandPaletteOpen) setSearchTerm("");
  }
  useEffect(() => {
    if (commandPaletteOpen) setTimeout(() => searchInputRef.current?.focus(), 50);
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
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedTerm]);

  // Bài viết và sách được tải một lần khi mở hộp tìm lần đầu, rồi lọc ngay trong trình duyệt (không chờ mạng).
  const [siteData, setSiteData] = useState<{ articles: ArticleSummary[]; books: LibraryDocument[] } | null>(null);
  useEffect(() => {
    if (!commandPaletteOpen || siteData) return;
    let cancelled = false;
    Promise.all([api.getArticles(100).catch(() => []), api.getLibraryDocuments().catch(() => [])]).then(([articles, books]) => {
      if (!cancelled) setSiteData({ articles, books });
    });
    return () => {
      cancelled = true;
    };
  }, [commandPaletteOpen, siteData]);

  const isSearching = trimmedTerm.length >= 2 && remoteSearch.term !== trimmedTerm;
  const searchError = isSearching ? null : remoteSearch.error;
  const isEn = lang === "en";
  const goTo = (href: string) => () => {
    router.push(href);
  };
  const lessonHit = (lesson: Lesson): SearchHit => {
    const subject = (lesson.subjectName ?? "").toLowerCase();
    const [Icon, tone] = /toán|math/.test(subject)
      ? [PiMathOperationsDuotone, "bg-[#E8E4FC] text-[#3A2F8F]"]
      : /hoá|hóa|lý|sinh|khoa học|công nghệ|tin/.test(subject)
        ? [PiFlaskDuotone, "bg-[#DDF0E9] text-[#1F5B48]"]
        : /văn|anh|sử|địa|việt/.test(subject)
          ? [PiBookOpenTextDuotone, "bg-[#FCE4DB] text-[#8A3A22]"]
          : [PiPlayCircleDuotone, "bg-[#EEF7B8] text-[#3D4A0B]"];
    return {
      key: `l-${lesson.id}`,
      title: lesson.title,
      sub: [lesson.subjectName, lesson.gradeName].filter(Boolean).join(" · ") || lesson.description || "Bài học",
      Icon,
      tone,
      run: () => onSelectLesson?.(lesson),
    };
  };
  const words = trimmedTerm.length >= 2 ? foldVi(trimmedTerm).split(/\s+/).filter(Boolean) : [];
  const lessonHits = (trimmedTerm.length < 2 ? featuredLessons.slice(0, 4) : isSearching ? [] : remoteSearch.lessons).map(lessonHit);
  const searchGroups: { label: string; hits: SearchHit[] }[] =
    words.length === 0
      ? [{ label: isEn ? "New lessons" : "Bài học mới", hits: lessonHits }]
      : [
          {
            label: isEn ? "Pages" : "Trang",
            hits: SITE_PAGES.filter((p) => matchesAll(words, `${p.vi} ${p.en} ${p.keywords}`))
              .slice(0, 4)
              .map((p) => ({
                key: `p-${p.href ?? "ai"}`,
                title: isEn ? p.en : p.vi,
                sub: p.href ?? (isEn ? "Opens the AI tutor chat" : "Mở khung chat gia sư"),
                Icon: p.Icon,
                tone: "bg-[#F4F2EA] text-[#1D2540] dark:bg-white/10 dark:text-white",
                run: p.href ? goTo(p.href) : onOpenAiChat,
              })),
          },
          { label: isEn ? "Lessons" : "Bài học", hits: lessonHits },
          {
            label: isEn ? "Articles" : "Bài viết",
            hits: (siteData?.articles ?? [])
              .filter((a) => matchesAll(words, `${a.title} ${a.excerpt} ${a.authorName}`))
              .slice(0, 4)
              .map((a) => ({
                key: `a-${a.id}`,
                title: a.title,
                sub: `${a.authorName} · ${a.readMinutes} ${isEn ? "min read" : "phút đọc"}`,
                Icon: PiArticleDuotone,
                tone: "bg-[#E8E4FC] text-[#3A2F8F]",
                run: goTo(`/articles?bai=${encodeURIComponent(a.slug)}`),
              })),
          },
          {
            label: isEn ? "Books" : "Sách",
            hits: (siteData?.books ?? [])
              .filter((b) => matchesAll(words, `${b.title} ${b.subject ?? ""} ${b.category}`))
              .slice(0, 5)
              .map((b) => ({
                key: `b-${b.id}`,
                title: b.title,
                sub: [b.category, b.subject].filter(Boolean).join(" · "),
                Icon: PiBookBookmarkDuotone,
                tone: "bg-[#FCE4DB] text-[#8A3A22]",
                run: goTo(`/books?sach=${encodeURIComponent(b.id)}`),
              })),
          },
        ].filter((g) => g.hits.length > 0);
  const searchResults = searchGroups.flatMap((g) => g.hits);
  const activeResult = Math.min(activeIndex, searchResults.length - 1);
  const pickResult = (hit: SearchHit) => {
    setCommandPaletteOpen(false);
    setSearchTerm("");
    hit.run();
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
        { icon: FileText, label: isEn ? "Articles" : "Bài viết", desc: isEn ? "How to learn better" : "Cách học và ôn thi", onClick: () => openPublicPage("/articles") },
        { icon: PlayCircle, label: isEn ? "Video lessons" : "Video bài giảng", desc: isEn ? "Watch by grade" : "Xem theo lớp, theo môn", onClick: () => openPublicPage("/video") },
        { icon: BookOpenText, label: isEn ? "Documents" : "Tài liệu", desc: isEn ? "Textbooks and files" : "Sách giáo khoa, tài liệu PDF/Word", onClick: () => openPublicPage("/books") },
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
                  ["videos", lang === "en" ? "Videos" : "Video", () => openPublicPage("/video")],
                  ["books", lang === "en" ? "Documents" : "Tài liệu", () => openPublicPage("/books")],
                  ["articles", lang === "en" ? "Articles" : "Bài viết", () => openPublicPage("/articles")],
                ] as const
              ).map(([view, label, go]) => (
                <button
                  key={view}
                  type="button"
                  aria-current={activeView === view ? "page" : undefined}
                  onMouseEnter={() => setActiveDropdown(null)}
                  onClick={go}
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
              className="grid place-items-center w-10 h-10 md:w-9 md:h-9 rounded-full text-[#1D2540] dark:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition cursor-pointer"
              aria-label="Tìm bài học (⌘K)"
              title="Tìm bài học (⌘K)"
            >
              <PiMagnifyingGlassBold className="w-[19px] h-[19px]" />
            </button>
            <button
              type="button"
              onClick={onOpenAiChat}
              className="hidden sm:inline-flex items-center h-8 px-3 rounded-md border border-[#EAEAEA] dark:border-[#333333] text-sm font-medium text-[#111111] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition cursor-pointer"
            >
              <AiTutorMascot className="mr-1.5 !h-5 !w-5" />
              {lang === "en" ? "Ask AI" : "Hỏi AI"}
            </button>
            {/* Trang chủ không hiện nút này; vào quản trị/bảng điều khiển qua menu tài khoản. */}
            {currentUser && activeView !== "student" && (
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

                {/* Menu tài khoản: nền kem, mỗi mục một ô icon pastel như phần thân trang chủ. */}
                {showUserDropdown && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-3 w-72 bg-[#FBFAF3] dark:bg-[#121730] text-[#1D2540] dark:text-slate-100 rounded-[24px] shadow-[0_24px_60px_-20px_rgba(29,37,64,0.35)] ring-1 ring-[#E8E5DA] dark:ring-white/10 p-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                    onMouseLeave={() => setShowUserDropdown(false)}
                  >
                    <div className="flex items-center gap-3 rounded-[18px] bg-white dark:bg-white/5 p-3">
                      <img
                        src={currentUser.avatarUrl}
                        alt=""
                        className="w-11 h-11 rounded-full object-cover bg-[#E8E4FC]"
                      />
                      <div className="min-w-0">
                        <p className="font-extrabold text-[15px] leading-tight truncate">{currentUser.fullName}</p>
                        <p className="text-xs text-[#6B6E83] dark:text-slate-400 truncate">@{currentUser.username}</p>
                      </div>
                      <span className="ml-auto shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-[#E8E4FC] text-[#3A2F8F] dark:bg-[#352E63] dark:text-[#D6D0FA]">
                        {currentUser.role === "ADMIN" || currentUser.role === "SUPER_ADMIN"
                          ? "Quản trị"
                          : currentUser.role === "TEACHER"
                            ? "Giáo viên"
                            : currentUser.role === "PARENT"
                              ? "Phụ huynh"
                              : "Học sinh"}
                      </span>
                    </div>

                    <div className="mt-2 space-y-0.5">
                      {(
                        [
                          {
                            key: "home",
                            label: currentUser.role === "ADMIN" || currentUser.role === "SUPER_ADMIN" ? "Trang quản trị" : "Bảng điều khiển",
                            icon: PiSquaresFourDuotone,
                            tone: "bg-[#E8E4FC] text-[#3A2F8F]",
                            run: () => {
                              if (currentUser.role === "ADMIN" || currentUser.role === "SUPER_ADMIN") window.location.href = "/admin";
                              else onChangeView("dashboard");
                            },
                          },
                          { key: "profile", label: "Hồ sơ và huy hiệu", icon: PiUserCircleDuotone, tone: "bg-[#DDF0E9] text-[#1F5B48]", run: onOpenProfile },
                          {
                            key: "saved",
                            label: "Bài đã lưu",
                            icon: PiBookmarkSimpleDuotone,
                            tone: "bg-[#FCE4DB] text-[#8A3A22]",
                            run: openBookmarksModal,
                            badge: bookmarks.length > 0 ? String(bookmarks.length) : undefined,
                          },
                          { key: "keys", label: "Phím tắt và trợ năng", icon: PiKeyboardDuotone, tone: "bg-[#EEF7B8] text-[#3D4A0B]", run: openShortcuts },
                          {
                            key: "lang",
                            label: "Ngôn ngữ",
                            icon: PiTranslateDuotone,
                            tone: "bg-[#E8E4FC] text-[#3A2F8F]",
                            run: () => setLang(lang === "vi" ? "en" : "vi"),
                            badge: lang === "vi" ? "Tiếng Việt" : "English",
                          },
                        ] as { key: string; label: string; icon: React.ComponentType<{ className?: string }>; tone: string; run: () => void; badge?: string }[]
                      ).map(({ key, label, icon: Icon, tone, run, badge }) => (
                        <button
                          key={key}
                          role="menuitem"
                          onClick={() => {
                            run();
                            setShowUserDropdown(false);
                          }}
                          className="w-full flex items-center gap-3 px-2 py-2 rounded-[14px] text-left text-sm font-semibold hover:bg-white dark:hover:bg-white/5 cursor-pointer transition-colors"
                        >
                          <span className={`w-8 h-8 rounded-[10px] grid place-items-center shrink-0 ${tone}`}>
                            <Icon className="w-[18px] h-[18px]" />
                          </span>
                          <span className="flex-1">{label}</span>
                          {badge && (
                            <span className="text-xs font-semibold text-[#6B6E83] dark:text-slate-400">{badge}</span>
                          )}
                        </button>
                      ))}
                    </div>

                    <div className="mt-2 pt-2 border-t border-[#E8E5DA] dark:border-white/10">
                      <button
                        role="menuitem"
                        onClick={() => {
                          onLogout();
                          setShowUserDropdown(false);
                        }}
                        className="w-full flex items-center gap-3 px-2 py-2 rounded-[14px] text-left text-sm font-bold text-[#B8431F] dark:text-[#FF9C7F] hover:bg-[#FCE4DB] dark:hover:bg-[#3A2420] cursor-pointer transition-colors"
                      >
                        <span className="w-8 h-8 grid place-items-center shrink-0">
                          <PiSignOutDuotone className="w-[18px] h-[18px]" />
                        </span>
                        Đăng xuất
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

      {/* Hộp tìm kiếm (Ctrl K): nền kem, ô nhập trắng bo tròn, lối tắt và kết quả dùng ô màu pastel như trang chủ. */}
      {commandPaletteOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1D2540]/40 backdrop-blur-[2px] flex items-start justify-center pt-16 sm:pt-24 p-4 animate-in fade-in duration-100"
          onClick={() => setCommandPaletteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? "Search" : "Tìm kiếm"}
            className="w-full max-w-2xl bg-[#FBFAF3] dark:bg-[#121730] text-[#1D2540] dark:text-white rounded-[28px] shadow-[0_30px_80px_-24px_rgba(29,37,64,0.5)] ring-1 ring-[#E8E5DA] dark:ring-white/10 overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 sm:p-4">
              <div className="flex items-center gap-3 h-14 pl-4 pr-2 rounded-[20px] bg-white dark:bg-white/5 ring-1 ring-[#E8E5DA] dark:ring-white/10 focus-within:ring-2 focus-within:ring-[#1D2540] dark:focus-within:ring-white/60">
                <PiMagnifyingGlassBold className="w-5 h-5 text-[#1D2540] dark:text-white shrink-0" />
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
                  // Viền focus chung (globals.css, không nằm trong layer) thắng class Tailwind; khung ngoài đã có viền focus-within.
                  style={{ outline: "none" }}
                  className="flex-1 min-w-0 bg-transparent text-base sm:text-lg font-semibold placeholder:font-medium placeholder:text-[#9A99A6]"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("");
                      searchInputRef.current?.focus();
                    }}
                    aria-label={isEn ? "Clear" : "Xoá chữ"}
                    className="w-9 h-9 grid place-items-center rounded-full text-[#525569] hover:bg-[#F4F2EA] dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(false)}
                  className="hidden sm:inline-flex items-center h-8 px-3 rounded-full text-xs font-bold text-[#525569] dark:text-slate-300 bg-[#F4F2EA] dark:bg-white/10 hover:bg-[#E8E5DA] cursor-pointer"
                >
                  Esc
                </button>
              </div>

              {/* Lối tắt: thẻ pastel, icon trong ô trắng. */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                {(
                  [
                    [isEn ? "Ask AI tutor" : "Hỏi gia sư AI", <AiTutorMascot key="m" className="!h-5 !w-5" />, () => onOpenAiChat(), "bg-[#DDF0E9] dark:bg-[#17312A]"],
                    [isEn ? "Documents" : "Tài liệu", <PiBooksDuotone key="b" className="w-5 h-5 text-[#8A3A22]" />, () => openPublicPage("/books"), "bg-[#FCE4DB] dark:bg-[#3A2420]"],
                    [isEn ? "Dashboard" : "Bảng điều khiển", <PiChartLineUpDuotone key="d" className="w-5 h-5 text-[#3A2F8F]" />, () => onChangeView("dashboard"), "bg-[#E8E4FC] dark:bg-[#272347]"],
                  ] as const
                ).map(([label, icon, run, tone]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setCommandPaletteOpen(false);
                      run();
                    }}
                    className={`${tone} flex items-center gap-2.5 h-14 px-3 rounded-[18px] text-left text-sm font-bold hover:-translate-y-0.5 transition-transform cursor-pointer`}
                  >
                    <span className="w-8 h-8 rounded-[10px] bg-white/80 grid place-items-center shrink-0">{icon}</span>
                    <span className="leading-tight">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="px-3 sm:px-4 pb-3 max-h-[min(60vh,26rem)] overflow-y-auto">
              <p className="sr-only" aria-live="polite">
                {trimmedTerm.length >= 2 ? (isEn ? `${searchResults.length} results` : `${searchResults.length} kết quả`) : ""}
              </p>

              {trimmedTerm.length >= 2 && searchResults.length === 0 && (
                <div className="mx-1 mb-1 rounded-[20px] bg-white dark:bg-white/5 px-4 py-8 text-center">
                  <p className="font-bold">
                    {isSearching ? (isEn ? "Searching…" : "Đang tìm…") : searchError ?? (isEn ? "Nothing found" : "Chưa có kết quả nào khớp")}
                  </p>
                  {!isSearching && (
                    <p className="mt-1 text-sm text-[#525569] dark:text-slate-400">
                      {isEn ? "Try another word, or ask the AI tutor." : "Thử từ khác, hoặc hỏi gia sư AI nhé."}
                    </p>
                  )}
                </div>
              )}

              <ul id="global_command_results" role="listbox" className="space-y-1">
                {searchGroups.map((group) => {
                  const offset = searchResults.indexOf(group.hits[0]);
                  return (
                    <li key={group.label} role="presentation">
                      <p className="px-2 pt-2 pb-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#5146C9] dark:text-[#B4ACF7]">
                        {group.label}
                      </p>
                      <ul role="group" aria-label={group.label} className="space-y-1">
                        {group.hits.map((hit, j) => {
                          const i = offset + j;
                          const active = i === activeResult;
                          return (
                            <li
                              key={hit.key}
                              id={`search-opt-${i}`}
                              role="option"
                              aria-selected={active}
                              onMouseEnter={() => setActiveIndex(i)}
                              onClick={() => pickResult(hit)}
                              className={`flex items-center gap-3 px-2 py-2 rounded-[18px] cursor-pointer transition-colors ${
                                active ? "bg-white dark:bg-white/[0.07] ring-1 ring-[#E8E5DA] dark:ring-white/10" : ""
                              }`}
                            >
                              <span className={`w-11 h-11 rounded-[14px] grid place-items-center shrink-0 ${hit.tone}`}>
                                <hit.Icon className="w-5 h-5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-[15px] font-bold truncate">{hit.title}</span>
                                <span className="block text-xs text-[#6B6E83] dark:text-slate-400 truncate">{hit.sub}</span>
                              </span>
                              <span
                                className={`w-8 h-8 rounded-full grid place-items-center shrink-0 bg-[#CC4A25] text-white transition-opacity ${active ? "opacity-100" : "opacity-0"}`}
                              >
                                <PiArrowRightBold className="w-3.5 h-3.5" />
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  );
                })}
                {trimmedTerm.length >= 2 && isSearching && searchResults.length > 0 && (
                  <li role="presentation" className="px-2 py-2 text-xs font-semibold text-[#6B6E83] dark:text-slate-400">
                    {isEn ? "Searching lessons…" : "Đang tìm thêm bài học…"}
                  </li>
                )}
              </ul>
            </div>

            <div className="hidden sm:flex items-center gap-4 px-6 py-3 bg-[#F4F2EA] dark:bg-white/[0.03] text-xs font-medium text-[#525569] dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <kbd className="font-sans font-bold px-1.5 py-0.5 rounded-md bg-white dark:bg-white/10 text-[#1D2540] dark:text-slate-200">↑↓</kbd>
                {isEn ? "move" : "chọn"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <kbd className="font-sans font-bold px-1.5 py-0.5 rounded-md bg-white dark:bg-white/10 text-[#1D2540] dark:text-slate-200">Enter</kbd>
                {isEn ? "open" : "mở bài"}
              </span>
              <span className="inline-flex items-center gap-1.5 ml-auto">
                <kbd className="font-sans font-bold px-1.5 py-0.5 rounded-md bg-white dark:bg-white/10 text-[#1D2540] dark:text-slate-200">Ctrl K</kbd>
                {isEn ? "search anywhere" : "tìm ở mọi trang"}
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
          className={`flex flex-col items-center justify-center gap-0.5 min-w-14 min-h-11 text-[11px] font-semibold transition cursor-pointer ${
            activeView === "student" ? "text-[#111111] dark:text-white font-bold" : "text-[#6B6B6B] dark:text-slate-400"
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Trang chủ</span>
        </button>

        <button
          onClick={() => openPublicPage("/video")}
          aria-current={activeView === "videos" ? "page" : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-14 min-h-11 text-[11px] font-semibold transition cursor-pointer ${
            activeView === "videos" ? "text-[#111111] dark:text-white font-bold" : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <PlayCircle className="w-4 h-4" />
          <span>Video</span>
        </button>

        <button
          onClick={onOpenAiChat}
          className="flex flex-col items-center justify-center gap-0.5 min-w-14 min-h-11 text-[11px] font-bold text-[#111111] dark:text-white transition cursor-pointer"
        >
          <div className="w-7 h-7 -mt-2 rounded-full bg-[#111111] dark:bg-white flex items-center justify-center">
            <AiTutorMascot className="!h-6 !w-6" />
          </div>
          <span>Gia sư AI</span>
        </button>

        <button
          onClick={() => openPublicPage("/books")}
          aria-current={activeView === "books" ? "page" : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-14 min-h-11 text-[11px] font-semibold transition cursor-pointer ${
            activeView === "books" ? "text-[#111111] dark:text-white font-bold" : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <BookOpenText className="w-4 h-4" />
          <span>Tài liệu</span>
        </button>

        <button
          onClick={() => {
            if (currentUser) {
              onOpenProfile();
            } else {
              onOpenLogin();
            }
          }}
          className="flex flex-col items-center justify-center gap-0.5 min-w-14 min-h-11 text-[11px] font-semibold text-slate-500 dark:text-slate-400 transition cursor-pointer"
        >
          <UserIcon className="w-4 h-4" />
          <span>{currentUser ? "Cá nhân" : "Đăng nhập"}</span>
        </button>
      </nav>
    </>
  );
};
