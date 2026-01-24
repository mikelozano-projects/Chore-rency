import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { type Reward } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

export function useRewards() {
  return useQuery({
    queryKey: [api.rewards.list.path],
    queryFn: async () => {
      const res = await fetch(api.rewards.list.path);
      if (!res.ok) throw new Error("Failed to fetch rewards");
      return api.rewards.list.responses[200].parse(await res.json());
    },
  });
}

export function useRedeemReward() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ userId, rewardId }: { userId: number; rewardId: number }) => {
      const res = await fetch(api.rewards.redeem.path, {
        method: api.rewards.redeem.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, rewardId }),
      });

      if (!res.ok) {
        if (res.status === 400) {
          const error = await res.json();
          throw new Error(error.message || "Not enough points!");
        }
        throw new Error("Redemption failed");
      }
      
      return api.rewards.redeem.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.redemptions.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.auth.users.path] }); // Update user points
      toast({
        title: "Reward Claimed!",
        description: "Parent notified. Enjoy your reward!",
        className: "bg-green-500 text-white border-none",
      });
    },
    onError: (error) => {
      toast({
        title: "Oops!",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useRedemptions() {
  return useQuery({
    queryKey: [api.redemptions.list.path],
    queryFn: async () => {
      const res = await fetch(api.redemptions.list.path);
      if (!res.ok) throw new Error("Failed to fetch redemptions");
      return api.redemptions.list.responses[200].parse(await res.json());
    },
  });
}

export function useFulfillRedemption() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  return useMutation({
    mutationFn: async (id: number) => {
      const url = api.redemptions.fulfill.path.replace(":id", String(id));
      const res = await fetch(url, {
        method: api.redemptions.fulfill.method,
      });
      if (!res.ok) throw new Error("Failed to fulfill");
      return api.redemptions.fulfill.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.redemptions.list.path] });
      toast({ title: "Fulfilled", description: "Reward marked as given." });
    },
  });
}

export function useCreateReward() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (reward: any) => {
      const res = await fetch(api.rewards.create.path, {
        method: api.rewards.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reward),
      });
      if (!res.ok) throw new Error("Failed to create reward");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.rewards.list.path] });
      toast({ title: "Success", description: "Reward created successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}

export function useUpdateReward() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, ...reward }: { id: number } & any) => {
      const res = await fetch(buildUrl(api.rewards.update.path, { id }), {
        method: api.rewards.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reward),
      });
      if (!res.ok) throw new Error("Failed to update reward");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.rewards.list.path] });
      toast({ title: "Success", description: "Reward updated successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}

export function useDeleteReward() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(buildUrl(api.rewards.delete.path, { id }), {
        method: api.rewards.delete.method,
      });
      if (!res.ok) throw new Error("Failed to delete reward");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.rewards.list.path] });
      toast({ title: "Success", description: "Reward deleted successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}
