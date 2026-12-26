"use client";

import React, { useState } from "react";
import { ChevronDown, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface FooterProps {
  onOpenAbout?: () => void;
  onOpenArticles?: () => void;
  onOpenContact?: () => void;
  onGetStarted?: () => void;
  showPreFooter?: boolean;
}

// Thông tin liên hệ lấy theo trang Liên hệ (ContactPage) để hai nơi luôn khớp nhau.
const CONTACT = {
  phone: "0909907861",
  phoneDisplay: "0909 907 861",
  email: "info@dmklab.vn",
  address: "702/67/9 Lê Đức Thọ, Phường An Hội Đông, TP. Hồ Chí Minh",
};

const linkClass =
  "text-slate-300 hover:text-white hover:underline transition-colors text-left cursor-pointer";
const headingClass = "text-xs font-bold text-white uppercase tracking-wider mb-3";

export const Footer: React.FC<FooterProps> = ({
  onOpenAbout,
  onOpenArticles,
  onOpenContact,
  onGetStarted,
  showPreFooter = true,
}) => {
  const { lang, setLang } = useLanguage();
  const [showLangMenu, setShowLangMenu] = useState(false);

  const isVi = lang === "vi";

  return (
    <>
      {/* Lời mời bắt đầu học, đặt trên footer */}
      {showPreFooter && (
        <section className="bg-black text-white pt-16 sm:pt-20 pb-16 sm:pb-20 overflow-hidden relative selection:bg-blue-600 selection:text-white border-b border-[#222222]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-3 relative z-10">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-tight">
              {isVi ? "Học đúng trình độ, tiến bộ mỗi ngày." : "Learn at your level, grow every day."}
            </h2>
            <p className="text-sm sm:text-base md:text-lg text-slate-200 max-w-2xl mx-auto leading-relaxed pt-1">
              {isVi
                ? "DMKLab Education đồng hành cùng học sinh K–12, phụ huynh và giáo viên với bài giảng video, bài tập và gia sư AI bám sát chương trình phổ thông Việt Nam."
                : "DMKLab Education supports K–12 students, parents and teachers with video lessons, practice and an AI tutor aligned with the Vietnamese curriculum."}
            </p>

            <div className="pt-4 flex justify-center">
              <button
                type="button"
                onClick={onGetStarted || onOpenAbout}
                className="px-8 py-3 rounded-full bg-[#1865F2] hover:bg-[#0B4ED7] active:scale-[0.98] text-white text-sm sm:text-base font-bold shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer"
              >
                {isVi ? "Bắt đầu học" : "Start learning"}
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 pt-2 font-medium">
              {isVi ? "Trường học muốn triển khai cho học sinh?" : "Bringing DMKLab to your school?"}{" "}
              <button
                type="button"
                onClick={onOpenContact}
                className="text-white hover:text-slate-200 underline font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>{isVi ? "Liên hệ đội ngũ DMKLab" : "Talk to the DMKLab team"}</span>
                <ExternalLink className="w-3.5 h-3.5 inline shrink-0" />
              </button>
            </p>
          </div>
        </section>
      )}

      <footer className="bg-black text-slate-300 border-t border-[#222222] pt-14 pb-8 transition-colors duration-200 selection:bg-blue-600 selection:text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 lg:gap-10 pb-12">
            {/* Thương hiệu và giới thiệu ngắn */}
            <div className="col-span-2 md:col-span-3 lg:col-span-2 space-y-4 lg:pr-8">
              <img
                src="/img-web/duc_mai_khoi_lab-removebg-removebg-preview.png"
                alt="DMKLab Education"
                className="h-8 w-auto object-contain brightness-110"
              />
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {isVi
                  ? "Nền tảng học tập trực tuyến K–12 của DMKLab: học qua video, luyện tập theo từng bài và hỏi gia sư AI bất cứ lúc nào."
                  : "DMKLab's online K–12 learning platform: video lessons, practice for every lesson and an AI tutor whenever you need one."}
              </p>
              <ul className="space-y-2 text-xs sm:text-sm">
                <li className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <a href={`tel:${CONTACT.phone}`} className={linkClass}>
                    {CONTACT.phoneDisplay} <span className="text-slate-500">(Hotline/Zalo)</span>
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <a href={`mailto:${CONTACT.email}`} className={linkClass}>
                    {CONTACT.email}
                  </a>
                </li>
                <li className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span className="text-slate-400 leading-snug">{CONTACT.address}</span>
                </li>
              </ul>
            </div>

            {/* Học tập */}
            <div>
              <h3 className={headingClass}>{isVi ? "Học tập" : "Learn"}</h3>
              <ul className="space-y-2 text-xs sm:text-sm">
                <li>
                  <button type="button" onClick={onGetStarted || onOpenAbout} className={linkClass}>
                    {isVi ? "Bắt đầu học" : "Start learning"}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenArticles} className={linkClass}>
                    {isVi ? "Bài viết & kinh nghiệm học" : "Articles & study tips"}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenContact} className={linkClass}>
                    {isVi ? "Dành cho trường học" : "For schools"}
                  </button>
                </li>
              </ul>
            </div>

            {/* Về DMKLab */}
            <div>
              <h3 className={headingClass}>{isVi ? "Về DMKLab" : "About DMKLab"}</h3>
              <ul className="space-y-2 text-xs sm:text-sm">
                <li>
                  <button type="button" onClick={onOpenAbout} className={linkClass}>
                    {isVi ? "Giới thiệu" : "About us"}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenContact} className={linkClass}>
                    {isVi ? "Liên hệ & hỗ trợ" : "Contact & support"}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenContact} className={linkClass}>
                    {isVi ? "Hợp tác & tuyển dụng" : "Partnerships & careers"}
                  </button>
                </li>
              </ul>
            </div>

            {/* Tải ứng dụng: chưa có ứng dụng di động nên chỉ hiện nhãn "sắp có", không trỏ đi đâu. */}
            <div>
              <h3 className={headingClass}>{isVi ? "Tải ứng dụng" : "Get the app"}</h3>
              <div className="space-y-2.5">
                <div
                  title={isVi ? "Sắp ra mắt" : "Coming soon"}
                  aria-label={isVi ? "Ứng dụng iOS sắp ra mắt" : "iOS app coming soon"}
                  className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-black border border-white/30 text-white w-36 cursor-default select-none"
                >
                  <svg className="w-5 h-5 fill-white shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
                  </svg>
                  <div className="flex flex-col text-left leading-none">
                    <span className="text-[8px] text-slate-300 font-normal">
                      {isVi ? "Sắp có trên" : "Coming soon to the"}
                    </span>
                    <span className="text-[13px] font-semibold text-white tracking-tight mt-0.5">App Store</span>
                  </div>
                </div>

                <div
                  title={isVi ? "Sắp ra mắt" : "Coming soon"}
                  aria-label={isVi ? "Ứng dụng Android sắp ra mắt" : "Android app coming soon"}
                  className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-black border border-white/30 text-white w-36 cursor-default select-none"
                >
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M3.6 1.8 13.2 12 3.6 22.2Z" />
                    <path fill="#34A853" d="M3.6 1.8 17 9.66 13.2 12Z" />
                    <path fill="#EA4335" d="M3.6 22.2 13.2 12 17 14.34Z" />
                    <path fill="#FBBC04" d="M17 9.66 20.4 11.65a.4.4 0 0 1 0 .7L17 14.34 13.2 12Z" />
                  </svg>
                  <div className="flex flex-col text-left leading-none">
                    <span className="text-[8px] text-slate-300 font-normal uppercase tracking-wider">
                      {isVi ? "Sắp có trên" : "Coming soon on"}
                    </span>
                    <span className="text-[13px] font-semibold text-white tracking-tight mt-0.5">Google Play</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Dòng cuối: bản quyền và chọn ngôn ngữ (chừa chỗ bên phải cho nút gia sư AI nổi) */}
          <div className="pt-6 md:pr-20 border-t border-[#1C1C1C] flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <span className="text-slate-300">© 2026 DMKLab Education</span>

            <div className="flex items-center gap-2 relative">
              <span className="font-semibold text-slate-400">{isVi ? "Ngôn ngữ" : "Language"}</span>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowLangMenu(!showLangMenu)}
                  aria-haspopup="listbox"
                  aria-expanded={showLangMenu}
                  className="inline-flex items-center gap-1 text-white font-medium hover:underline cursor-pointer py-1"
                >
                  <span>{isVi ? "Tiếng Việt" : "English"}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${showLangMenu ? "rotate-180" : ""}`}
                  />
                </button>

                {showLangMenu && (
                  <div className="absolute bottom-full right-0 mb-1 w-32 bg-[#1A1A1A] border border-white/20 rounded-md shadow-xl py-1 z-30">
                    {(
                      [
                        ["vi", "Tiếng Việt"],
                        ["en", "English"],
                      ] as const
                    ).map(([code, label]) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          setLang(code);
                          setShowLangMenu(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 text-xs transition cursor-pointer ${
                          lang === code
                            ? "bg-blue-600 text-white font-bold"
                            : "text-slate-300 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
