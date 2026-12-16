package io.boardly.canvas;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import io.boardly.canvas.internal.DrawingEntity;
import io.boardly.canvas.internal.DrawingRepository;
import io.boardly.canvas.internal.ElementDto;

@Service
public class CanvasService {

    private final DrawingRepository repo;

    public CanvasService(DrawingRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public List<ElementDto> loadElements(UUID drawingId) {
        return repo.findById(drawingId).orElseThrow().getElements();
    }

    @Transactional
    public void saveElements(UUID drawingId, List<ElementDto> elements) {
        DrawingEntity drawingEntity = repo.findById(drawingId).orElseThrow();
        drawingEntity.replaceElements(elements);
    }

    @Transactional(readOnly = true)
    public boolean canAccess(UUID drawingId, String userId) {
        return repo.findById(drawingId).map(d -> d.isPublic() || d.getOwnerId().equals(UUID.fromString(userId)))
                .orElse(false);
    }

}
