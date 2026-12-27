"use client";

import React, { useEffect, useState } from "react";
import type { Lesson } from "@/types";
import { BookOpen, Search, ChevronLeft } from "@/components/icons";
import { PiArrowUpRightBold } from "react-icons/pi";
import { api, type ArticleCategory, type ArticleSummary } from "@/lib/api";
import { CORAL_OUTLINE, CREAM, EYEBROW, HEADING, PASTEL } from "@/features/student/home/pastel";

export const ARTICLE_CATEGORY_LABEL: Record<ArticleCategory, string> = {
  math: "Toán & STEM",
  ai: "Công nghệ AI",
  skills: "Kỹ năng học",
  parents: "Góc phụ huynh",
};

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("vi-VN");

/** Ảnh bìa bài viết; bài chưa có ảnh thì hiện ô màu pastel kèm icon sách. */
export const ArticleCover: React.FC<{ article: ArticleSummary; tone: string; className?: string }> = ({ article, tone, className = "" }) =>
  article.coverUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- ảnh bìa nằm trên Cloudinary, chưa khai báo remotePatterns cho next/image
    <img src={article.coverUrl} alt="" loading="lazy" className={`w-full object-cover ${className}`} />
  ) : (
    <div className={`w-full grid place-items-center ${tone} ${className}`}>
      <BookOpen className="w-10 h-10 opacity-40" />
    </div>
  );

interface ArticlesPageProps {
  onBackToHome: () => void;
  onOpenLesson?: (lesson: Lesson) => void;
  onOpenContact?: () => void;
  onOpenAbout?: () => void;
}

export const ArticlesPage: React.FC<ArticlesPageProps> = () => {
  const [selectedCategory, setSelectedCategory] = useState<"all" | ArticleCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [articles, setArticles] = useState<ArticleSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [open, setOpen] = useState<{ summary: ArticleSummary; content: string | null } | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.getArticles(100)
      .then((list) => { if (!cancelled) setArticles(list); })
      .catch((err) => { if (!cancelled) { setArticles([]); setLoadError(err instanceof Error ? err.message : "Không tải được bài viết."); } });
    return () => { cancelled = true; };
  }, []);

  const openArticle = (slug: string, summary?: ArticleSummary) => {
    setOpenError(null);
    if (summary) setOpen({ summary, content: null });
    api.getArticle(slug)
      .then((d) => setOpen({ summary: d.summary, content: d.content }))
      .catch((err) => setOpenError(err instanceof Error ? err.message : "Không tải được bài viết."));
  };

  // Trang chủ mở thẳng một bài bằng /articles?bai=<slug>.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("bai");
    if (!slug) return;
    api.getArticle(slug)
      .then((d) => setOpen({ summary: d.summary, content: d.content }))
      .catch((err) => setOpenError(err instanceof Error ? err.message : "Không tải được bài viết."));
  }, []);

  const close = () => {
    setOpen(null);
    setOpenError(null);
    if (window.location.search.includes("bai=")) window.history.replaceState(null, "", window.location.pathname);
  };

  useEffect(() => {
    if (!open && !openError) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, openError]);

  const q = searchQuery.trim().toLowerCase();
  const filtered = (articles ?? []).filter(
    (a) =>
      (selectedCategory === "all" || a.category === selectedCategory) &&
      (!q || a.title.toLowerCase().includes(q) || a.excerpt.toLowerCase().includes(q))
  );
  const featured = !q && selectedCategory === "all" ? filtered[0] : undefined;
  const grid = featured ? filtered.slice(1) : filtered;

  return (
    <div className={`w-full ${CREAM} text-[#1D2540] pb-24`}>
      {/* Đầu trang: tiêu đề trái, ô tìm phải. */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 sm:pt-20 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end">
        <div>
          <p className={EYEBROW}>Bài viết</p>
          <h1 className={`${HEADING} mt-4 text-4xl sm:text-6xl leading-[1.15]`}>Đọc thêm cho học dễ hơn</h1>
          <p className="mt-5 max-w-xl text-base sm:text-lg text-[#525569] leading-relaxed">
            Mẹo học, cách dùng gia sư AI và kinh nghiệm cho phụ huynh, viết ngắn gọn.
          </p>
        </div>
        <div className="relative">
          <label htmlFor="article_search" className="sr-only">Tìm bài viết</label>
          <input
            id="article_search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm bài viết…"
            className="w-full h-12 pl-11 pr-4 rounded-full bg-white ring-1 ring-inset ring-[#E8E5DA] text-[15px] placeholder:text-[#9A99A6] focus:outline-none focus:ring-2 focus:ring-[#1D2540] transition"
          />
          <Search className="w-4 h-4 text-[#9A99A6] absolute left-4 top-4" />
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-5 sm:px-8 mt-10 space-y-8">
        <div className="flex flex-wrap items-center gap-2">
          {(["all", ...Object.keys(ARTICLE_CATEGORY_LABEL)] as ("all" | ArticleCategory)[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={selectedCategory === id}
              onClick={() => setSelectedCategory(id)}
              className={`h-10 px-4 rounded-full text-sm font-bold transition cursor-pointer ${
                selectedCategory === id ? "bg-[#1D2540] text-white" : "bg-white ring-1 ring-inset ring-[#E8E5DA] hover:bg-[#F4F2EA]"
              }`}
            >
              {id === "all" ? "Tất cả" : ARTICLE_CATEGORY_LABEL[id]}
            </button>
          ))}
        </div>

        {articles === null && <p className="text-[#525569]">Đang tải bài viết…</p>}
        {loadError && <p role="alert" className="text-sm font-medium text-[#B8431F]">{loadError}</p>}

        {/* Bài mới nhất làm bài nổi bật. */}
        {featured && (
          <button
            type="button"
            onClick={() => openArticle(featured.slug, featured)}
            className="w-full text-left rounded-[32px] bg-[#E8E4FC] p-5 sm:p-8 grid gap-8 lg:grid-cols-12 items-center group cursor-pointer"
          >
            <div className="lg:col-span-7">
              <span className="inline-flex h-8 items-center px-3 rounded-full bg-white text-xs font-bold text-[#3A2F8F]">
                Mới nhất · {ARTICLE_CATEGORY_LABEL[featured.category]}
              </span>
              <h2 className={`${HEADING} mt-5 text-2xl sm:text-4xl leading-tight`}>{featured.title}</h2>
              <p className="mt-4 text-[15px] text-[#3B3F55] line-clamp-3 leading-relaxed">{featured.excerpt}</p>
              <p className="mt-5 text-sm text-[#525569]">
                {featured.authorName} · {formatDate(featured.publishedAt)} · {featured.readMinutes} phút đọc
              </p>
              <span className={`${CORAL_OUTLINE} mt-6 bg-white`}>
                Đọc bài <PiArrowUpRightBold className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="lg:col-span-5 rounded-[24px] overflow-hidden">
              <ArticleCover article={featured} tone="bg-white/60 text-[#3A2F8F]" className="aspect-[16/10]" />
            </div>
          </button>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {grid.map((art, i) => {
            const tone = PASTEL[i % PASTEL.length];
            return (
              <button
                key={art.id}
                type="button"
                onClick={() => openArticle(art.slug, art)}
                className="text-left bg-white rounded-[28px] ring-1 ring-[#E8E5DA] p-3 flex flex-col cursor-pointer group hover:-translate-y-1 transition-transform"
              >
                <div className="rounded-[22px] overflow-hidden">
                  <ArticleCover article={art} tone={`${tone.card} ${tone.ink}`} className="aspect-video" />
                </div>
                <div className="px-2 pt-4 pb-2 flex-1 flex flex-col w-full">
                  <span className={`self-start px-2.5 py-1 rounded-full text-xs font-bold ${tone.chip} ${tone.ink}`}>
                    {ARTICLE_CATEGORY_LABEL[art.category]}
                  </span>
                  <h3 className="mt-3 text-lg font-bold leading-snug line-clamp-2">{art.title}</h3>
                  <p className="mt-2 text-sm text-[#525569] line-clamp-2 leading-relaxed">{art.excerpt}</p>
                  <div className="mt-auto pt-5 flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#6B6E83] truncate">{formatDate(art.publishedAt)} · {art.readMinutes} phút đọc</span>
                    <span className={CORAL_OUTLINE}>
                      Đọc <PiArrowUpRightBold className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {articles !== null && filtered.length === 0 && !loadError && (
          <div className="text-center py-16 bg-white rounded-[28px] ring-1 ring-[#E8E5DA]">
            <BookOpen className="w-10 h-10 text-[#9A99A6] mx-auto" />
            <p className="mt-3 font-bold">{articles.length === 0 ? "Chưa có bài viết nào" : "Chưa có bài viết nào khớp"}</p>
            <p className="mt-1 text-sm text-[#525569]">
              {articles.length === 0 ? "Bài mới sẽ sớm có ở đây." : "Thử từ khác, hoặc chọn \"Tất cả\"."}
            </p>
          </div>
        )}
      </div>

      {/* Cửa sổ đọc bài. */}
      {(open || openError) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={open?.summary.title ?? "Bài viết"}
          onClick={(e) => e.target === e.currentTarget && close()}
          className="fixed inset-0 z-50 bg-[#1D2540]/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
        >
          <div className="bg-[#FBFAF3] max-w-3xl w-full rounded-[32px] shadow-[0_30px_80px_-24px_rgba(29,37,64,0.5)] overflow-hidden my-8 max-h-[90vh] flex flex-col">
            <div className="px-5 sm:px-8 py-4 border-b border-[#E8E5DA] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={close}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#525569] hover:text-[#1D2540] transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Quay lại
              </button>
              {open && (
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#E8E4FC] text-[#3A2F8F]">
                  {ARTICLE_CATEGORY_LABEL[open.summary.category]}
                </span>
              )}
            </div>

            <div className="px-5 sm:px-8 py-6 sm:py-8 overflow-y-auto space-y-6">
              {openError && !open && <p role="alert" className="text-sm font-medium text-[#B8431F]">{openError}</p>}
              {open && (
                <>
                  <div>
                    <h2 className={`${HEADING} text-2xl sm:text-4xl leading-tight`}>{open.summary.title}</h2>
                    <p className="mt-3 text-sm text-[#525569]">
                      {open.summary.authorName} · {formatDate(open.summary.publishedAt)} · {open.summary.readMinutes} phút đọc
                    </p>
                  </div>
                  {open.summary.coverUrl && (
                    <div className="rounded-[24px] overflow-hidden">
                      <ArticleCover article={open.summary} tone="" className="aspect-video" />
                    </div>
                  )}
                  {open.content === null ? (
                    openError ? <p role="alert" className="text-sm font-medium text-[#B8431F]">{openError}</p> : <p className="text-[#525569]">Đang tải nội dung…</p>
                  ) : (
                    <div className="space-y-4 text-base text-[#3B3F55] leading-relaxed">
                      {open.content.split(/\n\s*\n/).map((para, idx) => (
                        <p key={idx} className="whitespace-pre-line">{para.trim()}</p>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
