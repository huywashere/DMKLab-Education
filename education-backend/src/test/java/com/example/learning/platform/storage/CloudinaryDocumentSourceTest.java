package com.example.learning.platform.storage;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class CloudinaryDocumentSourceTest {

    private final ObjectMapper mapper = new ObjectMapper();

    private JsonNode json(String s) throws Exception {
        return mapper.readTree(s);
    }

    @Test
    void keepsPdfAndTextFilesOnly() throws Exception {
        CloudinaryDocumentSource.StoredDocument pdf = CloudinaryDocumentSource.toDocument("image",
                json("{\"public_id\":\"dmklab/documents/sgk-toan-4\",\"format\":\"pdf\",\"bytes\":1200,\"secure_url\":\"https://res.cloudinary.com/x/image/upload/v1/dmklab/documents/sgk-toan-4.pdf\"}"));
        assertNotNull(pdf);
        assertEquals("image/dmklab/documents/sgk-toan-4", pdf.ref());
        assertEquals("sgk-toan-4.pdf", pdf.filename());
        assertEquals("pdf", pdf.format());

        CloudinaryDocumentSource.StoredDocument md = CloudinaryDocumentSource.toDocument("raw",
                json("{\"public_id\":\"notes/on-tap.md\",\"bytes\":10}"));
        assertNotNull(md);
        assertEquals("on-tap.md", md.filename());
        assertEquals("", md.format());

        assertNull(CloudinaryDocumentSource.toDocument("image", json("{\"public_id\":\"anh\",\"format\":\"png\"}")));
        assertNull(CloudinaryDocumentSource.toDocument("raw", json("{\"public_id\":\"bang.xlsx\"}")));
        assertNull(CloudinaryDocumentSource.toDocument("image", json("{\"format\":\"pdf\"}")));
    }
}
