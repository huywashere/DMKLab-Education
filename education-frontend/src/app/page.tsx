"use client";

import { useRouter } from "next/navigation";

import React, { useState, useEffect } from "react";
import { User, Grade, Lesson } from "@/types";
import { api } from "@/lib/api";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import dynamic from "next/dynamic";
import { Homepage } from "@/features/student/homepage";
import { ProfilePage } from "@/features/profile/ProfilePage";

// Fast lightweight loading skeleton for code-split components
const ViewSkeleton = () => (
  <div className="max-w-5xl mx-auto px-4 py-16 space-y-6 animate-pulse">
    <div className="h-8 bg-slate-200 rounded-lg w-1/3 mx-auto" />
    <div className="h-4 bg-slate-200 rounded w-2/3 mx-auto" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
      <div className="h-48 bg-slate-200 rounded-2xl" />
      <div className="h-48 bg-slate-200 rounded-2xl" />
      <div className="h-48 bg-slate-200 rounded-2xl" />
    </div>
  </div>
);

// Code-split dynamic imports: loaded on-demand only when user opens each view
const LessonRoom = dynamic(
  () => import("@/features/student/LessonRoom").then((m) => m.LessonRoom),
  { loading: () => <ViewSkeleton /> }
);
const SocraticChatbot = dynamic(
  () => import("@/features/student/SocraticChatbot").then((m) => m.SocraticChatbot),
  { ssr: false }
);
const LoginPage = dynamic(() => import("@/features/auth/LoginPage").then((m) => m.LoginPage), {
  loading: () => <ViewSkeleton />,
});
const RegisterPage = dynamic(
  () => import("@/features/auth/RegisterPage").then((m) => m.RegisterPage),
  { loading: () => <ViewSkeleton /> }
);

const AboutPage = dynamic(() => import("@/features/about/AboutPage").then((m) => m.AboutPage), {
  loading: () => <ViewSkeleton />,
});
const ArticlesPage = dynamic(
  () => import("@/features/articles/ArticlesPage").then((m) => m.ArticlesPage),
  { loading: () => <ViewSkeleton /> }
);
const ContactPage = dynamic(
  () => import("@/features/contact/ContactPage").then((m) => m.ContactPage),
  { loading: () => <ViewSkeleton /> }
);
const BookReaderPage = dynamic(
  () => import("@/features/books/BookReaderPage").then((m) => m.BookReaderPage),
  { loading: () => <ViewSkeleton /> }
);

export default function HomePage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<Grade>({ id: "", name: "Chọn lớp", code: "", level: "PRIMARY", displayOrder: 0 });
  const [activeView, setActiveView] = useState<
    | "home"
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
  >("home");
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);
  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(false);

  useEffect(() => {
    // 1. Check backend connection & live grades
    api
      .getGrades()
      .then((grades) => {
        if (grades && grades.length > 0) {
          setIsBackendConnected(true);
          setSelectedGrade(grades[0]);
        }
      })
      .catch(() => {
        setIsBackendConnected(false);
      });

    // 2. Load user profile from JWT token if available
    api
      .getMyProfile()
      .then((profile) => {
        if (profile) {
          setCurrentUser(profile);
        }
      })
      .catch(() => setCurrentUser(null));
  }, []);

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    setActiveView("profile");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleRegisterSuccess = (user: User) => {
    setCurrentUser(user);
    setActiveView("profile");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLogout = () => {
    api.clearToken();
    setCurrentUser(null);
    setActiveView("login");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenLesson = (lesson: Lesson) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lesson.id)) {
      router.push("/books");
      return;
    }
    setSelectedLesson(lesson);
    setActiveView("lesson");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCompleteLesson = () => {
    if (currentUser) {
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              energyPoints: prev.energyPoints + 50,
            }
          : null
      );
    }
  };

  const handleOpenAbout = () => {
    setActiveView("about");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenArticles = () => {
    setActiveView("articles");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenContact = () => {
    setActiveView("contact");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header
        currentUser={currentUser}
        activeView={
          activeView === "admin"
            ? "admin"
            : activeView === "dashboard"
              ? "dashboard"
              : activeView === "login"
                ? "login"
                : activeView === "register"
                  ? "register"
                  : activeView === "profile"
                    ? "profile"
                    : activeView === "about"
                      ? "about"
                      : activeView === "articles"
                        ? "articles"
                        : activeView === "contact"
                          ? "contact"
                          : "student"
        }
        onChangeView={(v) => {
          if (v === "admin") {
            router.push("/admin");
          } else if (v === "dashboard") router.push("/dashboard");
          else if (v === "login") setActiveView("login");
          else if (v === "register") setActiveView("register");
          else if (v === "profile") setActiveView("profile");
          else if (v === "about") handleOpenAbout();
          else if (v === "articles") handleOpenArticles();
          else if (v === "books") router.push("/books");
          else if (v === "contact") handleOpenContact();
          else setActiveView("home");
        }}
        selectedGrade={selectedGrade}
        onSelectGrade={setSelectedGrade}
        onOpenAiChat={() => setIsAiChatOpen(true)}
        onOpenLogin={() => setActiveView("login")}
        onOpenRegister={() => setActiveView("register")}
        onOpenProfile={() => setActiveView("profile")}
        onLogout={handleLogout}
        onSelectLesson={handleOpenLesson}
        onOpenAbout={handleOpenAbout}
        onOpenArticles={handleOpenArticles}
        onOpenContact={handleOpenContact}
      />

      <main className="flex-1">
        {activeView === "home" && (
          <Homepage
            currentUser={currentUser}
            selectedGrade={selectedGrade}
            onOpenLesson={handleOpenLesson}
            onOpenAiChat={() => setIsAiChatOpen(true)}
          />
        )}


        {activeView === "about" && (
          <AboutPage
            onBackToHome={() => {
              setActiveView("home");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenRegister={() => {
              setActiveView("register");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenContact={handleOpenContact}
          />
        )}

        {activeView === "articles" && (
          <ArticlesPage
            onBackToHome={() => {
              setActiveView("home");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenContact={handleOpenContact}
            onOpenAbout={handleOpenAbout}
          />
        )}

        {activeView === "books" && (
          <BookReaderPage
            onBackToHome={() => {
              setActiveView("home");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {activeView === "contact" && (
          <ContactPage
            onBackToHome={() => {
              setActiveView("home");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenArticles={handleOpenArticles}
            onOpenAbout={handleOpenAbout}
          />
        )}

        {activeView === "login" && (
          <LoginPage
            onSuccess={handleLoginSuccess}
            onGoToRegister={() => setActiveView("register")}
            onBackToHome={() => setActiveView("home")}
            onOpenAiChat={() => setIsAiChatOpen(true)}
          />
        )}

        {activeView === "register" && (
          <RegisterPage
            onSuccess={handleRegisterSuccess}
            onGoToLogin={() => setActiveView("login")}
            onBackToHome={() => setActiveView("home")}
            onOpenAiChat={() => setIsAiChatOpen(true)}
          />
        )}

        {activeView === "profile" && currentUser && (
          <ProfilePage
            currentUser={currentUser}
            onUpdateUser={(updated) => setCurrentUser(updated)}
            onLogout={handleLogout}
            onBackToHome={() => setActiveView("home")}
            onOpenAiChat={() => setIsAiChatOpen(true)}
          />
        )}

        {activeView === "lesson" && selectedLesson && (
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6">
            <LessonRoom
              currentLesson={selectedLesson}
              onBack={() => {
                setActiveView("home");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onOpenAiChat={() => setIsAiChatOpen(true)}
              onCompleteLesson={handleCompleteLesson}
            />
          </div>
        )}
      </main>

      {currentUser && <SocraticChatbot
        currentUser={currentUser}
        isOpen={isAiChatOpen}
        onClose={() => setIsAiChatOpen(false)}
        onOpen={() => setIsAiChatOpen(true)}
      />}

      <Footer
        onOpenAbout={handleOpenAbout}
        onOpenArticles={handleOpenArticles}
        onOpenContact={handleOpenContact}
        onGetStarted={() => {
          if (!currentUser) {
            setActiveView("register");
          } else {
            setActiveView("home");
          }
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </div>
  );
}
