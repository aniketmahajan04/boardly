package io.boardly.canvas;

import java.util.List;
import java.util.Map;

/** Public canvas module data contract for persisted and collaborative elements. */
public record ElementDto(String id, String type, double x, double y, double w, double h, List<double[]> points, String text,
        Map<String, Object> style, int version, long updatedAt, boolean deleted) {
}
