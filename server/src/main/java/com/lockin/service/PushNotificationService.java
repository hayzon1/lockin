package com.lockin.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lockin.dto.PushConfigDto;
import com.lockin.dto.PushSubscribeRequest;
import com.lockin.entity.PushSubscriptionEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.PushSubscriptionRepository;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.Security;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Stores phone subscriptions and sends push notifications to them. */
@Service
public class PushNotificationService {

    private static final Logger log = LoggerFactory.getLogger(PushNotificationService.class);

    private final String publicKey;
    private final PushSubscriptionRepository subscriptions;
    private final ObjectMapper objectMapper;
    private final PushService pushService;

    public PushNotificationService(
            @Value("${app.push.vapid-public-key:}") String publicKey,
            @Value("${app.push.vapid-private-key:}") String privateKey,
            @Value("${app.push.vapid-subject:mailto:admin@lockin.app}") String subject,
            PushSubscriptionRepository subscriptions,
            ObjectMapper objectMapper
    ) {
        this.publicKey = publicKey != null ? publicKey.trim() : "";
        this.subscriptions = subscriptions;
        this.objectMapper = objectMapper;

        PushService service = null;
        if (!this.publicKey.isBlank() && privateKey != null && !privateKey.isBlank()) {
            try {
                if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
                    Security.addProvider(new BouncyCastleProvider());
                }
                service = new PushService(this.publicKey, privateKey.trim(), subject);
            } catch (Exception ex) {
                log.warn("Push notifications are off, the VAPID keys could not be loaded: {}", ex.getMessage());
            }
        } else {
            log.info("Push notifications are off: set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to turn them on");
        }
        this.pushService = service;
    }

    public boolean isEnabled() {
        return pushService != null;
    }

    public PushConfigDto config() {
        return new PushConfigDto(isEnabled(), isEnabled() ? publicKey : "");
    }

    @Transactional
    public void subscribe(UUID userId, PushSubscribeRequest req, String userAgent) {
        PushSubscriptionEntity entity = subscriptions.findByEndpoint(req.endpoint()).orElseGet(PushSubscriptionEntity::new);
        entity.setUserId(userId); // a phone moves to whoever logged in last
        entity.setEndpoint(req.endpoint());
        entity.setP256dh(req.keys().p256dh());
        entity.setAuth(req.keys().auth());
        entity.setUserAgent(userAgent != null && userAgent.length() > 300 ? userAgent.substring(0, 300) : userAgent);
        subscriptions.save(entity);
    }

    @Transactional
    public void unsubscribe(UUID userId, String endpoint) {
        subscriptions.deleteByEndpointAndUserId(endpoint, userId);
    }

    public boolean hasDevice(UUID userId) {
        return subscriptions.countByUserId(userId) > 0;
    }

    /** Sends one notification to every phone of the user. Returns how many were delivered to the push service. */
    public int sendToUser(UUID userId, String title, String body, String url) {
        return sendToUser(userId, title, body, url, "lockin-reminder");
    }

    /** The tag decides which notifications replace each other on the phone. */
    public int sendToUser(UUID userId, String title, String body, String url, String tag) {
        if (!isEnabled()) throw new AppException("Notifications are not set up on the server yet", HttpStatus.SERVICE_UNAVAILABLE);
        List<PushSubscriptionEntity> subs = subscriptions.findByUserId(userId);
        int sent = 0;
        for (PushSubscriptionEntity sub : subs) {
            try {
                String payload = objectMapper.writeValueAsString(Map.of(
                        "title", title, "body", body, "url", url == null ? "/" : url, "tag", tag));
                Notification n = new Notification(sub.getEndpoint(), sub.getP256dh(), sub.getAuth(),
                        payload.getBytes(StandardCharsets.UTF_8));
                int status = pushService.send(n).getStatusLine().getStatusCode();
                if (status == 404 || status == 410) {
                    // The phone removed the subscription. Forget it.
                    subscriptions.delete(sub);
                } else if (status >= 200 && status < 300) {
                    sent++;
                } else {
                    log.warn("Push service answered HTTP {} for a subscription of user {}", status, userId);
                }
            } catch (Exception ex) {
                log.warn("Could not send a push notification: {}", ex.getMessage());
            }
        }
        return sent;
    }
}
