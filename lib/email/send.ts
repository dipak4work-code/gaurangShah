import "server-only";

/**
 * Send an email through the Resend REST API. Best effort: returns false (and
 * logs) instead of throwing, so a mail problem never loses an enquiry.
 * Without RESEND_API_KEY it logs and skips (enquiries still appear in admin).
 */
export async function sendEmail(msg: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(`[email] RESEND_API_KEY not set – skipped "${msg.subject}"`);
    return false;
  }
  const from =
    process.env.ENQUIRY_FROM_EMAIL || "Kirana Store <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [msg.to],
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error(`[email] Resend ${res.status}: ${await res.text()}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] send failed", err);
    return false;
  }
}
