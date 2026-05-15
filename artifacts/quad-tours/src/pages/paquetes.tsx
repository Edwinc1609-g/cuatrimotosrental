import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import {
  Package, Plus, Pencil, Trash2, Check, X, Loader2,
  TrendingUp, AlertCircle, CheckCircle2, Building2, ChevronDown, ChevronRight, Ticket
} from "lucide-react";

interface Paquete {
  id: number; name: string; description: string | null;
  pricePerPerson: number; commissionPercent: number;
  providerName: string | null; active: boolean;
}
interface PendingItem {
  id: number; reservationId: number; paqueteId: number;
  numPersons: number; pricePerPerson: number; totalPrice: number;
  commissionPercent: number; commissionAmount: number; providerAmount: number;
  paidToProvider: boolean; notes: string | null; createdAt: string;
  paquete: Paquete | null;
  reservation: { id: number; reservationCode: string; clientName: string } | null;
}
interface Stats { totalCommission: number; totalProviderPending: number; totalProviderPaid: number; count: number; }

const emptyForm = { name: "", description: "", pricePerPerson: "", commissionPercent: "", providerName: "" };

export default function PaquetesPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"catalogo" | "pendientes">("catalogo");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [expandedProvider, setExpandedProvider] = useState<string | null>(null);

  const catalogQ = useQuery<Paquete[]>({
    queryKey: ["paquetes"],
    queryFn: () => authFetch("/api/paquetes"),
  });
  const pendingQ = useQuery<PendingItem[]>({
    queryKey: ["paquetes-pendientes"],
    queryFn: () => authFetch("/api/paquetes/pendientes"),
    enabled: tab === "pendientes",
  });
  const statsQ = useQuery<Stats>({
    queryKey: ["paquetes-stats"],
    queryFn: () => authFetch("/api/paquetes/stats"),
  });

  const createPaquete = useMutation({
    mutationFn: () => authFetch("/api/paquetes", { method: "POST", body: JSON.stringify({ name: form.name, description: form.description, pricePerPerson: parseFloat(form.pricePerPerson), commissionPercent: parseFloat(form.commissionPercent), providerName: form.providerName }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["paquetes"] }); setShowForm(false); setForm(emptyForm); toast({ title: "Paquete creado" }); },
    onError: () => toast({ title: "Error al crear paquete", variant: "destructive" }),
  });

  const updatePaquete = useMutation({
    mutationFn: (id: number) => authFetch(`/api/paquetes/${id}`, { method: "PUT", body: JSON.stringify({ name: form.name, description: form.description, pricePerPerson: parseFloat(form.pricePerPerson), commissionPercent: parseFloat(form.commissionPercent), providerName: form.providerName }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["paquetes"] }); setEditId(null); setForm(emptyForm); toast({ title: "Paquete actualizado" }); },
    onError: () => toast({ title: "Error al actualizar", variant: "destructive" }),
  });

  const deletePaquete = useMutation({
    mutationFn: (id: number) => authFetch(`/api/paquetes/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["paquetes"] }); toast({ title: "Paquete desactivado" }); },
  });

  const markPaid = useMutation({
    mutationFn: (item: PendingItem) => authFetch(`/api/reservations/${item.reservationId}/paquetes/${item.id}/mark-paid`, { method: "POST" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["paquetes-pendientes"] }); qc.invalidateQueries({ queryKey: ["paquetes-stats"] }); toast({ title: "Marcado como pagado al proveedor" }); },
    onError: () => toast({ title: "Error", variant: "destructive" }),
  });

  const startEdit = (p: Paquete) => {
    setEditId(p.id);
    setForm({ name: p.name, description: p.description || "", pricePerPerson: String(p.pricePerPerson), commissionPercent: String(p.commissionPercent), providerName: p.providerName || "" });
    setShowForm(true);
  };

  const cancelForm = () => { setShowForm(false); setEditId(null); setForm(emptyForm); };

  const paquetes = catalogQ.data || [];
  const pending = pendingQ.data || [];
  const stats = statsQ.data;

  // Group pending by provider name
  const byProvider = pending.reduce<Record<string, PendingItem[]>>((acc, item) => {
    const key = item.paquete?.providerName || "Sin proveedor";
    (acc[key] = acc[key] || []).push(item);
    return acc;
  }, {});

  const commissionEarned = (pkt: Paquete) => {
    const preview = (pkt.pricePerPerson * pkt.commissionPercent) / 100;
    const toProvider = pkt.pricePerPerson - preview;
    return { mine: preview, provider: toProvider };
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Package className="w-6 h-6 text-primary" /> Paquetes
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">Gestión de paquetes complementarios y comisiones por intermediación</p>
        </div>
        <button onClick={() => { setEditId(null); setForm(emptyForm); setShowForm(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity">
          <Plus className="w-4 h-4" /> Nuevo paquete
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
            <p className="text-xs font-semibold text-emerald-700 mb-1">Comisiones ganadas (total)</p>
            <p className="text-2xl font-bold text-emerald-800">{formatCurrency(stats.totalCommission)}</p>
            <p className="text-xs text-emerald-600 mt-0.5">{stats.count} venta{stats.count !== 1 ? "s" : ""}</p>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <p className="text-xs font-semibold text-amber-700 mb-1">Por pagar a proveedores</p>
            <p className="text-2xl font-bold text-amber-800">{formatCurrency(stats.totalProviderPending)}</p>
          </div>
          <div className="bg-card border border-border rounded-2xl p-4">
            <p className="text-xs font-semibold text-muted-foreground mb-1">Pagado a proveedores</p>
            <p className="text-2xl font-bold">{formatCurrency(stats.totalProviderPaid)}</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex bg-card border border-border rounded-xl p-1 shadow-sm w-fit">
        {([["catalogo", "Catálogo"], ["pendientes", "Por pagar a proveedores"]] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={cn("px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap",
              tab === id ? "bg-primary text-primary-foreground shadow" : "hover:bg-muted text-muted-foreground")}>
            {id === "pendientes" && pending.length > 0 && <span className="inline-flex items-center justify-center w-4 h-4 bg-amber-500 text-white rounded-full text-[10px] font-bold mr-1.5">{pending.length}</span>}
            {label}
          </button>
        ))}
      </div>

      {/* ── Form ── */}
      {showForm && tab === "catalogo" && (
        <div className="bg-card border border-primary/30 rounded-2xl p-5 shadow-sm space-y-4">
          <h2 className="font-semibold text-base">{editId ? "Editar paquete" : "Nuevo paquete"}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Nombre del paquete *</label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ej: Día de sol en hostería"
                className="w-full px-3 py-2.5 text-sm border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 bg-background" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Precio por persona</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                <input type="number" value={form.pricePerPerson} onChange={e => setForm(f => ({ ...f, pricePerPerson: e.target.value }))} placeholder="0"
                  className="w-full pl-7 pr-3 py-2.5 text-sm border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 bg-background" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Tu comisión (%)</label>
              <div className="relative">
                <input type="number" value={form.commissionPercent} onChange={e => setForm(f => ({ ...f, commissionPercent: e.target.value }))} placeholder="0" min={0} max={100}
                  className="w-full px-3 py-2.5 text-sm border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 bg-background pr-7" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">%</span>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Proveedor / Hostería</label>
              <input value={form.providerName} onChange={e => setForm(f => ({ ...f, providerName: e.target.value }))} placeholder="Nombre del hotel o agencia"
                className="w-full px-3 py-2.5 text-sm border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 bg-background" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Descripción</label>
              <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Opcional"
                className="w-full px-3 py-2.5 text-sm border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 bg-background" />
            </div>
          </div>

          {/* Preview */}
          {form.pricePerPerson && form.commissionPercent && (
            <div className="bg-muted/30 border border-border rounded-xl p-3 text-sm space-y-1">
              <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wide mb-2">Vista previa por persona</p>
              <div className="flex justify-between"><span className="text-muted-foreground">Precio al cliente</span><span className="font-semibold">{formatCurrency(parseFloat(form.pricePerPerson) || 0)}</span></div>
              <div className="flex justify-between"><span className="text-emerald-600">Tu comisión ({form.commissionPercent}%)</span><span className="font-bold text-emerald-600">{formatCurrency((parseFloat(form.pricePerPerson) || 0) * (parseFloat(form.commissionPercent) || 0) / 100)}</span></div>
              <div className="flex justify-between border-t border-border pt-1 mt-1"><span className="text-muted-foreground">Devolver al proveedor</span><span className="font-semibold text-amber-600">{formatCurrency((parseFloat(form.pricePerPerson) || 0) - (parseFloat(form.pricePerPerson) || 0) * (parseFloat(form.commissionPercent) || 0) / 100)}</span></div>
            </div>
          )}

          <div className="flex gap-2 justify-end">
            <button onClick={cancelForm} className="px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
            <button onClick={() => editId ? updatePaquete.mutate(editId) : createPaquete.mutate()} disabled={!form.name.trim() || createPaquete.isPending || updatePaquete.isPending}
              className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity">
              {(createPaquete.isPending || updatePaquete.isPending) ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {editId ? "Guardar cambios" : "Crear paquete"}
            </button>
          </div>
        </div>
      )}

      {/* ── Catalog tab ── */}
      {tab === "catalogo" && (
        catalogQ.isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-24 bg-muted/40 animate-pulse rounded-2xl" />)}</div>
        ) : paquetes.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground">
            <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-semibold">Sin paquetes registrados</p>
            <p className="text-sm mt-1">Crea tu primer paquete con el botón de arriba</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {paquetes.map(p => {
              const { mine, provider } = commissionEarned(p);
              return (
                <div key={p.id} className={cn("bg-card border rounded-2xl p-4 shadow-sm flex flex-col gap-3", !p.active && "opacity-50", p.active && "border-border")}>
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-base truncate">{p.name}</p>
                        {!p.active && <span className="text-xs bg-muted text-muted-foreground rounded-full px-2 py-0.5">Inactivo</span>}
                      </div>
                      {p.providerName && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><Building2 className="w-3 h-3" />{p.providerName}</p>}
                      {p.description && <p className="text-xs text-muted-foreground mt-1">{p.description}</p>}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => startEdit(p)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => deletePaquete.mutate(p.id)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-red-50 hover:text-red-500 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>

                  <div className="bg-muted/30 rounded-xl p-3 space-y-1.5 text-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Precio / persona</span>
                      <span className="font-bold">{formatCurrency(p.pricePerPerson)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-emerald-600 font-medium">Tu comisión ({p.commissionPercent}%)</span>
                      <span className="font-bold text-emerald-600">{formatCurrency(mine)}</span>
                    </div>
                    <div className="flex justify-between items-center border-t border-border pt-1.5">
                      <span className="text-amber-600 font-medium">Al proveedor</span>
                      <span className="font-bold text-amber-600">{formatCurrency(provider)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ── Pending payments tab ── */}
      {tab === "pendientes" && (
        pendingQ.isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-20 bg-muted/40 animate-pulse rounded-2xl" />)}</div>
        ) : pending.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground">
            <CheckCircle2 className="w-10 h-10 mx-auto mb-3 text-emerald-400" />
            <p className="font-semibold text-emerald-700">¡Todo al día!</p>
            <p className="text-sm mt-1">No hay pagos pendientes a proveedores</p>
          </div>
        ) : (
          <div className="space-y-3">
            {Object.entries(byProvider).map(([provider, items]) => {
              const total = items.reduce((s, i) => s + i.providerAmount, 0);
              const isExpanded = expandedProvider === provider;
              return (
                <div key={provider} className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
                  <button
                    className="w-full px-5 py-4 flex items-center gap-3 text-left hover:bg-muted/20 transition-colors"
                    onClick={() => setExpandedProvider(isExpanded ? null : provider)}
                  >
                    <Building2 className="w-5 h-5 text-amber-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold">{provider}</p>
                      <p className="text-xs text-muted-foreground">{items.length} venta{items.length !== 1 ? "s" : ""} pendiente{items.length !== 1 ? "s" : ""}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-amber-600 text-lg">{formatCurrency(total)}</p>
                      <p className="text-xs text-muted-foreground">por pagar</p>
                    </div>
                    {isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />}
                  </button>

                  {isExpanded && (
                    <div className="border-t border-border divide-y divide-border">
                      {items.map(item => (
                        <div key={item.id} className="px-5 py-3.5 flex items-center gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm">{item.paquete?.name}</span>
                              {item.reservation && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Ticket className="w-3 h-3" />
                                  {item.reservation.reservationCode} · {item.reservation.clientName}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
                              <span>{item.numPersons} persona{item.numPersons !== 1 ? "s" : ""} × {formatCurrency(item.pricePerPerson)}</span>
                              <span className="text-emerald-600">Mi comisión: {formatCurrency(item.commissionAmount)}</span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">{format(parseISO(item.createdAt), "d MMM yyyy", { locale: es })}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-bold text-amber-600">{formatCurrency(item.providerAmount)}</p>
                            <button
                              onClick={() => markPaid.mutate(item)}
                              disabled={markPaid.isPending}
                              className="mt-1 flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700 transition-colors ml-auto"
                            >
                              {markPaid.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                              Marcar pagado
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
