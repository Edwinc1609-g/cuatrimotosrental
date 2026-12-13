import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle, ArrowDownLeft, ArrowUpRight, CalendarDays, CheckCircle2,
  ChevronDown, ChevronUp, CreditCard, Pencil, Plus, Search, Trash2, Wallet, X,
} from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

type DebtKind = "receivable" | "payable";

type DebtPayment = {
  id: number;
  debtId: number;
  amount: number;
  description: string;
  createdAt: string;
  createdBy: string | null;
  paymentMethodName: string | null;
};

type Debt = {
  id: number;
  kind: DebtKind;
  clientId: number | null;
  partyName: string;
  description: string;
  totalAmount: number;
  balance: number;
  dueDate: string | null;
  status: "open" | "paid";
  createdAt: string;
  payments: DebtPayment[];
};

type Client = { id: number; name: string; phone?: string | null; email?: string | null };
type PaymentMethod = { id: number; name: string; active: boolean };
type DebtForm = { clientId: string; partyName: string; description: string; totalAmount: string; dueDate: string };

const EMPTY_FORM: DebtForm = { clientId: "", partyName: "", description: "", totalAmount: "", dueDate: "" };

function useDebtData(kind: DebtKind) {
  return useQuery<Debt[]>({
    queryKey: ["/api/debts", kind],
    queryFn: () => authFetch(`/api/debts?kind=${kind}`),
  });
}

function DebtLedger({ kind }: { kind: DebtKind }) {
  const queryClient = useQueryClient();
  const { data: debts = [], isLoading } = useDebtData(kind);
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
    queryFn: () => authFetch("/api/clients"),
    enabled: kind === "receivable",
  });
  const { data: session } = useQuery({
    queryKey: ["/api/cash-sessions/current"],
    queryFn: () => authFetch("/api/cash-sessions/current"),
  });
  const { data: paymentMethods = [] } = useQuery<PaymentMethod[]>({
    queryKey: ["/api/payment-methods"],
    queryFn: () => authFetch("/api/payment-methods"),
  });

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "open" | "paid">("open");
  const [formDebt, setFormDebt] = useState<Debt | null | undefined>(undefined);
  const [form, setForm] = useState<DebtForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [paymentDebt, setPaymentDebt] = useState<Debt | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [paying, setPaying] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const isReceivable = kind === "receivable";
  const isCashOpen = session?.status === "open";
  const title = isReceivable ? "Quién me debe" : "A quién le debo";
  const help = isReceivable
    ? "Controla los fiados y saldos que tus clientes aún deben."
    : "Lleva el control de las deudas pendientes con tus proveedores.";
  const personLabel = isReceivable ? "Cliente" : "Proveedor";
  const today = format(new Date(), "yyyy-MM-dd");

  const visibleDebts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return debts.filter(debt => {
      const matchesFilter = filter === "all" || (filter === "open" ? debt.balance > 0 : debt.balance <= 0);
      const matchesSearch = !query ||
        debt.partyName.toLocaleLowerCase().includes(query) ||
        debt.description.toLocaleLowerCase().includes(query);
      return matchesFilter && matchesSearch;
    });
  }, [debts, filter, search]);

  const openCount = debts.filter(debt => debt.balance > 0).length;
  const balanceTotal = debts.reduce((sum, debt) => sum + Number(debt.balance || 0), 0);
  const overdueTotal = debts.reduce((sum, debt) =>
    sum + (debt.balance > 0 && debt.dueDate && debt.dueDate < today ? debt.balance : 0), 0);

  const invalidateDebtData = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/debts", kind] });
    queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
    queryClient.invalidateQueries({ queryKey: ["/api/income"] });
    queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
    queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
  };

  const startCreate = () => {
    setFormDebt(null);
    setForm(EMPTY_FORM);
  };

  const startEdit = (debt: Debt) => {
    setFormDebt(debt);
    setForm({
      clientId: debt.clientId ? String(debt.clientId) : "",
      partyName: debt.partyName,
      description: debt.description,
      totalAmount: String(debt.totalAmount),
      dueDate: debt.dueDate ?? "",
    });
  };

  const closeForm = () => setFormDebt(undefined);

  const saveDebt = async (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(form.totalAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !form.description.trim()) {
      toast({ title: "Revisa los datos", description: "Ingresa un concepto y un monto mayor que cero.", variant: "destructive" });
      return;
    }
    if (isReceivable && !form.clientId) {
      toast({ title: "Selecciona un cliente", variant: "destructive" });
      return;
    }
    if (!isReceivable && !form.partyName.trim()) {
      toast({ title: "Ingresa el nombre del proveedor", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        kind,
        clientId: isReceivable ? Number(form.clientId) : undefined,
        partyName: isReceivable ? undefined : form.partyName.trim(),
        description: form.description.trim(),
        totalAmount: amount,
        dueDate: form.dueDate || null,
      };
      await authFetch(formDebt?.id ? `/api/debts/${formDebt.id}` : "/api/debts", {
        method: formDebt?.id ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      invalidateDebtData();
      closeForm();
      toast({ title: formDebt?.id ? "Deuda actualizada" : "Deuda registrada" });
    } catch (error: any) {
      toast({ title: "No se pudo guardar", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const startPayment = (debt: Debt) => {
    setPaymentDebt(debt);
    setPaymentAmount(String(debt.balance));
    setPaymentMethodId(String(paymentMethods.find(method => method.active)?.id ?? ""));
    setPaymentNote("");
  };

  const submitPayment = async (event: FormEvent) => {
    event.preventDefault();
    if (!paymentDebt) return;
    const amount = Number(paymentAmount);
    if (!isCashOpen) {
      toast({ title: "Caja cerrada", description: "Abre una sesión de caja antes de registrar un abono.", variant: "destructive" });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > paymentDebt.balance) {
      toast({ title: "Monto inválido", description: "El abono debe ser mayor que cero y no superar el saldo pendiente.", variant: "destructive" });
      return;
    }

    setPaying(true);
    try {
      await authFetch(`/api/debts/${paymentDebt.id}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount,
          paymentMethodId: paymentMethodId ? Number(paymentMethodId) : null,
          description: paymentNote.trim(),
        }),
      });
      invalidateDebtData();
      setPaymentDebt(null);
      toast({ title: isReceivable ? "Cobro registrado en caja" : "Pago registrado en caja" });
    } catch (error: any) {
      toast({
        title: "No se pudo registrar el abono",
        description: error.message === "NO_CASH_SESSION" ? "Abre la caja antes de registrar el abono." : error.message,
        variant: "destructive",
      });
    } finally {
      setPaying(false);
    }
  };

  const deleteDebt = async (debt: Debt) => {
    if (debt.payments.length > 0) {
      toast({ title: "No se puede eliminar", description: "Esta cuenta tiene abonos; conserva su historial.", variant: "destructive" });
      return;
    }
    if (!confirm(`¿Eliminar la deuda de ${debt.partyName} por ${formatCurrency(debt.totalAmount)}?`)) return;
    setDeletingId(debt.id);
    try {
      await authFetch(`/api/debts/${debt.id}`, { method: "DELETE" });
      invalidateDebtData();
      toast({ title: "Deuda eliminada" });
    } catch (error: any) {
      toast({ title: "No se pudo eliminar", description: error.message, variant: "destructive" });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-6xl mx-auto">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold flex items-center gap-2">
            {isReceivable
              ? <ArrowDownLeft className="w-6 h-6 text-emerald-600" />
              : <ArrowUpRight className="w-6 h-6 text-rose-600" />}
            {title}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{help}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn(
            "text-xs font-semibold px-3 py-1.5 rounded-full border",
            isCashOpen ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-amber-700 bg-amber-50 border-amber-200",
          )}>
            <Wallet className="w-3.5 h-3.5 inline mr-1" />
            {isCashOpen ? "Caja abierta" : "Caja cerrada"}
          </span>
          <button onClick={startCreate} className={cn(
            "flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white shadow-sm",
            isReceivable ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700",
          )}>
            <Plus className="w-4 h-4" /> Nueva deuda
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground">{isReceivable ? "Total pendiente por cobrar" : "Total pendiente por pagar"}</p>
          <p className={cn("text-xl font-bold mt-1", isReceivable ? "text-emerald-700" : "text-rose-700")}>{formatCurrency(balanceTotal)}</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground">Cuentas abiertas</p>
          <p className="text-xl font-bold mt-1">{openCount}</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs text-muted-foreground">Saldo vencido</p>
          <p className="text-xl font-bold mt-1 text-amber-600">{formatCurrency(overdueTotal)}</p>
        </div>
      </section>

      <section className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder={`Buscar ${personLabel.toLowerCase()} o concepto...`}
            className="w-full pl-10 pr-3 py-2.5 bg-card border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/20" />
        </div>
        <select value={filter} onChange={event => setFilter(event.target.value as typeof filter)}
          className="px-3 py-2.5 bg-card border border-border rounded-xl text-sm outline-none">
          <option value="open">Pendientes</option>
          <option value="paid">Pagadas</option>
          <option value="all">Todas</option>
        </select>
      </section>

      {isLoading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">Cargando cuentas...</div>
      ) : visibleDebts.length === 0 ? (
        <div className="py-16 text-center bg-card border border-border rounded-2xl">
          <CreditCard className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="font-semibold">{search ? "No hay coincidencias" : "No hay deudas en esta lista"}</p>
          <p className="text-sm text-muted-foreground mt-1">Registra una deuda para empezar a llevar el control.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleDebts.map(debt => {
            const isOverdue = debt.balance > 0 && !!debt.dueDate && debt.dueDate < today;
            const expanded = expandedId === debt.id;
            return (
              <article key={debt.id} className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <button type="button" onClick={() => setExpandedId(expanded ? null : debt.id)}
                    className="flex-1 min-w-0 text-left flex items-start gap-3">
                    <span className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                      isReceivable ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600",
                    )}>
                      {isReceivable ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold truncate">{debt.partyName}</span>
                        {debt.balance <= 0
                          ? <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700"><CheckCircle2 className="w-3 h-3" /> Pagada</span>
                          : isOverdue
                            ? <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700"><AlertCircle className="w-3 h-3" /> Vencida</span>
                            : <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">Pendiente</span>}
                      </span>
                      <span className="block text-sm text-muted-foreground truncate mt-1">{debt.description}</span>
                      {debt.dueDate && (
                        <span className={cn("inline-flex items-center gap-1 text-xs mt-1", isOverdue ? "text-amber-700" : "text-muted-foreground")}>
                          <CalendarDays className="w-3 h-3" /> Vence {format(parseISO(debt.dueDate), "d MMM yyyy", { locale: es })}
                        </span>
                      )}
                    </span>
                  </button>

                  <div className="flex items-center justify-between sm:justify-end gap-5">
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Saldo pendiente</p>
                      <p className={cn("text-lg font-bold", debt.balance <= 0 ? "text-emerald-600" : isReceivable ? "text-emerald-700" : "text-rose-700")}>
                        {formatCurrency(debt.balance)}
                      </p>
                      {debt.balance !== debt.totalAmount && <p className="text-[11px] text-muted-foreground">de {formatCurrency(debt.totalAmount)}</p>}
                    </div>
                    {debt.balance > 0 && (
                      <button type="button" onClick={() => startPayment(debt)} disabled={!isCashOpen}
                        className={cn("px-3 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-50 disabled:cursor-not-allowed",
                          isReceivable ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700")}>
                        {isReceivable ? "Registrar cobro" : "Registrar pago"}
                      </button>
                    )}
                    <button type="button" onClick={() => setExpandedId(expanded ? null : debt.id)} aria-label={expanded ? "Ocultar detalles" : "Ver detalles"}
                      className="p-2 rounded-lg text-muted-foreground hover:bg-muted">
                      {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-border bg-muted/10 px-4 sm:px-5 py-4">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Abonos registrados</h3>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => startEdit(debt)} className="p-2 rounded-lg text-muted-foreground hover:bg-muted" aria-label="Editar deuda">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => deleteDebt(debt)} disabled={deletingId === debt.id || debt.payments.length > 0}
                          className="p-2 rounded-lg text-muted-foreground hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 disabled:cursor-not-allowed" aria-label="Eliminar deuda">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {debt.payments.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Todavía no se registran abonos.</p>
                    ) : (
                      <div className="divide-y divide-border rounded-xl border border-border bg-card">
                        {debt.payments.map(payment => (
                          <div key={payment.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">{payment.description}</p>
                              <p className="text-xs text-muted-foreground">
                                {format(new Date(payment.createdAt), "d MMM yyyy · HH:mm", { locale: es })}
                                {payment.paymentMethodName ? ` · ${payment.paymentMethodName}` : ""}
                                {payment.createdBy ? ` · ${payment.createdBy}` : ""}
                              </p>
                            </div>
                            <p className={cn("font-bold text-sm whitespace-nowrap", isReceivable ? "text-emerald-600" : "text-rose-600")}>
                              {formatCurrency(payment.amount)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {formDebt !== undefined && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button aria-label="Cerrar formulario" className="absolute inset-0 bg-black/40" onClick={closeForm} />
          <form onSubmit={saveDebt} className="relative w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-lg">{formDebt ? "Editar deuda" : "Nueva deuda"}</h2>
                <p className="text-xs text-muted-foreground">{isReceivable ? "El registro no ingresa dinero a caja hasta cobrarlo." : "El registro no sale de caja hasta realizar el pago."}</p>
              </div>
              <button type="button" onClick={closeForm} className="p-2 rounded-lg hover:bg-muted"><X className="w-4 h-4" /></button>
            </div>

            {isReceivable ? (
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Cliente *</span>
                <select value={form.clientId} onChange={event => setForm(current => ({ ...current, clientId: event.target.value }))}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm">
                  <option value="">Selecciona un cliente...</option>
                  {clients.map(client => <option key={client.id} value={client.id}>{client.name}{client.phone ? ` · ${client.phone}` : ""}</option>)}
                </select>
                {clients.length === 0 && <span className="block text-xs text-amber-700">Primero registra al cliente en el módulo Clientes.</span>}
              </label>
            ) : (
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Proveedor *</span>
                <input value={form.partyName} onChange={event => setForm(current => ({ ...current, partyName: event.target.value }))}
                  placeholder="Nombre del proveedor o persona" className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm" />
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Concepto *</span>
              <input value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))}
                placeholder="Ej. Servicio, repuesto, fiado..." className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Monto total *</span>
                <input type="number" min="0.01" step="0.01" value={form.totalAmount}
                  onChange={event => setForm(current => ({ ...current, totalAmount: event.target.value }))}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm" />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Vencimiento</span>
                <input type="date" value={form.dueDate} onChange={event => setForm(current => ({ ...current, dueDate: event.target.value }))}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm" />
              </label>
            </div>
            <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm disabled:opacity-50">
              {saving ? "Guardando..." : formDebt ? "Guardar cambios" : "Registrar deuda"}
            </button>
          </form>
        </div>
      )}

      {paymentDebt && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button aria-label="Cerrar abono" className="absolute inset-0 bg-black/40" onClick={() => setPaymentDebt(null)} />
          <form onSubmit={submitPayment} className="relative w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-lg">{isReceivable ? "Registrar cobro" : "Registrar pago"}</h2>
                <p className="text-xs text-muted-foreground">{paymentDebt.partyName} · Pendiente {formatCurrency(paymentDebt.balance)}</p>
              </div>
              <button type="button" onClick={() => setPaymentDebt(null)} className="p-2 rounded-lg hover:bg-muted"><X className="w-4 h-4" /></button>
            </div>
            {!isCashOpen && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> Abre la caja antes de registrar un movimiento.
              </div>
            )}
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Monto del abono *</span>
              <input type="number" min="0.01" max={paymentDebt.balance} step="0.01" value={paymentAmount}
                onChange={event => setPaymentAmount(event.target.value)} className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm font-semibold" />
              <button type="button" onClick={() => setPaymentAmount(String(paymentDebt.balance))} className="text-xs text-primary hover:underline">
                Usar saldo completo ({formatCurrency(paymentDebt.balance)})
              </button>
            </label>
            {paymentMethods.filter(method => method.active).length > 0 && (
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Medio de pago</span>
                <select value={paymentMethodId} onChange={event => setPaymentMethodId(event.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm">
                  <option value="">Efectivo / sin especificar</option>
                  {paymentMethods.filter(method => method.active).map(method => <option key={method.id} value={method.id}>{method.name}</option>)}
                </select>
              </label>
            )}
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Nota (opcional)</span>
              <input value={paymentNote} onChange={event => setPaymentNote(event.target.value)} placeholder="Referencia del abono"
                className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm" />
            </label>
            <button type="submit" disabled={paying || !isCashOpen} className={cn(
              "w-full py-2.5 rounded-xl text-white font-bold text-sm disabled:opacity-50",
              isReceivable ? "bg-emerald-600" : "bg-rose-600",
            )}>
              {paying ? "Registrando..." : isReceivable ? "Confirmar cobro" : "Confirmar pago"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function ReceivablesPage() {
  return <DebtLedger kind="receivable" />;
}

export function PayablesPage() {
  return <DebtLedger kind="payable" />;
}
