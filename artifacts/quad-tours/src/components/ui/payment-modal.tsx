import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { X, CreditCard, Banknote, Landmark, Smartphone, Wallet, CheckCircle2, Package } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/utils";
import { authFetch as apiFetch } from "@/lib/auth-fetch";

const TYPE_ICONS: Record<string, any> = {
  cash: Banknote,
  card: CreditCard,
  transfer: Landmark,
  digital: Smartphone,
  other: Wallet,
};

interface AnticipModalProps {
  reservationId: number;
  reservationCode: string;
  totalPrice: number;
  paidAmount: number;
  packages?: any[];
  onClose: () => void;
  onSuccess: (updatedReservation: any) => void;
}

export function PaymentModal({ reservationId, reservationCode, totalPrice, paidAmount, packages = [], onClose, onSuccess }: AnticipModalProps) {
  const queryClient = useQueryClient();
  const pending = totalPrice - paidAmount;
  const packageTotal = packages.reduce((s, p) => s + Number(p.totalPrice || 0), 0);
  const grandTotal = totalPrice + packageTotal;

  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<number | null>(null);
  const [amount, setAmount] = useState(String(Math.max(0, pending)));
  const [description, setDescription] = useState("");
  const [paidBy, setPaidBy] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch("/api/payment-methods").then(data => {
      setPaymentMethods(data || []);
      if (data && data.length > 0) setSelectedMethod(data[0].id);
    }).catch(() => {});
  }, []);

  const handleRegister = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { toast({ title: "Ingresa un monto válido", variant: "destructive" }); return; }
    if (!selectedMethod && paymentMethods.length > 0) { toast({ title: "Selecciona un medio de pago", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const result = await apiFetch(`/api/reservations/${reservationId}/anticipos`, {
        method: "POST",
        body: JSON.stringify({ amount: amt, paymentMethodId: selectedMethod, description, paidBy: paidBy || "Operador" })
      });
      queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
      queryClient.invalidateQueries({ queryKey: ["/api/income"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: `Pago de ${formatCurrency(amt)} registrado` });
      onSuccess(result.reservation);
    } catch (e: any) {
      toast({
        title: "Error al registrar pago",
        description: e.message === "NO_CASH_SESSION"
          ? "Abre la caja antes de registrar el anticipo."
          : e.message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60]"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-[70] flex items-center justify-center p-4"
        onClick={e => e.target === e.currentTarget && onClose()}
      >
        <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md">
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div>
              <h2 className="font-bold text-base">Registrar Pago</h2>
              <p className="text-xs text-muted-foreground">{reservationCode}</p>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            {/* Desglose de cobro al cliente */}
            <div className="bg-muted/30 rounded-xl p-4 space-y-2 text-sm">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">Total a cobrar al cliente</p>

              {/* Tour */}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tour</span>
                <span className="font-semibold">{formatCurrency(totalPrice)}</span>
              </div>
              <div className="flex justify-between pl-3 text-xs text-muted-foreground">
                <span>· Ya abonado</span>
                <span className="text-emerald-600 font-medium">{formatCurrency(paidAmount)}</span>
              </div>
              {pending > 0 && (
                <div className="flex justify-between pl-3 text-xs">
                  <span className="text-muted-foreground">· Pendiente tour</span>
                  <span className="text-amber-600 font-semibold">{formatCurrency(pending)}</span>
                </div>
              )}

              {/* Packages */}
              {packages.length > 0 && (
                <>
                  <div className="border-t border-border/60 pt-2 mt-1" />
                  {packages.map(pkg => (
                    <div key={pkg.id} className="flex justify-between items-start gap-2">
                      <div className="flex items-center gap-1.5 text-muted-foreground min-w-0">
                        <Package className="w-3.5 h-3.5 shrink-0 text-violet-500" />
                        <span className="truncate">{pkg.paquete?.name || "Paquete"}</span>
                        <span className="text-xs">×{pkg.numPersons}</span>
                      </div>
                      <span className="font-semibold shrink-0">{formatCurrency(Number(pkg.totalPrice))}</span>
                    </div>
                  ))}
                </>
              )}

              {/* Grand total */}
              <div className={cn("flex justify-between border-t border-border pt-2 mt-1", packageTotal > 0 ? "border-primary/30" : "")}>
                <span className="font-bold text-base">Total cliente</span>
                <span className="font-bold text-base text-primary">{formatCurrency(grandTotal)}</span>
              </div>

              {/* Package info note */}
              {packageTotal > 0 && (
                <p className="text-xs text-violet-600 bg-violet-50 rounded-lg px-3 py-2 mt-1">
                  Los paquetes ({formatCurrency(packageTotal)}) se administran en el módulo de Paquetes y no entran a caja.
                </p>
              )}
            </div>

            {/* Monto del tour a registrar */}
            <div>
              <label className="text-sm font-semibold block mb-1">Monto del tour a registrar *</label>
              <p className="text-xs text-muted-foreground mb-1.5">Solo el valor del tour entra a ingresos/caja.</p>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">$</span>
                <input
                  type="number"
                  min="1"
                  step="1000"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  className="w-full pl-8 pr-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                />
              </div>
              {pending > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(String(pending))}
                  className="mt-1.5 text-xs text-primary hover:underline"
                >
                  Completar saldo del tour ({formatCurrency(pending)})
                </button>
              )}
            </div>

            {/* Medio de pago */}
            {paymentMethods.length > 0 && (
              <div>
                <label className="text-sm font-semibold block mb-2">Medio de pago *</label>
                <div className="grid grid-cols-2 gap-2">
                  {paymentMethods.filter(m => m.active).map(m => {
                    const Icon = TYPE_ICONS[m.type] || Wallet;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMethod(m.id)}
                        className={cn(
                          "flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all text-left",
                          selectedMethod === m.id
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border hover:border-primary/50 hover:bg-muted/50 text-foreground"
                        )}
                      >
                        {selectedMethod === m.id
                          ? <CheckCircle2 className="w-4 h-4 shrink-0" />
                          : <Icon className="w-4 h-4 shrink-0 text-muted-foreground" />
                        }
                        <span className="truncate">{m.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Responsable */}
            <div>
              <label className="text-sm font-semibold block mb-1.5">Recibido por</label>
              <input
                type="text"
                placeholder="Nombre del operador"
                value={paidBy}
                onChange={e => setPaidBy(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            {/* Nota */}
            <div>
              <label className="text-sm font-semibold block mb-1.5">Nota (opcional)</label>
              <input
                type="text"
                placeholder="Ej: Pago completo en efectivo..."
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button onClick={onClose} className="flex-1 px-4 py-2.5 bg-secondary text-secondary-foreground rounded-xl text-sm font-medium hover:bg-secondary/80">
                Cancelar
              </button>
              <button
                onClick={handleRegister}
                disabled={saving || !amount || parseFloat(amount) <= 0}
                className="flex-1 px-4 py-2.5 bg-emerald-500 text-white rounded-xl text-sm font-bold hover:bg-emerald-600 disabled:opacity-50 transition-colors"
              >
                {saving ? "Registrando..." : "Registrar pago"}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </>
  );
}
