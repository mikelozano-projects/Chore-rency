# Lozano Task Hub

## Overview

A family task management and reward system designed for parents and children. Parents can assign tasks to kids, approve completed work, and manage a reward store. Kids have a playful dashboard to view tasks, mark them done, and redeem points for rewards. The app features role-based access with separate interfaces for parents (clean/professional) and kids (colorful/animated).

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight client-side routing)
- **State Management**: 
  - Zustand for auth state (persisted to localStorage)
  - TanStack Query for server state and caching
- **Styling**: Tailwind CSS with shadcn/ui component library
- **Animations**: Framer Motion for kid-friendly interactions
- **Fonts**: DM Sans (parents), Fredoka (kids) for role-based theming

### Backend Architecture
- **Runtime**: Node.js with Express 5
- **API Pattern**: REST endpoints defined in `shared/routes.ts` with Zod schemas
- **Build**: esbuild for server bundling, Vite for client

### Data Storage
- **Database**: PostgreSQL via Drizzle ORM
- **Schema Location**: `shared/schema.ts`
- **Migrations**: Drizzle Kit (`db:push` command)
- **Tables**: users, tasks, rewards, redemptions

### Authentication
- Simplified role-based login (no passwords for kids, PIN for parents)
- Auth state stored client-side via Zustand persist middleware
- No server-side sessions currently implemented

### Task Workflow
1. Parent assigns task → status: `assigned`
2. Kid marks done → status: `pending_approval`
3. Parent approves → status: `completed` (points awarded)

### Project Structure
```
client/src/          # React frontend
  components/        # Reusable UI components
  pages/             # Route components (Login, KidDashboard, ParentDashboard)
  hooks/             # Custom hooks (auth, tasks, rewards)
server/              # Express backend
  routes.ts          # API endpoint handlers
  storage.ts         # Database operations
  db.ts              # Drizzle connection
shared/              # Shared between client/server
  schema.ts          # Drizzle table definitions
  routes.ts          # API contract definitions with Zod
```

## External Dependencies

### Database
- PostgreSQL (required, connection via `DATABASE_URL` environment variable)
- Drizzle ORM for type-safe queries
- `connect-pg-simple` for potential session storage

### UI Components
- shadcn/ui (Radix primitives + Tailwind)
- Full component library in `client/src/components/ui/`

### Key Libraries
- `@tanstack/react-query`: Data fetching and caching
- `framer-motion`: Animations
- `zod`: Schema validation (shared between client/server)
- `zustand`: Client state management
- `wouter`: Client routing