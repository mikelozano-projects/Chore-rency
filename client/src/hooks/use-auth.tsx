import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '@shared/routes';
import type { User } from '@shared/schema';
import { useToast } from '@/hooks/use-toast';

// Simple global state store for the "Currently Selected User"
// In a real auth system, this would be handled by HTTP-only cookies and /api/me
interface AuthState {
  user: User | null;
  setUser: (user: User | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      setUser: (user) => set({ user }),
      logout: () => set({ user: null }),
    }),
    {
      name: 'lozano-auth-storage',
    }
  )
);

// Hook to fetch users list for the login screen
export function useUsers() {
  return useQuery({
    queryKey: [api.auth.users.path],
    queryFn: async () => {
      const res = await fetch(api.auth.users.path);
      if (!res.ok) throw new Error("Failed to fetch users");
      return api.auth.users.responses[200].parse(await res.json());
    },
  });
}

// Hook to perform login
export function useLogin() {
  const { setUser } = useAuthStore();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ username, password }: { username: string; password?: string }) => {
      const res = await fetch(api.auth.login.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      
      if (!res.ok) {
        if (res.status === 401) throw new Error("Incorrect password");
        throw new Error("Login failed");
      }
      
      return api.auth.login.responses[200].parse(await res.json());
    },
    onSuccess: (user) => {
      setUser(user);
      toast({
        title: `Welcome back, ${user.username}!`,
        description: "Let's get things done today.",
      });
    },
    onError: (error) => {
      toast({
        title: "Login Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
