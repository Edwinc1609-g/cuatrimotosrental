import { useState } from "react";
import { format, startOfWeek, getMonth, getYear } from "date-fns";
import { es } from "date-fns/locale";
import { useGetDailyReport, useGetWeeklyReport, useGetMonthlyReport } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/utils";
import { authFetch } from "@/lib/auth-fetch";
import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { ChevronDown, ChevronRight, ShieldCheck, Clock, Building2, TrendingUp, Wallet, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const MONTHS = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const COLORS = ["#10b981","#6366f1","#f59e0b","#ef4444","#8b5cf6","#ec4899","#14b8a6","#f97316"];

function StatCard({ label, value, sub, color = "default" }: { label: string; value: string; sub?: string; color?: "default" | "green" | "red" | "indigo" | "primary" }) {
  const colorMap = {
    default: "bg-card border border-border",
    green: "bg-card border border-border",
    red: "bg-card border border-border",
    indigo: "bg-card border border-border",
    primary: "bg-primary text-primary-foreground border-0 shadow-lg",
  };
  const valueColor = { default: "", green: "text-emerald-600", red: "text-rose-600", indigo: "text-indigo-600", primary: "" };
  return (
    <div className={cn("p-5 rounded-2xl shadow-sm", colorMap[color])}>
      <p className={cn("text-sm font-medium mb-1", color === "primary" ? "text-primary-foreground/70" : "text-muted-foreground")}>{label}</p>
      <p className={cn("text-2xl font-bold font-display", valueColor[color])}>{value}</p>
      {sub && <p className={cn("text-xs mt-1", color === "primary" ? "text-primary-foreground/60" : "text-muted-foreground")}>{sub}</p>}
    </div>
  );
}

// ── Commissions Tab ──────────────────────────────────────────────────────────

function CommissionsTab() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [expandedAlliance, setExpandedAlliance] = useState<number | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/reports/commissions", year, month],
    queryFn: () => authFetch(`/api/reports/commissions?year=${year}&month=${month}`),
    enabled: true,
  });

  const years = Array.from({ length: 3 }, (_, i) => now.getFullYear() - i);

  return (
    <div className="space-y-6">
      {/* Period selector */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 bg-card border border-border rounded-xl p-1 shadow-sm">
          <select
            value={month}
            onChange={e => setMonth(parseInt(e.target.value))}
            className="px-3 py-2 text-sm font-semibold bg-transparent outline-none cursor-pointer"
          >
            {MONTHS.map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
          </select>
          <select
            value={year}
            onChange={e => setYear(parseInt(e.target.value))}
            className="px-3 py-2 text-sm font-semibold bg-transparent outline-none cursor-pointer"
          >
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <p className="text-sm text-muted-foreground">
          Comisiones de <span className="font-semibold text-foreground">{MONTHS[month-1]} {year}</span>
        </p>
      </div>

      {isLoading && (
        <div className="py-20 text-center text-muted-foreground">Calculando comisiones...</div>
      )}

      {error && (
        <div className="py-10 text-center text-rose-500 flex items-center justify-center gap-2">
          <AlertCircle className="w-5 h-5" /> Error al cargar el reporte
        </div>
      )}

      {data && !isLoading && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Ingreso Generado por Alianzas" value={formatCurrency(data.summary?.totalIncome ?? 0)} color="green" />
            <StatCard label="Comisiones Totales" value={formatCurrency(data.summary?.totalCommission ?? 0)} color="indigo" sub={`${data.byAlliance?.length ?? 0} alianza(s)`} />
            <StatCard label="Comisiones Pagadas" value={formatCurrency(data.summary?.paidCommission ?? 0)} color="green" />
            <StatCard label="Pendiente por Pagar" value={formatCurrency(data.summary?.pendingCommission ?? 0)} color="red" />
          </div>

          {/* No data */}
          {(!data.byAlliance || data.byAlliance.length === 0) && (
            <div className="py-16 text-center text-muted-foreground">
              <Building2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Sin reservas con alianza en {MONTHS[month-1]} {year}</p>
              <p className="text-sm mt-1">Las reservas vendidas a través de alianzas aparecerán aquí</p>
            </div>
          )}

          {/* Alliance table */}
          {data.byAlliance && data.byAlliance.length > 0 && (
            <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
              <div className="p-5 border-b border-border flex items-center gap-3">
                <Building2 className="w-5 h-5 text-indigo-500" />
                <h3 className="font-display font-bold text-lg">Comisiones por Agencia / Hotel</h3>
              </div>

              <div className="divide-y divide-border">
                {data.byAlliance.map((alliance: any, idx: number) => {
                  const isExpanded = expandedAlliance === alliance.allianceId;
                  const paidPct = alliance.totalCommission > 0 ? (alliance.paidCommission / alliance.totalCommission) * 100 : 0;

                  return (
                    <div key={alliance.allianceId}>
                      {/* Alliance row */}
                      <button
                        className="w-full text-left px-5 py-4 hover:bg-muted/30 transition-colors flex items-center gap-4"
                        onClick={() => setExpandedAlliance(isExpanded ? null : alliance.allianceId)}
                      >
                        {/* Color dot */}
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />

                        {/* Name & meta */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm">{alliance.allianceName}</span>
                            <span className="text-xs text-muted-foreground">{alliance.commissionPercent}% comisión</span>
                            <span className="text-xs bg-muted text-muted-foreground rounded-full px-2 py-0.5">{alliance.numReservations} reserva{alliance.numReservations !== 1 ? "s" : ""}</span>
                          </div>
                          {/* Progress bar */}
                          <div className="mt-2 h-1.5 bg-muted rounded-full w-full max-w-xs overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${paidPct}%` }} />
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            {formatCurrency(alliance.paidCommission)} pagado de {formatCurrency(alliance.totalCommission)}
                          </p>
                        </div>

                        {/* Amounts */}
                        <div className="hidden sm:grid grid-cols-3 gap-6 text-right shrink-0">
                          <div>
                            <p className="text-xs text-muted-foreground">Ingreso</p>
                            <p className="font-semibold text-sm text-emerald-600">{formatCurrency(alliance.totalIncome)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Comisión total</p>
                            <p className="font-bold text-sm text-indigo-600">{formatCurrency(alliance.totalCommission)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Pendiente</p>
                            <p className={cn("font-bold text-sm", alliance.pendingCommission > 0 ? "text-amber-600" : "text-emerald-600")}>
                              {alliance.pendingCommission > 0 ? formatCurrency(alliance.pendingCommission) : "✓ Al día"}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 ml-2">
                          {isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                        </div>
                      </button>

                      {/* Expanded reservations list */}
                      {isExpanded && alliance.reservations && (
                        <div className="bg-muted/20 border-t border-border">
                          {/* Mobile amounts */}
                          <div className="sm:hidden grid grid-cols-3 gap-3 px-5 py-3 text-center border-b border-border">
                            <div>
                              <p className="text-xs text-muted-foreground">Ingreso</p>
                              <p className="font-semibold text-sm text-emerald-600">{formatCurrency(alliance.totalIncome)}</p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground">Comisión</p>
                              <p className="font-bold text-sm text-indigo-600">{formatCurrency(alliance.totalCommission)}</p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground">Pendiente</p>
                              <p className={cn("font-bold text-sm", alliance.pendingCommission > 0 ? "text-amber-600" : "text-emerald-600")}>
                                {alliance.pendingCommission > 0 ? formatCurrency(alliance.pendingCommission) : "✓ Al día"}
                              </p>
                            </div>
                          </div>

                          <table className="w-full text-xs">
                            <thead>
                              <tr className="text-muted-foreground">
                                <th className="px-5 py-2.5 text-left font-semibold">Reserva</th>
                                <th className="px-5 py-2.5 text-left font-semibold hidden sm:table-cell">Cliente</th>
                                <th className="px-5 py-2.5 text-left font-semibold">Fecha</th>
                                <th className="px-5 py-2.5 text-right font-semibold">Valor</th>
                                <th className="px-5 py-2.5 text-right font-semibold">Comisión</th>
                                <th className="px-5 py-2.5 text-center font-semibold">Estado</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {alliance.reservations.map((r: any) => (
                                <tr key={r.id} className="hover:bg-muted/30">
                                  <td className="px-5 py-3 font-mono font-semibold text-primary">{r.reservationCode}</td>
                                  <td className="px-5 py-3 hidden sm:table-cell text-muted-foreground">{r.clientName}</td>
                                  <td className="px-5 py-3 text-muted-foreground">{r.date}</td>
                                  <td className="px-5 py-3 text-right font-semibold">{formatCurrency(r.totalPrice)}</td>
                                  <td className="px-5 py-3 text-right font-bold text-indigo-600">{formatCurrency(r.commissionAmount)}</td>
                                  <td className="px-5 py-3 text-center">
                                    {r.commissionPaid ? (
                                      <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                                        <ShieldCheck className="w-3.5 h-3.5" /> Pagada
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                                        <Clock className="w-3.5 h-3.5" /> Pendiente
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot className="bg-muted/30">
                              <tr>
                                <td colSpan={3} className="px-5 py-3 font-bold text-sm hidden sm:table-cell">Subtotal</td>
                                <td colSpan={2} className="px-5 py-3 font-bold text-sm sm:hidden">Subtotal</td>
                                <td className="px-5 py-3 text-right font-bold text-sm">{formatCurrency(alliance.totalIncome)}</td>
                                <td className="px-5 py-3 text-right font-bold text-sm text-indigo-600">{formatCurrency(alliance.totalCommission)}</td>
                                <td className="px-5 py-3 text-center">
                                  <span className={cn("text-xs font-bold", alliance.pendingCommission > 0 ? "text-amber-600" : "text-emerald-600")}>
                                    {alliance.pendingCommission > 0 ? `${formatCurrency(alliance.pendingCommission)} pendiente` : "✓ Al día"}
                                  </span>
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Grand total footer */}
              <div className="p-5 border-t-2 border-border bg-muted/20 flex flex-wrap gap-6 justify-end">
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Total ingreso alianzas</p>
                  <p className="font-bold text-emerald-600">{formatCurrency(data.summary?.totalIncome ?? 0)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Total comisiones</p>
                  <p className="font-bold text-indigo-600">{formatCurrency(data.summary?.totalCommission ?? 0)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Pagadas</p>
                  <p className="font-bold text-emerald-600">{formatCurrency(data.summary?.paidCommission ?? 0)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground font-semibold">Pendiente por pagar</p>
                  <p className={cn("font-bold text-lg", (data.summary?.pendingCommission ?? 0) > 0 ? "text-amber-600" : "text-emerald-600")}>
                    {(data.summary?.pendingCommission ?? 0) > 0 ? formatCurrency(data.summary.pendingCommission) : "✓ Todo al día"}
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Main Reports Page ────────────────────────────────────────────────────────

export default function ReportsPage() {
  const [tab, setTab] = useState<"daily" | "weekly" | "monthly" | "commissions">("monthly");

  const today = format(new Date(), "yyyy-MM-dd");
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");

  const dailyQuery = useGetDailyReport({ date: today }, { query: { enabled: tab === "daily" } });
  const weeklyQuery = useGetWeeklyReport({ startDate: weekStart }, { query: { enabled: tab === "weekly" } });
  const monthlyQuery = useGetMonthlyReport({ year: getYear(new Date()), month: getMonth(new Date()) + 1 }, { query: { enabled: tab === "monthly" } });

  const isLoading = (tab === "daily" && dailyQuery.isLoading) || (tab === "weekly" && weeklyQuery.isLoading) || (tab === "monthly" && monthlyQuery.isLoading);
  const activeData = tab === "daily" ? dailyQuery.data : tab === "weekly" ? weeklyQuery.data : tab === "monthly" ? monthlyQuery.data : null;

  const barData = [
    { name: "Directo", ingresos: activeData?.totalDirectIncome || 0 },
    { name: "Alianzas", ingresos: activeData?.totalAllianceIncome || 0 },
  ];
  const pieData = activeData?.byAlliance?.map((a: any) => ({ name: a.allianceName, value: a.numReservations })) || [];
  const COLORS_PIE = ["#10b981", "#6366f1", "#f59e0b", "#ef4444", "#8b5cf6"];

  const tabs = [
    { id: "daily", label: "Diario" },
    { id: "weekly", label: "Semanal" },
    { id: "monthly", label: "Mensual" },
    { id: "commissions", label: "Comisiones" },
  ] as const;

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Reportes Financieros</h1>
          <p className="text-muted-foreground text-sm mt-1">Análisis de ingresos, comisiones y desempeño</p>
        </div>

        <div className="flex bg-card border border-border rounded-xl p-1 shadow-sm overflow-x-auto">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap",
                tab === t.id ? "bg-primary text-primary-foreground shadow" : "hover:bg-muted text-muted-foreground"
              )}
            >
              {t.id === "commissions" && <Building2 className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Commissions tab */}
      {tab === "commissions" && <CommissionsTab />}

      {/* Financial tabs */}
      {tab !== "commissions" && (
        <>
          {isLoading ? (
            <div className="py-24 text-center text-muted-foreground">Generando reporte...</div>
          ) : activeData ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard label="Ingresos Totales" value={formatCurrency(activeData.totalIncome)} color="green" />
                <StatCard label="Gastos Operativos" value={formatCurrency(activeData.totalExpenses)} color="red" />
                <StatCard label="Comisiones Pagadas" value={formatCurrency(activeData.totalCommissions)} color="indigo" />
                <StatCard label="Utilidad Neta" value={formatCurrency(activeData.netBalance)} color="primary" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                  <h3 className="font-display font-bold text-lg mb-6">Canales de Venta</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={barData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} />
                        <YAxis axisLine={false} tickLine={false} tickFormatter={val => `$${val / 1000}k`} />
                        <Tooltip formatter={(value: number) => formatCurrency(value)} />
                        <Bar dataKey="ingresos" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                  <h3 className="font-display font-bold text-lg mb-6">Reservas por Alianza</h3>
                  {pieData.length > 0 ? (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                            {pieData.map((_: any, index: number) => <Cell key={`cell-${index}`} fill={COLORS_PIE[index % COLORS_PIE.length]} />)}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Sin datos de alianzas</div>
                  )}
                </div>
              </div>

              {activeData.byAlliance && activeData.byAlliance.length > 0 && (
                <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-border">
                    <h3 className="font-display font-bold text-lg">Desglose de Alianzas</h3>
                  </div>
                  <table className="w-full text-left border-collapse text-sm">
                    <thead className="bg-muted/30 text-muted-foreground">
                      <tr>
                        <th className="px-6 py-3 font-semibold">Alianza</th>
                        <th className="px-6 py-3 font-semibold text-center">Reservas</th>
                        <th className="px-6 py-3 font-semibold text-right">Ingreso Generado</th>
                        <th className="px-6 py-3 font-semibold text-right">Comisión</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {activeData.byAlliance.map((a: any) => (
                        <tr key={a.allianceId} className="hover:bg-muted/20">
                          <td className="px-6 py-4 font-semibold">{a.allianceName}</td>
                          <td className="px-6 py-4 text-center">{a.numReservations}</td>
                          <td className="px-6 py-4 text-right font-medium text-emerald-600">{formatCurrency(a.totalIncome)}</td>
                          <td className="px-6 py-4 text-right font-bold text-indigo-600">{formatCurrency(a.commissionAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
