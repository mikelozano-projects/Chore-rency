import { PageLayout } from "@/components/PageLayout";
import { useAuthStore, useUsers } from "@/hooks/use-auth";
import { useTasks, useUpdateTaskStatus, useResetTasks, useCreateTask, useUpdateTask, useDeleteTask } from "@/hooks/use-tasks";
import { useRedemptions, useFulfillRedemption } from "@/hooks/use-rewards";
import { TaskCard } from "@/components/TaskCard";
import { cn } from "@/lib/utils";
import { Loader2, CheckCircle2, RotateCcw, AlertCircle, Clock, Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertTaskSchema, type Task } from "@shared/schema";
import * as z from "zod";

const taskFormSchema = insertTaskSchema.extend({
  points: z.coerce.number().min(1),
  assigneeId: z.coerce.number(),
});

export default function ParentDashboard() {
  const { data: users } = useUsers();
  const { data: allTasks, isLoading: isLoadingTasks } = useTasks();
  const { mutate: updateTaskStatus, isPending: isUpdatingStatus } = useUpdateTaskStatus();
  const { mutate: resetTasks, isPending: isResetting } = useResetTasks();
  const { mutate: createTask, isPending: isCreating } = useCreateTask();
  const { mutate: updateTask, isPending: isUpdating } = useUpdateTask();
  const { mutate: deleteTask, isPending: isDeleting } = useDeleteTask();
  
  const { data: redemptions, isLoading: isLoadingRedemptions } = useRedemptions();
  const { mutate: fulfillRedemption, isPending: isFulfilling } = useFulfillRedemption();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const kids = users?.filter(u => u.role === "child") || [];
  
  const pendingApprovals = useMemo(() => 
    allTasks?.filter(t => t.status === "pending_approval") || [], 
    [allTasks]
  );

  const activeTasks = useMemo(() => 
    allTasks?.filter(t => t.status === "assigned") || [], 
    [allTasks]
  );
  
  const pendingRedemptions = useMemo(() => 
    redemptions?.filter(r => r.status === "pending") || [], 
    [redemptions]
  );

  const form = useForm<z.infer<typeof taskFormSchema>>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: "",
      description: "",
      points: 10,
      category: "daily",
      assigneeId: kids[0]?.id || 0,
      status: "assigned",
    },
  });

  const onSubmit = (values: z.infer<typeof taskFormSchema>) => {
    if (editingTask) {
      updateTask({ id: editingTask.id, ...values }, {
        onSuccess: () => {
          setIsDialogOpen(false);
          setEditingTask(null);
          form.reset();
        }
      });
    } else {
      createTask(values, {
        onSuccess: () => {
          setIsDialogOpen(false);
          form.reset();
        }
      });
    }
  };

  const handleEdit = (task: Task) => {
    setEditingTask(task);
    form.reset({
      title: task.title,
      description: task.description || "",
      points: task.points,
      category: task.category,
      assigneeId: task.assigneeId || 0,
      status: task.status as any,
    });
    setIsDialogOpen(true);
  };

  const handleCreate = () => {
    setEditingTask(null);
    form.reset({
      title: "",
      description: "",
      points: 10,
      category: "daily",
      assigneeId: kids[0]?.id || 0,
      status: "assigned",
    });
    setIsDialogOpen(true);
  };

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
          <div className="flex gap-2">
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={handleCreate} className="bg-green-600 hover:bg-green-700">
                  <Plus className="mr-2 h-4 w-4" />
                  New Task
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>{editingTask ? "Edit Task" : "Create New Task"}</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Title</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Make Bed" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="points"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Points</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="assigneeId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Assign To</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value.toString()}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select kid" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {kids.map(kid => (
                                <SelectItem key={kid.id} value={kid.id.toString()}>{kid.username}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="category"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Category</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select category" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="daily">Daily</SelectItem>
                              <SelectItem value="academic">Academic</SelectItem>
                              <SelectItem value="bonus">Bonus</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <DialogFooter>
                      <Button type="submit" disabled={isCreating || isUpdating}>
                        {(isCreating || isUpdating) ? <Loader2 className="animate-spin" /> : (editingTask ? "Update Task" : "Create Task")}
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>

            <Button 
              variant="outline" 
              onClick={() => resetTasks()} 
              disabled={isResetting}
              className="border-slate-300 hover:bg-white hover:border-slate-400"
            >
              {isResetting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-2 h-4 w-4" />}
              Reset Daily
            </Button>
          </div>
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
          {/* Column 1 & 2: Task Approvals & Management */}
          <div className="lg:col-span-2 space-y-6">
            <div className="space-y-6">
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
                      isPending={isUpdatingStatus}
                      onStatusChange={(status) => updateTaskStatus({ id: task.id, status })}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-6 pt-8">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Clock className="text-blue-500" />
                Active Tasks
                <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs">
                  {activeTasks.length}
                </span>
              </h2>
              <div className="grid gap-4">
                {activeTasks.map(task => (
                  <Card key={task.id} className="flex items-center justify-between p-4 bg-white shadow-sm">
                    <div>
                      <p className="font-bold text-slate-900">{task.title}</p>
                      <p className="text-sm text-slate-500">
                        {task.points} pts • {task.category} • {kids.find(k => k.id === task.assigneeId)?.username}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="icon" variant="ghost" onClick={() => handleEdit(task)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => deleteTask(task.id)} disabled={isDeleting}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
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
                        <div className="text-xs bg-slate-100 px-2 py-1 rounded capitalize">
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
