import { z } from 'zod';
import { insertUserSchema, insertTaskSchema, insertRewardSchema, type PublicUser, tasks, rewards, redemptions } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
};

export const api = {
  auth: {
    session: { path: '/api/auth/session' },
    logout: { path: '/api/auth/logout' },
    passkeys: {
      registerOptions: '/api/auth/passkeys/register/options',
      registerVerify: '/api/auth/passkeys/register/verify',
      unlockOptions: '/api/auth/passkeys/unlock/options',
      unlockVerify: '/api/auth/passkeys/unlock/verify',
    },
    login: {
      method: 'POST' as const,
      path: '/api/login',
      input: z.object({
        username: z.string(),
        password: z.string().optional(),
      }),
      responses: {
        200: z.custom<PublicUser>(), // Returns the user object
        401: errorSchemas.unauthorized,
      },
    },
    updateUser: {
      method: 'PATCH' as const,
      path: '/api/users/:id',
      input: z.object({
        points: z.number().int().min(0).max(2_147_483_647).optional(),
        avatar: z.string().nullable().optional(),
      }).refine(({ points, avatar }) => points !== undefined || avatar !== undefined, {
        message: 'Provide a points balance or avatar',
      }),
    },
    users: {
      method: 'GET' as const,
      path: '/api/users', // To verify PIN or just list users for selection
      responses: {
        200: z.array(z.custom<PublicUser>()),
      },
    }
  },
  tasks: {
    list: {
      method: 'GET' as const,
      path: '/api/tasks',
      input: z.object({
        userId: z.coerce.number().optional(), // Filter by child
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof tasks.$inferSelect>()),
      },
    },
    updateStatus: {
      method: 'PATCH' as const,
      path: '/api/tasks/:id/status',
      input: z.object({
        status: z.enum(["pending_approval", "completed", "assigned"]),
      }),
      responses: {
        200: z.custom<typeof tasks.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/tasks',
      input: insertTaskSchema,
      responses: {
        201: z.custom<typeof tasks.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/tasks/:id',
      input: insertTaskSchema.partial(),
      responses: {
        200: z.custom<typeof tasks.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/tasks/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
    // Admin/Parent might want to reset tasks
    reset: {
      method: 'POST' as const,
      path: '/api/tasks/reset',
      responses: {
        200: z.object({ message: z.string() }),
      }
    }
  },
  rewards: {
    list: {
      method: 'GET' as const,
      path: '/api/rewards',
      responses: {
        200: z.array(z.custom<typeof rewards.$inferSelect>()),
      },
    },
    redeem: {
      method: 'POST' as const,
      path: '/api/rewards/redeem',
      input: z.object({
        userId: z.number(),
        rewardId: z.number(),
      }),
      responses: {
        201: z.custom<typeof redemptions.$inferSelect>(),
        400: errorSchemas.validation, // E.g. insufficient points
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/rewards',
      input: insertRewardSchema,
      responses: {
        201: z.custom<typeof rewards.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/rewards/:id',
      input: insertRewardSchema.partial(),
      responses: {
        200: z.custom<typeof rewards.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/rewards/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  redemptions: {
    list: {
      method: 'GET' as const,
      path: '/api/redemptions',
      responses: {
        200: z.array(z.object({
          id: z.number(),
          status: z.string(),
          createdAt: z.string().nullable(),
          user: z.custom<PublicUser>(),
          reward: z.custom<typeof rewards.$inferSelect>(),
        })),
      },
    },
    fulfill: {
      method: 'PATCH' as const,
      path: '/api/redemptions/:id/fulfill',
      responses: {
        200: z.custom<typeof redemptions.$inferSelect>(),
      }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
