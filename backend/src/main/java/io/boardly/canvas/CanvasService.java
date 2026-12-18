package io.boardly.canvas;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import io.boardly.canvas.dto.DrawingDetails;
import io.boardly.canvas.dto.DrawingSummary;
import io.boardly.canvas.dto.UpdateDrawingRequest;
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

    @Transactional
    public DrawingSummary create(UUID ownerId, String title) {
        return toSummary(repo.save(new DrawingEntity(title, ownerId)));
    }

    @Transactional(readOnly = true)
    public List<DrawingSummary> listMine(UUID ownerId) {
        return repo.findByOwnerIdOrderByUpdatedAtDesc(ownerId).stream().map(this::toSummary).toList();
    }

    @Transactional(readOnly = true)
    public DrawingDetails get(UUID id, UUID ownerId) {
        DrawingEntity d = find(id);
        if (!d.isPublic() && !d.getOwnerId().equals(ownerId))
            throw forbidden();
        return new DrawingDetails(d.getId(), d.getTitle(), d.isPublic(),
                d.getElements(), d.getAppState(), d.getUpdatedAt());
    }

    @Transactional
    public DrawingSummary update(UUID id, UUID userId, UpdateDrawingRequest req) {
        DrawingEntity d = find(id);
        if (!d.getOwnerId().equals(userId))
            throw forbidden();
        if (req.title() != null && !req.title().isBlank())
            d.rename(req.title());
        if (req.isPublic() != null)
            d.makePublic(req.isPublic());
        if (req.elements() != null)
            d.replaceElements(req.elements());

        return toSummary(d);
    }

    @Transactional
    public void delete(UUID id, UUID ownerId) {
        DrawingEntity d = find(id);
        if (!d.getOwnerId().equals(ownerId))
            throw forbidden();
        repo.delete(d);
    }

    private DrawingEntity find(UUID id) {
        return repo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Drawing not found"));
    }

    private ResponseStatusException forbidden() {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed");
    }

    private DrawingSummary toSummary(DrawingEntity d) {
        return new DrawingSummary(d.getId(), d.getTitle(), d.isPublic(), d.getUpdatedAt());
    }

}
