import { createInsertSchema } from "drizzle-zod";
import {
  date,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const calorieUsageTable = pgTable(
  "calorie_usage",
  {
    userId: text("user_id").notNull(),
    usageDate: date("usage_date", { mode: "string" }).notNull(),
    photoCount: integer("photo_count").notNull().default(0),
    textCount: integer("text_count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.usageDate] }),
  ],
);

export const insertCalorieUsageSchema = createInsertSchema(calorieUsageTable).omit({
  updatedAt: true,
});
export type InsertCalorieUsage = z.infer<typeof insertCalorieUsageSchema>;
export type CalorieUsage = typeof calorieUsageTable.$inferSelect;
