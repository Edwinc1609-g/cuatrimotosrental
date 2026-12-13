import React from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout/AppLayout";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { BusinessSettingsProvider } from "@/contexts/BusinessSettingsContext";
import AuthPage from "@/pages/auth";
import Dashboard from "@/pages/dashboard";
import MotosPage from "@/pages/motos";
import RoutesPage from "@/pages/routes";
import AlliancesPage from "@/pages/alliances";
import ReservationsPage from "@/pages/reservations";
import CalendarPage from "@/pages/calendar";
import CashPage from "@/pages/cash";
import ReportsPage from "@/pages/reports";
import MaintenancePage from "@/pages/maintenance";
import PaymentMethodsPage from "@/pages/payment-methods";
import SettingsPage from "@/pages/settings";
import UsersPage from "@/pages/users";
import ClientsPage from "@/pages/clients";
import ExpensesPage from "@/pages/expenses";
import AnticipOsPage from "@/pages/anticipos";
import IncomePage from "@/pages/income";
import PaquetesPage from "@/pages/paquetes";
import { PayablesPage, ReceivablesPage } from "@/pages/debts";
import GuidePortalPage from "@/pages/guide-portal";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token, user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  React.useEffect(() => {
    if (!isLoading && !token) {
      setLocation("/auth");
    } else if (!isLoading && user?.role === "guide") {
      setLocation("/guia");
    }
  }, [isLoading, token, user, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!token || user?.role === "guide") return null;

  return <>{children}</>;
}

function AppRouter() {
  return (
    <Switch>
      <Route path="/guia" component={GuidePortalPage} />
      <Route path="/auth" component={AuthPage} />
      <Route>
        <ProtectedRoute>
          <BusinessSettingsProvider>
            <AppLayout>
              <Switch>
                <Route path="/" component={Dashboard} />
                <Route path="/motos" component={MotosPage} />
                <Route path="/routes" component={RoutesPage} />
                <Route path="/alliances" component={AlliancesPage} />
                <Route path="/reservations" component={ReservationsPage} />
                <Route path="/calendar" component={CalendarPage} />
                <Route path="/cash" component={CashPage} />
                <Route path="/reports" component={ReportsPage} />
                <Route path="/maintenance" component={MaintenancePage} />
                <Route path="/payment-methods" component={PaymentMethodsPage} />
                <Route path="/settings" component={SettingsPage} />
                <Route path="/users" component={UsersPage} />
                <Route path="/clients" component={ClientsPage} />
                <Route path="/income/debtors" component={ReceivablesPage} />
                <Route path="/expenses/creditors" component={PayablesPage} />
                <Route path="/expenses" component={ExpensesPage} />
                <Route path="/anticipos" component={AnticipOsPage} />
                <Route path="/income" component={IncomePage} />
                <Route path="/paquetes" component={PaquetesPage} />
                <Route component={NotFound} />
              </Switch>
            </AppLayout>
          </BusinessSettingsProvider>
        </ProtectedRoute>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
