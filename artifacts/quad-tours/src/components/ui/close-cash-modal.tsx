import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronRight, AlertTriangle, CheckCircle2, TrendingUp, TrendingDown, Minus as MinusIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

async function apiFetch(path: string, opts?: RequestInit) {
  const r = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const body = r.status === 204 ? null : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body?.error || `HTTP ${r.status}`);
  return body;
}

interface Props {
  session: any;
  onClose: () => void;
  onClosed: () => void;
}

interface MethodBalance {
  id: number;
  name: string;
  type: string;
  systemAmount: number;
  reportedAmount: string;
}

export function CloseCashModal({ session, onClose, onClosed }: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [methods, setMethods] = useState<MethodBalance[]>([]);
  const [cashReported, setCashReported] = useState("");
  const [notes, setNotes] = useState("");
  const [closedBy, setClosedBy] = useState(session?.openedBy || "");
  const [closing, setClosing] = useState(false);
  const [loadingMethods, setLoadingMethods] = useState(true);

  // System-calculated balance (all methods combined)
  const systemBalance =
    (session?.openingBalance || 0) +
    (session?.totalIncome || 0) -
    (session?.totalExpenses || 0);

  // Fetch payment methods + their income totals from transactions
  useEffect(() => {
    const load = async () => {
      setLoadingMethods(true);
      try {
        const [pms, sessionDetail] = await Promise.all([
          apiFetch("/api/payment-methods"),
          apiFetch(`/api/cash-sessions/${session.id}`),
        ]);

        const txs: any[] = sessionDetail?.transactions || [];

        // Calculate income per payment method
        const pmIncome: Record<number, number> = {};
        let cashIncome = (session?.openingBalance || 0);
        for (const tx of txs) {
          const amt = tx.type === "income" ? tx.amount : -tx.amount;
          if (tx.paymentMethodId) {
            pmIncome[tx.paymentMethodId] = (pmIncome[tx.paymentMethodId] || 0) + amt;
          } else {
            cashIncome += amt;
          }
        }

        // Build method list with system amounts (only non-cash active methods)
        const methodList: MethodBalance[] = (pms || [])
          .filter((m: any) => m.active && m.type !== "cash")
          .map((m: any) => ({
            id: m.id,
            name: m.name,
            type: m.type,
            systemAmount: pmIncome[m.id] || 0,
            reportedAmount: String(Math.max(0, pmIncome[m.id] || 0)),
          }));

        setMethods(methodList);
        // Pre-fill cash with system balance minus non-cash amounts
        const nonCashSystem = methodList.reduce((s, m) => s + m.systemAmount, 0);
        const suggestedCash = systemBalance - nonCashSystem;
        setCashReported(String(Math.max(0, suggestedCash)));
      } catch (e) {
        console.error("Error loading methods:", e);
      } finally {
        setLoadingMethods(false);
      }
    };
    load();
  }, [session?.id]);

  // Cash system amount = systemBalance minus other methods' amounts
  const nonCashSystem = methods.reduce((s, m) => s + m.systemAmount, 0);
  const cashSystemAmount = systemBalance - nonCashSystem;

  const cashDiff = parseFloat(cashReported || "0") - cashSystemAmount;

  function updateMethodReported(id: number, value: string) {
    setMethods(prev => prev.map(m => m.id === id ? { ...m, reportedAmount: value } : m));
  }

  // Summary rows for step 2
  const summaryRows = [
    {
      name: "Efectivo",
      type: "cash",
      system: cashSystemAmount,
      reported: parseFloat(cashReported || "0"),
      diff: parseFloat(cashReported || "0") - cashSystemAmount,
    },
    ...methods.map(m => ({
      name: m.name,
      type: m.type,
      system: m.systemAmount,
      reported: parseFloat(m.reportedAmount || "0"),
      diff: parseFloat(m.reportedAmount || "0") - m.systemAmount,
    })),
  ];

  const totalReported = summaryRows.reduce((s, r) => s + r.reported, 0);
  const totalDiff = totalReported - systemBalance;
  const hasDiff = Math.abs(totalDiff) > 0.5;

  const handleClose = async () => {
    if (!closedBy.trim()) return;
    setClosing(true);
    try {
      await apiFetch(`/api/cash-sessions/${session.id}/close`, {
        method: "POST",
        body: JSON.stringify({
          closingBalance: totalReported,
          closedBy: closedBy.trim(),
          notes: notes.trim() || undefined,
        }),
      });
      onClosed();
    } catch (e: any) {
      console.error("Error closing session:", e);
    } finally {
      setClosing(false);
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[80]"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-[90] flex items-center justify-center p-4"
        onClick={e => e.target === e.currentTarget && onClose()}
      >
        <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
            <div>
              <h2 className="font-bold text-base">Cierre de caja</h2>
              <p className="text-xs text-muted-foreground">Operador: {session?.openedBy}</p>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Step indicator */}
          <div className="flex items-center justify-center gap-4 px-6 py-4 border-b border-border shrink-0 bg-muted/20">
            {[
              { n: 1, label: "Reportar saldo" },
              { n: 2, label: "Finalizar" },
            ].map((s, i) => (
              <div key={s.n} className="flex items-center gap-2">
                {i > 0 && <ChevronRight className="w-4 h-4 text-muted-foreground/50" />}
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors",
                    step >= s.n
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  )}>
                    {s.n}
                  </div>
                  <span className={cn(
                    "text-sm font-medium",
                    step === s.n ? "text-foreground" : "text-muted-foreground"
                  )}>
                    {s.label}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto">
            {loadingMethods ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground text-sm">
                Cargando información de caja...
              </div>
            ) : (
              <>
                {/* ── STEP 1 ──────────────────────────────────────── */}
                {step === 1 && (
                  <div className="p-6 space-y-6">

                    {/* Operator */}
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Responsable del cierre *</label>
                      <input
                        type="text"
                        value={closedBy}
                        onChange={e => setClosedBy(e.target.value)}
                        placeholder="Nombre del operador"
                        className="w-full max-w-xs px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
                      />
                    </div>

                    {/* Cash (Efectivo) section */}
                    <div className="border border-border rounded-xl overflow-hidden">
                      <div className="flex items-stretch">
                        {/* System balance */}
                        <div className="flex-1 p-4 border-r border-border">
                          <p className="text-xs text-muted-foreground mb-1">Saldo actual en el sistema</p>
                          <p className={cn(
                            "text-2xl font-bold",
                            cashSystemAmount < 0 ? "text-red-500" : "text-foreground"
                          )}>
                            {formatCurrency(cashSystemAmount)}
                          </p>
                          <span className="inline-block mt-1 px-2 py-0.5 bg-emerald-100 text-emerald-700 text-xs rounded-full font-medium">Efectivo</span>
                        </div>
                        {/* Arrow */}
                        <div className="flex items-center px-3 text-muted-foreground">
                          <ChevronRight className="w-5 h-5" />
                        </div>
                        {/* Reported */}
                        <div className="flex-1 p-4">
                          <p className="text-xs text-muted-foreground mb-1">Saldo con el que cierras el turno:</p>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-muted-foreground">COP</span>
                            <input
                              type="number"
                              value={cashReported}
                              onChange={e => setCashReported(e.target.value)}
                              className="flex-1 px-3 py-2 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                            />
                          </div>
                          {Math.abs(cashDiff) > 0.5 && (
                            <p className={cn(
                              "text-xs mt-1.5 font-medium",
                              cashDiff < 0 ? "text-red-500" : "text-emerald-600"
                            )}>
                              Diferencia: {cashDiff > 0 ? "+" : ""}{formatCurrency(cashDiff)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Other payment methods */}
                    {methods.length > 0 && (
                      <div>
                        <p className="text-sm font-semibold text-muted-foreground mb-3">Control para las otras formas de pago:</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {methods.map(m => {
                            const rep = parseFloat(m.reportedAmount || "0");
                            const diff = rep - m.systemAmount;
                            return (
                              <div key={m.id} className="border border-border rounded-xl p-4 space-y-2">
                                <p className="text-xs font-semibold text-foreground">{m.name}</p>
                                <p className="text-xs text-muted-foreground">Saldo con el que cierras el turno:</p>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold text-muted-foreground shrink-0">COP</span>
                                  <input
                                    type="number"
                                    value={m.reportedAmount}
                                    onChange={e => updateMethodReported(m.id, e.target.value)}
                                    className="flex-1 min-w-0 px-2.5 py-1.5 text-sm bg-background border border-border rounded-lg outline-none focus:ring-2 focus:ring-primary/20"
                                  />
                                </div>
                                {Math.abs(diff) > 0.5 && (
                                  <p className={cn("text-xs font-medium", diff < 0 ? "text-red-500" : "text-emerald-600")}>
                                    {diff > 0 ? "+" : ""}{formatCurrency(diff)}
                                  </p>
                                )}
                                <p className="text-[10px] text-muted-foreground">
                                  Sistema registró: {formatCurrency(m.systemAmount)}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Notes */}
                    <div>
                      <label className="text-sm font-semibold block mb-1.5">Notas para el cierre de caja:</label>
                      <textarea
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                        rows={3}
                        placeholder="Observaciones, novedades del turno..."
                        className="w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                      />
                    </div>
                  </div>
                )}

                {/* ── STEP 2 ──────────────────────────────────────── */}
                {step === 2 && (
                  <div className="p-6 space-y-5">
                    {/* Discrepancy alert */}
                    {hasDiff && (
                      <div className={cn(
                        "flex items-start gap-3 p-4 rounded-xl border",
                        totalDiff < 0
                          ? "bg-red-50 dark:bg-red-950/20 border-red-200 text-red-700"
                          : "bg-amber-50 dark:bg-amber-950/20 border-amber-200 text-amber-700"
                      )}>
                        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-sm">
                            {totalDiff < 0 ? "Faltante de caja" : "Sobrante de caja"}
                          </p>
                          <p className="text-sm">
                            Diferencia total: {totalDiff > 0 ? "+" : ""}{formatCurrency(totalDiff)}
                          </p>
                        </div>
                      </div>
                    )}
                    {!hasDiff && (
                      <div className="flex items-center gap-3 p-4 rounded-xl border bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 text-emerald-700">
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <p className="font-semibold text-sm">Cuadre perfecto — sin diferencias</p>
                      </div>
                    )}

                    {/* Summary table */}
                    <div className="border border-border rounded-xl overflow-hidden">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-muted/40 border-b border-border">
                            <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground">Forma de pago</th>
                            <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">Sistema</th>
                            <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">Reportado</th>
                            <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">Diferencia</th>
                          </tr>
                        </thead>
                        <tbody>
                          {summaryRows.map((row, i) => (
                            <tr key={row.name} className={cn("border-b border-border last:border-0", i % 2 === 0 ? "bg-background" : "bg-muted/20")}>
                              <td className="px-4 py-3 font-medium">{row.name}</td>
                              <td className="px-4 py-3 text-right text-muted-foreground">{formatCurrency(row.system)}</td>
                              <td className="px-4 py-3 text-right font-semibold">{formatCurrency(row.reported)}</td>
                              <td className="px-4 py-3 text-right">
                                {Math.abs(row.diff) < 0.5 ? (
                                  <span className="flex items-center justify-end gap-1 text-emerald-600">
                                    <MinusIcon className="w-3.5 h-3.5" /> OK
                                  </span>
                                ) : row.diff < 0 ? (
                                  <span className="flex items-center justify-end gap-1 text-red-500 font-semibold">
                                    <TrendingDown className="w-3.5 h-3.5" />
                                    {formatCurrency(row.diff)}
                                  </span>
                                ) : (
                                  <span className="flex items-center justify-end gap-1 text-amber-600 font-semibold">
                                    <TrendingUp className="w-3.5 h-3.5" />
                                    +{formatCurrency(row.diff)}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-muted/40 border-t-2 border-border">
                            <td className="px-4 py-3 font-bold">TOTAL</td>
                            <td className="px-4 py-3 text-right font-bold">{formatCurrency(systemBalance)}</td>
                            <td className="px-4 py-3 text-right font-bold">{formatCurrency(totalReported)}</td>
                            <td className={cn("px-4 py-3 text-right font-bold", totalDiff < -0.5 ? "text-red-500" : totalDiff > 0.5 ? "text-amber-600" : "text-emerald-600")}>
                              {totalDiff > 0.5 ? "+" : ""}{Math.abs(totalDiff) < 0.5 ? "OK" : formatCurrency(totalDiff)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* Session summary */}
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 rounded-xl p-3 text-center">
                        <p className="text-muted-foreground mb-1">Total ingresos</p>
                        <p className="font-bold text-emerald-600">{formatCurrency(session?.totalIncome || 0)}</p>
                      </div>
                      <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 rounded-xl p-3 text-center">
                        <p className="text-muted-foreground mb-1">Total gastos</p>
                        <p className="font-bold text-red-500">{formatCurrency(session?.totalExpenses || 0)}</p>
                      </div>
                      <div className="bg-muted/40 border border-border rounded-xl p-3 text-center">
                        <p className="text-muted-foreground mb-1">Neto del turno</p>
                        <p className={cn("font-bold", (session?.totalIncome || 0) - (session?.totalExpenses || 0) >= 0 ? "text-foreground" : "text-red-500")}>
                          {formatCurrency((session?.totalIncome || 0) - (session?.totalExpenses || 0))}
                        </p>
                      </div>
                    </div>

                    {notes && (
                      <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 rounded-xl p-3">
                        <p className="text-xs font-semibold text-amber-700 mb-1">Notas del turno</p>
                        <p className="text-sm text-foreground">{notes}</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex gap-3 px-6 py-4 border-t border-border shrink-0">
            {step === 1 ? (
              <>
                <button
                  onClick={onClose}
                  className="flex-1 px-4 py-2.5 bg-secondary text-secondary-foreground rounded-xl text-sm font-medium hover:bg-secondary/80 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => setStep(2)}
                  disabled={!closedBy.trim() || loadingMethods}
                  className="flex-1 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  Continuar →
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 px-4 py-2.5 bg-secondary text-secondary-foreground rounded-xl text-sm font-medium hover:bg-secondary/80 transition-colors"
                >
                  ← Volver
                </button>
                <button
                  onClick={handleClose}
                  disabled={closing}
                  className="flex-1 px-4 py-2.5 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 disabled:opacity-50 transition-colors"
                >
                  {closing ? "Cerrando caja..." : "Cerrar Caja"}
                </button>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </>
  );
}
