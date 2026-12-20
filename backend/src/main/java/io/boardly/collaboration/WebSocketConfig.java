package io.boardly.collaboration;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketTransportRegistration;

import io.boardly.user.internal.JwtTokenProvider;
import io.jsonwebtoken.JwtException;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    // private final JwtTokenProvider jwtService;
    // private final UserDetailsService userDetailsService;

    // private final AuthChannelInterceptor authInterceptor;

    // public WebSocketConfig(JwtTokenProvider jwtService, UserDetailsService
    // userDetailsService) {
    // this.jwtService = jwtService;
    // this.userDetailsService = userDetailsService;
    // }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOrigins("http://localhost:5173")
                .withSockJS();
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue");
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    // @Override
    // public void configureClientInboundChannel(ChannelRegistration registration) {
    // registration.interceptors(authInterceptor);
    // }

    @Override
    public void configureWebSocketTransport(WebSocketTransportRegistration registery) {
        registery.setMessageSizeLimit(512 * 1024);
        registery.setSendBufferSizeLimit(1024 * 1024);
        registery.setSendTimeLimit(20 * 1000);
    }

    // @Override
    // public void configureClientInboundChannel(ChannelRegistration registration) {
    // registration.interceptors(new ChannelInterceptor() {
    // @Override
    // public Message<?> preSend(Message<?> message, MessageChannel channel) {
    // StompHeaderAccessor acc = MessageHeaderAccessor.getAccessor(message,
    // StompHeaderAccessor.class);

    // if (acc != null && StompCommand.CONNECT.equals(acc.getCommand())) {
    // String auth = acc.getFirstNativeHeader("Authorization");
    // if (auth == null || !auth.startsWith("Bearer ")) {
    // throw new MessagingException("Missing Token");
    // }

    // String token = auth.substring(7);
    // try {
    // String username = jwtService.extractUsername(token);
    // if (username == null) {
    // throw new MessagingException("Invalid Token");
    // }

    // UserDetails userDetails = userDetailsService.loadUserByUsername(username);
    // if (!jwtService.validateToken(token, userDetails)) {
    // throw new MessagingException("Invalid Token");
    // }

    // UsernamePasswordAuthenticationToken authentication = new
    // UsernamePasswordAuthenticationToken(
    // userDetails, null, userDetails.getAuthorities());
    // acc.setUser(authentication);
    // } catch (JwtException | IllegalArgumentException | UsernameNotFoundException
    // e) {
    // throw new MessagingException("Invalid Token", e);
    // }
    // }

    // return message;
    // }
    // });
    // }

}
