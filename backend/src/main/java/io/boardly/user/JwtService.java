package io.boardly.user;

import org.springframework.security.core.Authentication;

/** Public user module contract for authenticating a bearer JWT. */
public interface JwtService {
    Authentication authenticate(String token);
}
