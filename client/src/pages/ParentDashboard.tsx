import { PageLayout } from "@/components/PageLayout";
import { useAuthStore, useUsers } from "@/hooks/use-auth";
import { useTasks, useUpdateTaskStatus, useResetTasks } from "@/hooks/use-tasks";
import { useRedemptions, useFulfillRedemption } from "@/hooks/use-rewards";
import { TaskCard } from "@/components/TaskCard";
import { cn } from "@/lib/utils";
import { Loader2, CheckCircle2, RotateCcw, AlertCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useMemo } from "react";

export default function ParentDashboard() {
  const { data: users } = useUsers();
  const { data: allTasks, isLoading: isLoadingTasks } = useTasks();
  const { mutate: updateTask, isPending: isUpdatingTask } = useUpdateTaskStatus();
  const { mutate: resetTasks, isPending: isResetting } = useResetTasks();
  
  const { data: redemptions, isLoading: isLoadingRedemptions } = useRedemptions();
  const { mutate: fulfillRedemption, isPending: isFulfilling } = useFulfillRedemption();

  const kids = users?.filter(u => u.role === "child") || [];
  
  const pendingApprovals = useMemo(() => 
    allTasks?.filter(t => t.status === "pending_approval") || [], 
    [allTasks]
  );
  
  const pendingRedemptions = useMemo(() => 
    redemptions?.filter(r => r.status === "pending") || [], 
    [redemptions]
  );

  if (isLoadingTasks || isLoadingRedemptions) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <PageLayout variant="parent">
      <div className="space-y-8">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight font-sans">Dashboard</h1>
            <p className="text-slate-500">Overview of family tasks and rewards.</p>
          </div>
          <Button 
            variant="outline" 
            onClick={() => resetTasks()} 
            disabled={isResetting}
            className="border-slate-300 hover:bg-white hover:border-slate-400"
          >
            {isResetting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-2 h-4 w-4" />}
            Reset Daily Chores
          </Button>
        </div>

        {/* Kids Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {kids.map(kid => (
            <Card key={kid.id} className="shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xl font-bold font-sans">{kid.username}</CardTitle>
                <div className="text-3xl">{kid.avatar}</div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-slate-900">{kid.points} pts</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {allTasks?.filter(t => t.assigneeId === kid.id && t.status === "completed").length} tasks completed today
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Column 1 & 2: Task Approvals */}
          <div className="lg:col-span-2 space-y-6">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="text-orange-500" />
              Approvals Needed
              <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full text-xs">
                {pendingApprovals.length}
              </span>
            </h2>

            {pendingApprovals.length === 0 ? (
              <div className="bg-white rounded-xl p-8 text-center border border-dashed border-slate-300">
                <p className="text-slate-500">No tasks waiting for approval.</p>
              </div>
            ) : (
              <div className="grid gap-4">
                {pendingApprovals.map(task => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    variant="parent"
                    isPending={isUpdatingTask}
                    onStatusChange={(status) => updateTask({ id: task.id, status })}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Column 3: Reward Fulfillment */}
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Clock className="text-purple-500" />
              Reward Requests
              <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full text-xs">
                {pendingRedemptions.length}
              </span>
            </h2>

            <div className="space-y-4">
              {pendingRedemptions.length === 0 ? (
                <div className="bg-white rounded-xl p-8 text-center border border-dashed border-slate-300">
                  <p className="text-slate-500 text-sm">No pending rewards.</p>
                </div>
              ) : (
                pendingRedemptions.map(redemption => (
                  <Card key={redemption.id} className="overflow-hidden border-l-4 border-l-purple-500">
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="font-bold text-slate-900">{redemption.reward.title}</p>
                          <p className="text-sm text-slate-500">
                            Requested by <span className="font-medium text-slate-700">{redemption.user.username}</span>
                          </p>
                        </div>
                        <div className="text-xs bg-slate-100 px-2 py-1 rounded">
                          {redemption.reward.tier}
                        </div>
                      </div>
                      <Button 
                        size="sm" 
                        className="w-full bg-purple-600 hover:bg-purple-700"
                        onClick={() => fulfillRedemption(redemption.id)}
                        disabled={isFulfilling}
                      >
                        {isFulfilling ? <Loader2 className="w-4 h-4 animate-spin" /> : "Mark Fulfilled"}
                      </Button>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
