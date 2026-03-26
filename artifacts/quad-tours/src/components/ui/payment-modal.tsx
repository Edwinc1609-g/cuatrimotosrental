import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, LockOpen, CreditCard, Banknote, Landmark, Smartphone, Wallet, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useGetCurrentCashSession, useOpenCashSession } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

async function apiFetch(path: string, opts?: RequestInit) {
  const r = await fetch(`${BASE}${path}`, { headers: { "Content-Type": "application/json" }, ...opts });
  const body = r.status === 204 ? null : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body?.error || `HTTP ${r.status}`);
  return body;
}

const TYPE_ICONS: Record<string, any> = {
  cash: Banknote,
  card: CreditCard,
  transfer: Landmark,
  digital: Smartphone,
  other: Wallet,
};

interface PaymentModalProps {
  reservationId: number;
  reservationCode: string;
  totalPrice: number;
  paidAmount: number;
  onClose: () => void;
  onSuccess: (updatedReservation: any) => void;
}

export function PaymentModal({ reservationId, reservationCode, totalPrice, paidAmount, onClose, onSuccess }: PaymentModalProps) {
  const queryClient = useQueryClient();
  const { data: cashSession, refetch: refetchSession } = useGetCurrentCashSession();
  const openSessionMut = useOpenCashSession();

  const pending = totalPrice - paidAmount;
  const [step, setStep] = useState<"check" | "open-cash" | "pay">("check");
  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<number | null>(null);
  const [amount, setAmount] = useState(String(Math.max(0, pending)));
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  // Open cash form state
  const [openingBalance, setOpeningBalance] = useState("");
  const [operatorName, setOperatorName] = useState("");
  const [openingCash, setOpeningCash] = useState(false);

  useEffect(() => {
    if (cashSession?.status === "open") {
      setStep("pay");
    } else if (cashSession !== undefined) {
      setStep("open-cash");
    }
  }, [cashSession]);

  useEffect(() => {
    if (step === "pay") {
      apiFetch("/api/payment-methods").then(data => {
        setPaymentMethods(data || []);
        if (data && data.length > 0) setSelectedMethod(data[0].id);
      }).catch(() => {});
    }
  }, [step]);

  const handleOpenCash = async () => {
    if (!operatorName.trim()) { toast({ title: "Ingresa el nombre del responsable", variant: "destructive" }); return; }
    setOpeningCash(true);
    try {
      await openSessionMut.mutateAsync({ data: { openingBalance: parseFloat(openingBalance) || 0, openedBy: operatorName } });
      queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
      await refetchSession();
      setStep("pay");
      toast({ title: "Caja abierta exitosamente" });
    } catch (e: any) {
      toast({ title: "Error al abrir caja", description: e.message, variant: "destructive" });
    } finally {
      setOpeningCash(false);
    }
  };

  const handlePay = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { toast({ title: "Ingresa un monto válido", variant: "destructive" }); return; }
    if (!selectedMethod && paymentMethods.length > 0) { toast({ title: "Selecciona un medio de pago", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const result = await apiFetch(`/api/reservations/${reservationId}/payments`, {
        method: "POST",
        body: JSON.stringify({ amount: amt, paymentMethodId: selectedMethod, description, paidBy: operatorName || "Operador" })
      });
      queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
      toast({ title: `Pago de ${formatCurrency(amt)} registrado exitosamente` });
      onSuccess(result.reservation);
    } catch (e: any) {
      if (e.message === "NO_CASH_SESSION") {
        setStep("open-cash");
      } else {
        toast({ title: "Error al registrar pago", description: e.message, variant: "destructive" });
      }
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
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div>
              <h2 className="font-bold text-base">Registrar Pago</h2>
              <p className="text-xs text-muted-foreground">{reservationCode}</p>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6">
            {/* Step: loading */}
            {step === "check" && (
              <div className="text-center py-8 text-muted-foreground text-sm">Verificando caja...</div>
            )}

            {/* Step: open cash session first */}
            {step === "open-cash" && (
              <div className="space-y-5">
                <div className="flex flex-col items-center text-center gap-3 py-2">
                  <div className="w-14 h-14 bg-amber-100 dark:bg-amber-950/30 rounded-2xl flex items-center justify-center">
                    <LockOpen className="w-7 h-7 text-amber-600" />
                  </div>
                  <div>
                    <p className="font-semibold">Caja cerrada</p>
                    <p className="text-sm text-muted-foreground mt-1">Para registrar un pago debes abrir la caja primero.</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Responsable *</label>
                    <input
                      type="text"
                      placeholder="Nombre del operador"
                      value={operatorName}
                      onChange={e => setOperatorName(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Saldo inicial en caja</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={openingBalance}
                      onChange={e => setOpeningBalance(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <button onClick={onClose} className="flex-1 px-4 py-2.5 bg-secondary text-secondary-foreground rounded-xl text-sm font-medium hover:bg-secondary/80">
                    Cancelar
                  </button>
                  <button
                    onClick={handleOpenCash}
                    disabled={openingCash || !operatorName.trim()}
                    className="flex-1 px-4 py-2.5 bg-emerald-500 text-white rounded-xl text-sm font-bold hover:bg-emerald-600 disabled:opacity-50"
                  >
                    {openingCash ? "Abriendo..." : "Abrir caja y continuar"}
                  </button>
                </div>
              </div>
            )}

            {/* Step: payment form */}
            {step === "pay" && (
              <div className="space-y-5">
                {/* Summary */}
                <div className="bg-muted/30 rounded-xl p-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total reserva</span>
                    <span className="font-bold">{formatCurrency(totalPrice)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Ya pagado</span>
                    <span className="font-semibold text-emerald-600">{formatCurrency(paidAmount)}</span>
                  </div>
                  {pending > 0 && (
                    <div className="flex justify-between border-t border-border pt-2">
                      <span className="font-semibold">Saldo pendiente</span>
                      <span className="font-bold text-red-500">{formatCurrency(pending)}</span>
                    </div>
                  )}
                </div>

                {/* Amount */}
                <div>
                  <label className="text-sm font-semibold block mb-1.5">Monto del pago *</label>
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
                      Pagar saldo completo ({formatCurrency(pending)})
                    </button>
                  )}
                </div>

                {/* Payment methods */}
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
                    {paymentMethods.filter(m => m.active).length === 0 && (
                      <p className="text-xs text-amber-600 mt-1">No hay medios de pago activos. <a href="/payment-methods" className="underline">Configura uno</a></p>
                    )}
                  </div>
                )}

                {/* Description */}
                <div>
                  <label className="text-sm font-semibold block mb-1.5">Nota (opcional)</label>
                  <input
                    type="text"
                    placeholder="Ej: Anticipo inicial..."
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
                    onClick={handlePay}
                    disabled={saving || !amount || parseFloat(amount) <= 0}
                    className="flex-1 px-4 py-2.5 bg-emerald-500 text-white rounded-xl text-sm font-bold hover:bg-emerald-600 disabled:opacity-50 transition-colors"
                  >
                    {saving ? "Registrando..." : "Registrar Pago"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </>
  );
}
