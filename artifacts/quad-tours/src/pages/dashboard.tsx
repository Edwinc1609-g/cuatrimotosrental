import { useState } from "react";
import { useListReservations, useGetCurrentCashSession, useListMaintenanceRecords } from "@workspace/api-client-react";
import { format, subDays, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Ticket, Wallet, Wrench, TrendingUp, TrendingDown, Users, BarChart2, ArrowRight, CalendarDays, Plus } from "lucide-react";
import { Link } from "wouter";
import { formatCurrency } from "@/lib/utils";
import { BadgeStatus } from "@/components/ui/badge-status";
import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";

type DashStats = {
  dailyStats: { date: string; income: number; expenses: number; net: number }[];
  totals: { income: number; expenses: number; net: number };
  lastMonthTotals: { income: number; expenses: number; net: number };
  newClients: { thisMonth: number; lastMonth: number };
  reservations: { thisMonth: number; lastMonth: number };
  todayStats: { reservations: number; income: number };
};

function useDashStats() {
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
  return useQuery<DashStats>({
    queryKey: ["/api/dashboard/stats"],
    queryFn: () => authFetch(`${base}/api/dashboard/stats`).then(r => r.json()),
    refetchInterval: 60000,
  });
}

function trend(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

function TrendBadge({ value }: { value: number }) {
  const positive = value >= 0;
  return (
    <span className={`flex items-center gap-0.5 text-xs font-semibold ${positive ? "text-emerald-600" : "text-rose-500"}`}>
      {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {Math.abs(value)}% vs mes ant.
    </span>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl shadow-lg p-3 text-sm min-w-[160px]">
      <p className="font-semibold mb-2 text-foreground">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex justify-between gap-4">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-bold">{formatCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const today = format(new Date(), "yyyy-MM-dd");
  const [chartPeriod, setChartPeriod] = useState<7 | 30>(30);

  const { data: reservations, isLoading: loadingRes } = useListReservations({ startDate: today, endDate: today });
  const { data: cashSession } = useGetCurrentCashSession();
  const { data: maintenance } = useListMaintenanceRecords({ status: "in_progress" });
  const { data: stats, isLoading: loadingStats } = useDashStats();

  const todayTours = reservations?.filter(r => r.status !== "cancelled").length || 0;
  const sessionBalance = cashSession
    ? (cashSession.openingBalance || 0) + (cashSession.totalIncome || 0) - (cashSession.totalExpenses || 0)
    : 0;

  const chartData = (stats?.dailyStats ?? [])
    .slice(chartPeriod === 7 ? -7 : 0)
    .map(d => ({
      ...d,
      label: format(parseISO(d.date), "dd/MM"),
    }));

  const incomeTrend = trend(stats?.totals.income ?? 0, stats?.lastMonthTotals.income ?? 0);
  const expensesTrend = trend(stats?.totals.expenses ?? 0, stats?.lastMonthTotals.expenses ?? 0);
  const clientsTrend = trend(stats?.newClients.thisMonth ?? 0, stats?.newClients.lastMonth ?? 0);
  const reservationsTrend = trend(stats?.reservations.thisMonth ?? 0, stats?.reservations.lastMonth ?? 0);

  return (
    <div className="p-6 space-y-6">

      {/* Hero strip */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-primary via-primary to-orange-600 text-primary-foreground shadow-xl">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 70% 50%, white 0%, transparent 60%)" }} />
        <div className="relative z-10 p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-primary-foreground/70 text-sm mb-1">{format(new Date(), "EEEE, d 'de' MMMM", { locale: es })}</p>
            <h1 className="text-2xl md:text-3xl font-display font-bold">Panel de Control</h1>
          </div>
          <div className="flex gap-3 flex-wrap">
            <div className="bg-white/10 backdrop-blur rounded-xl px-4 py-2.5 text-center">
              <p className="text-xs text-primary-foreground/70 leading-none mb-0.5">Tours hoy</p>
              <p className="text-2xl font-bold leading-none">{loadingRes ? "…" : todayTours}</p>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-xl px-4 py-2.5 text-center">
              <p className="text-xs text-primary-foreground/70 leading-none mb-0.5">Ingreso hoy</p>
              <p className="text-2xl font-bold leading-none">{loadingStats ? "…" : formatCurrency(stats?.todayStats.income ?? 0)}</p>
            </div>
            <Link href="/reservations">
              <span className="px-4 py-2.5 bg-white text-primary rounded-xl font-semibold hover:bg-white/90 transition-colors shadow-lg cursor-pointer inline-flex items-center gap-2 text-sm h-full">
                <Plus className="w-4 h-4" /> Nueva Reserva
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Ingresos (mes)"
          value={loadingStats ? "…" : formatCurrency(stats?.totals.income ?? 0)}
          trend={<TrendBadge value={incomeTrend} />}
          icon={TrendingUp}
          color="emerald"
        />
        <KpiCard
          title="Gastos (mes)"
          value={loadingStats ? "…" : formatCurrency(stats?.totals.expenses ?? 0)}
          trend={<TrendBadge value={-expensesTrend} />}
          icon={TrendingDown}
          color="rose"
        />
        <KpiCard
          title="Clientes nuevos"
          value={loadingStats ? "…" : (stats?.newClients.thisMonth ?? 0).toString()}
          trend={<TrendBadge value={clientsTrend} />}
          icon={Users}
          color="blue"
        />
        <KpiCard
          title="Reservas (mes)"
          value={loadingStats ? "…" : (stats?.reservations.thisMonth ?? 0).toString()}
          trend={<TrendBadge value={reservationsTrend} />}
          icon={Ticket}
          color="violet"
        />
      </div>

      {/* Chart + side panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Income vs Expenses Chart */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl shadow-sm p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display font-bold text-lg">Ingresos vs Gastos</h2>
              <p className="text-sm text-muted-foreground">Últimos {chartPeriod} días</p>
            </div>
            <div className="flex gap-1 bg-muted rounded-xl p-1">
              {([7, 30] as const).map(p => (
                <button key={p} onClick={() => setChartPeriod(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${chartPeriod === p ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  {p}d
                </button>
              ))}
            </div>
          </div>

          {loadingStats ? (
            <div className="h-52 flex items-center justify-center text-muted-foreground text-sm">Cargando datos...</div>
          ) : chartData.length === 0 || chartData.every(d => d.income === 0 && d.expenses === 0) ? (
            <div className="h-52 flex flex-col items-center justify-center text-muted-foreground">
              <BarChart2 className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">Sin transacciones en este período</p>
              <p className="text-xs mt-1">Las gráficas aparecerán cuando abras la caja y registres movimientos</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={v => formatCurrency(v).replace(/[a-zA-Z$\s]/g, "")} width={55} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="income" name="Ingresos" stroke="#10b981" strokeWidth={2} fill="url(#colorIncome)" dot={false} />
                <Area type="monotone" dataKey="expenses" name="Gastos" stroke="#f43f5e" strokeWidth={2} fill="url(#colorExpenses)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Right column: summary cards */}
        <div className="space-y-4">
          {/* Net income card */}
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
            <p className="text-sm text-muted-foreground mb-1">Resultado neto del mes</p>
            <p className={`text-3xl font-display font-bold ${(stats?.totals.net ?? 0) >= 0 ? "text-emerald-600" : "text-rose-500"}`}>
              {loadingStats ? "…" : formatCurrency(stats?.totals.net ?? 0)}
            </p>
            <div className="mt-3 space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-emerald-500" /> Ingresos</span>
                <span className="font-semibold text-emerald-600">{formatCurrency(stats?.totals.income ?? 0)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground flex items-center gap-1"><TrendingDown className="w-3.5 h-3.5 text-rose-500" /> Gastos</span>
                <span className="font-semibold text-rose-500">{formatCurrency(stats?.totals.expenses ?? 0)}</span>
              </div>
            </div>
          </div>

          {/* Status cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className={`rounded-2xl p-4 border ${cashSession ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}>
              <Wallet className={`w-5 h-5 mb-2 ${cashSession ? "text-emerald-600" : "text-amber-600"}`} />
              <p className={`text-xs font-medium ${cashSession ? "text-emerald-700" : "text-amber-700"}`}>Caja</p>
              <p className={`text-sm font-bold ${cashSession ? "text-emerald-800" : "text-amber-800"}`}>
                {cashSession ? formatCurrency(sessionBalance) : "Cerrada"}
              </p>
            </div>
            <div className="rounded-2xl p-4 border bg-rose-50 border-rose-200">
              <Wrench className="w-5 h-5 mb-2 text-rose-500" />
              <p className="text-xs font-medium text-rose-700">En mant.</p>
              <p className="text-sm font-bold text-rose-800">{maintenance?.length || 0} motos</p>
            </div>
          </div>

          {/* Quick actions */}
          <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
            <p className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wider">Accesos rápidos</p>
            <div className="space-y-2">
              <QuickLink href="/calendar" icon={CalendarDays} label="Calendario" />
              <QuickLink href="/cash" icon={Wallet} label="Módulo de Caja" />
              <QuickLink href="/users" icon={Users} label="Gestión de Usuarios" />
            </div>
          </div>
        </div>
      </div>

      {/* Today's reservations */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border flex justify-between items-center bg-muted/20">
          <h2 className="font-display font-bold">Reservas de Hoy ({todayTours})</h2>
          <Link href="/reservations">
            <span className="text-sm text-primary hover:underline cursor-pointer font-medium flex items-center gap-1">Ver todas <ArrowRight className="w-3.5 h-3.5" /></span>
          </Link>
        </div>
        {loadingRes ? (
          <div className="p-8 text-center text-muted-foreground">Cargando...</div>
        ) : reservations && reservations.filter(r => r.status !== "cancelled").length > 0 ? (
          <div className="divide-y divide-border">
            {reservations.filter(r => r.status !== "cancelled").map(res => (
              <div key={res.id} className="px-5 py-3.5 hover:bg-muted/40 transition-colors flex items-center gap-4">
                <div className="w-14 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm shrink-0">
                  {res.startTime}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground truncate">{res.clientName}</p>
                  <p className="text-xs text-muted-foreground truncate">{res.tourRoute?.name} · {res.moto?.name}</p>
                </div>
                <BadgeStatus status={res.status} />
              </div>
            ))}
          </div>
        ) : (
          <div className="p-10 text-center flex flex-col items-center">
            <CalendarDays className="w-10 h-10 text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground font-medium">No hay tours programados para hoy</p>
            <Link href="/reservations">
              <span className="mt-3 text-sm text-primary hover:underline cursor-pointer">Crear una reserva →</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiCard({ title, value, trend, icon: Icon, color }: { title: string; value: string; trend?: React.ReactNode; icon: any; color: string }) {
  const colors: Record<string, string> = {
    emerald: "bg-emerald-50 text-emerald-600 border-emerald-100",
    rose: "bg-rose-50 text-rose-500 border-rose-100",
    blue: "bg-blue-50 text-blue-600 border-blue-100",
    violet: "bg-violet-50 text-violet-600 border-violet-100",
  };
  return (
    <div className="bg-card border border-border rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-muted-foreground font-medium">{title}</p>
        <div className={`p-1.5 rounded-lg border ${colors[color]}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <p className="text-2xl font-display font-bold text-foreground">{value}</p>
      {trend && <div className="mt-1">{trend}</div>}
    </div>
  );
}

function QuickLink({ href, icon: Icon, label }: { href: string; icon: any; label: string }) {
  return (
    <Link href={href}>
      <span className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-muted transition-colors cursor-pointer group text-sm">
        <Icon className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
        <span className="font-medium">{label}</span>
        <ArrowRight className="w-3.5 h-3.5 ml-auto text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      </span>
    </Link>
  );
}
