import { useGetCurrentCashSession } from "@workspace/api-client-react";
import { format, parseISO, isToday } from "date-fns";
import { es } from "date-fns/locale";
import {
  Ticket, Wallet, Users, TrendingUp, TrendingDown, ArrowUpRight,
  CalendarDays, Plus, Bike, Wrench, CheckCircle2, Clock, Circle,
  ArrowRight, ShieldAlert, MapPin,
} from "lucide-react";
import { Link } from "wouter";
import { formatCurrency } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";

type DashStats = {
  dailyStats: { date: string; income: number; expenses: number; net: number }[];
  totals: { income: number; expenses: number; net: number };
  lastMonthTotals: { income: number; expenses: number; net: number };
  newClients: { thisMonth: number; lastMonth: number };
  reservations: { thisMonth: number; lastMonth: number };
  todayStats: { reservations: number; income: number };
  weeklyReservations: { label: string; date: string; count: number }[];
  upcomingToday: { id: number; clientName: string; startTime: string; status: string; numPassengers: number } | null;
  statusBreakdown: Record<string, number>;
  fleet: { id: number; name: string; brand: string; model: string; status: "available" | "in_use" | "maintenance" }[];
  recentReservations: { id: number; clientName: string; date: string; startTime: string; status: string; totalPrice: number; paidAmount: number; numPassengers: number }[];
};

function useDashStats() {
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
  return useQuery<DashStats>({
    queryKey: ["/api/dashboard/stats"],
    queryFn: () => authFetch(`${base}/api/dashboard/stats`),
    refetchInterval: 60000,
  });
}

function trend(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendiente", confirmed: "Confirmado", in_progress: "En curso",
  completed: "Completado", cancelled: "Cancelado",
};
const STATUS_COLORS: Record<string, string> = {
  pending: "text-amber-600 bg-amber-50 border-amber-200",
  confirmed: "text-blue-600 bg-blue-50 border-blue-200",
  in_progress: "text-violet-600 bg-violet-50 border-violet-200",
  completed: "text-emerald-600 bg-emerald-50 border-emerald-200",
  cancelled: "text-rose-500 bg-rose-50 border-rose-200",
};

const FLEET_CFG = {
  available: { label: "Disponible", color: "text-emerald-600", dot: "bg-emerald-500", bg: "bg-emerald-50 border-emerald-200" },
  in_use: { label: "En tour", color: "text-blue-600", dot: "bg-blue-500", bg: "bg-blue-50 border-blue-200" },
  maintenance: { label: "Mantenimiento", color: "text-rose-500", dot: "bg-rose-500", bg: "bg-rose-50 border-rose-200" },
};

function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_COLORS[status] ?? "text-gray-500 bg-gray-50 border-gray-200";
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

const BarTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl shadow-lg px-3 py-2 text-sm">
      <p className="font-semibold text-foreground mb-0.5">{label}</p>
      <p className="text-primary font-bold">{payload[0].value} reserva{payload[0].value !== 1 ? "s" : ""}</p>
    </div>
  );
};

export default function Dashboard() {
  const { data: stats, isLoading } = useDashStats();
  const { data: cashSession } = useGetCurrentCashSession();

  const incomeTrend = trend(stats?.totals.income ?? 0, stats?.lastMonthTotals.income ?? 0);
  const clientsTrend = trend(stats?.newClients.thisMonth ?? 0, stats?.newClients.lastMonth ?? 0);
  const reservationsTrend = trend(stats?.reservations.thisMonth ?? 0, stats?.reservations.lastMonth ?? 0);

  const weekMax = Math.max(...(stats?.weeklyReservations?.map(d => d.count) ?? [1]), 1);

  const sessionBalance = cashSession
    ? (cashSession.openingBalance || 0) + (cashSession.totalIncome || 0) - (cashSession.totalExpenses || 0)
    : 0;

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 max-w-[1400px] mx-auto">

      {/* ── Header ────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-xs sm:text-sm mt-0.5 capitalize">
            {format(new Date(), "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Link href="/reservations">
            <span className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors shadow-sm cursor-pointer">
              <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Nueva Reserva</span><span className="sm:hidden">Nueva</span>
            </span>
          </Link>
          <Link href="/calendar">
            <span className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 bg-card border border-border rounded-xl font-semibold text-sm hover:bg-muted/60 transition-colors cursor-pointer">
              <CalendarDays className="w-4 h-4" /> Calendario
            </span>
          </Link>
        </div>
      </div>

      {/* ── KPI Cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Highlighted card (primary bg) */}
        <KpiCardHighlight
          title="Tours hoy"
          value={isLoading ? "…" : String(stats?.todayStats.reservations ?? 0)}
          sub={isLoading ? "" : `${formatCurrency(stats?.todayStats.income ?? 0)} ingresados`}
          icon={Ticket}
          href="/calendar"
        />
        <KpiCard
          title="Reservas (mes)"
          value={isLoading ? "…" : String(stats?.reservations.thisMonth ?? 0)}
          trendVal={reservationsTrend}
          icon={CalendarDays}
          href="/reservations"
        />
        <KpiCard
          title="Clientes nuevos"
          value={isLoading ? "…" : String(stats?.newClients.thisMonth ?? 0)}
          trendVal={clientsTrend}
          icon={Users}
        />
        <KpiCard
          title="Ingresos (mes)"
          value={isLoading ? "…" : formatCurrency(stats?.totals.income ?? 0)}
          trendVal={incomeTrend}
          icon={TrendingUp}
          href="/cash"
        />
      </div>

      {/* ── Middle row: Bar Chart + Upcoming Tour ────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Weekly bar chart */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display font-bold text-lg">Actividad Semanal</h2>
              <p className="text-sm text-muted-foreground">Reservas por día — últimos 7 días</p>
            </div>
            <Link href="/reservations">
              <span className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 cursor-pointer transition-colors">
                Ver todas <ArrowRight className="w-3 h-3" />
              </span>
            </Link>
          </div>

          {isLoading ? (
            <div className="h-52 flex items-center justify-center text-muted-foreground text-sm">Cargando...</div>
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={stats?.weeklyReservations ?? []} barCategoryGap="28%" margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<BarTooltip />} cursor={{ fill: "hsl(var(--muted))", radius: 8 }} />
                <Bar dataKey="count" radius={[8, 8, 4, 4]} maxBarSize={52}>
                  {(stats?.weeklyReservations ?? []).map((entry, i) => {
                    const isTodays = isToday(parseISO(entry.date));
                    const isMax = entry.count === weekMax && weekMax > 0;
                    return (
                      <Cell
                        key={i}
                        fill={isTodays ? "hsl(var(--primary))" : isMax ? "hsl(var(--primary) / 0.7)" : "hsl(var(--primary) / 0.25)"}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}

          {/* Week summary chips */}
          <div className="mt-4 flex gap-3 flex-wrap">
            {Object.entries(stats?.statusBreakdown ?? {}).map(([status, count]) => (
              <div key={status} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${STATUS_COLORS[status] ?? ""}`}>
                <span>{count}</span>
                <span>{STATUS_LABELS[status] ?? status}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Tour */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Próximo tour hoy</p>
            <span className="text-xs text-muted-foreground">{format(new Date(), "d MMM", { locale: es })}</span>
          </div>

          {isLoading ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">Cargando...</div>
          ) : stats?.upcomingToday ? (
            <>
              <div className="flex-1">
                <h3 className="text-xl font-display font-bold text-foreground leading-tight mb-1">
                  {stats.upcomingToday.clientName}
                </h3>
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{stats.upcomingToday.startTime} hrs</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <Users className="w-3.5 h-3.5" />
                  <span>{stats.upcomingToday.numPassengers} pasajero{stats.upcomingToday.numPassengers !== 1 ? "s" : ""}</span>
                </div>
                <StatusBadge status={stats.upcomingToday.status} />
              </div>
              <Link href="/calendar">
                <span className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors cursor-pointer shadow-sm">
                  <CalendarDays className="w-4 h-4" /> Ir al Calendario
                </span>
              </Link>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <div className="w-14 h-14 bg-muted rounded-2xl flex items-center justify-center mb-3">
                <CheckCircle2 className="w-7 h-7 text-muted-foreground/50" />
              </div>
              <p className="text-sm font-medium text-muted-foreground">Sin tours pendientes hoy</p>
              <Link href="/reservations">
                <span className="mt-3 text-xs text-primary hover:underline cursor-pointer">Crear reserva →</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* ── Bottom row: Recent Reservations + Fleet ───────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Recent Reservations */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold">Últimas Reservas</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Actividad reciente de clientes</p>
            </div>
            <Link href="/reservations">
              <span className="text-xs font-medium text-primary hover:underline cursor-pointer flex items-center gap-1">
                Ver todas <ArrowRight className="w-3 h-3" />
              </span>
            </Link>
          </div>
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Cargando...</div>
          ) : (stats?.recentReservations ?? []).length === 0 ? (
            <div className="p-10 text-center text-muted-foreground text-sm">
              <Ticket className="w-8 h-8 mx-auto mb-2 opacity-30" />
              No hay reservas aún
            </div>
          ) : (
            <div className="divide-y divide-border">
              {(stats?.recentReservations ?? []).map((res, i) => {
                const paid = (res.paidAmount || 0);
                const total = (res.totalPrice || 0);
                const pct = total > 0 ? Math.round((paid / total) * 100) : 0;
                return (
                  <div key={res.id} className="px-5 py-3.5 flex items-center gap-4 hover:bg-muted/30 transition-colors">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                      {res.clientName.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-foreground truncate">{res.clientName}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(res.date), "d MMM", { locale: es })} · {res.startTime} · {res.numPassengers} pax
                      </p>
                    </div>
                    <div className="text-right shrink-0 hidden sm:block">
                      <p className="text-sm font-bold text-foreground">{formatCurrency(total)}</p>
                      <p className="text-xs text-muted-foreground">{pct}% pagado</p>
                    </div>
                    <StatusBadge status={res.status} />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Fleet + Cash */}
        <div className="space-y-4">
          {/* Cash session */}
          <div className={`rounded-2xl p-5 border shadow-sm ${cashSession ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Wallet className={`w-4 h-4 ${cashSession ? "text-emerald-600" : "text-amber-600"}`} />
                <span className={`text-sm font-semibold ${cashSession ? "text-emerald-800" : "text-amber-800"}`}>
                  {cashSession ? "Caja abierta" : "Caja cerrada"}
                </span>
              </div>
              <Link href="/cash">
                <span className={`text-xs cursor-pointer hover:underline ${cashSession ? "text-emerald-600" : "text-amber-600"}`}>
                  Ir a caja →
                </span>
              </Link>
            </div>
            <p className={`text-2xl font-display font-bold ${cashSession ? "text-emerald-700" : "text-amber-700"}`}>
              {cashSession ? formatCurrency(sessionBalance) : "—"}
            </p>
            {cashSession && (
              <div className="mt-2 flex gap-3 text-xs">
                <span className="text-emerald-700">+{formatCurrency(cashSession.totalIncome || 0)} ingresos</span>
                <span className="text-rose-600">-{formatCurrency(cashSession.totalExpenses || 0)} gastos</span>
              </div>
            )}
          </div>

          {/* Moto fleet */}
          <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <h2 className="font-display font-bold text-sm">Estado de Flota</h2>
              <Link href="/motos">
                <span className="text-xs text-muted-foreground hover:text-primary cursor-pointer transition-colors">Ver motos →</span>
              </Link>
            </div>
            {isLoading ? (
              <div className="p-6 text-center text-muted-foreground text-xs">Cargando...</div>
            ) : (stats?.fleet ?? []).length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-xs">
                <Bike className="w-6 h-6 mx-auto mb-1 opacity-30" />
                Sin motos registradas
              </div>
            ) : (
              <div className="divide-y divide-border">
                {(stats?.fleet ?? []).slice(0, 6).map(moto => {
                  const cfg = FLEET_CFG[moto.status] ?? FLEET_CFG.available;
                  return (
                    <div key={moto.id} className="px-4 py-2.5 flex items-center gap-3">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${cfg.dot}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{moto.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{moto.brand} {moto.model}</p>
                      </div>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.color}`}>
                        {cfg.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}

/* ── Sub-components ──────────────────────────────────────────────── */

function KpiCardHighlight({ title, value, sub, icon: Icon, href }: { title: string; value: string; sub: string; icon: any; href?: string }) {
  const inner = (
    <div className="bg-primary text-primary-foreground rounded-2xl p-5 shadow-sm relative overflow-hidden cursor-pointer hover:shadow-md transition-shadow">
      <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 80% 20%, white 0%, transparent 55%)" }} />
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm font-medium text-primary-foreground/80">{title}</p>
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-primary-foreground/20 rounded-lg">
              <Icon className="w-4 h-4" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-primary-foreground/60" />
          </div>
        </div>
        <p className="text-4xl font-display font-bold">{value}</p>
        <p className="text-xs mt-1.5 text-primary-foreground/70">{sub}</p>
      </div>
    </div>
  );
  return href ? <Link href={href}><span className="block">{inner}</span></Link> : inner;
}

function KpiCard({ title, value, trendVal, icon: Icon, href }: { title: string; value: string; trendVal?: number; icon: any; href?: string }) {
  const positive = (trendVal ?? 0) >= 0;
  const inner = (
    <div className="bg-card border border-border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-muted rounded-lg border border-border">
            <Icon className="w-4 h-4 text-muted-foreground" />
          </div>
          <ArrowUpRight className="w-4 h-4 text-muted-foreground/50" />
        </div>
      </div>
      <p className="text-3xl font-display font-bold text-foreground">{value}</p>
      {trendVal !== undefined && (
        <div className={`mt-1.5 flex items-center gap-1 text-xs font-semibold ${positive ? "text-emerald-600" : "text-rose-500"}`}>
          {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          {Math.abs(trendVal)}% vs mes anterior
        </div>
      )}
    </div>
  );
  return href ? <Link href={href}><span className="block">{inner}</span></Link> : inner;
}
