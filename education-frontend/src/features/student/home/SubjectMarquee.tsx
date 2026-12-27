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

/**
 * Dải môn học trôi ngang giữa phần chọn lớp và phần tính năng; dừng khi rê chuột, đứng yên khi máy bật giảm chuyển động.
 * Một track duy nhất chứa hai lượt chip giống nhau (+ pr bằng khoảng cách chip), dịch -50% là khớp vòng không hở.
 */
export const SubjectMarquee: React.FC<{ isVi: boolean }> = ({ isVi }) => (
  <div aria-hidden="true" className="group bg-white dark:bg-[#0B1120] -mt-8 sm:-mt-14 pb-12 sm:pb-16 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
    <div className="flex w-max gap-3 pr-3 py-2 animate-[dmk-strip-scroll_70s_linear_infinite] group-hover:[animation-play-state:paused] motion-reduce:animate-none">
      {[0, 1].map((copy) =>
        SUBJECTS.map(([Icon, vi, en], i) => {
          const tone = PASTEL[i % PASTEL.length];
          return (
            <span key={`${copy}-${vi}`} className={`inline-flex shrink-0 items-center gap-2.5 h-14 pl-2 pr-5 rounded-full ${tone.card} ${tone.ink}`}>
              <span className="w-10 h-10 rounded-full bg-white/80 dark:bg-white/10 grid place-items-center">
                <Icon className="w-[22px] h-[22px]" />
              </span>
              <span className="text-base font-semibold whitespace-nowrap">{isVi ? vi : en}</span>
            </span>
          );
        })
      )}
    </div>
  </div>
);