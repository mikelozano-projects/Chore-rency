import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// === TABLE DEFINITIONS ===

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(), // "Mason", "Max", "Parent"
  password: text("password"), // '1234' for parents, null for kids
  role: text("role", { enum: ["parent", "child"] }).notNull(),
  points: integer("points").default(0).notNull(), // Wallet for kids
  avatar: text("avatar"), // Optional emoji/color
});

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  points: integer("points").notNull(),
  category: text("category", { enum: ["daily", "academic", "bonus"] }).notNull(),
  assigneeId: integer("assignee_id").references(() => users.id), // Which child is this for?
  status: text("status", { enum: ["pending", "completed", "approved"] }).default("pending").notNull(),
  // "pending": Assigned/To Do (confusing name, maybe "assigned"?)
  // User prompt says: "When a child clicks 'Done', the task enters a 'Pending' state."
  // So: 'assigned' -> child clicks done -> 'pending_approval' -> parent approves -> 'completed'
  // Let's stick to the prompt's flow but clearer names:
  // 'assigned' (Todo), 'pending_approval' (Done by kid), 'completed' (Approved by parent)
});

export const rewards = pgTable("rewards", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  cost: integer("cost").notNull(),
  tier: text("tier", { enum: ["bronze", "silver", "gold"] }).notNull(),
});

export const redemptions = pgTable("redemptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  rewardId: integer("reward_id").references(() => rewards.id).notNull(),
  status: text("status", { enum: ["pending", "fulfilled"] }).default("pending").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// === SCHEMAS ===

export const insertUserSchema = createInsertSchema(users).omit({ id: true });
export const insertTaskSchema = createInsertSchema(tasks).omit({ id: true });
export const insertRewardSchema = createInsertSchema(rewards).omit({ id: true });
export const insertRedemptionSchema = createInsertSchema(redemptions).omit({ id: true, createdAt: true });

// === EXPLICIT TYPES ===

export type User = typeof users.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Reward = typeof rewards.$inferSelect;
export type Redemption = typeof redemptions.$inferSelect;

export type InsertUser = z.infer<typeof insertUserSchema>;
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type InsertReward = z.infer<typeof insertRewardSchema>;

// Request Types
export type LoginRequest = { username: string; password?: string };
export type UpdateTaskStatusRequest = { status: "pending_approval" | "completed" | "assigned" }; 
// Note on status: 
// - Kid moves 'assigned' -> 'pending_approval'
// - Parent moves 'pending_approval' -> 'completed' (Adding points happens here)

export type CreateRedemptionRequest = { userId: number; rewardId: number };

// Response Types can use the base types
