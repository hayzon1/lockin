package com.lockin.security;

import com.lockin.service.PersonalAccessTokenService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/**
 * Authenticates personal access tokens (Authorization: Bearer lockin_pat_...).
 *
 * Runs after JwtAuthFilter so a token presented by a connector wins over any
 * session cookie. Tokens are deliberately confined to /api/v1/connector/**:
 * a leaked connector token cannot reach account, token-management or admin APIs.
 * Scopes are exposed as SCOPE_read / SCOPE_checkin authorities.
 */
@Component
public class PersonalAccessTokenAuthFilter extends OncePerRequestFilter {

    private final PersonalAccessTokenService tokenService;

    public PersonalAccessTokenAuthFilter(PersonalAccessTokenService tokenService) {
        this.tokenService = tokenService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        String prefix = "Bearer " + PersonalAccessTokenService.TOKEN_PREFIX;
        if (header != null && header.startsWith(prefix)) {
            String rawToken = header.substring("Bearer ".length()).trim();
            var authenticated = tokenService.authenticate(rawToken);
            if (authenticated.isEmpty()) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json");
                response.getWriter().write("{\"success\":false,\"message\":\"Invalid or revoked token\"}");
                return;
            }
            if (!request.getRequestURI().startsWith("/api/v1/connector/")) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                response.setContentType("application/json");
                response.getWriter().write("{\"success\":false,\"message\":\"Personal access tokens may only access /api/v1/connector/**\"}");
                return;
            }
            var token = authenticated.get();
            List<GrantedAuthority> authorities = new ArrayList<>(token.principal().getAuthorities());
            token.scopes().forEach(scope -> authorities.add(new SimpleGrantedAuthority("SCOPE_" + scope)));
            UsernamePasswordAuthenticationToken auth =
                    new UsernamePasswordAuthenticationToken(token.principal(), null, authorities);
            auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(auth);
        }
        filterChain.doFilter(request, response);
    }
}
