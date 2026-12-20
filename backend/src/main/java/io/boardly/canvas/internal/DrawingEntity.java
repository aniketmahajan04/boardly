package io.boardly.canvas.internal;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.boardly.canvas.ElementDto;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.NonNull;

@Entity
@Table(name = "drawings")
public class DrawingEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "owner_id", nullable = false, updatable = false)
    private UUID ownerId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "elements", nullable = false, columnDefinition = "jsonb")
    private List<ElementDto> elements = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "app_state", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> appState = new HashMap<>();

    @Column(name = "is_public", nullable = false)
    private boolean isPublic;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected DrawingEntity() {
    }

    public DrawingEntity(@NonNull String title, @NonNull UUID ownerId) {
        this.title = title;
        this.ownerId = ownerId;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null)
            createdAt = now;
        if (updatedAt == null)
            updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public void rename(@NonNull String title) {
        this.title = title;
    }

    public void replaceElements(@NonNull List<ElementDto> elements) {
        List<ElementDto> copy = new ArrayList<>(elements);
        this.elements.clear();
        this.elements.addAll(copy);
    }

    public void updateAppState(@NonNull Map<String, Object> appState) {
        Map<String, Object> copy = new HashMap<>(appState);
        this.appState.clear();
        this.appState.putAll(copy);
    }

    public void makePublic(boolean isPublic) {
        this.isPublic = isPublic;
    }

    public UUID getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public UUID getOwnerId() {
        return ownerId;
    }

    public List<ElementDto> getElements() {
        return elements;
    }

    public Map<String, Object> getAppState() {
        return appState;
    }

    public boolean isPublic() {
        return isPublic;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

}
