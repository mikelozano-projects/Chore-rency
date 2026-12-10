import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useSession } from "@/hooks/use-auth";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import Login from "@/pages/Login";
import KidDashboard from "@/pages/KidDashboard";
import ParentDashboard from "@/pages/ParentDashboard";
import NotFound from "@/pages/not-found";

function ProtectedRoute({
  component: Component,
  requiredRole,
}: {
  component: React.ComponentType;
  requiredRole: "parent" | "child";
}) {
  const { data: user, isPending } = useSession();
  if (isPending) {
    return <div className="island-scene grid min-h-dvh place-items-center" role="status" aria-label="Checking session">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>;
  }
  if (!user) return <Redirect to="/" />;
  if (user.role !== requiredRole) {
    return <Redirect to={user.role === "parent" ? "/dashboard/parent" : "/dashboard/kid"} />;
  }
  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Login} />
      
      {/* Protected Routes */}
      <Route path="/dashboard/kid">
        {() => <ProtectedRoute component={KidDashboard} requiredRole="child" />}
      </Route>
      
      <Route path="/dashboard/parent">
        {() => <ProtectedRoute component={ParentDashboard} requiredRole="parent" />}
      </Route>

      {/* Fallback */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  useEffect(() => {
    // Earlier versions cached full user records. Authentication now lives in a server session.
    try { localStorage.removeItem("lozano-auth-storage"); } catch { /* Storage may be disabled. */ }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
