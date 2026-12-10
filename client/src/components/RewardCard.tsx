import type { Reward } from "@shared/schema";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { Gift, Lock } from "lucide-react";

interface RewardCardProps {
  reward: Reward;
  userPoints: number;
  onRedeem: (id: number) => void;
  isPending: boolean;
}

export function RewardCard({ reward, userPoints, onRedeem, isPending }: RewardCardProps) {
  const canAfford = userPoints >= reward.cost;

  const getTierStyle = (tier: string) => {
    switch (tier) {
      case "gold": return "from-yellow-300 to-amber-500 shadow-amber-500/20";
      case "silver": return "from-slate-300 to-slate-400 shadow-slate-400/20";
      case "bronze": return "from-orange-300 to-orange-400 shadow-orange-400/20";
      default: return "from-slate-200 to-slate-300";
    }
  };

  return (
    <motion.div
      whileHover={canAfford ? { scale: 1.03, rotate: 1 } : {}}
      className={cn(
        "relative flex flex-col bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-soft transition-all",
        !canAfford && "opacity-80 grayscale-[0.5]"
      )}
    >
      <div className={cn(
        "h-24 w-full bg-gradient-to-br flex items-center justify-center text-white",
        getTierStyle(reward.tier)
      )}>
        <Gift className="w-12 h-12 drop-shadow-md" />
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <h3 className="font-kid font-bold text-xl text-slate-800 mb-1">{reward.title}</h3>
        <p className="text-sm text-slate-500 mb-4 flex-1">{reward.description}</p>
        
        <button
          onClick={() => onRedeem(reward.id)}
          disabled={!canAfford || isPending}
          className={cn(
            "w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all",
            canAfford 
              ? "bg-[hsl(var(--kid-blue))] text-white shadow-lg shadow-blue-500/25 hover:bg-blue-600 active:scale-95" 
              : "bg-slate-100 text-slate-400 cursor-not-allowed"
          )}
        >
          {!canAfford && <Lock className="w-4 h-4" />}
          <span>{reward.cost} Points</span>
        </button>
      </div>
    </motion.div>
  );
}
