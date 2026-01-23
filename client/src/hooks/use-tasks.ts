import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type Task } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

// Fetch tasks, optionally filtered by userId
export function useTasks(userId?: number) {
  return useQuery({
    queryKey: [api.tasks.list.path, userId],
    queryFn: async () => {
      // Build query string manually or assume endpoint handles it? 
      // API definition uses `input` which implies query params for GET usually, 
      // but standard fetch doesn't auto-serialize body for GET.
      // Let's assume params for GET.
      const url = userId 
        ? `${api.tasks.list.path}?userId=${userId}` 
        : api.tasks.list.path;
        
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch tasks");
      return api.tasks.list.responses[200].parse(await res.json());
    },
  });
}

export function useUpdateTaskStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, status }: { id: number; status: "pending_approval" | "completed" | "assigned" }) => {
      const url = buildUrl(api.tasks.updateStatus.path, { id });
      const res = await fetch(url, {
        method: api.tasks.updateStatus.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) throw new Error("Failed to update status");
      return api.tasks.updateStatus.responses[200].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.tasks.list.path] });
      // Invalidate users to update points balance if task was completed
      if (variables.status === "completed") {
        queryClient.invalidateQueries({ queryKey: [api.auth.users.path] });
      }
      
      // Fun toast messages
      if (variables.status === "pending_approval") {
        toast({ title: "Great job!", description: "Mom & Dad will check it soon." });
      } else if (variables.status === "completed") {
        toast({ title: "Approved!", description: "Points have been added to the wallet." });
      }
    },
  });
}

export function useResetTasks() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch(api.tasks.reset.path, {
        method: api.tasks.reset.method,
      });
      if (!res.ok) throw new Error("Failed to reset");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.tasks.list.path] });
      toast({ title: "Tasks Reset", description: "All daily tasks have been reset for the day." });
    },
  });
}
