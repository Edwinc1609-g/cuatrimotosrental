import { useState, useEffect, useCallback } from "react";
import { TrendingUp, Search, Pencil, Trash2, Check, X, RefreshCw, Filter, Ticket, Building2 } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

interface IncomeTx {
  id: number;
  cashSessionId: number;
  reservationId?: number | null;
  description: string;
  amount: number;
  category: string | null;
  createdAt: string;
  createdBy: string | null;
  paymentMethod: { name: string; type: string } | null;
  reservation: { reservationCode: string; clientName: string } | null;
}

export default function IncomePage() {
  const queryClient = useQueryClient();
  const [txs, setTxs] = useState<IncomeTx[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDesc, setEditDesc] = useState("");
  const [editAmt, setEditAmt] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const data = await authFetch(`/api/income?${params}`);
      setTxs(Array.isArray(data) ? data : []);
    } catch { toast({ title: "Error al cargar ingresos", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [from, to]);

  useEffect(() => { load(); }, [load]);

  const startEdit = (tx: IncomeTx) => {
    setEditingId(tx.id);
    setEditDesc(tx.description);
    setEditAmt(String(tx.amount));
  };

  const saveEdit = async (id: number) => {
    const amount = Number(editAmt);
    if (!editDesc.trim() || !Number.isFinite(amount) || amount <= 0) {
      toast({ title: "Revisa los datos", description: "La descripción y el monto deben ser válidos.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const updated = await authFetch(`/api/income/${id}`, {
        method: "PUT",
        body: JSON.stringify({ description: editDesc.trim(), amount }),
      });
      setTxs(prev => prev.map(t => t.id === id ? { ...t, ...updated } : t));
      refreshRelatedData(txs.find(t => t.id === id));
      setEditingId(null);
      toast({ title: "Ingreso actualizado" });
    } catch (e: any) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("¿Eliminar este ingreso? Esta acción también ajustará el saldo de la caja.")) return;
    try {
      await authFetch(`/api/income/${id}`, { method: "DELETE" });
      refreshRelatedData(txs.find(t => t.id === id));
      setTxs(prev => prev.filter(t => t.id !== id));
      toast({ title: "Ingreso eliminado" });
    } catch (e: any) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
  };

  const refreshRelatedData = (income?: IncomeTx) => {
    queryClient.invalidateQueries({ queryKey: ["/api/income"] });
    queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
    queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
    queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
    if (income) {
      queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions", income.cashSessionId] });
      if (income.reservationId) {
        queryClient.invalidateQueries({ queryKey: ["/api/reservations", income.reservationId] });
        queryClient.invalidateQueries({ queryKey: ["/api/reservations", income.reservationId, "payments"] });
        queryClient.invalidateQueries({ queryKey: ["/api/reservations", income.reservationId, "anticipos"] });
      }
    }
  };

  const filtered = txs.filter(t => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return t.description?.toLowerCase().includes(q) ||
      t.reservation?.reservationCode?.toLowerCase().includes(q) ||
      t.reservation?.clientName?.toLowerCase().includes(q) ||
      t.createdBy?.toLowerCase().includes(q);
  });

  const total = filtered.reduce((s, t) => s + t.amount, 0);

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-emerald-500" /> Ingresos
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">Todos los ingresos registrados en caja</p>
        </div>
        <button onClick={load} disabled={loading} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border hover:bg-muted text-sm font-medium transition-colors">
          <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} /> Actualizar
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input type="text" placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20" />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground shrink-0" />
          <input type="date" value={from} onChange={e => setFrom(e.target.value)}
            className="px-3 py-2 text-sm bg-background border border-border rounded-xl outline-none" />
          <span className="text-muted-foreground text-sm">—</span>
          <input type="date" value={to} onChange={e => setTo(e.target.value)}
            className="px-3 py-2 text-sm bg-background border border-border rounded-xl outline-none" />
        </div>
      </div>

      {/* Summary */}
      {filtered.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-emerald-700 text-sm font-semibold">{filtered.length} ingreso{filtered.length !== 1 ? "s" : ""}</p>
            <p className="text-2xl font-bold text-emerald-800">{formatCurrency(total)}</p>
          </div>
          <TrendingUp className="w-8 h-8 text-emerald-400" />
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="space-y-2">{[1,2,3,4,5].map(i => <div key={i} className="h-16 bg-muted/40 animate-pulse rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center text-muted-foreground">
          <TrendingUp className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-semibold">Sin ingresos{search ? " para esta búsqueda" : " en este período"}</p>
        </div>
      ) : (
        <div className="border border-border rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 border-b border-border">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Descripción</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground hidden sm:table-cell">Fecha</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground hidden md:table-cell">Medio</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Monto</th>
                <th className="px-4 py-3 w-24"></th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {filtered.map(tx => (
                  <motion.tr key={tx.id} exit={{ opacity: 0 }} layout className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                    {editingId === tx.id ? (
                      <>
                        <td className="px-4 py-2" colSpan={3}>
                          <div className="flex flex-col gap-2">
                            <input value={editDesc} onChange={e => setEditDesc(e.target.value)}
                              className="w-full px-3 py-1.5 text-sm border border-primary/40 rounded-lg outline-none focus:ring-2 focus:ring-primary/20" />
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground text-sm">$</span>
                              <input type="number" min="0.01" step="0.01" value={editAmt} onChange={e => setEditAmt(e.target.value)}
                                className="w-36 px-3 py-1.5 text-sm border border-primary/40 rounded-lg outline-none focus:ring-2 focus:ring-primary/20 font-semibold" />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2 text-right font-bold">{formatCurrency(parseFloat(editAmt) || 0)}</td>
                        <td className="px-4 py-2">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => saveEdit(tx.id)} disabled={saving}
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors">
                              <Check className="w-4 h-4" />
                            </button>
                            <button onClick={() => setEditingId(null)}
                              className="p-1.5 rounded-lg bg-muted text-muted-foreground hover:bg-muted/80 transition-colors">
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3">
                          <p className="font-medium text-foreground truncate max-w-[220px]">{tx.description}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {tx.reservation && (
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <Ticket className="w-3 h-3" />{tx.reservation.reservationCode} · {tx.reservation.clientName}
                              </span>
                            )}
                            {tx.createdBy && !tx.reservation && (
                              <span className="text-xs text-muted-foreground">{tx.createdBy}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell whitespace-nowrap">
                          {format(parseISO(tx.createdAt), "d MMM yy HH:mm", { locale: es })}
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          {tx.paymentMethod && (
                            <span className="text-xs bg-blue-50 border border-blue-200 text-blue-700 rounded-full px-2 py-0.5 font-medium">
                              {tx.paymentMethod.name}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-600">{formatCurrency(tx.amount)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => startEdit(tx)}
                              className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handleDelete(tx.id)}
                              className="p-1.5 rounded-lg text-muted-foreground hover:bg-red-50 hover:text-red-500 transition-colors">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
