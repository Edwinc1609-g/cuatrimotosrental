import { useState, useEffect } from "react";
import { 
  useListReservations, 
  useCreateReservation, 
  useUpdateReservation, 
  useDeleteReservation,
  useListTourRoutes,
  useListAlliances
} from "@workspace/api-client-react";
import type { Reservation } from "@workspace/api-client-react";
import { Plus, Search, Ticket, Calendar as CalIcon, Clock, ChevronRight, Wallet, Map as MapIcon, Trash2, Compass, UserPlus, Users, X, ShieldCheck, Pencil, PlusCircle, Layers, CreditCard, ChevronDown, ChevronUp, Banknote, Package, Check, Loader2 } from "lucide-react";
import { PaymentModal } from "@/components/ui/payment-modal";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { BadgeStatus } from "@/components/ui/badge-status";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";

type CompanyUser = { id: number; name: string; role: string; active: boolean };
type Passenger = {
  id: number;
  reservationId: number;
  name: string;
  documentType: string;
  documentNumber: string | null;
  birthDate: string | null;
  phone: string | null;
  emergencyContact: string | null;
  emergencyPhone: string | null;
};

type ClientOption = {
  id: number;
  name: string;
  email?: string | null;
  phone?: string | null;
  documentType?: string | null;
  documentNumber?: string | null;
  birthDate?: string | null;
  emergencyContact?: string | null;
  emergencyPhone?: string | null;
};

function useClientAutocomplete(search: string) {
  return useQuery<ClientOption[]>({
    queryKey: ["/api/clients", "autocomplete", search],
    queryFn: () => authFetch(`/api/clients${search ? `?search=${encodeURIComponent(search)}` : ""}`),
    enabled: search.trim().length >= 2,
    staleTime: 20_000,
  });
}

function useCompanyUsers() {
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
  return useQuery<CompanyUser[]>({
    queryKey: ["/api/users"],
    queryFn: () => authFetch(`${base}/api/users`).then(r => r.json()),
  });
}

function usePassengers(reservationId: number) {
  return useQuery<Passenger[]>({
    queryKey: ["/api/reservations", reservationId, "passengers"],
    queryFn: () => authFetch(`/api/reservations/${reservationId}/passengers`),
    enabled: !!reservationId,
  });
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h${m > 0 ? ` ${m}min` : ""}` : `${m}min`;
}

export default function ReservationsPage() {
  const queryClient = useQueryClient();
  const { data: reservations, isLoading } = useListReservations();
  const [searchTerm, setSearchTerm] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedRes, setSelectedRes] = useState<Reservation | null>(null);
  const [editingRes, setEditingRes] = useState<Reservation | null>(null);

  const deleteMut = useDeleteReservation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
        setSelectedRes(null);
        toast({ title: "Reserva eliminada" });
      }
    }
  });

  const filtered = reservations
    ?.filter(r =>
      r.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.reservationCode.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) =>
      b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime)
    );

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Reservas</h1>
          <p className="text-muted-foreground text-sm mt-1">Historial y gestión de tours</p>
        </div>
        <button onClick={() => setIsFormOpen(true)} className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
          <Plus className="w-5 h-5" /> Nueva Reserva
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col min-h-[60vh]">
        <div className="p-4 border-b border-border bg-muted/20 flex items-center gap-4">
          <div className="relative w-full max-w-md">
            <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Buscar cliente o código..." 
              className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        
        {/* ── Mobile card list ─────────────────────────────────────── */}
        <div className="sm:hidden divide-y divide-border">
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground text-sm">Cargando...</div>
          ) : filtered?.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">Sin resultados</div>
          ) : filtered?.map((res) => (
            <button
              key={res.id}
              onClick={() => setSelectedRes(res)}
              className="w-full text-left px-4 py-4 hover:bg-muted/30 transition-colors flex items-start gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 text-primary">
                <Ticket className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-foreground truncate">{res.clientName}</p>
                  <BadgeStatus status={res.status} />
                </div>
                <p className="text-xs text-muted-foreground font-mono mt-0.5">{res.reservationCode}</p>
                <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><CalIcon className="w-3 h-3" />{format(new Date(res.date), "dd MMM")}</span>
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{res.startTime}</span>
                  {res.tourRoute?.name && <span className="truncate">{res.tourRoute.name}</span>}
                </div>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="font-bold text-primary text-sm">{formatCurrency(res.totalPrice)}</span>
                  {res.pendingAmount > 0
                    ? <span className="text-rose-500 text-xs font-medium">Debe: {formatCurrency(res.pendingAmount)}</span>
                    : <span className="text-emerald-600 text-xs font-medium">Pagado ✓</span>
                  }
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 mt-3" />
            </button>
          ))}
        </div>

        {/* ── Desktop table ─────────────────────────────────────────── */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 text-muted-foreground text-sm border-b border-border">
                <th className="px-6 py-4 font-semibold">Código / Cliente</th>
                <th className="px-6 py-4 font-semibold">Tour / Moto</th>
                <th className="px-6 py-4 font-semibold">Fecha / Hora</th>
                <th className="px-6 py-4 font-semibold">Total</th>
                <th className="px-6 py-4 font-semibold">Estado</th>
                <th className="px-6 py-4 font-semibold"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">Cargando...</td></tr>
              ) : filtered?.map((res) => (
                <tr key={res.id} onClick={() => setSelectedRes(res)} className="hover:bg-muted/30 transition-colors cursor-pointer group">
                  <td className="px-6 py-4">
                    <p className="font-bold text-foreground">{res.clientName}</p>
                    <p className="text-xs text-muted-foreground font-mono">{res.reservationCode}</p>
                  </td>
                  <td className="px-6 py-4 text-sm">
                    <p className="font-medium">{res.tourRoute?.name}</p>
                    <p className="text-muted-foreground">Moto: {res.moto?.name}</p>
                    <p className="text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Compass className="w-3 h-3" />
                      {(res as any).guide?.name ?? <span className="italic">Guía no seleccionado</span>}
                    </p>
                  </td>
                  <td className="px-6 py-4 text-sm">
                    <div className="flex items-center gap-2">
                      <CalIcon className="w-4 h-4 text-muted-foreground" /> {format(new Date(res.date), "dd MMM yyyy")}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                      <Clock className="w-4 h-4" /> {res.startTime} - {res.endTime}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm">
                    <p className="font-bold text-primary">{formatCurrency(res.totalPrice)}</p>
                    {res.pendingAmount > 0 ? (
                      <p className="text-rose-500 font-medium">Debe: {formatCurrency(res.pendingAmount)}</p>
                    ) : (
                      <p className="text-emerald-600 font-medium">Pagado</p>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <BadgeStatus status={res.status} />
                  </td>
                  <td className="px-6 py-4 text-right text-muted-foreground group-hover:text-primary transition-colors">
                    <ChevronRight className="w-5 h-5 ml-auto" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-out Panels */}
      <AnimatePresence>
        {isFormOpen && (
          <ResFormPanel onClose={() => setIsFormOpen(false)} />
        )}
        {selectedRes && !editingRes && (
          <ResDetailPanel 
            res={selectedRes} 
            onClose={() => setSelectedRes(null)}
            onEdit={() => setEditingRes(selectedRes)}
            onDelete={() => {
              if (confirm("¿Eliminar reserva?")) {
                deleteMut.mutate({ id: selectedRes.id });
              }
            }}
          />
        )}
        {editingRes && (
          <ResEditPanel
            res={editingRes}
            onClose={() => setEditingRes(null)}
            onSaved={(updated) => {
              setEditingRes(null);
              setSelectedRes(updated);
              queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function ResDetailPanel({ res, onClose, onEdit, onDelete }: { res: Reservation, onClose: () => void, onEdit: () => void, onDelete: () => void }) {
  const queryClient = useQueryClient();
  const { data: users } = useCompanyUsers();
  const { data: passengers, isLoading: loadingPassengers } = usePassengers(res.id);
  const guides = users?.filter(u => u.active) ?? [];
  const [assigningGuide, setAssigningGuide] = useState(false);
  const [showAddPassenger, setShowAddPassenger] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [payStats, setPayStats] = useState({ paidAmount: res.paidAmount, pendingAmount: res.pendingAmount ?? (res.totalPrice - res.paidAmount) });
  const [commissionPaid, setCommissionPaid] = useState<boolean>(!!(res as any).commissionPaid);
  const [payingCommission, setPayingCommission] = useState(false);
  const [anticipos, setAnticipos] = useState<any[]>([]);
  const [registeringAnticipo, setRegisteringAnticipo] = useState<number | null>(null);
  const [showAddPaquete, setShowAddPaquete] = useState(false);
  const [selPaqueteId, setSelPaqueteId] = useState("");
  const [selPersons, setSelPersons] = useState("1");

  useEffect(() => {
    authFetch(`/api/reservations/${res.id}/anticipos`)
      .then(data => setAnticipos(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [res.id]);

  const { data: catalogPaquetes } = useQuery<any[]>({
    queryKey: ["paquetes"],
    queryFn: () => authFetch("/api/paquetes"),
  });
  const { data: resPaquetes, refetch: refetchPaquetes } = useQuery<any[]>({
    queryKey: ["res-paquetes", res.id],
    queryFn: () => authFetch(`/api/reservations/${res.id}/paquetes`),
  });

  const addPaqueteMut = useMutation({
    mutationFn: () => authFetch(`/api/reservations/${res.id}/paquetes`, {
      method: "POST",
      body: JSON.stringify({ paqueteId: parseInt(selPaqueteId), numPersons: parseInt(selPersons) || 1 }),
    }),
    onSuccess: () => { refetchPaquetes(); setShowAddPaquete(false); setSelPaqueteId(""); setSelPersons("1"); toast({ title: "Paquete agregado a la reserva" }); },
    onError: () => toast({ title: "Error al agregar paquete", variant: "destructive" }),
  });

  const removePaqueteMut = useMutation({
    mutationFn: (rpId: number) => authFetch(`/api/reservations/${res.id}/paquetes/${rpId}`, { method: "DELETE" }),
    onSuccess: () => { refetchPaquetes(); toast({ title: "Paquete eliminado" }); },
  });

  const addPassengerMut = useMutation({
    mutationFn: (data: any) => authFetch(`/api/reservations/${res.id}/passengers`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reservations", res.id, "passengers"] });
      setShowAddPassenger(false);
      toast({ title: "Pasajero agregado" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const removePassengerMut = useMutation({
    mutationFn: (pid: number) => authFetch(`/api/reservations/${res.id}/passengers/${pid}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reservations", res.id, "passengers"] });
      toast({ title: "Pasajero eliminado" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });


  const updateMut = useUpdateReservation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
        setAssigningGuide(false);
        toast({ title: "Reserva actualizada" });
      }
    }
  });

  const changeStatus = (status: "confirmed" | "completed" | "cancelled") => {
    updateMut.mutate({ id: res.id, data: { status } });
  };

  const changeGuide = (guideId: string) => {
    updateMut.mutate({ id: res.id, data: { guideId: guideId ? parseInt(guideId) : null } });
  };

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 25, stiffness: 200 }} className="fixed inset-y-0 right-0 w-full max-w-md bg-card border-l border-border shadow-2xl z-50 flex flex-col">
        <div className="p-6 border-b border-border bg-muted/10 flex justify-between items-start">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl font-display font-bold">Reserva</h2>
              <BadgeStatus status={res.status} />
            </div>
            <p className="font-mono text-sm text-muted-foreground">{res.reservationCode}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onEdit}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-background hover:bg-muted text-sm font-medium text-foreground transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" /> Editar
            </button>
            <button onClick={onClose} className="p-2 text-muted-foreground hover:bg-muted rounded-full">✕</button>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          <section>
            <h3 className="text-sm uppercase tracking-wider text-muted-foreground font-bold mb-4">Cliente</h3>
            <div className="bg-muted/30 rounded-xl p-4 space-y-2">
              <p className="font-bold text-lg">{res.clientName}</p>
              {res.clientPhone && <p className="text-sm">📞 {res.clientPhone}</p>}
              {res.clientEmail && <p className="text-sm">✉️ {res.clientEmail}</p>}
            </div>
          </section>

          <section>
            <h3 className="text-sm uppercase tracking-wider text-muted-foreground font-bold mb-4">Detalles del Tour</h3>
            <div className="grid gap-4">
              <div className="bg-muted/30 rounded-xl p-4 flex items-center gap-4">
                <MapIcon className="w-8 h-8 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">Ruta</p>
                  <p className="font-bold">{res.tourRoute?.name}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-muted/30 rounded-xl p-4">
                  <p className="text-sm text-muted-foreground mb-1">Fecha</p>
                  <p className="font-semibold">{format(new Date(res.date), "dd MMM yyyy")}</p>
                </div>
                <div className="bg-muted/30 rounded-xl p-4">
                  <p className="text-sm text-muted-foreground mb-1">Horario</p>
                  <p className="font-semibold">{res.startTime} - {res.endTime}</p>
                </div>
                <div className="bg-muted/30 rounded-xl p-4">
                  <p className="text-sm text-muted-foreground mb-1">Moto Asignada</p>
                  <p className="font-semibold text-primary">{res.moto?.name}</p>
                </div>
                <div className="bg-muted/30 rounded-xl p-4">
                  <p className="text-sm text-muted-foreground mb-1">Pasajeros</p>
                  <p className="font-semibold">{res.numPassengers} px</p>
                </div>
              </div>

              {/* Guide */}
              <div className="bg-muted/30 rounded-xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Compass className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <p className="text-sm text-muted-foreground">Guía</p>
                    {(res as any).guide ? (
                      <p className="font-semibold">{(res as any).guide.name}</p>
                    ) : (
                      <p className="text-muted-foreground text-sm italic">Guía no seleccionado</p>
                    )}
                  </div>
                </div>
                <button onClick={() => setAssigningGuide(!assigningGuide)} className="text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
                  {assigningGuide ? "Cancelar" : "Cambiar"}
                </button>
              </div>
              {assigningGuide && (
                <select
                  defaultValue={(res as any).guide?.id || ""}
                  onChange={e => changeGuide(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-primary/40 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none text-sm"
                >
                  <option value="">Sin guía asignado</option>
                  {guides.map(g => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              )}
            </div>
          </section>

          <section>
            <h3 className="text-sm uppercase tracking-wider text-muted-foreground font-bold mb-4">Pagos</h3>
            <div className="border border-border rounded-xl p-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Valor Total</span>
                <span className="font-semibold">{formatCurrency(res.totalPrice)}</span>
              </div>
              <div className="flex justify-between text-sm text-emerald-600">
                <span>Abonado</span>
                <span className="font-semibold">{formatCurrency(payStats.paidAmount)}</span>
              </div>
              <div className="pt-3 border-t border-border flex justify-between text-lg font-bold">
                <span>Pendiente</span>
                <span className={payStats.pendingAmount > 0 ? "text-rose-500" : "text-foreground"}>{formatCurrency(payStats.pendingAmount)}</span>
              </div>
              {payStats.pendingAmount > 0 && (
                <button
                  onClick={() => setShowPayModal(true)}
                  className="w-full mt-1 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <Banknote className="w-4 h-4" /> Registrar anticipo
                </button>
              )}
              {payStats.pendingAmount <= 0 && (
                <div className="flex items-center gap-2 text-emerald-600 text-sm font-semibold justify-center pt-1">
                  <ShieldCheck className="w-4 h-4" /> Pago completo
                </div>
              )}
            </div>

            {/* Lista de anticipos */}
            {anticipos.length > 0 && (
              <div className="mt-3 space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Anticipos registrados</p>
                {anticipos.map(a => (
                  <div key={a.id} className="border border-border rounded-xl p-3 space-y-2 bg-muted/20">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold">{formatCurrency(a.amount)}</p>
                        <p className="text-xs text-muted-foreground truncate">{a.description}</p>
                        {a.paidBy && <p className="text-xs text-muted-foreground">Recibido por: {a.paidBy}</p>}
                        {a.paymentMethod && <p className="text-xs text-muted-foreground">{a.paymentMethod.name}</p>}
                      </div>
                      {a.registeredToCash ? (
                        <span className="shrink-0 flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                          <ShieldCheck className="w-3 h-3" /> En caja
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 font-semibold">
                          Pendiente caja
                        </span>
                      )}
                    </div>
                    {!a.registeredToCash && (
                      <button
                        onClick={async () => {
                          setRegisteringAnticipo(a.id);
                          try {
                            await authFetch(`/api/reservations/${res.id}/anticipos/${a.id}/register-to-cash`, { method: "POST" });
                            setAnticipos(prev => prev.map(x => x.id === a.id ? { ...x, registeredToCash: true } : x));
                            queryClient.invalidateQueries({ queryKey: ["/api/cash-sessions/current"] });
                            toast({ title: `Anticipo de ${formatCurrency(a.amount)} registrado en la caja` });
                          } catch (e: any) {
                            if (e.message === "NO_CASH_SESSION") {
                              toast({ title: "Caja cerrada", description: "Abre la caja antes de registrar el anticipo", variant: "destructive" });
                            } else {
                              toast({ title: "Error", description: e.message, variant: "destructive" });
                            }
                          } finally {
                            setRegisteringAnticipo(null);
                          }
                        }}
                        disabled={registeringAnticipo === a.id}
                        className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        {registeringAnticipo === a.id ? "Registrando..." : "Registrar anticipo a la caja actual"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {res.alliance && res.commissionAmount > 0 && (
              <div className="mt-4 p-4 bg-indigo-50 border border-indigo-100 rounded-xl space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-indigo-800 text-sm">{res.alliance.name}</p>
                    <p className="text-indigo-600 text-sm mt-0.5">
                      Comisión {res.alliance.commissionPercent}% — {formatCurrency(res.commissionAmount)}
                    </p>
                  </div>
                  {commissionPaid ? (
                    <span className="flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Pagada
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-bold text-amber-600 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1">
                      Pendiente
                    </span>
                  )}
                </div>
                {!commissionPaid && (
                  <button
                    onClick={async () => {
                      if (!confirm(`¿Registrar pago de comisión de ${formatCurrency(res.commissionAmount)} a ${res.alliance?.name}? Esto creará un egreso en caja.`)) return;
                      setPayingCommission(true);
                      try {
                        await authFetch(`/api/reservations/${res.id}/pay-commission`, { method: "POST", body: JSON.stringify({ paidBy: "Operador" }) });
                        setCommissionPaid(true);
                        queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
                        toast({ title: `Comisión de ${formatCurrency(res.commissionAmount)} pagada a ${res.alliance?.name}` });
                      } catch (e: any) {
                        if (e.message === "NO_CASH_SESSION") {
                          toast({ title: "Caja cerrada", description: "Abre la caja antes de registrar el pago de comisión", variant: "destructive" });
                        } else {
                          toast({ title: "Error", description: e.message, variant: "destructive" });
                        }
                      } finally {
                        setPayingCommission(false);
                      }
                    }}
                    disabled={payingCommission}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <CreditCard className="w-4 h-4" />
                    {payingCommission ? "Registrando..." : `Pagar comisión a ${res.alliance.name}`}
                  </button>
                )}
              </div>
            )}
          </section>

          {showPayModal && (
            <PaymentModal
              reservationId={res.id}
              reservationCode={res.reservationCode}
              totalPrice={res.totalPrice}
              paidAmount={payStats.paidAmount}
              onClose={() => setShowPayModal(false)}
              onSuccess={(updated) => {
                setPayStats({
                  paidAmount: updated.paidAmount,
                  pendingAmount: updated.pendingAmount ?? (updated.totalPrice - updated.paidAmount)
                });
                setShowPayModal(false);
                queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
                authFetch(`/api/reservations/${res.id}/anticipos`)
                  .then(data => setAnticipos(Array.isArray(data) ? data : []))
                  .catch(() => {});
              }}
            />
          )}

          {res.notes && (
            <section>
              <h3 className="text-sm uppercase tracking-wider text-muted-foreground font-bold mb-2">Notas</h3>
              <p className="text-sm bg-muted/50 p-3 rounded-lg">{res.notes}</p>
            </section>
          )}

          {/* Passengers section */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm uppercase tracking-wider text-muted-foreground font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-500" /> Pasajeros / Seguro
              </h3>
              <span className="bg-muted text-muted-foreground text-xs px-2 py-0.5 rounded-full font-medium">
                {passengers?.length || 0} registrado{(passengers?.length || 0) !== 1 ? "s" : ""}
              </span>
            </div>

            {loadingPassengers ? (
              <div className="text-xs text-muted-foreground p-3">Cargando...</div>
            ) : (
              <div className="space-y-2">
                {passengers?.map(p => (
                  <div key={p.id} className="bg-muted/30 rounded-xl p-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-foreground">{p.name}</p>
                      {p.documentNumber && (
                        <p className="text-xs text-muted-foreground">{p.documentType === "cedula" ? "Cédula" : "Pasaporte"}: {p.documentNumber}</p>
                      )}
                      {p.birthDate && <p className="text-xs text-muted-foreground">Nacimiento: {p.birthDate}</p>}
                      {p.emergencyContact && (
                        <p className="text-xs text-muted-foreground">🚨 {p.emergencyContact}{p.emergencyPhone ? ` · ${p.emergencyPhone}` : ""}</p>
                      )}
                    </div>
                    <button onClick={() => { if (confirm(`¿Eliminar a ${p.name}?`)) removePassengerMut.mutate(p.id); }}
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-muted-foreground hover:text-rose-500 transition-colors shrink-0">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showAddPassenger ? (
              <PassengerForm
                onSubmit={data => addPassengerMut.mutate(data)}
                onCancel={() => setShowAddPassenger(false)}
                isPending={addPassengerMut.isPending}
                defaultValues={passengers?.length === 0 ? { name: res.clientName, phone: res.clientPhone ?? undefined } : undefined}
              />
            ) : (
              <button onClick={() => setShowAddPassenger(true)}
                className="mt-3 w-full py-2 border-2 border-dashed border-border rounded-xl text-sm text-muted-foreground hover:border-primary hover:text-primary transition-colors flex items-center justify-center gap-2">
                <UserPlus className="w-4 h-4" /> Agregar pasajero
              </button>
            )}
          </section>

          {/* Paquetes section */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm uppercase tracking-wider text-muted-foreground font-bold flex items-center gap-2">
                <Package className="w-4 h-4 text-primary" /> Paquetes
              </h3>
              {!showAddPaquete && (catalogPaquetes?.filter(p => p.active)?.length ?? 0) > 0 && (
                <button onClick={() => setShowAddPaquete(true)}
                  className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                  <Plus className="w-3.5 h-3.5" /> Agregar
                </button>
              )}
            </div>

            {/* Existing paquetes */}
            {(resPaquetes?.length ?? 0) > 0 && (
              <div className="space-y-2 mb-3">
                {resPaquetes!.map(rp => {
                  const totalMio = rp.commissionAmount;
                  const totalProveedor = rp.providerAmount;
                  return (
                    <div key={rp.id} className="bg-muted/30 rounded-xl p-3 flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm">{rp.paquete?.name}</p>
                        <p className="text-xs text-muted-foreground">{rp.numPersons} persona{rp.numPersons !== 1 ? "s" : ""} × {formatCurrency(rp.pricePerPerson)}</p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-xs text-emerald-600 font-semibold">Tu ganancia: {formatCurrency(totalMio)}</span>
                          <span className={`text-xs font-semibold ${rp.paidToProvider ? "text-muted-foreground" : "text-amber-600"}`}>
                            {rp.paidToProvider ? "✓ Pagado al proveedor" : `Debes: ${formatCurrency(totalProveedor)}`}
                          </span>
                        </div>
                      </div>
                      <button onClick={() => { if (confirm("¿Eliminar este paquete de la reserva?")) removePaqueteMut.mutate(rp.id); }}
                        className="p-1.5 rounded-lg text-muted-foreground hover:bg-red-50 hover:text-red-500 transition-colors shrink-0">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
                {/* Total of commissions */}
                {resPaquetes!.length > 0 && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 flex justify-between items-center">
                    <span className="text-xs font-semibold text-emerald-700">Total comisiones por paquetes</span>
                    <span className="font-bold text-emerald-700">{formatCurrency(resPaquetes!.reduce((s, r) => s + (r.commissionAmount || 0), 0))}</span>
                  </div>
                )}
              </div>
            )}

            {/* Add paquete form */}
            {showAddPaquete && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-3">
                <p className="text-xs font-semibold text-blue-800 flex items-center gap-2"><Package className="w-3.5 h-3.5" />Agregar paquete</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2">
                    <select value={selPaqueteId} onChange={e => setSelPaqueteId(e.target.value)}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none">
                      <option value="">Seleccionar paquete...</option>
                      {catalogPaquetes?.filter(p => p.active).map(p => (
                        <option key={p.id} value={p.id}>{p.name} — {formatCurrency(p.pricePerPerson)}/px ({p.commissionPercent}% comisión)</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Personas</label>
                    <input type="number" min={1} value={selPersons} onChange={e => setSelPersons(e.target.value)}
                      className="w-full mt-0.5 px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none" />
                  </div>
                  {selPaqueteId && selPersons && (() => {
                    const pkt = catalogPaquetes?.find(p => p.id === parseInt(selPaqueteId));
                    if (!pkt) return null;
                    const total = pkt.pricePerPerson * (parseInt(selPersons) || 1);
                    const mine = total * pkt.commissionPercent / 100;
                    const provider = total - mine;
                    return (
                      <div className="bg-white border border-border rounded-lg p-2 text-xs space-y-1">
                        <div className="flex justify-between"><span className="text-muted-foreground">Total cliente</span><span className="font-bold">{formatCurrency(total)}</span></div>
                        <div className="flex justify-between"><span className="text-emerald-600">Tu ganancia</span><span className="font-bold text-emerald-600">{formatCurrency(mine)}</span></div>
                        <div className="flex justify-between"><span className="text-amber-600">Al proveedor</span><span className="font-semibold text-amber-600">{formatCurrency(provider)}</span></div>
                      </div>
                    );
                  })()}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => { setShowAddPaquete(false); setSelPaqueteId(""); setSelPersons("1"); }}
                    className="flex-1 py-1.5 border border-border rounded-lg text-sm text-muted-foreground hover:bg-muted">Cancelar</button>
                  <button onClick={() => addPaqueteMut.mutate()} disabled={!selPaqueteId || addPaqueteMut.isPending}
                    className="flex-1 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-1">
                    {addPaqueteMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Agregar
                  </button>
                </div>
              </div>
            )}

            {!showAddPaquete && (resPaquetes?.length ?? 0) === 0 && (
              <button onClick={() => setShowAddPaquete(true)}
                className="w-full py-2 border-2 border-dashed border-border rounded-xl text-sm text-muted-foreground hover:border-primary hover:text-primary transition-colors flex items-center justify-center gap-2">
                <Package className="w-4 h-4" /> Agregar paquete
              </button>
            )}
          </section>
        </div>

        <div className="p-4 border-t border-border bg-muted/20 flex flex-col gap-2">
          {res.status === 'confirmed' && (
            <button onClick={() => changeStatus('completed')} className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700">Marcar como Finalizada</button>
          )}
          <div className="flex gap-2">
            {res.status !== 'cancelled' && (
               <button onClick={() => changeStatus('cancelled')} className="flex-1 py-2 bg-background border border-border text-foreground rounded-xl font-medium hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200">Cancelar</button>
            )}
            <button onClick={onDelete} className="px-4 py-2 bg-background border border-rose-200 text-rose-600 rounded-xl hover:bg-rose-50"><Trash2 className="w-5 h-5"/></button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

const resSchema = z.object({
  clientName: z.string().min(1, "Requerido"),
  clientPhone: z.string().optional(),
  clientEmail: z.string().optional(),
  clientDocumentType: z.string().optional(),
  clientDocumentNumber: z.string().optional(),
  clientBirthDate: z.string().optional(),
  clientEmergencyContact: z.string().optional(),
  clientEmergencyPhone: z.string().optional(),
  tourRouteId: z.coerce.number().min(1, "Requerido"),
  motoId: z.coerce.number().min(1, "Requerido"),
  allianceId: z.coerce.number().optional().nullable(),
  guideId: z.coerce.number().optional().nullable(),
  date: z.string().min(1, "Requerido"),
  startTime: z.string().min(1, "Requerido"),
  numPassengers: z.coerce.number().min(1),
  totalPrice: z.coerce.number().min(0),
  paidAmount: z.coerce.number().min(0),
  notes: z.string().optional()
});

type GroupMember = {
  id: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  clientDocumentType: string;
  clientDocumentNumber: string;
  clientBirthDate: string;
  clientEmergencyContact: string;
  clientEmergencyPhone: string;
  motoId: string;
  numPassengers: number;
  totalPrice: number;
  paidAmount: number;
  expanded: boolean;
};

function MotoSelector({ motoAvailability, takenMotoIds, value, onChange, disabled }: {
  motoAvailability: any[] | null;
  takenMotoIds: number[];
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  if (!motoAvailability) return (
    <div className="w-full px-3 py-2 bg-muted/40 border border-border rounded-xl text-sm text-muted-foreground">
      Selecciona ruta y horario primero
    </div>
  );
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      disabled={disabled}
      className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none text-sm"
    >
      <option value="">Asignar moto...</option>
      {motoAvailability.map(m => {
        const label = [m.name, m.plate && m.plate !== "NO TIENE" ? m.plate : null].filter(Boolean).join(" · ");
        const takenByOther = takenMotoIds.includes(m.id);
        const isUnavailable = !m.available || takenByOther;
        const busyLabel = takenByOther ? "Asignada a otro integrante" : m.busyReason === "reserved" ? "OCUPADA este horario" : m.busyReason === "maintenance" ? "En mantenimiento" : null;
        return (
          <option key={m.id} value={m.id} disabled={isUnavailable}>
            {isUnavailable ? `✗ ${label}${busyLabel ? ` — ${busyLabel}` : ""}` : `✓ ${label}`}
          </option>
        );
      })}
    </select>
  );
}

function ClientNameAutocomplete({ value, onChange, onSelect, placeholder = "Nombre completo" }: {
  value: string;
  onChange: (value: string) => void;
  onSelect: (client: ClientOption) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [value]);

  const { data: clients = [] } = useClientAutocomplete(debounced);

  return (
    <div className="relative">
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        className="w-full px-3 py-2 text-sm bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
      />
      {open && debounced.length >= 2 && clients.length > 0 && (
        <div className="absolute z-[60] mt-1 w-full max-h-56 overflow-y-auto rounded-xl border border-border bg-card shadow-xl">
          {clients.slice(0, 8).map((client) => (
            <button
              key={client.id}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onSelect(client);
                setOpen(false);
              }}
              className="w-full px-3 py-2.5 text-left hover:bg-muted/60 transition-colors border-b border-border last:border-b-0"
            >
              <p className="text-sm font-semibold truncate">{client.name}</p>
              <p className="text-xs text-muted-foreground truncate">
                {[client.documentNumber, client.phone, client.email].filter(Boolean).join(" · ") || "Cliente existente"}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ResFormPanel({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: routes } = useListTourRoutes();
  const { data: alliances } = useListAlliances();
  const { data: users } = useCompanyUsers();
  const guides = users?.filter(u => u.active && (u.role === "guide" || u.role === "admin" || u.role === "staff")) ?? [];

  const [isGroup, setIsGroup] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([
    { id: "1", clientName: "", clientPhone: "", clientEmail: "", clientDocumentType: "cedula", clientDocumentNumber: "", clientBirthDate: "", clientEmergencyContact: "", clientEmergencyPhone: "", motoId: "", numPassengers: 1, totalPrice: 0, paidAmount: 0, expanded: true },
    { id: "2", clientName: "", clientPhone: "", clientEmail: "", clientDocumentType: "cedula", clientDocumentNumber: "", clientBirthDate: "", clientEmergencyContact: "", clientEmergencyPhone: "", motoId: "", numPassengers: 1, totalPrice: 0, paidAmount: 0, expanded: true },
  ]);

  const [motoAvailability, setMotoAvailability] = useState<any[] | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  const { register, handleSubmit, watch, setValue, getValues, formState: { errors } } = useForm<z.infer<typeof resSchema>>({
    resolver: zodResolver(resSchema),
    defaultValues: {
      date: format(new Date(), "yyyy-MM-dd"),
      startTime: "09:00",
      numPassengers: 1,
      totalPrice: 0,
      paidAmount: 0
    }
  });

  const watchDate = watch("date");
  const watchStartTime = watch("startTime");
  const watchRouteId = watch("tourRouteId");

  useEffect(() => {
    const routeId = parseInt(watchRouteId);
    const route = routes?.find(r => r.id === routeId);
    if (!watchDate || !watchStartTime || !route) {
      setMotoAvailability(null);
      return;
    }
    setAvailabilityLoading(true);
    authFetch(`/api/motos/availability?date=${watchDate}&startTime=${watchStartTime}&durationMinutes=${route.durationMinutes}`)
      .then(data => { setMotoAvailability(Array.isArray(data) ? data : []); setAvailabilityLoading(false); })
      .catch(() => { setMotoAvailability([]); setAvailabilityLoading(false); });
  }, [watchDate, watchStartTime, watchRouteId, routes]);

  // Reset group member prices when route changes
  const handleRouteChange = (e: any) => {
    const rId = parseInt(e.target.value);
    const route = routes?.find(r => r.id === rId);
    if (route) {
      setValue("totalPrice", route.priceBase);
      setGroupMembers(prev => prev.map(m => ({ ...m, motoId: "", totalPrice: route.priceBase })));
    }
    setValue("motoId", "");
  };

  const updateMember = (id: string, field: keyof GroupMember, value: any) => {
    setGroupMembers(prev => prev.map(m => m.id === id ? { ...m, [field]: value } : m));
  };

  const addMember = () => {
    const route = routes?.find(r => r.id === parseInt(watchRouteId));
    setGroupMembers(prev => [...prev, {
      id: String(Date.now()),
      clientName: "", clientPhone: "", clientEmail: "", clientDocumentType: "cedula", clientDocumentNumber: "", clientBirthDate: "", clientEmergencyContact: "", clientEmergencyPhone: "", motoId: "",
      numPassengers: 1, totalPrice: route?.priceBase ?? 0, paidAmount: 0, expanded: true
    }]);
  };

  const removeMember = (id: string) => {
    setGroupMembers(prev => prev.filter(m => m.id !== id));
  };

  const createMut = useCreateReservation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
        onClose();
        toast({ title: "Reserva creada exitosamente" });
      },
      onError: (err: any) => {
        const msg = err?.response?.data?.error || err?.message || "Error al crear la reserva";
        toast({ title: "Error", description: msg, variant: "destructive" });
      }
    }
  });

  const onSubmit = (data: any) => {
    createMut.mutate({ data: { ...data, allianceId: data.allianceId || undefined } });
  };

  const onGroupSubmit = async () => {
    const shared = getValues();
    if (!shared.tourRouteId || !shared.date || !shared.startTime) {
      toast({ title: "Completa los datos del tour (ruta, fecha, hora)", variant: "destructive" }); return;
    }
    const validMembers = groupMembers.filter(m => m.clientName.trim());
    if (validMembers.length < 2) {
      toast({ title: "Agrega al menos 2 integrantes con nombre", variant: "destructive" }); return;
    }
    setCreatingGroup(true);
    try {
      let created = 0;
      for (const member of validMembers) {
        await authFetch("/api/reservations", {
          method: "POST",
          body: JSON.stringify({
            clientName: member.clientName,
            clientPhone: member.clientPhone || undefined,
            clientEmail: member.clientEmail || undefined,
            clientDocumentType: member.clientDocumentType || undefined,
            clientDocumentNumber: member.clientDocumentNumber || undefined,
            clientBirthDate: member.clientBirthDate || undefined,
            clientEmergencyContact: member.clientEmergencyContact || undefined,
            clientEmergencyPhone: member.clientEmergencyPhone || undefined,
            tourRouteId: parseInt(String(shared.tourRouteId)),
            motoId: member.motoId ? parseInt(member.motoId) : undefined,
            allianceId: shared.allianceId ? parseInt(String(shared.allianceId)) : undefined,
            guideId: shared.guideId ? parseInt(String(shared.guideId)) : undefined,
            date: shared.date,
            startTime: shared.startTime,
            numPassengers: member.numPassengers,
            totalPrice: member.totalPrice,
            paidAmount: 0,
            notes: shared.notes,
          })
        });
        created++;
      }
      queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
      onClose();
      toast({ title: `Grupo creado: ${created} reservas registradas exitosamente` });
    } catch (err: any) {
      toast({ title: "Error al crear reservas del grupo", description: err.message, variant: "destructive" });
    } finally {
      setCreatingGroup(false);
    }
  };

  const groupTotal = groupMembers.reduce((s, m) => s + (m.totalPrice || 0), 0);
  const takenMotoIds = (id: string) => groupMembers.filter(m => m.id !== id && m.motoId).map(m => parseInt(m.motoId));

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 25, stiffness: 200 }} className="fixed inset-y-0 right-0 w-full max-w-md bg-card border-l border-border shadow-2xl z-50 flex flex-col">
        <div className="p-6 border-b border-border bg-muted/10 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-display font-bold">Nueva Reserva</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{isGroup ? "Modo grupal — varias motos y personas" : "Reserva individual"}</p>
          </div>
          <button onClick={onClose} className="p-2 text-muted-foreground hover:bg-muted rounded-full">✕</button>
        </div>

        {/* Mode Toggle */}
        <div className="px-6 pt-4 pb-2">
          <div className="flex rounded-xl border border-border overflow-hidden bg-muted/30">
            <button
              type="button"
              onClick={() => setIsGroup(false)}
              className={`flex-1 py-2.5 text-sm font-semibold flex items-center justify-center gap-1.5 transition-all ${!isGroup ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Ticket className="w-4 h-4" /> Individual
            </button>
            <button
              type="button"
              onClick={() => setIsGroup(true)}
              className={`flex-1 py-2.5 text-sm font-semibold flex items-center justify-center gap-1.5 transition-all ${isGroup ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Layers className="w-4 h-4" /> Grupal
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 pb-24">
          {/* Shared: Tour info */}
          <div className="space-y-4">
            <h3 className="font-semibold text-primary flex items-center gap-2"><MapIcon className="w-4 h-4"/> Tour</h3>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Ruta</label>
              <select {...register("tourRouteId")} onChange={(e) => { register("tourRouteId").onChange(e); handleRouteChange(e); }} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                <option value="">Selecciona ruta...</option>
                {routes?.filter(r => r.active).map(r => (
                  <option key={r.id} value={r.id}>{r.name} ({formatDuration(r.durationMinutes)})</option>
                ))}
              </select>
              {errors.tourRouteId && <span className="text-xs text-rose-500">{(errors.tourRouteId as any).message}</span>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Fecha</label>
                <input type="date" {...register("date")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Hora Inicio</label>
                <input type="time" {...register("startTime")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              </div>
            </div>
            {motoAvailability && !availabilityLoading && (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2">
                {motoAvailability.filter(m => m.available).length} motos disponibles en este horario
              </p>
            )}
            {availabilityLoading && <p className="text-xs text-muted-foreground animate-pulse">Verificando disponibilidad de motos...</p>}
          </div>

          {/* Shared: Guide & Alliance */}
          <div className="space-y-4 border-t border-border pt-5">
            <h3 className="font-semibold text-primary flex items-center gap-2"><Wallet className="w-4 h-4"/> Alianza y Guía</h3>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold flex items-center gap-2"><Compass className="w-4 h-4 text-primary"/> Guía Asignado</label>
              <select {...register("guideId")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                <option value="">Sin guía asignado</option>
                {guides.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Vendido por Alianza (Opcional)</label>
              <select {...register("allianceId")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                <option value="">Directo (Ninguna)</option>
                {alliances?.filter(a => a.active).map(a => (
                  <option key={a.id} value={a.id}>{a.name} ({a.commissionPercent}% com.)</option>
                ))}
              </select>
            </div>
          </div>

          {/* INDIVIDUAL MODE */}
          {!isGroup && (
            <>
              <div className="space-y-4 border-t border-border pt-5">
                <h3 className="font-semibold text-primary flex items-center gap-2"><Ticket className="w-4 h-4"/> Datos del Cliente</h3>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">Nombre del Titular</label>
                  <ClientNameAutocomplete
                    value={watch("clientName") || ""}
                    onChange={(value) => setValue("clientName", value, { shouldValidate: true })}
                    onSelect={(client) => {
                      setValue("clientName", client.name);
                      setValue("clientPhone", client.phone || "");
                      setValue("clientEmail", client.email || "");
                      setValue("clientDocumentType", client.documentType || "cedula");
                      setValue("clientDocumentNumber", client.documentNumber || "");
                      setValue("clientBirthDate", client.birthDate || "");
                      setValue("clientEmergencyContact", client.emergencyContact || "");
                      setValue("clientEmergencyPhone", client.emergencyPhone || "");
                      toast({ title: "Cliente encontrado", description: "Los datos fueron rellenados automáticamente" });
                    }}
                  />
                  {errors.clientName && <span className="text-xs text-rose-500">{(errors.clientName as any).message}</span>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">Teléfono</label>
                  <input {...register("clientPhone")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold">Correo</label>
                    <input type="email" {...register("clientEmail")} placeholder="Opcional" className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold">Tipo de documento</label>
                    <select {...register("clientDocumentType")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                      <option value="cedula">Cédula</option>
                      <option value="passport">Pasaporte</option>
                      <option value="cedula_extranjera">Cédula extranjera</option>
                      <option value="otro">Otro</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold">Número de documento</label>
                    <input {...register("clientDocumentNumber")} placeholder="Opcional" className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold">Fecha de nacimiento</label>
                    <input type="date" {...register("clientBirthDate")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold">Contacto de emergencia</label>
                    <input {...register("clientEmergencyContact")} placeholder="Opcional" className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold">Teléfono de emergencia</label>
                    <input {...register("clientEmergencyPhone")} placeholder="Opcional" className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold flex items-center gap-2">
                    Moto
                    {motoAvailability && !availabilityLoading && (
                      <span className="text-xs text-emerald-600">{motoAvailability.filter(m => m.available).length} disponibles</span>
                    )}
                  </label>
                  {!watchRouteId ? (
                    <div className="w-full px-3 py-2 bg-muted/40 border border-border rounded-xl text-sm text-muted-foreground">
                      Selecciona primero una ruta y horario
                    </div>
                  ) : (
                    <select {...register("motoId")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                      <option value="">Asignar moto...</option>
                      {(motoAvailability ?? []).map(m => {
                        const label = [m.name, m.plate && m.plate !== "NO TIENE" ? m.plate : null].filter(Boolean).join(" · ");
                        const busyLabel = m.busyReason === "reserved" ? "OCUPADA este horario" : m.busyReason === "maintenance" ? "En mantenimiento" : null;
                        return (
                          <option key={m.id} value={m.id} disabled={!m.available}>
                            {m.available ? `✓ ${label}` : `✗ ${label}${busyLabel ? ` — ${busyLabel}` : ""}`}
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">Pasajeros</label>
                  <input type="number" min="1" {...register("numPassengers")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
                </div>
              </div>
              <div className="space-y-4 border-t border-border pt-5">
                <div className="bg-muted/30 p-4 rounded-xl space-y-1.5">
                  <label className="text-sm font-semibold">Valor Total</label>
                  <input type="number" {...register("totalPrice")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-bold text-primary" />
                  <p className="text-xs text-muted-foreground pt-1">Los abonos se registran después de crear la reserva desde el panel de detalle.</p>
                </div>
              </div>
              <div className="border-t border-border pt-5">
                <label className="text-sm font-semibold">Notas (Opcional)</label>
                <textarea {...register("notes")} rows={2} className="mt-1.5 w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              </div>
            </>
          )}

          {/* GROUP MODE */}
          {isGroup && (
            <div className="space-y-4 border-t border-border pt-5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-primary flex items-center gap-2">
                  <Users className="w-4 h-4" /> Integrantes del Grupo
                </h3>
                <span className="text-xs bg-primary/10 text-primary rounded-full px-2.5 py-1 font-semibold">
                  {groupMembers.length} personas
                </span>
              </div>

              {groupMembers.map((member, idx) => (
                <div key={member.id} className="border border-border rounded-xl overflow-hidden">
                  {/* Card header */}
                  <div
                    className="flex items-center justify-between px-4 py-3 bg-muted/30 cursor-pointer"
                    onClick={() => updateMember(member.id, "expanded", !member.expanded)}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
                        {idx + 1}
                      </div>
                      <span className="text-sm font-semibold">
                        {member.clientName || `Integrante ${idx + 1}`}
                      </span>
                      {member.motoId && (
                        <span className="text-xs text-muted-foreground">
                          · {motoAvailability?.find(m => String(m.id) === member.motoId)?.name || "Moto asignada"}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {member.totalPrice > 0 && (
                        <span className="text-xs font-bold text-primary">{formatCurrency(member.totalPrice)}</span>
                      )}
                      {groupMembers.length > 2 && (
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); removeMember(member.id); }}
                          className="p-1 text-muted-foreground hover:text-rose-500 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {member.expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                    </div>
                  </div>

                  {/* Card body */}
                  {member.expanded && (
                    <div className="p-4 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-muted-foreground">Nombre *</label>
                          <ClientNameAutocomplete
                            value={member.clientName}
                            onChange={value => updateMember(member.id, "clientName", value)}
                            onSelect={client => setGroupMembers(prev => prev.map(m => m.id === member.id ? {
                              ...m,
                              clientName: client.name,
                              clientPhone: client.phone || "",
                              clientEmail: client.email || "",
                              clientDocumentType: client.documentType || "cedula",
                              clientDocumentNumber: client.documentNumber || "",
                              clientBirthDate: client.birthDate || "",
                              clientEmergencyContact: client.emergencyContact || "",
                              clientEmergencyPhone: client.emergencyPhone || "",
                            } : m))}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-muted-foreground">Teléfono</label>
                          <input
                            type="tel"
                            placeholder="Opcional"
                            value={member.clientPhone}
                            onChange={e => updateMember(member.id, "clientPhone", e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-muted-foreground">Correo</label>
                          <input
                            type="email"
                            value={member.clientEmail}
                            onChange={e => updateMember(member.id, "clientEmail", e.target.value)}
                            placeholder="Opcional"
                            className="w-full px-3 py-2 text-sm bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-muted-foreground">Documento</label>
                          <input
                            value={member.clientDocumentNumber}
                            onChange={e => updateMember(member.id, "clientDocumentNumber", e.target.value)}
                            placeholder="Opcional"
                            className="w-full px-3 py-2 text-sm bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-muted-foreground">Moto</label>
                        <MotoSelector
                          motoAvailability={motoAvailability}
                          takenMotoIds={takenMotoIds(member.id)}
                          value={member.motoId}
                          onChange={v => updateMember(member.id, "motoId", v)}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-muted-foreground">Pasajeros</label>
                          <input
                            type="number"
                            min="1"
                            value={member.numPassengers}
                            onChange={e => updateMember(member.id, "numPassengers", parseInt(e.target.value) || 1)}
                            className="w-full px-2 py-2 text-sm bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none text-center"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-muted-foreground">Valor</label>
                          <input
                            type="number"
                            min="0"
                            value={member.totalPrice}
                            onChange={e => updateMember(member.id, "totalPrice", parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-2 text-sm bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-bold text-primary"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={addMember}
                className="w-full py-2.5 border-2 border-dashed border-primary/40 rounded-xl text-sm font-semibold text-primary/70 hover:border-primary hover:text-primary hover:bg-primary/5 transition-all flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-4 h-4" /> Agregar otro integrante
              </button>

              {/* Group total summary */}
              <div className="bg-muted/40 rounded-xl p-4 flex justify-between items-center">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Total del grupo</p>
                  <p className="text-xl font-bold text-primary">{formatCurrency(groupTotal)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">{groupMembers.filter(m => m.clientName).length} reservas</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Los abonos se registran<br/>desde el detalle de cada reserva</p>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <label className="text-sm font-semibold">Notas (Opcional)</label>
                <textarea {...register("notes")} rows={2} className="mt-1.5 w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              </div>
            </div>
          )}
        </div>

        <div className="fixed bottom-0 right-0 w-full max-w-md p-4 bg-background border-t border-border shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.1)]">
          {!isGroup ? (
            <button
              onClick={handleSubmit(onSubmit)}
              disabled={createMut.isPending}
              type="button"
              className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-bold shadow-lg hover:bg-primary/90 transition-all disabled:opacity-50"
            >
              {createMut.isPending ? 'Creando...' : 'Confirmar Reserva'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGroupSubmit}
              disabled={creatingGroup}
              className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-bold shadow-lg hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Layers className="w-4 h-4" />
              {creatingGroup ? `Creando ${groupMembers.filter(m=>m.clientName).length} reservas...` : `Confirmar Grupo (${groupMembers.filter(m=>m.clientName).length} reservas)`}
            </button>
          )}
        </div>
      </motion.div>
    </>
  );
}

function ResEditPanel({ res, onClose, onSaved }: { res: Reservation; onClose: () => void; onSaved: (updated: any) => void }) {
  const { data: routes } = useListTourRoutes();
  const { data: alliances } = useListAlliances();
  const { data: users } = useCompanyUsers();
  const guides = users?.filter(u => u.active && (u.role === "guide" || u.role === "admin" || u.role === "staff")) ?? [];

  const [motoAvailability, setMotoAvailability] = useState<any[] | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    defaultValues: {
      clientName: res.clientName || "",
      clientPhone: res.clientPhone || "",
      clientEmail: (res as any).clientEmail || "",
      tourRouteId: String(res.tourRouteId || ""),
      motoId: String(res.motoId || ""),
      date: res.date || "",
      startTime: res.startTime || "09:00",
      numPassengers: res.numPassengers || 1,
      totalPrice: res.totalPrice || 0,
      status: res.status || "confirmed",
      guideId: String((res as any).guide?.id || (res as any).guideId || ""),
      allianceId: String(res.allianceId || ""),
      notes: res.notes || "",
    }
  });

  const watchDate = watch("date");
  const watchStartTime = watch("startTime");
  const watchRouteId = watch("tourRouteId");

  useEffect(() => {
    const routeId = parseInt(watchRouteId);
    const route = routes?.find(r => r.id === routeId);
    if (!watchDate || !watchStartTime || !route) { setMotoAvailability(null); return; }
    setAvailabilityLoading(true);
    authFetch(`/api/motos/availability?date=${watchDate}&startTime=${watchStartTime}&durationMinutes=${route.durationMinutes}&excludeReservationId=${res.id}`)
      .then(data => { setMotoAvailability(Array.isArray(data) ? data : []); setAvailabilityLoading(false); })
      .catch(() => { setMotoAvailability([]); setAvailabilityLoading(false); });
  }, [watchDate, watchStartTime, watchRouteId, routes]);

  const handleRouteChange = (e: any) => {
    const rId = parseInt(e.target.value);
    const route = routes?.find(r => r.id === rId);
    if (route) setValue("totalPrice", route.priceBase);
  };

  const updateMut = useUpdateReservation({
    mutation: {
      onSuccess: (data: any) => {
        toast({ title: "Reserva actualizada", description: "Los cambios se guardaron correctamente." });
        onSaved(data);
      },
      onError: (err: any) => {
        const msg = err?.response?.data?.error || err?.message || "Error al guardar";
        toast({ title: "Error", description: msg, variant: "destructive" });
      }
    }
  });

  const onSubmit = (data: any) => {
    updateMut.mutate({
      id: res.id,
      data: {
        clientName: data.clientName,
        clientPhone: data.clientPhone || undefined,
        clientEmail: data.clientEmail || undefined,
        tourRouteId: data.tourRouteId ? parseInt(data.tourRouteId) : undefined,
        motoId: data.motoId ? parseInt(data.motoId) : null,
        date: data.date,
        startTime: data.startTime,
        numPassengers: parseInt(data.numPassengers),
        totalPrice: parseFloat(data.totalPrice),
        status: data.status,
        guideId: data.guideId ? parseInt(data.guideId) : null,
        allianceId: data.allianceId ? parseInt(data.allianceId) : null,
        notes: data.notes || null,
      }
    });
  };

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 25, stiffness: 200 }} className="fixed inset-y-0 right-0 w-full max-w-md bg-card border-l border-border shadow-2xl z-50 flex flex-col">
        <div className="p-6 border-b border-border bg-muted/10 flex justify-between items-center">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <Pencil className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-display font-bold">Editar Reserva</h2>
            </div>
            <p className="font-mono text-xs text-muted-foreground">{res.reservationCode}</p>
          </div>
          <button onClick={onClose} className="p-2 text-muted-foreground hover:bg-muted rounded-full">✕</button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-6 space-y-6 pb-28">

          {/* Cliente */}
          <div className="space-y-4">
            <h3 className="font-semibold text-primary flex items-center gap-2"><Ticket className="w-4 h-4"/> Datos del Cliente</h3>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Titular de la Reserva <span className="text-rose-500">*</span></label>
              <input {...register("clientName", { required: true })} placeholder="Nombre completo" className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Teléfono</label>
                <input {...register("clientPhone")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Correo</label>
                <input {...register("clientEmail")} type="email" className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              </div>
            </div>
          </div>

          {/* Tour */}
          <div className="space-y-4 border-t border-border pt-6">
            <h3 className="font-semibold text-primary flex items-center gap-2"><MapIcon className="w-4 h-4"/> Tour y Asignación</h3>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Ruta</label>
              <select {...register("tourRouteId")} onChange={(e) => { register("tourRouteId").onChange(e); handleRouteChange(e); }} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                <option value="">Selecciona ruta...</option>
                {routes?.filter(r => r.active || r.id === res.tourRouteId).map(r => (
                  <option key={r.id} value={r.id}>{r.name} ({formatDuration(r.durationMinutes)})</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold flex items-center gap-2">
                Moto
                {availabilityLoading && <span className="text-xs text-muted-foreground animate-pulse">Verificando...</span>}
                {motoAvailability && !availabilityLoading && (
                  <span className="text-xs text-emerald-600">{motoAvailability.filter((m: any) => m.available).length} disponibles</span>
                )}
              </label>
              <select {...register("motoId")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                <option value="">Sin moto asignada</option>
                {(motoAvailability ?? []).map((m: any) => {
                  const label = [m.name, m.plate && m.plate !== "NO TIENE" ? m.plate : null].filter(Boolean).join(" · ");
                  const busyLabel = m.busyReason === "reserved" ? "OCUPADA" : m.busyReason === "maintenance" ? "Mantenimiento" : null;
                  return (
                    <option key={m.id} value={m.id} disabled={!m.available}>
                      {m.available ? `✓ ${label}` : `✗ ${label}${busyLabel ? ` — ${busyLabel}` : ""}`}
                    </option>
                  );
                })}
              </select>
              <p className="text-xs text-muted-foreground">Cambia fecha/ruta para actualizar disponibilidad</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Fecha</label>
                <input type="date" {...register("date")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Hora Inicio</label>
                <input type="time" {...register("startTime")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Pasajeros</label>
                <input type="number" min="1" {...register("numPassengers")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Estado</label>
                <select {...register("status")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                  <option value="confirmed">Confirmada</option>
                  <option value="completed">Finalizada</option>
                  <option value="cancelled">Cancelada</option>
                </select>
              </div>
            </div>
          </div>

          {/* Pagos y extras */}
          <div className="space-y-4 border-t border-border pt-6">
            <h3 className="font-semibold text-primary flex items-center gap-2"><Wallet className="w-4 h-4"/> Pagos y Extras</h3>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold flex items-center gap-2"><Compass className="w-4 h-4 text-primary"/> Guía Asignado</label>
              <select {...register("guideId")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                <option value="">Sin guía asignado</option>
                {guides.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Alianza</label>
              <select {...register("allianceId")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                <option value="">Directo (Ninguna)</option>
                {alliances?.filter(a => a.active || a.id === res.allianceId).map(a => (
                  <option key={a.id} value={a.id}>{a.name} ({a.commissionPercent}% com.)</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Valor Total</label>
              <input type="number" {...register("totalPrice")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-bold text-primary" />
            </div>
          </div>

          {/* Notas */}
          <div className="space-y-4 border-t border-border pt-6">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Notas</label>
              <textarea {...register("notes")} rows={3} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
            </div>
          </div>
        </form>

        {/* Footer fixed */}
        <div className="shrink-0 p-4 bg-background border-t border-border flex gap-3">
          <button onClick={onClose} type="button" className="flex-1 py-2.5 border border-border rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted transition-colors">
            Cancelar
          </button>
          <button
            disabled={updateMut.isPending}
            onClick={handleSubmit(onSubmit)}
            className="flex-2 flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {updateMut.isPending ? <><X className="w-4 h-4 animate-spin" /> Guardando...</> : <><Pencil className="w-4 h-4" /> Guardar cambios</>}
          </button>
        </div>
      </motion.div>
    </>
  );
}

function PassengerForm({ onSubmit, onCancel, isPending, defaultValues }: { onSubmit: (data: any) => void; onCancel: () => void; isPending: boolean; defaultValues?: { name?: string; phone?: string } }) {
  const [form, setForm] = useState({
    name: defaultValues?.name || "", documentType: "cedula", documentNumber: "", birthDate: "",
    phone: defaultValues?.phone || "", emergencyContact: "", emergencyPhone: ""
  });
  const set = (key: string, value: string) => setForm(f => ({ ...f, [key]: value }));

  return (
    <div className="mt-3 bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
      <p className="text-sm font-semibold text-blue-800 flex items-center gap-2"><ShieldCheck className="w-4 h-4"/>Datos del Pasajero</p>
      <div className="space-y-2">
        <input value={form.name} onChange={e => set("name", e.target.value)} placeholder="Nombre completo *" className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:ring-2 focus:ring-blue-200 outline-none" />
        <div className="grid grid-cols-2 gap-2">
          <select value={form.documentType} onChange={e => set("documentType", e.target.value)} className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none">
            <option value="cedula">Cédula</option>
            <option value="passport">Pasaporte</option>
            <option value="otro">Otro</option>
          </select>
          <input value={form.documentNumber} onChange={e => set("documentNumber", e.target.value)} placeholder="Número documento" className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-muted-foreground">Fecha de Nacimiento</label>
            <input type="date" value={form.birthDate} onChange={e => set("birthDate", e.target.value)} className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none mt-0.5" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Teléfono</label>
            <input value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="Cel. pasajero" className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none mt-0.5" />
          </div>
        </div>
        <input value={form.emergencyContact} onChange={e => set("emergencyContact", e.target.value)} placeholder="Contacto de emergencia (nombre)" className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none" />
        <input value={form.emergencyPhone} onChange={e => set("emergencyPhone", e.target.value)} placeholder="Teléfono de emergencia" className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none" />
      </div>
      <div className="flex gap-2 pt-1">
        <button onClick={onCancel} className="flex-1 py-2 border border-border rounded-lg text-sm text-muted-foreground hover:bg-muted">Cancelar</button>
        <button
          onClick={() => { if (form.name.trim()) onSubmit(form); }}
          disabled={isPending || !form.name.trim()}
          className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          {isPending ? "Guardando..." : "Agregar"}
        </button>
      </div>
    </div>
  );
}
