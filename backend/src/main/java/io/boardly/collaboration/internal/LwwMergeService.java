package io.boardly.collaboration.internal;

import io.boardly.canvas.ElementDto;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

@Service
public class LwwMergeService {
    private static final class RoomState {
        final ReentrantLock lock = new ReentrantLock();
        final Map<String, ElementDto> elements = new HashMap<>();
    }

    private final ConcurrentHashMap<String, RoomState> rooms = new ConcurrentHashMap<>();

    public List<ElementDto> merge(String roomId, List<ElementDto> incoming) {
        RoomState state = rooms.computeIfAbsent(roomId, ignored -> new RoomState());
        state.lock.lock();
        try {
            List<ElementDto> winners = new ArrayList<>();
            for (ElementDto candidate : incoming) {
                ElementDto current = state.elements.get(candidate.id());
                ElementDto winner = candidate;
                if (current != null && !candidate.deleted() && !wins(candidate, current)) {
                    winner = current;
                } else if (candidate.deleted()) {
                    winner = new ElementDto(candidate.id(), candidate.type(), candidate.x(), candidate.y(),
                            candidate.w(), candidate.h(), candidate.points(), candidate.text(), candidate.style(),
                            Math.max(candidate.version(), current == null ? candidate.version() : current.version() + 1),
                            Math.max(candidate.updatedAt(), System.currentTimeMillis()), true);
                }
                state.elements.put(winner.id(), winner);
                winners.add(winner);
            }
            return List.copyOf(winners);
        } finally {
            state.lock.unlock();
        }
    }

    public List<ElementDto> initialize(String roomId, List<ElementDto> initial) {
        RoomState state = rooms.computeIfAbsent(roomId, ignored -> new RoomState());
        state.lock.lock();
        try {
            if (state.elements.isEmpty() && initial != null) {
                for (ElementDto element : initial) state.elements.put(element.id(), element);
            }
            return List.copyOf(state.elements.values());
        } finally {
            state.lock.unlock();
        }
    }

    public List<ElementDto> snapshot(String roomId) {
        RoomState state = rooms.get(roomId);
        if (state == null) return List.of();
        state.lock.lock();
        try { return List.copyOf(state.elements.values()); }
        finally { state.lock.unlock(); }
    }

    private boolean wins(ElementDto incoming, ElementDto existing) {
        return incoming.version() > existing.version()
                || (incoming.version() == existing.version() && incoming.updatedAt() > existing.updatedAt());
    }
}
