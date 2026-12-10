import { PageLayout } from "@/components/PageLayout";
import { supportsPasskeys, usePasskeyRegistration, useUsers } from "@/hooks/use-auth";
import { useTasks, useUpdateTaskStatus, useResetTasks, useCreateTask, useUpdateTask, useDeleteTask } from "@/hooks/use-tasks";
import { useRedemptions, useFulfillRedemption, useCreateReward, useUpdateReward, useDeleteReward, useRewards } from "@/hooks/use-rewards";
import { LocalDateTime } from "@/components/LocalDateTime";
import { TaskCard } from "@/components/TaskCard";
import { cn } from "@/lib/utils";
import { Loader2, Fingerprint, CheckCircle2, RotateCcw, AlertCircle, Clock, Plus, Pencil, Trash2, ShoppingBag, Settings, User as UserIcon, Image as ImageIcon } from "lucide-react";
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
import { insertTaskSchema, insertRewardSchema, type Task, type Reward, type PublicUser } from "@shared/schema";
import * as z from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

const taskFormSchema = insertTaskSchema.extend({
  points: z.coerce.number().min(1),
  assigneeId: z.coerce.string(), // Changed to string for "both" option
});

const rewardFormSchema = insertRewardSchema.extend({
  cost: z.coerce.number().min(1),
});

const pinFormSchema = z.object({
  newPin: z.string().length(4, "PIN must be 4 digits").regex(/^\d+$/, "PIN must be numeric"),
});

const userEditSchema = z.object({
  points: z.number().int().min(0).max(2_147_483_647),
  avatar: z.string().optional(),
});

export default function ParentDashboard() {
  const { data: users } = useUsers();
  const registerPasskey = usePasskeyRegistration();
  const { data: allTasks, isLoading: isLoadingTasks } = useTasks();
  const { mutate: updateTaskStatus, isPending: isUpdatingStatus } = useUpdateTaskStatus();
  const { mutate: resetTasks, isPending: isResetting } = useResetTasks();
  const { mutate: createTask, isPending: isCreatingTask } = useCreateTask();
  const { mutate: updateTask, isPending: isUpdatingTask } = useUpdateTask();
  const { mutate: deleteTask, isPending: isDeletingTask } = useDeleteTask();
  
  const { data: rewards, isLoading: isLoadingRewards } = useRewards();
  const { data: redemptions, isLoading: isLoadingRedemptions } = useRedemptions();
  const { mutate: fulfillRedemption, isPending: isFulfilling } = useFulfillRedemption();
  const { mutate: createReward, isPending: isCreatingReward } = useCreateReward();
  const { mutate: updateReward, isPending: isUpdatingReward } = useUpdateReward();
  const { mutate: deleteReward, isPending: isDeletingReward } = useDeleteReward();

  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const [isRewardDialogOpen, setIsRewardDialogOpen] = useState(false);
  const [editingReward, setEditingReward] = useState<Reward | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isUserEditOpen, setIsUserEditOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<PublicUser | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const kids = users?.filter(u => u.role === "child") || [];
  
  const pendingApprovals = useMemo(() => 
    allTasks?.filter(t => t.status === "pending_approval") || [], 
    [allTasks]
  );

  const completedTasks = allTasks?.filter(task => task.status === "completed") || [];

  const activeTasks = useMemo(() => 
    allTasks?.filter(t => t.status === "assigned") || [], 
    [allTasks]
  );
  
  const pendingRedemptions = useMemo(() => 
    redemptions?.filter(r => r.status === "pending") || [], 
    [redemptions]
  );

  const taskForm = useForm<z.infer<typeof taskFormSchema>>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: "",
      description: "",
      points: 10,
      category: "daily",
      assigneeId: kids[0]?.id.toString() || "",
      status: "assigned",
    },
  });

  const rewardForm = useForm<z.infer<typeof rewardFormSchema>>({
    resolver: zodResolver(rewardFormSchema),
    defaultValues: {
      title: "",
      description: "",
      cost: 50,
      tier: "bronze",
    },
  });

  const pinForm = useForm<z.infer<typeof pinFormSchema>>({
    resolver: zodResolver(pinFormSchema),
    defaultValues: { newPin: "" },
  });

  const userForm = useForm<z.infer<typeof userEditSchema>>({
    resolver: zodResolver(userEditSchema),
    defaultValues: { points: 0, avatar: "" },
  });

  const { dirtyFields: userDirtyFields } = userForm.formState;

  const onImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, userId: number) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 1024 * 1024) {
      toast({ 
        title: "File too large", 
        description: "Please choose an image under 1MB",
        variant: "destructive"
      });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      updateUserMutation.mutate({ 
        id: userId, 
        data: { avatar: base64String } 
      });
    };
    reader.readAsDataURL(file);
  };

  const updatePinMutation = useMutation({
    mutationFn: async (newPin: string) => {
      const res = await fetch("/api/settings/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPin }),
      });
      if (!res.ok) throw new Error("Failed to update PIN");
    },
    onSuccess: () => {
      toast({ title: "PIN Updated", description: "Your parent PIN has been changed." });
      setIsSettingsOpen(false);
      pinForm.reset();
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: z.input<typeof api.auth.updateUser.input> }) => {
      const res = await fetch(buildUrl(api.auth.updateUser.path, { id }), {
        method: api.auth.updateUser.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => null);
        throw new Error(error?.message || "Failed to update user");
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [api.auth.users.path] });
      toast({ title: "User Updated", description: "Changes saved successfully." });
      setIsUserEditOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Could not save changes", description: error.message, variant: "destructive" });
    },
  });

  const onTaskSubmit = (values: z.infer<typeof taskFormSchema>) => {
    const assigneeIds = values.assigneeId === "both" ? kids.map(k => k.id) : [parseInt(values.assigneeId)];
    
    assigneeIds.forEach(id => {
      const taskData = { ...values, assigneeId: id };
      if (editingTask && assigneeIds.length === 1) {
        updateTask({ id: editingTask.id, ...taskData });
      } else {
        createTask(taskData);
      }
    });
    
    setIsTaskDialogOpen(false);
    setEditingTask(null);
    taskForm.reset();
  };

  const onRewardSubmit = (values: z.infer<typeof rewardFormSchema>) => {
    if (editingReward) {
      updateReward({ id: editingReward.id, ...values }, {
        onSuccess: () => {
          setIsRewardDialogOpen(false);
          setEditingReward(null);
          rewardForm.reset();
        }
      });
    } else {
      createReward(values, {
        onSuccess: () => {
          setIsRewardDialogOpen(false);
          rewardForm.reset();
        }
      });
    }
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    taskForm.reset({
      title: task.title,
      description: task.description || "",
      points: task.points,
      category: task.category,
      assigneeId: task.assigneeId?.toString() || "",
      status: task.status as any,
    });
    setIsTaskDialogOpen(true);
  };

  const handleCreateTask = () => {
    setEditingTask(null);
    taskForm.reset({
      title: "",
      description: "",
      points: 10,
      category: "daily",
      assigneeId: kids[0]?.id.toString() || "",
      status: "assigned",
    });
    setIsTaskDialogOpen(true);
  };

  const handleEditReward = (reward: Reward) => {
    setEditingReward(reward);
    rewardForm.reset({
      title: reward.title,
      description: reward.description || "",
      cost: reward.cost,
      tier: reward.tier,
    });
    setIsRewardDialogOpen(true);
  };

  const handleCreateReward = () => {
    setEditingReward(null);
    rewardForm.reset({
      title: "",
      description: "",
      cost: 50,
      tier: "bronze",
    });
    setIsRewardDialogOpen(true);
  };

  const handleEditUser = (user: PublicUser) => {
    setEditingUser(user);
    userForm.reset({
      points: user.points,
      avatar: user.avatar || "",
    });
    setIsUserEditOpen(true);
  };

  if (isLoadingTasks || isLoadingRedemptions || isLoadingRewards) {
    return (
      <div className="min-h-screen flex items-center justify-center island-scene">
        <Loader2 className="w-10 h-10 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <PageLayout variant="parent">
      <div className="space-y-8">
        {/* Header Section */}
        <div className="island-glass flex flex-col justify-between gap-5 rounded-3xl p-5 sm:p-7 xl:flex-row xl:items-center">
          <div>
            <h1 className="island-heading text-3xl sm:text-4xl">Parent dashboard</h1>
            <p className="mt-1 text-sm text-muted-foreground">Manage family chores, points, and rewards.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {supportsPasskeys() && (
              <Button variant="outline" disabled={registerPasskey.isPending} onClick={() => registerPasskey.mutate(undefined, {
                onSuccess: () => toast({ title: "Passkey added", description: "Use it the next time you unlock the parent dashboard." }),
                onError: (error) => toast({ title: "Passkey not added", description: error.message, variant: "destructive" }),
              })}>
                <Fingerprint className="mr-2 h-4 w-4" />
                {registerPasskey.isPending ? "Adding passkey…" : "Add a passkey"}
              </Button>
            )}
            <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Settings className="mr-2 h-4 w-4" />
                  Settings
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Parent Settings</DialogTitle>
                </DialogHeader>
                <Form {...pinForm}>
                  <form onSubmit={pinForm.handleSubmit(v => updatePinMutation.mutate(v.newPin))} className="space-y-4">
                    <FormField
                      control={pinForm.control}
                      name="newPin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Change Parent PIN</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter 4-digit PIN" maxLength={4} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="submit" disabled={updatePinMutation.isPending}>
                      {updatePinMutation.isPending ? <Loader2 className="animate-spin" /> : "Update PIN"}
                    </Button>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>

            <Dialog open={isTaskDialogOpen} onOpenChange={setIsTaskDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={handleCreateTask}>
                  <Plus className="mr-2 h-4 w-4" />
                  New Task
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>{editingTask ? "Edit Task" : "Create New Task"}</DialogTitle>
                </DialogHeader>
                <Form {...taskForm}>
                  <form onSubmit={taskForm.handleSubmit(onTaskSubmit)} className="space-y-4">
                    <FormField
                      control={taskForm.control}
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
                      control={taskForm.control}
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
                      control={taskForm.control}
                      name="assigneeId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Assign To</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select kid" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {kids.map(kid => (
                                <SelectItem key={kid.id} value={kid.id.toString()}>{kid.username}</SelectItem>
                              ))}
                              <SelectItem value="both">Both Mason & Max</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={taskForm.control}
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
                      <Button type="submit" disabled={isCreatingTask || isUpdatingTask}>
                        {(isCreatingTask || isUpdatingTask) ? <Loader2 className="animate-spin" /> : (editingTask ? "Update Task" : "Create Task")}
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>

            <Dialog open={isRewardDialogOpen} onOpenChange={setIsRewardDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={handleCreateReward} className="bg-[#ad4536] hover:bg-[#923628]">
                  <Plus className="mr-2 h-4 w-4" />
                  New Reward
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>{editingReward ? "Edit Reward" : "Create New Reward"}</DialogTitle>
                </DialogHeader>
                <Form {...rewardForm}>
                  <form onSubmit={rewardForm.handleSubmit(onRewardSubmit)} className="space-y-4">
                    <FormField
                      control={rewardForm.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Title</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. 30 Mins Screen Time" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={rewardForm.control}
                      name="cost"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Cost (Points)</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={rewardForm.control}
                      name="tier"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tier</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select tier" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="bronze">Bronze</SelectItem>
                              <SelectItem value="silver">Silver</SelectItem>
                              <SelectItem value="gold">Gold</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <DialogFooter>
                      <Button type="submit" disabled={isCreatingReward || isUpdatingReward}>
                        {(isCreatingReward || isUpdatingReward) ? <Loader2 className="animate-spin" /> : (editingReward ? "Update Reward" : "Create Reward")}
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
          {kids?.map(user => (
            <Card key={user.id} className="shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xl font-bold font-sans">{user.username}</CardTitle>
                <div className="relative group">
                  {user.avatar?.startsWith("data:image") || user.avatar?.startsWith("http") ? (
                    <img src={user.avatar} alt={user.username} className="w-12 h-12 rounded-full object-cover border-2 border-slate-100" />
                  ) : (
                    <div className="text-3xl w-12 h-12 flex items-center justify-center bg-slate-100 rounded-full">{user.avatar || "👤"}</div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-3xl font-bold text-slate-900">{user.points} pts</div>
                  <Button size="sm" variant="outline" onClick={() => handleEditUser(user)}
                    aria-label={`Edit points for ${user.username}`}>
                    <Pencil className="mr-2 h-3 w-3" />
                    Edit points
                  </Button>
                </div>
                {user.lastTaskResetAt && (
                  <p className="mt-2 text-sm text-slate-500">
                    Last task reset: <LocalDateTime value={user.lastTaskResetAt} />
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {allTasks?.filter(t => t.assigneeId === user.id && t.status === "completed").length} tasks completed today
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Dialog open={isUserEditOpen} onOpenChange={setIsUserEditOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit {editingUser?.username}</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col items-center gap-4 py-4">
              <div className="relative group">
                {editingUser?.avatar?.startsWith("data:image") || editingUser?.avatar?.startsWith("http") ? (
                  <img src={editingUser.avatar} alt={editingUser.username} className="w-24 h-24 rounded-full object-cover border-4 border-slate-100" />
                ) : (
                  <div className="text-6xl w-24 h-24 flex items-center justify-center bg-slate-100 rounded-full">{editingUser?.avatar || "👤"}</div>
                )}
                <label className="absolute inset-0 flex items-center justify-center bg-black/40 text-white rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                  <ImageIcon className="w-8 h-8" />
                  <input type="file" className="hidden" accept="image/*" onChange={(e) => editingUser && onImageUpload(e, editingUser.id)} />
                </label>
              </div>
              <p className="text-sm text-slate-500">Click to upload new photo</p>
            </div>
            <Form {...userForm}>
              <form onSubmit={userForm.handleSubmit(({ points, avatar }) => {
                if (!editingUser) return;
                if (!userDirtyFields.points && !userDirtyFields.avatar) {
                  setIsUserEditOpen(false);
                  return;
                }
                updateUserMutation.mutate({
                  id: editingUser.id,
                  data: {
                    ...(userDirtyFields.points && { points }),
                    ...(userDirtyFields.avatar && { avatar }),
                  },
                });
              })} className="space-y-4">
                <FormField
                  control={userForm.control}
                  name="points"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Points Balance</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="number"
                          min={0}
                          max={2_147_483_647}
                          step={1}
                          required
                          value={Number.isNaN(field.value) ? "" : field.value}
                          onChange={event => field.onChange(event.currentTarget.valueAsNumber)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={userForm.control}
                  name="avatar"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Avatar Emoji (optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter emoji" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={updateUserMutation.isPending}>
                  {updateUserMutation.isPending ? <Loader2 className="animate-spin" /> : "Save Changes"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Column 1 & 2: Task Approvals & Management */}
          <div className="lg:col-span-2 space-y-8">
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
                  {pendingApprovals.map(task => {
                    const kid = kids.find(k => k.id === task.assigneeId);
                    return (
                      <TaskCard
                        key={task.id}
                        task={task}
                        variant="parent"
                        isPending={isUpdatingStatus}
                        onStatusChange={(status) => updateTaskStatus({ id: task.id, status })}
                        assigneeName={kid?.username}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-6">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Clock className="text-primary" />
                Active Tasks
                <span className="bg-teal-100 text-teal-900 px-2 py-0.5 rounded-full text-xs">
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
                      {task.lastSubmittedAt && (
                        <p className="text-sm text-slate-500">
                          Last marked done: <LocalDateTime value={task.lastSubmittedAt} />
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button size="icon" variant="ghost" onClick={() => handleEditTask(task)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => deleteTask(task.id)} disabled={isDeletingTask}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
              {completedTasks.length > 0 && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-slate-900">Completed Tasks</h2>
                  {completedTasks.map(task => (
                    <Card key={task.id} className="p-4 shadow-sm">
                      <p className="font-bold text-slate-900">{task.title}</p>
                      <p className="text-sm text-slate-500">
                        {kids.find(kid => kid.id === task.assigneeId)?.username}
                      </p>
                      {task.lastSubmittedAt && (
                        <p className="text-sm text-slate-500">
                          Last marked done: <LocalDateTime value={task.lastSubmittedAt} />
                        </p>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-6">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <ShoppingBag className="text-pink-500" />
                Rewards Store
                <span className="bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full text-xs">
                  {rewards?.length || 0}
                </span>
              </h2>
              <div className="grid gap-4">
                {rewards?.map(reward => (
                  <Card key={reward.id} className="flex items-center justify-between p-4 bg-white shadow-sm">
                    <div>
                      <p className="font-bold text-slate-900">{reward.title}</p>
                      <p className="text-sm text-slate-500">
                        {reward.cost} pts • <span className="capitalize">{reward.tier}</span>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="icon" variant="ghost" onClick={() => handleEditReward(reward)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => deleteReward(reward.id)} disabled={isDeletingReward}>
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
              <Clock className="text-[#ad4536]" />
              Reward Requests
              <span className="bg-accent text-accent-foreground px-2 py-0.5 rounded-full text-xs">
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
                  <Card key={redemption.id} className="overflow-hidden border-l-4 border-l-[#ad4536]">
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
                        className="w-full bg-[#ad4536] hover:bg-[#923628]"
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
