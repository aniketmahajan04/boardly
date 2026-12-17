package io.boardly.canvas;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import io.boardly.canvas.dto.CreateDrawingRequest;
import io.boardly.canvas.dto.DrawingDetails;
import io.boardly.canvas.dto.DrawingSummary;
import io.boardly.canvas.dto.UpdateDrawingRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/drawings")
public class CanvasController {
    private final CanvasService canvas;

    public CanvasController(CanvasService canvas) {
        this.canvas = canvas;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DrawingSummary create(@Valid @RequestBody CreateDrawingRequest req, Authentication auth) {
        return canvas.create(userId(auth), req.title());
    }

    @GetMapping
    public List<DrawingSummary> list(Authentication auth) {
        return canvas.listMine(userId(auth));
    }

    @GetMapping("/{id}")
    public DrawingDetails get(@PathVariable UUID id, Authentication auth) {
        return canvas.get(id, userId(auth));
    }

    @PatchMapping("/{id}")
    public DrawingSummary update(@PathVariable UUID id, @RequestBody UpdateDrawingRequest req,
            Authentication auth) {
        return canvas.update(id, userId(auth), req);

    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id, Authentication auth) {
        canvas.delete(id, userId(auth));
    }

    private UUID userId(Authentication auth) {
        return UUID.fromString(auth.getName());
    }

}
