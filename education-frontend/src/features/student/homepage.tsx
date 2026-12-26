"use client";

import Image from "next/image";

import React, { useState } from "react";
import { SplineHeroViewer } from "@/components/SplineHeroViewer";
import { User, Grade, Lesson } from "@/types";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  CheckCircle,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Sparkles,
  Award,
  BrainCircuit,
  BarChart3,
  GraduationCap,
} from "lucide-react";
import { FaCalculator, FaEarthAmericas, FaLandmarkDome, FaCoins } from "react-icons/fa6";
import { RiBookOpenFill, RiRobot2Fill } from "react-icons/ri";
import { TbMathFunction, TbMathSymbols, TbAtom } from "react-icons/tb";

import {
  Marquee,
  BentoGrid,
  BentoCard,
  SpotlightCard,
  ShimmerButton,
  GridPattern,
  FadeIn,
  StaggerContainer,
  StaggerItem,
  MagneticElement,
} from "@/components/ui";

interface HomepageProps {
  currentUser?: User | null;
  selectedGrade: Grade;
  onOpenLesson: (lesson: Lesson) => void;
  onOpenAiChat: () => void;
  /** Bài mới xuất bản (từ /catalog): các nút "học thử" mở những bài này. */
  featuredLessons?: Lesson[];
}

export const Homepage: React.FC<HomepageProps> = ({ onOpenLesson, onOpenAiChat, featuredLessons = [] }) => {
  // Mở một bài thật trong danh sách bài mới; chưa có bài nào (backend chưa có dữ liệu) thì không làm gì.
  const openFeatured = (index: number) => {
    if (featuredLessons.length === 0) return;
    onOpenLesson(featuredLessons[index % featuredLessons.length]);
  };
  const { t, lang } = useLanguage();
  const [activeAudienceTab, setActiveAudienceTab] = useState<
    "schools" | "teachers" | "students" | "families"
  >("schools");

  const isVi = lang === "vi";

  // Brilliant-style Interactive Geometric Dissection Puzzle State
  const [puzzlePieces, setPuzzlePieces] = useState<Record<string, boolean>>({
    cornerTL: true,
    innerSq: true,
    innerTR: true,
    cornerBL: true,
    cornerTR: false,
    cornerBR: false,
    innerBL: false,
    innerBR: false,
  });

  const togglePiece = (key: string) => {
    setPuzzlePieces((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filledCount = Object.values(puzzlePieces).filter(Boolean).length;

  // Biology Homology Interactive Simulation States
  const [heroWidgetMode, setHeroWidgetMode] = useState<"limbs" | "chromosomes" | "math">("limbs");
  const [homologySpecies, setHomologySpecies] = useState<"human" | "bat" | "whale" | "cat">(
    "human"
  );
  const [activeBoneGroup, setActiveBoneGroup] = useState<
    "all" | "humerus" | "radiusUlna" | "carpals" | "phalanges"
  >("all");
  const [crossedOver, setCrossedOver] = useState(false);

  const SUBJECT_ITEMS = [
    {
      icon: <TbMathFunction className="w-5 h-5" />,
      labelKey: "subject_math_primary",
      fallback: "Toán: Tiểu học (Lớp 1–5)",
      color: "#1865F2",
      bg: "#EBF2FF",
    },
    {
      icon: <FaCalculator className="w-5 h-5" />,
      labelKey: "subject_math_secondary",
      fallback: "Toán: THCS & THPT (Lớp 6–12)",
      color: "#1865F2",
      bg: "#EBF2FF",
    },
    {
      icon: <TbMathSymbols className="w-5 h-5" />,
      labelKey: "subject_math_by_grade",
      fallback: "Toán: Phân theo lớp học",
      color: "#1865F2",
      bg: "#EBF2FF",
    },
    {
      icon: <TbAtom className="w-5 h-5" />,
      labelKey: "subject_stem",
      fallback: "Khoa học Tự nhiên & STEM",
      color: "#14BF96",
      bg: "#E6FAF6",
    },
    {
      icon: <FaEarthAmericas className="w-5 h-5" />,
      labelKey: "subject_english",
      fallback: "Tiếng Anh giao tiếp K–12",
      color: "#8B5CF6",
      bg: "#F3F0FF",
    },
    {
      icon: <RiBookOpenFill className="w-5 h-5" />,
      labelKey: "subject_literature",
      fallback: "Ngữ Văn & Ngôn ngữ học",
      color: "#F59E0B",
      bg: "#FFF9EB",
    },
    {
      icon: <FaLandmarkDome className="w-5 h-5" />,
      labelKey: "subject_history",
      fallback: "Lịch sử & Địa lý Việt Nam",
      color: "#EF4444",
      bg: "#FEF2F2",
    },
    {
      icon: <FaCoins className="w-5 h-5" />,
      labelKey: "subject_economics",
      fallback: "Kinh tế & Giáo dục tài chính",
      color: "#10B981",
      bg: "#ECFDF5",
    },
    {
      icon: <RiRobot2Fill className="w-5 h-5" />,
      labelKey: "subject_ai_coding",
      fallback: "AI & Lập trình cho học sinh",
      color: "#6366F1",
      bg: "#EEEFFF",
    },
  ];

  const TRUST_BADGES = [
    { label: "Bám sát chương trình GDPT 2018", icon: "📚" },
    { label: "Lớp 1 đến lớp 12", icon: "🏫" },
    { label: "Gia sư AI gợi mở Socratic", icon: "💡" },
    { label: "Trắc nghiệm theo từng bài", icon: "📝" },
    { label: "4 mức độ thành thạo", icon: "🎯" },
    { label: "Tự lưu tiến độ học", icon: "💾" },
    { label: "Học trên máy tính và điện thoại", icon: "📱" },
  ];
  const HOW_WORKS_CHECKS = [
    t("hero_check_1", "Luyện tập xây dựng hiểu biết thông qua các kỹ năng theo chuẩn chương trình"),
    t("hero_check_2", "Phản hồi tức thì giúp học sinh vượt qua điểm khó khi gặp"),
    t("hero_check_3", "Thấu hiểu học sinh giúp giáo viên định hướng chính xác"),
  ];

  const LEARNER_CHECKS = [
    t("results_check_1", "Tự lưu vị trí xem video, học tiếp trên mọi thiết bị"),
    t("results_check_2", "4 mức độ: Chưa học → Làm quen → Thành thạo → Tinh thông"),
    t("results_check_3", "Chuỗi ngày học và điểm năng lượng giữ động lực mỗi ngày"),
  ];
  return (
    <div className="w-full">
      {/* ────────────────────────────────────────────────
          HERO HEADER:
          Editorial serif headline, interactive math puzzle, warm oat canvas
      ──────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-[#F9F7F5] dark:bg-[#081225] border-b border-slate-200/80 dark:border-slate-800 transition-colors duration-200 pt-10 sm:pt-16 lg:pt-24 pb-20 sm:pb-28 lg:pb-36 min-h-[640px] flex items-center">
        {/* Subtle Isometric Diamond Grid Pattern at Bottom */}
        <div
          className="absolute inset-x-0 bottom-0 h-56 sm:h-72 pointer-events-none opacity-30 dark:opacity-10"
          style={{
            backgroundImage: `linear-gradient(30deg, transparent 48.75%, rgba(180, 170, 160, 0.5) 49.5%, rgba(180, 170, 160, 0.5) 50.5%, transparent 51.25%), linear-gradient(150deg, transparent 48.75%, rgba(180, 170, 160, 0.5) 49.5%, rgba(180, 170, 160, 0.5) 50.5%, transparent 51.25%)`,
            backgroundSize: "72px 42px",
          }}
          aria-hidden="true"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left: Editorial Serif Headline + Subhead + Pill CTAs + Laurel Awards */}
            <FadeIn direction="up" delay={0.05} className="lg:col-span-7 space-y-6 sm:space-y-8 text-center lg:text-left">
              <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[60px] xl:text-[66px] font-extrabold text-slate-900 dark:text-white leading-[1.1] tracking-tight text-balance">
                {isVi ? (
                  <>
                    Gia sư cá nhân <br className="hidden sm:inline" />
                    cho học sinh <br className="hidden sm:inline" />
                    từ lớp 1 đến lớp 12
                  </>
                ) : (
                  <>
                    Your personal <br className="hidden sm:inline" />
                    tutor for students <br className="hidden sm:inline" />
                    in grades 1 to 12
                  </>
                )}
              </h1>

              <p className="text-base sm:text-lg lg:text-xl text-slate-600 dark:text-slate-300 font-normal leading-relaxed max-w-xl mx-auto lg:mx-0">
                {isVi
                  ? "Học qua bài giảng video, làm trắc nghiệm theo từng bài và hỏi gia sư AI gợi mở từng bước, bám sát chương trình GDPT 2018."
                  : "Learn with video lessons, take a quiz for every lesson and get step-by-step hints from an AI tutor, aligned with the Vietnamese curriculum."}
              </p>

              {/* 2 Signature Pill CTA Buttons with GSAP Magnetic Interaction */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-center justify-center lg:justify-start gap-3.5 sm:gap-4 pt-2">
                <MagneticElement strength={0.22} className="w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => openFeatured(0)}
                    className="w-full sm:w-auto px-8 sm:px-10 py-4 rounded-full bg-[#05ac60] hover:bg-[#049653] active:scale-[0.98] text-white font-bold text-base sm:text-lg shadow-sm hover:shadow-md transition-all cursor-pointer text-center block whitespace-nowrap"
                  >
                    {isVi ? "Tôi là người học" : "I’m a learner"}
                  </button>
                </MagneticElement>

                <MagneticElement strength={0.22} className="w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onOpenAiChat}
                    className="w-full sm:w-auto px-7 sm:px-8 py-4 rounded-full bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-[0.98] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 font-semibold text-base sm:text-lg shadow-sm hover:shadow-md transition-all cursor-pointer text-center block whitespace-nowrap"
                  >
                    {isVi ? "Tôi là phụ huynh hoặc giáo viên" : "I’m a parent or teacher"}
                  </button>
                </MagneticElement>
              </div>

            </FadeIn>

            {/* Right: Modern Spline 3D Interactive WebGL Hero (Verified Online Standard) */}
            <div className="lg:col-span-5 flex justify-center">
              <SplineHeroViewer isVi={isVi} />
            </div>
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────
          MAGIC UI MARQUEE TICKER — National EdTech Standards
      ──────────────────────────────────────────────── */}
      <section className="bg-slate-900 text-slate-200 py-3 border-y border-slate-800 overflow-hidden">
        <Marquee pauseOnHover duration="35s">
          {TRUST_BADGES.map((badge, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2 px-4 py-1 rounded-full bg-slate-800/90 border border-slate-700/80 text-xs font-semibold text-slate-200 shrink-0"
            >
              <span>{badge.icon}</span>
              <span>{badge.label}</span>
            </div>
          ))}
        </Marquee>
      </section>

      {/* ────────────────────────────────────────────────
          DẢI ĐIỂM CHÍNH CỦA SẢN PHẨM
      ──────────────────────────────────────────────── */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] py-10 transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-4 grid grid-cols-2 sm:grid-cols-4 gap-6 text-center">
          {[
            { value: isVi ? "Lớp 1–12" : "Grades 1–12", label: isVi ? "theo chương trình GDPT 2018" : "Vietnamese national curriculum", color: "text-[#21242C] dark:text-white" },
            { value: "Video", label: isVi ? "bài giảng xem lại bất cứ lúc nào" : "lessons to rewatch any time", color: "text-[#1865F2] dark:text-blue-400" },
            { value: isVi ? "Gia sư AI" : "AI tutor", label: isVi ? "gợi ý từng bước khi em bí" : "step-by-step hints when stuck", color: "text-[#14BF96]" },
            { value: isVi ? "Tiến độ" : "Progress", label: isVi ? "tự lưu sau mỗi bài học" : "saved after every lesson", color: "text-[#21242C] dark:text-white" },
          ].map((item) => (
            <div key={item.value} className="space-y-1">
              <p className={`text-2xl sm:text-3xl font-black ${item.color}`}>{item.value}</p>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">{item.label}</p>
            </div>
          ))}
        </div>
      </section>
      {/* ────────────────────────────────────────────────
          MAGIC UI / GODLY BENTO GRID SECTION
          Showcasing 4 Core Breakthrough Innovations
      ──────────────────────────────────────────────── */}
      <section className="bg-slate-50 dark:bg-[#081224] py-16 sm:py-24 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 dark:bg-blue-950/60 text-[#1865F2] dark:text-blue-400 text-xs font-bold">
              <BrainCircuit className="w-4 h-4" />
              <span>Đột Phá Công Nghệ Giáo Dục</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
              Phương pháp học tập thế hệ mới
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Kết hợp hoàn hảo giữa phương pháp sư phạm Socratic và Trí tuệ Nhân tạo để đào sâu tư
              duy.
            </p>
          </div>

          <BentoGrid>
            {/* Card 1 (Span 2): Socratic AI Tutor */}
            <BentoCard
              name="Gia Sư Trí Tuệ Nhân Tạo Socratic"
              className="md:col-span-2 bg-gradient-to-br from-white to-blue-50/40 dark:from-[#0B172E] dark:to-[#0F244A]"
              description="Không cho chép bài, không giải hộ. Socratic AI đóng vai trò người thầy đồng hành, đặt các câu hỏi dẫn dắt từng bước để học sinh tự mình tìm ra lời giải."
              tag="Trí Tuệ Nhân Tạo 2.0"
              Icon={Sparkles}
              cta="Hỏi đáp cùng AI"
              onClick={onOpenAiChat}
              background={
                <div className="absolute right-0 top-0 w-80 h-full opacity-20 dark:opacity-30 flex items-center justify-center pr-6">
                  <RiRobot2Fill className="w-56 h-56 text-[#1865F2]" />
                </div>
              }
            />

            {/* Card 2 (Span 1): Adaptive Learning Graph */}
            <BentoCard
              name="Lộ Trình Thích Ứng Cá Nhân"
              className="md:col-span-1 bg-white dark:bg-[#0B172E]"
              description="Hệ thống tự động phát hiện lỗ hổng kiến thức từ các lớp dưới và gợi ý bài ôn tập bổ trợ chính xác."
              tag="Cá Nhân Hóa"
              Icon={BarChart3}
              cta="Khám phá lộ trình"
              onClick={() => openFeatured(1)}
            />

            {/* Card 3 (Span 1): 4 Mastery Levels */}
            <BentoCard
              name="4 Cấp Độ Tinh Thông Kỹ Năng"
              className="md:col-span-1 bg-white dark:bg-[#0B172E]"
              description="Mô hình Mastery Learning chuẩn quốc tế: Chưa học → Làm quen → Thành thạo → Tinh thông."
              tag="Mastery Learning"
              Icon={Award}
              cta="Xem thang đo"
              onClick={() => openFeatured(0)}
            />

            {/* Card 4 (Span 2): K-12 Interactive Curriculum */}
            <BentoCard
              name="Thư Viện Bài Giảng & Khảo Thí Chuẩn K–12"
              className="md:col-span-2 bg-gradient-to-br from-white to-emerald-50/40 dark:from-[#0B172E] dark:to-[#0D2E30]"
              description="Bài giảng video và trắc nghiệm theo từng bài, sắp xếp theo lớp và môn học bám sát chương trình GDPT 2018. Kho bài được bổ sung liên tục."
              tag="Chương trình GDPT 2018"
              Icon={GraduationCap}
              cta="Bắt đầu luyện tập"
              onClick={() => openFeatured(0)}
              background={
                <div className="absolute right-0 top-0 w-80 h-full opacity-20 dark:opacity-30 flex items-center justify-center pr-6">
                  <TbAtom className="w-56 h-56 text-[#14BF96]" />
                </div>
              }
            />
          </BentoGrid>
        </div>
      </section>

      {/* ────────────────────────────────────────────────
          COURSES DIRECTORY — Aceternity Spotlight Cards
      ──────────────────────────────────────────────── */}
      <section className="bg-white dark:bg-[#08182D] py-16 sm:py-24 border-b border-slate-100 dark:border-slate-800 transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1865F2]/10 text-[#1865F2] dark:text-blue-400 text-xs font-bold">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Chương Trình Học K–12 Toàn Diện</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#0B2149] dark:text-white tracking-tight">
              {t("courses_heading", "Khám phá các khóa học theo lĩnh vực")}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Bài giảng video và trắc nghiệm theo từng khối lớp, kèm gia sư AI hỗ trợ trong mỗi bài
              học.
            </p>
          </div>

          {/* 4 Major Domains with Aceternity Spotlight Effect */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Domain 1: Toán học */}
            <SpotlightCard
              spotlightColor="rgba(24, 101, 242, 0.18)"
              className="flex flex-col justify-between group border-2 hover:border-[#1865F2]"
            >
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-xl bg-[#EBF2FF] dark:bg-blue-900/40 text-[#1865F2] flex items-center justify-center font-bold shadow-xs">
                  <TbMathFunction className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#0B2149] dark:text-white group-hover:text-[#1865F2] transition-colors">
                    Toán học K–12
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Từ số học cơ bản đến đại số, hình học, lượng giác và giải tích vi phân ôn thi
                    THPT Quốc gia.
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <div className="flex items-center gap-1.5 hover:text-[#1865F2] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1865F2]" />
                    <span>Toán Tiểu học (Lớp 1 – Lớp 5)</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#1865F2] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1865F2]" />
                    <span>Toán THCS (Lớp 6 – Lớp 9)</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#1865F2] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1865F2]" />
                    <span>Toán THPT (Lớp 10 – Lớp 12)</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#1865F2] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1865F2]" />
                    <span>Đại số & Luyện thi THPTQG</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openFeatured(0)}
                className="mt-6 w-full py-2.5 rounded-xl bg-[#EBF2FF] dark:bg-[#1E293B] hover:bg-[#1865F2] dark:hover:bg-[#1865F2] text-[#1865F2] dark:text-blue-300 hover:text-white dark:hover:text-white font-bold text-xs border border-blue-200 dark:border-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Học môn Toán</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </SpotlightCard>

            {/* Domain 2: Khoa học & STEM */}
            <SpotlightCard
              spotlightColor="rgba(20, 191, 150, 0.18)"
              className="flex flex-col justify-between group border-2 hover:border-[#14BF96]"
            >
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-xl bg-[#E6FAF6] dark:bg-emerald-950/50 text-[#14BF96] flex items-center justify-center font-bold shadow-xs">
                  <TbAtom className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#0B2149] dark:text-white group-hover:text-[#14BF96] transition-colors">
                    Khoa học & STEM
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Khám phá thế giới qua các bài học tương tác: Vật lý, Hóa học, Sinh học và Khoa
                    học Tự nhiên.
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <div className="flex items-center gap-1.5 hover:text-[#14BF96] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#14BF96]" />
                    <span>Khoa học Tự nhiên THCS</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#14BF96] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#14BF96]" />
                    <span>Vật lý lý thuyết & Thí nghiệm</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#14BF96] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#14BF96]" />
                    <span>Hóa học: Phản ứng & Hợp chất</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#14BF96] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#14BF96]" />
                    <span>Sinh học tế bào & Di truyền</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openFeatured(2)}
                className="mt-6 w-full py-2.5 rounded-xl bg-[#E6FAF6] dark:bg-[#1E293B] hover:bg-[#14BF96] dark:hover:bg-[#14BF96] text-[#008272] dark:text-emerald-300 hover:text-white dark:hover:text-white font-bold text-xs border border-emerald-200 dark:border-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Học Khoa học</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </SpotlightCard>

            {/* Domain 3: Lập trình & AI */}
            <SpotlightCard
              spotlightColor="rgba(116, 51, 255, 0.18)"
              className="flex flex-col justify-between group border-2 hover:border-[#7433FF]"
            >
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-xl bg-[#F3F0FF] dark:bg-purple-950/50 text-[#7433FF] flex items-center justify-center font-bold shadow-xs">
                  <RiRobot2Fill className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#0B2149] dark:text-white group-hover:text-[#7433FF] transition-colors">
                    Lập trình & Tin học
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Xây dựng tư duy logic qua Scratch, Python, thuật toán và nhập môn Trí tuệ nhân
                    tạo (AI).
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <div className="flex items-center gap-1.5 hover:text-[#7433FF] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7433FF]" />
                    <span>Lập trình Scratch cho thiếu nhi</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#7433FF] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7433FF]" />
                    <span>Python căn bản & Dự án</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#7433FF] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7433FF]" />
                    <span>Thuật toán & Tư duy máy tính</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#7433FF] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7433FF]" />
                    <span>Nhập môn Trí Tuệ Nhân Tạo (AI)</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openFeatured(1)}
                className="mt-6 w-full py-2.5 rounded-xl bg-[#F3F0FF] dark:bg-[#1E293B] hover:bg-[#7433FF] dark:hover:bg-[#7433FF] text-[#7433FF] dark:text-purple-300 hover:text-white dark:hover:text-white font-bold text-xs border border-purple-200 dark:border-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Học Lập trình & AI</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </SpotlightCard>

            {/* Domain 4: Ngôn ngữ & Xã hội */}
            <SpotlightCard
              spotlightColor="rgba(234, 88, 12, 0.18)"
              className="flex flex-col justify-between group border-2 hover:border-[#EA580C]"
            >
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-xl bg-[#FFF7ED] dark:bg-orange-950/50 text-[#EA580C] flex items-center justify-center font-bold shadow-xs">
                  <RiBookOpenFill className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#0B2149] dark:text-white group-hover:text-[#EA580C] transition-colors">
                    Ngôn ngữ & Xã hội
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Trau dồi cảm thụ Ngữ Văn, Tiếng Anh giao tiếp K–12, Lịch sử và Địa lý quê hương
                    Việt Nam.
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <div className="flex items-center gap-1.5 hover:text-[#EA580C] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C]" />
                    <span>Ngữ Văn: Đọc hiểu & Cảm thụ</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#EA580C] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C]" />
                    <span>Tiếng Anh K–12 chuẩn CEFR</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#EA580C] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C]" />
                    <span>Lịch sử & Văn hóa Việt Nam</span>
                  </div>
                  <div className="flex items-center gap-1.5 hover:text-[#EA580C] cursor-pointer">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C]" />
                    <span>Kinh tế & Giáo dục tài chính</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openFeatured(0)}
                className="mt-6 w-full py-2.5 rounded-xl bg-[#FFF7ED] dark:bg-[#1E293B] hover:bg-[#EA580C] dark:hover:bg-[#EA580C] text-[#EA580C] dark:text-orange-300 hover:text-white dark:hover:text-white font-bold text-xs border border-orange-200 dark:border-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Học Nhân văn</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </SpotlightCard>
          </div>

          {/* Quick Filter Pill Badges with Staggered Motion */}
          <StaggerContainer
            staggerChildren={0.04}
            className="pt-4 flex flex-wrap justify-center gap-2.5"
          >
            {SUBJECT_ITEMS.map((item, idx) => (
              <StaggerItem key={idx}>
                <button
                  type="button"
                  onClick={() => openFeatured(idx)}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold border border-[#E4E7EB] dark:border-slate-700 hover:border-[#1865F2] hover:shadow-xs bg-[#F7F8FA] dark:bg-[#1E293B] hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
                >
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xs"
                    style={{ backgroundColor: item.bg, color: item.color }}
                  >
                    {item.icon}
                  </span>
                  <span className="text-[#21242C] dark:text-slate-100">
                    {t(item.labelKey, item.fallback)}
                  </span>
                </button>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* ────────────────────────────────────────────────
          CÁCH DMKLAB HOẠT ĐỘNG — bố cục hai cột
      ──────────────────────────────────────────────── */}
      <section className="bg-white dark:bg-[#0B1120] py-16 sm:py-24 border-b border-slate-100 dark:border-slate-800 transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left text */}
          <div className="space-y-5">
            <p className="text-xs font-bold uppercase tracking-widest text-[#1865F2] dark:text-blue-400">
              {t("how_badge", "Cách DMKLab hoạt động")}
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#21242C] dark:text-white leading-tight">
              {t("how_title_1", "Tiến bộ thực sự bắt đầu từ")}{" "}
              <span className="text-[#1865F2] dark:text-blue-400">
                {t("how_title_emphasis", "cách")}
              </span>{" "}
              {t("how_title_2", "học sinh học.")}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {t(
                "how_desc",
                "Học sinh học tốt nhất khi thực hành đều đặn, nhận phản hồi ngay và được hỗ trợ kịp thời. DMKLab giúp điều đó khả thi để học sinh luôn tiến về phía trước, dù ở đâu trong hành trình học tập."
              )}
            </p>
            <ul className="space-y-3">
              {HOW_WORKS_CHECKS.map((c, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm sm:text-base text-slate-700 dark:text-slate-200"
                >
                  <CheckCircle className="w-5 h-5 text-[#14BF96] shrink-0 mt-0.5" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: Mastery Growth graphic */}
          <div className="relative flex justify-center items-center bg-slate-50 dark:bg-slate-800/60 rounded-3xl p-6 sm:p-10 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div
              className="w-full max-w-md space-y-3"
              role="img"
              aria-label="4 mức độ thành thạo: Chưa học, Làm quen, Thành thạo, Tinh thông"
            >
              {[
                { label: isVi ? "Chưa học" : "Not started", width: "w-[12%]", color: "bg-slate-300 dark:bg-slate-600" },
                { label: isVi ? "Làm quen" : "Familiar", width: "w-[40%]", color: "bg-amber-400" },
                { label: isVi ? "Thành thạo" : "Proficient", width: "w-[72%]", color: "bg-[#1865F2]" },
                { label: isVi ? "Tinh thông" : "Mastered", width: "w-full", color: "bg-[#14BF96]" },
              ].map((level, i) => (
                <div key={level.label} className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                    {i + 1}
                  </span>
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">{level.label}</p>
                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div className={`h-full rounded-full ${level.width} ${level.color}`} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────
          LEARNER RESULTS — Every skill counts
      ──────────────────────────────────────────────── */}
      <section className="bg-[#F7F8FA] dark:bg-[#080D1A] py-16 sm:py-24 border-b border-slate-100 dark:border-slate-800 transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left image */}
          <div className="flex justify-center">
            <div className="relative w-full max-w-sm">
              <Image
                src="/img-web/background-hoc-tap-1-002.webp"
                alt="Kết quả học sinh"
                className="w-full rounded-3xl object-cover shadow-xl border border-slate-200 dark:border-slate-700"
                style={{ aspectRatio: "1/1" }}
                loading="lazy"
                decoding="async"
                width={1000}
                height={625}
              />
              {/* Floating progress chart overlay */}
              <div className="absolute -bottom-5 -right-5 bg-white dark:bg-[#131E35] rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-3">
                <div className="w-36 space-y-1.5" aria-hidden="true">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    {isVi ? "Tiến độ bài học" : "Lesson progress"}
                  </p>
                  <div className="flex items-end gap-1 h-12">
                    {[30, 45, 40, 62, 70, 85].map((h, i) => (
                      <div key={i} className="flex-1 rounded-t bg-[#14BF96]" style={{ height: `${h}%`, opacity: 0.45 + i * 0.1 }} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right text */}
          <div className="space-y-5">
            <p className="text-xs font-bold uppercase tracking-widest text-[#14BF96]">
              {t("results_badge", "Theo dõi tiến bộ")}
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#21242C] dark:text-white leading-tight">
              {t("results_title", "Biết rõ mình đang ở đâu.")}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {t(
                "results_desc",
                "Mỗi bài học ghi lại vị trí xem video, kết quả trắc nghiệm và mức độ thành thạo. Học sinh quay lại đúng chỗ đang học, còn lỗ hổng nào thì thấy ngay."
              )}
            </p>
            <ul className="space-y-3">
              {LEARNER_CHECKS.map((c, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm sm:text-base text-slate-700 dark:text-slate-200"
                >
                  <CheckCircle className="w-5 h-5 text-[#14BF96] shrink-0 mt-0.5" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => openFeatured(0)}
              className="dmk-btn-primary text-sm px-6 py-3 cursor-pointer gap-2"
            >
              <span>{t("results_btn", "Vào học thử")}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────
          AUDIENCE TABS — Schools / Teachers / Students / Families
      ──────────────────────────────────────────────── */}
      <section className="bg-white dark:bg-[#0B1120] py-16 sm:py-24 border-b border-slate-100 dark:border-slate-800 transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Tab Nav */}
          <div className="flex gap-6 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
            {[
              { key: "schools", label: t("audience_tab_schools", "Trường học & Sở GD") },
              { key: "teachers", label: t("audience_tab_teachers", "Giáo viên") },
              { key: "students", label: t("audience_tab_students", "Học sinh") },
              { key: "families", label: t("audience_tab_families", "Gia đình") },
            ].map((tItem) => (
              <button
                key={tItem.key}
                type="button"
                onClick={() => setActiveAudienceTab(tItem.key as typeof activeAudienceTab)}
                className={`pb-3 text-sm sm:text-base font-bold whitespace-nowrap border-b-2 transition cursor-pointer ${
                  activeAudienceTab === tItem.key
                    ? "border-[#1865F2] dark:border-blue-400 text-[#1865F2] dark:text-blue-400"
                    : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                {tItem.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-5">
              <h2 className="text-3xl font-extrabold text-[#21242C] dark:text-white leading-tight">
                {activeAudienceTab === "schools" &&
                  t("audience_schools_title", "Đồng hành cùng nhà trường.")}
                {activeAudienceTab === "teachers" &&
                  t("audience_teachers_title", "Cung cấp cho mỗi học sinh sự hỗ trợ cần thiết.")}
                {activeAudienceTab === "students" &&
                  t("audience_students_title", "Tự học theo tốc độ của bản thân.")}
                {activeAudienceTab === "families" &&
                  t("audience_families_title", "Xem con bạn học thật sự hiệu quả.")}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeAudienceTab === "schools" &&
                  t(
                    "audience_schools_desc",
                    "Nhà trường có thể dùng DMKLab để giao bài giảng video và luyện tập theo chương trình GDPT 2018 cho học sinh. Liên hệ đội ngũ DMKLab để trao đổi cách triển khai phù hợp."
                  )}
                {activeAudienceTab === "teachers" &&
                  t(
                    "audience_teachers_desc",
                    "Hiểu chính xác mỗi học sinh cần gì, tiết kiệm thời gian chuẩn bị bài và tập trung vào những khoảnh khắc dạy học quan trọng nhất."
                  )}
                {activeAudienceTab === "students" &&
                  t(
                    "audience_students_desc",
                    "Bài giảng video, trắc nghiệm theo từng bài và gia sư AI luôn sẵn sàng gợi ý khi em bí. Học theo lớp, theo môn, xem lại bất cứ lúc nào."
                  )}
                {activeAudienceTab === "families" &&
                  t(
                    "audience_families_desc",
                    "Theo dõi tiến độ học tập của con, biết con đang học gì và cần hỗ trợ ở đâu – tất cả trong một nơi."
                  )}
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => openFeatured(0)}
                  className="dmk-btn-primary text-sm px-5 py-2.5 cursor-pointer"
                >
                  {activeAudienceTab === "schools"
                    ? t("audience_btn_partnership", "Trao đổi với DMKLab")
                    : t("audience_btn_get_started", "Bắt đầu ngay")}
                </button>
                <button
                  type="button"
                  onClick={onOpenAiChat}
                  className="dmk-btn-outline text-sm px-5 py-2.5 cursor-pointer"
                >
                  {t("audience_btn_contact", "Liên hệ với chúng tôi")}
                </button>
              </div>
            </div>

            {/* Right side image depending on tab */}
            <div className="flex justify-center">
              <div className="w-full max-w-md rounded-2xl overflow-hidden bg-[#E8F5FF] dark:bg-slate-800/80 border border-blue-100 dark:border-slate-700 shadow-md">
                <Image
                  src={
                    activeAudienceTab === "schools" || activeAudienceTab === "teachers"
                      ? "/img-web/background-hoc-tap-1-002.webp"
                      : "/img-web/background-hoc-tap-001.webp"
                  }
                  alt="Minh hoạ"
                  className="w-full h-56 object-cover"
                  loading="lazy"
                  decoding="async"
                  width={1000}
                  height={625}
                />
                <div className="p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-full bg-[#14BF96] flex items-center justify-center">
                      <CheckCircle className="w-3.5 h-3.5 text-white fill-[#14BF96]" />
                    </div>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {t("audience_card_skill_practiced", "Thực hành 25 bài tập kỹ năng")}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full">
                    <div className="h-full w-2/3 bg-[#14BF96] rounded-full" />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t(
                      "audience_card_status",
                      "Đang ở mức Thành Thạo — tiếp tục để đạt Tinh Thông!"
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────
          SOCRATIC AI CTA BANNER — Solid midnight navy with GridPattern
      ──────────────────────────────────────────────── */}
      <section className="bg-[#0A2540] py-16 sm:py-20 relative overflow-hidden">
        <GridPattern width={40} height={40} className="opacity-25" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center relative z-10">
          <div className="space-y-5 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-emerald-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              {t("ai_banner_tag", "Trợ lý AI giáo dục K–12")}
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight">
              {t("ai_banner_title_1", "DMK AI – Gia sư AI gợi mở")}{" "}
              <span className="text-[#14BF96]">{t("ai_banner_title_socratic", "Socratic")}</span>{" "}
              {t("ai_banner_title_2", "của bạn.")}
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {t(
                "ai_banner_desc",
                "Không cho chép bài. Không đưa đáp án ngay. DMK AI đặt câu hỏi dẫn dắt tư duy giúp học sinh thực sự hiểu – không chỉ làm xong bài tập."
              )}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <ShimmerButton
                onClick={onOpenAiChat}
                background="#14BF96"
                className="text-sm px-6 py-3"
              >
                <Sparkles className="w-4 h-4" />
                <span>{t("ai_banner_btn", "Trải nghiệm DMK AI ngay")}</span>
              </ShimmerButton>
            </div>
          </div>

          {/* DMK AI Illustration */}
          <div className="flex justify-center">
            <div className="relative">
              <div className="w-72 h-72 bg-gradient-to-br from-emerald-500/20 to-blue-500/10 rounded-3xl flex items-center justify-center border border-white/10 shadow-xl">
                <RiRobot2Fill className="w-40 h-40 text-[#14BF96] drop-shadow-2xl" aria-label="DMK AI" />
              </div>
              {/* Floating chat bubble */}
              <div className="absolute -top-4 -right-4 bg-white rounded-2xl shadow-xl p-3 max-w-[180px] border border-slate-100 text-slate-800">
                <p className="text-[11px] font-medium leading-relaxed">
                  {t("ai_bubble_prompt", '💡 "Bước đầu tiên em định làm gì với bài toán này?"')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};


export default Homepage;
