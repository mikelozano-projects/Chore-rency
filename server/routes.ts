import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Auth/Users
  app.post(api.auth.login.path, async (req, res) => {
    const { username, password } = req.body;
    const user = await storage.getUserByUsername(username);

    if (!user) {
      return res.status(401).json({ message: "Invalid user" });
    }

    if (user.role === 'parent' && user.password !== password) {
      return res.status(401).json({ message: "Invalid PIN" });
    }

    res.json(user);
  });

  app.get(api.auth.users.path, async (req, res) => {
    const users = await storage.getUsers();
    res.json(users);
  });

  // Tasks
  app.get(api.tasks.list.path, async (req, res) => {
    const userId = req.query.userId ? Number(req.query.userId) : undefined;
    const tasks = await storage.getTasks(userId);
    res.json(tasks);
  });

  app.patch(api.tasks.updateStatus.path, async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;
    const task = await storage.getTask(id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    // Workflow logic
    // 1. Kid marks as done: 'assigned' -> 'pending_approval'
    // 2. Parent marks as approved: 'pending_approval' -> 'completed' (AND add points)
    
    if (status === 'completed' && task.status === 'pending_approval') {
      // Parent approving task -> Award points
      await storage.updateUserPoints(task.assigneeId!, task.points);
    }
    
    const updatedTask = await storage.updateTaskStatus(id, status);
    res.json(updatedTask);
  });

  app.post(api.tasks.create.path, async (req, res) => {
    try {
      const input = api.tasks.create.input.parse(req.body);
      const task = await storage.createTask(input);
      res.status(201).json(task);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.put(api.tasks.update.path, async (req, res) => {
    const id = Number(req.params.id);
    try {
      const input = api.tasks.update.input.parse(req.body);
      // Directly using db here for partial update as storage doesn't have it yet
      const { db } = await import("./db");
      const { tasks } = await import("@shared/schema");
      const { eq } = await import("drizzle-orm");
      
      const [updatedTask] = await db.update(tasks)
        .set(input)
        .where(eq(tasks.id, id))
        .returning();
        
      if (!updatedTask) {
        return res.status(404).json({ message: "Task not found" });
      }
      res.json(updatedTask);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.delete(api.tasks.delete.path, async (req, res) => {
    const id = Number(req.params.id);
    const { db } = await import("./db");
    const { tasks } = await import("@shared/schema");
    const { eq } = await import("drizzle-orm");
    
    const result = await db.delete(tasks).where(eq(tasks.id, id)).returning();
    if (result.length === 0) {
      return res.status(404).json({ message: "Task not found" });
    }
    res.status(204).end();
  });
  
  app.post(api.tasks.reset.path, async (req, res) => {
    await storage.resetTasks();
    res.json({ message: "Tasks reset" });
  });

  // Rewards
  app.get(api.rewards.list.path, async (req, res) => {
    const rewards = await storage.getRewards();
    res.json(rewards);
  });

  app.post(api.rewards.create.path, async (req, res) => {
    try {
      const input = api.rewards.create.input.parse(req.body);
      const reward = await storage.createReward(input);
      res.status(201).json(reward);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.put(api.rewards.update.path, async (req, res) => {
    const id = Number(req.params.id);
    try {
      const input = api.rewards.update.input.parse(req.body);
      const { db } = await import("./db");
      const { rewards } = await import("@shared/schema");
      const { eq } = await import("drizzle-orm");
      
      const [updatedReward] = await db.update(rewards)
        .set(input)
        .where(eq(rewards.id, id))
        .returning();
        
      if (!updatedReward) {
        return res.status(404).json({ message: "Reward not found" });
      }
      res.json(updatedReward);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.delete(api.rewards.delete.path, async (req, res) => {
    const id = Number(req.params.id);
    const { db } = await import("./db");
    const { rewards } = await import("@shared/schema");
    const { eq } = await import("drizzle-orm");
    
    const result = await db.delete(rewards).where(eq(rewards.id, id)).returning();
    if (result.length === 0) {
      return res.status(404).json({ message: "Reward not found" });
    }
    res.status(204).end();
  });

  app.post(api.rewards.redeem.path, async (req, res) => {
    const { userId, rewardId } = req.body;
    const user = await storage.getUser(userId);
    const reward = await storage.getReward(rewardId);

    if (!user || !reward) {
      return res.status(404).json({ message: "User or reward not found" });
    }

    if (user.points < reward.cost) {
      return res.status(400).json({ message: "Insufficient points" });
    }

    // Deduct points immediately per requirements
    await storage.updateUserPoints(userId, -reward.cost);
    
    // Create redemption record
    const redemption = await storage.createRedemption(userId, rewardId);
    res.status(201).json(redemption);
  });

  app.get(api.redemptions.list.path, async (req, res) => {
    const redemptions = await storage.getRedemptions();
    res.json(redemptions);
  });

  app.patch(api.redemptions.fulfill.path, async (req, res) => {
    const id = Number(req.params.id);
    const redemption = await storage.fulfillRedemption(id);
    res.json(redemption);
  });

  // Settings & User Updates
  app.post("/api/settings/pin", async (req, res) => {
    const { newPin } = req.body;
    if (!newPin || newPin.length !== 4) {
      return res.status(400).json({ message: "PIN must be 4 digits" });
    }
    const { db } = await import("./db");
    const { users } = await import("@shared/schema");
    const { eq } = await import("drizzle-orm");
    await db.update(users).set({ password: newPin }).where(eq(users.role, "parent"));
    res.json({ message: "PIN updated" });
  });

  app.patch("/api/users/:id", async (req, res) => {
    const id = Number(req.params.id);
    const { points, avatar } = req.body;
    const { db } = await import("./db");
    const { users } = await import("@shared/schema");
    const { eq } = await import("drizzle-orm");
    
    const [updatedUser] = await db.update(users)
      .set({ 
        ...(points !== undefined && { points }),
        ...(avatar !== undefined && { avatar })
      })
      .where(eq(users.id, id))
      .returning();
      
    if (!updatedUser) return res.status(404).json({ message: "User not found" });
    res.json(updatedUser);
  });

  // Seed Data
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const usersList = await storage.getUsers();
  if (usersList.length === 0) {
    console.log("Seeding database...");
    
    // Create Users
    const parent = await storage.createUser({ username: "Parent", password: "6453", role: "parent", points: 0, avatar: "👨‍👩‍👦" });
    const mason = await storage.createUser({ username: "Mason", role: "child", points: 20, avatar: "👦" });
    const max = await storage.createUser({ username: "Max", role: "child", points: 10, avatar: "👶" });

    // Create Tasks for Mason and Max
    const commonTasks = [
      { title: "Make Bed", points: 10, category: "daily" as const },
      { title: "Brush Teeth", points: 10, category: "daily" as const },
      { title: "Clear Dinner Plates", points: 10, category: "daily" as const },
      { title: "Math Homework", points: 20, category: "academic" as const },
      { title: "20 Mins Reading", points: 20, category: "academic" as const },
      { title: "Vacuum Living Room", points: 50, category: "bonus" as const },
    ];

    for (const t of commonTasks) {
      await storage.createTask({ ...t, assigneeId: mason.id, status: "assigned", description: `${t.title} for Mason` });
      await storage.createTask({ ...t, assigneeId: max.id, status: "assigned", description: `${t.title} for Max` });
    }

    // Create Rewards
    await storage.createReward({ title: "30 Mins Screen Time", cost: 50, tier: "bronze", description: "iPad or TV time" });
    await storage.createReward({ title: "Choose Weekend Movie", cost: 150, tier: "silver", description: "You pick the movie for family night" });
    await storage.createReward({ title: "New Small Toy", cost: 500, tier: "gold", description: "A toy from the store under $10" });
    await storage.createReward({ title: "Dad Date (Ice Cream)", cost: 500, tier: "gold", description: "Trip to get ice cream with Dad" });
    
    console.log("Database seeded!");
  }
}
