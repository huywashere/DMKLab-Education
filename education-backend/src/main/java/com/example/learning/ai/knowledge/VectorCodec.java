package com.example.learning.ai.knowledge;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Mã hóa vector float32 thành byte (little-endian) để lưu cột BYTEA, và tính tương đồng cosine. */
public final class VectorCodec {

    private VectorCodec() {
    }

    public static byte[] encode(float[] vector) {
        ByteBuffer buf = ByteBuffer.allocate(vector.length * Float.BYTES).order(ByteOrder.LITTLE_ENDIAN);
        for (float v : vector) buf.putFloat(v);
        return buf.array();
    }

    public static float[] decode(byte[] bytes) {
        if (bytes == null || bytes.length % Float.BYTES != 0) return null;
        ByteBuffer buf = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
        float[] v = new float[bytes.length / Float.BYTES];
        for (int i = 0; i < v.length; i++) v[i] = buf.getFloat();
        return v;
    }

    /** Cosine similarity; trả về -1 nếu hai vector khác số chiều hoặc rỗng. */
    public static double cosine(float[] a, float[] b) {
        if (a == null || b == null || a.length != b.length || a.length == 0) return -1;
        double dot = 0, na = 0, nb = 0;
        for (int i = 0; i < a.length; i++) {
            dot += (double) a[i] * b[i];
            na += (double) a[i] * a[i];
            nb += (double) b[i] * b[i];
        }
        if (na == 0 || nb == 0) return -1;
        return dot / (Math.sqrt(na) * Math.sqrt(nb));
    }
}
