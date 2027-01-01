package com.lockin.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Sends LOCKIN's transactional emails (verification, password reset, sign-in link).
 * Provider order: the Apps Script mailer, then Resend, then logging the link (local dev).
 * Every failure posts the link to the admin Discord channel so it can be sent by hand.
 */
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final String baseUrl;
    private final String resendApiKey;
    private final String fromAddress;
    private final String discordWebhook;
    private final String mailerUrl;
    private final String mailerSecret;
    // Apps Script answers a POST with a redirect, so this client follows them.
    private final HttpClient mailerHttp = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    // Cache for testing & development verification
    private final ConcurrentHashMap<String, String> latestVerificationTokens = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, String> latestResetTokens = new ConcurrentHashMap<>();

    public EmailService(
            @Value("${app.frontend.url:http://localhost:5173}") String baseUrl,
            @Value("${app.email.resend-api-key:}") String resendApiKey,
            @Value("${app.email.from:LOCKIN <onboarding@resend.dev>}") String fromAddress,
            @Value("${app.notify.discord-webhook:}") String discordWebhook,
            @Value("${app.email.reset-mailer-url:}") String mailerUrl,
            @Value("${app.email.reset-mailer-secret:}") String mailerSecret
    ) {
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        this.resendApiKey = resendApiKey;
        this.fromAddress = fromAddress;
        this.discordWebhook = discordWebhook;
        this.mailerUrl = mailerUrl;
        this.mailerSecret = mailerSecret;
    }

    public void sendVerificationEmail(String email, String rawToken) {
        latestVerificationTokens.put(email.toLowerCase(), rawToken);
        String link = baseUrl + "/verify-email?token=" + rawToken;
        deliver(email, EmailTemplates.verifyEmail(link), link, "email verification");
    }

    public void sendPasswordResetEmail(String email, String rawToken) {
        latestResetTokens.put(email.toLowerCase(), rawToken);
        String link = baseUrl + "/reset-password?token=" + rawToken;
        deliver(email, EmailTemplates.passwordReset(link), link, "password reset");
    }

    /** Tells an inactive user their account will be deleted on the given day unless they sign in. */
    public void sendDeletionNotice(String email, java.time.Instant deleteOn) {
        String date = java.time.format.DateTimeFormatter.ofPattern("d MMMM yyyy", java.util.Locale.ENGLISH)
                .withZone(java.time.ZoneId.of("Africa/Lagos"))
                .format(deleteOn);
        deliver(email, EmailTemplates.deletionNotice(baseUrl, date), baseUrl, "deletion notice");
    }

    public void sendLoginLinkEmail(String email, String rawToken) {
        String link = baseUrl + "/?login=" + rawToken;
        deliver(email, EmailTemplates.loginLink(link), link, "sign-in link");
    }

    private void deliver(String to, EmailTemplates.Email mail, String link, String kind) {
        if (notBlank(mailerUrl) && notBlank(mailerSecret)) {
            sendViaMailer(to, mail, link, kind);
        } else if (notBlank(resendApiKey)) {
            sendViaResend(to, mail, link, kind);
        } else {
            // Local dev: no provider configured, print the link instead.
            log.info("----------------------------------------------------------------");
            log.info("{} for {} (no email provider set): {}", kind, to, link);
            log.info("----------------------------------------------------------------");
            notifyAdmin(manualNotice(kind, to, link, "No email provider is set up"));
        }
    }

    private void sendViaMailer(String to, EmailTemplates.Email mail, String link, String kind) {
        String body = "{\"secret\":" + json(mailerSecret)
                + ",\"to\":" + json(to)
                + ",\"subject\":" + json(mail.subject())
                + ",\"html\":" + json(mail.html())
                + ",\"text\":" + json(mail.text())
                + ",\"link\":" + json(link) + "}";
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(mailerUrl))
                    .timeout(Duration.ofSeconds(20))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            mailerHttp.sendAsync(req, HttpResponse.BodyHandlers.ofString())
                    .thenAccept(res -> {
                        String resBody = res.body() == null ? "" : res.body();
                        if (res.statusCode() < 300 && resBody.contains("\"status\":200")) {
                            sent(kind, to);
                        } else {
                            failed(kind, to, link, "Mailer said " + res.statusCode() + " " + resBody);
                        }
                    })
                    .exceptionally(e -> {
                        failed(kind, to, link, "Mailer error " + e);
                        return null;
                    });
        } catch (Exception e) {
            failed(kind, to, link, "Mailer error " + e);
        }
    }

    private void sendViaResend(String to, EmailTemplates.Email mail, String link, String kind) {
        String body = "{\"from\":" + json(fromAddress)
                + ",\"to\":[" + json(to) + "]"
                + ",\"subject\":" + json(mail.subject())
                + ",\"html\":" + json(mail.html())
                + ",\"text\":" + json(mail.text()) + "}";
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.resend.com/emails"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + resendApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            http.sendAsync(req, HttpResponse.BodyHandlers.ofString())
                    .thenAccept(res -> {
                        if (res.statusCode() < 300) {
                            sent(kind, to);
                        } else {
                            failed(kind, to, link, "Resend said " + res.statusCode() + " " + res.body());
                        }
                    })
                    .exceptionally(e -> {
                        failed(kind, to, link, "Resend error " + e);
                        return null;
                    });
        } catch (Exception e) {
            failed(kind, to, link, "Resend error " + e);
        }
    }

    private void sent(String kind, String to) {
        log.info("Sent {} email to {}", kind, to);
        notifyAdmin("**LOCKIN** " + kind + " email sent to " + to);
    }

    private void failed(String kind, String to, String link, String reason) {
        log.warn("Could not send {} email to {}: {}", kind, to, reason);
        notifyAdmin(manualNotice(kind, to, link, "Sending failed"));
    }

    private static String manualNotice(String kind, String to, String link, String reason) {
        return "**LOCKIN " + kind + "** for " + to
                + "\n" + reason + ". Send this link to that address only:\n<" + link + ">";
    }

    private void notifyAdmin(String text) {
        if (!notBlank(discordWebhook)) return;
        String body = "{\"content\":" + json(text)
                + ",\"allowed_mentions\":{\"parse\":[]}}";
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(discordWebhook))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            http.sendAsync(req, HttpResponse.BodyHandlers.ofString())
                    .thenAccept(res -> {
                        if (res.statusCode() >= 300) {
                            log.warn("Discord notify rejected ({}): {}", res.statusCode(), res.body());
                        }
                    })
                    .exceptionally(e -> {
                        log.warn("Discord notify failed: {}", e.toString());
                        return null;
                    });
        } catch (Exception e) {
            log.warn("Discord notify failed: {}", e.toString());
        }
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private static String json(String value) {
        StringBuilder sb = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
                }
            }
        }
        return sb.append('"').toString();
    }

    public String getLatestVerificationToken(String email) {
        return latestVerificationTokens.get(email.toLowerCase());
    }

    public String getLatestResetToken(String email) {
        return latestResetTokens.get(email.toLowerCase());
    }
}
