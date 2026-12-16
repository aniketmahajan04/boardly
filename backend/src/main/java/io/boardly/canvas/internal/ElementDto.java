package io.boardly.canvas.internal;

import java.util.List;

public record ElementDto(String id, String type, double x, double y, double w, double h, List<double[]> points,
        int version, long updatedAt, boolean deleted) {
}
