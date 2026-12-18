package io.boardly.canvas.dto;

import java.util.List;

import io.boardly.canvas.internal.ElementDto;

public record UpdateDrawingRequest(String title, Boolean isPublic, List<ElementDto> elements) {
}
