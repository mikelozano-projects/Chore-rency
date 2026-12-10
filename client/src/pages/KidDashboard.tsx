import { useAuthStore } from "@/hooks/use-auth";
import { useTasks, useUpdateTaskStatus } from "@/hooks/use-tasks";
import { useRewards, useRedeemReward } from "@/hooks/use-rewards";
import { useUsers } from "@/hooks/use-auth";
import { PageLayout } from "@/components/PageLayout";
import { LocalDateTime } from "@/components/LocalDateTime";
import { TaskCard } from "@/components/TaskCard";
import { RewardCard } from "@/components/RewardCard";
import { useState, useMemo } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Star, Trophy, ListTodo } from "lucide-react";

export default function KidDashboard() {
  const { user } = useAuthStore();
  
  // We need to fetch the fresh user data to get updated points
  // The auth store might be stale.
  const { data: users } = useUsers();
  const currentUser = users?.find(u => u.id === user?.id) || user;
  
  const { data: tasks, isLoading: isLoadingTasks } = useTasks(user?.id);
  const { mutate: updateStatus, isPending: isUpdating } = useUpdateTaskStatus();
  
  const { data: rewards, isLoading: isLoadingRewards } = useRewards();
  const { mutate: redeem, isPending: isRedeeming } = useRedeemReward();

  const [activeTab, setActiveTab] = useState("tasks");

  const sortedTasks = useMemo(() => {
    if (!tasks) return [];
    // Sort: Assigned first, then pending, then completed
    return [...tasks].sort((a, b) => {
      const order = { assigned: 0, pending_approval: 1, completed: 2 };
      return order[a.status] - order[b.status];
    });
  }, [tasks]);

  if (isLoadingTasks || isLoadingRewards) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f0f9ff]">
        <Loader2 className="w-12 h-12 animate-spin text-[hsl(var(--kid-blue))]" />
      </div>
    );
  }

  return (
    <PageLayout variant="kid">
      {/* Hero / Balance Section */}
      <section className="mb-10 text-center relative">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-gradient-to-r from-blue-200 to-purple-200 blur-3xl opacity-30 rounded-full pointer-events-none" />
        
        <h1 className="text-4xl md:text-5xl font-kid font-bold text-slate-800 mb-2">
          Hi, {currentUser?.username}! 👋
        </h1>
        <p className="text-slate-500 text-lg mb-8">Ready to earn some stars?</p>
        
        <div className="inline-flex flex-col items-center justify-center p-8 bg-white rounded-3xl shadow-xl shadow-blue-500/10 border border-blue-100 min-w-[280px]">
          <span className="text-slate-400 text-sm font-bold uppercase tracking-widest mb-2">Your Wallet</span>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-50 shadow-inner flex items-center justify-center border border-slate-100 overflow-hidden">
              {currentUser?.avatar?.startsWith("http") ? (
                <img src={currentUser.avatar} alt={currentUser.username} className="w-full h-full object-cover" />
              ) : (
                <div className="text-4xl">{currentUser?.avatar || "👦"}</div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-7xl font-black text-slate-800 tracking-tight">{currentUser?.points || 0}</span>
              <Star className="w-12 h-12 fill-yellow-400 text-yellow-400 animate-pulse" />
            </div>
          </div>
          <span className="text-slate-400 font-medium mt-2">Points Available</span>
        </div>
      </section>

      {/* Main Content */}
      <Tabs defaultValue="tasks" className="max-w-4xl mx-auto" onValueChange={setActiveTab}>
        <div className="flex justify-center mb-8">
          <TabsList className="bg-white p-1.5 h-auto rounded-2xl shadow-sm border border-slate-100 gap-2">
            <TabsTrigger 
              value="tasks" 
              className="px-6 py-3 rounded-xl font-bold font-kid text-lg data-[state=active]:bg-[hsl(var(--kid-blue))] data-[state=active]:text-white transition-all"
            >
              <ListTodo className="w-5 h-5 mr-2" />
              My Tasks
            </TabsTrigger>
            <TabsTrigger 
              value="rewards" 
              className="px-6 py-3 rounded-xl font-bold font-kid text-lg data-[state=active]:bg-[hsl(var(--kid-purple))] data-[state=active]:text-white transition-all"
            >
              <Trophy className="w-5 h-5 mr-2" />
              Reward Store
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="tasks" className="space-y-6 focus-visible:outline-none">
          {currentUser?.lastTaskResetAt && (
            <p className="text-center text-sm text-slate-500">
              Last task reset: <LocalDateTime value={currentUser.lastTaskResetAt} />
            </p>
          )}
          <div className="grid gap-6 md:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {sortedTasks.map((task) => (
                <TaskCard 
                  key={task.id} 
                  task={task} 
                  variant="kid"
                  isPending={isUpdating}
                  onStatusChange={(status) => updateStatus({ id: task.id, status })}
                />
              ))}
            </AnimatePresence>
            
            {sortedTasks.length === 0 && (
              <div className="col-span-full text-center py-20 bg-white/50 rounded-3xl border border-dashed border-slate-300">
                <p className="text-slate-500 text-xl font-kid">All done for today! 🎉</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="rewards" className="focus-visible:outline-none">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {rewards?.map((reward) => (
              <RewardCard
                key={reward.id}
                reward={reward}
                userPoints={currentUser?.points || 0}
                onRedeem={(id) => redeem({ userId: currentUser!.id, rewardId: id })}
                isPending={isRedeeming}
              />
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </PageLayout>
  );
}
