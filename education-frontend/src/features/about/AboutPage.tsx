"use client";

import Image from "next/image";

import React from "react";
import { CheckCircle2 } from "@/components/icons";
import {
  PiArrowUpRightBold,
  PiBooksDuotone,
  PiChatsCircleDuotone,
  PiGraduationCapDuotone,
  PiHeartDuotone,
  PiLightbulbDuotone,
  PiRobotDuotone,
  PiShieldCheckDuotone,
  PiTargetDuotone,
} from "react-icons/pi";
import { CORAL_BTN, CREAM, EYEBROW, HEADING, PASTEL } from "@/features/student/home/pastel";

interface AboutPageProps {
  onBackToHome: () => void;
  onOpenRegister?: () => void;
  onOpenContact?: () => void;
}

const FACTS = [
  { icon: PiGraduationCapDuotone, title: "Lớp 1 đến lớp 12", note: "Một tài khoản cho cả chặng" },
  { icon: PiBooksDuotone, title: "Bám sát GDPT 2018", note: "Theo sách giáo khoa hiện hành" },
  { icon: PiChatsCircleDuotone, title: "Gia sư AI giải từng bước", note: "Có đáp án, có lời giải" },
  { icon: PiHeartDuotone, title: "Miễn phí cho học sinh", note: "Không cần thẻ thanh toán" },
];

const PILLARS = [
  {
    icon: PiLightbulbDuotone,
    title: "Học bằng cách tự nghĩ",
    desc: "DMKLab đặt câu hỏi gợi mở để em tự tìm ra lời giải, thay vì chép đáp án có sẵn.",
  },
  {
    icon: PiTargetDuotone,
    title: "Chắc từng kỹ năng",
    desc: "Em học theo nhịp của mình. Mỗi kỹ năng đi qua 4 mức: chưa học, làm quen, thành thạo, tinh thông.",
  },
  {
    icon: PiRobotDuotone,
    title: "Gia sư AI có giới hạn",
    desc: "Gia sư AI trả lời từng bước, mỗi ngày 30 lượt hỏi, để em vẫn phải tự làm phần lớn.",
  },
  {
    icon: PiShieldCheckDuotone,
    title: "Giữ an toàn dữ liệu",
    desc: "Chỉ lưu những gì cần cho việc học, đăng nhập bằng phiên an toàn, không bán dữ liệu cho ai.",
  },
];

const TEAM = [
  {
    name: "ThS. Nguyễn Văn Đức",
    role: "Đồng sáng lập, phụ trách sư phạm",
    bio: "15 năm nghiên cứu phương pháp Socratic tại ĐH Sư phạm Hà Nội, cố vấn chương trình Toán K–12.",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=expert_duc",
  },
  {
    name: "TS. Trần Minh Khoa",
    role: "Phụ trách hệ thống AI",
    bio: "Chuyên gia học máy trong giáo dục, phụ trách mô hình ngôn ngữ dẫn dắt tư duy.",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=expert_khoa",
  },
  {
    name: "Cô Nguyễn Thị Mai",
    role: "Trưởng ban nội dung",
    bio: "Giáo viên dạy giỏi cấp Quốc gia, tác giả hơn 50 bài giảng video môn Toán và Khoa học.",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=teacher_mai",
  },
];

export const AboutPage: React.FC<AboutPageProps> = ({ onBackToHome, onOpenRegister, onOpenContact }) => {
  return (
    <div className={`w-full ${CREAM} text-[#1D2540] pb-20`}>
      {/* Đầu trang: chữ trái, ảnh phải. */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 sm:pt-20 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-center">
        <div>
          <p className={EYEBROW}>Về DMKLab</p>
          <h1 className={`${HEADING} mt-4 text-4xl sm:text-6xl leading-[1.15]`}>
            Học để hiểu, không chỉ để thi.
          </h1>
          <p className="mt-5 max-w-xl text-base sm:text-lg text-[#525569] leading-relaxed">
            DMKLab là nơi học trực tuyến cho học sinh lớp 1 đến lớp 12: bài giảng video ngắn, trắc
            nghiệm có giải thích và một gia sư AI gợi ý từng bước khi em bí.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={onBackToHome} className={CORAL_BTN}>
              Vào học thử
              <PiArrowUpRightBold className="w-4 h-4" />
            </button>
            {onOpenContact && (
              <button
                type="button"
                onClick={onOpenContact}
                className="h-12 px-6 rounded-full bg-white ring-1 ring-[#E8E5DA] text-sm font-bold hover:bg-[#F4F2EA] transition-colors cursor-pointer"
              >
                Liên hệ hợp tác
              </button>
            )}
          </div>
        </div>
        <div className="rounded-[32px] bg-[#E8E4FC] p-3 sm:p-4">
          <Image
            src="/img-web/background-hoc-tap-001.webp"
            alt="Góc học tập với sách, quả địa cầu và đèn bàn"
            className="w-full rounded-[24px] object-cover"
            style={{ aspectRatio: "4/3" }}
            width={1000}
            height={625}
            priority
          />
        </div>
      </section>

      {/* Vài điều có thật về DMKLab. */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {FACTS.map((f, i) => {
          const tone = PASTEL[i % PASTEL.length];
          const Icon = f.icon;
          return (
            <div key={f.title} className={`${tone.card} rounded-[24px] p-5 flex items-center gap-4`}>
              <span className="w-11 h-11 rounded-2xl bg-white/80 grid place-items-center shrink-0">
                <Icon className={`w-5 h-5 ${tone.ink}`} aria-hidden="true" />
              </span>
              <span>
                <span className={`block font-bold ${tone.ink}`}>{f.title}</span>
                <span className="block text-sm text-[#525569]">{f.note}</span>
              </span>
            </div>
          );
        })}
      </section>

      {/* Sứ mệnh: tiêu đề trái, nội dung phải. */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 mt-24 grid gap-10 lg:grid-cols-2">
        <div>
          <p className={EYEBROW}>Vì sao có DMKLab</p>
          <h2 className={`${HEADING} mt-4 text-3xl sm:text-5xl`}>
            Mỗi em một nhịp học riêng.
          </h2>
        </div>
        <div className="space-y-5 text-[17px] text-[#3B3F55] leading-relaxed">
          <p>
            Ở lớp, cả lớp học cùng một tốc độ. Em nào lỡ một bài là dễ hổng luôn những bài sau.
          </p>
          <p>
            Ở DMKLab, em tự chọn lúc học, xem lại video bao nhiêu lần cũng được, làm bài tập với gợi ý
            từng bước và nhận điểm thưởng khi chăm chỉ.
          </p>
          <ul className="space-y-3 pt-2">
            {[
              "Bài học theo đúng chương trình phổ thông lớp 1–12",
              "Chuỗi ngày học, huy hiệu và điểm năng lượng để giữ thói quen",
              "Học sinh, thầy cô và phụ huynh cùng xem được tiến độ",
            ].map((point) => (
              <li key={point} className="flex items-start gap-3 text-[15px] text-[#1D2540]">
                <CheckCircle2 className="w-5 h-5 text-[#1F5B48] shrink-0 mt-0.5" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Bốn điều DMKLab giữ. */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 mt-24">
        <p className={EYEBROW}>Cách DMKLab làm</p>
        <h2 className={`${HEADING} mt-4 text-3xl sm:text-5xl max-w-2xl`}>Bốn điều tụi mình luôn giữ</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {PILLARS.map((p, i) => {
            const tone = PASTEL[i % PASTEL.length];
            const Icon = p.icon;
            return (
              <div key={p.title} className={`${tone.card} rounded-[28px] p-7 sm:p-8`}>
                <div className="flex items-center justify-between">
                  <span className="w-12 h-12 rounded-2xl bg-white/80 grid place-items-center">
                    <Icon className={`w-6 h-6 ${tone.ink}`} aria-hidden="true" />
                  </span>
                  <span className={`grid place-items-center h-9 min-w-9 px-2 rounded-xl ${tone.chip} text-sm font-extrabold ${tone.ink}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-8 text-2xl font-extrabold tracking-[-0.01em]">{p.title}</h3>
                <p className="mt-3 text-[15px] text-[#3B3F55] leading-relaxed">{p.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Đội ngũ. */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 mt-24">
        <p className={EYEBROW}>Đội ngũ</p>
        <h2 className={`${HEADING} mt-4 text-3xl sm:text-5xl`}>Những người làm DMKLab</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {TEAM.map((member, i) => (
            <div key={member.name} className="bg-white rounded-[28px] ring-1 ring-[#E8E5DA] p-6">
              <div className={`${PASTEL[i % PASTEL.length].card} w-20 h-20 rounded-[22px] overflow-hidden`}>
                <Image src={member.avatar} alt="" className="w-full h-full object-cover" width={96} height={96} unoptimized />
              </div>
              <h3 className="mt-5 text-lg font-extrabold">{member.name}</h3>
              <p className="text-sm font-bold text-[#B8431F]">{member.role}</p>
              <p className="mt-3 text-sm text-[#525569] leading-relaxed">{member.bio}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Lời mời cuối trang. */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 mt-24">
        <div className="rounded-[32px] bg-[#E8E4FC] px-6 py-14 sm:px-12 text-center">
          <p className={EYEBROW}>Bắt đầu ngay</p>
          <h2 className={`${HEADING} mt-4 text-3xl sm:text-5xl`}>Thử một bài học đầu tiên nhé?</h2>
          <p className="mt-4 text-[#3B3F55]">Tạo tài khoản miễn phí, chọn lớp, rồi học ngay.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={onOpenRegister || onBackToHome} className={CORAL_BTN}>
              Tạo tài khoản
            </button>
            <button
              type="button"
              onClick={onBackToHome}
              className="h-12 px-6 rounded-full bg-white text-sm font-bold hover:bg-[#FBFAF3] transition-colors cursor-pointer"
            >
              Về trang chủ
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
