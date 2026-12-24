package com.example.learning.platform.security;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.*;

class ClientIpTest {

    private static MockHttpServletRequest req(String remote) {
        MockHttpServletRequest r = new MockHttpServletRequest();
        r.setRemoteAddr(remote);
        return r;
    }

    @Test
    void ignoresSpoofedHeadersWhenCallerIsNotOurProxy() {
        MockHttpServletRequest r = req("203.0.113.9");
        r.addHeader("X-Forwarded-For", "1.2.3.4");
        r.addHeader("X-Real-IP", "5.6.7.8");
        r.addHeader("CF-Connecting-IP", "9.9.9.9");
        assertEquals("203.0.113.9", ClientIp.resolve(r, true));
    }

    @Test
    void trustsNginxRealIpBehindInternalProxy() {
        MockHttpServletRequest r = req("172.18.0.5");
        r.addHeader("X-Real-IP", "198.51.100.7");
        assertEquals("198.51.100.7", ClientIp.resolve(r, false));
    }

    @Test
    void usesLastForwardedHopNotTheClientSuppliedFirstOne() {
        MockHttpServletRequest r = req("10.0.0.2");
        r.addHeader("X-Forwarded-For", "6.6.6.6, 198.51.100.7");
        assertEquals("198.51.100.7", ClientIp.resolve(r, false));
    }

    @Test
    void cloudflareHeaderOnlyWhenEnabled() {
        MockHttpServletRequest r = req("127.0.0.1");
        r.addHeader("CF-Connecting-IP", "198.51.100.8");
        r.addHeader("X-Real-IP", "172.70.1.1");
        assertEquals("172.70.1.1", ClientIp.resolve(r, false));
        assertEquals("198.51.100.8", ClientIp.resolve(r, true));
    }

    @Test
    void rejectsMalformedHeaderValues() {
        MockHttpServletRequest r = req("127.0.0.1");
        r.addHeader("X-Real-IP", "evil.example.com");
        assertEquals("127.0.0.1", ClientIp.resolve(r, false));
    }
}
