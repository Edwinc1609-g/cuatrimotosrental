import { useState } from "react";
import { useListReservations, useListMotos, useListTourRoutes } from "@workspace/api-client-react";
import { 
  format, addDays, subDays,
  eachDayOfInterval, isSameDay, isToday, parseISO, addWeeks, subWeeks
} from "date-fns";
import { es } from "date-fns/locale";
import { 
  ChevronLeft, ChevronRight, ChevronFirst, ChevronLast,
  CalendarDays, RefreshCw, Plus, Search, Map as MapIcon
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "wouter";
import { AnimatePresence, motion } from "framer-motion";

const STATUS_COLORS: Record<string, string> = {
  pending:   "bg-amber-400 text-white",
  confirmed: "bg-blue-500 text-white",
  completed: "bg-emerald-500 text-white",
  cancelled: "bg-red-400 text-white line-through opacity-60",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pen", confirmed: "Con", completed: "Com", cancelled: "Can"
};

export default function CalendarPage() {
  const [anchorDate, setAnchorDate] = useState(new Date());
  const [view, setView] = useState<"7" | "14" | "30">("14");
  const [search, setSearch] = useState("");
  const [selectedReservation, setSelectedReservation] = useState<any>(null);

  const numDays = parseInt(view);
  const startDate = anchorDate;
  const endDate = addDays(startDate, numDays - 1);

  const days = eachDayOfInterval({ start: startDate, end: endDate });

  const { data: reservations, isLoading: loadingRes, refetch } = useListReservations({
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
      <div className="flex items-center gap-3 px-6 py-3 border-b border-border bg-background shrink-0 flex-wrap">
        {/* Title */}
        <div className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-primary" />
          <h1 className="font-bold text-lg text-foreground">Calendario</h1>
        </div>

        <div className="flex-1" />

        {/* Search */}
        <div className="relative">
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
        <div className="flex items-center border border-border rounded-lg overflow-hidden text-sm">
          {(["7", "14", "30"] as const).map(v => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={cn(
                "px-3 py-1.5 font-medium transition-colors",
                view === v ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"
              )}
            >
              {v} días
            </button>
          ))}
        </div>

        {/* Nav */}
        <div className="flex items-center border border-border rounded-lg overflow-hidden">
          <button onClick={goPrevWeek} className="px-2 py-1.5 border-r border-border hover:bg-muted transition-colors" title="Semana anterior">
            <ChevronFirst className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          <button onClick={goPrev} className="px-2 py-1.5 border-r border-border hover:bg-muted transition-colors" title="Período anterior">
            <ChevronLeft className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          <button onClick={goToday} className="px-3 py-1.5 text-xs font-semibold border-r border-border hover:bg-muted transition-colors text-primary">
            Hoy
          </button>
          <button onClick={goNext} className="px-2 py-1.5 border-r border-border hover:bg-muted transition-colors" title="Período siguiente">
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          <button onClick={goNextWeek} className="px-2 py-1.5 hover:bg-muted transition-colors" title="Semana siguiente">
            <ChevronLast className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
        </div>

        <button onClick={() => refetch()} className="p-1.5 border border-border rounded-lg hover:bg-muted transition-colors" title="Actualizar">
          <RefreshCw className="w-4 h-4 text-muted-foreground" />
        </button>

        <Link href="/reservations">
          <span className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold cursor-pointer hover:bg-primary/90 transition-colors">
            <Plus className="w-3.5 h-3.5" /> Nueva reserva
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
                    {cellReservations.map(res => {
                      const moto = res.motoId ? getMotoForReservation(res.motoId) : null;
                      const colorClass = STATUS_COLORS[res.status] || "bg-gray-400 text-white";
                      return (
                        <button
                          key={res.id}
                          onClick={() => setSelectedReservation(res)}
                          className={cn(
                            "w-full text-left rounded px-1.5 py-1 text-[10px] font-semibold leading-tight transition-opacity hover:opacity-80",
                            colorClass
                          )}
                          title={`${res.clientName} — ${res.startTime}${moto ? ` · ${moto.name}` : ""}`}
                        >
                          <div className="truncate font-bold">{res.clientName.split(" ")[0]}</div>
                          <div className="truncate opacity-90">{res.startTime}</div>
                          {moto && <div className="truncate opacity-80 text-[9px]">{moto.name}</div>}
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

      {/* ── Reservation detail panel ──────────────────────────────── */}
      <AnimatePresencePanel
        reservation={selectedReservation}
        onClose={() => setSelectedReservation(null)}
        routes={routes || []}
        motos={motos || []}
      />
    </div>
  );
}


function AnimatePresencePanel({ reservation, onClose, routes, motos }: any) {
  if (!reservation) return null;

  const route = routes.find((r: any) => r.id === reservation.tourRouteId);
  const moto = motos.find((m: any) => m.id === reservation.motoId);
  const pending = (reservation.totalPrice || 0) - (reservation.paidAmount || 0);
  const statusColor = STATUS_COLORS[reservation.status] || "";
  const statusLabel: Record<string, string> = {
    pending: "Pendiente", confirmed: "Confirmada", completed: "Completada", cancelled: "Cancelada"
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed right-0 top-0 bottom-0 w-96 bg-card border-l border-border z-50 overflow-y-auto shadow-2xl">
        <div className="p-6 space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Código de reserva</div>
              <div className="font-bold text-xl">{reservation.reservationCode}</div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-muted rounded-xl transition-colors text-muted-foreground">
              ✕
            </button>
          </div>

          {/* Status badge */}
          <span className={cn("inline-flex px-3 py-1 rounded-full text-xs font-bold", statusColor)}>
            {statusLabel[reservation.status] || reservation.status}
          </span>

          {/* Client */}
          <div className="bg-muted/30 rounded-xl p-4 space-y-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Cliente</div>
            <div className="font-bold text-base">{reservation.clientName}</div>
            {reservation.clientPhone && <div className="text-sm text-muted-foreground">📞 {reservation.clientPhone}</div>}
            {reservation.clientEmail && <div className="text-sm text-muted-foreground">✉️ {reservation.clientEmail}</div>}
          </div>

          {/* Tour info */}
          <div className="bg-muted/30 rounded-xl p-4 space-y-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Tour</div>
            <div className="font-bold">{route?.name || `Ruta #${reservation.tourRouteId}`}</div>
            <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
              <div>📅 {reservation.date}</div>
              <div>🕐 {reservation.startTime} – {reservation.endTime}</div>
              <div>👥 {reservation.numPassengers} pasajero{reservation.numPassengers !== 1 ? "s" : ""}</div>
              {route && <div>⏱ {Math.floor(route.durationMinutes / 60)}h {route.durationMinutes % 60}min</div>}
            </div>
          </div>

          {/* Moto */}
          {moto && (
            <div className="bg-muted/30 rounded-xl p-4 space-y-1">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Cuatrimoto</div>
              <div className="font-bold">{moto.name}</div>
              <div className="text-sm text-muted-foreground">{moto.brand} {moto.model} {moto.year && `(${moto.year})`}</div>
            </div>
          )}

          {/* Payments */}
          <div className="bg-muted/30 rounded-xl p-4 space-y-3">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Pagos</div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total</span>
                <span className="font-bold">${(reservation.totalPrice || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Pagado</span>
                <span className="font-bold text-emerald-600">${(reservation.paidAmount || 0).toLocaleString()}</span>
              </div>
              {pending > 0 && (
                <div className="flex justify-between text-sm border-t border-border pt-2">
                  <span className="font-semibold">Pendiente</span>
                  <span className="font-bold text-red-500">${pending.toLocaleString()}</span>
                </div>
              )}
              {reservation.commissionAmount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Comisión alianza</span>
                  <span className="text-amber-600">${(reservation.commissionAmount || 0).toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>

          {/* Alliance */}
          {reservation.alliance && (
            <div className="bg-muted/30 rounded-xl p-4 space-y-1">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Alianza</div>
              <div className="font-bold">{reservation.alliance.name}</div>
              <div className="text-sm text-muted-foreground">{reservation.alliance.commissionPercent}% comisión</div>
            </div>
          )}

          {/* Notes */}
          {reservation.notes && (
            <div className="bg-muted/30 rounded-xl p-4 space-y-1">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notas</div>
              <div className="text-sm">{reservation.notes}</div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
