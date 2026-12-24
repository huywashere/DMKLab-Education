"use client";

import { useRouter } from "next/navigation";

import React, { useState, useEffect } from "react";
import { User, Grade } from "@/types";
import { MOCK_USERS, MOCK_GRADES } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AboutPage } from "@/features/about/AboutPage";
import { SocraticChatbot } from "@/features/student/SocraticChatbot";

export default function DedicatedAboutPage() {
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
        activeView="about"
        onChangeView={(v) => {
          if (v === "articles") router.push("/articles");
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
        <AboutPage
          onBackToHome={() => {
            router.push("/");
          }}
          onOpenRegister={() => {
            router.push("/");
          }}
          onOpenContact={() => {
            router.push("/contact");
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
        onOpenAbout={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        onOpenArticles={() => {
          router.push("/articles");
        }}
        onOpenContact={() => {
          router.push("/contact");
        }}
      />
    </div>
  );
}
