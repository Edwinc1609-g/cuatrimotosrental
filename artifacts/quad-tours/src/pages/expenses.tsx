import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  Receipt, Plus, Trash2, X, Tag, Search, LockOpen, Lock,
  Handshake, ChevronDown, ChevronRight, AlertCircle, DollarSign,
  Check, RefreshCw
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

function useCurrentCashSession() {
  return useQuery({ queryKey: ["/api/cash-sessions/current"], queryFn: () => authFetch("/api/cash-sessions/current") });
}
function useExpenseCategories() {
  return useQuery({ queryKey: ["/api/expense-categories"], queryFn: () => authFetch("/api/expense-categories") });
}
function useExpenses() {
  return useQuery({ queryKey: ["/api/expenses"], queryFn: () => authFetch("/api/expenses") });
}
function usePendingCommissions() {
  return useQuery({
    queryKey: ["/api/reservations/pending-commissions"],
    queryFn: () => authFetch("/api/reservations?pendingCommissions=true"),
  });
}
function useAlliances() {
  return useQuery({ queryKey: ["/api/alliances"], queryFn: () => authFetch("/api/alliances") });
}

// ── Open Cash Mini-Modal ──────────────────────────────────────────────────────
function OpenCashModal({ onClose, onOpened }: { onClose: () => void; onOpened: (session: any) => void }) {
  const [openingBalance, setOpeningBalance] = useState("0");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const session = await authFetch("/api/cash-sessions", {
        method: "POST",
        body: JSON.stringify({ openingBalance: parseFloat(openingBalance) || 0, openedBy: "Sistema" }),
      });
      onOpened(session);
      onClose();
      toast({ title: "Caja abierta correctamente" });
    } catch (err: any) {
      toast({ title: "Error al abrir caja", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm z-10"
        onClick={e => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-emerald-100 rounded-xl flex items-center justify-center">
                <LockOpen className="w-4 h-4 text-emerald-600" />
              </div>
              <h2 className="font-bold text-base">Abrir Caja</h2>
            </div>
            <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-muted text-muted-foreground transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 space-y-4">
            <p className="text-sm text-muted-foreground">Para registrar este gasto se necesita una sesión de caja activa. Podés abrirla ahora:</p>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Saldo inicial</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-bold">$</span>
                <input
                  type="number" value={openingBalance} onChange={e => setOpeningBalance(e.target.value)}
                  min="0" step="any"
                  className="w-full pl-7 pr-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>
            </div>
          </div>
          <div className="flex gap-2 px-5 pb-5">
            <button type="button" onClick={onClose} disabled={saving}
              className="flex-1 py-2.5 border border-border rounded-xl text-sm font-semibold hover:bg-muted transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50">
              {saving ? "Abriendo..." : "Abrir caja y continuar"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

// ── New Expense Modal ─────────────────────────────────────────────────────────
function NewExpenseModal({ categories, onClose, onCreated, onNoCashSession }: {
  categories: any[];
  onClose: () => void;
  onCreated: () => void;
  onNoCashSession: () => void;
}) {
  const [category, setCategory] = useState(categories.filter((c: any) => c.active)[0]?.name || "");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return toast({ title: "Ingresa una descripción", variant: "destructive" });
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return toast({ title: "Ingresa un monto válido", variant: "destructive" });
    setSaving(true);
    try {
      await authFetch("/api/expenses", { method: "POST", body: JSON.stringify({ category, description, amount: amt }) });
      onCreated();
      onClose();
      toast({ title: `Gasto de ${formatCurrency(amt)} registrado` });
    } catch (err: any) {
      if (err.message === "NO_CASH_SESSION") { onClose(); onNoCashSession(); }
      else toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm z-10"
        onClick={e => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-rose-100 rounded-xl flex items-center justify-center">
                <Receipt className="w-4 h-4 text-rose-600" />
              </div>
              <h2 className="font-bold text-base">Nuevo Gasto</h2>
            </div>
            <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-muted text-muted-foreground transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Categoría</label>
              {categories.filter((c: any) => c.active).length > 0 ? (
                <select value={category} onChange={e => setCategory(e.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary">
                  {categories.filter((c: any) => c.active).map((c: any) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                  <option value="general">Sin categoría</option>
                </select>
              ) : (
                <div className="w-full px-3 py-2.5 border border-border rounded-xl text-sm text-muted-foreground bg-muted/30">
                  Sin categoría (configura categorías en Ajustes)
                </div>
              )}
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Descripción *</label>
              <input value={description} onChange={e => setDescription(e.target.value)}
                placeholder="Ej: Gasolina para moto #3"
                className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary" required />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Monto *</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-bold">$</span>
                <input type="number" value={amount} onChange={e => setAmount(e.target.value)}
                  placeholder="0" min="1" step="any"
                  className="w-full pl-7 pr-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary" required />
              </div>
            </div>
          </div>
          <div className="flex gap-2 px-5 pb-5">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-border rounded-xl text-sm font-semibold hover:bg-muted transition-colors" disabled={saving}>
              Cancelar
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl text-sm font-bold hover:bg-rose-700 transition-colors disabled:opacity-50">
              {saving ? "Registrando..." : "Registrar gasto"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

// ── Pay Commission Row ─────────────────────────────────────────────────────────
function CommissionRow({ r, cashOpen, onPaid, onNoCashSession }: {
  r: any;
  cashOpen: boolean;
  onPaid: () => void;
  onNoCashSession: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [amount, setAmount] = useState(String(r.commissionAmount?.toFixed(0) || ""));
  const [paying, setPaying] = useState(false);

  const handlePay = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return toast({ title: "Ingresa un monto válido", variant: "destructive" });
    setPaying(true);
    try {
      await authFetch(`/api/reservations/${r.id}/pay-commission`, {
        method: "POST",
        body: JSON.stringify({ amount: amt, openCashIfClosed: false }),
      });
      toast({ title: `Comisión de ${formatCurrency(amt)} pagada` });
      onPaid();
    } catch (err: any) {
      if (err.message === "NO_CASH_SESSION") {
        setExpanded(false);
        onNoCashSession();
      } else {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    } finally { setPaying(false); }
  };

  const defaultAmt = r.commissionAmount || 0;
  const currentAmt = parseFloat(amount) || 0;
  const isEdited = Math.abs(currentAmt - defaultAmt) > 0.5;

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      {/* Main row */}
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setExpanded(e => !e)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm">{r.reservationCode}</span>
            <span className="text-muted-foreground text-xs">{r.clientName}</span>
            <span className="text-xs bg-muted text-muted-foreground rounded-full px-2 py-0.5">
              {format(new Date(r.date), "dd MMM yyyy", { locale: es })}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-xs text-muted-foreground">Total: <span className="font-semibold text-foreground">{formatCurrency(r.totalPrice)}</span></span>
            <span className="text-xs text-muted-foreground">Comisión ({r.alliance?.commissionPercent ?? "—"}%): <span className="font-semibold text-amber-600">{formatCurrency(defaultAmt)}</span></span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {expanded
            ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
            : <ChevronRight className="w-4 h-4 text-muted-foreground" />
          }
        </div>
      </div>

      {/* Expanded pay form */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-2 border-t border-border bg-muted/20 space-y-3">
              <p className="text-xs text-muted-foreground">
                Monto calculado automáticamente según el porcentaje de la alianza. Podés ajustarlo para este pago puntual sin afectar el porcentaje base.
              </p>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-bold">$</span>
                  <input
                    type="number"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    min="1"
                    step="any"
                    className="w-full pl-7 pr-3 py-2 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400"
                    onClick={e => e.stopPropagation()}
                  />
                </div>
                {isEdited && (
                  <button
                    onClick={e => { e.stopPropagation(); setAmount(String(defaultAmt.toFixed(0))); }}
                    className="text-xs text-muted-foreground hover:text-foreground underline whitespace-nowrap"
                  >
                    Restablecer
                  </button>
                )}
              </div>
              {isEdited && (
                <p className="text-xs text-amber-600 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> Monto ajustado manualmente para este registro
                </p>
              )}
              {!cashOpen && (
                <p className="text-xs text-amber-600 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> La caja está cerrada. Al pagar se te pedirá abrirla.
                </p>
              )}
              <div className="flex gap-2">
                <button
                  onClick={e => { e.stopPropagation(); setExpanded(false); }}
                  className="flex-1 py-2 border border-border rounded-xl text-xs font-semibold hover:bg-muted transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={e => { e.stopPropagation(); handlePay(); }}
                  disabled={paying}
                  className="flex-1 py-2 bg-amber-500 text-white rounded-xl text-xs font-bold hover:bg-amber-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {paying ? <RefreshCw className="w-3 h-3 animate-spin" /> : <DollarSign className="w-3 h-3" />}
                  {paying ? "Pagando..." : "Pagar comisión"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Commissions Tab ───────────────────────────────────────────────────────────
function CommissionsTab({ cashOpen, onNoCashSession }: { cashOpen: boolean; onNoCashSession: () => void }) {
  const queryClient = useQueryClient();
  const { data: pending = [], isLoading } = usePendingCommissions();
  const { data: alliances = [] } = useAlliances();
  const [filterAlliance, setFilterAlliance] = useState("all");

  const pendingList = pending as any[];
  const allianceList = alliances as any[];

  const allianceMap = Object.fromEntries(allianceList.map((a: any) => [a.id, a]));
  const enriched = pendingList.map(r => ({ ...r, alliance: r.allianceId ? allianceMap[r.allianceId] : null }));

  const filtered = filterAlliance === "all"
    ? enriched
    : enriched.filter(r => String(r.allianceId) === filterAlliance);

  const totalPending = enriched.reduce((s, r) => s + (r.commissionAmount || 0), 0);

  const groupedByAlliance: Record<string, any[]> = {};
  for (const r of filtered) {
    const key = r.allianceId ? String(r.allianceId) : "sin-alianza";
    if (!groupedByAlliance[key]) groupedByAlliance[key] = [];
    groupedByAlliance[key].push(r);
  }

  const handlePaid = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/reservations/pending-commissions"] });
    queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
  };

  const uniqueAlliances = [...new Map(enriched.map(r => [r.allianceId, r.alliance])).values()].filter(Boolean);

  if (isLoading) {
    return <div className="py-16 text-center text-muted-foreground text-sm">Cargando comisiones...</div>;
  }

  return (
    <div className="space-y-5">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground mb-1">Comisiones pendientes</p>
          <p className="text-xl font-bold text-amber-600">{pendingList.length}</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground mb-1">Monto pendiente</p>
          <p className="text-xl font-bold text-amber-600">{formatCurrency(totalPending)}</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-muted-foreground mb-1">Alianzas con deuda</p>
          <p className="text-xl font-bold">{uniqueAlliances.length}</p>
        </div>
      </div>

      {/* Filter */}
      {uniqueAlliances.length > 1 && (
        <div className="relative inline-block">
          <Handshake className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <select
            value={filterAlliance}
            onChange={e => setFilterAlliance(e.target.value)}
            className="pl-9 pr-8 py-2.5 bg-card border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30 appearance-none"
          >
            <option value="all">Todas las alianzas</option>
            {uniqueAlliances.map((a: any) => (
              <option key={a.id} value={String(a.id)}>{a.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl py-16 text-center text-muted-foreground">
          <Check className="w-10 h-10 mx-auto mb-3 text-emerald-400 opacity-60" />
          <p className="font-semibold">¡Sin comisiones pendientes!</p>
          <p className="text-sm mt-1">Todas las comisiones de alianzas están al día.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedByAlliance).map(([allianceKey, rows]) => {
            const alliance = rows[0]?.alliance;
            const groupTotal = rows.reduce((s, r) => s + (r.commissionAmount || 0), 0);
            return (
              <div key={allianceKey} className="bg-card border border-border rounded-2xl overflow-hidden">
                {/* Alliance header */}
                <div className="flex items-center justify-between px-5 py-3.5 bg-muted/30 border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center">
                      <Handshake className="w-4 h-4 text-amber-600" />
                    </div>
                    <div>
                      <p className="font-bold text-sm">{alliance?.name || "Sin alianza"}</p>
                      <p className="text-xs text-muted-foreground">
                        {alliance?.commissionPercent ?? "—"}% de comisión · {rows.length} reserva{rows.length !== 1 ? "s" : ""} pendiente{rows.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Total a pagar</p>
                    <p className="font-bold text-amber-600 text-sm">{formatCurrency(groupTotal)}</p>
                  </div>
                </div>

                {/* Rows */}
                <div className="p-3 space-y-2">
                  {rows.map(r => (
                    <CommissionRow
                      key={r.id}
                      r={r}
                      cashOpen={cashOpen}
                      onPaid={handlePaid}
                      onNoCashSession={onNoCashSession}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Gastos Tab ────────────────────────────────────────────────────────────────
function GastosTab({ session, onNoCashSession }: { session: any; onNoCashSession: () => void }) {
  const queryClient = useQueryClient();
  const { data: categories = [] } = useExpenseCategories();
  const { data: expenses = [], isLoading } = useExpenses();
  const [showNewModal, setShowNewModal] = useState(false);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const isOpen = session?.status === "open";

  const handleDelete = async (id: number, amount: number, desc: string) => {
    if (!confirm(`¿Eliminar gasto "${desc}" de ${formatCurrency(amount)}?`)) return;
    setDeletingId(id);
    try {
      await authFetch(`/api/expenses/${id}`, { method: "DELETE" });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
      toast({ title: "Gasto eliminado" });
    } catch (err: any) {
      toast({ title: "Error al eliminar", description: err.message, variant: "destructive" });
    } finally { setDeletingId(null); }
  };

  const filtered = (expenses as any[]).filter(e => {
    const matchSearch = !search || e.description.toLowerCase().includes(search.toLowerCase()) || (e.category || "").toLowerCase().includes(search.toLowerCase());
    const matchCat = filterCategory === "all" || e.category === filterCategory;
    return matchSearch && matchCat;
  });

  const totalFiltered = filtered.reduce((s: number, e: any) => s + (e.amount || 0), 0);
  const totalAll = (expenses as any[]).reduce((s: number, e: any) => s + (e.amount || 0), 0);
  const uniqueCategories = [...new Set((expenses as any[]).map((e: any) => e.category).filter(Boolean))];
  const fmtDate = (iso: string) => iso ? format(new Date(iso), "dd MMM · HH:mm", { locale: es }) : "—";

  return (
    <div className="space-y-5">
      {/* Action row */}
      <div className="flex justify-end">
        <button
          onClick={() => isOpen ? setShowNewModal(true) : onNoCashSession()}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors shadow bg-rose-600 text-white hover:bg-rose-700"
        >
          <Plus className="w-4 h-4" />
          Nuevo Gasto
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground mb-1">Total gastos (histórico)</p>
          <p className="text-xl font-bold text-rose-600">{formatCurrency(totalAll)}</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground mb-1">Sesión actual</p>
          <p className="text-xl font-bold text-rose-600">{isOpen ? formatCurrency(session?.totalExpenses || 0) : "—"}</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-muted-foreground mb-1">Registros totales</p>
          <p className="text-xl font-bold">{(expenses as any[]).length}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar gastos..."
            className="w-full pl-9 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div className="relative">
          <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)}
            className="pl-9 pr-8 py-2.5 bg-card border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30 appearance-none">
            <option value="all">Todas las categorías</option>
            {uniqueCategories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-muted-foreground text-sm">Cargando gastos...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <Receipt className="w-10 h-10 mx-auto mb-3 opacity-20" />
            <p className="font-medium">{search || filterCategory !== "all" ? "Sin resultados" : "No hay gastos registrados"}</p>
          </div>
        ) : (
          <>
            <table className="w-full">
              <thead className="bg-muted/30 border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Descripción</th>
                  <th className="px-5 py-3 text-left font-semibold hidden sm:table-cell">Categoría</th>
                  <th className="px-5 py-3 text-left font-semibold hidden md:table-cell">Fecha</th>
                  <th className="px-5 py-3 text-right font-semibold">Monto</th>
                  <th className="px-5 py-3 text-center font-semibold w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((e: any) => (
                  <tr key={e.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="text-sm font-medium">{e.description}</p>
                      <p className="text-xs text-muted-foreground sm:hidden mt-0.5">{e.category || "general"}</p>
                    </td>
                    <td className="px-5 py-3.5 hidden sm:table-cell">
                      <span className="inline-flex items-center gap-1 text-xs bg-muted text-muted-foreground rounded-full px-2.5 py-1 font-medium">
                        <Tag className="w-3 h-3" />{e.category || "general"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 hidden md:table-cell text-sm text-muted-foreground">{fmtDate(e.createdAt)}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-rose-600 text-sm">{formatCurrency(e.amount)}</td>
                    <td className="px-5 py-3.5 text-center">
                      <button onClick={() => handleDelete(e.id, e.amount, e.description)} disabled={deletingId === e.id}
                        className="p-1.5 rounded-lg hover:bg-rose-50 text-muted-foreground hover:text-rose-500 transition-colors disabled:opacity-50">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-5 py-3 border-t border-border bg-muted/20 flex justify-between items-center">
              <span className="text-xs text-muted-foreground">{filtered.length} registro{filtered.length !== 1 ? "s" : ""}</span>
              <span className="text-sm font-bold text-rose-600">{formatCurrency(totalFiltered)}</span>
            </div>
          </>
        )}
      </div>

      <AnimatePresence>
        {showNewModal && (
          <NewExpenseModal
            categories={categories as any[]}
            onClose={() => setShowNewModal(false)}
            onNoCashSession={() => { setShowNewModal(false); onNoCashSession(); }}
            onCreated={() => {
              queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
              queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Main Expenses Page ────────────────────────────────────────────────────────
export default function ExpensesPage() {
  const queryClient = useQueryClient();
  const { data: session, refetch: refetchSession } = useCurrentCashSession();
  const [tab, setTab] = useState<"gastos" | "comisiones">("gastos");
  const [showOpenCash, setShowOpenCash] = useState(false);

  const isOpen = session?.status === "open";

  const handleCashOpened = () => {
    refetchSession();
    queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Gastos</h1>
          <p className="text-muted-foreground text-sm mt-1">Egresos operativos y comisiones de alianzas</p>
        </div>
        <div className="flex items-center gap-2">
          {isOpen ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
              <LockOpen className="w-3 h-3" /> Caja abierta
            </span>
          ) : (
            <button
              onClick={() => setShowOpenCash(true)}
              className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-full hover:bg-amber-100 transition-colors"
            >
              <Lock className="w-3 h-3" /> Caja cerrada — Abrir
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted/50 p-1 rounded-xl w-fit">
        <button
          onClick={() => setTab("gastos")}
          className={cn(
            "px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2",
            tab === "gastos" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Receipt className="w-3.5 h-3.5" /> Gastos operativos
        </button>
        <button
          onClick={() => setTab("comisiones")}
          className={cn(
            "px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2",
            tab === "comisiones" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Handshake className="w-3.5 h-3.5" /> Comisiones
        </button>
      </div>

      {/* Tab content */}
      {tab === "gastos"
        ? <GastosTab session={session} onNoCashSession={() => setShowOpenCash(true)} />
        : <CommissionsTab cashOpen={isOpen} onNoCashSession={() => setShowOpenCash(true)} />
      }

      {/* Open Cash Modal */}
      <AnimatePresence>
        {showOpenCash && (
          <OpenCashModal
            onClose={() => setShowOpenCash(false)}
            onOpened={handleCashOpened}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
