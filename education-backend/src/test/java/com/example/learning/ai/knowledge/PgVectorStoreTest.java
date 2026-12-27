package com.example.learning.ai.knowledge;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PgVectorStoreTest {

    @Test
    void writesVectorInPgvectorTextFormat() {
        assertEquals("[1.0,-0.5,2.5E-4]", PgVectorStore.literal(new float[]{1f, -0.5f, 0.00025f}));
    }
}
