"use client";

import { useRouter } from "next/navigation";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { User, Grade, Lesson } from "@/types";
import { MOCK_GRADES } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { lessonIdFromUrl, lessonPath } from "@/lib/lesson-path";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import dynamic from "next/dynamic";
import { PageLoader } from "@/components/ui/Loader";
import { Homepage } from "@/features/student/homepage";
import { ProfilePage } from "@/features/profile/ProfilePage";

// Hiện khi một trang tách mã (dynamic import) đang tải.
const ViewSkeleton = () => <PageLoader />;

// Code-split dynamic imports: loaded on-demand only when user opens each view
const LessonRoom = dynamic(
  () => import("@/features/student/LessonRoom").then((m) => m.LessonRoom),
  { loading: () => <ViewSkeleton /> }
);
const SocraticChatbot = dynamic(
  () => import("@/features/student/SocraticChatbot").then((m) => m.SocraticChatbot),
  { ssr: false }
);
const StudentDashboard = dynamic(
  () => import("@/features/student/StudentDashboard").then((m) => m.StudentDashboard),
  { loading: () => <ViewSkeleton /> }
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

type View =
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
  | "contact";

// Các trang được ghi lên thanh địa chỉ (/?view=...), để tải lại hay gửi link vẫn mở đúng trang.
const URL_VIEWS: View[] = ["dashboard", "login", "register", "profile", "about", "articles", "books", "contact"];

/** Đường dẫn của một trang: bài học có trang riêng /bai-hoc/<tên>-<id> (dạng cũ /?lessonId=... vẫn mở được). */
function urlFor(view: View, lessonId: string | null, lessonTitle?: string): string {
  if (view === "lesson" && lessonId) return lessonPath(lessonId, lessonTitle);
  if (URL_VIEWS.includes(view)) return `/?view=${view}`;
  return "/";
}

export default function HomePage() {
  const router = useRouter();
  // Mặc định là khách; chỉ coi là đã đăng nhập khi backend xác nhận token (/auth/me).
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<Grade>(MOCK_GRADES[4]); // Lớp 5
  const [activeView, setActiveView] = useState<View>("home");
  // Id bài đang mở (kể cả khi đang tải), dùng cho thanh địa chỉ.
  const [lessonId, setLessonId] = useState<string | null>(null);
  // Bài đang mở và các bài cùng môn, lấy từ danh mục thật (/catalog).
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [lessonPlaylist, setLessonPlaylist] = useState<Lesson[]>([]);
  const [lessonError, setLessonError] = useState<string | null>(null);
  // Bài mới xuất bản: dùng cho các nút "học thử" trên trang chủ và gợi ý trong ô tìm kiếm.
  const [featuredLessons, setFeaturedLessons] = useState<Lesson[]>([]);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);
  // Bài đang mở trong phòng học: gửi kèm câu hỏi để gia sư AI tìm tài liệu đúng bài/môn
  const [chatLesson, setChatLesson] = useState<Lesson | null>(null);
  // Câu hỏi soạn sẵn (ví dụ "Hỏi AI về đoạn này" trong video) để điền vào khung chat.
  const [chatDraft, setChatDraft] = useState<string | undefined>(undefined);
  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(false);
  const isGuestRef = useRef(false);

  useEffect(() => {
    // 1. Check backend connection & live grades
    api
      .getGrades()
      .then((grades) => {
        if (grades && grades.length > 0) {
          setIsBackendConnected(true);
          // Dùng bản ghi lớp thật (id thật) có cùng mã với lớp đang chọn.
          setSelectedGrade((prev) => grades.find((g) => g.code === prev.code) ?? prev);
        }
      })
      .catch(() => {
        setIsBackendConnected(false);
      });

    // 2. Load user profile from JWT token if available
    api
      .getMyProfile()
      .then((profile) => {
        if (!profile) throw new Error("guest");
        setCurrentUser(profile);
      })
      .catch(() => {
        // Không xác nhận được phiên: vẫn là khách. Link tới trang cần đăng nhập thì chuyển sang đăng nhập.
        isGuestRef.current = true;
        setActiveView((v) => (v === "profile" || v === "dashboard" ? "login" : v));
      });

    api
      .getFeaturedLessons()
      .then(setFeaturedLessons)
      .catch(() => setFeaturedLessons([]));
  }, []);

  const handleLoginSuccess = (user: User) => {
    isGuestRef.current = false;
    setCurrentUser(user);
    setActiveView("profile");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleRegisterSuccess = (user: User) => {
    isGuestRef.current = false;
    setCurrentUser(user);
    setActiveView("profile");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLogout = () => {
    api.clearToken();
    isGuestRef.current = true;
    setCurrentUser(null);
    setActiveView("login");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /** Mở bài học thật: tải chi tiết bài và danh sách bài cùng môn từ backend. */
  async function openLessonById(lessonId: string, preview?: Lesson) {
    setLessonError(null);
    setLessonId(lessonId);
    // Không có bản xem trước thì hiện "Đang mở", không để bài cũ hiện trong lúc tải.
    setSelectedLesson(preview ?? null);
    setLessonPlaylist([]);
    setActiveView("lesson");
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      const { lesson, playlist } = await api.getLessonWithPlaylist(lessonId);
      // Giữ tiến độ đã biết (ví dụ từ bảng học tập) cho bài đang mở.
      setSelectedLesson(
        preview && preview.id === lesson.id
          ? { ...lesson, positionSeconds: preview.positionSeconds, isCompleted: preview.isCompleted, masteryLevel: preview.masteryLevel }
          : lesson
      );
      setLessonPlaylist(playlist);
    } catch (err) {
      if (!preview) setSelectedLesson(null);
      setLessonError(err instanceof Error ? err.message : "Không mở được bài học.");
    }
  }

  // Chuyển bài trong danh sách của phòng học: cập nhật gia sư AI và thanh địa chỉ.
  const handleActiveLessonChange = useCallback((lesson: Lesson) => {
    setChatLesson(lesson);
    setLessonId(lesson.id);
  }, []);

  const handleOpenLesson = (lesson: Lesson) => {
    void openLessonById(lesson.id, lesson);
  };

  /** Mở trang theo thanh địa chỉ: /bai-hoc/..., /?lessonId=..., /?view=..., hoặc trang chủ. */
  function applyUrl() {
    const params = new URLSearchParams(window.location.search);
    const lessonIdParam = lessonIdFromUrl(window.location.pathname, window.location.search);
    const viewParam = params.get("view") as View | null;
    if (lessonIdParam) return void openLessonById(lessonIdParam);
    const view = viewParam && URL_VIEWS.includes(viewParam) ? viewParam : "home";
    setActiveView(isGuestRef.current && (view === "profile" || view === "dashboard") ? "login" : view);
  }

  // Đọc thanh địa chỉ một lần khi tải trang, và mỗi lần bấm Back/Forward của trình duyệt.
  const urlReadyRef = useRef(false);
  useEffect(() => {
    // Đặt trong timeout để không gọi setState đồng bộ ngay trong effect.
    const timer = setTimeout(() => {
      urlReadyRef.current = true;
      applyUrl();
    }, 0);
    window.addEventListener("popstate", applyUrl);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", applyUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ghi trang đang xem lên thanh địa chỉ (mỗi lần đổi trang là một mục trong lịch sử, nên Back hoạt động).
  useEffect(() => {
    if (!urlReadyRef.current) return;
    const target = urlFor(activeView, lessonId, selectedLesson?.id === lessonId ? selectedLesson?.title : undefined);
    const here = window.location.pathname + window.location.search;
    if (target === here) return;
    // Cùng một bài (chỉ thêm tên bài vào link, hoặc đổi link cũ /?lessonId=) thì thay chứ không thêm mục lịch sử.
    const sameLesson = activeView === "lesson" && lessonIdFromUrl(window.location.pathname, window.location.search) === lessonId;
    window.history[sameLesson ? "replaceState" : "pushState"](null, "", target);
  }, [activeView, lessonId, selectedLesson]);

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
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0B1120] pb-14 md:pb-0">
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
          } else if (v === "dashboard") setActiveView("dashboard");
          else if (v === "login") setActiveView("login");
          else if (v === "register") setActiveView("register");
          else if (v === "profile") setActiveView("profile");
          else if (v === "about") handleOpenAbout();
          else if (v === "articles") handleOpenArticles();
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
        featuredLessons={featuredLessons}
        onOpenAbout={handleOpenAbout}
        onOpenArticles={handleOpenArticles}
        onOpenContact={handleOpenContact}
      />

      <main className="flex-1">
        {activeView === "home" && (
          <Homepage
            currentUser={currentUser}
            featuredLessons={featuredLessons}
            selectedGrade={selectedGrade}
            onOpenLesson={handleOpenLesson}
            onOpenAiChat={() => setIsAiChatOpen(true)}
            onOpenRegister={() => {
              setActiveView("register");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenContact={handleOpenContact}
          />
        )}

        {activeView === "dashboard" && currentUser && (
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6">
            <StudentDashboard
              currentUser={currentUser}
              selectedGrade={selectedGrade}
              onOpenLesson={handleOpenLesson}
              onOpenAiChat={(draft) => {
                if (draft) setChatDraft(draft);
                setIsAiChatOpen(true);
              }}
            />
          </div>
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
            onAskTutor={() => setIsAiChatOpen(true)}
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

        {activeView === "lesson" && !selectedLesson && (
          <div className="max-w-md mx-auto my-16 px-4 text-center">
            {lessonError ? (
              <>
                <p className="text-sm font-bold text-rose-700">{lessonError}</p>
                <button
                  onClick={() => setActiveView("home")}
                  className="mt-4 px-4 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Về trang chủ
                </button>
              </>
            ) : (
              <p className="text-sm text-slate-500">Đang mở bài học…</p>
            )}
          </div>
        )}

        {activeView === "lesson" && selectedLesson && (
          <div className="max-w-7xl w-full mx-auto pt-6">
            <LessonRoom
              currentLesson={selectedLesson}
              playlist={lessonPlaylist}
              onBack={() => {
                setActiveView("home");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onOpenAiChat={(draft) => {
                if (draft) setChatDraft(draft);
                setIsAiChatOpen(true);
              }}
              onCompleteLesson={handleCompleteLesson}
              onActiveLessonChange={handleActiveLessonChange}
            />
          </div>
        )}
      </main>

      <SocraticChatbot
        currentUser={currentUser}
        onRequireLogin={() => {
          setIsAiChatOpen(false);
          setActiveView("login");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        activeLessonId={activeView === "lesson" ? chatLesson?.id : undefined}
        activeLessonTitle={activeView === "lesson" ? chatLesson?.title : undefined}
        draftPrompt={chatDraft}
        onDraftConsumed={() => setChatDraft(undefined)}
        isOpen={isAiChatOpen}
        onClose={() => setIsAiChatOpen(false)}
        onOpen={() => setIsAiChatOpen(true)}
      />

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
