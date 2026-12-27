"use client";

import React, { useState, useEffect } from "react";
import { Loader } from "@/components/ui/Loader";
import { Clock, Send, CheckCircle2, ChevronDown } from "@/components/icons";
import { CORAL_BTN, CREAM, EYEBROW, HEADING, PASTEL } from "@/features/student/home/pastel";
import {
  PiClockDuotone,
  PiEnvelopeOpenFill,
  PiMapPinFill,
  PiPhoneCallFill,
} from "react-icons/pi";

import { api } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";

interface ContactPageProps {
  onBackToHome: () => void;
  onOpenArticles?: () => void;
  onOpenAbout?: () => void;
}

export const ContactPage: React.FC<ContactPageProps> = ({
  onBackToHome,
  onOpenArticles,
  onOpenAbout,
}) => {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    role: "student",
    grade: "Lớp 10",
    subject: "Lộ trình học tập cá nhân hóa",
    message: "",
  });

  const [honeypot, setHoneypot] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [rateLimitError, setRateLimitError] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState<number>(0);
  const [faqOpenIndex, setFaqOpenIndex] = useState<number | null>(0);

  // Rate-limiting countdown timer
  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRateLimitError(null);

    // 1. Kiểm tra Cooldown chống spam
    if (cooldownSec > 0) {
      setRateLimitError(`Chống spam: Vui lòng đợi ${cooldownSec} giây trước khi gửi tiếp.`);
      return;
    }

    setIsSubmitting(true);
    try {
      await api.submitContact({
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        role: formData.role,
        grade: formData.grade,
        subject: formData.subject,
        message: formData.message.trim(),
        honeypot: honeypot.trim(),
      });

      setIsSubmitted(true);
      setCooldownSec(120); // 2 phút cooldown giữa các lần gửi
    } catch (err: unknown) {
      const message = getErrorMessage(err, "Gửi tin nhắn không thành công. Vui lòng thử lại sau.");
      setRateLimitError(message);
      if (message.includes("429")) {
        setCooldownSec(60);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const FAQS = [
    {
      q: "DMKLab Education có mở miễn phí toàn bộ chương trình K–12 không?",
      a: "Có! Sứ mệnh của DMKLab là mang nền giáo dục đẳng cấp quốc tế hoàn toàn miễn phí tới mọi học sinh trên khắp 63 tỉnh thành Việt Nam. Học sinh có thể học bài giảng video, làm bài tập thực hành và theo dõi cây tiến độ mà không tốn bất kỳ chi phí nào.",
    },
    {
      q: "Gia sư DMK AI Tutor hoạt động như thế nào và có giới hạn không?",
      a: "Gia sư AI giải từng bước và ghi rõ đáp án, có thể đọc đề bài từ ảnh chụp. Khi em đang học một bài, gia sư dựa trên nội dung bài đó và tài liệu của trường. Mỗi học sinh có 30 lượt hỏi mỗi ngày.",
    },
    {
      q: "Phụ huynh có thể đồng hành và xem báo cáo học tập của con ra sao?",
      a: "Phụ huynh có thể tạo tài khoản giám sát liên kết với tài khoản của con. Hệ thống cung cấp bảng báo cáo thời gian thực về: thời gian học, tỷ lệ hoàn thành kỹ năng, mức độ tinh thông và các điểm tắc nghẽn cần bổ trợ.",
    },
    {
      q: "Nhà trường hoặc tổ chức giáo dục có thể tích hợp DMKLab vào giảng dạy không?",
      a: "Hoàn toàn có thể. DMKLab cung cấp tài khoản Giáo viên (Teacher Portal) và Quản trị viên (Admin Portal) giúp thầy cô giao bài tập, theo dõi biểu đồ tiến độ cả lớp và tổ chức kiểm tra đánh giá định kỳ theo chuẩn Bộ GD&ĐT.",
    },
  ];


  const resetForm = () => {
    setIsSubmitted(false);
    setFormData({
      fullName: "",
      email: "",
      phone: "",
      role: "student",
      grade: "Lớp 10",
      subject: "Lộ trình học tập cá nhân hóa",
      message: "",
    });
  };

  const CHANNELS = [
    {
      icon: PiPhoneCallFill,
      label: "Gọi hoặc nhắn Zalo",
      value: "0909 907 861",
      href: "tel:0909907861",
      note: "Tổng đài 1900 6868, 8:00 – 21:30",
    },
    {
      icon: PiEnvelopeOpenFill,
      label: "Gửi email",
      value: "info@dmklab.vn",
      href: "mailto:info@dmklab.vn",
      note: "Trả lời trong 2 giờ làm việc",
    },
    {
      icon: PiMapPinFill,
      label: "Văn phòng",
      value: "702/67/9 Lê Đức Thọ, P. An Hội Đông, TP.HCM",
      note: "Công ty Đức Mai Khôi",
    },
    {
      icon: PiClockDuotone,
      label: "Giờ làm việc",
      value: "Thứ Hai – Thứ Bảy, 8:00 – 18:00",
      note: "Bài học trên web mở cả ngày",
    },
  ];

  const LABEL = "block text-sm font-semibold text-[#1D2540] mb-2";
  const FIELD =
    "w-full h-12 px-4 rounded-2xl bg-[#FBFAF3] ring-1 ring-inset ring-[#E8E5DA] text-[15px] text-[#1D2540] placeholder:text-[#9A99A6] focus:outline-none focus:ring-2 focus:ring-[#5146C9] focus:bg-white transition";

  return (
    <div className={`min-h-screen ${CREAM} text-[#1D2540]`}>
      {/* Đầu trang: chữ to, nền kem, không trang trí. */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-10 sm:pb-14">
        <p className={EYEBROW}>Liên hệ</p>
        <h1 className={`${HEADING} mt-4 text-4xl sm:text-6xl leading-[1.05] max-w-3xl`}>
          Cần giúp gì? Nhắn cho DMKLab nhé.
        </h1>
        <p className="mt-5 max-w-xl text-base sm:text-lg text-[#525569] leading-relaxed">
          Học sinh, phụ huynh hay thầy cô đều có thể hỏi. Một người thật sẽ đọc và trả lời bạn.
        </p>
      </section>

      <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-20 grid gap-6 lg:grid-cols-12 items-start">
        {/* Cách liên hệ trực tiếp: bốn thẻ pastel. */}
        <div className="lg:col-span-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {CHANNELS.map((c, i) => {
            const tone = PASTEL[i % PASTEL.length];
            const Icon = c.icon;
            const body = (
              <>
                <span className="grid place-items-center w-11 h-11 rounded-2xl bg-white/80 shrink-0">
                  <Icon className={`w-5 h-5 ${tone.ink}`} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className={`block text-xs font-bold uppercase tracking-[0.08em] ${tone.ink}`}>
                    {c.label}
                  </span>
                  <span className="block mt-1 text-base font-bold text-[#1D2540] leading-snug">
                    {c.value}
                  </span>
                  <span className="block mt-0.5 text-sm text-[#525569]">{c.note}</span>
                </span>
              </>
            );
            return c.href ? (
              <a
                key={c.label}
                href={c.href}
                className={`${tone.card} rounded-[24px] p-5 flex gap-4 hover:-translate-y-0.5 transition-transform`}
              >
                {body}
              </a>
            ) : (
              <div key={c.label} className={`${tone.card} rounded-[24px] p-5 flex gap-4`}>
                {body}
              </div>
            );
          })}
        </div>

        {/* Form gửi câu hỏi. */}
        <div className="lg:col-span-7 bg-white rounded-[28px] ring-1 ring-[#E8E5DA] p-6 sm:p-10">
          {isSubmitted ? (
            <div className="py-10 text-center">
              <span className="mx-auto grid place-items-center w-16 h-16 rounded-full bg-[#DDF0E9] text-[#1F5B48]">
                <CheckCircle2 className="w-8 h-8" />
              </span>
              <h2 className={`${HEADING} mt-6 text-3xl`}>Đã gửi, cảm ơn {formData.fullName || "bạn"}!</h2>
              <p className="mt-3 max-w-md mx-auto text-[#525569] leading-relaxed">
                DMKLab sẽ trả lời qua email hoặc số điện thoại bạn để lại, trong vòng 2 giờ làm việc.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={resetForm}
                  className="h-12 px-6 rounded-full ring-1 ring-[#E8E5DA] text-sm font-bold text-[#1D2540] hover:bg-[#FBFAF3] transition-colors cursor-pointer"
                >
                  Gửi câu hỏi khác
                </button>
                <button type="button" onClick={onBackToHome} className={CORAL_BTN}>
                  Về trang chủ
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <h2 className={`${HEADING} text-2xl sm:text-3xl`}>Gửi câu hỏi</h2>
                <p className="mt-2 text-[#525569]">Điền vài dòng, chúng mình sẽ liên hệ lại.</p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact_fullname" className={LABEL}>
                    Họ và tên <span className="text-[#CC4A25]">*</span>
                  </label>
                  <input
                    id="contact_fullname"
                    name="fullName"
                    autoComplete="name"
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Nguyễn Văn An"
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor="contact_email" className={LABEL}>
                    Email <span className="text-[#CC4A25]">*</span>
                  </label>
                  <input
                    id="contact_email"
                    name="email"
                    autoComplete="email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="an.nguyen@example.com"
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor="contact_phone" className={LABEL}>
                    Số điện thoại / Zalo
                  </label>
                  <input
                    id="contact_phone"
                    name="phone"
                    autoComplete="tel"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="0987 654 321"
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor="contact_role" className={LABEL}>
                    Bạn là
                  </label>
                  <select
                    id="contact_role"
                    name="role"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className={`${FIELD} cursor-pointer`}
                  >
                    <option value="student">Học sinh</option>
                    <option value="parent">Phụ huynh</option>
                    <option value="teacher">Giáo viên / nhà trường</option>
                    <option value="partner">Đối tác / khác</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="contact_grade" className={LABEL}>
                    Lớp
                  </label>
                  <select
                    id="contact_grade"
                    name="grade"
                    value={formData.grade}
                    onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                    className={`${FIELD} cursor-pointer`}
                  >
                    <option value="Tiểu học (Lớp 1-5)">Tiểu học (lớp 1–5)</option>
                    <option value="THCS (Lớp 6-9)">THCS (lớp 6–9)</option>
                    <option value="Lớp 10">Lớp 10</option>
                    <option value="Lớp 11">Lớp 11</option>
                    <option value="Lớp 12">Lớp 12</option>
                    <option value="Đại cương / Khác">Khác</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="contact_subject" className={LABEL}>
                    Bạn cần hỗ trợ về
                  </label>
                  <select
                    id="contact_subject"
                    name="subject"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    className={`${FIELD} cursor-pointer`}
                  >
                    <option value="Lộ trình học tập cá nhân hóa">Nên học gì, học thế nào</option>
                    <option value="Hỗ trợ kỹ thuật / tài khoản">Tài khoản, đăng nhập</option>
                    <option value="Hướng dẫn sử dụng DMK AI Tutor">Cách dùng gia sư AI</option>
                    <option value="Triển khai cho trường học">Dùng cho trường học</option>
                    <option value="Góp ý phát triển">Góp ý nội dung</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="contact_message" className={LABEL}>
                  Lời nhắn <span className="text-[#CC4A25]">*</span>
                </label>
                <textarea
                  id="contact_message"
                  name="message"
                  required
                  rows={5}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Ví dụ: con em học lớp 7, đang hổng phần phân số…"
                  className={`${FIELD} h-auto py-3 resize-none`}
                />
              </div>

              {/* Bẫy bot: người thật không thấy ô này. */}
              <div className="hidden" aria-hidden="true" style={{ display: "none" }}>
                <label htmlFor="hp_contact_check">Bot Field</label>
                <input
                  id="hp_contact_check"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {(rateLimitError || cooldownSec > 0) && (
                <p role="alert" className="rounded-2xl bg-[#FCE4DB] px-4 py-3 text-sm text-[#8A3A22]">
                  {rateLimitError || `Bạn vừa gửi rồi. Đợi ${cooldownSec} giây rồi gửi tiếp nhé.`}
                </p>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-4 pt-1">
                <p className="text-sm text-[#6B6E83]">
                  Thông tin chỉ dùng để trả lời bạn, không chia sẻ cho ai khác.
                </p>
                <button
                  type="submit"
                  disabled={isSubmitting || cooldownSec > 0}
                  className={`${CORAL_BTN} shrink-0 disabled:opacity-60 disabled:cursor-not-allowed`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader size={18} />
                      Đang gửi…
                    </>
                  ) : cooldownSec > 0 ? (
                    <>
                      <Clock className="w-4 h-4" />
                      Chờ {cooldownSec}s
                    </>
                  ) : (
                    <>
                      Gửi câu hỏi
                      <Send className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Câu hỏi thường gặp: tiêu đề trái, danh sách phải. */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-20 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className={EYEBROW}>Hỏi nhanh</p>
          <h2 className={`${HEADING} mt-4 text-3xl sm:text-4xl`}>Câu hỏi hay gặp</h2>
          <p className="mt-4 text-[#525569] leading-relaxed">
            Không thấy câu bạn cần?{" "}
            <a href="tel:19006868" className="font-bold text-[#B8431F] underline underline-offset-4">
              Gọi 1900 6868
            </a>
            .
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {onOpenAbout && (
              <button type="button" onClick={onOpenAbout} className="h-10 px-4 rounded-full ring-1 ring-[#E8E5DA] bg-white text-sm font-semibold hover:bg-[#F4F2EA] transition-colors cursor-pointer">
                Về DMKLab
              </button>
            )}
            {onOpenArticles && (
              <button type="button" onClick={onOpenArticles} className="h-10 px-4 rounded-full ring-1 ring-[#E8E5DA] bg-white text-sm font-semibold hover:bg-[#F4F2EA] transition-colors cursor-pointer">
                Bài viết
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-3">
          {FAQS.map((faq, index) => {
            const isOpen = faqOpenIndex === index;
            return (
              <div key={faq.q} className={`rounded-[24px] transition-colors ${isOpen ? PASTEL[1].card : "bg-white ring-1 ring-[#E8E5DA]"}`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setFaqOpenIndex(isOpen ? null : index)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="text-base sm:text-lg font-bold text-[#1D2540]">{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-[#1D2540] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {isOpen && <p className="px-6 pb-6 -mt-1 text-[#3B3F55] leading-relaxed">{faq.a}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
