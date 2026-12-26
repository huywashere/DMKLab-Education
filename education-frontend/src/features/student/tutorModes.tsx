import React from "react";
import { PiLightbulbDuotone, PiGraduationCapDuotone, PiQuestionDuotone, PiArrowsClockwiseDuotone, PiBookBookmarkDuotone } from "react-icons/pi";

/** Các chế độ trả lời của gia sư AI (tab phía trên khung chat). */
export type TutorMode =
  | "SOCRATIC"
  | "GRADE_ADAPTED"
  | "PRACTICE"
  | "ERROR_DIAGNOSIS"
  | "CITE_LESSON";

export interface TutorModeItem {
  id: TutorMode;
  name: string;
  shortName: string;
  icon: React.ReactNode;
  desc: string;
}

export const TUTOR_MODES: TutorModeItem[] = [
  {
    id: "SOCRATIC",
    name: "Gợi ý từng bước",
    shortName: "Gợi ý",
    icon: <PiLightbulbDuotone className="w-3.5 h-3.5 text-amber-500" />,
    desc: "Phương pháp Socratic gợi mở tư duy, không giải hộ bài",
  },
  {
    id: "GRADE_ADAPTED",
    name: "Theo lứa tuổi",
    shortName: "Theo lớp",
    icon: <PiGraduationCapDuotone className="w-3.5 h-3.5 text-blue-500" />,
    desc: "Giải thích trực quan phù hợp tâm lý lứa tuổi K-12",
  },
  {
    id: "PRACTICE",
    name: "Luyện tập tương tác",
    shortName: "Luyện tập",
    icon: <PiQuestionDuotone className="w-3.5 h-3.5 text-emerald-500" />,
    desc: "Trắc nghiệm tương tác tức thì có tích điểm sao",
  },
  {
    id: "ERROR_DIAGNOSIS",
    name: "Vì sao em sai?",
    shortName: "Bẫy sai",
    icon: <PiArrowsClockwiseDuotone className="w-3.5 h-3.5 text-rose-500" />,
    desc: "Chẩn đoán điểm ngộ nhận và cách khắc phục",
  },
  {
    id: "CITE_LESSON",
    name: "Căn cứ SGK",
    shortName: "Chuẩn SGK",
    icon: <PiBookBookmarkDuotone className="w-3.5 h-3.5 text-indigo-500" />,
    desc: "Trích dẫn chương trình GDPT 2018 & video bài giảng",
  },
];
