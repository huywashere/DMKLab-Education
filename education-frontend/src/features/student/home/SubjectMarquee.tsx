"use client";

import React from "react";
import type { IconType } from "react-icons";
import {
  PiAtomDuotone,
  PiBookOpenTextDuotone,
  PiCodeDuotone,
  PiCompassToolDuotone,
  PiDnaDuotone,
  PiFlaskDuotone,
  PiGearSixDuotone,
  PiGlobeHemisphereEastDuotone,
  PiMathOperationsDuotone,
  PiMusicNotesDuotone,
  PiPaletteDuotone,
  PiPlantDuotone,
  PiScalesDuotone,
  PiScrollDuotone,
  PiSoccerBallDuotone,
  PiTranslateDuotone,
} from "react-icons/pi";
import { Marquee } from "@/components/ui";
import { PASTEL } from "./pastel";

// Các môn trong chương trình GDPT 2018, chỉ để trang trí: không bấm được, trình đọc màn hình bỏ qua.
const SUBJECTS: [IconType, string, string][] = [
  [PiMathOperationsDuotone, "Toán", "Maths"],
  [PiBookOpenTextDuotone, "Ngữ văn", "Literature"],
  [PiTranslateDuotone, "Tiếng Anh", "English"],
  [PiAtomDuotone, "Vật lí", "Physics"],
  [PiFlaskDuotone, "Hoá học", "Chemistry"],
  [PiDnaDuotone, "Sinh học", "Biology"],
  [PiPlantDuotone, "Khoa học tự nhiên", "Natural science"],
  [PiScrollDuotone, "Lịch sử", "History"],
  [PiGlobeHemisphereEastDuotone, "Địa lí", "Geography"],
  [PiCodeDuotone, "Tin học", "Computing"],
  [PiGearSixDuotone, "Công nghệ", "Technology"],
  [PiScalesDuotone, "Giáo dục công dân", "Civic education"],
  [PiCompassToolDuotone, "Hình học", "Geometry"],
  [PiMusicNotesDuotone, "Âm nhạc", "Music"],
  [PiPaletteDuotone, "Mĩ thuật", "Fine arts"],
  [PiSoccerBallDuotone, "Thể dục", "Physical education"],
];

/** Dải môn học trôi ngang giữa phần chọn lớp và phần tính năng; dừng khi rê chuột, tắt khi máy bật giảm chuyển động. */
export const SubjectMarquee: React.FC<{ isVi: boolean }> = ({ isVi }) => (
  <div aria-hidden="true" className="bg-white dark:bg-[#0B1120] -mt-8 sm:-mt-14 pb-12 sm:pb-16">
    <Marquee
      duration="60s"
      gap="0.75rem"
      repeat={2}
      className="[gap:var(--gap)] [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
    >
      {SUBJECTS.map(([Icon, vi, en], i) => {
        const tone = PASTEL[i % PASTEL.length];
        return (
          <span key={vi} className={`inline-flex items-center gap-2.5 h-14 pl-2 pr-5 rounded-full ${tone.card} ${tone.ink}`}>
            <span className="w-10 h-10 rounded-full bg-white/80 dark:bg-white/10 grid place-items-center">
              <Icon className="w-[22px] h-[22px]" />
            </span>
            <span className="text-base font-semibold whitespace-nowrap">{isVi ? vi : en}</span>
          </span>
        );
      })}
    </Marquee>
  </div>
);
