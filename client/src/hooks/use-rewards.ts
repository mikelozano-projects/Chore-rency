import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type Reward } from "@shared/routes";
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
