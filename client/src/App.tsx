import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuthStore } from "@/hooks/use-auth";
import { useEffect } from "react";
import Login from "@/pages/Login";
import KidDashboard from "@/pages/KidDashboard";
import ParentDashboard from "@/pages/ParentDashboard";
import NotFound from "@/pages/not-found";

// Protected Route Wrapper
function ProtectedRoute({ 
  component: Component, 
  requiredRole 
}: { 
  component: React.ComponentType<any>; 
  requiredRole?: "parent" | "child" 
}) {
  const { user } = useAuthStore();

  // Redirect to login if not authenticated
  if (!user) {
    return <Redirect to="/" />;
  }

  // Redirect if wrong role
  if (requiredRole && user.role !== requiredRole) {
    // If a kid tries to access parent dashboard, send them back to kid dashboard
    if (user.role === "child") return <Redirect to="/dashboard/kid" />;
    // If parent tries to access kid dashboard, that's actually fine for previewing, 
    // but typically they go to parent dashboard.
    if (user.role === "parent") return <Redirect to="/dashboard/parent" />;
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
  // Check hydration of auth store
  const { user } = useAuthStore();
  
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
