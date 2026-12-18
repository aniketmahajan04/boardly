package io.boardly.canvas.internal;

import java.util.List;
import java.util.Map;

public record ElementDto(String id, String type, double x, double y, double w, double h, List<double[]> points,
        Map<String, Object> style, int version, long updatedAt, boolean deleted) {
}
