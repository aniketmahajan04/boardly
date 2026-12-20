package io.boardly.collaboration;

import io.boardly.canvas.CanvasService;
import io.boardly.canvas.ElementDto;
import io.boardly.collaboration.internal.LwwMergeService;
import io.boardly.collaboration.internal.RoomRegistry;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

@Controller
public class StompController {
    public record CursorUpdate(String userId, Object cursor) {
    }

    public record InitialScene(String roomId, List<ElementDto> elements) {
    }

    private final CanvasService canvasService;
    private final LwwMergeService mergeService;
    private final SimpMessagingTemplate messaging;
    private final RoomRegistry roomRegistry;

    public StompController(CanvasService canvasService, LwwMergeService mergeService,
            SimpMessagingTemplate messaging, RoomRegistry roomRegistry) {
        this.canvasService = canvasService;
        this.mergeService = mergeService;
        this.messaging = messaging;
        this.roomRegistry = roomRegistry;
    }

    @MessageMapping("/room/{roomId}/op")
    public void operation(@DestinationVariable String roomId, List<ElementDto> operation, Principal principal) {
        UUID drawingId = authorizedDrawing(roomId, principal);
        List<ElementDto> winners = mergeService.merge(roomId, operation);
        canvasService.scheduleSave(drawingId, mergeService.snapshot(roomId));
        messaging.convertAndSend("/topic/room/" + roomId, winners);
    }

    @MessageMapping("/room/{roomId}/cursor")
    public void cursor(@DestinationVariable String roomId, Object cursor, Principal principal) {
        authorizedDrawing(roomId, principal);
        messaging.convertAndSend("/topic/room/" + roomId + "/cursor",
                new CursorUpdate(principal.getName(), cursor));
    }

    @MessageMapping("/room/{roomId}/init")
    public void initialize(@DestinationVariable String roomId, @Header("simpSessionId") String sessionId,
            Principal principal) {
        UUID drawingId = authorizedDrawing(roomId, principal);
        List<ElementDto> state = mergeService.initialize(roomId, canvasService.loadElements(drawingId));
        roomRegistry.join(roomId, new RoomRegistry.SessionInfo(sessionId, principal.getName()));
        messaging.convertAndSendToUser(principal.getName(), "/queue/room/" + roomId + "/init",
                new InitialScene(roomId, state));
    }

    private UUID authorizedDrawing(String roomId, Principal principal) {
        if (principal == null)
            throw new org.springframework.messaging.MessagingException("Authentication required");
        UUID drawingId;
        try {
            drawingId = UUID.fromString(roomId);
        } catch (IllegalArgumentException exception) {
            throw new org.springframework.messaging.MessagingException("Invalid room id", exception);
        }
        if (!canvasService.canAccess(drawingId, principal.getName())) {
            throw new org.springframework.messaging.MessagingException("Drawing access denied");
        }
        return drawingId;
    }
}
