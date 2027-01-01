package com.lockin.service;

/**
 * Transactional email content for LOCKIN. Every email shares one layout so
 * they look the same whichever provider sends them.
 */
final class EmailTemplates {

    record Email(String subject, String html, String text) {}

    private EmailTemplates() {}

    static Email verifyEmail(String link) {
        return build(
                "Confirm your email for LOCKIN",
                "One tap to confirm your email. The link lasts 24 hours.",
                "Confirm your email",
                "Welcome to LOCKIN. Confirm this is your email address so you can sign in and keep your account safe.",
                "Confirm email",
                link,
                "This link expires in 24 hours. If you did not create a LOCKIN account, you can ignore this email.");
    }

    static Email passwordReset(String link) {
        return build(
                "Reset your LOCKIN password",
                "Choose a new password. The link lasts 1 hour.",
                "Reset your password",
                "We got a request to reset the password on your LOCKIN account. Tap the button below to choose a new one.",
                "Choose a new password",
                link,
                "This link works once and expires in 1 hour. If you did not ask for this, ignore this email. Your password will not change.");
    }

    static Email loginLink(String link) {
        return build(
                "Your LOCKIN sign-in link",
                "Your sign-in link. It works once and lasts 15 minutes.",
                "Sign in to LOCKIN",
                "Tap the button below to sign in. Open it on the same device you asked from.",
                "Sign in",
                link,
                "This link works once and expires in 15 minutes. If you did not ask for it, ignore this email. Nobody can sign in without it.");
    }

    static Email deletionNotice(String link, String date) {
        return build(
                "Your LOCKIN account will be deleted on " + date,
                "Sign in before " + date + " to keep it.",
                "We miss you",
                "We haven't seen you on LOCKIN in a while, so your account is set to be deleted on " + date
                        + ", along with its habits and history.",
                "Keep my account",
                link,
                "Signing in before " + date + " keeps your account and cancels this. Want a copy of your data first? "
                        + "Sign in and use Export in Settings. If you're done with LOCKIN, you don't need to do anything.");
    }

    private static Email build(String subject, String preheader, String heading, String intro,
                               String button, String link, String note) {
        String html = LAYOUT
                .replace("{{subject}}", esc(subject))
                .replace("{{preheader}}", esc(preheader))
                .replace("{{heading}}", esc(heading))
                .replace("{{intro}}", esc(intro))
                .replace("{{button}}", esc(button))
                .replace("{{note}}", esc(note))
                .replace("{{link}}", esc(link));
        String text = heading + "\n\n"
                + intro + "\n\n"
                + button + ": " + link + "\n\n"
                + note + "\n\n"
                + "TOO TUFF / BULLETPROOF MINDSET";
        return new Email(subject, html, text);
    }

    private static String esc(String s) {
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    private static final String FONT =
            "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

    private static final String LAYOUT = """
            <!doctype html>
            <html lang="en">
            <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <meta name="color-scheme" content="light">
            <meta name="supported-color-schemes" content="light">
            <title>{{subject}}</title>
            </head>
            <body style="margin:0;padding:0;background:#f4f4f5;">
            <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">{{preheader}}</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
            <tr><td align="center" style="padding:40px 16px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
            <tr><td style="padding:0 4px 20px;font-family:FONT;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                <td style="width:36px;height:36px;background:#09090b;border-radius:10px;text-align:center;vertical-align:middle;">
                  <span style="display:inline-block;width:12px;height:12px;border:3px solid #10b981;border-radius:50%;vertical-align:middle;"></span>
                </td>
                <td style="padding-left:10px;font-family:FONT;font-size:18px;font-weight:800;letter-spacing:-0.3px;color:#09090b;">LOCKIN</td>
              </tr></table>
            </td></tr>
            <tr><td style="background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;padding:36px 32px;font-family:FONT;">
              <h1 style="margin:0 0 12px;font-family:FONT;font-size:22px;line-height:1.3;font-weight:700;color:#09090b;">{{heading}}</h1>
              <p style="margin:0 0 28px;font-family:FONT;font-size:15px;line-height:1.6;color:#3f3f46;">{{intro}}</p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                <td style="background:#059669;border-radius:12px;">
                  <a href="{{link}}" target="_blank" style="display:inline-block;padding:14px 26px;font-family:FONT;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:12px;">{{button}}</a>
                </td>
              </tr></table>
              <p style="margin:28px 0 0;font-family:FONT;font-size:13px;line-height:1.6;color:#71717a;">{{note}}</p>
              <p style="margin:24px 0 0;padding-top:20px;border-top:1px solid #f4f4f5;font-family:FONT;font-size:12px;line-height:1.6;color:#a1a1aa;">
                Button not working? Copy this link into your browser:<br>
                <a href="{{link}}" target="_blank" style="color:#059669;word-break:break-all;">{{link}}</a>
              </p>
            </td></tr>
            <tr><td align="center" style="padding:24px 4px 0;font-family:FONT;font-size:12px;line-height:1.7;color:#a1a1aa;">
              LOCKIN &middot; Consistency over perfection<br>
              TOO TUFF / BULLETPROOF MINDSET
            </td></tr>
            </table>
            </td></tr>
            </table>
            </body>
            </html>
            """.replace("FONT", FONT);
}
