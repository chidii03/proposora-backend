import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { getDb } from "@proposora/db";
import { sendWaitlistWelcomeEmail } from "@proposora/email";

const app = express();
const port = Number(process.env.PORT || 4000);
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((request, response, next) => {
  const origin = request.headers.origin;
  response.vary("Origin");

  if (origin && !allowedOrigins.has(origin)) {
    response.status(403).json({ error: "Origin is not allowed." });
    return;
  }

  if (origin) response.setHeader("Access-Control-Allow-Origin", origin);
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (request.method === "OPTIONS") {
    response.sendStatus(204);
    return;
  }
  next();
});
app.use(express.json({ limit: "32kb" }));

const waitlistSchema = z.object({
  email: z.string().trim().min(1).email().max(254).transform((email) => email.toLowerCase()),
  role: z.string().trim().min(1).max(100),
  businessType: z.string().trim().min(1).max(100),
  monthlyVolume: z.string().trim().min(1).max(50),
  currentWorkflow: z.string().trim().min(1).max(100),
  biggestFrustration: z.string().trim().min(1).max(150),
  willingnessToPay: z.string().trim().min(1).max(50),
  notes: z.string().trim().max(1000).optional().default(""),
  openToInterview: z.boolean().optional().default(false),
  agreedToTerms: z.literal(true),
  companyWebsite: z.string().max(200).optional().default(""),
});

const pricingIntentSchema = z.object({
  email: z.string().trim().min(1).email().max(254).transform((email) => email.toLowerCase()),
  planName: z.enum(["Starter", "Growth", "Agency"]),
  billingCycle: z.enum(["monthly", "yearly"]),
  priceMonthly: z.number().int().positive(),
  priceTotal: z.number().int().positive(),
});

const signupAttempts = new Map<string, { count: number; resetAt: number }>();
app.get("/api/health", (_request, response) => response.json({ status: "ok" }));

app.post("/api/waitlist", async (request, response, next) => {
  const ip = request.ip || request.socket.remoteAddress || "unknown";
  const now = Date.now();
  const attempt = signupAttempts.get(ip);
  if (attempt && attempt.resetAt > now && attempt.count >= 5) {
    response.setHeader("Retry-After", String(Math.ceil((attempt.resetAt - now) / 1000)));
    response.status(429).json({ error: "Too many attempts. Please try again later." });
    return;
  }
  signupAttempts.set(ip, {
    count: attempt && attempt.resetAt > now ? attempt.count + 1 : 1,
    resetAt: attempt && attempt.resetAt > now ? attempt.resetAt : now + 15 * 60 * 1000,
  });

  const parsed = waitlistSchema.safeParse(request.body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !fieldErrors[field]) fieldErrors[field] = issue.message;
    }
    response.status(400).json({ error: "Please check the highlighted fields and try again.", fieldErrors });
    return;
  }
  const input = parsed.data;
  if (input.companyWebsite) {
    response.status(201).json({ status: "created", message: "You're on the Proposora early-access waitlist." });
    return;
  }

  try {
    const db = getDb();
    const created = await db.waitlistEntry.create({
      data: {
        email: input.email,
        role: input.role,
        businessType: input.businessType,
        monthlyVolume: input.monthlyVolume,
        currentWorkflow: input.currentWorkflow,
        biggestFrustration: input.biggestFrustration,
        willingnessToPay: input.willingnessToPay,
        notes: input.notes || null,
        openToInterview: input.openToInterview,
        agreedToTerms: input.agreedToTerms,
      },
      select: { id: true, email: true, openToInterview: true },
    });

    let emailSent = await sendWaitlistWelcomeEmail({
      to: created.email,
      role: input.role,
      interviewInterest: input.openToInterview,
    }).catch(() => false);
    if (!emailSent) {
      console.warn("Waitlist signup saved but welcome email was not sent", {
        entryId: created.id,
      });
    }
    if (emailSent) {
      try {
        await db.waitlistEntry.update({ where: { id: created.id }, data: { welcomeEmailSent: true } });
      } catch {
        emailSent = false;
      }
    }
    response.status(201).json({
      status: "created",
      message: "You're on the Proposora early-access waitlist.",
      entry: { id: created.id, openToInterview: created.openToInterview, emailSent },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      response.status(409).json({ code: "ALREADY_REGISTERED", error: "This email is already on our waitlist." });
      return;
    }
    next(error);
  }
});

app.post("/api/pricing-intent", async (request, response, next) => {
  const parsed = pricingIntentSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid plan selection." });
    return;
  }
  try {
    const selection = await getDb().planSelection.create({
      data: {
        email: parsed.data.email,
        planName: parsed.data.planName,
        billingCycle: parsed.data.billingCycle,
        priceMonthly: parsed.data.priceMonthly,
        priceTotal: parsed.data.priceTotal,
      },
      select: { id: true, planName: true, billingCycle: true },
    });
    response.status(201).json({
      status: "recorded",
      message: `Reserved ${selection.planName} (${selection.billingCycle}) early-access pricing.`,
      selection,
    });
  } catch (error) {
    next(error);
  }
});

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  console.error("API request failed", error instanceof Error ? error.message : "unknown");
  response.status(500).json({ error: "The request could not be completed right now." });
});

app.listen(port, "0.0.0.0", () => {
  console.info(`Proposora API listening on port ${port}`);
});
