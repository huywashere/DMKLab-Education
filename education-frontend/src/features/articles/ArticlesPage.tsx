"use client";

import Image from "next/image";

import React, { useState } from "react";
import type { Lesson } from "@/types";
import {
  BookOpen,
  Search,
  ChevronLeft,
  ThumbsUp,
} from "@/components/icons";
import { PiArrowUpRightBold } from "react-icons/pi";
import { CORAL_OUTLINE, CREAM, EYEBROW, HEADING, PASTEL } from "@/features/student/home/pastel";

export interface Article {
  id: string;
  title: string;
  excerpt: string;
  content: string[];
  category: "math" | "ai" | "skills" | "parents";
  categoryLabel: string;
  author: string;
  authorRole: string;
  date: string;
  readTime: string;
  image: string;
  featured?: boolean;
}

const SAMPLE_ARTICLES: Article[] = [
  {
    id: "art-1",
    title: "Phương pháp Socratic trong học Toán: Biến nỗi sợ Đại số & Hình học thành niềm say mê",
    excerpt:
      "Tại sao việc đưa ra câu trả lời ngay lập tức lại làm giảm khả năng tư duy của học sinh? Khám phá cách các câu hỏi gợi mở từng bước giúp não bộ ghi nhớ lâu hơn 300%.",
    content: [
      "Khi đối mặt với một bài toán khó, phản xạ đầu tiên của đa số học sinh là tìm kiếm lời giải mẫu hoặc nhờ người khác làm hộ. Tuy nhiên, các nghiên cứu thần kinh học chỉ ra rằng não bộ chỉ thực sự hình thành các liên kết thần kinh bền vững khi trải qua trạng thái 'thử thách có định hướng' (productive struggle).",
      "Phương pháp Socratic – được áp dụng cốt lõi tại DMKLab – biến giáo viên và gia sư AI thành người dẫn đường thông qua chuỗi câu hỏi: 'Em thấy mẫu số hai phân số này có quan hệ gì với nhau?', 'Nếu vẽ hình chữ nhật này ra nháp, diện tích sẽ thay đổi thế nào khi chiều rộng tăng gấp đôi?'.",
      "Nhờ không bị 'cướp mất' cơ hội tự khám phá, học sinh khi tự mình tìm ra đáp án sẽ trải nghiệm cảm giác vỡ òa thành tựu (Aha! Moment). Đây chính là động lực nội tại mạnh mẽ nhất giúp các em yêu thích môn Toán suốt 12 năm phổ thông.",
      "Lời khuyên cho phụ huynh: Khi con hỏi bài, đừng vội giải hộ. Hãy hỏi ngược lại: 'Theo con bài này đang hỏi về điều gì?' hoặc 'Bước đầu tiên con nghĩ tới là gì?'.",
    ],
    category: "math",
    categoryLabel: "Toán Học & STEM",
    author: "ThS. Nguyễn Văn Đức",
    authorRole: "Viện Trưởng Sư Phạm DMKLab",
    date: "14/10/2026",
    readTime: "5 phút đọc",
    image: "/img-web/background-hoc-tap-001.webp",
    featured: true,
  },
  {
    id: "art-2",
    title: "Gia sư AI trong phòng học K–12: Đồng hành gợi mở tư duy hay giải bài hộ học sinh?",
    excerpt:
      "Sự bùng nổ của AI tạo sinh đặt ra bài toán lớn: Làm thế nào để công nghệ giúp học sinh thông minh hơn chứ không biến các em thành người phụ thuộc thụ động?",
    content: [
      "Trí tuệ nhân tạo (AI) đang thay đổi mọi lĩnh vực, và giáo dục phổ thông không phải ngoại lệ. Nếu học sinh chỉ sao chép lời giải từ các công cụ chat thông thường, các em sẽ mất đi năng lực giải quyết vấn đề độc lập – kỹ năng sinh tồn cốt lõi của thế kỷ 21.",
      "Tại DMKLab Education, hệ sinh thái DMK AI Tutor được thiết lập với rào chắn sư phạm nghiêm ngặt: Tuyệt đối không bao giờ giải trọn vẹn bài tập hộ học sinh. Thay vào đó, AI phân tích câu hỏi, phát hiện điểm tắc nghẽn và đưa ra gợi ý chia nhỏ bài toán.",
      "Hơn nữa, hệ thống giới hạn 30 câu hỏi mỗi ngày nhằm khuyến khích học sinh tự nghiên cứu sách giáo khoa và suy ngẫm trước khi tìm đến sự trợ giúp.",
      "Mục tiêu là để học sinh tự đi đến lời giải: AI chỉ gợi ý bước tiếp theo, còn phần suy nghĩ vẫn là của các em.",
    ],
    category: "ai",
    categoryLabel: "Công Nghệ AI",
    author: "TS. Trần Minh Khoa",
    authorRole: "Kiến Trúc Sư AI DMKLab",
    date: "12/10/2026",
    readTime: "6 phút đọc",
    image: "/img-web/background-hoc-tap-001.webp",
    featured: true,
  },
  {
    id: "art-3",
    title: "Bí quyết duy trì chuỗi học tập (Streak) 30 ngày cho học sinh Tiểu học và THCS",
    excerpt:
      "Sức mạnh của thói quen 15 phút mỗi ngày: Tại sao học một chút mỗi ngày lại vượt trội hơn hẳn việc 'nhồi nhét' 4 tiếng vào cuối tuần?",
    content: [
      "Đường cong quên lãng Ebbinghaus chỉ ra rằng con người sẽ quên tới 70% kiến thức mới nạp vào chỉ sau 24 giờ nếu không có hoạt động ôn tập lặp lại ngắt quãng (spaced repetition).",
      "Tính năng Streak (Chuỗi học tập liên tục) tại DMKLab được thiết kế như một trò chơi tích cực: Học sinh chỉ cần hoàn thành 1 bài giảng video 10 phút hoặc 1 bài quiz trắc nghiệm là ngọn lửa Streak sẽ được duy trì.",
      "Khi chuỗi ngày học vượt mốc 7 ngày, 14 ngày, 30 ngày, học sinh hình thành phản xạ tự giác ngồi vào bàn học mà không cần cha mẹ phải nhắc nhở hay quát mắng.",
      "Mẹo thực hành: Hãy chọn một khung giờ cố định trong ngày (ví dụ 19h30 sau bữa tối) để làm 'Giờ DMKLab'. Dù bận đến đâu cũng hoàn thành tối thiểu 1 bài trắc nghiệm để bảo vệ chuỗi học tập của mình.",
    ],
    category: "skills",
    categoryLabel: "Kỹ Năng Học Tập",
    author: "Cô Nguyễn Thị Mai",
    authorRole: "Giáo viên Cố vấn DMKLab",
    date: "10/10/2026",
    readTime: "4 phút đọc",
    image: "/img-web/background-hoc-tap-001.webp",
  },
  {
    id: "art-4",
    title: "Cẩm nang phụ huynh: Đồng hành cùng con vượt qua áp lực chuyển cấp vào Lớp 6 và Lớp 10",
    excerpt:
      "Giai đoạn chuyển tiếp giữa các cấp học thường chứng kiến sự sụt giảm kết quả học tập đột ngột. Cha mẹ cần làm gì để hỗ trợ tâm lý và phương pháp học cho con?",
    content: [
      "Bước vào lớp 6 (bậc THCS) và lớp 10 (bậc THPT) là hai bước ngoặt lớn: số lượng môn học tăng lên, khối lượng bài tập nặng hơn và phong cách giảng dạy yêu cầu tính tự chủ cao hơn rất nhiều so với cấp dưới.",
      "Nhiều phụ huynh lo lắng khi thấy con từ học sinh giỏi trở nên đuối sức. Chìa khóa không nằm ở việc bắt con học thêm dày đặc, mà là củng cố kiến thức nền tảng của các khối lớp trước đó.",
      "Cổng thông tin Phụ huynh (Parent Portal) của DMKLab giúp cha mẹ nắm bắt chính xác môn nào con đang gặp khó khăn (đang ở mức 'Làm quen' hay 'Chưa đạt') để kịp thời động viên thay vì trách phạt.",
      "Hãy biến việc học thành niềm vui gia đình: Cùng con theo dõi điểm năng lượng tăng lên mỗi ngày và tặng cho con một phần thưởng nhỏ khi con đạt huy hiệu danh giá mới.",
    ],
    category: "parents",
    categoryLabel: "Góc Phụ Huynh",
    author: "Ban Cố Vấn Tâm Lý DMKLab",
    authorRole: "Chuyên Gia Giáo Dục Gia Đình",
    date: "08/10/2026",
    readTime: "7 phút đọc",
    image: "/img-web/background-hoc-tap-001.webp",
  },
  {
    id: "art-5",
    title: "Học qua video ngắn & Làm trắc nghiệm ngay: Công thức ghi nhớ sâu 85% kiến thức",
    excerpt:
      "Tại sao bài giảng dài 45 phút thường làm học sinh mất tập trung sau phút thứ 15? Tìm hiểu cấu trúc vi học tập (Micro-learning) chuẩn quốc tế.",
    content: [
      "Nghiên cứu về khả năng chú ý (attention span) của trẻ em trong thời đại kỹ thuật số cho thấy thời gian tập trung tối ưu chỉ kéo dài từ 8 đến 12 phút.",
      "Đó là lý do toàn bộ kho bài giảng tại DMKLab Education đều được tinh gọn thành các video từ 8–12 phút, giải thích duy nhất một khái niệm trọng tâm kết hợp hình ảnh trực quan.",
      "Ngay sau khi video kết thúc, học sinh được chuyển thẳng tới bộ câu hỏi trắc nghiệm kiểm tra độ tinh thông. Cơ chế này ép não bộ phải truy xuất thông tin ngay lập tức (retrieval practice), giúp tỷ lệ lưu giữ kiến thức tăng vọt từ 20% lên 85%.",
      "Kết hợp cùng phụ đề song ngữ và các mốc thời gian (chapters), học sinh có thể dễ dàng tua lại đúng đoạn mình chưa hiểu mà không mất thời gian xem lại từ đầu.",
    ],
    category: "skills",
    categoryLabel: "Kỹ Năng Học Tập",
    author: "ThS. Hoàng Quốc Nam",
    authorRole: "Chuyên gia Phát triển Nội dung",
    date: "05/10/2026",
    readTime: "5 phút đọc",
    image: "/img-web/background-hoc-tap-001.webp",
  },
];

interface ArticlesPageProps {
  onBackToHome: () => void;
  onOpenLesson?: (lesson: Lesson) => void;
  onOpenContact?: () => void;
  onOpenAbout?: () => void;
}

export const ArticlesPage: React.FC<ArticlesPageProps> = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [likes, setLikes] = useState<Record<string, number>>({});

  const categories = [
    { id: "all", label: "Tất cả" },
    { id: "math", label: "Toán & STEM" },
    { id: "ai", label: "Công nghệ AI" },
    { id: "skills", label: "Kỹ năng học" },
    { id: "parents", label: "Góc phụ huynh" },
  ];

  const filteredArticles = SAMPLE_ARTICLES.filter((art) => {
    const matchCat = selectedCategory === "all" || art.category === selectedCategory;
    const matchSearch =
      art.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      art.excerpt.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleLike = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setLikes((prev) => ({
      ...prev,
      [id]: (prev[id] || 0) + 1,
    }));
  };

  return (
    <div className={`w-full ${CREAM} text-[#1D2540] pb-24`}>
      {/* Đầu trang: tiêu đề trái, ô tìm phải. */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 sm:pt-20 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end">
        <div>
          <p className={EYEBROW}>Bài viết</p>
          <h1 className={`${HEADING} mt-4 text-4xl sm:text-6xl leading-[1.15]`}>Đọc thêm cho học dễ hơn</h1>
          <p className="mt-5 max-w-xl text-base sm:text-lg text-[#525569] leading-relaxed">
            Mẹo học, cách dùng gia sư AI và kinh nghiệm cho phụ huynh, viết ngắn gọn.
          </p>
        </div>
        <div className="relative">
          <label htmlFor="article_search" className="sr-only">
            Tìm bài viết
          </label>
          <input
            id="article_search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm bài viết…"
            className="w-full h-12 pl-11 pr-4 rounded-full bg-white ring-1 ring-inset ring-[#E8E5DA] text-[15px] placeholder:text-[#9A99A6] focus:outline-none focus:ring-2 focus:ring-[#1D2540] transition"
          />
          <Search className="w-4 h-4 text-[#9A99A6] absolute left-4 top-4" />
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-5 sm:px-8 mt-10 space-y-8">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={selectedCategory === cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`h-10 px-4 rounded-full text-sm font-bold transition cursor-pointer ${
                selectedCategory === cat.id
                  ? "bg-[#1D2540] text-white"
                  : "bg-white ring-1 ring-inset ring-[#E8E5DA] hover:bg-[#F4F2EA]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Bài nổi bật. */}
        {!searchQuery && selectedCategory === "all" && SAMPLE_ARTICLES[0] && (
          <button
            type="button"
            onClick={() => setSelectedArticle(SAMPLE_ARTICLES[0])}
            className="w-full text-left rounded-[32px] bg-[#E8E4FC] p-5 sm:p-8 grid gap-8 lg:grid-cols-12 items-center group cursor-pointer"
          >
            <div className="lg:col-span-7">
              <span className="inline-flex h-8 items-center px-3 rounded-full bg-white text-xs font-bold text-[#3A2F8F]">
                Nổi bật · {SAMPLE_ARTICLES[0].categoryLabel}
              </span>
              <h2 className={`${HEADING} mt-5 text-2xl sm:text-4xl leading-tight`}>{SAMPLE_ARTICLES[0].title}</h2>
              <p className="mt-4 text-[15px] text-[#3B3F55] line-clamp-3 leading-relaxed">{SAMPLE_ARTICLES[0].excerpt}</p>
              <p className="mt-5 text-sm text-[#525569]">
                {SAMPLE_ARTICLES[0].author} · {SAMPLE_ARTICLES[0].date} · {SAMPLE_ARTICLES[0].readTime}
              </p>
              <span className={`${CORAL_OUTLINE} mt-6 bg-white`}>
                Đọc bài <PiArrowUpRightBold className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="lg:col-span-5">
              <Image
                src={SAMPLE_ARTICLES[0].image}
                alt=""
                className="w-full rounded-[24px] object-cover"
                style={{ aspectRatio: "16/10" }}
                width={1000}
                height={625}
              />
            </div>
          </button>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredArticles.map((art, i) => {
            const tone = PASTEL[i % PASTEL.length];
            return (
              <div
                key={art.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedArticle(art)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelectedArticle(art))}
                className="bg-white rounded-[28px] ring-1 ring-[#E8E5DA] p-3 flex flex-col cursor-pointer group hover:-translate-y-1 transition-transform"
              >
                <div className={`${tone.card} rounded-[22px] overflow-hidden`}>
                  <Image
                    src={art.image}
                    alt=""
                    className="w-full object-cover"
                    style={{ aspectRatio: "16/9" }}
                    width={1000}
                    height={625}
                  />
                </div>
                <div className="px-2 pt-4 pb-2 flex-1 flex flex-col">
                  <span className={`self-start px-2.5 py-1 rounded-full text-xs font-bold ${tone.chip} ${tone.ink}`}>
                    {art.categoryLabel}
                  </span>
                  <h3 className="mt-3 text-lg font-extrabold leading-snug line-clamp-2">{art.title}</h3>
                  <p className="mt-2 text-sm text-[#525569] line-clamp-2 leading-relaxed">{art.excerpt}</p>
                  <div className="mt-auto pt-5 flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#6B6E83] truncate">{art.readTime}</span>
                    <span className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => handleLike(art.id, e)}
                        aria-label="Thích bài viết"
                        className="h-9 px-3 inline-flex items-center gap-1.5 rounded-full text-[#525569] hover:bg-[#FCE4DB] hover:text-[#B8431F] transition cursor-pointer"
                      >
                        <ThumbsUp className="w-4 h-4" />
                        {likes[art.id] ? <span>{likes[art.id]}</span> : null}
                      </button>
                      <span className={CORAL_OUTLINE}>
                        Đọc <PiArrowUpRightBold className="w-3.5 h-3.5" />
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filteredArticles.length === 0 && (
          <div className="text-center py-16 bg-white rounded-[28px] ring-1 ring-[#E8E5DA]">
            <BookOpen className="w-10 h-10 text-[#9A99A6] mx-auto" />
            <p className="mt-3 font-bold">Chưa có bài viết nào khớp</p>
            <p className="mt-1 text-sm text-[#525569]">Thử từ khác, hoặc chọn &quot;Tất cả&quot;.</p>
          </div>
        )}
      </div>

      {/* 2. Read Article Modal / Drawer */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 bg-[#1D2540]/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-[#FBFAF3] max-w-3xl w-full rounded-[32px] shadow-[0_30px_80px_-24px_rgba(29,37,64,0.5)] overflow-hidden my-8 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <button
                onClick={() => setSelectedArticle(null)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#5146C9] transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Quay lại danh sách bài viết</span>
              </button>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-100 text-[#5146C9]">
                {selectedArticle.categoryLabel}
              </span>
            </div>

            {/* Modal Content */}
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
              <div className="space-y-3">
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.015em] text-[#1D2540] leading-tight">
                  {selectedArticle.title}
                </h2>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-blue-100 text-[#5146C9] flex items-center justify-center font-black text-xs">
                      {selectedArticle.author.charAt(0)}
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">{selectedArticle.author}</p>
                      <p className="text-[10px] text-slate-400">{selectedArticle.authorRole}</p>
                    </div>
                  </div>
                  <span>•</span>
                  <span>{selectedArticle.date}</span>
                  <span>•</span>
                  <span>{selectedArticle.readTime}</span>
                </div>
              </div>

              <Image
                src={selectedArticle.image}
                alt={selectedArticle.title}
                className="w-full rounded-[24px] object-cover"
                style={{ aspectRatio: "16/9" }}
                width={1000}
                height={625}
              />

              <div className="space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                {selectedArticle.content.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>

              {/* Callout box */}
              <div className="bg-[#E8E4FC] p-5 rounded-[20px] space-y-1">
                <p className="font-bold text-xs text-[#5146C9] uppercase tracking-wider">
                  Lời khuyên từ ban chuyên môn DMKLab
                </p>
                <p className="text-xs sm:text-sm text-slate-700">
                  Học tập là một hành trình dài hạn. Hãy thực hành từng chút một mỗi ngày cùng
                  DMKLab để tích lũy kiến thức vững chắc và tự tin trong mọi kỳ thi!
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-6 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
              <button
                onClick={(e) => handleLike(selectedArticle.id, e)}
                className="flex items-center gap-2 text-xs font-bold text-slate-700 hover:text-rose-600 transition cursor-pointer"
              >
                <ThumbsUp className="w-4 h-4 text-rose-500" />
                <span>Thích bài viết ({likes[selectedArticle.id] || 15})</span>
              </button>

              <button
                onClick={() => setSelectedArticle(null)}
                className="dmk-btn-primary text-xs px-6 py-2.5 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
