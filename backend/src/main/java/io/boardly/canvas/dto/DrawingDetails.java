package io.boardly.canvas.dto;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.boardly.canvas.internal.ElementDto;

public record DrawingDetails(UUID id, String title, boolean publicDrawing, List<ElementDto> elements,
        Map<String, Object> appState, Instant updatedAt) {
}
