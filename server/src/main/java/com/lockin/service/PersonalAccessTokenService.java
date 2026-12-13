package com.lockin.service;

import com.lockin.dto.CreateTokenRequest;
import com.lockin.dto.TokenResponse;
import com.lockin.entity.PersonalAccessTokenEntity;
import com.lockin.entity.UserEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.PersonalAccessTokenRepository;
import com.lockin.repository.UserRepository;
import com.lockin.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
public class PersonalAccessTokenService {

    public static final String TOKEN_PREFIX = "lockin_pat_";
    public static final Set<String> ALLOWED_SCOPES = Set.of("read", "checkin");

    private final PersonalAccessTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final SecureRandom secureRandom = new SecureRandom();

    public PersonalAccessTokenService(PersonalAccessTokenRepository tokenRepository,
                                      UserRepository userRepository) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
    }

    /** Result of a successful token authentication: who the token belongs to and what it may do. */
    public record AuthenticatedToken(UserPrincipal principal, List<String> scopes) {}

    @Transactional
    public TokenResponse createToken(UserPrincipal principal, CreateTokenRequest request) {
        List<String> scopes = normalizeScopes(request.getScopes());
        UserEntity user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new AppException("User not found", HttpStatus.NOT_FOUND));

        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        String rawToken = TOKEN_PREFIX + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        PersonalAccessTokenEntity saved = tokenRepository.save(
                new PersonalAccessTokenEntity(user, request.getName().trim(), hashToken(rawToken), scopes));
        return toResponse(saved, rawToken);
    }

    @Transactional(readOnly = true)
    public List<TokenResponse> listTokens(UserPrincipal principal) {
        return tokenRepository.findByUserIdOrderByCreatedAtDesc(principal.getId()).stream()
                .map(t -> toResponse(t, null))
                .toList();
    }

    @Transactional
    public void revokeToken(UserPrincipal principal, UUID tokenId) {
        PersonalAccessTokenEntity token = tokenRepository.findByIdAndUserId(tokenId, principal.getId())
                .orElseThrow(() -> new AppException("Token not found", HttpStatus.NOT_FOUND));
        if (!token.isRevoked()) {
            token.setRevokedAt(Instant.now());
            tokenRepository.save(token);
        }
    }

    /** Authenticates a raw personal access token. Empty when unknown or revoked. */
    @Transactional
    public Optional<AuthenticatedToken> authenticate(String rawToken) {
        if (rawToken == null || !rawToken.startsWith(TOKEN_PREFIX)) {
            return Optional.empty();
        }
        return tokenRepository.findByTokenHash(hashToken(rawToken.trim()))
                .filter(t -> !t.isRevoked())
                .map(t -> {
                    t.setLastUsedAt(Instant.now());
                    tokenRepository.save(t);
                    return new AuthenticatedToken(UserPrincipal.create(t.getUser()), t.getScopeList());
                });
    }

    static List<String> normalizeScopes(List<String> requested) {
        if (requested == null || requested.isEmpty()) {
            return List.of("read");
        }
        List<String> scopes = requested.stream()
                .map(s -> s == null ? "" : s.trim().toLowerCase(Locale.ROOT))
                .distinct()
                .toList();
        if (!ALLOWED_SCOPES.containsAll(scopes)) {
            throw new AppException("Scopes must be a subset of: read, checkin", HttpStatus.BAD_REQUEST);
        }
        return scopes;
    }

    static String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(rawToken.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 algorithm not found", e);
        }
    }

    private TokenResponse toResponse(PersonalAccessTokenEntity t, String rawToken) {
        return new TokenResponse(t.getId(), t.getName(), t.getScopeList(),
                t.getCreatedAt(), t.getLastUsedAt(), t.isRevoked(), rawToken);
    }
}
