import type { Task } from "@shared/schema";
import { LocalDateTime } from "@/components/LocalDateTime";
import { cn } from "@/lib/utils";
import { Check, Clock, Star, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";

interface TaskCardProps {
  task: Task;
  onStatusChange: (status: "pending_approval" | "completed" | "assigned") => void;
  variant?: "kid" | "parent";
  isPending?: boolean;
  assigneeName?: string;
}

export function TaskCard({ task, onStatusChange, variant = "kid", isPending, assigneeName }: TaskCardProps) {
  const isKid = variant === "kid";
  
  const getCategoryColor = (category: string) => {
    switch (category) {
      case "daily": return "bg-[hsl(var(--kid-blue))]";
      case "academic": return "bg-[hsl(var(--kid-green))]";
      case "bonus": return "bg-[hsl(var(--kid-orange))]";
      default: return "bg-slate-500";
    }
  };

  const getStatusContent = () => {
    if (task.status === "completed") {
      return (
        <div className="flex items-center gap-2 text-green-600 font-bold bg-green-50 px-4 py-2 rounded-full">
          <Check className="w-5 h-5" />
          <span>Done!</span>
        </div>
      );
    }

    if (task.status === "pending_approval") {
      if (isKid) {
        return (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-yellow-600 font-bold bg-yellow-50 px-4 py-2 rounded-full">
              <Clock className="w-5 h-5" />
              <span>Waiting for Mom/Dad</span>
            </div>
            <button
              onClick={() => onStatusChange("assigned")}
              disabled={isPending}
              className="text-slate-400 text-xs hover:text-slate-600 underline transition-colors"
            >
              Oops! I didn't finish this yet. (Undo)
            </button>
          </div>
        );
      } else {
        return (
          <div className="flex flex-wrap gap-2">
             <button
              onClick={() => onStatusChange("assigned")}
              disabled={isPending}
              className="px-4 py-2 rounded-lg font-bold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
            >
              Reject
            </button>
            <button
              onClick={() => onStatusChange("completed")}
              disabled={isPending}
              className="px-6 py-2 rounded-lg font-bold text-white bg-green-500 hover:bg-green-600 shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 active:translate-y-0"
            >
              Approve (+{task.points})
            </button>
          </div>
        );
      }
    }

    // Status is 'assigned' (Todo)
    if (isKid) {
      return (
        <button
          onClick={() => onStatusChange("pending_approval")}
          disabled={isPending}
          className={cn(
            "w-full py-3 rounded-xl font-kid font-bold text-lg text-white shadow-lg transition-all transform active:scale-95 hover:-translate-y-1",
            getCategoryColor(task.category)
          )}
        >
          {isPending ? "Updating..." : "I Did It!"}
        </button>
      );
    }

    return (
      <div className="text-slate-400 italic text-sm">
        Not done yet
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "relative overflow-hidden task-surface rounded-2xl border transition-all duration-300",
        isKid ? "p-6 shadow-soft hover:shadow-md border-slate-100" : "p-4 border-slate-200"
      )}
    >
      {/* Category Tag */}
      <div className={cn(
        "absolute top-0 left-0 px-4 py-1 rounded-br-2xl text-xs font-bold text-white uppercase tracking-wider",
        getCategoryColor(task.category)
      )}>
        {task.category}
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <div className="flex justify-between items-start">
          <div>
            <h3 className={cn(
              "font-bold leading-tight",
              isKid ? "text-xl text-slate-800 font-kid" : "text-base text-slate-900"
            )}>
              {task.title}
            </h3>
            {assigneeName && !isKid && (
              <div className="flex items-center gap-1 text-orange-600 font-medium text-xs mt-0.5">
                <Clock className="w-3 h-3" />
                <span>Requested by {assigneeName}</span>
              </div>
            )}
            {task.lastSubmittedAt && (
              <p className="text-slate-500 text-sm mt-1">
                Last marked done: <LocalDateTime value={task.lastSubmittedAt} />
              </p>
            )}
            {task.description && (
              <p className="text-slate-500 text-sm mt-1">{task.description}</p>
            )}
          </div>
          <div className="flex items-center gap-1 bg-yellow-50 text-yellow-700 px-3 py-1 rounded-full border border-yellow-100 shadow-sm">
            <span className="font-bold text-lg">{task.points}</span>
            <Star className="w-4 h-4 fill-yellow-500 text-yellow-500" />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-50">
          {getStatusContent()}
        </div>
      </div>
    </motion.div>
  );
}
