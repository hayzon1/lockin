// LOCKIN mailer: a Google Apps Script web app that sends LOCKIN's emails
// (verification, password reset, sign-in link) from the Gmail account it runs under.
//
// Script properties:
//   SECRET    required, must match RESET_MAILER_SECRET on the server
//   BASE_URL  optional, defaults to the production frontend below
//
// Deploy as Web app: Execute as "Me", Who has access "Anyone".
// After editing, use Deploy > Manage deployments > Edit > New version to keep the same URL.

const DEFAULT_BASE_URL = 'https://lockin-lime-five.vercel.app';
const ALLOWED_PATHS = ['/reset-password?token=', '/verify-email?token=', '/?login='];
const MAX_PER_ADDRESS_PER_HOUR = 5;
const MAX_HTML_LENGTH = 60000;

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const props = PropertiesService.getScriptProperties();
    const secret = props.getProperty('SECRET');
    const base = (props.getProperty('BASE_URL') || DEFAULT_BASE_URL).replace(/\/+$/, '');

    if (!secret || data.secret !== secret) return reply(401, 'unauthorized');

    const to = String(data.to || '').trim().toLowerCase();
    const subject = String(data.subject || '').trim();
    const html = String(data.html || '');
    const text = String(data.text || '');
    const link = String(data.link || '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return reply(400, 'bad email');
    if (!subject || subject.length > 150 || /[\r\n]/.test(subject)) return reply(400, 'bad subject');
    // Only LOCKIN links, so a leaked secret cannot turn this into a spam relay.
    if (/[\s"'<>]/.test(link) || !ALLOWED_PATHS.some(function (p) { return link.indexOf(base + p) === 0; })) {
      return reply(400, 'bad link');
    }
    if (!html || html.length > MAX_HTML_LENGTH || html.indexOf(link) === -1) return reply(400, 'bad body');

    if (MailApp.getRemainingDailyQuota() < 1) return reply(503, 'daily quota used up');

    const cache = CacheService.getScriptCache();
    const key = 'rl:' + to;
    const count = Number(cache.get(key) || 0);
    if (count >= MAX_PER_ADDRESS_PER_HOUR) return reply(429, 'too many');
    cache.put(key, String(count + 1), 3600);

    MailApp.sendEmail({
      to: to,
      subject: subject,
      htmlBody: html,
      body: text || subject + '\n\n' + link,
      name: 'LOCKIN',
    });
    return reply(200, 'sent');
  } catch (err) {
    return reply(500, String(err));
  }
}

function reply(status, message) {
  return ContentService
    .createTextOutput(JSON.stringify({ status: status, message: message }))
    .setMimeType(ContentService.MimeType.JSON);
}

// Run once from the editor to grant Gmail permission and send yourself a test.
function testSend() {
  MailApp.sendEmail(Session.getActiveUser().getEmail(), 'LOCKIN mailer test', 'It works.');
}
