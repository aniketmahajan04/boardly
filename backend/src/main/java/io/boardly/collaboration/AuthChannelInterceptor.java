package io.boardly.collaboration;

import io.boardly.canvas.CanvasService;
import io.boardly.user.internal.JwtTokenProvider;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class AuthChannelInterceptor implements ChannelInterceptor {
    private final JwtTokenProvider jwtService;
    private final UserDetailsService userDetailsService;
    private final CanvasService canvasService;

    public AuthChannelInterceptor(JwtTokenProvider jwtService, UserDetailsService userDetailsService,
            CanvasService canvasService) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.canvasService = canvasService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) return message;

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            String header = accessor.getFirstNativeHeader("Authorization");
            if (header == null || !header.startsWith("Bearer ")) {
                throw new MessagingException("Missing bearer token");
            }
            String token = header.substring(7);
            try {
                String username = jwtService.extractUsername(token);
                UserDetails user = userDetailsService.loadUserByUsername(username);
                if (!jwtService.validateToken(token, user)) throw new MessagingException("Invalid token");
                Authentication auth = new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());
                String roomId = accessor.getFirstNativeHeader("roomId");
                if (roomId != null && !roomId.isBlank()) {
                    try {
                        if (!canvasService.canAccess(UUID.fromString(roomId), auth.getName())) {
                            throw new MessagingException("Drawing access denied");
                        }
                    } catch (IllegalArgumentException exception) {
                        throw new MessagingException("Invalid room id", exception);
                    }
                    if (accessor.getSessionAttributes() != null) {
                        accessor.getSessionAttributes().put("roomId", roomId);
                    }
                }
                accessor.setUser(auth);
                SecurityContextHolder.setContext(SecurityContextHolder.createEmptyContext());
                SecurityContextHolder.getContext().setAuthentication(auth);
            } catch (MessagingException exception) {
                SecurityContextHolder.clearContext();
                throw exception;
            } catch (RuntimeException exception) {
                SecurityContextHolder.clearContext();
                throw new MessagingException("Invalid bearer token", exception);
            }
        } else {
            SecurityContextHolder.setContext(SecurityContextHolder.createEmptyContext());
            if (accessor.getUser() instanceof Authentication authentication) {
                SecurityContextHolder.getContext().setAuthentication(authentication);
                if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
                    String destination = accessor.getDestination();
                    if (destination != null && destination.startsWith("/topic/room/")) {
                        String roomId = destination.substring("/topic/room/".length()).split("/")[0];
                        try {
                            if (!canvasService.canAccess(UUID.fromString(roomId), authentication.getName())) {
                                throw new MessagingException("Drawing access denied");
                            }
                        } catch (IllegalArgumentException exception) {
                            throw new MessagingException("Invalid room id", exception);
                        }
                    }
                }
            }
        }
        return message;
    }
}
