-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "InterviewStatus" AS ENUM ('NONE', 'INTERESTED', 'CONTACTED', 'SCHEDULED', 'COMPLETED', 'PAID_PILOT');

-- CreateTable
CREATE TABLE "waitlist_entries" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "business_type" TEXT NOT NULL,
    "monthly_volume" TEXT NOT NULL,
    "current_workflow" TEXT NOT NULL,
    "biggest_frustration" TEXT NOT NULL,
    "willingness_to_pay" TEXT NOT NULL,
    "notes" TEXT,
    "open_to_interview" BOOLEAN NOT NULL DEFAULT false,
    "agreed_to_terms" BOOLEAN NOT NULL DEFAULT false,
    "welcome_email_sent" BOOLEAN NOT NULL DEFAULT false,
    "launch_notified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waitlist_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_selections" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "plan_name" TEXT NOT NULL,
    "billing_cycle" TEXT NOT NULL,
    "price_monthly" INTEGER NOT NULL,
    "price_total" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_selections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waitlist_signups" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "business_type" TEXT NOT NULL,
    "proposals_per_month" TEXT NOT NULL,
    "current_workflow" TEXT NOT NULL,
    "biggest_frustration" TEXT NOT NULL,
    "frustration_detail" TEXT,
    "willingness_to_pay" TEXT NOT NULL,
    "interview_interest" BOOLEAN NOT NULL DEFAULT false,
    "interview_status" "InterviewStatus" NOT NULL DEFAULT 'NONE',
    "paid_pilot_committed" BOOLEAN NOT NULL DEFAULT false,
    "validation_notes" TEXT,
    "source" TEXT,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "referrer" TEXT,
    "consent_version" TEXT NOT NULL,
    "consent_accepted_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "waitlist_signups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_email" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resource_type" TEXT NOT NULL,
    "resource_id" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "waitlist_entries_email_key" ON "waitlist_entries"("email");

-- CreateIndex
CREATE INDEX "waitlist_entries_created_at_idx" ON "waitlist_entries"("created_at");

-- CreateIndex
CREATE INDEX "plan_selections_plan_name_idx" ON "plan_selections"("plan_name");

-- CreateIndex
CREATE INDEX "plan_selections_created_at_idx" ON "plan_selections"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "waitlist_signups_email_key" ON "waitlist_signups"("email");

-- CreateIndex
CREATE INDEX "waitlist_signups_interview_status_idx" ON "waitlist_signups"("interview_status");

-- CreateIndex
CREATE INDEX "waitlist_signups_role_idx" ON "waitlist_signups"("role");

-- CreateIndex
CREATE INDEX "waitlist_signups_created_at_idx" ON "waitlist_signups"("created_at");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");
