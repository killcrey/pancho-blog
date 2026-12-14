const BLOG = "https://blog.theinvisiblepanchos.com";
// Replies (including "unsubscribe") have to land somewhere a person reads.
const REPLY_TO = "theinvisiblepanchos@gmail.com";

const HTML = `<!DOCTYPE html>
<html><body style="margin:0;background:#05020a;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#05020a;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#0a0612;border:1px solid #3a2f16;border-radius:8px;font-family:Arial,Helvetica,sans-serif;color:#e9e6ef;font-size:16px;line-height:1.6;">
<tr><td style="padding:32px 28px;">
<img src="${BLOG}/panchosspacelogo.png" width="56" height="56" alt="The Invisible Panchos" style="display:block;margin-bottom:20px;">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.2;color:#ffffff;">You're tuned in.</h1>
<p style="margin:0 0 16px;">Thank you for signing up. 🫡</p>
<p style="margin:0 0 16px;">No spam. We write when there's something real to send: new music, the game, shows, and dispatches from the Mission Log.</p>
<p style="margin:24px 0;"><a href="${BLOG}" style="display:inline-block;background:#d4af37;color:#05020a;text-decoration:none;font-weight:bold;padding:11px 20px;border-radius:6px;">Read the latest</a></p>
<p style="margin:0;color:#ffffff;">KILLcRey x Gene Flo<br><span style="color:#d4af37;">The Invisible Panchos</span></p>
<p style="margin:28px 0 0;font-size:12px;color:#a3a3ad;">You got this because this address signed up at ${BLOG.replace("https://", "")}. Don't want these? Reply "unsubscribe" and you're off the list.</p>
</td></tr></table>
</td></tr></table>
</body></html>`;

const TEXT = `You're tuned in.

Thank you for signing up.

No spam. We write when there's something real to send: new music, the game, shows, and dispatches from the Mission Log.

Read the latest: ${BLOG}

KILLcRey x Gene Flo
The Invisible Panchos

You got this because this address signed up at ${BLOG.replace("https://", "")}. Don't want these? Reply "unsubscribe" and you're off the list.`;

export const welcomeEmail = {
  from: "The Invisible Panchos <hello@theinvisiblepanchos.com>",
  reply_to: REPLY_TO,
  subject: "You're on the frequency",
  html: HTML,
  text: TEXT,
  headers: { "List-Unsubscribe": `<mailto:${REPLY_TO}?subject=unsubscribe>` },
};
