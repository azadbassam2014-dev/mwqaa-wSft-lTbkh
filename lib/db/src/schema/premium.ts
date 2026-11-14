import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import {
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const premiumPaymentStatus = pgEnum("premium_payment_status", [
  "pending",
  "approved",
  "rejected",
]);

export const premiumPaymentRequestsTable = pgTable(
  "premium_payment_requests",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    transactionReference: text("transaction_reference"),
    proofObjectPath: text("proof_object_path"),
    amountFils: integer("amount_fils").notNull(),
    currency: text("currency").notNull().default("JOD"),
    status: premiumPaymentStatus("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by"),
  },
  (table) => [
    uniqueIndex("premium_payment_requests_reference_unique").on(
      table.transactionReference,
    ),
    uniqueIndex("premium_payment_requests_pending_user_unique")
      .on(table.userId)
      .where(sql`${table.status} = 'pending'`),
    index("premium_payment_requests_status_created_idx").on(
      table.status,
      table.createdAt,
    ),
  ],
);

export const premiumMembersTable = pgTable(
  "premium_members",
  {
    userId: text("user_id").primaryKey(),
    paymentRequestId: integer("payment_request_id")
      .notNull()
      .references(() => premiumPaymentRequestsTable.id, { onDelete: "restrict" }),
    grantedAt: timestamp("granted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("premium_members_payment_request_unique").on(
      table.paymentRequestId,
    ),
  ],
);

export const premiumCommentsTable = pgTable(
  "premium_comments",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("premium_comments_created_idx").on(table.createdAt),
    index("premium_comments_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export const insertPremiumPaymentRequestSchema = createInsertSchema(
  premiumPaymentRequestsTable,
).omit({
  id: true,
  createdAt: true,
  reviewedAt: true,
  reviewedBy: true,
});
export type InsertPremiumPaymentRequest = z.infer<
  typeof insertPremiumPaymentRequestSchema
>;
export type PremiumPaymentRequest = typeof premiumPaymentRequestsTable.$inferSelect;

export const insertPremiumMemberSchema = createInsertSchema(
  premiumMembersTable,
).omit({ grantedAt: true });
export type InsertPremiumMember = z.infer<typeof insertPremiumMemberSchema>;
export type PremiumMember = typeof premiumMembersTable.$inferSelect;

export const insertPremiumCommentSchema = createInsertSchema(
  premiumCommentsTable,
).omit({ id: true, createdAt: true });
export type InsertPremiumComment = z.infer<typeof insertPremiumCommentSchema>;
export type PremiumComment = typeof premiumCommentsTable.$inferSelect;
