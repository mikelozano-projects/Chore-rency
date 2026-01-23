import { useUsers, useLogin } from "@/hooks/use-auth";
import { useAuthStore } from "@/hooks/use-auth";
import { useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Loader2, ArrowLeft, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export default function Login() {
  const { data: users, isLoading } = useUsers();
  const { mutate: login, isPending } = useLogin();
  const [, setLocation] = useLocation();
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  const handleUserSelect = (username: string, role: string) => {
    if (role === "child") {
      // Direct login for kids
      login({ username }, {
        onSuccess: () => setLocation("/dashboard/kid")
      });
    } else {
      // Open PIN dialog for parents
      setSelectedUser(username);
      setPin("");
      setError("");
    }
  };

  const handleParentLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    
    login({ username: selectedUser, password: pin }, {
      onSuccess: () => setLocation("/dashboard/parent"),
      onError: () => {
        setError("Incorrect PIN");
        setPin("");
      }
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 animate-spin text-slate-300" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-4xl">
        <div className="text-center mb-12 space-y-4">
          <h1 className="text-5xl font-kid font-bold text-slate-800 tracking-tight">
            Who is here?
          </h1>
          <p className="text-xl text-slate-500">Tap your profile to start</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8 justify-items-center">
          {users?.map((user) => (
            <motion.button
              key={user.id}
              onClick={() => handleUserSelect(user.username, user.role)}
              whileHover={{ scale: 1.05, y: -5 }}
              whileTap={{ scale: 0.95 }}
              className="relative group w-full max-w-[240px]"
            >
              <div className={cn(
                "aspect-square rounded-[2rem] flex flex-col items-center justify-center gap-4 transition-all shadow-xl hover:shadow-2xl border-4",
                user.role === "child" 
                  ? "bg-white border-blue-100 hover:border-[hsl(var(--kid-blue))]" 
                  : "bg-slate-800 border-slate-700 hover:border-slate-600 text-white"
              )}>
                <div className="text-6xl filter drop-shadow-md">
                  {user.avatar || (user.role === "child" ? "👦" : "🛡️")}
                </div>
                <div className={cn(
                  "font-bold text-2xl font-kid",
                  user.role === "child" ? "text-slate-700" : "text-slate-100"
                )}>
                  {user.username}
                </div>
              </div>
              
              {/* Spinning loading indicator if this specific user is logging in */}
              {isPending && (
                <div className="absolute inset-0 bg-white/50 rounded-[2rem] flex items-center justify-center backdrop-blur-sm">
                  <Loader2 className="w-10 h-10 animate-spin text-primary" />
                </div>
              )}
            </motion.button>
          ))}
        </div>
      </div>

      <Dialog open={!!selectedUser} onOpenChange={(open) => !open && setSelectedUser(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <KeyRound className="w-6 h-6 text-slate-500" />
            </div>
            <DialogTitle className="text-xl font-bold font-sans">Enter Parent PIN</DialogTitle>
            <DialogDescription>
              Please verify it's really you, {selectedUser}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleParentLogin} className="space-y-4 pt-4">
            <Input
              type="password"
              placeholder="PIN (Try 1234)"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="text-center text-3xl tracking-[1em] h-16 rounded-xl font-mono"
              maxLength={4}
              autoFocus
            />
            {error && (
              <p className="text-red-500 text-sm text-center font-medium">{error}</p>
            )}
            <Button 
              type="submit" 
              className="w-full h-12 text-lg rounded-xl" 
              disabled={isPending || pin.length < 4}
            >
              {isPending ? <Loader2 className="animate-spin" /> : "Unlock Dashboard"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
