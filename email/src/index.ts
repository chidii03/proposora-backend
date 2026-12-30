import nodemailer from "nodemailer";

export interface WaitlistEmailPayload {
  to: string;
  role?: string;
  interviewInterest?: boolean;
}

type EmailContent = { subject: string; text: string; html: string };

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => entities[character] ?? character);
}

function getSender(): { name: string; email: string } | null {
  const raw = process.env.EMAIL_FROM?.trim();
  if (!raw) return null;
  const match = raw.match(/^(.*?)\s*<([^<>]+)>$/);
  const email = (match?.[2] ?? raw).trim();
  const name = (match?.[1] ?? "Proposora").replace(/^['"]|['"]$/g, "").trim() || "Proposora";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? { name, email } : null;
}

async function deliver(to: string, content: EmailContent): Promise<boolean> {
  const provider = process.env.EMAIL_PROVIDER?.trim().toLowerCase() || "smtp";
  if (provider === "brevo") {
    const apiKey = process.env.EMAIL_API_KEY?.trim();
    const sender = getSender();
    if (!apiKey || !sender) {
      console.warn("Brevo email skipped: EMAIL_API_KEY or a valid EMAIL_FROM is missing.");
      return false;
    }
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender,
        to: [{ email: to }],
        subject: content.subject,
        textContent: content.text,
        htmlContent: content.html,
      }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 500);
      console.error("Brevo email request failed", { status: response.status, detail });
      return false;
    }
    return true;
  }

  if (provider !== "smtp") {
    console.error("Email delivery skipped: unsupported EMAIL_PROVIDER", provider);
    return false;
  }
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  const from = process.env.EMAIL_FROM?.trim() || user;
  if (!host || !user || !pass || !from) {
    console.warn("SMTP email skipped: required SMTP settings are missing.");
    return false;
  }
  const port = Number(process.env.SMTP_PORT || 465);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return false;
  const secureSetting = process.env.SMTP_SECURE?.toLowerCase();
  const secure = secureSetting === "true" || (secureSetting !== "false" && port === 465);
  const transport = nodemailer.createTransport({ host, port, secure, auth: { user, pass }, connectionTimeout: 12_000, greetingTimeout: 12_000, socketTimeout: 12_000 });
  await transport.sendMail({ from, to, ...content });
  return true;
}

export async function sendWaitlistWelcomeEmail(payload: WaitlistEmailPayload): Promise<boolean> {
  const interviewLine = payload.interviewInterest
    ? "You also offered to join a short discovery interview. We may contact you if your workflow fits our current cohort."
    : "";
  const roleText = payload.role ? `We noted your role as ${payload.role}.` : "";
  const roleHtml = payload.role ? `We noted your role as ${escapeHtml(payload.role)}.` : "";
  const content: EmailContent = {
    subject: "You're on the Proposora early-access waitlist",
    text: ["Thanks for joining the Proposora waitlist. Your early-access signup is confirmed.", roleText, interviewLine, "We'll share occasional product and launch updates. You received this email because you joined our waitlist.", "— The Proposora Team"].filter(Boolean).join("\n\n"),
    html: [
      '<div style="font-family:Inter,Arial,sans-serif;color:#072736;max-width:560px;margin:0 auto;padding:32px 24px"><div style="height:4px;background:#0EA5A4;border-radius:8px"></div><p style="margin:28px 0 8px;color:#0EA5A4;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase">Early access</p><h1 style="margin:0;font-size:26px;line-height:1.25">You\'re on the Proposora waitlist</h1><p style="font-size:15px;line-height:1.7;color:#475569">Thanks for sharing how you work on proposals. Your early-access signup is confirmed.</p>',
      roleHtml ? `<p style="font-size:15px;line-height:1.7;color:#475569">${roleHtml}</p>` : "",
      interviewLine ? `<p style="font-size:15px;line-height:1.7;color:#475569">${escapeHtml(interviewLine)}</p>` : "",
      '<p style="margin-top:28px;padding-top:18px;border-top:1px solid #E2E8F0;color:#64748B;font-size:12px;line-height:1.6">We\'ll share occasional product and launch updates. You received this message because you joined our waitlist.</p></div>',
    ].join(""),
  };
  try {
    return await deliver(payload.to, content);
  } catch (error) {
    console.error("Waitlist welcome email failed", error instanceof Error ? error.message : "unknown");
    return false;
  }
}

export async function sendLaunchReminderEmail(to: string): Promise<boolean> {
  const siteUrl = (process.env.NEXT_PUBLIC_MARKETING_URL || "https://proposora.com").replace(/\/$/, "");
  try {
    return await deliver(to, {
      subject: "Proposora is live — claim your early access",
      text: `Proposora is live. Your early-access spot is ready. Visit ${siteUrl} to get started.`,
      html: `<div style="font-family:Inter,Arial,sans-serif;color:#072736;max-width:560px;margin:0 auto;padding:32px 24px"><div style="height:4px;background:#0EA5A4;border-radius:8px"></div><p style="margin:28px 0 8px;color:#0EA5A4;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase">Early access is open</p><h1 style="margin:0;font-size:26px;line-height:1.25">Proposora is live</h1><p style="font-size:15px;line-height:1.7;color:#475569">Your early-access spot is ready. Create structured proposals with clearer scope, milestones, and rate-grounded pricing.</p><a href="${siteUrl}" style="display:inline-block;margin-top:12px;padding:12px 20px;background:#072736;border-radius:8px;color:#fff;text-decoration:none;font-weight:700">Claim your early access</a></div>`,
    });
  } catch (error) {
    console.error("Launch reminder email failed", error instanceof Error ? error.message : "unknown");
    return false;
  }
}
