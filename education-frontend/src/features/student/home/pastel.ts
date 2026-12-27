/** Bảng màu pastel cho phần thân trang chủ: thẻ màu nhạt, chữ cùng tông đậm; có bản tối. */
export const PASTEL = [
  { card: "bg-[#EEF7B8] dark:bg-[#2A3214]", ink: "text-[#3D4A0B] dark:text-[#E4F2A0]", chip: "bg-[#DDEB86] dark:bg-[#3A4519]" }, // vàng chanh
  { card: "bg-[#E8E4FC] dark:bg-[#272347]", ink: "text-[#3A2F8F] dark:text-[#D6D0FA]", chip: "bg-[#D3CCF8] dark:bg-[#352E63]" }, // tím oải hương
  { card: "bg-[#FCE4DB] dark:bg-[#3A2420]", ink: "text-[#8A3A22] dark:text-[#F8CDBF]", chip: "bg-[#F8CDBE] dark:bg-[#4E2E27]" }, // hồng đào
  { card: "bg-[#DDF0E9] dark:bg-[#17312A]", ink: "text-[#1F5B48] dark:text-[#BFE7D8]", chip: "bg-[#BFE3D5] dark:bg-[#21443A]" }, // xanh bạc hà
] as const;

/** Nhãn nhỏ viết hoa màu tím chàm phía trên tiêu đề (đủ 4.5:1 trên nền kem lẫn thẻ pastel). */
export const EYEBROW = "text-xs font-bold uppercase tracking-[0.12em] text-[#5146C9] dark:text-[#B4ACF7]";
/** Tiêu đề khối: chữ đậm, màu xanh than. */
export const HEADING = "font-bold tracking-[-0.015em] text-[#1D2540] dark:text-white text-balance";
/** Nút chính san hô (chữ trắng đạt 4.5:1). */
export const CORAL_BTN =
  "inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-[#CC4A25] hover:bg-[#B53F1E] text-white text-sm font-bold transition-colors cursor-pointer";
/** Nút viền san hô nhỏ, kiểu "Vào học ↗". */
export const CORAL_OUTLINE =
  "inline-flex items-center gap-1.5 h-9 px-4 rounded-full ring-1 ring-[#E9A28C] text-[#B8431F] dark:text-[#FF9C7F] dark:ring-[#7A3A28] text-sm font-semibold group-hover:bg-[#CC4A25] group-hover:text-white group-hover:ring-[#CC4A25] transition-colors";
/** Nền kem của phần thân. */
export const CREAM = "bg-[#FBFAF3] dark:bg-[#0B1120]";
