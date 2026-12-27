package com.example.learning.platform.exception;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import static org.junit.jupiter.api.Assertions.assertEquals;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void springErrorsKeepTheirStatusInsteadOf500() {
        assertEquals(404, handler.handleGeneral(new NoResourceFoundException(HttpMethod.GET, "api/v1/khong-ton-tai")).getStatusCode().value());
        assertEquals(405, handler.handleGeneral(new HttpRequestMethodNotSupportedException("DELETE")).getStatusCode().value());
        assertEquals(500, handler.handleGeneral(new Exception("boom")).getStatusCode().value());
    }
}
