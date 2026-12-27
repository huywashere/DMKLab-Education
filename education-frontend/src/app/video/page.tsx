"use client";

import React, { useEffect, useState } from "react";
import { Grade, Lesson, User } from "@/types";
import { MOCK_GRADES } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { lessonPath } from "@/lib/lesson-path";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { VideoLibrary } from "@/features/videos/VideoLibrary";
import { GradeExplorer } from "@/features/student/home/GradeExplorer";
import { SocraticChatbot } from "@/features/student/SocraticChatbot";

export default function VideoPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<Grade>(MOCK_GRADES[4]);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);

  useEffect(() => {
    api.getMyProfile().then((profile) => profile && setCurrentUser(profile)).catch(() => {});
  }, []);

  const openLesson = (lesson: Lesson) => {
    window.location.href = lessonPath(lesson.id, lesson.title);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFAF3] dark:bg-[#0B1120]">
      <Header
        currentUser={currentUser}
        activeView="videos"
        onChangeView={(v) => {
          window.location.href = v === "student" ? "/" : ["about", "contact", "dashboard", "articles", "books"].includes(v) ? `/${v}` : "/";
        }}
        selectedGrade={selectedGrade}
        onSelectGrade={setSelectedGrade}
        onOpenAiChat={() => setIsAiChatOpen(true)}
        onOpenLogin={() => (window.location.href = "/")}
        onOpenRegister={() => (window.location.href = "/")}
        onOpenProfile={() => (window.location.href = "/")}
        onLogout={() => {
          api.clearToken();
          window.location.href = "/";
        }}
      />

      <main className="flex-1 pb-16 md:pb-0">
        <VideoLibrary onOpenLesson={openLesson} />
        <GradeExplorer isVi selectedGrade={selectedGrade} onOpenLesson={openLesson} />
      </main>

      <SocraticChatbot currentUser={currentUser} isOpen={isAiChatOpen} onClose={() => setIsAiChatOpen(false)} onOpen={() => setIsAiChatOpen(true)} />

      <Footer
        onOpenAbout={() => (window.location.href = "/about")}
        onOpenArticles={() => (window.location.href = "/articles")}
        onOpenContact={() => (window.location.href = "/contact")}
      />
    </div>
  );
}
