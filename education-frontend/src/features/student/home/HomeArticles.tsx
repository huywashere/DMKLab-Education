"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PiArrowUpRightBold } from "react-icons/pi";
import { api, type ArticleSummary } from "@/lib/api";
import { ARTICLE_CATEGORY_LABEL, ArticleCover } from "@/features/articles/ArticlesPage";
import { CORAL_OUTLINE, EYEBROW, HEADING, PASTEL } from "./pastel";

/** Ba bài viết mới nhất do admin đăng; chưa có bài nào (hoặc lỗi mạng) thì ẩn hẳn mục này. */
export const HomeArticles: React.FC<{ isVi: boolean }> = ({ isVi }) => {
  const [articles, setArticles] = useState<ArticleSummary[]>([]);

  useEffect(() => {
    let cancelled = false;
    api.getArticles(3).then((list) => { if (!cancelled) setArticles(list); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  if (articles.length === 0) return null;

  return (
    <section className="bg-white dark:bg-[#0B1120] text-[#1D2540] dark:text-white py-20 sm:py-24">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={EYEBROW}>{isVi ? "Bài viết" : "Articles"}</p>
            <h2 className={`mt-3 text-4xl sm:text-5xl leading-[1.15] ${HEADING}`}>{isVi ? "Đọc thêm" : "Further reading"}</h2>
          </div>
          <Link href="/articles" className={CORAL_OUTLINE}>
            {isVi ? "Xem tất cả" : "See all"} <PiArrowUpRightBold className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {articles.map((a, i) => {
            const tone = PASTEL[i % PASTEL.length];
            return (
              <Link
                key={a.id}
                href={`/articles?bai=${encodeURIComponent(a.slug)}`}
                className={`group rounded-[28px] p-3 flex flex-col ${tone.card} hover:-translate-y-1 transition-transform`}
              >
                <div className="rounded-[22px] overflow-hidden">
                  <ArticleCover article={a} tone={`bg-white/60 ${tone.ink}`} className="aspect-video" />
                </div>
                <div className="px-2 pt-4 pb-2 flex-1 flex flex-col">
                  <span className={`self-start px-2.5 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-white/10 ${tone.ink}`}>
                    {ARTICLE_CATEGORY_LABEL[a.category]}
                  </span>
                  <h3 className="mt-3 text-lg font-bold leading-snug line-clamp-2 text-[#1D2540] dark:text-white">{a.title}</h3>
                  <p className="mt-2 text-sm text-[#3B3F55] dark:text-slate-300 line-clamp-2 leading-relaxed">{a.excerpt}</p>
                  <p className={`mt-auto pt-4 text-xs font-semibold ${tone.ink}`}>{a.readMinutes} {isVi ? "phút đọc" : "min read"}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};
