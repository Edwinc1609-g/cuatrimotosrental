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
import { Plus, Search, Ticket, Calendar as CalIcon, Clock, ChevronRight, Wallet, Map as MapIcon, Trash2, Compass } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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

function useCompanyUsers() {
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
  return useQuery<CompanyUser[]>({
    queryKey: ["/api/users"],
    queryFn: () => authFetch(`${base}/api/users`).then(r => r.json()),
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

  const deleteMut = useDeleteReservation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
        setSelectedRes(null);
        toast({ title: "Reserva eliminada" });
      }
    }
  });

  const filtered = reservations?.filter(r => 
    r.clientName.toLowerCase().includes(searchTerm.toLowerCase()) || 
    r.reservationCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Reservas</h1>
          <p className="text-muted-foreground mt-1">Historial y gestión de tours</p>
        </div>
        <button onClick={() => setIsFormOpen(true)} className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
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
        
        <div className="overflow-x-auto">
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
        {selectedRes && (
          <ResDetailPanel 
            res={selectedRes} 
            onClose={() => setSelectedRes(null)} 
            onDelete={() => {
              if (confirm("¿Eliminar reserva?")) {
                deleteMut.mutate({ id: selectedRes.id });
              }
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function ResDetailPanel({ res, onClose, onDelete }: { res: Reservation, onClose: () => void, onDelete: () => void }) {
  const queryClient = useQueryClient();
  const { data: users } = useCompanyUsers();
  const guides = users?.filter(u => u.active) ?? [];
  const [assigningGuide, setAssigningGuide] = useState(false);

  const updateMut = useUpdateReservation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
        setAssigningGuide(false);
        toast({ title: "Reserva actualizada" });
      }
    }
  });

  const changeStatus = (status: "pending" | "confirmed" | "completed" | "cancelled") => {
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
          <button onClick={onClose} className="p-2 text-muted-foreground hover:bg-muted rounded-full">✕</button>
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
                <span className="font-semibold">{formatCurrency(res.paidAmount)}</span>
              </div>
              <div className="pt-3 border-t border-border flex justify-between text-lg font-bold">
                <span>Pendiente</span>
                <span className={res.pendingAmount > 0 ? "text-rose-500" : "text-foreground"}>{formatCurrency(res.pendingAmount)}</span>
              </div>
            </div>
            {res.alliance && (
              <div className="mt-4 p-3 bg-indigo-50 border border-indigo-100 rounded-xl text-sm">
                <span className="font-semibold text-indigo-800">Alianza: {res.alliance.name}</span>
                <p className="text-indigo-600 mt-1">Comisión estimada: {formatCurrency(res.commissionAmount)} ({res.alliance.commissionPercent}%)</p>
              </div>
            )}
          </section>

          {res.notes && (
            <section>
              <h3 className="text-sm uppercase tracking-wider text-muted-foreground font-bold mb-2">Notas</h3>
              <p className="text-sm bg-muted/50 p-3 rounded-lg">{res.notes}</p>
            </section>
          )}
        </div>

        <div className="p-4 border-t border-border bg-muted/20 flex flex-col gap-2">
          {res.status === 'pending' && (
            <button onClick={() => changeStatus('confirmed')} className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90">Confirmar Reserva</button>
          )}
          {res.status === 'confirmed' && (
            <button onClick={() => changeStatus('completed')} className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700">Marcar como Completado</button>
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

function ResFormPanel({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: routes } = useListTourRoutes();
  const { data: alliances } = useListAlliances();
  const { data: users } = useCompanyUsers();
  const guides = users?.filter(u => u.active && (u.role === "guide" || u.role === "admin" || u.role === "staff")) ?? [];

  // Availability state: null = not queried yet, loading = checking, array = results
  const [motoAvailability, setMotoAvailability] = useState<any[] | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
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

  // Fetch moto availability whenever date, time, or route changes
  useEffect(() => {
    const routeId = parseInt(watchRouteId);
    const route = routes?.find(r => r.id === routeId);
    if (!watchDate || !watchStartTime || !route) {
      setMotoAvailability(null);
      return;
    }
    setAvailabilityLoading(true);
    const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
    fetch(`${base}/api/motos/availability?date=${watchDate}&startTime=${watchStartTime}&durationMinutes=${route.durationMinutes}`)
      .then(r => r.json())
      .then(data => { setMotoAvailability(data); setAvailabilityLoading(false); })
      .catch(() => { setMotoAvailability(null); setAvailabilityLoading(false); });
  }, [watchDate, watchStartTime, watchRouteId, routes]);

  // Auto-update price when route changes
  const handleRouteChange = (e: any) => {
    const rId = parseInt(e.target.value);
    const route = routes?.find(r => r.id === rId);
    if (route) setValue("totalPrice", route.priceBase);
    setValue("motoId", ""); // reset moto when route changes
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
    createMut.mutate({ 
      data: { ...data, allianceId: data.allianceId || undefined }
    });
  };

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 25, stiffness: 200 }} className="fixed inset-y-0 right-0 w-full max-w-md bg-card border-l border-border shadow-2xl z-50 flex flex-col">
        <div className="p-6 border-b border-border bg-muted/10 flex justify-between items-center">
          <h2 className="text-xl font-display font-bold">Nueva Reserva</h2>
          <button onClick={onClose} className="p-2 text-muted-foreground hover:bg-muted rounded-full">✕</button>
        </div>
        
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="space-y-4">
            <h3 className="font-semibold text-primary flex items-center gap-2"><Ticket className="w-4 h-4"/> Datos del Cliente</h3>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Nombre Completo</label>
              <input {...register("clientName")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              {errors.clientName && <span className="text-xs text-rose-500">{(errors.clientName as any).message}</span>}
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Teléfono</label>
              <input {...register("clientPhone")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
            </div>
          </div>

          <div className="space-y-4 border-t border-border pt-6">
            <h3 className="font-semibold text-primary flex items-center gap-2"><MapIcon className="w-4 h-4"/> Tour y Asignación</h3>
            
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Ruta</label>
              <select {...register("tourRouteId")} onChange={(e) => { register("tourRouteId").onChange(e); handleRouteChange(e); }} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                <option value="">Selecciona ruta...</option>
                {routes?.filter(r=>r.active).map(r => (
                  <option key={r.id} value={r.id}>{r.name} ({formatDuration(r.durationMinutes)})</option>
                ))}
              </select>
              {errors.tourRouteId && <span className="text-xs text-rose-500">{(errors.tourRouteId as any).message}</span>}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold flex items-center gap-2">
                Moto
                {availabilityLoading && <span className="text-xs text-muted-foreground animate-pulse">Verificando disponibilidad...</span>}
                {motoAvailability && !availabilityLoading && (
                  <span className="text-xs text-emerald-600">
                    {motoAvailability.filter(m => m.available).length} disponibles
                  </span>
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
              <p className="text-xs text-muted-foreground">Las motos ocupadas o en mantenimiento aparecen deshabilitadas</p>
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

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Pasajeros</label>
              <input type="number" min="1" {...register("numPassengers")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
            </div>
          </div>

          <div className="space-y-4 border-t border-border pt-6">
            <h3 className="font-semibold text-primary flex items-center gap-2"><Wallet className="w-4 h-4"/> Pagos y Alianza</h3>
            
            <div className="space-y-1.5">
              <label className="text-sm font-semibold flex items-center gap-2"><Compass className="w-4 h-4 text-primary"/> Guía Asignado</label>
              <select {...register("guideId")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                <option value="">Sin guía asignado</option>
                {guides.map(g => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Vendido por Alianza (Opcional)</label>
              <select {...register("allianceId")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
                <option value="">Directo (Ninguna)</option>
                {alliances?.filter(a=>a.active).map(a => (
                  <option key={a.id} value={a.id}>{a.name} ({a.commissionPercent}% com.)</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-muted/30 p-4 rounded-xl">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Valor Total</label>
                <input type="number" {...register("totalPrice")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-bold text-primary" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Abono Inicial</label>
                <input type="number" {...register("paidAmount")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-border pt-6 pb-20">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Notas (Opcional)</label>
              <textarea {...register("notes")} rows={2} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
            </div>
          </div>

          <div className="fixed bottom-0 right-0 w-full max-w-md p-4 bg-background border-t border-border shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.1)]">
            <button disabled={createMut.isPending} type="submit" className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-bold shadow-lg hover:bg-primary/90 transition-all disabled:opacity-50">
              {createMut.isPending ? 'Creando...' : 'Confirmar Reserva'}
            </button>
          </div>
        </form>
      </motion.div>
    </>
  );
}
