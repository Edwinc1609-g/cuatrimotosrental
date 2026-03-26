import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout/AppLayout";
import { BusinessSettingsProvider } from "@/contexts/BusinessSettingsContext";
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
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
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
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BusinessSettingsProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </BusinessSettingsProvider>
    </QueryClientProvider>
  );
}

export default App;
