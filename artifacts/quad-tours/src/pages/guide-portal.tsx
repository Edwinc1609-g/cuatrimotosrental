import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Bike,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import { addDays, eachDayOfInterval, format, isToday } from "date-fns";
import { es } from "date-fns/locale";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/auth-fetch";
import { cn } from "@/lib/utils";
import GuideMaintenance from "@/pages/guide-maintenance";

type GuidePassenger = {
  id: number;
  name: string;
  documentType: string;
  documentNumber: string | null;
  birthDate: string | null;
  phone: string | null;
  emergencyContact: string | null;
  emergencyPhone: string | null;
};

type GuideReservation = {
  id: number;
  reservationCode: string;
  clientName: string;
  clientEmail: string | null;
  clientPhone: string | null;
  date: string;
  startTime: string;
  endTime: string;
  numPassengers: number;
  totalPrice: number;
  paidAmount: number;
  pendingAmount: number;
  status: string;
  notes: string | null;
  route: {
    id: number;
    name: string;
    description: string | null;
    durationMinutes: number;
    difficulty: string;
    maxPassengers: number;
  } | null;
  moto: {
    name: string;
    plate: string;
    brand: string;
    model: string;
    year: number | null;
    color: string | null;
    status: string;
    notes: string | null;
  } | null;
  guide: { name: string; email: string } | null;
  alliance: {
    name: string;
    type: string;
    contactName: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    notes: string | null;
  } | null;
  passengers: GuidePassenger[];
};

const DAY_OPTIONS = [7, 14, 30] as const;

function currency(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

function humanDate(date: Date) {
  const value = format(date, "EEEE d 'de' MMMM", { locale: es });
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function reservationStatus(status: string) {
  if (status === "cancelled") return "Cancelada";
  if (status === "completed") return "Finalizada";
  return "Confirmada";
}

function formatTime12(time: string) {
  const match = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!match) return time;
  const hour24 = Number(match[1]);
  const minutes = match[2];
  if (hour24 > 23) return time;
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${minutes} ${period}`;
}

type ReservationGroup = {
  key: string;
  reservations: GuideReservation[];
  routeName: string;
  startTime: string;
};

function groupReservations(reservations: GuideReservation[]): ReservationGroup[] {
  const groups = new Map<string, GuideReservation[]>();
  const soloReservations: GuideReservation[] = [];

  for (const reservation of reservations) {
    const routeId = reservation.route?.id;
    if (!routeId) {
      soloReservations.push(reservation);
      continue;
    }
    const key = `${reservation.date}-${reservation.startTime}-${routeId}`;
    const group = groups.get(key) ?? [];
    group.push(reservation);
    groups.set(key, group);
  }

  const grouped: ReservationGroup[] = [];
  for (const [key, items] of groups) {
    if (items.length === 1) {
      soloReservations.push(items[0]);
      continue;
    }
    grouped.push({
      key,
      reservations: items,
      routeName: items[0].route?.name ?? "Ruta no disponible",
      startTime: items[0].startTime,
    });
  }

  for (const reservation of soloReservations) {
    grouped.push({
      key: `reservation-${reservation.id}`,
      reservations: [reservation],
      routeName: reservation.route?.name ?? "Ruta no disponible",
      startTime: reservation.startTime,
    });
  }

  return grouped.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

function PaymentSummary({ reservation }: { reservation: GuideReservation }) {
  const paidInFull = reservation.pendingAmount <= 0;
  const hasPayment = reservation.paidAmount > 0;
  const label = paidInFull ? "Pagada" : hasPayment ? "Abono" : "Pendiente";

  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
      paidInFull ? "bg-emerald-100 text-emerald-800" :
        hasPayment ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800"
    )}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

function GuideLogin() {
  const { login } = useAuth();
  const [companyCode, setCompanyCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(companyCode.trim(), email.trim(), password, "guide");
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "No se pudo iniciar sesión.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-8 text-slate-900">
      <section className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="bg-gradient-to-br from-orange-500 to-amber-500 px-7 py-8 text-white">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
            <CalendarDays className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-50">QuadTours</p>
          <h1 className="mt-1 text-2xl font-bold">Portal de guías</h1>
          <p className="mt-2 text-sm text-orange-50">Consulta tu agenda y registra el mantenimiento de las cuatrimotos.</p>
        </div>

        <form onSubmit={submit} className="space-y-4 p-6 sm:p-7">
          {error && (
            <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Código de empresa</span>
            <input
              autoComplete="organization"
              required
              value={companyCode}
              onChange={event => setCompanyCode(event.target.value.toUpperCase())}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
              placeholder="Ej. MIEMPRESA"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Correo electrónico</span>
            <input
              autoComplete="username"
              type="email"
              required
              value={email}
              onChange={event => setEmail(event.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
              placeholder="guia@empresa.com"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Contraseña</span>
            <input
              autoComplete="current-password"
              type="password"
              required
              value={password}
              onChange={event => setPassword(event.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
              placeholder="Tu contraseña"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-3 font-semibold text-white transition hover:bg-orange-600 disabled:cursor-wait disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {loading ? "Validando..." : "Entrar al portal"}
          </button>
          <p className="text-center text-xs text-slate-500">Acceso exclusivo para cuentas con rol Guía.</p>
        </form>
      </section>
    </main>
  );
}

function AccessDenied() {
  const { logout } = useAuth();
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-lg">
        <ShieldCheck className="mx-auto h-10 w-10 text-orange-500" />
        <h1 className="mt-4 text-xl font-bold text-slate-900">Portal exclusivo para guías</h1>
        <p className="mt-2 text-sm text-slate-600">Cierra esta sesión e ingresa con una cuenta cuyo rol sea Guía.</p>
        <button onClick={logout} className="mt-6 min-h-11 rounded-xl bg-orange-500 px-5 py-2.5 font-semibold text-white hover:bg-orange-600">
          Cerrar sesión
        </button>
      </section>
    </main>
  );
}

function ReservationDetails({ reservation }: { reservation: GuideReservation }) {
  const passengerCount = reservation.passengers.length;
  const status = reservationStatus(reservation.status);

  return (
    <details className="group rounded-2xl border border-slate-200 bg-white shadow-sm">
      <summary className="flex min-h-20 cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden sm:px-5">
        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-orange-50 text-orange-700">
          <span className="text-lg font-bold leading-none">{formatTime12(reservation.startTime)}</span>
          <span className="mt-1 text-[10px] font-medium leading-none">INICIO</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-bold text-slate-900">{reservation.clientName}</h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">{reservation.reservationCode}</span>
          </div>
          <p className="mt-1 truncate text-sm text-slate-600">{reservation.route?.name ?? "Ruta no disponible"}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={cn(
              "rounded-full px-2.5 py-1 text-xs font-semibold",
              reservation.status === "cancelled" ? "bg-rose-100 text-rose-800" :
                reservation.status === "completed" ? "bg-slate-100 text-slate-700" : "bg-emerald-100 text-emerald-800"
            )}>{status}</span>
            <PaymentSummary reservation={reservation} />
          </div>
        </div>
        <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>

      <div className="space-y-5 border-t border-slate-100 px-4 py-5 sm:px-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-2.5 text-sm">
            <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
            <div><p className="font-semibold text-slate-800">Horario</p><p className="text-slate-600">{formatTime12(reservation.startTime)} – {formatTime12(reservation.endTime)}</p></div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
            <div><p className="font-semibold text-slate-800">Pasajeros</p><p className="text-slate-600">{reservation.numPassengers}{passengerCount > 0 ? ` (${passengerCount} registrados)` : ""}</p></div>
          </div>
          {reservation.clientPhone && (
            <div className="flex items-start gap-2.5 text-sm">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
              <div><p className="font-semibold text-slate-800">Teléfono del titular</p><a className="text-blue-700 underline" href={`tel:${reservation.clientPhone}`}>{reservation.clientPhone}</a></div>
            </div>
          )}
          {reservation.clientEmail && (
            <div className="flex items-start gap-2.5 text-sm">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
              <div><p className="font-semibold text-slate-800">Correo del titular</p><a className="break-all text-blue-700 underline" href={`mailto:${reservation.clientEmail}`}>{reservation.clientEmail}</a></div>
            </div>
          )}
          {reservation.moto && (
            <div className="flex items-start gap-2.5 text-sm">
              <Bike className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
              <div><p className="font-semibold text-slate-800">Vehículo</p><p className="text-slate-600">{reservation.moto.name} · {reservation.moto.brand} {reservation.moto.model} · {reservation.moto.plate}{reservation.moto.year ? ` · ${reservation.moto.year}` : ""}{reservation.moto.color ? ` · ${reservation.moto.color}` : ""} · {reservation.moto.status}</p></div>
            </div>
          )}
          {reservation.guide && (
            <div className="flex items-start gap-2.5 text-sm">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
              <div><p className="font-semibold text-slate-800">Guía asignado</p><p className="text-slate-600">{reservation.guide.name}</p><a className="break-all text-blue-700 underline" href={`mailto:${reservation.guide.email}`}>{reservation.guide.email}</a></div>
            </div>
          )}
          {reservation.alliance && (
            <div className="flex items-start gap-2.5 text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
              <div>
                <p className="font-semibold text-slate-800">Alianza</p>
                <p className="text-slate-600">{reservation.alliance.name} · {reservation.alliance.type}</p>
                {reservation.alliance.contactName && <p className="text-slate-600">Contacto: {reservation.alliance.contactName}</p>}
                {reservation.alliance.contactPhone && <a className="block text-blue-700 underline" href={`tel:${reservation.alliance.contactPhone}`}>{reservation.alliance.contactPhone}</a>}
                {reservation.alliance.contactEmail && <a className="block break-all text-blue-700 underline" href={`mailto:${reservation.alliance.contactEmail}`}>{reservation.alliance.contactEmail}</a>}
                {reservation.alliance.notes && <p className="mt-1 whitespace-pre-wrap text-slate-600">{reservation.alliance.notes}</p>}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <MapPin className="h-4 w-4 text-orange-500" />
            {reservation.route?.name ?? "Información de ruta"}
          </div>
          {reservation.route?.description && <p className="mt-2 text-sm text-slate-600">{reservation.route.description}</p>}
          {reservation.route && <p className="mt-2 text-xs text-slate-500">Duración aproximada: {reservation.route.durationMinutes} min · Dificultad: {reservation.route.difficulty} · Máximo: {reservation.route.maxPassengers} pasajeros</p>}
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center sm:p-4">
          <div><p className="text-[11px] text-slate-500 sm:text-xs">Total</p><p className="mt-1 text-xs font-bold text-slate-900 sm:text-sm">{currency(reservation.totalPrice)}</p></div>
          <div><p className="text-[11px] text-slate-500 sm:text-xs">Abonado</p><p className="mt-1 text-xs font-bold text-emerald-700 sm:text-sm">{currency(reservation.paidAmount)}</p></div>
          <div><p className="text-[11px] text-slate-500 sm:text-xs">Pendiente</p><p className="mt-1 text-xs font-bold text-rose-700 sm:text-sm">{currency(reservation.pendingAmount)}</p></div>
        </div>

        {reservation.notes && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div><p className="font-semibold text-amber-900">Notas de la reserva</p><p className="mt-1 whitespace-pre-wrap text-amber-900">{reservation.notes}</p></div>
          </div>
        )}

        {reservation.moto?.notes && (
          <p className="text-sm text-slate-600"><span className="font-semibold text-slate-800">Notas del vehículo:</span> {reservation.moto.notes}</p>
        )}

        {reservation.passengers.length > 0 && (
          <section>
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <Users className="h-4 w-4 text-orange-500" /> Pasajeros y contactos
            </h4>
            <div className="space-y-3">
              {reservation.passengers.map(passenger => (
                <div key={passenger.id} className="rounded-xl border border-slate-200 p-3 sm:p-4">
                  <p className="font-semibold text-slate-900">{passenger.name}</p>
                  <div className="mt-2 grid gap-1.5 text-xs text-slate-600 sm:grid-cols-2 sm:text-sm">
                    <p>Documento: {passenger.documentType} {passenger.documentNumber || "—"}</p>
                    <p>Fecha de nacimiento: {passenger.birthDate || "—"}</p>
                    <p>Teléfono: {passenger.phone || "—"}</p>
                    <p>Contacto de emergencia: {passenger.emergencyContact || "—"}</p>
                    <p className="sm:col-span-2">Teléfono de emergencia: {passenger.emergencyPhone || "—"}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </details>
  );
}

function ReservationGroupDetails({ group }: { group: ReservationGroup }) {
  const passengerCount = group.reservations.reduce((sum, reservation) => sum + reservation.numPassengers, 0);
  const motoCount = new Set(
    group.reservations.map(reservation => reservation.moto?.plate).filter(Boolean),
  ).size;

  return (
    <details className="group rounded-2xl border border-orange-200 bg-orange-50/60 shadow-sm">
      <summary className="flex min-h-20 cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden sm:px-5">
        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-orange-500 text-white">
          <span className="text-lg font-bold leading-none">{formatTime12(group.startTime)}</span>
          <span className="mt-1 text-[10px] font-medium leading-none">INICIO</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-slate-900">Reserva de grupo</h3>
            <span className="rounded-full bg-orange-100 px-2.5 py-1 text-xs font-bold text-orange-800">
              {group.reservations.length} reservas
            </span>
          </div>
          <p className="mt-1 truncate text-sm font-semibold text-slate-700">{group.routeName}</p>
          <p className="mt-1 text-xs text-slate-600">
            {passengerCount} pasajeros · {motoCount} {motoCount === 1 ? "cuatrimoto" : "cuatrimotos"}
          </p>
        </div>
        <ChevronDown className="h-5 w-5 shrink-0 text-orange-600 transition-transform group-open:rotate-180" />
      </summary>

      <div className="space-y-3 border-t border-orange-200 px-3 py-4 sm:px-4">
        {group.reservations.map(reservation => (
          <ReservationDetails key={reservation.id} reservation={reservation} />
        ))}
      </div>
    </details>
  );
}

function GuideCalendar() {
  const { user, logout } = useAuth();
  const [activeView, setActiveView] = useState<"calendar" | "maintenance">("calendar");
  const [anchorDate, setAnchorDate] = useState(new Date());
  const [dayCount, setDayCount] = useState<(typeof DAY_OPTIONS)[number]>(7);
  const [search, setSearch] = useState("");
  const startDate = format(anchorDate, "yyyy-MM-dd");
  const endDate = format(addDays(anchorDate, dayCount - 1), "yyyy-MM-dd");
  const days = eachDayOfInterval({ start: anchorDate, end: addDays(anchorDate, dayCount - 1) });

  const { data: reservations, isLoading, isFetching, isError, error, refetch } = useQuery<GuideReservation[]>({
    queryKey: ["guide-calendar", user?.id, startDate, endDate],
    queryFn: () => authFetch(`/api/guide/calendar?startDate=${startDate}&endDate=${endDate}`),
    enabled: user?.role === "guide",
  });

  const normalizedSearch = search.trim().toLocaleLowerCase("es");
  const filtered = (reservations ?? []).filter(reservation => {
    if (!normalizedSearch) return true;
    return [
      reservation.clientName,
      reservation.reservationCode,
      reservation.route?.name,
      reservation.clientPhone,
      reservation.guide?.name,
    ].some(value => value?.toLocaleLowerCase("es").includes(normalizedSearch));
  });
  const totalPassengers = filtered.reduce((sum, reservation) => sum + reservation.numPassengers, 0);

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold leading-tight">Portal de guías</p>
            <p className="truncate text-xs text-slate-500">{user?.name} · Agenda y mantenimiento</p>
          </div>
          {activeView === "calendar" && (
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              aria-label="Actualizar agenda"
              title="Actualizar agenda"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
            </button>
          )}
          <button
            onClick={logout}
            className="flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-2 px-4 pb-3 sm:px-6">
          <button
            onClick={() => setActiveView("calendar")}
            className={cn(
              "flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold",
              activeView === "calendar" ? "bg-orange-500 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200",
            )}
          >
            <CalendarDays className="h-4 w-4" /> Agenda
          </button>
          <button
            onClick={() => setActiveView("maintenance")}
            className={cn(
              "flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold",
              activeView === "maintenance" ? "bg-orange-500 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200",
            )}
          >
            <Wrench className="h-4 w-4" /> Mantenimiento
          </button>
        </nav>
      </header>

      <div className="mx-auto max-w-5xl space-y-4 px-3 py-5 sm:space-y-6 sm:px-6 sm:py-7">
        {activeView === "calendar" ? (
          <>
            <section className="rounded-2xl bg-slate-950 p-4 text-white shadow-sm sm:flex sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-sm text-slate-300">Bienvenido, {user?.name}</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Tus próximas salidas</h1>
            <p className="mt-2 text-sm text-slate-300">Consulta horarios, participantes y detalles de cada reserva.</p>
          </div>
          <div className="mt-4 flex gap-3 sm:mt-0">
            <div className="min-w-24 rounded-xl bg-white/10 px-4 py-3">
              <p className="text-xl font-bold">{filtered.length}</p>
              <p className="text-xs text-slate-300">reservas</p>
            </div>
            <div className="min-w-24 rounded-xl bg-white/10 px-4 py-3">
              <p className="text-xl font-bold">{totalPassengers}</p>
              <p className="text-xs text-slate-300">pasajeros</p>
            </div>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0 sm:p-4">
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={() => setAnchorDate(date => addDays(date, -dayCount))}
              aria-label="Período anterior"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50"
            ><ChevronLeft className="h-5 w-5" /></button>
            <button
              onClick={() => setAnchorDate(new Date())}
              className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm font-semibold hover:bg-slate-50 sm:flex-none"
            >Hoy</button>
            <button
              onClick={() => setAnchorDate(date => addDays(date, dayCount))}
              aria-label="Período siguiente"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50"
            ><ChevronRight className="h-5 w-5" /></button>
            <p className="ml-1 min-w-0 truncate text-sm font-semibold text-slate-700">
              {format(anchorDate, "d MMM", { locale: es })} – {format(addDays(anchorDate, dayCount - 1), "d MMM yyyy", { locale: es })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex flex-1 rounded-xl bg-slate-100 p-1 sm:flex-none">
              {DAY_OPTIONS.map(option => (
                <button
                  key={option}
                  onClick={() => setDayCount(option)}
                  className={cn(
                    "min-h-9 flex-1 rounded-lg px-3 text-xs font-semibold transition sm:flex-none",
                    dayCount === option ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                  )}
                >{option} días</button>
              ))}
            </div>
          </div>
        </section>

        <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-sm">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Buscar por cliente, ruta, teléfono o código..."
            className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-slate-400"
          />
        </label>

        {isError && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>No se pudo cargar la agenda: {error instanceof Error ? error.message : "error desconocido"}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
            <RefreshCw className="h-4 w-4 animate-spin" /> Cargando reservas...
          </div>
        ) : (
          <div className="space-y-5">
            {days.map(day => {
              const dateKey = format(day, "yyyy-MM-dd");
              const dayReservations = filtered.filter(reservation => reservation.date === dateKey);
              return (
                <section key={dateKey} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <h2 className={cn("text-base font-bold", isToday(day) ? "text-orange-700" : "text-slate-800")}>{humanDate(day)}</h2>
                    {isToday(day) && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold uppercase text-orange-800">Hoy</span>}
                    <span className="text-xs text-slate-500">{dayReservations.length} {dayReservations.length === 1 ? "reserva" : "reservas"}</span>
                  </div>
                  {dayReservations.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-5 text-sm text-slate-500">
                      No hay reservas{normalizedSearch ? " que coincidan con la búsqueda" : ""} para este día.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {groupReservations(dayReservations).map(group => (
                        group.reservations.length > 1
                          ? <ReservationGroupDetails key={group.key} group={group} />
                          : <ReservationDetails key={group.reservations[0].id} reservation={group.reservations[0]} />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {!isLoading && !isError && filtered.length === 0 && normalizedSearch && (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
            No encontramos reservas que coincidan con “{search}”.
          </div>
        )}

            <footer className="flex items-center justify-center gap-2 py-3 text-xs text-slate-500">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Información de la empresa · Agenda de solo lectura
            </footer>
          </>
        ) : (
          <GuideMaintenance />
        )}
      </div>
    </main>
  );
}

export default function GuidePortalPage() {
  const { token, user, isLoading } = useAuth();

  if (isLoading) {
    return <main className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">Cargando sesión...</main>;
  }
  if (!token || !user) return <GuideLogin />;
  if (user.role !== "guide") return <AccessDenied />;
  return <GuideCalendar />;
}
