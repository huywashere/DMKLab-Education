export type Language = "vi" | "en";

export const TRANSLATIONS: Record<string, Record<Language, string>> = {
  // Navigation & Header
  nav_courses: {
    vi: "Môn học",
    en: "Courses",
  },
  nav_about: {
    vi: "Giới thiệu",
    en: "About Us",
  },
  nav_articles: {
    vi: "Bài viết",
    en: "Articles",
  },
  nav_contact: {
    vi: "Liên hệ",
    en: "Contact",
  },
  nav_search_placeholder: {
    vi: "Tìm kiếm môn học, bài giảng...",
    en: "Search subjects, lessons...",
  },
  nav_ai_tutor: {
    vi: "DMK AI Tutor",
    en: "DMK AI Tutor",
  },
  nav_dashboard: {
    vi: "Bảng Điều Khiển",
    en: "Dashboard",
  },
  nav_login: {
    vi: "Đăng nhập",
    en: "Log In",
  },
  nav_register: {
    vi: "Đăng ký",
    en: "Sign Up",
  },
  nav_logout: {
    vi: "Đăng xuất",
    en: "Log Out",
  },
  nav_profile: {
    vi: "Hồ sơ cá nhân",
    en: "User Profile",
  },
  nav_streak: {
    vi: "Chuỗi ngày học",
    en: "Day Streak",
  },
  nav_energy: {
    vi: "Điểm năng lượng",
    en: "Energy Points",
  },
  nav_notifications: {
    vi: "Thông Báo Học Tập",
    en: "Notifications",
  },
  nav_mark_read: {
    vi: "Đánh dấu đã đọc",
    en: "Mark all as read",
  },
  nav_no_notifications: {
    vi: "Chưa có thông báo mới",
    en: "No new notifications",
  },
  nav_featured_fields: {
    vi: "Lĩnh vực nổi bật",
    en: "Featured Fields",
  },
  nav_current_grade: {
    vi: "Khối Lớp Hiện Tại",
    en: "Current Grade",
  },
  nav_math_k12: {
    vi: "Toán: Lớp 1 – Lớp 12",
    en: "Math: Grade 1 – 12",
  },
  nav_science_stem: {
    vi: "Khoa học & Tự nhiên",
    en: "Science & STEM",
  },
  nav_english_lang: {
    vi: "Tiếng Anh & Ngôn ngữ",
    en: "English & Languages",
  },
  nav_explore_more: {
    vi: "Khám phá thêm về DMKLab:",
    en: "Explore more about DMKLab:",
  },

  // Hero Section
  hero_headline_1: {
    vi: "Biến mục tiêu học tập lớn thành",
    en: "Turn big learning goals into",
  },
  hero_headline_2: {
    vi: "kết quả thực sự.",
    en: "real results.",
  },
  hero_desc: {
    vi: "DMKLab giúp cá nhân hóa việc học, củng cố kỹ năng nền tảng và hỗ trợ từng học sinh từ lớp 1 đến lớp 12 tiến bộ mỗi ngày.",
    en: "DMKLab personalizes learning, reinforces foundational skills, and supports every student from grades 1 to 12 to make progress every day.",
  },
  hero_check_1: {
    vi: "Luyện tập xây dựng hiểu biết thông qua các kỹ năng theo chuẩn chương trình",
    en: "Practice builds understanding through curriculum-aligned skills",
  },
  hero_check_2: {
    vi: "Phản hồi tức thì giúp học sinh vượt qua điểm khó khi gặp",
    en: "Immediate feedback helps students overcome sticky points as they arise",
  },
  hero_check_3: {
    vi: "Thấu hiểu học sinh giúp giáo viên định hướng chính xác",
    en: "Student insights help teachers pinpoint instruction",
  },
  hero_btn_start: {
    vi: "Bắt đầu học ngay",
    en: "Start learning now",
  },
  hero_btn_learn_more: {
    vi: "Tìm hiểu thêm",
    en: "Learn more",
  },
  hero_who_are_you: {
    vi: "Bạn là ai?",
    en: "Who are you?",
  },
  hero_role_student: {
    vi: "Học sinh",
    en: "Learners",
  },
  hero_role_student_desc: {
    vi: "Học tập theo tốc độ của bản thân",
    en: "Find your own pace",
  },
  hero_role_family: {
    vi: "Gia đình",
    en: "Families",
  },
  hero_role_family_desc: {
    vi: "Hỗ trợ việc học của con bạn",
    en: "Support your child's learning",
  },
  hero_role_teacher: {
    vi: "Giáo viên",
    en: "Teachers",
  },
  hero_role_teacher_desc: {
    vi: "Giáo viên với lớp học",
    en: "Empower your classroom",
  },
  hero_role_school: {
    vi: "Trường học & Sở",
    en: "Districts",
  },
  hero_role_school_desc: {
    vi: "Triển khai AI toàn trường",
    en: "Bring AI to your school",
  },
  hero_has_account: {
    vi: "Đã có tài khoản?",
    en: "Already have an account?",
  },
  hero_login_link: {
    vi: "Đăng nhập",
    en: "Log in",
  },

  // Stats Section
  stats_students_label: {
    vi: "học sinh đăng ký học",
    en: "registered learners",
  },
  stats_minutes_label: {
    vi: "phút học tập thực sự",
    en: "minutes of authentic learning",
  },
  stats_free_val: {
    vi: "Miễn phí",
    en: "Free",
  },
  stats_free_label: {
    vi: "cho học sinh & giáo viên",
    en: "for students & teachers",
  },
  stats_years_val: {
    vi: "Lớp 1–12",
    en: "Grades 1–12",
  },
  stats_years_label: {
    vi: "tập trung vào một sứ mệnh",
    en: "focused on one mission",
  },

  // Courses Section
  courses_heading: {
    vi: "Khám phá các môn học",
    en: "Explore our courses",
  },
  subject_math_primary: {
    vi: "Toán: Tiểu học (Lớp 1–5)",
    en: "Math: Elementary (Grades 1–5)",
  },
  subject_math_secondary: {
    vi: "Toán: THCS & THPT (Lớp 6–12)",
    en: "Math: Middle & High School (Grades 6–12)",
  },
  subject_math_by_grade: {
    vi: "Toán: Phân theo lớp học",
    en: "Math: By grade level",
  },
  subject_stem: {
    vi: "Khoa học Tự nhiên & STEM",
    en: "Natural Science & STEM",
  },
  subject_english: {
    vi: "Tiếng Anh giao tiếp K–12",
    en: "K–12 English Communication",
  },
  subject_literature: {
    vi: "Ngữ Văn & Ngôn ngữ học",
    en: "Literature & Language Arts",
  },
  subject_history: {
    vi: "Lịch sử & Địa lý Việt Nam",
    en: "History & Geography of Vietnam",
  },
  subject_economics: {
    vi: "Kinh tế & Giáo dục tài chính",
    en: "Economics & Financial Literacy",
  },
  subject_ai_coding: {
    vi: "AI & Lập trình cho học sinh",
    en: "AI & Coding for Students",
  },

  // How it Works Section
  how_badge: {
    vi: "Cách DMKLab hoạt động",
    en: "How DMKLab works",
  },
  how_title_1: {
    vi: "Tiến bộ thực sự bắt đầu từ",
    en: "Real progress starts with",
  },
  how_title_emphasis: {
    vi: "cách",
    en: "how",
  },
  how_title_2: {
    vi: "học sinh học.",
    en: "students learn.",
  },
  how_desc: {
    vi: "Học sinh học tốt nhất khi thực hành đều đặn, nhận phản hồi ngay và được hỗ trợ kịp thời. DMKLab giúp điều đó khả thi để học sinh luôn tiến về phía trước, dù ở đâu trong hành trình học tập.",
    en: "Students learn best through deliberate practice, instant feedback, and targeted support. DMKLab makes that possible so students keep moving forward at every stage.",
  },

  // Learner Results Section
  results_badge: {
    vi: "Theo dõi tiến bộ",
    en: "Track progress",
  },
  results_title: {
    vi: "Biết rõ mình đang ở đâu.",
    en: "Know exactly where you are.",
  },
  results_desc: {
    vi: "Mỗi bài học ghi lại vị trí xem video, kết quả trắc nghiệm và mức độ thành thạo. Học sinh quay lại đúng chỗ đang học, còn lỗ hổng nào thì thấy ngay.",
    en: "Every lesson records where you stopped in the video, your quiz results and your mastery level. Pick up exactly where you left off and spot gaps right away.",
  },
  results_check_1: {
    vi: "Tự lưu vị trí xem video, học tiếp trên mọi thiết bị",
    en: "Video position saved automatically, continue on any device",
  },
  results_check_2: {
    vi: "4 mức độ: Chưa học → Làm quen → Thành thạo → Tinh thông",
    en: "4 levels: Not started → Familiar → Proficient → Mastered",
  },
  results_check_3: {
    vi: "Chuỗi ngày học và điểm năng lượng giữ động lực mỗi ngày",
    en: "Daily streaks and energy points keep you motivated",
  },
  results_btn: {
    vi: "Vào học thử",
    en: "Try a lesson",
  },

  // Audience Tabs Section
  audience_tab_schools: {
    vi: "Trường học & Sở GD",
    en: "Districts & Schools",
  },
  audience_tab_teachers: {
    vi: "Giáo viên",
    en: "Teachers",
  },
  audience_tab_students: {
    vi: "Học sinh",
    en: "Learners",
  },
  audience_tab_families: {
    vi: "Gia đình",
    en: "Families",
  },
  audience_schools_title: {
    vi: "Đồng hành cùng nhà trường.",
    en: "Working with schools.",
  },
  audience_teachers_title: {
    vi: "Cung cấp cho mỗi học sinh sự hỗ trợ cần thiết.",
    en: "Give every student the support they need.",
  },
  audience_students_title: {
    vi: "Tự học theo tốc độ của bản thân.",
    en: "Learn at your own pace.",
  },
  audience_families_title: {
    vi: "Biết con đang học đến đâu.",
    en: "See how your child is doing.",
  },
  audience_schools_desc: {
    vi: "Nhà trường có thể dùng DMKLab để giao bài giảng video và luyện tập theo chương trình GDPT 2018 cho học sinh. Liên hệ đội ngũ DMKLab để trao đổi cách triển khai phù hợp.",
    en: "Schools can use DMKLab to provide curriculum-aligned video lessons and practice. Contact the DMKLab team to discuss how to roll it out.",
  },
  audience_teachers_desc: {
    vi: "Hiểu chính xác mỗi học sinh cần gì, tiết kiệm thời gian chuẩn bị bài và tập trung vào những khoảnh khắc dạy học quan trọng nhất.",
    en: "Pinpoint exactly what each student needs, save lesson prep time, and focus on moments of highest teaching impact.",
  },
  audience_students_desc: {
    vi: "Bài giảng video, trắc nghiệm theo từng bài và gia sư AI luôn sẵn sàng gợi ý khi em bí. Học theo lớp, theo môn, xem lại bất cứ lúc nào.",
    en: "Video lessons, a quiz for every lesson and an AI tutor ready with hints when you get stuck. Study by grade and subject, review any time.",
  },
  audience_families_desc: {
    vi: "Mọi bài con đã học, vị trí đang xem và kết quả trắc nghiệm đều được lưu trên tài khoản của con. Bảng theo dõi riêng cho phụ huynh đang được hoàn thiện.",
    en: "Every lesson your child studies, where they stopped and their quiz results are saved to their account. A dedicated parent dashboard is on the way.",
  },
  audience_btn_partnership: {
    vi: "Trao đổi với DMKLab",
    en: "Talk to DMKLab",
  },
  audience_btn_get_started: {
    vi: "Bắt đầu ngay",
    en: "Get started",
  },
  audience_btn_contact: {
    vi: "Liên hệ với chúng tôi",
    en: "Contact our team",
  },
  audience_card_skill_practiced: {
    vi: "Ví dụ: hoàn thành bài luyện tập",
    en: "Example: practice completed",
  },
  audience_card_status: {
    vi: "Mức Thành thạo — tiếp tục để đạt Tinh thông",
    en: "Proficient — keep going to reach Mastered",
  },

  // AI Chatbot Banner
  ai_banner_tag: {
    vi: "Trợ lý AI giáo dục K–12",
    en: "K–12 Educational AI Assistant",
  },
  ai_banner_title_1: {
    vi: "DMK AI – Gia sư AI gợi mở",
    en: "DMK AI – Your Socratic",
  },
  ai_banner_title_socratic: {
    vi: "Socratic",
    en: "AI Tutor",
  },
  ai_banner_title_2: {
    vi: "của bạn.",
    en: "companion.",
  },
  ai_banner_desc: {
    vi: "Không cho chép bài. Không đưa đáp án ngay. DMK AI đặt câu hỏi dẫn dắt tư duy giúp học sinh thực sự hiểu – không chỉ làm xong bài tập.",
    en: "Never copy-pastes answers. DMK AI guides students through step-by-step thinking to ensure genuine deep understanding.",
  },
  ai_banner_btn: {
    vi: "Trải nghiệm DMK AI ngay",
    en: "Try DMK AI Tutor Now",
  },
  ai_bubble_prompt: {
    vi: '💡 "Bước đầu tiên em định làm gì với bài toán này?"',
    en: '💡 "What is your first step to approach this problem?"',
  },
  ai_tutor_badge: {
    vi: "DMK AI Tutor",
    en: "DMK AI Tutor",
  },
  ai_tutor_subbadge: {
    vi: "Gia sư gợi mở Socratic",
    en: "Socratic AI Tutor",
  },
  points_label: {
    vi: "Điểm",
    en: "Pts",
  },

  // Lời mời phía trên footer
  prefooter_title: {
    vi: "Tiếp sức cho mọi lớp học và học sinh.",
    en: "Strengthen every classroom.",
  },
  prefooter_desc: {
    vi: "Từ từng học sinh cá nhân đến toàn bộ hệ thống trường học, DMKLab giúp việc học tập trở nên hứng khởi và hiệu quả.",
    en: "From individual learners to entire school systems, DMKLab helps learning happen.",
  },
  prefooter_btn: {
    vi: "Bắt đầu ngay",
    en: "Get started",
  },
  prefooter_pricing_prompt: {
    vi: "Bạn quan tâm giải pháp cho trường học?",
    en: "Looking for district pricing?",
  },
  prefooter_pricing_cta: {
    vi: "Liên hệ đội ngũ DMKLab",
    en: "Talk to our team",
  },

  // Footer
  footer_about_heading: {
    vi: "VỀ CHÚNG TÔI",
    en: "ABOUT US",
  },
  footer_company_desc: {
    vi: "Công ty Đức Mai Khôi chuyên sản xuất, nhập khẩu, phân phối thiết bị phòng thí nghiệm cho trường học từ cấp Tiểu học, THCS, THPT đến Đại học. Chúng tôi tự hào là công ty đầu tiên tại Việt Nam sản xuất tiêu bản hiển vi phục vụ dạy học. Chúng tôi là đại diện của nhiều kính hiển vi chính hãng như Labomed, Leica, Nikon, Olympus, Carton...",
    en: "Duc Mai Khoi Company specializes in manufacturing, importing, and distributing laboratory equipment for schools from Primary to University levels. We take pride in being the first enterprise in Vietnam to produce microscope slides for education, representing leading optical brands including Labomed, Leica, Nikon, Olympus, Carton...",
  },
  footer_contact_heading: {
    vi: "LIÊN HỆ",
    en: "CONTACT US",
  },
  footer_headquarters_label: {
    vi: "Trụ sở:",
    en: "Headquarters:",
  },
  footer_headquarters_val: {
    vi: "702/67/9 Lê Đức Thọ, Phường An Hội Đông, Thành phố Hồ Chí Minh, Việt Nam",
    en: "702/67/9 Le Duc Tho, An Hoi Dong Ward, Ho Chi Minh City, Vietnam",
  },
  footer_send_message_btn: {
    vi: "Gửi tin nhắn tư vấn",
    en: "Send Inquiry",
  },
  footer_info_heading: {
    vi: "THÔNG TIN",
    en: "INFORMATION",
  },
  footer_payment_guide: {
    vi: "Hướng Dẫn Thanh Toán",
    en: "Payment Guide",
  },
  footer_warranty: {
    vi: "Quy Định Bảo Hành",
    en: "Warranty Policy",
  },
  footer_return: {
    vi: "Quy định đổi trả sản phẩm",
    en: "Return & Refund Policy",
  },
  footer_shipping: {
    vi: "Quy Định Vận Chuyển",
    en: "Shipping Policy",
  },
  footer_privacy: {
    vi: "Chính Sách Bảo Mật",
    en: "Privacy Policy",
  },
  footer_k12_heading: {
    vi: "GIÁO DỤC K–12",
    en: "K–12 EDUCATION",
  },
  footer_about_dmklab: {
    vi: "Giới thiệu DMKLab",
    en: "About DMKLab",
  },
  footer_socratic_method: {
    vi: "Phương Pháp Socratic",
    en: "Socratic Method",
  },
  footer_articles_link: {
    vi: "Bài viết & Cẩm nang",
    en: "Articles & Guides",
  },
  footer_hotline_label: {
    vi: "Tổng đài: 1900 6868",
    en: "Hotline: 1900 6868",
  },
  footer_copyright: {
    vi: "© 2026 DMKLab - Công Ty TNHH MTV Đức Mai Khôi & Nền Tảng Giáo Dục Trực Tuyến DMKLab Education. Tất cả quyền được bảo lưu.",
    en: "© 2026 DMKLab - Duc Mai Khoi Co., Ltd & DMKLab Education Platform. All rights reserved.",
  },
  footer_coppa: {
    vi: "Không chia sẻ dữ liệu học sinh cho bên thứ ba",
    en: "Student data is never shared with third parties",
  },
  footer_partner_vn: {
    vi: "Đồng hành cùng học sinh Việt Nam",
    en: "Empowering Vietnamese Students",
  },

  // Language Selector
  lang_select_title: {
    vi: "Chọn ngôn ngữ",
    en: "Select language",
  },
  lang_vi: {
    vi: "Tiếng Việt",
    en: "Vietnamese",
  },
  lang_en: {
    vi: "English",
    en: "English",
  },

  // Dark Mode Theme
  theme_toggle: {
    vi: "Chuyển giao diện sáng/tối",
    en: "Toggle light/dark theme",
  },
  theme_light: {
    vi: "Giao diện Sáng",
    en: "Light Mode",
  },
  theme_dark: {
    vi: "Giao diện Tối",
    en: "Dark Mode",
  },
};

export function getTranslation(key: string, lang: Language): string {
  if (TRANSLATIONS[key] && TRANSLATIONS[key][lang]) {
    return TRANSLATIONS[key][lang];
  }
  return TRANSLATIONS[key]?.vi || key;
}
