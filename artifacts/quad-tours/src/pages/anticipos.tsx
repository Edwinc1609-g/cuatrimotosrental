import { useState, useEffect, useCallback } from "react";
import { Banknote, RefreshCw, CheckCircle2, AlertCircle, LockOpen, Ticket, Search } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useGetCurrentCashSession, useOpenCashSession } from "@workspace/api-client-react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";

interface Anticipo {
  id: number;
  reservationId: number;
  reservationCode: string;
  clientName: string;
  clientPhone: string;
  totalPrice: number;
  paidAmount: number;
  amount: number;
  description: string;
  paidBy: string;
  createdAt: string;
  paymentMethod: { id: number; name: string; type: string } | null;
}

export default function AnticipOsPage() {
  const queryClient = useQueryClient();
  const { data: cashSession } = useGetCurrentCashSession();
  const openSessionMut = useOpenCashSession();

  const [anticipos, setAnticipos] = useState<Anticipo[]>([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  // Open cash state
  const [showOpenCash, setShowOpenCash] = useState(false);
  const [openingBalance, setOpeningBalance] = useState("");
  const [operatorName, setOperatorName] = useState("");
  const [openingCash, setOpeningCash] = useState(false);
  const [pendingAnticipo, setPendingAnticipo] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await authFetch("/api/anticipos");
      setAnticipos(Array.isArray(data) ? data : []);
    } catch {
      toast({ title: "Error al cargar anticipos", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRegisterToCash = async (anticipoId: number) => {
    if (cashSession?.status !== "open") {
      setPendingAnticipo(anticipoId);
      setShowOpenCash(true);
      return;
    }
    await doRegister(anticipoId);
  };

  const doRegister = async (anticipoId: number) => {
    setRegistering(anticipoId);
    try {
      await authFetch(`/api/anticipos/${anticipoId}/register-to-cash`, { method: "POST" });
      setAnticipos(prev => prev.filter(a => a.id !== anticipoId));
      queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
      toast({ title: "Anticipo registrado en caja exitosamente" });
    } catch (e: any) {
      if (e.message === "NO_CASH_SESSION") {
        setPendingAnticipo(anticipoId);
        setShowOpenCash(true);
      } else {
        toast({ title: "Error", description: e.message, variant: "destructive" });
      }
    } finally {
      setRegistering(null);
    }
  };

  const handleOpenCash = async () => {
    if (!operatorName.trim()) {
      toast({ title: "Ingresa el nombre del responsable", variant: "destructive" });
      return;
    }
    setOpeningCash(true);
    try {
      await openSessionMut.mutateAsync({ data: { openingBalance: parseFloat(openingBalance) || 0, openedBy: operatorName } });
      queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
      toast({ title: "Caja abierta exitosamente" });
      setShowOpenCash(false);
      if (pendingAnticipo !== null) {
        await doRegister(pendingAnticipo);
        setPendingAnticipo(null);
      }
    } catch (e: any) {
      toast({ title: "Error al abrir caja", description: e.message, variant: "destructive" });
    } finally {
      setOpeningCash(false);
    }
  };

  const filtered = anticipos.filter(a =>
    !search.trim() ||
    a.reservationCode.toLowerCase().includes(search.toLowerCase()) ||
    a.clientName.toLowerCase().includes(search.toLowerCase())
  );

  const total = filtered.reduce((sum, a) => sum + a.amount, 0);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Banknote className="w-6 h-6 text-amber-500" />
            Anticipos por regularizar
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Los anticipos nuevos se registran como ingreso al crearlos. Aquí aparecen registros anteriores pendientes de caja.
          </p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border hover:bg-muted text-sm font-medium transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Actualizar
        </button>
      </div>

      {/* Summary card */}
      {anticipos.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-amber-700 text-sm font-semibold">Total de anticipos antiguos por regularizar</p>
            <p className="text-3xl font-bold text-amber-800 mt-1">{formatCurrency(anticipos.reduce((s, a) => s + a.amount, 0))}</p>
            <p className="text-amber-600 text-xs mt-1">{anticipos.length} registro{anticipos.length !== 1 ? "s" : ""} por agregar a caja</p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-amber-100 flex items-center justify-center shrink-0">
            <Banknote className="w-7 h-7 text-amber-500" />
          </div>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Buscar por código o cliente..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      {/* Estado de caja */}
      <div className={`flex items-center gap-2 text-sm px-4 py-2.5 rounded-xl border ${cashSession?.status === "open" ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-red-50 border-red-200 text-red-700"}`}>
        {cashSession?.status === "open"
          ? <><CheckCircle2 className="w-4 h-4 shrink-0" /> <span>Caja abierta — los anticipos se registrarán en la sesión actual</span></>
          : <><AlertCircle className="w-4 h-4 shrink-0" /> <span>Caja cerrada — se pedirá abrirla al registrar un anticipo</span></>
        }
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 rounded-2xl bg-muted/40 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center">
          <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-500" />
          </div>
          <h3 className="font-bold text-lg">
            {search ? "Sin resultados" : "Sin anticipos pendientes"}
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            {search ? "Prueba otro código o nombre." : "Todos los anticipos ya están registrados en caja."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {filtered.map(a => (
              <motion.div
                key={a.id}
                initial={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
                layout
                className="bg-card border border-border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4"
              >
                {/* Left info */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs bg-muted px-2 py-0.5 rounded-lg text-muted-foreground flex items-center gap-1">
                      <Ticket className="w-3 h-3" />{a.reservationCode}
                    </span>
                    {a.paymentMethod && (
                      <span className="text-xs bg-blue-50 border border-blue-200 text-blue-700 rounded-full px-2 py-0.5 font-medium">
                        {a.paymentMethod.name}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground bg-amber-50 border border-amber-200 text-amber-700 rounded-full px-2 py-0.5 font-medium">
                      Pendiente caja
                    </span>
                  </div>
                  <p className="font-bold text-base">{a.clientName}</p>
                  {a.clientPhone && <p className="text-xs text-muted-foreground">{a.clientPhone}</p>}
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                    <span>{format(parseISO(a.createdAt), "d MMM yyyy HH:mm", { locale: es })}</span>
                    {a.paidBy && <span>Recibido por: <span className="font-medium text-foreground">{a.paidBy}</span></span>}
                    {a.description && <span className="truncate max-w-[200px]">{a.description}</span>}
                  </div>
                </div>

                {/* Right: amount + button */}
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <p className="text-2xl font-bold text-amber-600">{formatCurrency(a.amount)}</p>
                  <button
                    onClick={() => handleRegisterToCash(a.id)}
                    disabled={registering === a.id}
                    className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {registering === a.id
                      ? <RefreshCw className="w-4 h-4 animate-spin" />
                      : <Banknote className="w-4 h-4" />
                    }
                    {registering === a.id ? "Registrando..." : "Registrar en caja"}
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Open cash modal */}
      <AnimatePresence>
        {showOpenCash && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60]"
              onClick={() => setShowOpenCash(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="fixed inset-0 z-[70] flex items-center justify-center p-4"
              onClick={e => e.target === e.currentTarget && setShowOpenCash(false)}
            >
              <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-5">
                <div className="flex flex-col items-center text-center gap-3">
                  <div className="w-14 h-14 bg-amber-100 rounded-2xl flex items-center justify-center">
                    <LockOpen className="w-7 h-7 text-amber-600" />
                  </div>
                  <div>
                    <p className="font-bold text-lg">Caja cerrada</p>
                    <p className="text-sm text-muted-foreground mt-1">Abre la caja para registrar este anticipo como ingreso.</p>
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
                  <button onClick={() => setShowOpenCash(false)} className="flex-1 px-4 py-2.5 bg-secondary text-secondary-foreground rounded-xl text-sm font-medium hover:bg-secondary/80">
                    Cancelar
                  </button>
                  <button
                    onClick={handleOpenCash}
                    disabled={openingCash || !operatorName.trim()}
                    className="flex-1 px-4 py-2.5 bg-emerald-500 text-white rounded-xl text-sm font-bold hover:bg-emerald-600 disabled:opacity-50"
                  >
                    {openingCash ? "Abriendo..." : "Abrir y continuar"}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
