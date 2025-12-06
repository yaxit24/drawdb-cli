CREATE TYPE "payment_method" AS ENUM (
  'credit_card',
  'paypal',
  'bank_transfer'
);

CREATE TABLE "subscriptions" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" INT NOT NULL,
  "plan_data" JSONB,
  "tags" TEXT[],
  "status" VARCHAR(20) DEFAULT 'active',
  "payment_type" "payment_method",
  "start_date" DATE NOT NULL,
  "end_date" DATE
);

CREATE INDEX "idx_subs_user" ON "subscriptions" ("user_id");
CREATE INDEX "idx_subs_status" ON "subscriptions" ("status");

COMMENT ON TABLE "subscriptions" IS 'User subscriptions with JSON data';
