import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useLogout, useSession } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { LogOut, Sun } from "lucide-react";
import { useLocation } from "wouter";

interface PageLayoutProps {
  children: ReactNode;
  className?: string;
  variant?: "parent" | "kid";
}

export function PageLayout({ children, className, variant = "kid" }: PageLayoutProps) {
  const { data: user } = useSession();
  const logout = useLogout();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  return (
    <div className={cn("island-scene island-dashboard min-h-dvh", variant === "parent" && "island-parent")}>
      <header className="island-nav sticky top-0 z-40">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-7">
          <div className="flex items-center gap-2.5">
            <span className="island-mark"><Sun size={19} aria-hidden="true" /></span>
            <span className="text-lg font-bold tracking-tight">Chore-rency</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            {user && <span className="hidden text-sm font-semibold sm:inline">{user.username}</span>}
            <button
              type="button"
              onClick={() => logout.mutate(undefined, {
                onSuccess: () => setLocation("/"),
                onError: () => toast({ title: "Could not switch profiles", variant: "destructive" }),
              })}
              disabled={logout.isPending}
              className="island-switch"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Switch profile
            </button>
          </div>
        </div>
      </header>
      <main className={cn("mx-auto max-w-7xl px-4 py-6 sm:px-7 sm:py-9", className)}>{children}</main>
    </div>
  );
}
