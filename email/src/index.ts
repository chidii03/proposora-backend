import nodemailer from "nodemailer";

export interface WaitlistEmailPayload {
  to: string;
  role?: string;
  interviewInterest?: boolean;
}

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => entities[character] ?? character);
}

function getTransport() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  const from = process.env.EMAIL_FROM?.trim() || user;
  if (!host || !user || !pass || !from) {
    console.warn("SMTP welcome email skipped: required SMTP settings are missing.", {
      hostConfigured: Boolean(host),
      userConfigured: Boolean(user),
      passwordConfigured: Boolean(pass),
      senderConfigured: Boolean(from),
    });
    return null;
  }

  const port = Number(process.env.SMTP_PORT || 465);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  const secureSetting = process.env.SMTP_SECURE?.toLowerCase();
  let secure = port === 465;
  if (secureSetting === "true") secure = true;
  if (secureSetting === "false") secure = false;

  return {
    from,
    transport: nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    }),
  };
}

export async function sendWaitlistWelcomeEmail(payload: WaitlistEmailPayload): Promise<boolean> {
  try {
    const configured = getTransport();
    if (!configured) return false;

    const interviewLine = payload.interviewInterest
      ? "You also offered to join a short discovery interview. We may contact you if your workflow fits our current cohort."
      : "";
    const roleText = payload.role ? `We noted your role as ${payload.role}.` : "";
    const roleHtml = payload.role ? `We noted your role as ${escapeHtml(payload.role)}.` : "";
    await configured.transport.sendMail({
      from: configured.from,
      to: payload.to,
      subject: "You're on the Proposora early-access waitlist",
      text: [
        "Thanks for joining the Proposora waitlist. Your early-access signup is confirmed.",
        roleText,
        interviewLine,
        "We'll share occasional product and launch updates. You received this email because you joined our waitlist.",
        "— The Proposora Team",
      ].filter(Boolean).join("\n\n"),
      html: [
        '<div style="font-family:Inter,Arial,sans-serif;color:#072736;max-width:560px;margin:0 auto;padding:32px 24px"><div style="height:4px;background:#0EA5A4;border-radius:8px"></div><p style="margin:28px 0 8px;color:#0EA5A4;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase">Early access</p><h1 style="margin:0;font-size:26px;line-height:1.25">You\'re on the Proposora waitlist</h1><p style="font-size:15px;line-height:1.7;color:#475569">Thanks for sharing how you work on proposals. Your early-access signup is confirmed.</p>',
        roleHtml ? '<p style="font-size:15px;line-height:1.7;color:#475569">' + roleHtml + '</p>' : '',
        interviewLine ? '<p style="font-size:15px;line-height:1.7;color:#475569">' + interviewLine + '</p>' : '',
        '<p style="margin-top:28px;padding-top:18px;border-top:1px solid #E2E8F0;color:#64748B;font-size:12px;line-height:1.6">We\'ll share occasional product and launch updates. You received this message because you joined our waitlist.</p></div>',
      ].join(""),
    });
    return true;
  } catch (error) {
    console.error("Waitlist welcome email failed", error instanceof Error ? error.message : "unknown");
    return false;
  }
}

export async function sendLaunchReminderEmail(to: string): Promise<boolean> {
  try {
    const configured = getTransport();
    if (!configured) return false;
    const siteUrl = (process.env.NEXT_PUBLIC_MARKETING_URL || "https://proposora.com").replace(/\/$/, "");
    await configured.transport.sendMail({
      from: configured.from,
      to,
      subject: "Proposora is live — claim your early access",
      text: `Proposora is live. Your early-access spot is ready. Visit ${siteUrl} to get started.`,
      html: `<div style="font-family:Inter,Arial,sans-serif;color:#072736;max-width:560px;margin:0 auto;padding:32px 24px"><div style="height:4px;background:#0EA5A4;border-radius:8px"></div><p style="margin:28px 0 8px;color:#0EA5A4;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase">Early access is open</p><h1 style="margin:0;font-size:26px;line-height:1.25">Proposora is live</h1><p style="font-size:15px;line-height:1.7;color:#475569">Your early-access spot is ready. Create structured proposals with clearer scope, milestones, and rate-grounded pricing.</p><a href="${siteUrl}" style="display:inline-block;margin-top:12px;padding:12px 20px;background:#072736;border-radius:8px;color:#fff;text-decoration:none;font-weight:700">Claim your early access</a></div>`,
    });
    return true;
  } catch (error) {
    console.error("Launch reminder email failed", error instanceof Error ? error.message : "unknown");
    return false;
  }
}
