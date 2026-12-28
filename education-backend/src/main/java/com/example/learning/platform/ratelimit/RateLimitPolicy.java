package com.example.learning.platform.ratelimit;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum RateLimitPolicy {
    // Tính theo IP, mà cả lớp học dùng chung một IP (NAT của trường): để rộng cho cả lớp đăng nhập/đăng ký cùng lúc.
    // Dò mật khẩu từng tài khoản đã bị khoá sau 5 lần sai (UserService.MAX_FAILED_ATTEMPTS).
    AUTH_LOGIN("Xác thực đăng nhập", 100, 900, "Chống tấn công Brute-force & Credential Stuffing"),
    AUTH_PASSWORD_RESET("Quên / đặt lại mật khẩu", 10, 900, "Chống dùng hệ thống gửi hàng loạt email đặt lại mật khẩu"),
    AUTH_REGISTER("Đăng ký tài khoản", 40, 1800, "Chống bot tạo hàng loạt tài khoản rác"),
    AUTH_PASSWORD_CHANGE("Đổi mật khẩu", 5, 900, "Chống dò quét và lạm dụng đổi mật khẩu"),
    AI_CHAT("Gia sư AI Socratic & Admin Chat", 15, 60, "Chống rút cạn Token, chi phí API & DoS AI"),
    AI_GUEST_DAILY("Gia sư AI cho khách chưa đăng nhập", 10, 86400, "Giới hạn câu hỏi/ngày theo IP để khách dùng thử mà không rút cạn chi phí AI"),
    ASSESSMENT_SUBMIT("Nộp bài thi & Quiz", 10, 60, "Chống spam đáp án và farm điểm năng lượng ảo"),
    PROGRESS_HEARTBEAT("Đồng bộ tiến độ video", 30, 60, "Chống flood request giả mạo thời lượng học"),
    PUBLIC_CONTACT("Gửi liên hệ & góp ý", 3, 600, "Chống spam tin nhắn rác & bot hòm thư"),
    MEDIA_UPLOAD("Tải lên tệp & cấp Presigned URL", 10, 60, "Chống spam tạo rác Object Storage và nghẽn CPU FFmpeg"),
    SEARCH_QUERY("Tìm kiếm bài giảng & Vector Search", 30, 60, "Chống crawler cào dữ liệu và nghẽn Index Database"),
    ADMIN_OPERATIONS("Tác vụ quản trị nặng", 60, 60, "Chống nghẽn tài nguyên database aggregation"),
    DEFAULT_GLOBAL("Toàn hệ thống K-12", 600, 60, "Bảo vệ chung chống crawler/scraper quá tải");

    private final String description;
    private final int maxRequests;
    private final long windowSeconds;
    private final String purpose;
}
