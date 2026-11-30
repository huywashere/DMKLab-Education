"use client";

import { useRouter } from "next/navigation";

import React, { useState, useEffect } from "react";
import { User, Grade } from "@/types";
import { MOCK_USERS, MOCK_GRADES } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ArticlesPage } from "@/features/articles/ArticlesPage";
import { SocraticChatbot } from "@/features/student/SocraticChatbot";

export default function DedicatedArticlesPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(MOCK_USERS.student);
  const [selectedGrade, setSelectedGrade] = useState<Grade>(MOCK_GRADES[4]);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);

  useEffect(() => {
    api
      .getMyProfile()
      .then((profile) => {
        if (profile) setCurrentUser(profile);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header
        currentUser={currentUser}
        onSwitchUser={() => {}}
        activeView="articles"
        onChangeView={(v) => {
          if (v === "about") router.push("/about");
          else if (v === "contact") router.push("/contact");
          else if (v === "dashboard") router.push("/dashboard");
          else router.push("/");
        }}
        selectedGrade={selectedGrade}
        onSelectGrade={setSelectedGrade}
        onOpenAiChat={() => setIsAiChatOpen(true)}
        onOpenLogin={() => {
          router.push("/");
        }}
        onOpenRegister={() => {
          router.push("/");
        }}
        onOpenProfile={() => {
          router.push("/");
        }}
        onLogout={() => {
          api.clearToken();
          router.push("/");
        }}
      />

      <main className="flex-1">
        <ArticlesPage
          onBackToHome={() => {
            router.push("/");
          }}
          onOpenContact={() => {
            router.push("/contact");
          }}
          onOpenAbout={() => {
            router.push("/about");
          }}
        />
      </main>

      <SocraticChatbot
        currentUser={currentUser || MOCK_USERS.student}
        isOpen={isAiChatOpen}
        onClose={() => setIsAiChatOpen(false)}
        onOpen={() => setIsAiChatOpen(true)}
      />

      <Footer
        onOpenAbout={() => {
          router.push("/about");
        }}
        onOpenArticles={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        onOpenContact={() => {
          router.push("/contact");
        }}
      />
    </div>
  );
}
