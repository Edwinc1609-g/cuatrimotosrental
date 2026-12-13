import { useState } from "react";
import { format, startOfWeek, getMonth, getYear } from "date-fns";
import { es } from "date-fns/locale";
import { useGetDailyReport, useGetWeeklyReport, useGetMonthlyReport } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/utils";
import { authFetch } from "@/lib/auth-fetch";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { ChevronDown, ChevronRight, ShieldCheck, Clock, Building2, TrendingUp, Wallet, AlertCircle, Users, Plus, Pencil, Trash2, Check, X, Loader2, History } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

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

// ── Liquidar Tab ─────────────────────────────────────────────────────────────

interface Socio { id: number; name: string; percentage: number; active: boolean; }
interface LiquidationResult {
  from: string; to: string;
  totalIncome: number; totalCommissions: number; totalExpenses: number; net: number;
  commissionDetails: { id: number; description: string; amount: number; createdAt: string }[];
  expenseDetails: { id: number; description: string; amount: number; createdAt: string }[];
  socios: { id: number; name: string; percentage: number; amount: number }[];
}
interface LiquidacionHistorial {
  id: number; fromDate: string; toDate: string;
  totalIncome: number; totalCommissions: number; totalExpenses: number; net: number;
  sociosSnapshot: { name: string; percentage: number; amount: number }[];
  closedAt: string; closedBy: string | null;
}

function LiquidarTab() {
  const qc = useQueryClient();
  const today = format(new Date(), "yyyy-MM-dd");
  const firstOfMonth = format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), "yyyy-MM-dd");
  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo] = useState(today);
  const [addName, setAddName] = useState("");
  const [addPct, setAddPct] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editPct, setEditPct] = useState("");
  const [expandedHistory, setExpandedHistory] = useState<number | null>(null);

  const sociosQ = useQuery<Socio[]>({
    queryKey: ["socios"],
    queryFn: () => authFetch("/api/socios"),
  });

  const historyQ = useQuery<LiquidacionHistorial[]>({
    queryKey: ["liquidation-history"],
    queryFn: () => authFetch("/api/reports/liquidation/history"),
  });

  const [runLiquid, setRunLiquid] = useState(false);
  const liquidQ = useQuery<LiquidationResult>({
    queryKey: ["liquidation", from, to],
    queryFn: () => authFetch(`/api/reports/liquidation?from=${from}&to=${to}`),
    enabled: runLiquid,
  });

  const addSocio = useMutation({
    mutationFn: () => authFetch("/api/socios", { method: "POST", body: JSON.stringify({ name: addName.trim(), percentage: parseFloat(addPct) || 0 }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["socios"] }); setAddName(""); setAddPct(""); toast({ title: "Socio agregado" }); },
    onError: () => toast({ title: "Error al agregar socio", variant: "destructive" }),
  });

  const updateSocio = useMutation({
    mutationFn: (id: number) => authFetch(`/api/socios/${id}`, { method: "PUT", body: JSON.stringify({ name: editName.trim(), percentage: parseFloat(editPct) || 0 }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["socios"] }); setEditId(null); toast({ title: "Socio actualizado" }); },
  });

  const deleteSocio = useMutation({
    mutationFn: (id: number) => authFetch(`/api/socios/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["socios"] }); toast({ title: "Socio eliminado" }); },
  });

  const closeLiquidacion = useMutation({
    mutationFn: (data: LiquidationResult) => authFetch("/api/reports/liquidation/close", {
      method: "POST",
      body: JSON.stringify({ from: data.from, to: data.to, totalIncome: data.totalIncome, totalCommissions: data.totalCommissions, totalExpenses: data.totalExpenses, net: data.net, socios: data.socios }),
    }),
    onSuccess: (saved: LiquidacionHistorial) => {
      qc.invalidateQueries({ queryKey: ["liquidation-history"] });
      setRunLiquid(false);
      // Set next "from" to day after closed "to"
      const nextDay = new Date(saved.toDate);
      nextDay.setDate(nextDay.getDate() + 1);
      setFrom(format(nextDay, "yyyy-MM-dd"));
      setTo(today);
      toast({ title: "Liquidación cerrada", description: `Período ${saved.fromDate} → ${saved.toDate} guardado.` });
    },
    onError: () => toast({ title: "Error al cerrar liquidación", variant: "destructive" }),
  });

  const socios = sociosQ.data || [];
  const totalPct = socios.reduce((s, x) => s + x.percentage, 0);
  const liq = liquidQ.data;
  const history = historyQ.data || [];

  return (
    <div className="space-y-6">
      {/* Socios section */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Users className="w-5 h-5 text-primary" />
          <h2 className="font-semibold text-lg">Socios</h2>
          {totalPct > 0 && (
            <span className={cn("ml-auto text-sm font-semibold", totalPct === 100 ? "text-emerald-600" : "text-amber-600")}>
              Total: {totalPct.toFixed(1)}%
            </span>
          )}
        </div>

        {/* Add socio */}
        <div className="flex gap-2 mb-4">
          <input placeholder="Nombre del socio" value={addName} onChange={e => setAddName(e.target.value)}
            className="flex-1 px-3 py-2 text-sm border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 bg-background" />
          <div className="relative">
            <input type="number" placeholder="%" value={addPct} onChange={e => setAddPct(e.target.value)} min={0} max={100}
              className="w-20 px-3 py-2 text-sm border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 bg-background" />
          </div>
          <button onClick={() => addSocio.mutate()} disabled={!addName.trim() || addSocio.isPending}
            className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity">
            {addSocio.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Agregar
          </button>
        </div>

        {/* Socios list */}
        {sociosQ.isLoading ? (
          <div className="h-16 bg-muted/40 animate-pulse rounded-xl" />
        ) : socios.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Sin socios registrados</p>
        ) : (
          <div className="space-y-2">
            {socios.map(s => (
              <div key={s.id} className="flex items-center gap-3 bg-muted/30 rounded-xl px-3 py-2">
                {editId === s.id ? (
                  <>
                    <input value={editName} onChange={e => setEditName(e.target.value)}
                      className="flex-1 px-2 py-1 text-sm border border-primary/40 rounded-lg outline-none" />
                    <input type="number" value={editPct} onChange={e => setEditPct(e.target.value)} min={0} max={100}
                      className="w-16 px-2 py-1 text-sm border border-primary/40 rounded-lg outline-none" />
                    <button onClick={() => updateSocio.mutate(s.id)}
                      className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100">
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => setEditId(null)} className="p-1.5 rounded-lg bg-muted text-muted-foreground hover:bg-muted/80">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{s.name}</p>
                    </div>
                    <div className="w-20 text-right">
                      <span className="text-sm font-bold text-primary">{s.percentage}%</span>
                    </div>
                    <button onClick={() => { setEditId(s.id); setEditName(s.name); setEditPct(String(s.percentage)); }}
                      className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => deleteSocio.mutate(s.id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:bg-red-50 hover:text-red-500">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Date range + calculate */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
        <h2 className="font-semibold text-lg mb-4">Liquidación por período</h2>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Desde</label>
            <input type="date" value={from} onChange={e => { setFrom(e.target.value); setRunLiquid(false); }}
              className="px-3 py-2 text-sm border border-border rounded-xl outline-none bg-background" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Hasta</label>
            <input type="date" value={to} onChange={e => { setTo(e.target.value); setRunLiquid(false); }}
              className="px-3 py-2 text-sm border border-border rounded-xl outline-none bg-background" />
          </div>
          <div className="mt-5">
            <button
              onClick={() => { setRunLiquid(true); liquidQ.refetch(); }}
              disabled={liquidQ.isFetching}
              className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity">
              {liquidQ.isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}
              Calcular
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {liq && (
        <div className="space-y-5">
          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
              <p className="text-xs font-semibold text-emerald-700 mb-1">Ventas de tours finalizados</p>
              <p className="text-2xl font-bold text-emerald-800">{formatCurrency(liq.totalIncome)}</p>
              <p className="text-xs text-emerald-700 mt-1">Por fecha del tour; anticipos no incluidos</p>
            </div>
            <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4">
              <p className="text-xs font-semibold text-indigo-700 mb-1">Comisiones</p>
              <p className="text-2xl font-bold text-indigo-800">{formatCurrency(liq.totalCommissions)}</p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
              <p className="text-xs font-semibold text-red-700 mb-1">Gastos</p>
              <p className="text-2xl font-bold text-red-800">{formatCurrency(liq.totalExpenses)}</p>
            </div>
            <div className="bg-primary text-primary-foreground rounded-2xl p-4 shadow-lg">
              <p className="text-xs font-semibold opacity-70 mb-1">Utilidad Neta</p>
              <p className="text-2xl font-bold">{formatCurrency(liq.net)}</p>
            </div>
          </div>

          {/* Formula */}
          <div className="bg-muted/30 border border-border rounded-2xl p-4 text-sm text-muted-foreground text-center">
            <span className="text-emerald-600 font-semibold">{formatCurrency(liq.totalIncome)}</span>
            {" − "}
            <span className="text-indigo-600 font-semibold">{formatCurrency(liq.totalCommissions)}</span>
            {" − "}
            <span className="text-red-600 font-semibold">{formatCurrency(liq.totalExpenses)}</span>
            {" = "}
            <span className="text-foreground font-bold text-base">{formatCurrency(liq.net)}</span>
          </div>

          {/* Partner split */}
          {liq.socios.length > 0 && (
            <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-border bg-muted/30">
                <h3 className="font-semibold flex items-center gap-2"><Users className="w-4 h-4 text-primary" /> Distribución por Socio</h3>
              </div>
              <table className="w-full text-sm">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="text-left px-5 py-3 font-semibold">Socio</th>
                    <th className="text-center px-5 py-3 font-semibold">%</th>
                    <th className="text-right px-5 py-3 font-semibold">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {liq.socios.map(s => (
                    <tr key={s.id} className="border-t border-border hover:bg-muted/20 transition-colors">
                      <td className="px-5 py-3.5 font-semibold">{s.name}</td>
                      <td className="px-5 py-3.5 text-center text-muted-foreground">{s.percentage}%</td>
                      <td className="px-5 py-3.5 text-right font-bold text-primary text-base">{formatCurrency(s.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Expense & commission details */}
          {(liq.commissionDetails.length > 0 || liq.expenseDetails.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {liq.commissionDetails.length > 0 && (
                <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
                  <div className="px-4 py-3 border-b border-border bg-muted/30">
                    <p className="font-semibold text-sm text-indigo-700">Comisiones ({liq.commissionDetails.length})</p>
                  </div>
                  <div className="divide-y divide-border max-h-52 overflow-y-auto">
                    {liq.commissionDetails.map(d => (
                      <div key={d.id} className="flex items-center justify-between px-4 py-2.5">
                        <p className="text-sm text-muted-foreground truncate max-w-[180px]">{d.description}</p>
                        <span className="text-sm font-semibold text-indigo-600 shrink-0 ml-2">{formatCurrency(d.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {liq.expenseDetails.length > 0 && (
                <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
                  <div className="px-4 py-3 border-b border-border bg-muted/30">
                    <p className="font-semibold text-sm text-red-700">Gastos Operativos ({liq.expenseDetails.length})</p>
                  </div>
                  <div className="divide-y divide-border max-h-52 overflow-y-auto">
                    {liq.expenseDetails.map(d => (
                      <div key={d.id} className="flex items-center justify-between px-4 py-2.5">
                        <p className="text-sm text-muted-foreground truncate max-w-[180px]">{d.description}</p>
                        <span className="text-sm font-semibold text-red-600 shrink-0 ml-2">{formatCurrency(d.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Close button */}
          <div className="flex justify-end">
            <button
              onClick={() => {
                if (!confirm(`¿Cerrar la liquidación del período ${liq.from} → ${liq.to}?\n\nEsto guardará el registro en el historial y el próximo período comenzará desde el día siguiente.`)) return;
                closeLiquidacion.mutate(liq);
              }}
              disabled={closeLiquidacion.isPending}
              className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-semibold text-sm shadow-lg hover:shadow-xl transition-all disabled:opacity-60"
            >
              {closeLiquidacion.isPending
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Check className="w-4 h-4" />}
              Cerrar Liquidación
            </button>
          </div>
        </div>
      )}

      {/* History section */}
      {history.length > 0 && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-border bg-muted/30 flex items-center gap-2">
            <History className="w-4 h-4 text-muted-foreground" />
            <h2 className="font-semibold">Historial de Liquidaciones</h2>
            <span className="ml-auto text-xs text-muted-foreground">{history.length} período{history.length !== 1 ? "s" : ""}</span>
          </div>
          <div className="divide-y divide-border">
            {history.map((h) => (
              <div key={h.id} className="px-5 py-4">
                <button
                  className="w-full flex items-center gap-3 text-left group"
                  onClick={() => setExpandedHistory(expandedHistory === h.id ? null : h.id)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground">
                        {h.fromDate} → {h.toDate}
                      </span>
                      <span className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full px-2 py-0.5 font-medium">
                        {formatCurrency(h.net)} neto
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Cerrada el {format(new Date(h.closedAt), "d MMM yyyy HH:mm", { locale: es })}
                      {h.closedBy ? ` por ${h.closedBy}` : ""}
                    </p>
                  </div>
                  <div className="text-right shrink-0 hidden sm:block">
                    <p className="text-xs text-muted-foreground">Ingresos: <span className="font-semibold text-emerald-600">{formatCurrency(h.totalIncome)}</span></p>
                    <p className="text-xs text-muted-foreground">Gastos: <span className="font-semibold text-red-600">{formatCurrency(h.totalExpenses + h.totalCommissions)}</span></p>
                  </div>
                  <ChevronRight className={cn("w-4 h-4 text-muted-foreground transition-transform shrink-0", expandedHistory === h.id && "rotate-90")} />
                </button>

                {expandedHistory === h.id && h.sociosSnapshot.length > 0 && (
                  <div className="mt-3 bg-muted/30 rounded-xl overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left px-4 py-2 font-semibold text-muted-foreground text-xs">Socio</th>
                          <th className="text-center px-4 py-2 font-semibold text-muted-foreground text-xs">%</th>
                          <th className="text-right px-4 py-2 font-semibold text-muted-foreground text-xs">Monto</th>
                        </tr>
                      </thead>
                      <tbody>
                        {h.sociosSnapshot.map((s, i) => (
                          <tr key={i} className="border-b border-border last:border-0">
                            <td className="px-4 py-2.5 font-medium">{s.name}</td>
                            <td className="px-4 py-2.5 text-center text-muted-foreground">{s.percentage}%</td>
                            <td className="px-4 py-2.5 text-right font-bold text-primary">{formatCurrency(s.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Reports Page ────────────────────────────────────────────────────────

export default function ReportsPage() {
  const [tab, setTab] = useState<"daily" | "weekly" | "monthly" | "commissions" | "liquidar">("monthly");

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
    { id: "liquidar", label: "Liquidar" },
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

      {/* Liquidar tab */}
      {tab === "liquidar" && <LiquidarTab />}

      {/* Financial tabs */}
      {tab !== "commissions" && tab !== "liquidar" && (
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
