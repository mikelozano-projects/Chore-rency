import { db } from "./db";
import {
  users, tasks, rewards, redemptions,
  type User, type Task, type Reward, type Redemption,
  type InsertUser, type InsertTask, type InsertReward
} from "@shared/schema";
import { eq, and, desc } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUserPoints(id: number, pointsDelta: number): Promise<User>;

  // Tasks
  getTasks(userId?: number): Promise<Task[]>;
  getTask(id: number): Promise<Task | undefined>;
  createTask(task: InsertTask): Promise<Task>;
  updateTaskStatus(id: number, status: string): Promise<Task>;
  resetTasks(): Promise<void>; // Helper to reset demo data

  // Rewards
  getRewards(): Promise<Reward[]>;
  getReward(id: number): Promise<Reward | undefined>;
  createReward(reward: InsertReward): Promise<Reward>;

  // Redemptions
  getRedemptions(): Promise<(Redemption & { user: User; reward: Reward })[]>;
  createRedemption(userId: number, rewardId: number): Promise<Redemption>;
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

  async updateUserPoints(id: number, pointsDelta: number): Promise<User> {
    // This is a simple implementation. In a real app, handle concurrency/transactions.
    const user = await this.getUser(id);
    if (!user) throw new Error("User not found");
    
    const newPoints = user.points + pointsDelta;
    const [updatedUser] = await db.update(users)
      .set({ points: newPoints })
      .where(eq(users.id, id))
      .returning();
    return updatedUser;
  }

  async getTasks(userId?: number): Promise<Task[]> {
    if (userId) {
      return await db.select().from(tasks).where(eq(tasks.assigneeId, userId));
    }
    return await db.select().from(tasks);
  }

  async getTask(id: number): Promise<Task | undefined> {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
    return task;
  }

  async createTask(task: InsertTask): Promise<Task> {
    const [newTask] = await db.insert(tasks).values(task).returning();
    return newTask;
  }

  async updateTaskStatus(id: number, status: "pending_approval" | "completed" | "assigned"): Promise<Task> {
    const [updatedTask] = await db.update(tasks)
      .set({ status })
      .where(eq(tasks.id, id))
      .returning();
    return updatedTask;
  }

  async resetTasks(): Promise<void> {
    // For demo purposes, reset all 'completed' tasks to 'assigned'
    await db.update(tasks)
      .set({ status: 'assigned' });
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

  async createRedemption(userId: number, rewardId: number): Promise<Redemption> {
    const [redemption] = await db.insert(redemptions)
      .values({ userId, rewardId })
      .returning();
    return redemption;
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
