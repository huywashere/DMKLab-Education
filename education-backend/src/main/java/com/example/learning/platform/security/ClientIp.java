package com.example.learning.platform.security;

import jakarta.servlet.http.HttpServletRequest;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.regex.Pattern;

/**
 * Lấy IP thật của người dùng cho giới hạn tần suất và nhật ký kiểm toán.
 *
 * Header như X-Forwarded-For do chính người gửi đặt được, nên chỉ tin khi request đến từ proxy
 * của hệ thống (Nginx trong mạng nội bộ/loopback). Request gọi thẳng vào cổng backend từ Internet
 * thì luôn dùng địa chỉ TCP, để không ai đổi header mà né được giới hạn đăng nhập.
 */
public final class ClientIp {

    private static final Pattern IP_PATTERN = Pattern.compile(
            // IPv4, hoặc IPv6 (bắt buộc có dấu ":" để InetAddress không bao giờ tra DNS)
            "^((25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)$|^(?=.*:)[0-9a-fA-F.:]{2,45}$");

    /** Đặt TRUST_CLOUDFLARE_IP_HEADER=true chỉ khi Nginx đứng sau Cloudflare. */
    private static final boolean TRUST_CLOUDFLARE =
            Boolean.parseBoolean(System.getenv().getOrDefault("TRUST_CLOUDFLARE_IP_HEADER", "false"));

    private ClientIp() {
    }

    public static String resolve(HttpServletRequest request) {
        return resolve(request, TRUST_CLOUDFLARE);
    }

    /** IP của request HTTP đang xử lý (cho nhật ký kiểm toán), "system" nếu không ở trong request. */
    public static String current() {
        var attrs = org.springframework.web.context.request.RequestContextHolder.getRequestAttributes();
        if (attrs instanceof org.springframework.web.context.request.ServletRequestAttributes servlet) {
            return resolve(servlet.getRequest());
        }
        return "system";
    }

    static String resolve(HttpServletRequest request, boolean trustCloudflare) {
        String remote = clean(request.getRemoteAddr());
        if (remote == null) return "unknown";
        if (!isTrustedProxy(remote)) return remote;

        if (trustCloudflare) {
            String cf = clean(request.getHeader("CF-Connecting-IP"));
            if (cf != null) return cf;
        }
        // Nginx ghi đè X-Real-IP bằng địa chỉ thật của kết nối tới nó.
        String realIp = clean(request.getHeader("X-Real-IP"));
        if (realIp != null) return realIp;

        // $proxy_add_x_forwarded_for nối IP thật vào CUỐI chuỗi; phần đầu có thể do client tự đặt.
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            String[] hops = xff.split(",");
            String last = clean(hops[hops.length - 1]);
            if (last != null) return last;
        }
        return remote;
    }

    static boolean isTrustedProxy(String ip) {
        try {
            InetAddress addr = InetAddress.getByName(ip); // ip đã qua IP_PATTERN nên không tra DNS
            return addr.isLoopbackAddress() || addr.isSiteLocalAddress() || isUniqueLocalV6(addr);
        } catch (UnknownHostException e) {
            return false;
        }
    }

    private static boolean isUniqueLocalV6(InetAddress addr) {
        byte[] b = addr.getAddress();
        return b.length == 16 && (b[0] & 0xfe) == 0xfc;
    }

    private static String clean(String value) {
        if (value == null) return null;
        String v = value.trim();
        return !v.isEmpty() && IP_PATTERN.matcher(v).matches() ? v : null;
    }
}
