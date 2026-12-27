package com.example.learning.platform.security;

import org.junit.jupiter.api.Test;
import org.springframework.core.env.Environment;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class InternalApiKeyFilterTest {
    private final Environment environment = mock(Environment.class);
    private final InternalApiKeyFilter filter = new InternalApiKeyFilter(environment);

    @Test
    void rejectsMissingOrWrongKey() throws Exception {
        when(environment.getProperty("INTERNAL_API_KEY")).thenReturn("secret-for-internal-services");
        for (String path : new String[]{"/api/v1/internal/progress/batch-sync", "/api/v1/internal/media/transcode-callback"}) {
            MockHttpServletRequest request = new MockHttpServletRequest("POST", path);
            request.addHeader("X-Internal-Api-Key", "wrong");
            MockHttpServletResponse response = new MockHttpServletResponse();
            MockFilterChain chain = new MockFilterChain();
            filter.doFilter(request, response, chain);
            assertEquals(403, response.getStatus());
            assertNull(chain.getRequest());
        }
    }

    @Test
    void acceptsConfiguredKey() throws Exception {
        when(environment.getProperty("INTERNAL_API_KEY")).thenReturn("secret-for-internal-services");
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/internal/progress/batch-sync");
        request.addHeader("X-Internal-Api-Key", "secret-for-internal-services");
        MockFilterChain chain = new MockFilterChain();
        filter.doFilter(request, new MockHttpServletResponse(), chain);
        assertNotNull(chain.getRequest());
    }
}
