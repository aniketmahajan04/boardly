package io.boardly.canvas;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.jayway.jsonpath.JsonPath;

import io.boardly.canvas.dto.DrawingSummary;
import io.boardly.user.AuthController;
import io.boardly.user.internal.JwtAuthenticationFilter;
import io.boardly.user.internal.JwtTokenProvider;
import io.boardly.user.internal.SecurityConfig;
import io.boardly.user.internal.UserEntity;
import io.boardly.user.internal.UserRepository;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.DispatcherType;

@WebMvcTest(controllers = { CanvasController.class, AuthController.class })
@Import({ SecurityConfig.class, JwtAuthenticationFilter.class, JwtTokenProvider.class })
class CanvasControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @MockitoBean
    private CanvasService canvasService;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void loginThenCreateDrawingReturnsCreated() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID drawingId = UUID.randomUUID();
        Instant now = Instant.now();

        UserEntity user = new UserEntity(
                userId,
                "alice",
                "alice@example.com",
                passwordEncoder.encode("secret123"),
                now);

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(canvasService.create(userId, "Architecture Diagram"))
                .thenReturn(new DrawingSummary(drawingId, "Architecture Diagram", false, now));

        String loginResponse = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"alice@example.com","password":"secret123"}
                        """))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        String token = JsonPath.read(loginResponse, "$.token");

        mockMvc.perform(post("/api/drawings")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title":"Architecture Diagram"}
                        """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(drawingId.toString()))
                .andExpect(jsonPath("$.title").value("Architecture Diagram"));

        verify(canvasService).create(userId, "Architecture Diagram");
    }

    @Test
    void createDrawingWithoutTokenReturnsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/drawings")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title":"Board"}
                        """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createDrawingWithMalformedTokenReturnsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/drawings")
                .header("Authorization", "Bearer not-a-valid-jwt")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title":"Board"}
                        """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createDrawingWithBlankTitleReturnsBadRequest() throws Exception {
        UUID userId = UUID.randomUUID();
        UserEntity user = new UserEntity(
                userId,
                "alice",
                "alice@example.com",
                passwordEncoder.encode("secret123"),
                Instant.now());

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        String loginResponse = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"alice@example.com","password":"secret123"}
                        """))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        String token = JsonPath.read(loginResponse, "$.token");

        mockMvc.perform(post("/api/drawings")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title":"   "}
                        """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createDrawingWithExpiredTokenReturnsUnauthorized() throws Exception {
        String expiredToken = Jwts.builder()
                .setSubject(UUID.randomUUID().toString())
                .setIssuedAt(Date.from(Instant.now().minusSeconds(3600)))
                .setExpiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode(jwtSecret)))
                .compact();

        mockMvc.perform(post("/api/drawings")
                .header("Authorization", "Bearer " + expiredToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title":"Board"}
                        """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createDrawingWithLegacyEmailSubjectTokenReturnsUnauthorized() throws Exception {
        UUID userId = UUID.randomUUID();
        UserEntity user = new UserEntity(
                userId,
                "alice",
                "alice@example.com",
                passwordEncoder.encode("secret123"),
                Instant.now());
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(user));

        String emailToken = Jwts.builder()
                .setSubject("alice@example.com")
                .setIssuedAt(new Date())
                .setExpiration(Date.from(Instant.now().plusSeconds(3600)))
                .signWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode(jwtSecret)))
                .compact();

        mockMvc.perform(post("/api/drawings")
                .header("Authorization", "Bearer " + emailToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title":"Board"}
                        """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void errorDispatchIsPermittedWithoutAuth() throws Exception {
        mockMvc.perform(get("/error").with(req -> {
            req.setDispatcherType(DispatcherType.ERROR);
            return req;
        })).andExpect(status().is(org.hamcrest.Matchers.not(403)));
    }

    @Test
    void listDrawingsReturnsUserDrawings() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID drawingId = UUID.randomUUID();
        Instant now = Instant.now();
        UserEntity user = new UserEntity(
                userId,
                "alice",
                "alice@example.com",
                passwordEncoder.encode("secret123"),
                now);

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(canvasService.listMine(userId))
                .thenReturn(List.of(new DrawingSummary(drawingId, "Existing", false, now)));

        String loginResponse = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"alice@example.com","password":"secret123"}
                        """))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        String token = JsonPath.read(loginResponse, "$.token");

        mockMvc.perform(get("/api/drawings")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(drawingId.toString()))
                .andExpect(jsonPath("$[0].title").value("Existing"));

        verify(canvasService).listMine(userId);
    }
}
