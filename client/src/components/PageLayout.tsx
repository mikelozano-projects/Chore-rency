import React from "react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/hooks/use-auth";
import { LogOut } from "lucide-react";
import { useLocation } from "wouter";

interface PageLayoutProps {
  children: React.ReactNode;
  className?: string;
  variant?: "parent" | "kid";
}

export function PageLayout({ children, className, variant = "kid" }: PageLayoutProps) {
  const { user, logout } = useAuthStore();
  const [, setLocation] = useLocation();

  const handleLogout = () => {
    logout();
    setLocation("/");
  };

  return (
    <div className={cn(
      "min-h-screen transition-colors duration-500",
      variant === "kid" ? "bg-[#f0f9ff]" : "bg-slate-50"
    )}>
      {/* Navbar */}
      <header className={cn(
        "sticky top-0 z-50 w-full backdrop-blur-md border-b transition-colors",
        variant === "kid" 
          ? "bg-white/70 border-blue-100" 
          : "bg-white/80 border-slate-200"
      )}>
        <div className="container max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={cn(
              "w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white",
              variant === "kid" ? "bg-[hsl(var(--kid-blue))]" : "bg-slate-900"
            )}>
              L
            </div>
            <span className={cn(
              "font-bold text-lg hidden sm:inline-block",
              variant === "kid" ? "font-kid text-slate-700" : "font-sans text-slate-900"
            )}>
              Lozano Task Hub
            </span>
          </div>

          <div className="flex items-center gap-4">
            {user && (
              <div className="flex items-center gap-3 bg-white/50 px-3 py-1.5 rounded-full border border-black/5">
                <span className="text-xl">{user.avatar || "👤"}</span>
                <span className="font-medium text-sm">{user.username}</span>
              </div>
            )}
            
            <button 
              onClick={handleLogout}
              className="p-2 hover:bg-black/5 rounded-full transition-colors text-slate-500 hover:text-red-500"
              title="Switch User"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className={cn("container max-w-7xl mx-auto px-4 py-8", className)}>
        {children}
      </main>
    </div>
  );
}
