import type { IconType } from "react-icons";
import {
  PiCalendarCheckDuotone,
  PiFireDuotone,
  PiRocketLaunchDuotone,
  PiSealCheckDuotone,
  PiStarDuotone,
  PiTrophyDuotone,
} from "react-icons/pi";
import type { User } from "@/types";

/** Dữ liệu tĩnh của trang hồ sơ: ảnh đại diện có sẵn và danh sách huy hiệu. */

export const AVATAR_OPTIONS = [
  "https://api.dicebear.com/7.x/avataaars/svg?seed=an",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=mai",
  "https://api.dicebear.com/7.x/bottts/svg?seed=admin",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=dmk_owl",
  "https://api.dicebear.com/7.x/bottts/svg?seed=robot_k12",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=student_star",
  "https://api.dicebear.com/7.x/bottts/svg?seed=space_explorer",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=curious_mind",
];

/**
 * Huy hiệu tính từ số liệu thật của tài khoản (điểm, chuỗi ngày, email đã xác minh),
 * không có huy hiệu nào tự mở sẵn.
 */
export const PROFILE_BADGES: {
  id: string;
  name: string;
  desc: string;
  Icon: IconType;
  earned: (u: User) => boolean;
}[] = [
  { id: "start", name: "Bắt đầu hành trình", desc: "Tạo tài khoản DMKLab", Icon: PiRocketLaunchDuotone, earned: () => true },
  { id: "email", name: "Chính chủ", desc: "Xác minh địa chỉ email", Icon: PiSealCheckDuotone, earned: (u) => Boolean(u.emailVerified) },
  { id: "streak3", name: "Chăm chỉ", desc: "Học 3 ngày liên tiếp", Icon: PiFireDuotone, earned: (u) => (u.streakDays ?? 0) >= 3 },
  { id: "streak30", name: "Bền bỉ", desc: "Học 30 ngày liên tiếp", Icon: PiCalendarCheckDuotone, earned: (u) => (u.streakDays ?? 0) >= 30 },
  { id: "points5k", name: "Tích lũy", desc: "Đạt 5.000 điểm năng lượng", Icon: PiStarDuotone, earned: (u) => (u.energyPoints ?? 0) >= 5000 },
  { id: "legend", name: "Huyền thoại", desc: "50.000 điểm và chuỗi 100 ngày", Icon: PiTrophyDuotone, earned: (u) => (u.energyPoints ?? 0) >= 50000 && (u.streakDays ?? 0) >= 100 },
];