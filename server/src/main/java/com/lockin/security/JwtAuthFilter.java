package com.lockin.security;

import com.lockin.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Optional;
import java.util.UUID;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final CookieService cookieService;
    private final UserRepository userRepository;
    private final ActivityTracker activityTracker;

    public JwtAuthFilter(JwtService jwtService, CookieService cookieService, UserRepository userRepository,
                         ActivityTracker activityTracker) {
        this.jwtService = jwtService;
        this.cookieService = cookieService;
        this.userRepository = userRepository;
        this.activityTracker = activityTracker;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        try {
            String token = resolveToken(request);

            if (token != null && jwtService.validateToken(token)) {
                UUID userId = jwtService.extractUserId(token);
                userRepository.findById(userId).ifPresent(user -> {
                    UserPrincipal principal = UserPrincipal.create(user);
                    UsernamePasswordAuthenticationToken auth =
                            new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                    activityTracker.seen(user);
                });
            }
        } catch (Exception ignored) {
            // Unauthenticated request continues to filter chain
        }

        filterChain.doFilter(request, response);
    }

    private String resolveToken(HttpServletRequest request) {
        // Priority 1: HttpOnly Session Cookie
        Optional<String> cookieToken = cookieService.extractToken(request);
        if (cookieToken.isPresent()) {
            return cookieToken.get();
        }

        // Priority 2: Authorization Header (Bearer token)
        String authHeader = request.getHeader("Authorization");
        if (StringUtils.hasText(authHeader) && authHeader.startsWith("Bearer ")) {
            return authHeader.substring(7);
        }

        return null;
    }
}
