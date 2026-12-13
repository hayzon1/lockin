package com.lockin.service;

import com.lockin.dto.CreateTokenRequest;
import com.lockin.dto.TokenResponse;
import com.lockin.entity.PersonalAccessTokenEntity;
import com.lockin.entity.UserEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.PersonalAccessTokenRepository;
import com.lockin.repository.UserRepository;
import com.lockin.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class PersonalAccessTokenServiceTest {

    private PersonalAccessTokenRepository tokenRepository;
    private UserRepository userRepository;
    private PersonalAccessTokenService service;
    private UserEntity user;
    private UserPrincipal principal;

    @BeforeEach
    void setUp() {
        tokenRepository = mock(PersonalAccessTokenRepository.class);
        userRepository = mock(UserRepository.class);
        service = new PersonalAccessTokenService(tokenRepository, userRepository);
        user = new UserEntity("pat@example.com", "hash");
        user.setId(UUID.randomUUID());
        principal = UserPrincipal.create(user);
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(tokenRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void createReturnsRawTokenOnceAndStoresOnlyHash() {
        TokenResponse response = service.createToken(principal,
                new CreateTokenRequest("Muse connector", List.of("read", "checkin")));

        assertTrue(response.getToken().startsWith("lockin_pat_"));
        assertEquals(List.of("read", "checkin"), response.getScopes());
        var captor = org.mockito.ArgumentCaptor.forClass(PersonalAccessTokenEntity.class);
        verify(tokenRepository).save(captor.capture());
        assertNotEquals(response.getToken(), captor.getValue().getTokenHash());
        assertEquals(PersonalAccessTokenService.hashToken(response.getToken()),
                captor.getValue().getTokenHash());
    }

    @Test
    void createDefaultsToReadScopeAndRejectsUnknownScopes() {
        TokenResponse response = service.createToken(principal,
                new CreateTokenRequest("readonly", null));
        assertEquals(List.of("read"), response.getScopes());

        assertThrows(AppException.class, () -> service.createToken(principal,
                new CreateTokenRequest("bad", List.of("admin"))));
    }

    @Test
    void authenticateAcceptsValidTokenAndRejectsRevokedOrUnknown() {
        String raw = "lockin_pat_testtokenvalue";
        PersonalAccessTokenEntity entity = new PersonalAccessTokenEntity(
                user, "Muse", PersonalAccessTokenService.hashToken(raw), List.of("read"));
        when(tokenRepository.findByTokenHash(PersonalAccessTokenService.hashToken(raw)))
                .thenReturn(Optional.of(entity));

        var authenticated = service.authenticate(raw);
        assertTrue(authenticated.isPresent());
        assertEquals(user.getId(), authenticated.get().principal().getId());
        assertEquals(List.of("read"), authenticated.get().scopes());
        assertNotNull(entity.getLastUsedAt());

        entity.setRevokedAt(java.time.Instant.now());
        assertTrue(service.authenticate(raw).isEmpty());
        assertTrue(service.authenticate("not-a-pat").isEmpty());
    }

    @Test
    void revokeOnlyOwnToken() {
        UUID tokenId = UUID.randomUUID();
        when(tokenRepository.findByIdAndUserId(tokenId, user.getId())).thenReturn(Optional.empty());
        assertThrows(AppException.class, () -> service.revokeToken(principal, tokenId));
    }
}
