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
        this.baseUrl = baseUrl;
        this.resendApiKey = resendApiKey;
        this.fromAddress = fromAddress;
        this.discordWebhook = discordWebhook;
        this.mailerUrl = mailerUrl;
        this.mailerSecret = mailerSecret;
    }

    public void sendVerificationEmail(String email, String rawToken) {
        latestVerificationTokens.put(email.toLowerCase(), rawToken);
        String verifyUrl = baseUrl + "/verify-email?token=" + rawToken;
        log.info("----------------------------------------------------------------");
        log.info("Sending Email Verification to: {}", email);
        log.info("Verification URL: {}", verifyUrl);
        log.info("Verification Token: {}", rawToken);
        log.info("----------------------------------------------------------------");
    }

    public void sendPasswordResetEmail(String email, String rawToken) {
        latestResetTokens.put(email.toLowerCase(), rawToken);
        String resetUrl = baseUrl + "/reset-password?token=" + rawToken;
        log.info("----------------------------------------------------------------");
        log.info("Sending Password Reset to: {}", email);
        log.info("Reset URL: {}", resetUrl);
        log.info("Reset Token: {}", rawToken);
        log.info("----------------------------------------------------------------");
        sendResetViaMailer(email, resetUrl);
    }

    private void sendResetViaMailer(String email, String resetUrl) {
        String manual = "**LOCKIN password reset**\nTo: " + email
                + "\nLink (expires in 1h):\n<" + resetUrl + ">";
        if (mailerUrl == null || mailerUrl.isBlank() || mailerSecret == null || mailerSecret.isBlank()) {
            notifyAdmin(manual + "\nMailer not set up, send it manually.");
            return;
        }
        String body = "{\"secret\":" + json(mailerSecret)
                + ",\"email\":" + json(email)
                + ",\"link\":" + json(resetUrl) + "}";
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(mailerUrl))
                    .timeout(Duration.ofSeconds(20))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            mailerHttp.sendAsync(req, HttpResponse.BodyHandlers.ofString())
                    .thenAccept(res -> {
                        if (res.statusCode() < 300 && res.body() != null && res.body().contains("\"status\":200")) {
                            log.info("Reset email sent to {}", email);
                            notifyAdmin("**LOCKIN password reset** emailed automatically to " + email);
                        } else {
                            log.warn("Reset mailer failed ({}): {}", res.statusCode(), res.body());
                            notifyAdmin(manual + "\nMailer failed, send it manually.");
                        }
                    })
                    .exceptionally(e -> {
                        log.warn("Reset mailer failed: {}", e.toString());
                        notifyAdmin(manual + "\nMailer failed, send it manually.");
                        return null;
                    });
        } catch (Exception e) {
            log.warn("Reset mailer failed: {}", e.toString());
            notifyAdmin(manual + "\nMailer failed, send it manually.");
        }
    }

    public void sendLoginLinkEmail(String email, String rawToken) {
        String url = baseUrl + "/?login=" + rawToken;
        if (resendApiKey == null || resendApiKey.isBlank()) {
            // Local dev: no email provider configured, print the link instead.
            log.info("----------------------------------------------------------------");
            log.info("Sign-in link for {} (no email provider set): {}", email, url);
            log.info("----------------------------------------------------------------");
            return;
        }
        String html = "<p>Tap the button to sign in to LOCKIN. The link works once and expires in 15 minutes.</p>"
                + "<p><a href=\"" + url + "\" style=\"display:inline-block;padding:12px 20px;background:#059669;"
                + "color:#ffffff;border-radius:10px;text-decoration:none;font-weight:600\">Sign in to LOCKIN</a></p>"
                + "<p style=\"color:#71717a;font-size:12px\">If you did not ask for this, ignore this email.</p>";
        String body = "{\"from\":" + json(fromAddress)
                + ",\"to\":[" + json(email) + "]"
                + ",\"subject\":" + json("Your LOCKIN sign-in link")
                + ",\"html\":" + json(html) + "}";
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.resend.com/emails"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + resendApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() >= 300) {
                log.warn("Resend rejected the sign-in email ({}): {}", res.statusCode(), res.body());
            }
        } catch (Exception e) {
            log.warn("Could not send the sign-in email: {}", e.toString());
        }
    }

    private void notifyAdmin(String text) {
        if (discordWebhook == null || discordWebhook.isBlank()) return;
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
