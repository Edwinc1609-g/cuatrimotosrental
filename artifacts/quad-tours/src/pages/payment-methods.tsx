import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Pencil, Trash2, CreditCard, Banknote, Wallet, Landmark, Smartphone, MoreHorizontal, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

const TYPE_OPTIONS = [
  { value: "cash",     label: "Efectivo",        icon: Banknote },
  { value: "card",     label: "Tarjeta",          icon: CreditCard },
  { value: "transfer", label: "Transferencia",    icon: Landmark },
  { value: "digital",  label: "Pago digital",     icon: Smartphone },
  { value: "other",    label: "Otro",             icon: Wallet },
];

const TYPE_COLORS: Record<string, string> = {
  cash:     "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
  card:     "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
  transfer: "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400",
  digital:  "bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400",
  other:    "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};

function TypeIcon({ type, className }: { type: string; className?: string }) {
  const opt = TYPE_OPTIONS.find(o => o.value === type) || TYPE_OPTIONS[4];
  const Icon = opt.icon;
  return <Icon className={cn("w-4 h-4", className)} />;
}

async function apiFetch(path: string, opts?: RequestInit) {
  const r = await fetch(`${BASE}${path}`, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${r.status}`);
  }
  return r.status === 204 ? null : r.json();
}

function usePaymentMethods() {
  const qc = useQueryClient();
  const [data, setData] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);

  const refetch = () => {
    setLoading(true);
    apiFetch("/api/payment-methods").then(setData).finally(() => setLoading(false));
  };

  if (data === null && !loading) refetch();

  return { data: data ?? [], loading, refetch, qc };
}

export default function PaymentMethodsPage() {
  const { data, loading, refetch } = usePaymentMethods();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const openAdd = () => { setEditing(null); setShowForm(true); };
  const openEdit = (m: any) => { setEditing(m); setShowForm(true); };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`¿Eliminar el medio de pago "${name}"?`)) return;
    try {
      await apiFetch(`/api/payment-methods/${id}`, { method: "DELETE" });
      toast({ title: "Medio de pago eliminado" });
      refetch();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-bold text-2xl">Medios de Pago</h1>
          <p className="text-muted-foreground text-sm mt-1">Configura los métodos disponibles al registrar pagos</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Nuevo medio de pago
        </button>
      </div>

      {/* Type legend */}
      <div className="flex flex-wrap gap-2">
        {TYPE_OPTIONS.map(t => (
          <span key={t.value} className={cn("flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium", TYPE_COLORS[t.value])}>
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </span>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="text-center py-16 text-muted-foreground text-sm">Cargando...</div>
      ) : data.length === 0 ? (
        <div className="text-center py-20 space-y-3">
          <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto">
            <CreditCard className="w-8 h-8 text-muted-foreground/50" />
          </div>
          <p className="text-muted-foreground">No hay medios de pago configurados.</p>
          <button onClick={openAdd} className="text-primary text-sm hover:underline">Agregar el primero</button>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          {data.map((m: any, i: number) => (
            <div key={m.id} className={cn("flex items-center gap-4 px-5 py-4", i > 0 && "border-t border-border")}>
              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", TYPE_COLORS[m.type] || TYPE_COLORS.other)}>
                <TypeIcon type={m.type} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm flex items-center gap-2">
                  {m.name}
                  {!m.active && (
                    <span className="px-2 py-0.5 bg-muted text-muted-foreground text-[10px] rounded-full font-medium">Inactivo</span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground capitalize">
                  {TYPE_OPTIONS.find(o => o.value === m.type)?.label || m.type}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => openEdit(m)} className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground hover:text-foreground">
                  <Pencil className="w-4 h-4" />
                </button>
                <button onClick={() => handleDelete(m.id, m.name)} className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors text-muted-foreground hover:text-rose-500">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Form modal */}
      <AnimatePresence>
        {showForm && (
          <PaymentMethodForm
            editing={editing}
            onClose={() => setShowForm(false)}
            onSaved={() => { setShowForm(false); refetch(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function PaymentMethodForm({ editing, onClose, onSaved }: { editing: any; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(editing?.name || "");
  const [type, setType] = useState(editing?.type || "cash");
  const [active, setActive] = useState(editing?.active !== false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/payment-methods/${editing.id}`, { method: "PUT", body: JSON.stringify({ name: name.trim(), type, active }) });
        toast({ title: "Medio de pago actualizado" });
      } else {
        await apiFetch("/api/payment-methods", { method: "POST", body: JSON.stringify({ name: name.trim(), type, active }) });
        toast({ title: "Medio de pago creado" });
      }
      onSaved();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        onClick={e => e.target === e.currentTarget && onClose()}
      >
        <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-lg">{editing ? "Editar medio de pago" : "Nuevo medio de pago"}</h2>
            <button onClick={onClose} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Nombre *</label>
              <input
                autoFocus
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Ej: Efectivo, Nequi, Daviplata..."
                className="w-full px-3 py-2.5 bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Tipo</label>
              <div className="grid grid-cols-3 gap-2">
                {TYPE_OPTIONS.map(t => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setType(t.value)}
                      className={cn(
                        "flex flex-col items-center gap-1.5 px-3 py-3 rounded-xl border text-xs font-medium transition-all",
                        type === t.value
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border hover:border-primary/50 hover:bg-muted/50 text-muted-foreground"
                      )}
                    >
                      <Icon className="w-4 h-4" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <div
                onClick={() => setActive(!active)}
                className={cn(
                  "w-11 h-6 rounded-full transition-colors relative",
                  active ? "bg-primary" : "bg-muted"
                )}
              >
                <div className={cn(
                  "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform",
                  active ? "translate-x-6" : "translate-x-1"
                )} />
              </div>
              <span className="text-sm font-medium">Activo</span>
            </label>

            <div className="flex gap-2 pt-2">
              <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 bg-secondary text-secondary-foreground rounded-xl text-sm font-medium hover:bg-secondary/80">
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="flex-1 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold disabled:opacity-50 hover:bg-primary/90 transition-colors"
              >
                {saving ? "Guardando..." : editing ? "Guardar cambios" : "Crear medio de pago"}
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </>
  );
}
