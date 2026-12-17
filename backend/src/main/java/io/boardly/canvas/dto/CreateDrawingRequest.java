package io.boardly.canvas.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateDrawingRequest(@NotBlank @Size(max = 255) String title) {

}
