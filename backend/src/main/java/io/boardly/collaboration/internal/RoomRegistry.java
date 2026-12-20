package io.boardly.collaboration.internal;

import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;

import java.security.Principal;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

@Component
public class RoomRegistry {
    public record SessionInfo(String sessionId, String userId) { }
    public record PresenceUpdate(String type, String roomId, Set<SessionInfo> sessions) { }

    private final ConcurrentHashMap<String, Set<SessionInfo>> rooms = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, String> sessionRooms = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, ReentrantLock> roomLocks = new ConcurrentHashMap<>();
    private final SimpMessagingTemplate messaging;

    public RoomRegistry(SimpMessagingTemplate messaging) { this.messaging = messaging; }

    @EventListener
    public void onConnected(SessionConnectedEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        Object roomId = accessor.getSessionAttributes() == null ? null : accessor.getSessionAttributes().get("roomId");
        if (roomId != null && accessor.getSessionId() != null && accessor.getUser() != null) {
            join(roomId.toString(), new SessionInfo(accessor.getSessionId(), accessor.getUser().getName()));
        }
    }

    @EventListener
    public void onSubscribe(SessionSubscribeEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String destination = accessor.getDestination();
        if (destination == null || !destination.startsWith("/topic/room/")) return;
        String[] parts = destination.split("/");
        if (parts.length < 4) return;
        String roomId = parts[3];
        if (roomId.equals("cursor")) return;
        Principal user = accessor.getUser();
        String sessionId = accessor.getSessionId();
        if (user != null && sessionId != null) join(roomId, new SessionInfo(sessionId, user.getName()));
    }

    @EventListener
    public void onDisconnected(SessionDisconnectEvent event) {
        String sessionId = StompHeaderAccessor.wrap(event.getMessage()).getSessionId();
        String roomId = sessionRooms.remove(sessionId);
        if (roomId == null) return;
        Set<SessionInfo> sessions = rooms.get(roomId);
        if (sessions != null) {
            sessions.removeIf(session -> session.sessionId().equals(sessionId));
            publish(roomId, "LEAVE", sessions);
            if (sessions.isEmpty()) rooms.remove(roomId, sessions);
        }
    }

    public void join(String roomId, SessionInfo session) {
        String previousRoom = sessionRooms.put(session.sessionId(), roomId);
        if (previousRoom != null && !previousRoom.equals(roomId)) leave(previousRoom, session.sessionId());
        ReentrantLock lock = roomLocks.computeIfAbsent(roomId, ignored -> new ReentrantLock());
        lock.lock();
        try {
            Set<SessionInfo> sessions = rooms.computeIfAbsent(roomId, ignored -> ConcurrentHashMap.newKeySet());
            if (sessions.add(session)) publish(roomId, "JOIN", sessions);
        } finally { lock.unlock(); }
    }

    public Set<SessionInfo> sessions(String roomId) {
        return Set.copyOf(rooms.getOrDefault(roomId, Set.of()));
    }

    private void leave(String roomId, String sessionId) {
        ReentrantLock lock = roomLocks.computeIfAbsent(roomId, ignored -> new ReentrantLock());
        lock.lock();
        try {
            Set<SessionInfo> sessions = rooms.get(roomId);
            if (sessions != null) {
                sessions.removeIf(session -> session.sessionId().equals(sessionId));
                publish(roomId, "LEAVE", sessions);
            }
        } finally { lock.unlock(); }
    }

    private void publish(String roomId, String type, Set<SessionInfo> sessions) {
        messaging.convertAndSend("/topic/room/" + roomId + "/presence",
                new PresenceUpdate(type, roomId, Set.copyOf(sessions)));
    }
}
