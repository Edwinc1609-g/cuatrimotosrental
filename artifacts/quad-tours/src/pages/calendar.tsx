import { useState, useEffect } from "react";
import { useListReservations, useListMotos, useListTourRoutes, useUpdateReservation } from "@workspace/api-client-react";
import { 
  format, addDays, subDays,
  eachDayOfInterval, isSameDay, isToday, parseISO, addWeeks, subWeeks
} from "date-fns";
import { es } from "date-fns/locale";
import { 
  ChevronLeft, ChevronRight, ChevronFirst, ChevronLast,
  CalendarDays, RefreshCw, Plus, Search, Map as MapIcon,
  ArrowLeft, Receipt, StickyNote, Info, Bike as BikeIcon, Clock, Users, Calendar as CalIcon, XCircle,
  ShieldCheck, UserPlus, X, CheckCircle2, Building2, Layers, ChevronDown,
  Pencil, Save, Phone, FileText, AlertCircle, Package
} from "lucide-react";
import { cn } from "@/lib/utils";
import { authFetch } from "@/lib/auth-fetch";
import { Link } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import { PaymentModal } from "@/components/ui/payment-modal";
import { formatCurrency } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useBusinessSettings } from "@/contexts/BusinessSettingsContext";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

function getPaymentColor(res: any, colors: { colorNoPago: string; colorAnticipo: string; colorPagado: string }) {
  if (res.status === "cancelled") return { bg: "#f87171", cancelled: true };
  const paid = Number(res.paidAmount ?? 0);
  const total = Number(res.totalPrice ?? 0);
  if (paid <= 0) return { bg: colors.colorNoPago, cancelled: false };
  if (total > 0 && paid >= total) return { bg: colors.colorPagado, cancelled: false };
  return { bg: colors.colorAnticipo, cancelled: false };
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pen", confirmed: "Con", completed: "Com", cancelled: "Can"
};

function groupByStartTime(reservations: any[]): Map<string, any[]> {
  const groups = new Map<string, any[]>();
  for (const res of reservations) {
    const key = res.startTime || "00:00";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(res);
  }
  return new Map([...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])));
}

export default function CalendarPage() {
  const { settings: bizSettings } = useBusinessSettings();
  const paymentColors = {
    colorNoPago: bizSettings.colorNoPago || "#ef4444",
    colorAnticipo: bizSettings.colorAnticipo || "#f59e0b",
    colorPagado: bizSettings.colorPagado || "#22c55e",
  };

  const [anchorDate, setAnchorDate] = useState(new Date());
  const [view, setView] = useState<"7" | "14" | "30">("14");
  const [search, setSearch] = useState("");
  const [selectedReservation, setSelectedReservation] = useState<any>(null);
  const [showCancelledPanel, setShowCancelledPanel] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<{
    reservations: any[];
    routeName: string;
    date: Date;
    startTime: string;
  } | null>(null);

  const numDays = parseInt(view);
  const startDate = anchorDate;
  const endDate = addDays(startDate, numDays - 1);

  const days = eachDayOfInterval({ start: startDate, end: endDate });

  const { data: reservations, isLoading: loadingRes, isFetching: fetchingRes, refetch } = useListReservations({
    startDate: format(startDate, "yyyy-MM-dd"),
    endDate: format(endDate, "yyyy-MM-dd"),
  });
  const { data: motos } = useListMotos();
  const { data: routes, isLoading: loadingRoutes } = useListTourRoutes();

  const allRoutes = routes || [];
  const filteredRoutes = search
    ? allRoutes.filter(r => r.name.toLowerCase().includes(search.toLowerCase()))
    : allRoutes;

  function getReservationsForRouteAndDay(routeId: number, day: Date) {
    return (reservations || []).filter(r => {
      if (r.tourRouteId !== routeId) return false;
      if (r.status === "cancelled") return false;
      try {
        return isSameDay(parseISO(r.date), day);
      } catch { return false; }
    });
  }

  function getMotoForReservation(motoId: number) {
    return (motos || []).find(m => m.id === motoId);
  }

  const goToday = () => setAnchorDate(new Date());
  const goPrev = () => setAnchorDate(d => subDays(d, numDays));
  const goNext = () => setAnchorDate(d => addDays(d, numDays));
  const goPrevWeek = () => setAnchorDate(d => subWeeks(d, 1));
  const goNextWeek = () => setAnchorDate(d => addWeeks(d, 1));

  const isLoading = loadingRes || loadingRoutes;

  return (
    <div className="flex flex-col h-full">
      {/* ── Toolbar ─────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-3 sm:px-6 py-2 sm:py-3 border-b border-border bg-background shrink-0 flex-wrap">
        {/* Title */}
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
          <h1 className="font-bold text-base sm:text-lg text-foreground">Calendario</h1>
        </div>

        {/* Payment color legend (desktop only) */}
        <div className="hidden sm:flex items-center gap-2 px-2">
          {[
            { color: paymentColors.colorNoPago, label: "Sin pago" },
            { color: paymentColors.colorAnticipo, label: "Anticipo" },
            { color: paymentColors.colorPagado, label: "Pagado" },
          ].map(({ color, label }) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
              <span className="text-[11px] text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>

        <div className="flex-1" />

        {/* Search (desktop only) */}
        <div className="relative hidden sm:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Buscar ruta..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 pr-3 py-1.5 text-sm bg-muted/50 border border-border rounded-lg w-48 outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {/* View selector */}
        <div className="flex items-center border border-border rounded-lg overflow-hidden text-xs sm:text-sm">
          {(["7", "14", "30"] as const).map(v => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={cn(
                "px-2 sm:px-3 py-1.5 font-medium transition-colors",
                view === v ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"
              )}
            >
              <span className="sm:hidden">{v}d</span>
              <span className="hidden sm:inline">{v} días</span>
            </button>
          ))}
        </div>

        {/* Nav */}
        <div className="flex items-center border border-border rounded-lg overflow-hidden">
          <button onClick={goPrevWeek} className="hidden sm:block px-2 py-1.5 border-r border-border hover:bg-muted transition-colors" title="Semana anterior">
            <ChevronFirst className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          <button onClick={goPrev} className="px-2 py-1.5 border-r border-border hover:bg-muted transition-colors" title="Período anterior">
            <ChevronLeft className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          <button onClick={goToday} className="px-2 sm:px-3 py-1.5 text-xs font-semibold border-r border-border hover:bg-muted transition-colors text-primary">
            Hoy
          </button>
          <button onClick={goNext} className="px-2 py-1.5 border-r border-border hover:bg-muted transition-colors sm:border-r-0" title="Período siguiente">
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          <button onClick={goNextWeek} className="hidden sm:block px-2 py-1.5 hover:bg-muted transition-colors" title="Semana siguiente">
            <ChevronLast className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
        </div>

        <button
          onClick={() => refetch()}
          disabled={fetchingRes}
          className="p-1.5 border border-border rounded-lg hover:bg-muted transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          title="Actualizar calendario"
        >
          <RefreshCw className={cn("w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground transition-transform", fetchingRes && "animate-spin")} />
        </button>

        {/* Cancelled reservations button */}
        {(() => {
          const cancelledCount = (reservations || []).filter(r => r.status === "cancelled").length;
          return (
            <button
              onClick={() => { setShowCancelledPanel(v => !v); setSelectedReservation(null); setSelectedGroup(null); }}
              className={cn(
                "flex items-center gap-1 p-1.5 border rounded-lg transition-colors",
                showCancelledPanel
                  ? "border-red-300 bg-red-50 text-red-600"
                  : "border-border hover:bg-muted text-muted-foreground"
              )}
              title="Ver reservas canceladas"
            >
              <XCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {cancelledCount > 0 && (
                <span className={cn(
                  "text-[10px] font-bold leading-none min-w-[14px] h-3.5 flex items-center justify-center rounded-full px-1",
                  showCancelledPanel ? "bg-red-500 text-white" : "bg-muted-foreground/20 text-muted-foreground"
                )}>
                  {cancelledCount}
                </span>
              )}
            </button>
          );
        })()}

        <Link href="/reservations">
          <span className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs sm:text-sm font-semibold cursor-pointer hover:bg-primary/90 transition-colors">
            <Plus className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Nueva reserva</span><span className="sm:hidden">Nueva</span>
          </span>
        </Link>
      </div>

      {/* ── Grid ─────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-auto relative">
        <div className="min-w-max">
          {/* Header: date columns */}
          <div
            className="flex sticky top-0 z-20 bg-background border-b border-border shadow-sm"
            style={{ height: 56 }}
          >
            {/* Row label col */}
            <div
              className="shrink-0 flex items-end px-4 pb-2 border-r border-border bg-background"
              style={{ width: 160 }}
            >
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Ruta</span>
            </div>

            {days.map((day) => {
              const todayDay = isToday(day);
              const dayName = format(day, "EE", { locale: es });
              const dayNum = format(day, "d");
              const monthName = format(day, "MMM", { locale: es });
              const dayResCount = (reservations || []).filter(r => {
                try { return isSameDay(parseISO(r.date), day); } catch { return false; }
              }).length;

              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "shrink-0 flex flex-col items-center justify-end pb-2 border-r border-border transition-colors",
                    todayDay && "bg-primary/5"
                  )}
                  style={{ width: 80 }}
                >
                  <span className={cn(
                    "text-[10px] font-semibold uppercase tracking-wide",
                    todayDay ? "text-primary" : "text-muted-foreground"
                  )}>
                    {dayName}
                  </span>
                  <div className={cn(
                    "flex items-center justify-center w-8 h-8 rounded-full font-bold text-sm transition-colors",
                    todayDay ? "bg-primary text-primary-foreground" : "text-foreground"
                  )}>
                    {dayNum}
                  </div>
                  <span className={cn(
                    "text-[10px] capitalize",
                    todayDay ? "text-primary" : "text-muted-foreground"
                  )}>
                    {monthName}
                  </span>
                  {dayResCount > 0 && (
                    <span className="text-[9px] font-bold text-blue-500">{dayResCount} res.</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Loading state */}
          {isLoading && (
            <div className="flex items-center justify-center py-20 text-muted-foreground text-sm gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              Cargando disponibilidad...
            </div>
          )}

          {/* Route rows */}
          {!isLoading && filteredRoutes.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground text-sm gap-2">
              <MapIcon className="w-8 h-8 opacity-30" />
              No hay rutas registradas. <Link href="/routes"><span className="text-primary underline cursor-pointer">Agregar rutas</span></Link>
            </div>
          )}

          {!isLoading && filteredRoutes.map((route, routeIndex) => (
            <div
              key={route.id}
              className={cn(
                "flex border-b border-border",
                routeIndex % 2 === 0 ? "bg-background" : "bg-muted/20"
              )}
            >
              {/* Row label */}
              <div
                className="shrink-0 flex flex-col justify-center px-4 border-r border-border sticky left-0 z-10"
                style={{
                  width: 160,
                  backgroundColor: routeIndex % 2 === 0 ? "var(--color-background)" : undefined,
                  minHeight: 64
                }}
              >
                <div>
                  <div className="font-semibold text-sm text-foreground leading-tight">{route.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {Math.floor(route.durationMinutes / 60)}h {route.durationMinutes % 60 > 0 ? `${route.durationMinutes % 60}min` : ""}
                    {route.difficulty && <span className="ml-1 capitalize">· {route.difficulty}</span>}
                  </div>
                  {route.basePrice && (
                    <div className="text-[10px] text-primary/70 font-medium">
                      ${route.basePrice.toLocaleString()}
                    </div>
                  )}
                </div>
              </div>

              {/* Day cells */}
              {days.map((day) => {
                const cellReservations = getReservationsForRouteAndDay(route.id, day);
                const todayDay = isToday(day);

                return (
                  <div
                    key={day.toISOString()}
                    className={cn(
                      "shrink-0 border-r border-border relative flex flex-col gap-1 p-1",
                      todayDay && "bg-primary/5"
                    )}
                    style={{ width: 80, minHeight: 64 }}
                  >
                    {Array.from(groupByStartTime(cellReservations).entries()).map(([startTime, group]) => {
                      if (group.length === 1) {
                        // ── Single reservation chip ────────────────────────
                        const res = group[0];
                        const moto = res.motoId ? getMotoForReservation(res.motoId) : null;
                        const { bg, cancelled } = getPaymentColor(res, paymentColors);
                        const alliance = (res as any).alliance;
                        const commission = (res as any).commissionAmount ?? (alliance ? res.totalPrice * (alliance.commissionPercent / 100) : 0);
                        return (
                          <button
                            key={res.id}
                            onClick={() => setSelectedReservation(res)}
                            className={cn(
                              "w-full text-left rounded px-1.5 py-1 text-[10px] font-semibold leading-tight transition-opacity hover:opacity-80 text-white",
                              cancelled && "line-through opacity-60"
                            )}
                            style={{ backgroundColor: bg }}
                            title={`${res.clientName} — ${res.startTime}${moto ? ` · ${moto.name}` : ""}${alliance ? ` · 🏨 ${alliance.name} (comisión: ${formatCurrency(commission)})` : ""}`}
                          >
                            <div className="truncate font-bold">{res.clientName.split(" ")[0]}</div>
                            <div className="truncate opacity-90">{res.startTime}</div>
                            {moto && <div className="truncate opacity-80 text-[9px]">{moto.name}</div>}
                            {alliance && (
                              <div className="flex items-center gap-0.5 mt-0.5 text-[9px] opacity-95 bg-black/20 rounded px-0.5">
                                <Building2 className="w-2 h-2 shrink-0" />
                                <span className="truncate font-bold">{formatCurrency(commission)}</span>
                              </div>
                            )}
                          </button>
                        );
                      }

                      // ── Group chip (2+ reservations at same time) ────────
                      const totalPax = group.reduce((s, r) => s + (r.numPassengers || 0), 0);
                      const colors = group.slice(0, 3).map(r => getPaymentColor(r, paymentColors).bg);
                      const hasAlliance = group.some(r => (r as any).alliance);
                      return (
                        <button
                          key={startTime}
                          onClick={() => setSelectedGroup({
                            reservations: group,
                            routeName: route.name,
                            date: day,
                            startTime,
                          })}
                          className="w-full text-left rounded overflow-hidden text-[10px] font-semibold leading-tight transition-all hover:opacity-80 hover:scale-[1.02] text-white shadow-sm"
                          style={{ background: `linear-gradient(135deg, ${colors[0]} 0%, ${colors[colors.length - 1]} 100%)` }}
                          title={`${group.length} reservas · ${startTime} · ${totalPax} pax`}
                        >
                          <div className="px-1.5 pt-1 pb-0.5">
                            <div className="flex items-center justify-between gap-0.5">
                              <span className="font-bold truncate">{startTime}</span>
                              {hasAlliance && <Building2 className="w-2 h-2 shrink-0 opacity-90" />}
                            </div>
                            <div className="flex items-center gap-0.5 opacity-95">
                              <Layers className="w-2 h-2 shrink-0" />
                              <span>{group.length} res.</span>
                            </div>
                            <div className="flex items-center gap-0.5 opacity-80 text-[9px]">
                              <Users className="w-2 h-2 shrink-0" />
                              <span>{totalPax} pax</span>
                            </div>
                          </div>
                          {/* Color bar showing payment statuses */}
                          <div className="flex h-1">
                            {colors.map((c, i) => (
                              <div key={i} className="flex-1" style={{ backgroundColor: c, opacity: 0.7 }} />
                            ))}
                          </div>
                        </button>
                      );
                    })}
                    {cellReservations.length === 0 && (
                      <div className="flex-1 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                        <span className="text-[10px] text-muted-foreground">+</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* ── Group panel ───────────────────────────────────────────── */}
      <AnimatePresence>
        {selectedGroup && (
          <GroupPanel
            group={selectedGroup}
            motos={motos || []}
            paymentColors={paymentColors}
            onClose={() => setSelectedGroup(null)}
            onSelectReservation={(res) => {
              setSelectedGroup(null);
              setSelectedReservation(res);
            }}
          />
        )}
      </AnimatePresence>

      {/* ── Reservation detail panel ──────────────────────────────── */}
      <AnimatePresence>
        {selectedReservation && (
          <AnimatePresencePanel
            key={selectedReservation.id}
            reservation={selectedReservation}
            onClose={() => setSelectedReservation(null)}
            routes={routes || []}
            motos={motos || []}
            onRefresh={refetch}
          />
        )}
      </AnimatePresence>

      {/* ── Cancelled reservations panel ──────────────────────────── */}
      <AnimatePresence>
        {showCancelledPanel && (
          <CancelledPanel
            reservations={(reservations || []).filter(r => r.status === "cancelled")}
            routes={routes || []}
            motos={motos || []}
            onClose={() => setShowCancelledPanel(false)}
            onRestored={() => { refetch(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}


// ── CancelledPanel ────────────────────────────────────────────────────────────
function CancelledPanel({ reservations, routes, motos, onClose, onRestored }: {
  reservations: any[];
  routes: any[];
  motos: any[];
  onClose: () => void;
  onRestored: () => void;
}) {
  const queryClient = useQueryClient();
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<number, string>>({});

  const routeMap = Object.fromEntries(routes.map(r => [r.id, r]));
  const motoMap = Object.fromEntries(motos.map(m => [m.id, m]));

  const sorted = [...reservations].sort((a, b) =>
    (b.date + b.startTime).localeCompare(a.date + a.startTime)
  );

  const handleRestore = async (r: any) => {
    const route = routeMap[r.tourRouteId];
    if (!route) return;

    setRestoringId(r.id);
    setErrors(prev => ({ ...prev, [r.id]: "" }));

    try {
      // Check moto availability for the same slot
      const params = new URLSearchParams({
        date: r.date,
        startTime: r.startTime,
        durationMinutes: String(route.durationMinutes),
        excludeReservationId: String(r.id),
      });
      const available: any[] = await authFetch(`/api/motos/availability?${params.toString()}`);
      const motoAvailable = available.some((m: any) => m.id === r.motoId);

      if (!motoAvailable) {
        const moto = motoMap[r.motoId];
        const route = routeMap[r.tourRouteId];
        setErrors(prev => ({
          ...prev,
          [r.id]: `Para esta hora no está disponible: ya hay una reserva el ${format(parseISO(r.date), "dd/MM/yyyy", { locale: es })} a las ${r.startTime} para esta ruta. Por favor selecciona fecha y hora diferente.`,
        }));
        return;
      }

      // Restore the reservation
      await authFetch(`/api/reservations/${r.id}`, {
        method: "PUT",
        body: JSON.stringify({ status: "pending" }),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
      toast({ title: `Reserva ${r.reservationCode} restaurada` });
      onRestored();
    } catch (err: any) {
      setErrors(prev => ({ ...prev, [r.id]: err.message || "Error al restaurar" }));
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <>
      {/* Backdrop — clicking it closes the panel */}
      <div
        className="fixed inset-0 z-30 bg-transparent"
        onClick={onClose}
      />
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="fixed right-0 top-0 h-full z-40 flex flex-col bg-card border-l border-border shadow-2xl"
        style={{ width: "min(420px, 100vw)" }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-100 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <h2 className="font-bold text-base">Reservas canceladas</h2>
              <p className="text-xs text-muted-foreground">{sorted.length} reserva{sorted.length !== 1 ? "s" : ""} en el período</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar panel"
            title="Cerrar"
            className="p-2 rounded-xl hover:bg-muted text-muted-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {sorted.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <CheckCircle2 className="w-10 h-10 mx-auto mb-3 text-emerald-400 opacity-60" />
            <p className="font-semibold">Sin cancelaciones</p>
            <p className="text-sm mt-1">No hay reservas canceladas en el período visible.</p>
          </div>
        ) : (
          sorted.map(r => {
            const route = routeMap[r.tourRouteId];
            const moto = r.motoId ? motoMap[r.motoId] : null;
            const alliance = (r as any).alliance;
            const err = errors[r.id];
            const isRestoring = restoringId === r.id;

            return (
              <div key={r.id} className="border border-red-200 bg-red-50/40 rounded-xl p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-foreground">{r.reservationCode}</span>
                      <span className="text-xs bg-red-100 text-red-600 border border-red-200 rounded-full px-2 py-0.5 font-semibold">Cancelada</span>
                    </div>
                    <p className="text-sm font-medium text-foreground mt-0.5 truncate">{r.clientName}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <CalIcon className="w-3 h-3" />
                        {format(parseISO(r.date), "dd MMM yyyy", { locale: es })} · {r.startTime}
                      </span>
                      {route && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <MapIcon className="w-3 h-3" />
                          {route.name}
                        </span>
                      )}
                      {moto && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <BikeIcon className="w-3 h-3" />
                          {moto.name}
                        </span>
                      )}
                    </div>
                    {r.totalPrice > 0 && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Total: <span className="font-semibold text-foreground">{formatCurrency(r.totalPrice)}</span>
                        {r.paidAmount > 0 && <span className="ml-1">(Pagado: {formatCurrency(r.paidAmount)})</span>}
                      </p>
                    )}
                    {alliance && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Building2 className="w-3 h-3" />
                        {alliance.name}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => handleRestore(r)}
                    disabled={isRestoring}
                    className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50"
                  >
                    {isRestoring
                      ? <RefreshCw className="w-3 h-3 animate-spin" />
                      : <CheckCircle2 className="w-3 h-3" />
                    }
                    {isRestoring ? "..." : "Restaurar"}
                  </button>
                </div>

                {err && (
                  <div className="flex items-start gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                    <p className="text-xs text-amber-700">{err}</p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </motion.div>
    </>
  );
}


// ── GroupPanel ────────────────────────────────────────────────────────────────
function GroupPanel({ group, motos, paymentColors, onClose, onSelectReservation }: {
  group: { reservations: any[]; routeName: string; date: Date; startTime: string };
  motos: any[];
  paymentColors: { colorNoPago: string; colorAnticipo: string; colorPagado: string };
  onClose: () => void;
  onSelectReservation: (res: any) => void;
}) {
  const { reservations, routeName, date, startTime } = group;
  const totalPax = reservations.reduce((s, r) => s + (r.numPassengers || 0), 0);
  const totalRevenue = reservations.reduce((s, r) => s + (r.totalPrice || 0), 0);
  const totalPaid = reservations.reduce((s, r) => s + (r.paidAmount || 0), 0);
  const totalCommission = reservations.reduce((s, r) => s + ((r as any).commissionAmount || 0), 0);

  function getMoto(motoId: number) {
    return motos.find(m => m.id === motoId);
  }

  function payLabel(res: any) {
    const paid = Number(res.paidAmount ?? 0);
    const total = Number(res.totalPrice ?? 0);
    if (res.status === "cancelled") return { label: "Cancelada", color: "#ef4444" };
    if (paid <= 0) return { label: "Sin pago", color: paymentColors.colorNoPago };
    if (total > 0 && paid >= total) return { label: "Pagado", color: paymentColors.colorPagado };
    return { label: "Anticipo", color: paymentColors.colorAnticipo };
  }

  return (
    <motion.div
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="fixed top-0 right-0 h-full w-full sm:w-[420px] bg-background border-l border-border shadow-2xl z-50 flex flex-col"
    >
      {/* Header */}
      <div className="flex items-start justify-between px-5 py-4 border-b border-border bg-primary/5 shrink-0">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary shrink-0" />
            <span className="font-bold text-sm text-primary">Grupo de reservas</span>
          </div>
          <h2 className="font-bold text-base text-foreground mt-0.5 truncate">{routeName}</h2>
          <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <CalIcon className="w-3 h-3" />
              {format(date, "EEE d MMM", { locale: es })}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {startTime}
            </span>
            <span className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              {totalPax} pax
            </span>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors shrink-0 ml-2">
          <X className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      {/* Summary bar */}
      <div className="grid grid-cols-3 divide-x divide-border border-b border-border shrink-0">
        <div className="px-3 py-2 text-center">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Reservas</div>
          <div className="font-bold text-sm text-foreground">{reservations.length}</div>
        </div>
        <div className="px-3 py-2 text-center">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Total</div>
          <div className="font-bold text-sm text-foreground">{formatCurrency(totalRevenue)}</div>
        </div>
        <div className="px-3 py-2 text-center">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Cobrado</div>
          <div className="font-bold text-sm text-emerald-600">{formatCurrency(totalPaid)}</div>
        </div>
      </div>
      {totalCommission > 0 && (
        <div className="px-4 py-1.5 border-b border-border bg-amber-50 dark:bg-amber-950/20 shrink-0">
          <span className="text-[11px] text-amber-700 dark:text-amber-400 flex items-center gap-1">
            <Building2 className="w-3 h-3" />
            Comisión de agencias: <strong className="ml-0.5">{formatCurrency(totalCommission)}</strong>
          </span>
        </div>
      )}

      {/* Reservation list */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-3 flex flex-col gap-2">
          {reservations.map((res, idx) => {
            const moto = res.motoId ? getMoto(res.motoId) : null;
            const { bg } = getPaymentColor(res, paymentColors);
            const { label: payLbl } = payLabel(res);
            const alliance = (res as any).alliance;
            const commission = (res as any).commissionAmount ?? (alliance ? res.totalPrice * (alliance.commissionPercent / 100) : 0);

            return (
              <button
                key={res.id}
                onClick={() => onSelectReservation(res)}
                className="w-full text-left rounded-xl border border-border bg-card hover:bg-muted/50 transition-colors overflow-hidden group"
              >
                {/* Color stripe */}
                <div className="h-1 w-full" style={{ backgroundColor: bg }} />
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-foreground truncate">{res.clientName}</span>
                        <span className="text-[10px] text-muted-foreground font-mono shrink-0">#{idx + 1}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded text-white"
                          style={{ backgroundColor: bg }}
                        >
                          {payLbl}
                        </span>
                        {moto && (
                          <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                            <BikeIcon className="w-3 h-3" />
                            {moto.name}
                          </span>
                        )}
                        <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                          <Users className="w-3 h-3" />
                          {res.numPassengers} pax
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-bold text-foreground">{formatCurrency(res.totalPrice)}</div>
                      {res.paidAmount > 0 && res.paidAmount < res.totalPrice && (
                        <div className="text-[10px] text-muted-foreground">pag. {formatCurrency(res.paidAmount)}</div>
                      )}
                    </div>
                  </div>
                  {alliance && commission > 0 && (
                    <div className="mt-2 flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400">
                      <Building2 className="w-3 h-3" />
                      <span>{alliance.name} · comisión {formatCurrency(commission)}</span>
                    </div>
                  )}
                  {res.notes && (
                    <div className="mt-1.5 text-[10px] text-muted-foreground italic truncate">{res.notes}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente", confirmed: "Confirmada", completed: "Completada", cancelled: "Cancelada"
};

const STATUS_BADGE: Record<string, string> = {
  pending:   "bg-amber-100 text-amber-700 border border-amber-200",
  confirmed: "bg-blue-100 text-blue-700 border border-blue-200",
  completed: "bg-emerald-100 text-emerald-700 border border-emerald-200",
  cancelled: "bg-red-100 text-red-600 border border-red-200",
};

// Derives a human-readable payment status label
function paymentStatusLabel(totalPrice: number, paidAmount: number, status: string): { label: string; cls: string } {
  if (status === "cancelled") return { label: "Cancelada", cls: "bg-red-100 text-red-600 border-red-200 border" };
  if (paidAmount <= 0) return { label: "Sin pago", cls: "bg-gray-100 text-gray-600 border border-gray-200" };
  if (paidAmount >= totalPrice) return { label: "Pagado", cls: "bg-emerald-100 text-emerald-700 border border-emerald-200" };
  return { label: "Con pagos parciales", cls: "bg-amber-100 text-amber-700 border border-amber-200" };
}

// ── Passenger Detail & Edit Modal ───────────────────────────────────────────
function PassengerModal({ passenger, reservationId, onClose, onUpdated }: {
  passenger: any;
  reservationId: number;
  onClose: () => void;
  onUpdated: (updated: any) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: passenger.name || "",
    documentType: passenger.documentType || "cedula",
    documentNumber: passenger.documentNumber || "",
    birthDate: passenger.birthDate || "",
    phone: passenger.phone || "",
    emergencyContact: passenger.emergencyContact || "",
    emergencyPhone: passenger.emergencyPhone || "",
  });

  const set = (field: string, value: string) => setForm(f => ({ ...f, [field]: value }));

  const handleSave = async () => {
    if (!form.name.trim()) return toast({ title: "El nombre es obligatorio", variant: "destructive" });
    setSaving(true);
    try {
      const updated = await authFetch(`/api/reservations/${reservationId}/passengers/${passenger.id}`, {
        method: "PUT",
        body: JSON.stringify(form),
      });
      onUpdated(updated);
      setEditing(false);
      toast({ title: "Pasajero actualizado" });
    } catch (e: any) {
      toast({ title: "Error al guardar", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const docLabel = form.documentType === "cedula" ? "Cédula" : form.documentType === "passport" ? "Pasaporte" : "Documento";

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ duration: 0.18 }}
        className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm z-10 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="font-bold text-base leading-tight">{passenger.name}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Datos del pasajero</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {!editing && (
              <button
                onClick={() => setEditing(true)}
                className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                title="Editar"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            <button onClick={onClose} className="p-2 rounded-xl hover:bg-muted text-muted-foreground transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {!editing ? (
            /* VIEW MODE */
            <div className="space-y-3">
              {/* Document */}
              <div className="flex items-start gap-3">
                <FileText className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground">{docLabel}</p>
                  <p className="text-sm font-semibold">{passenger.documentNumber || <span className="text-muted-foreground italic">No registrado</span>}</p>
                </div>
              </div>

              {/* Birth date */}
              <div className="flex items-start gap-3">
                <CalIcon className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground">Fecha de nacimiento</p>
                  <p className="text-sm font-semibold">{passenger.birthDate || <span className="text-muted-foreground italic">No registrada</span>}</p>
                </div>
              </div>

              {/* Phone */}
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground">Teléfono</p>
                  <p className="text-sm font-semibold">{passenger.phone || <span className="text-muted-foreground italic">No registrado</span>}</p>
                </div>
              </div>

              {/* Emergency */}
              <div className="flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground">Contacto de emergencia</p>
                  {passenger.emergencyContact ? (
                    <>
                      <p className="text-sm font-semibold">{passenger.emergencyContact}</p>
                      {passenger.emergencyPhone && <p className="text-xs text-muted-foreground mt-0.5">{passenger.emergencyPhone}</p>}
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No registrado</p>
                  )}
                </div>
              </div>

              {(!passenger.documentNumber || !passenger.birthDate || !passenger.emergencyContact) && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2 text-xs text-amber-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Información incompleta para el seguro. Presiona editar para completar.
                </div>
              )}
            </div>
          ) : (
            /* EDIT MODE */
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Nombre completo *</label>
                <input
                  value={form.name}
                  onChange={e => set("name", e.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  placeholder="Nombre completo"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Tipo doc.</label>
                  <select
                    value={form.documentType}
                    onChange={e => set("documentType", e.target.value)}
                    className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="cedula">Cédula</option>
                    <option value="passport">Pasaporte</option>
                    <option value="other">Otro</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Número</label>
                  <input
                    value={form.documentNumber}
                    onChange={e => set("documentNumber", e.target.value)}
                    className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30"
                    placeholder="Número"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Fecha de nac.</label>
                  <input
                    type="date"
                    value={form.birthDate}
                    onChange={e => set("birthDate", e.target.value)}
                    className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Teléfono</label>
                  <input
                    value={form.phone}
                    onChange={e => set("phone", e.target.value)}
                    className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30"
                    placeholder="Teléfono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Contacto de emergencia</label>
                <input
                  value={form.emergencyContact}
                  onChange={e => set("emergencyContact", e.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Nombre del contacto"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Teléfono de emergencia</label>
                <input
                  value={form.emergencyPhone}
                  onChange={e => set("emergencyPhone", e.target.value)}
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Teléfono"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {editing && (
          <div className="flex gap-2 px-5 pb-5">
            <button
              onClick={() => { setEditing(false); setForm({ name: passenger.name || "", documentType: passenger.documentType || "cedula", documentNumber: passenger.documentNumber || "", birthDate: passenger.birthDate || "", phone: passenger.phone || "", emergencyContact: passenger.emergencyContact || "", emergencyPhone: passenger.emergencyPhone || "" }); }}
              className="flex-1 py-2.5 border border-border rounded-xl text-sm font-semibold hover:bg-muted transition-colors"
              disabled={saving}
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}

function AnimatePresencePanel({ reservation: initRes, onClose, routes, motos, onRefresh }: any) {
  const queryClient = useQueryClient();
  const [reservation, setReservation] = useState<any>(initRes);
  const [activeTab, setActiveTab] = useState<"info" | "passengers" | "payments" | "notes">("info");
  const [showPayModal, setShowPayModal] = useState(false);
  const [payments, setPayments] = useState<any[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [passengers, setPassengers] = useState<any[]>([]);
  const [loadingPassengers, setLoadingPassengers] = useState(false);
  const [packages, setPackages] = useState<any[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [pendingForms, setPendingForms] = useState<Record<number, any>>({});
  const [savingPassenger, setSavingPassenger] = useState<number | null>(null);
  const [selectedPassenger, setSelectedPassenger] = useState<any | null>(null);
  const updateMut = useUpdateReservation();

  // Sync when parent reservation changes (e.g. clicking a different chip)
  useEffect(() => {
    setReservation(initRes);
    setActiveTab("info");
    setPassengers([]);
    setPackages([]);
    setPendingForms({});
  }, [initRes?.id]);

  // Fetch packages on mount and when reservation changes
  useEffect(() => {
    if (!initRes?.id) return;
    setLoadingPackages(true);
    authFetch(`/api/reservations/${initRes.id}/paquetes`)
      .then((data: any) => setPackages(Array.isArray(data) ? data : []))
      .catch(() => setPackages([]))
      .finally(() => setLoadingPackages(false));
  }, [initRes?.id]);

  // Fetch payment history when Payments tab is active
  useEffect(() => {
    if (activeTab === "payments" && reservation?.id) {
      setLoadingPayments(true);
      authFetch(`/api/reservations/${reservation.id}/payments`)
        .then((data: any) => setPayments(Array.isArray(data) ? data : []))
        .finally(() => setLoadingPayments(false));
    }
  }, [activeTab, reservation?.id]);

  // Fetch passengers when passengers tab is active
  const refreshPassengers = () => {
    if (!reservation?.id) return;
    setLoadingPassengers(true);
    authFetch(`/api/reservations/${reservation.id}/passengers`)
      .then((data: any) => {
        const list = Array.isArray(data) ? data : [];
        setPassengers(list);
        // Auto-open forms for each missing slot; pre-fill slot 0 with titular data
        const total = reservation.numPassengers || 0;
        const missing = total - list.length;
        const forms: Record<number, any> = {};
        for (let i = 0; i < missing; i++) {
          const isFirstAndEmpty = i === 0 && list.length === 0;
          forms[i] = {
            name: isFirstAndEmpty ? (reservation.clientName || "") : "",
            documentType: "cedula",
            documentNumber: "",
            birthDate: "",
            phone: isFirstAndEmpty ? (reservation.clientPhone || "") : "",
            emergencyContact: "",
            emergencyPhone: "",
          };
        }
        setPendingForms(forms);
      })
      .finally(() => setLoadingPassengers(false));
  };

  useEffect(() => {
    if (activeTab === "passengers") refreshPassengers();
  }, [activeTab, reservation?.id]);

  if (!reservation) return null;

  const route = routes.find((r: any) => r.id === reservation.tourRouteId);
  const moto = motos.find((m: any) => m.id === reservation.motoId);
  const totalPrice = reservation.totalPrice || 0;
  const paidAmount = reservation.paidAmount || 0;
  const pending = totalPrice - paidAmount;
  const packageTotal = packages.reduce((s, p) => s + Number(p.totalPrice || 0), 0);
  const grandTotal = totalPrice + packageTotal;
  const payLabel = paymentStatusLabel(totalPrice, paidAmount, reservation.status);

  const handleCancel = async () => {
    if (!confirm("¿Cancelar esta reserva?")) return;
    try {
      await updateMut.mutateAsync({ id: reservation.id, data: { status: "cancelled" } });
      queryClient.invalidateQueries({ queryKey: ["/api/reservations"] });
      toast({ title: "Reserva cancelada" });
      onRefresh();
      onClose();
    } catch {
      toast({ title: "Error al cancelar", variant: "destructive" });
    }
  };

  const numPassengers = reservation.numPassengers || 0;
  const registeredCount = passengers.length;
  const missingCount = Math.max(0, numPassengers - registeredCount);

  const handleSavePassenger = async (idx: number) => {
    const form = pendingForms[idx];
    if (!form?.name?.trim()) { toast({ title: "El nombre es obligatorio", variant: "destructive" }); return; }
    setSavingPassenger(idx);
    try {
      await authFetch(`/api/reservations/${reservation.id}/passengers`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      toast({ title: "Pasajero guardado" });
      refreshPassengers();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSavingPassenger(null);
    }
  };

  const handleRemovePassenger = async (pid: number, name: string) => {
    if (!confirm(`¿Eliminar a ${name}?`)) return;
    try {
      await authFetch(`/api/reservations/${reservation.id}/passengers/${pid}`, { method: "DELETE" });
      toast({ title: "Pasajero eliminado" });
      refreshPassengers();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const setFormField = (idx: number, key: string, value: string) => {
    setPendingForms(prev => ({ ...prev, [idx]: { ...prev[idx], [key]: value } }));
  };

  const TABS = [
    { id: "info",       label: "Info del Tour", icon: Info },
    { id: "passengers", label: "Pasajeros", icon: ShieldCheck, badge: missingCount > 0 && !loadingPassengers && activeTab !== "passengers" ? missingCount : null },
    { id: "payments",   label: "Pagos", icon: Receipt },
    { id: "notes",      label: "Notas", icon: StickyNote },
  ];

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 26, stiffness: 220 }}
        className="fixed right-0 top-0 bottom-0 z-50 flex flex-col bg-background shadow-2xl"
        style={{ width: "min(860px, 95vw)" }}
      >
        {/* ── Top header ─────────────────────────────────────────────── */}
        <div className="shrink-0 border-b border-border bg-card">
          {/* Row 1: back + client name + status + cancel */}
          <div className="flex items-center gap-3 px-5 py-3">
            <button onClick={onClose} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground transition-colors">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-bold text-lg leading-tight">{reservation.clientName}</span>
                <span className={cn("px-2.5 py-0.5 rounded-full text-xs font-semibold", payLabel.cls)}>
                  {payLabel.label}
                </span>
                <span className={cn("px-2.5 py-0.5 rounded-full text-xs font-medium", STATUS_BADGE[reservation.status])}>
                  {STATUS_LABEL[reservation.status] || reservation.status}
                </span>
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">{reservation.reservationCode}</div>
            </div>
            {reservation.status !== "cancelled" && (
              <button
                onClick={handleCancel}
                className="flex items-center gap-1.5 px-3 py-2 bg-red-500 text-white text-xs font-semibold rounded-lg hover:bg-red-600 transition-colors shrink-0"
              >
                <XCircle className="w-3.5 h-3.5" />
                Cancelar reserva
              </button>
            )}
          </div>
        </div>

        {/* ── Body: tabs sidebar + content + right panel ──────────────── */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left tabs sidebar */}
          <div className="w-44 shrink-0 border-r border-border bg-card/50 py-2">
            {TABS.map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-all text-left",
                    activeTab === tab.id
                      ? "text-primary bg-primary/10 border-r-2 border-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="flex-1">{tab.label}</span>
                  {(tab as any).badge && (
                    <span className="w-5 h-5 bg-amber-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shrink-0">
                      {(tab as any).badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* Info tab */}
            {activeTab === "info" && (
              <div className="space-y-5 max-w-xl">
                {/* Client */}
                <section>
                  <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Cliente</h3>
                  <div className="bg-card border border-border rounded-xl p-4 space-y-2">
                    <div className="font-bold text-base">{reservation.clientName}</div>
                    {reservation.clientPhone && (
                      <div className="text-sm text-muted-foreground flex items-center gap-2">
                        <span className="text-muted-foreground/60">📞</span> {reservation.clientPhone}
                      </div>
                    )}
                    {reservation.clientEmail && (
                      <div className="text-sm text-muted-foreground flex items-center gap-2">
                        <span className="text-muted-foreground/60">✉️</span> {reservation.clientEmail}
                      </div>
                    )}
                  </div>
                </section>

                {/* Tour */}
                <section>
                  <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Tour</h3>
                  <div className="bg-card border border-border rounded-xl p-4 space-y-3">
                    <div className="font-bold text-base">{route?.name || `Ruta #${reservation.tourRouteId}`}</div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <CalIcon className="w-4 h-4 text-primary/60" />
                        <span>{reservation.date}</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Clock className="w-4 h-4 text-primary/60" />
                        <span>{reservation.startTime} – {reservation.endTime}</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Users className="w-4 h-4 text-primary/60" />
                        <span>{reservation.numPassengers} pasajero{reservation.numPassengers !== 1 ? "s" : ""}</span>
                      </div>
                      {route && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="w-4 h-4 text-primary/60" />
                          <span>{Math.floor(route.durationMinutes / 60)}h {route.durationMinutes % 60 > 0 ? `${route.durationMinutes % 60}min` : ""}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Moto */}
                {moto && (
                  <section>
                    <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Cuatrimoto</h3>
                    <div className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
                      <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                        <BikeIcon className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <div className="font-bold">{moto.name}</div>
                        <div className="text-sm text-muted-foreground">{moto.brand} {moto.model} {moto.year && `· ${moto.year}`}</div>
                      </div>
                    </div>
                  </section>
                )}

                {/* Alliance */}
                {reservation.alliance && (
                  <section>
                    <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Alianza / Hotel</h3>
                    <div className="bg-card border border-border rounded-xl p-4 space-y-1">
                      <div className="font-bold">{reservation.alliance.name}</div>
                      <div className="text-sm text-muted-foreground">{reservation.alliance.commissionPercent}% de comisión</div>
                      {reservation.commissionAmount > 0 && (
                        <div className="text-sm text-amber-600 font-medium">Comisión: {formatCurrency(reservation.commissionAmount)}</div>
                      )}
                    </div>
                  </section>
                )}

                {/* Packages */}
                {(packages.length > 0 || loadingPackages) && (
                  <section>
                    <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-2">
                      <Package className="w-3.5 h-3.5 text-violet-500" /> Paquetes incluidos
                    </h3>
                    {loadingPackages ? (
                      <div className="text-sm text-muted-foreground py-2">Cargando...</div>
                    ) : (
                      <div className="bg-card border border-border rounded-xl divide-y divide-border">
                        {packages.map(pkg => (
                          <div key={pkg.id} className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-semibold text-sm">{pkg.paquete?.name || "Paquete"}</div>
                              <div className="text-xs text-muted-foreground">
                                {pkg.numPersons} persona{pkg.numPersons !== 1 ? "s" : ""} × {formatCurrency(Number(pkg.pricePerPerson))}
                              </div>
                              {pkg.paquete?.providerName && (
                                <div className="text-xs text-muted-foreground">Proveedor: {pkg.paquete.providerName}</div>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-bold text-sm">{formatCurrency(Number(pkg.totalPrice))}</div>
                              <div className="text-xs text-violet-600">Tu comisión: {formatCurrency(Number(pkg.commissionAmount))}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Resumen de cobro al cliente */}
                <section>
                  <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Resumen de cobro</h3>
                  <div className="bg-card border border-border rounded-xl p-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Tour</span>
                      <span className="font-semibold">{formatCurrency(totalPrice)}</span>
                    </div>
                    {packageTotal > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Paquetes</span>
                        <span className="font-semibold">{formatCurrency(packageTotal)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-border pt-2">
                      <span className="font-bold">Total al cliente</span>
                      <span className="font-bold text-primary text-base">{formatCurrency(grandTotal)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Ya abonado (tour)</span>
                      <span className="text-emerald-600 font-medium">{formatCurrency(paidAmount)}</span>
                    </div>
                    {pending > 0 && (
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-muted-foreground">Saldo pendiente tour</span>
                        <span className="text-amber-600">{formatCurrency(pending)}</span>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* Passengers tab */}
            {activeTab === "passengers" && (
              <div className="space-y-4 max-w-xl">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-500" /> Pasajeros / Seguro de Salud
                  </h3>
                  <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                    {registeredCount} de {numPassengers} registrado{numPassengers !== 1 ? "s" : ""}
                  </span>
                </div>

                {loadingPassengers ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">Cargando...</div>
                ) : (
                  <>
                    {/* Already registered passengers */}
                    {passengers.map((p: any) => {
                      const incomplete = !p.documentNumber || !p.birthDate || !p.emergencyContact;
                      return (
                        <div
                          key={p.id}
                          onClick={() => setSelectedPassenger(p)}
                          className="bg-card border border-border rounded-xl p-4 flex items-start justify-between gap-3 cursor-pointer hover:border-primary/40 hover:shadow-sm transition-all group"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5", incomplete ? "bg-amber-100" : "bg-emerald-100")}>
                              {incomplete
                                ? <AlertCircle className="w-4 h-4 text-amber-500" />
                                : <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              }
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-sm">{p.name}</p>
                              {p.documentNumber
                                ? <p className="text-xs text-muted-foreground">{p.documentType === "cedula" ? "Cédula" : p.documentType === "passport" ? "Pasaporte" : "Doc"}: {p.documentNumber}</p>
                                : <p className="text-xs text-amber-500">Sin documento</p>
                              }
                              {p.birthDate && <p className="text-xs text-muted-foreground">Nac: {p.birthDate}</p>}
                              {p.emergencyContact && (
                                <p className="text-xs text-muted-foreground">🚨 {p.emergencyContact}{p.emergencyPhone ? ` · ${p.emergencyPhone}` : ""}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity mr-1">Ver</span>
                            <button
                              onClick={e => { e.stopPropagation(); handleRemovePassenger(p.id, p.name); }}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-muted-foreground hover:text-rose-500 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Pending forms for missing passengers */}
                    {Object.keys(pendingForms).map(idxStr => {
                      const idx = parseInt(idxStr);
                      const form = pendingForms[idx];
                      const slotNum = registeredCount + idx + 1;
                      return (
                        <div key={idx} className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
                          <p className="text-sm font-semibold text-blue-800 flex items-center gap-2">
                            <UserPlus className="w-4 h-4" />
                            Pasajero {slotNum} de {numPassengers}
                            {missingCount > 0 && <span className="text-xs font-normal text-blue-600">— datos para seguro</span>}
                          </p>
                          <div className="space-y-2">
                            <input
                              value={form.name}
                              onChange={e => setFormField(idx, "name", e.target.value)}
                              placeholder="Nombre completo *"
                              className="w-full px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-200"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <select
                                value={form.documentType}
                                onChange={e => setFormField(idx, "documentType", e.target.value)}
                                className="w-full px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm outline-none"
                              >
                                <option value="cedula">Cédula</option>
                                <option value="passport">Pasaporte</option>
                                <option value="otro">Otro</option>
                              </select>
                              <input
                                value={form.documentNumber}
                                onChange={e => setFormField(idx, "documentNumber", e.target.value)}
                                placeholder="Nº documento"
                                className="w-full px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-xs text-muted-foreground block mb-0.5">Fecha de nacimiento</label>
                                <input
                                  type="date"
                                  value={form.birthDate}
                                  onChange={e => setFormField(idx, "birthDate", e.target.value)}
                                  className="w-full px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm outline-none"
                                />
                              </div>
                              <div>
                                <label className="text-xs text-muted-foreground block mb-0.5">Teléfono</label>
                                <input
                                  value={form.phone}
                                  onChange={e => setFormField(idx, "phone", e.target.value)}
                                  placeholder="Cel. pasajero"
                                  className="w-full px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm outline-none"
                                />
                              </div>
                            </div>
                            <input
                              value={form.emergencyContact}
                              onChange={e => setFormField(idx, "emergencyContact", e.target.value)}
                              placeholder="Contacto de emergencia (nombre)"
                              className="w-full px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm outline-none"
                            />
                            <input
                              value={form.emergencyPhone}
                              onChange={e => setFormField(idx, "emergencyPhone", e.target.value)}
                              placeholder="Teléfono de emergencia"
                              className="w-full px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm outline-none"
                            />
                          </div>
                          <button
                            onClick={() => handleSavePassenger(idx)}
                            disabled={savingPassenger === idx || !form.name?.trim()}
                            className="w-full py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
                          >
                            {savingPassenger === idx ? "Guardando..." : "Guardar pasajero"}
                          </button>
                        </div>
                      );
                    })}

                    {/* Add extra passenger button (beyond numPassengers) */}
                    {missingCount === 0 && (
                      <button
                        onClick={() => {
                          const nextIdx = Object.keys(pendingForms).length;
                          setPendingForms(prev => ({ ...prev, [nextIdx]: { name: "", documentType: "cedula", documentNumber: "", birthDate: "", phone: "", emergencyContact: "", emergencyPhone: "" } }));
                        }}
                        className="w-full py-2 border-2 border-dashed border-border rounded-xl text-sm text-muted-foreground hover:border-primary hover:text-primary transition-colors flex items-center justify-center gap-2"
                      >
                        <UserPlus className="w-4 h-4" /> Agregar pasajero adicional
                      </button>
                    )}

                    {numPassengers === 0 && passengers.length === 0 && Object.keys(pendingForms).length === 0 && (
                      <div className="text-center py-10">
                        <ShieldCheck className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                        <p className="text-muted-foreground text-sm">Esta reserva no tiene pasajeros asignados</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Payments tab */}
            {activeTab === "payments" && (
              <div className="space-y-4 max-w-xl">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Historial de pagos</h3>
                {loadingPayments ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">Cargando...</div>
                ) : payments.length === 0 ? (
                  <div className="text-center py-12">
                    <Receipt className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground text-sm">No hay pagos registrados</p>
                  </div>
                ) : (
                  <div className="bg-card border border-border rounded-xl overflow-hidden">
                    {payments.map((p: any, i: number) => (
                      <div key={p.id} className={cn("flex items-center gap-4 px-4 py-3", i > 0 && "border-t border-border")}>
                        <div className="w-9 h-9 bg-emerald-100 dark:bg-emerald-950/30 rounded-xl flex items-center justify-center shrink-0">
                          <Receipt className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-sm">{formatCurrency(p.amount)}</div>
                          <div className="text-xs text-muted-foreground truncate">
                            {p.paymentMethod?.name || "Efectivo"} · {new Date(p.createdAt).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" })}
                          </div>
                          {p.description && <div className="text-xs text-muted-foreground truncate">{p.description}</div>}
                        </div>
                        <span className="text-xs px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full font-medium shrink-0">Ingreso</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Notes tab */}
            {activeTab === "notes" && (
              <div className="space-y-4 max-w-xl">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Notas de la reserva</h3>
                {reservation.notes ? (
                  <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 text-sm leading-relaxed">
                    {reservation.notes}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <StickyNote className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground text-sm">Sin notas registradas</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right financial panel */}
          <div className="w-64 shrink-0 border-l border-border bg-card/60 flex flex-col">
            <div className="flex-1 p-5 space-y-0">
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">Cargos totales</div>

              <div className="space-y-3">
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="text-sm text-muted-foreground">TOUR:</span>
                  <span className="text-sm font-bold">{formatCurrency(totalPrice)}</span>
                </div>
                {reservation.commissionAmount > 0 && (
                  <div className="flex justify-between items-center py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">COMISIÓN:</span>
                    <span className="text-sm text-amber-600 font-semibold">{formatCurrency(reservation.commissionAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="text-sm font-bold text-foreground">TOTAL:</span>
                  <span className="text-sm font-bold text-red-500">{formatCurrency(totalPrice)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="text-sm text-muted-foreground">Pagado:</span>
                  <span className="text-sm font-bold text-emerald-600">{formatCurrency(paidAmount)}</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm font-semibold">PENDIENTE:</span>
                  <span className={cn("text-sm font-bold", pending > 0 ? "text-red-500" : "text-emerald-600")}>
                    {formatCurrency(Math.max(0, pending))}
                  </span>
                </div>
              </div>
            </div>

            {/* REGISTRAR PAGO button */}
            {reservation.status !== "cancelled" && reservation.status !== "completed" && (
              <div className="p-4 border-t border-border">
                <button
                  onClick={() => setShowPayModal(true)}
                  className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm rounded-xl transition-colors shadow-sm"
                >
                  REGISTRAR PAGO
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* Passenger detail / edit modal */}
      <AnimatePresence>
        {selectedPassenger && (
          <PassengerModal
            passenger={selectedPassenger}
            reservationId={reservation.id}
            onClose={() => setSelectedPassenger(null)}
            onUpdated={(updated) => {
              setPassengers(prev => prev.map(p => p.id === updated.id ? updated : p));
              setSelectedPassenger(updated);
            }}
          />
        )}
      </AnimatePresence>

      {/* Payment modal */}
      <AnimatePresence>
        {showPayModal && (
          <PaymentModal
            reservationId={reservation.id}
            reservationCode={reservation.reservationCode}
            totalPrice={totalPrice}
            paidAmount={paidAmount}
            packages={packages}
            onClose={() => setShowPayModal(false)}
            onSuccess={(updated) => {
              setReservation(updated);
              setShowPayModal(false);
              setActiveTab("payments");
              onRefresh();
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
