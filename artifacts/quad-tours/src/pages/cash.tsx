import { useState } from "react";
import { 
  useGetCurrentCashSession, 
  useOpenCashSession, 
  useCloseCashSession,
  useGetCashSession,
  useCreateCashTransaction
} from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import { Wallet, ArrowDownCircle, ArrowUpCircle, Lock } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { BadgeStatus } from "@/components/ui/badge-status";

export default function CashPage() {
  const queryClient = useQueryClient();
  const { data: currentSession, isLoading } = useGetCurrentCashSession();
  
  // If we have an active session, fetch its details (transactions)
  const { data: sessionDetail } = useGetCashSession(currentSession?.id || 0, {
    query: { enabled: !!currentSession?.id }
  });

  const openMut = useOpenCashSession({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
        toast({ title: "Caja abierta exitosamente" });
      }
    }
  });

  const closeMut = useCloseCashSession({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
        toast({ title: "Caja cerrada" });
      }
    }
  });

  const transMut = useCreateCashTransaction({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions", currentSession?.id] });
        queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
        toast({ title: "Transacción registrada" });
      }
    }
  });

  if (isLoading) return <div className="p-12 text-center text-muted-foreground">Cargando...</div>;

  if (!currentSession) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] max-w-md mx-auto text-center space-y-6">
        <div className="w-24 h-24 bg-muted rounded-full flex items-center justify-center">
          <Lock className="w-10 h-10 text-muted-foreground" />
        </div>
        <div>
          <h2 className="text-3xl font-display font-bold">Caja Cerrada</h2>
          <p className="text-muted-foreground mt-2">Para comenzar a registrar ventas o gastos, debes abrir una nueva sesión de caja.</p>
        </div>
        
        <form className="w-full bg-card p-6 rounded-2xl border border-border shadow-sm space-y-4 text-left" onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          openMut.mutate({
            data: {
              openingBalance: Number(fd.get("balance")),
              openedBy: fd.get("operator") as string
            }
          });
        }}>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Operador</label>
            <input required name="operator" placeholder="Tu nombre" className="w-full px-4 py-2 border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Base Inicial (Efectivo en caja)</label>
            <input required type="number" name="balance" defaultValue="0" className="w-full px-4 py-2 border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 text-xl font-bold" />
          </div>
          <button disabled={openMut.isPending} type="submit" className="w-full py-3 mt-4 bg-primary text-primary-foreground rounded-xl font-bold shadow-md hover:bg-primary/90 transition-all">
            {openMut.isPending ? 'Abriendo...' : 'Abrir Caja Ahora'}
          </button>
        </form>
      </div>
    );
  }

  const currentBalance = currentSession.openingBalance + currentSession.totalIncome - currentSession.totalExpenses;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            Módulo de Caja <BadgeStatus status="open" />
          </h1>
          <p className="text-muted-foreground mt-1">
            Abierta por <span className="font-semibold">{currentSession.openedBy}</span> • {format(new Date(currentSession.openedAt), "dd MMM yyyy, HH:mm")}
          </p>
        </div>
        <button 
          onClick={() => {
            if(confirm(`¿Cerrar caja con saldo en efectivo de ${formatCurrency(currentBalance)}?`)) {
              closeMut.mutate({ id: currentSession.id, data: { closingBalance: currentBalance, closedBy: currentSession.openedBy || "Sistema" }});
            }
          }}
          className="px-5 py-2.5 bg-background border-2 border-rose-200 text-rose-600 rounded-xl font-medium hover:bg-rose-50 transition-all shadow-sm"
        >
          Cerrar Caja
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-card p-5 rounded-2xl border border-border shadow-sm">
          <p className="text-sm text-muted-foreground font-medium">Base Inicial</p>
          <p className="text-2xl font-bold font-display mt-1">{formatCurrency(currentSession.openingBalance)}</p>
        </div>
        <div className="bg-card p-5 rounded-2xl border border-emerald-200 bg-emerald-50/50 shadow-sm">
          <p className="text-sm text-emerald-700 font-medium flex items-center gap-1"><ArrowUpCircle className="w-4 h-4"/> Entradas</p>
          <p className="text-2xl font-bold font-display mt-1 text-emerald-700">+{formatCurrency(currentSession.totalIncome)}</p>
        </div>
        <div className="bg-card p-5 rounded-2xl border border-rose-200 bg-rose-50/50 shadow-sm">
          <p className="text-sm text-rose-700 font-medium flex items-center gap-1"><ArrowDownCircle className="w-4 h-4"/> Salidas</p>
          <p className="text-2xl font-bold font-display mt-1 text-rose-700">-{formatCurrency(currentSession.totalExpenses)}</p>
        </div>
        <div className="bg-primary text-primary-foreground p-5 rounded-2xl shadow-lg relative overflow-hidden">
          <div className="absolute -right-4 -bottom-4 opacity-10"><Wallet className="w-24 h-24"/></div>
          <p className="text-sm text-primary-foreground/80 font-medium">Saldo en Caja</p>
          <p className="text-3xl font-bold font-display mt-1">{formatCurrency(currentBalance)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Transaction Form */}
        <div className="bg-card border border-border rounded-2xl shadow-sm p-5 h-fit">
          <h2 className="font-display font-bold text-lg mb-4">Registrar Movimiento</h2>
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            transMut.mutate({
              data: {
                cashSessionId: currentSession.id,
                type: fd.get("type") as "income" | "expense",
                amount: Number(fd.get("amount")),
                description: fd.get("description") as string,
                category: fd.get("category") as string
              }
            });
            e.currentTarget.reset();
          }}>
            <div className="flex bg-muted rounded-lg p-1">
              <label className="flex-1 cursor-pointer">
                <input type="radio" name="type" value="income" className="peer sr-only" defaultChecked />
                <div className="text-center py-2 rounded-md text-sm font-medium peer-checked:bg-white peer-checked:text-emerald-600 peer-checked:shadow-sm transition-all">Ingreso (+ )</div>
              </label>
              <label className="flex-1 cursor-pointer">
                <input type="radio" name="type" value="expense" className="peer sr-only" />
                <div className="text-center py-2 rounded-md text-sm font-medium peer-checked:bg-white peer-checked:text-rose-600 peer-checked:shadow-sm transition-all">Gasto (- )</div>
              </label>
            </div>
            
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Valor</label>
              <input required type="number" name="amount" min="1" className="w-full px-4 py-2 border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 text-lg font-bold" />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Concepto / Descripción</label>
              <input required type="text" name="description" className="w-full px-4 py-2 border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20" />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Categoría (Opcional)</label>
              <select name="category" className="w-full px-4 py-2 border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20">
                <option value="venta">Venta Mostrador</option>
                <option value="combustible">Combustible</option>
                <option value="mantenimiento">Repuestos/Mantenimiento</option>
                <option value="alimentacion">Alimentación</option>
                <option value="otro">Otro</option>
              </select>
            </div>

            <button disabled={transMut.isPending} type="submit" className="w-full py-3 mt-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-black rounded-xl font-bold shadow hover:opacity-90 transition-all disabled:opacity-50">
              {transMut.isPending ? 'Guardando...' : 'Añadir Movimiento'}
            </button>
          </form>
        </div>

        {/* Transaction List */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-border bg-muted/20">
            <h2 className="font-display font-bold text-lg">Historial de la Sesión</h2>
          </div>
          <div className="flex-1 overflow-y-auto max-h-[600px]">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-muted/10">
                <tr>
                  <th className="px-5 py-3 font-semibold text-muted-foreground">Hora</th>
                  <th className="px-5 py-3 font-semibold text-muted-foreground">Descripción</th>
                  <th className="px-5 py-3 font-semibold text-muted-foreground">Categoría</th>
                  <th className="px-5 py-3 font-semibold text-right text-muted-foreground">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sessionDetail?.transactions?.length === 0 && (
                  <tr><td colSpan={4} className="text-center py-8 text-muted-foreground">No hay movimientos aún.</td></tr>
                )}
                {sessionDetail?.transactions?.sort((a,b)=>new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map(t => (
                  <tr key={t.id} className="hover:bg-muted/30">
                    <td className="px-5 py-3 text-muted-foreground">{format(new Date(t.createdAt), "HH:mm")}</td>
                    <td className="px-5 py-3 font-medium">{t.description} {t.reservationId && <span className="ml-2 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">Reserva #{t.reservationId}</span>}</td>
                    <td className="px-5 py-3 capitalize">{t.category || '-'}</td>
                    <td className={`px-5 py-3 text-right font-bold ${t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
