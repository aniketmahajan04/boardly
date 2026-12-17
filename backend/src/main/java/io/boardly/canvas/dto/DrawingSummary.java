package io.boardly.canvas.dto;

import java.time.Instant;
import java.util.UUID;

public record DrawingSummary(UUID id, String title, boolean publicDrawing, Instant updatedAt) {
}
