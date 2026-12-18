package io.boardly.canvas.internal;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface DrawingRepository extends JpaRepository<DrawingEntity, UUID> {

    List<DrawingEntity> findByOwnerIdOrderByUpdatedAtDesc(UUID ownerId);
}
