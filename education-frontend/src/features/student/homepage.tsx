"use client";

import React from "react";
import { User, Grade, Lesson } from "@/types";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { HomeHero } from "./home/HomeHero";
import { GradeExplorer } from "./home/GradeExplorer";
import { SubjectMarquee } from "./home/SubjectMarquee";
import { HomeArticles } from "./home/HomeArticles";
import { FeatureShowcase } from "./home/FeatureShowcase";

interface HomepageProps {
  currentUser?: User | null;
  selectedGrade: Grade;
  onOpenLesson: (lesson: Lesson) => void;
  onOpenAiChat: () => void;
  /** Bài mới xuất bản (từ /catalog): hiện thành dải thẻ ở đầu trang và dùng cho nút "Học thử". */
  featuredLessons?: Lesson[];
  onOpenRegister?: () => void;
  onOpenContact?: () => void;
}

const scrollToGrades = () => {
  document.getElementById("chon-lop")?.scrollIntoView({ behavior: "smooth", block: "start" });
};

export const Homepage: React.FC<HomepageProps> = ({
  selectedGrade,
  onOpenLesson,
  onOpenAiChat,
  featuredLessons = [],
  onOpenRegister,
  onOpenContact,
}) => {
  const { lang } = useLanguage();
  const isVi = lang === "vi";

  const tryLesson = () => {
    if (featuredLessons.length > 0) onOpenLesson(featuredLessons[0]);
    else scrollToGrades();
  };

  return (
    <div className="w-full">
      <HomeHero
        isVi={isVi}
        featuredLessons={featuredLessons}
        onOpenLesson={onOpenLesson}
        onChooseGrade={scrollToGrades}
        onOpenRegister={onOpenRegister}
        onOpenContact={onOpenContact}
      />

      <GradeExplorer isVi={isVi} selectedGrade={selectedGrade} onOpenLesson={onOpenLesson} />
      <SubjectMarquee isVi={isVi} />

      <FeatureShowcase isVi={isVi} onTryLesson={tryLesson} onOpenAiChat={onOpenAiChat} />
      <HomeArticles isVi={isVi} />
    </div>
  );
};

export default Homepage;
