import { db } from "./db";
import {
  users, tasks, rewards, redemptions,
  type User, type Task, type Reward, type Redemption,
  type InsertUser, type InsertTask, type InsertReward
} from "@shared/schema";
import { eq, and, desc, gte, sql } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;

  // Tasks
  getTasks(userId?: number): Promise<Task[]>;
  createTask(task: InsertTask): Promise<Task>;
  updateTaskStatus(id: number, status: Task["status"], actor: User): Promise<Task | undefined>;
  resetTasks(): Promise<void>;

  // Rewards
  getRewards(): Promise<Reward[]>;
  getReward(id: number): Promise<Reward | undefined>;
  createReward(reward: InsertReward): Promise<Reward>;

  // Redemptions
  getRedemptions(): Promise<(Redemption & { user: User; reward: Reward })[]>;
  redeemReward(userId: number, reward: Reward): Promise<Redemption | undefined>;
  fulfillRedemption(id: number): Promise<Redemption>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async createUser(user: InsertUser): Promise<User> {
    const [newUser] = await db.insert(users).values(user).returning();
    return newUser;
  }

  async getTasks(userId?: number): Promise<Task[]> {
    if (userId) {
      return await db.select().from(tasks).where(eq(tasks.assigneeId, userId));
    }
    return await db.select().from(tasks);
  }

  async createTask(task: InsertTask): Promise<Task> {
    const [newTask] = await db.insert(tasks).values(task).returning();
    return newTask;
  }

  async updateTaskStatus(id: number, status: Task["status"], actor: User): Promise<Task | undefined> {
    return db.transaction(async (tx) => {
      const [task] = await tx.select().from(tasks).where(eq(tasks.id, id)).for("update");
      if (!task) return undefined;
      if (actor.role === "child" && (task.assigneeId !== actor.id || task.status === "completed")) {
        return undefined;
      }
      if (task.status === status) return task;

      const [updatedTask] = await tx.update(tasks)
        .set({
          status,
          ...(status === "pending_approval" && { lastSubmittedAt: new Date() }),
        })
        .where(eq(tasks.id, id))
        .returning();

      if (status === "completed" && task.status === "pending_approval" && task.assigneeId !== null) {
        await tx.update(users)
          .set({ points: sql`${users.points} + ${task.points}` })
          .where(eq(users.id, task.assigneeId));
      }

      return updatedTask;
    });
  }

  async resetTasks(): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.update(tasks).set({ status: "assigned" });
      await tx.update(users)
        .set({ lastTaskResetAt: new Date() })
        .where(eq(users.role, "child"));
    });
  }

  async getRewards(): Promise<Reward[]> {
    return await db.select().from(rewards);
  }

  async getReward(id: number): Promise<Reward | undefined> {
    const [reward] = await db.select().from(rewards).where(eq(rewards.id, id));
    return reward;
  }

  async createReward(reward: InsertReward): Promise<Reward> {
    const [newReward] = await db.insert(rewards).values(reward).returning();
    return newReward;
  }

  async getRedemptions(): Promise<(Redemption & { user: User; reward: Reward })[]> {
    const results = await db.select().from(redemptions)
      .leftJoin(users, eq(redemptions.userId, users.id))
      .leftJoin(rewards, eq(redemptions.rewardId, rewards.id))
      .orderBy(desc(redemptions.createdAt));
    
    // Filter out nulls and format
    return results
      .filter(r => r.users && r.rewards)
      .map(r => ({
        ...r.redemptions,
        user: r.users!,
        reward: r.rewards!
      }));
  }

  async redeemReward(userId: number, reward: Reward): Promise<Redemption | undefined> {
    return db.transaction(async (tx) => {
      const [user] = await tx.update(users)
        .set({ points: sql`${users.points} - ${reward.cost}` })
        .where(and(eq(users.id, userId), gte(users.points, reward.cost)))
        .returning({ id: users.id });
      if (!user) return undefined;

      const [redemption] = await tx.insert(redemptions)
        .values({ userId, rewardId: reward.id })
        .returning();
      return redemption;
    });
  }

  async fulfillRedemption(id: number): Promise<Redemption> {
    const [redemption] = await db.update(redemptions)
      .set({ status: 'fulfilled' })
      .where(eq(redemptions.id, id))
      .returning();
    return redemption;
  }
}

export const storage = new DatabaseStorage();
