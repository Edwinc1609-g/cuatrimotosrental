import { 
  useListReservations, 
  useGetCurrentCashSession, 
  useListMaintenanceRecords 
} from "@workspace/api-client-react";
import { format } from "date-fns";
import { Ticket, Wallet, Wrench, ArrowRight, CalendarDays } from "lucide-react";
import { Link } from "wouter";
import { formatCurrency } from "@/lib/utils";
import { BadgeStatus } from "@/components/ui/badge-status";

export default function Dashboard() {
  const today = format(new Date(), "yyyy-MM-dd");
  
  const { data: reservations, isLoading: loadingRes } = useListReservations({ startDate: today, endDate: today });
  const { data: cashSession, isLoading: loadingCash } = useGetCurrentCashSession();
  const { data: maintenance, isLoading: loadingMaint } = useListMaintenanceRecords({ status: "in_progress" });

  const pendingRevenue = reservations
    ?.filter(r => r.status !== 'cancelled')
    ?.reduce((sum, r) => sum + r.pendingAmount, 0) || 0;

  const todayTours = reservations?.filter(r => r.status !== 'cancelled').length || 0;

  return (
    <div className="p-6 space-y-6">
      {/* Hero Header */}
      <div className="relative rounded-3xl overflow-hidden bg-primary text-primary-foreground shadow-xl">
        <div className="absolute inset-0 z-0 opacity-20 bg-[url('/images/dashboard-hero.png')] bg-cover bg-center mix-blend-overlay" />
        <div className="relative z-10 p-8 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold mb-2">Resumen de Hoy</h1>
            <p className="text-primary-foreground/80 text-lg">{format(new Date(), "EEEE, d 'de' MMMM yyyy")}</p>
          </div>
          <div className="flex gap-3">
            <Link href="/reservations">
              <span className="px-5 py-2.5 bg-white text-primary rounded-xl font-semibold hover:bg-white/90 transition-colors shadow-lg cursor-pointer inline-flex items-center gap-2">
                <Ticket className="w-4 h-4" />
                Nueva Reserva
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Tours Hoy" 
          value={loadingRes ? "..." : todayTours.toString()} 
          icon={Ticket} 
          color="bg-blue-500" 
        />
        <StatCard 
          title="Estado de Caja" 
          value={loadingCash ? "..." : cashSession ? "Abierta" : "Cerrada"} 
          subtitle={cashSession ? `Base: ${formatCurrency(cashSession.openingBalance)}` : "Requiere apertura"}
          icon={Wallet} 
          color={cashSession ? "bg-emerald-500" : "bg-amber-500"} 
        />
        <StatCard 
          title="Motos en Mantenimiento" 
          value={loadingMaint ? "..." : (maintenance?.length || 0).toString()} 
          icon={Wrench} 
          color="bg-rose-500" 
        />
        <StatCard 
          title="Pendiente de Cobro (Hoy)" 
          value={loadingRes ? "..." : formatCurrency(pendingRevenue)} 
          icon={ArrowRight} 
          color="bg-indigo-500" 
        />
      </div>

      {/* Quick Access & Recent Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Reservations List */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-border flex justify-between items-center bg-muted/30">
            <h2 className="font-display font-bold text-lg">Próximas Reservas (Hoy)</h2>
            <Link href="/reservations">
              <span className="text-sm text-primary hover:underline cursor-pointer font-medium">Ver todas</span>
            </Link>
          </div>
          <div className="p-0 overflow-y-auto flex-1">
            {loadingRes ? (
              <div className="p-8 text-center text-muted-foreground">Cargando...</div>
            ) : reservations && reservations.length > 0 ? (
              <div className="divide-y divide-border">
                {reservations.slice(0, 5).map(res => (
                  <div key={res.id} className="p-4 hover:bg-muted/50 transition-colors flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold">
                        {res.startTime}
                      </div>
                      <div>
                        <p className="font-bold text-foreground">{res.clientName}</p>
                        <p className="text-sm text-muted-foreground">{res.tourRoute?.name} • Moto: {res.moto?.name}</p>
                      </div>
                    </div>
                    <BadgeStatus status={res.status} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center flex flex-col items-center">
                <Ticket className="w-12 h-12 text-muted-foreground/30 mb-3" />
                <p className="text-muted-foreground">No hay reservas para hoy.</p>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions Panel */}
        <div className="bg-card border border-border rounded-2xl shadow-sm p-5">
          <h2 className="font-display font-bold text-lg mb-4">Acciones Rápidas</h2>
          <div className="space-y-3">
            <QuickAction href="/calendar" icon={CalendarDays} title="Ver Calendario" desc="Gestiona la disponibilidad" />
            <QuickAction href="/cash" icon={Wallet} title="Módulo de Caja" desc="Registrar ingresos o gastos" />
            <QuickAction href="/maintenance" icon={Wrench} title="Reportar Falla" desc="Añadir moto a mantenimiento" />
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, subtitle, icon: Icon, color }: any) {
  return (
    <div className="bg-card border border-border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex items-start gap-4">
      <div className={`p-3 rounded-xl text-white ${color} shadow-inner`}>
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-sm text-muted-foreground font-medium">{title}</p>
        <h3 className="text-2xl font-bold font-display text-foreground mt-1">{value}</h3>
        {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}

function QuickAction({ href, icon: Icon, title, desc }: any) {
  return (
    <Link href={href}>
      <span className="flex items-center gap-4 p-4 rounded-xl border border-border bg-background hover:border-primary hover:shadow-md transition-all cursor-pointer group">
        <div className="p-2 bg-muted rounded-lg group-hover:bg-primary/10 group-hover:text-primary transition-colors">
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h4 className="font-semibold text-foreground">{title}</h4>
          <p className="text-xs text-muted-foreground">{desc}</p>
        </div>
      </span>
    </Link>
  );
}
