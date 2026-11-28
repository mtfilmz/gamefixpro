import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { useEffect } from "react";
import { useAppUpdater, UpdateBanner } from "@/components/AppUpdater";
import Index from "./pages/Index.tsx";
import Auth from "./pages/Auth.tsx";
import NotFound from "./pages/NotFound.tsx";
import TrackRepair from "./pages/TrackRepair.tsx";

const queryClient = new QueryClient();

/** Bloquea el botón de retroceso de Android cuando el usuario ya está autenticado.
 *  En vez de ir al login, minimiza la app (comportamiento esperado en móvil). */
const BackButtonGuard = ({ isAuthenticated }: { isAuthenticated: boolean }) => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) return;

    const handlePopState = (e: PopStateEvent) => {
      // Si el usuario está autenticado y presiona retroceso, empujamos el estado
      // actual de nuevo para que no salga de la app hacia el login.
      if (location.pathname !== "/auth") {
        e.preventDefault();
        // Volvemos a empujar el estado actual para cancelar el retroceso
        window.history.pushState(null, "", location.pathname);
      }
    };

    // Empujamos un estado extra al entrar para tener algo que interceptar
    window.history.pushState(null, "", location.pathname);
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [isAuthenticated, location.pathname, navigate]);

  return null;
};

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-muted-foreground text-lg">Cargando...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return <>{children}</>;
};

const AppRoutes = () => {
  const { user } = useAuth();
  const { showBanner, updateInfo, dismiss } = useAppUpdater();
  return (
    <>
      {showBanner && updateInfo && (
        <UpdateBanner info={updateInfo} onDismiss={dismiss} />
      )}
      <BackButtonGuard isAuthenticated={!!user} />
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/track/:id" element={<TrackRepair />} />
        <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
        <Route path="*" element={<ProtectedRoute><NotFound /></ProtectedRoute>} />
      </Routes>
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
