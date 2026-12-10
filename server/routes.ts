import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { publicUser, registerAuth, requireParent } from "./auth";
import { registerPasskeyRoutes } from "./passkeys";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  registerAuth(app);
  registerPasskeyRoutes(app);

  // Tasks
  app.get(api.tasks.list.path, async (req, res) => {
    if (!req.authUser) return res.status(401).json({ message: "Select your profile first." });
    const userId = req.authUser.role === "child" ? req.authUser.id :
      req.query.userId ? Number(req.query.userId) : undefined;
    const tasks = await storage.getTasks(userId);
    res.json(tasks);
  });

  app.patch(api.tasks.updateStatus.path, async (req, res) => {
    const id = Number(req.params.id);
    const input = api.tasks.updateStatus.input.safeParse(req.body);
    if (!input.success || !Number.isInteger(id) || id < 1 || id > 2_147_483_647) {
      return res.status(400).json({ message: "Invalid task ID or status" });
    }

    const actor = req.authUser;
    if (!actor || (actor.role !== "parent" && input.data.status === "completed")) {
      return res.status(403).json({ message: "You cannot change this task status." });
    }
    const updatedTask = await storage.updateTaskStatus(id, input.data.status, actor);
    if (!updatedTask) {
      return res.status(404).json({ message: "Task not found" });
    }
    res.json(updatedTask);
  });

  app.post(api.tasks.create.path, requireParent, async (req, res) => {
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

  app.put(api.tasks.update.path, requireParent, async (req, res) => {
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

  app.delete(api.tasks.delete.path, requireParent, async (req, res) => {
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
  
  app.post(api.tasks.reset.path, requireParent, async (req, res) => {
    await storage.resetTasks();
    res.json({ message: "Tasks reset" });
  });

  // Rewards
  app.get(api.rewards.list.path, async (req, res) => {
    const rewards = await storage.getRewards();
    res.json(rewards);
  });

  app.post(api.rewards.create.path, requireParent, async (req, res) => {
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

  app.put(api.rewards.update.path, requireParent, async (req, res) => {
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

  app.delete(api.rewards.delete.path, requireParent, async (req, res) => {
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
    if (req.authUser?.id !== userId || req.authUser?.role !== "child") {
      return res.status(403).json({ message: "Select your child profile first." });
    }
    const user = await storage.getUser(userId);
    const reward = await storage.getReward(rewardId);

    if (!user || !reward) {
      return res.status(404).json({ message: "User or reward not found" });
    }

    const redemption = await storage.redeemReward(userId, reward);
    if (!redemption) {
      return res.status(400).json({ message: "Insufficient points" });
    }

    res.status(201).json(redemption);
  });

  app.get(api.redemptions.list.path, requireParent, async (req, res) => {
    const redemptions = await storage.getRedemptions();
    res.json(redemptions.map(entry => ({ ...entry, user: publicUser(entry.user) })));
  });

  app.patch(api.redemptions.fulfill.path, requireParent, async (req, res) => {
    const id = Number(req.params.id);
    const redemption = await storage.fulfillRedemption(id);
    res.json(redemption);
  });

  // Settings & User Updates
  app.post("/api/settings/pin", requireParent, async (req, res) => {
    const { newPin } = req.body;
    if (typeof newPin !== "string" || !/^\d{4}$/.test(newPin)) {
      return res.status(400).json({ message: "PIN must be 4 digits" });
    }
    const { db } = await import("./db");
    const { users } = await import("@shared/schema");
    const { eq } = await import("drizzle-orm");
    await db.update(users).set({ password: newPin }).where(eq(users.id, req.authUser!.id));
    res.json({ message: "PIN updated" });
  });

  app.patch(api.auth.updateUser.path, requireParent, async (req, res) => {
    const id = Number(req.params.id);
    const input = api.auth.updateUser.input.safeParse(req.body);
    if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    if (!input.success) {
      return res.status(400).json({ message: input.error.issues[0].message });
    }

    const { db } = await import("./db");
    const { users } = await import("@shared/schema");
    const { and, eq } = await import("drizzle-orm");

    const [updatedUser] = await db.update(users)
      .set(input.data)
      .where(and(eq(users.id, id), eq(users.role, "child")))
      .returning();
      
    if (!updatedUser) return res.status(404).json({ message: "User not found" });
    res.json(publicUser(updatedUser));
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
