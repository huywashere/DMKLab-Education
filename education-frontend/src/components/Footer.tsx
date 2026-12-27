"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronDown, ExternalLink } from "@/components/icons";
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

  // Hiệu ứng theo nhịp cuộn (chạy cả lúc cuộn xuống lẫn cuộn lên): p = 0 khi mép dưới khối trắng vừa chạm đáy màn hình,
  // p = 1 khi footer lộ ra hơn nửa màn hình. Khối trắng bo góc dần, chữ trong đó trôi lên và mờ đi; nội dung footer trồi lên và rõ dần.
  // Mép dưới khối trắng còn võng xuống theo tốc độ cuộn (--dmk-b, tối đa 72px) rồi êm dần về phẳng khi ngừng cuộn.
  const preFooterRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = preFooterRef.current;
    const wrap = wrapRef.current;
    if (!el || !wrap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let lastY = window.scrollY;
    let bend = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      bend += (Math.min(72, Math.abs(y - lastY) * 1.5) - bend) * 0.18;
      lastY = y;
      if (bend < 0.3) bend = 0;
      el.style.setProperty("--dmk-b", `${bend.toFixed(1)}px`);
      if (bend) frame = requestAnimationFrame(update);
      const progress = Math.min(1, Math.max(0, (window.innerHeight - el.getBoundingClientRect().bottom) / (window.innerHeight * 0.5)));
      el.style.setProperty("--dmk-r", `${Math.round(progress * 48)}px`);
      wrap.style.setProperty("--dmk-p", progress.toFixed(3));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [showPreFooter]);

  return (
    // Nền tối nằm dưới cả khối trắng, để hai góc dưới bo tròn của khối trắng lộ ra trên nền footer.
    <div ref={wrapRef} className="bg-[#141414]">
      {/* Lời mời bắt đầu học, đặt trên footer */}
      {showPreFooter && (
        <section
          ref={preFooterRef}
          className="relative z-[1] rounded-b-[var(--dmk-r,32px)] bg-white dark:bg-[#0B1120] text-[#111111] dark:text-white pt-16 sm:pt-24 pb-16 sm:pb-24"
        >
          <div
            className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-3 relative z-10 will-change-transform"
            style={{
              transform: "translateY(calc(var(--dmk-p, 0) * -48px))",
              opacity: "calc(1 - var(--dmk-p, 0) * 0.55)",
            }}
          >
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-0.015em] leading-[1.15] text-balance">
              {isVi ? "Học đúng trình độ, tiến bộ mỗi ngày." : "Learn at your level, grow every day."}
            </h2>
            <p className="text-base sm:text-lg text-[#6B6B6B] dark:text-slate-300 max-w-2xl mx-auto leading-relaxed pt-2">
              {isVi
                ? "DMKLab Education đồng hành cùng học sinh K–12, phụ huynh và giáo viên với bài giảng video, bài tập và gia sư AI bám sát chương trình phổ thông Việt Nam."
                : "DMKLab Education supports K–12 students, parents and teachers with video lessons, practice and an AI tutor aligned with the Vietnamese curriculum."}
            </p>

            <div className="pt-4 flex justify-center">
              <button
                type="button"
                onClick={onGetStarted || onOpenAbout}
                className="inline-flex items-center h-12 px-6 rounded-full bg-[#111111] hover:bg-[#333333] dark:bg-white dark:hover:bg-slate-200 text-white dark:text-[#111111] text-base font-semibold transition-colors cursor-pointer"
              >
                {isVi ? "Bắt đầu học" : "Start learning"}
              </button>
            </div>

            <p className="text-sm text-[#6B6B6B] dark:text-slate-400 pt-3">
              {isVi ? "Trường học muốn triển khai cho học sinh?" : "Bringing DMKLab to your school?"}{" "}
              <button
                type="button"
                onClick={onOpenContact}
                className="text-[#111111] dark:text-white underline underline-offset-4 font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{isVi ? "Liên hệ đội ngũ DMKLab" : "Talk to the DMKLab team"}</span>
                <ExternalLink className="w-3.5 h-3.5 inline shrink-0" />
              </button>
            </p>
          </div>
          {/* Phần võng của mép dưới: nửa hình elip cùng màu khối trắng, nằm giữa hai góc bo. */}
          <div
            aria-hidden="true"
            className="absolute top-full -mt-px rounded-b-[50%] bg-white dark:bg-[#0B1120] pointer-events-none"
            style={{ left: "var(--dmk-r, 32px)", right: "var(--dmk-r, 32px)", height: "calc(var(--dmk-b, 0px) + 1px)" }}
          />
        </section>
      )}

      {/* Chân trang nền tối theo bố cục kiểu Mobbin: lưới 8 cột, tiêu đề xám, link trắng, chữ DMKLab khổng lồ bị cắt ở đáy */}
      <footer className="relative overflow-hidden bg-[#141414] text-white pt-20 md:pt-40">
        <div
          className="px-5 grid grid-cols-2 md:grid-cols-8 gap-x-5 gap-y-10 will-change-transform"
          style={{
            transform: "translateY(calc((1 - var(--dmk-p, 1)) * 72px))",
            opacity: "calc(0.2 + var(--dmk-p, 1) * 0.8)",
          }}
        >
          <div className="col-span-2">
            <img
              src="/img-web/duc_mai_khoi_lab-removebg-removebg-preview.png"
              alt="DMKLab Education"
              className="h-10 md:h-12 w-auto object-contain brightness-0 invert"
            />
          </div>

          <div className="md:col-span-3 flex flex-col gap-10">
            <FooterGroup title={isVi ? "Học tập" : "Learn"}>
              <FooterLink onClick={onGetStarted || onOpenAbout}>{isVi ? "Bắt đầu học" : "Start learning"}</FooterLink>
              <FooterLink onClick={onOpenArticles}>{isVi ? "Bài viết & kinh nghiệm học" : "Articles & study tips"}</FooterLink>
              <FooterLink onClick={onOpenContact}>{isVi ? "Dành cho trường học" : "For schools"}</FooterLink>
            </FooterGroup>
            <FooterGroup title={isVi ? "Về DMKLab" : "Company"}>
              <FooterLink onClick={onOpenAbout}>{isVi ? "Giới thiệu" : "About us"}</FooterLink>
              <FooterLink onClick={onOpenContact}>{isVi ? "Liên hệ & hỗ trợ" : "Contact & support"}</FooterLink>
              <FooterLink onClick={onOpenContact}>{isVi ? "Hợp tác & tuyển dụng" : "Partnerships & careers"}</FooterLink>
            </FooterGroup>
          </div>

          <div className="md:col-span-3 flex flex-col gap-10">
            {/* Chưa có ứng dụng di động: chỉ ghi "Sắp có", không trỏ đi đâu. */}
            <FooterGroup title={isVi ? "Ứng dụng" : "Apps"}>
              {["iOS", "Android"].map((os) => (
                <li key={os} className="flex flex-wrap items-center gap-2 text-base font-medium leading-[22px] tracking-[0.2px] text-white/50">
                  {isVi ? `Ứng dụng ${os}` : `${os} app`}
                  <span className="whitespace-nowrap px-2 py-0.5 rounded-full bg-white/[0.08] text-white text-xs font-semibold leading-4">
                    {isVi ? "Sắp có" : "Soon"}
                  </span>
                </li>
              ))}
            </FooterGroup>
            <FooterGroup title={isVi ? "Liên hệ" : "Contact"}>
              <li>
                <a href={`tel:${CONTACT.phone}`} className={linkClass}>
                  {CONTACT.phoneDisplay}
                </a>
              </li>
              <li>
                <a href={`mailto:${CONTACT.email}`} className={linkClass}>
                  {CONTACT.email}
                </a>
              </li>
              <li className="text-sm font-medium tracking-[0.2px] text-[#ADADAD] max-w-xs">{CONTACT.address}</li>
            </FooterGroup>
          </div>

          {/* Hàng cuối: bản quyền | link phụ · vạch ngăn · ngôn ngữ (chừa chỗ bên phải cho nút gia sư nổi) */}
          <p className="col-span-2 text-sm font-medium tracking-[0.2px] text-[#ADADAD]">© 2026 DMKLab Education.</p>
          <div className="col-span-2 md:col-span-6 md:pr-20 flex flex-wrap items-center gap-x-8 gap-y-4 text-sm font-medium tracking-[0.2px] text-[#ADADAD]">
            <div className="flex gap-5">
              <button type="button" onClick={onOpenAbout} className="hover:text-white transition-colors cursor-pointer">
                {isVi ? "Giới thiệu" : "About"}
              </button>
              <button type="button" onClick={onOpenContact} className="hover:text-white transition-colors cursor-pointer">
                {isVi ? "Liên hệ" : "Contact"}
              </button>
              <button type="button" onClick={onOpenArticles} className="hover:text-white transition-colors cursor-pointer">
                {isVi ? "Bài viết" : "Articles"}
              </button>
            </div>
            <span aria-hidden="true" className="w-px h-5 bg-white/[0.08]" />
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowLangMenu(!showLangMenu)}
                aria-haspopup="listbox"
                aria-expanded={showLangMenu}
                aria-label={isVi ? "Đổi ngôn ngữ" : "Change language"}
                className="inline-flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
              >
                <span>{isVi ? "Tiếng Việt" : "English"}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showLangMenu ? "rotate-180" : ""}`} />
              </button>
              {showLangMenu && (
                <div className="absolute bottom-full left-0 mb-2 w-36 bg-[#222222] border border-white/10 rounded-xl shadow-lg py-1 z-30">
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
                      className={`w-full text-left px-3 py-2 text-sm transition cursor-pointer ${
                        lang === code ? "bg-white/10 text-white font-semibold" : "text-white/60 hover:bg-white/5 hover:text-white"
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

        <Wordmark />
      </footer>
      <BackToTop label={isVi ? "Lên đầu trang" : "Back to top"} />
    </div>
  );
};

const linkClass = "text-base font-medium leading-[22px] tracking-[0.2px] text-white hover:text-white/70 transition-colors";

const FooterGroup: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="flex flex-col gap-5">
    <h3 className="text-sm font-medium leading-5 tracking-[0.2px] text-[#ADADAD]">{title}</h3>
    <ul className="flex flex-col gap-2">{children}</ul>
  </div>
);

const FooterLink: React.FC<{ onClick?: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <li>
    <button type="button" onClick={onClick} className={`${linkClass} text-left cursor-pointer`}>
      {children}
    </button>
  </li>
);
// Chữ DMKLab khổng lồ ở đáy footer: mỗi lần cuộn tới, từng chữ nảy từ dưới lên (CSS .dmk-wordmark trong globals.css).
const Wordmark: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setShown(entry.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} aria-hidden="true" className={`dmk-wordmark mt-24 md:mt-36 ${shown ? "is-shown" : ""}`}>
      {"DMKLab".split("").map((ch, i) => (
        <span key={i} style={{ "--i": i } as React.CSSProperties}>
          {ch}
        </span>
      ))}
    </div>
  );
};
// Nút lên đầu trang ghim ở góc trái dưới (góc phải đã có nút gia sư AI); chỉ hiện khi đã cuộn xuống quá một màn hình.
// Trên điện thoại đặt cao hơn để không đè thanh điều hướng dưới.
const BackToTop: React.FC<{ label: string }> = ({ label }) => {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > window.innerHeight);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button
      type="button"
      onClick={() =>
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        })
      }
      aria-label={label}
      title={label}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={`fixed left-4 bottom-20 md:left-5 md:bottom-5 z-40 grid place-items-center w-12 h-12 rounded-xl bg-[#222222] text-white border border-white/10 shadow-lg hover:bg-[#333333] active:scale-95 transition-all duration-300 cursor-pointer ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3 pointer-events-none"
      }`}
    >
      <ArrowUp className="w-5 h-5" />
    </button>
  );
};