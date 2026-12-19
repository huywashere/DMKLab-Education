"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface FooterProps {
  onOpenAbout?: () => void;
  onOpenArticles?: () => void;
  onOpenContact?: () => void;
  onGetStarted?: () => void;
  showPreFooter?: boolean;
}

export function Footer({
  onOpenAbout,
  onOpenArticles,
  onOpenContact,
  onGetStarted,
  showPreFooter = true,
}: FooterProps) {
  const { lang, setLang } = useLanguage();
  const isVi = lang === "vi";

  return (
    <footer className="bg-[#0B172E] text-white">
      {showPreFooter && (
        <div className="border-b border-slate-700 px-4 py-14 text-center">
          <h2 className="text-3xl font-bold sm:text-4xl">
            {isVi ? "Học theo nhịp độ của bạn" : "Learn at your own pace"}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-slate-200">
            {isVi
              ? "Khám phá bài học, luyện tập và tài liệu trong một không gian học tập dễ sử dụng."
              : "Explore lessons, practice, and documents in one accessible learning space."}
          </p>
          <button
            type="button"
            onClick={onGetStarted}
            className="mt-6 rounded-full bg-blue-600 px-7 py-3 font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {isVi ? "Bắt đầu học" : "Start learning"}
          </button>
        </div>
      )}
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <h2 className="text-xl font-bold">DMKLab Education</h2>
          <p className="mt-3 text-sm leading-6 text-slate-300">
            {isVi
              ? "Nền tảng học tập và khám phá kiến thức dành cho học sinh."
              : "A learning and discovery platform for students."}
          </p>
        </div>
        <nav aria-label={isVi ? "Khám phá" : "Explore"}>
          <h3 className="font-semibold">{isVi ? "Khám phá" : "Explore"}</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-300">
            <li><Link className="hover:text-white focus-visible:underline" href="/books">{isVi ? "Tủ sách K–12" : "K–12 books"}</Link></li>
            <li><Link className="hover:text-white focus-visible:underline" href="/documents">{isVi ? "Tài liệu PDF" : "PDF documents"}</Link></li>
            <li><button type="button" className="hover:text-white focus-visible:underline" onClick={onOpenArticles}>{isVi ? "Bài viết" : "Articles"}</button></li>
          </ul>
        </nav>
        <nav aria-label={isVi ? "Thông tin" : "Information"}>
          <h3 className="font-semibold">{isVi ? "Thông tin" : "Information"}</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-300">
            <li><button type="button" className="hover:text-white focus-visible:underline" onClick={onOpenAbout}>{isVi ? "Về DMKLab" : "About DMKLab"}</button></li>
            <li><button type="button" className="hover:text-white focus-visible:underline" onClick={onOpenContact}>{isVi ? "Liên hệ" : "Contact"}</button></li>
          </ul>
        </nav>
        <div>
          <h3 className="font-semibold">{isVi ? "Ngôn ngữ" : "Language"}</h3>
          <label className="mt-3 block text-sm text-slate-300" htmlFor="footer-language">
            {isVi ? "Chọn ngôn ngữ" : "Select language"}
          </label>
          <select
            id="footer-language"
            value={lang}
            onChange={(event) => setLang(event.target.value as "vi" | "en")}
            className="mt-2 rounded-lg border border-slate-500 bg-[#0B172E] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
        </div>
      </div>
      <div className="border-t border-slate-700 px-4 py-5 text-center text-sm text-slate-300">
        © DMKLab Education
      </div>
    </footer>
  );
}
