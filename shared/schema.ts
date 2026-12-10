import { pgTable, text, serial, integer, boolean, timestamp, bigint, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// === TABLE DEFINITIONS ===

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(), // "Mason", "Max", "Parent"
  password: text("password"), // '1234' for parents, null for kids
  role: text("role", { enum: ["parent", "child"] }).notNull(),
  points: integer("points").default(0).notNull(), // Wallet for kids
  lastTaskResetAt: timestamp("last_task_reset_at", { withTimezone: true }),
  avatar: text("avatar"), // Optional emoji/color
});

export const authSessions = pgTable("auth_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, table => [index("auth_sessions_expiry").on(table.expiresAt)]);

export const passkeys = pgTable("passkeys", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  rpId: text("rp_id").notNull(),
  publicKey: text("public_key").notNull(),
  counter: bigint("counter", { mode: "number" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, table => [index("passkeys_user_rp").on(table.userId, table.rpId)]);

export const passkeyChallenges = pgTable("passkey_challenges", {
  tokenHash: text("token_hash").primaryKey(),
  challenge: text("challenge").notNull(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  purpose: text("purpose", { enum: ["register", "authenticate"] }).notNull(),
  origin: text("origin").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, table => [index("passkey_challenges_expiry").on(table.expiresAt)]);

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  points: integer("points").notNull(),
  category: text("category", { enum: ["daily", "academic", "bonus"] }).notNull(),
  assigneeId: integer("assignee_id").references(() => users.id), // Which child is this for?
  status: text("status", { enum: ["assigned", "pending_approval", "completed"] }).default("assigned").notNull(),
  lastSubmittedAt: timestamp("last_submitted_at", { withTimezone: true }),
  // 'assigned' -> child clicks done -> 'pending_approval' -> parent approves -> 'completed'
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
export const insertTaskSchema = createInsertSchema(tasks).omit({ id: true, lastSubmittedAt: true });
export const insertRewardSchema = createInsertSchema(rewards).omit({ id: true });
export const insertRedemptionSchema = createInsertSchema(redemptions).omit({ id: true, createdAt: true });

// === EXPLICIT TYPES ===

export type User = typeof users.$inferSelect;
export type PublicUser = Omit<User, "password">;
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
