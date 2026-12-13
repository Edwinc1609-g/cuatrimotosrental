import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bike,
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/auth-fetch";
import { cn } from "@/lib/utils";

type MaintenanceType = "preventive" | "corrective" | "inspection";
type MaintenanceStatus = "pending" | "in_progress" | "completed";
type MaintenancePriority = "low" | "medium" | "high" | "urgent";

type GuideMoto = {
  id: number;
  name: string;
  plate: string;
  status: string;
};

type GuideMaintenanceRecord = {
  id: number;
  motoId: number;
  type: MaintenanceType;
  title: string;
  description: string | null;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  cost: number | null;
  scheduledDate: string | null;
  completedDate: string | null;
  technicianName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  moto: GuideMoto | null;
};

type MaintenancePayload = {
  motoId: number;
  type: MaintenanceType;
  title: string;
  description?: string;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  cost?: number;
  scheduledDate?: string;
  technicianName?: string;
  notes?: string;
};

type MaintenanceFormState = {
  motoId: string;
  type: MaintenanceType;
  title: string;
  description: string;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  cost: string;
  scheduledDate: string;
  technicianName: string;
  notes: string;
};

const TYPE_LABELS: Record<MaintenanceType, string> = {
  preventive: "Preventivo",
  corrective: "Correctivo",
  inspection: "Inspección",
};

const STATUS_LABELS: Record<MaintenanceStatus, string> = {
  pending: "Pendiente",
  in_progress: "En progreso",
  completed: "Completado",
};

const PRIORITY_LABELS: Record<MaintenancePriority, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  urgent: "Urgente",
};

function currency(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

function recordDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : format(date, "dd MMM yyyy", { locale: es });
}

function GuideMaintenanceForm({
  motos,
  record,
  pending,
  error,
  onSubmit,
  onClose,
}: {
  motos: GuideMoto[];
  record: GuideMaintenanceRecord | null;
  pending: boolean;
  error: string;
  onSubmit: (payload: MaintenancePayload) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<MaintenanceFormState>({
    motoId: record ? String(record.motoId) : "",
    type: record?.type ?? "preventive",
    title: record?.title ?? "",
    description: record?.description ?? "",
    status: record?.status ?? "pending",
    priority: record?.priority ?? "medium",
    cost: record?.cost === null || record?.cost === undefined ? "" : String(record.cost),
    scheduledDate: record?.scheduledDate ?? "",
    technicianName: record?.technicianName ?? "",
    notes: record?.notes ?? "",
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: MaintenancePayload = {
      motoId: Number(form.motoId),
      type: form.type,
      title: form.title.trim(),
      status: form.status,
      priority: form.priority,
    };
    if (form.description.trim()) payload.description = form.description.trim();
    if (form.cost) payload.cost = Number(form.cost);
    if (form.scheduledDate) payload.scheduledDate = form.scheduledDate;
    if (form.technicianName.trim()) payload.technicianName = form.technicianName.trim();
    if (form.notes.trim()) payload.notes = form.notes.trim();
    onSubmit(payload);
  }

  function update<K extends keyof MaintenanceFormState>(key: K, value: MaintenanceFormState[K]) {
    setForm(current => ({ ...current, [key]: value }));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6">
      <section className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{record ? "Editar reporte" : "Nuevo reporte de mantenimiento"}</h2>
            <p className="text-xs text-slate-500">Registra el acontecimiento, la tarea o la reparación realizada.</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-5 p-5 sm:p-6">
          {error && (
            <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Cuatrimoto</span>
            <select
              required
              disabled={!!record}
              value={form.motoId}
              onChange={event => update("motoId", event.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100 disabled:bg-slate-100"
            >
              <option value="">Selecciona una cuatrimoto</option>
              {motos.map(moto => <option key={moto.id} value={moto.id}>{moto.name} · {moto.plate}</option>)}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Título del problema o tarea</span>
            <input
              required
              minLength={2}
              value={form.title}
              onChange={event => update("title", event.target.value)}
              placeholder="Ej. Cambio de aceite y revisión de frenos"
              className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Tipo</span>
              <select value={form.type} onChange={event => update("type", event.target.value as MaintenanceType)} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none">
                {Object.entries(TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Prioridad</span>
              <select value={form.priority} onChange={event => update("priority", event.target.value as MaintenancePriority)} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none">
                {Object.entries(PRIORITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Estado</span>
              <select value={form.status} onChange={event => update("status", event.target.value as MaintenanceStatus)} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none">
                {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Descripción del acontecimiento</span>
            <textarea
              rows={3}
              value={form.description}
              onChange={event => update("description", event.target.value)}
              placeholder="Qué ocurrió, síntomas, daños observados..."
              className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Costo real o estimado (COP)</span>
              <input type="number" min="0" step="1" value={form.cost} onChange={event => update("cost", event.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Fecha programada</span>
              <input type="date" value={form.scheduledDate} onChange={event => update("scheduledDate", event.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Técnico / responsable</span>
              <input value={form.technicianName} onChange={event => update("technicianName", event.target.value)} placeholder="Nombre del técnico" className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Notas de reparación</span>
              <input value={form.notes} onChange={event => update("notes", event.target.value)} placeholder="Repuestos, ajustes, resultado..." className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none" />
            </label>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
            <button disabled={pending} type="submit" className="min-h-11 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60">
              {pending ? "Guardando..." : record ? "Guardar cambios" : "Registrar reporte"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function GuideMaintenance() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | MaintenanceStatus>("all");
  const [editingRecord, setEditingRecord] = useState<GuideMaintenanceRecord | null>(null);
  const [showForm, setShowForm] = useState(false);

  const recordsQuery = useQuery<GuideMaintenanceRecord[]>({
    queryKey: ["guide-maintenance", user?.id],
    queryFn: () => authFetch("/api/guide/maintenance"),
    enabled: user?.role === "guide",
  });
  const motosQuery = useQuery<GuideMoto[]>({
    queryKey: ["guide-motos", user?.id],
    queryFn: () => authFetch("/api/guide/motos"),
    enabled: user?.role === "guide",
  });

  const createMutation = useMutation({
    mutationFn: (payload: MaintenancePayload) => authFetch("/api/guide/maintenance", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["guide-maintenance", user?.id] });
      setShowForm(false);
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<MaintenancePayload> }) =>
      authFetch(`/api/guide/maintenance/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["guide-maintenance", user?.id] });
      setShowForm(false);
      setEditingRecord(null);
    },
  });

  const records = recordsQuery.data ?? [];
  const normalizedSearch = search.trim().toLocaleLowerCase("es");
  const filtered = useMemo(() => records.filter(record => {
    if (statusFilter !== "all" && record.status !== statusFilter) return false;
    if (!normalizedSearch) return true;
    return [record.title, record.description, record.moto?.name, record.moto?.plate, record.technicianName]
      .some(value => value?.toLocaleLowerCase("es").includes(normalizedSearch));
  }), [records, normalizedSearch, statusFilter]);

  const pending = createMutation.isPending || updateMutation.isPending;
  const mutationError = createMutation.error || updateMutation.error;

  function submit(payload: MaintenancePayload) {
    if (editingRecord) updateMutation.mutate({ id: editingRecord.id, payload });
    else createMutation.mutate(payload);
  }

  function complete(record: GuideMaintenanceRecord) {
    updateMutation.mutate({ id: record.id, payload: { status: "completed" } });
  }

  function openCreate() {
    setEditingRecord(null);
    setShowForm(true);
  }

  function openEdit(record: GuideMaintenanceRecord) {
    setEditingRecord(record);
    setShowForm(true);
  }

  return (
    <section className="space-y-4 sm:space-y-6">
      <div className="rounded-2xl bg-slate-950 p-4 text-white shadow-sm sm:flex sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="text-sm text-slate-300">Mantenimiento de flota</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Cuatrimotos y reparaciones</h1>
          <p className="mt-2 text-sm text-slate-300">Registra acontecimientos, tareas pendientes y reparaciones completadas.</p>
        </div>
        <button onClick={openCreate} className="mt-4 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-white hover:bg-orange-600 sm:mt-0">
          <Plus className="h-4 w-4" /> Nuevo reporte
        </button>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center">
        <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl bg-slate-100 px-3">
          <Search className="h-4 w-4 text-slate-400" />
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar por moto, problema o técnico..." className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value as "all" | MaintenanceStatus)} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none">
          <option value="all">Todos los estados</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button onClick={() => recordsQuery.refetch()} disabled={recordsQuery.isFetching} aria-label="Actualizar mantenimiento" className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw className={cn("h-4 w-4", recordsQuery.isFetching && "animate-spin")} /> Actualizar
        </button>
      </div>

      {recordsQuery.isError && (
        <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>No se pudo cargar el mantenimiento: {recordsQuery.error instanceof Error ? recordsQuery.error.message : "error desconocido"}</span>
        </div>
      )}

      {recordsQuery.isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <RefreshCw className="h-4 w-4 animate-spin" /> Cargando mantenimiento...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
          <Wrench className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 font-semibold text-slate-700">No hay reportes de mantenimiento</p>
          <p className="mt-1 text-sm text-slate-500">Registra el primer acontecimiento o reparación de una cuatrimoto.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(record => (
            <article key={record.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-start gap-3">
                <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", record.status === "completed" ? "bg-emerald-100 text-emerald-700" : "bg-orange-100 text-orange-700")}>
                  {record.status === "completed" ? <CheckCircle2 className="h-5 w-5" /> : <Wrench className="h-5 w-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold text-slate-900">{record.title}</h2>
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", record.status === "completed" ? "bg-emerald-100 text-emerald-800" : record.status === "in_progress" ? "bg-blue-100 text-blue-800" : "bg-amber-100 text-amber-800")}>
                      {STATUS_LABELS[record.status]}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">{PRIORITY_LABELS[record.priority]} prioridad</span>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                    <Bike className="h-4 w-4 text-orange-500" />
                    {record.moto ? `${record.moto.name} · ${record.moto.plate}` : "Cuatrimoto no disponible"}
                    <span>· {TYPE_LABELS[record.type]}</span>
                  </p>
                  {record.description && <p className="mt-3 text-sm text-slate-700">{record.description}</p>}
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>Reportado: {recordDate(record.createdAt)}</span>
                    {record.scheduledDate && <span>Programado: {recordDate(record.scheduledDate)}</span>}
                    {record.completedDate && <span>Completado: {recordDate(record.completedDate)}</span>}
                    {record.technicianName && <span>Técnico: {record.technicianName}</span>}
                    {record.cost !== null && <span>Costo: {currency(record.cost)}</span>}
                  </div>
                  {record.notes && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600"><span className="font-semibold text-slate-800">Notas:</span> {record.notes}</p>}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                {record.status !== "completed" && (
                  <button disabled={pending} onClick={() => complete(record)} className="min-h-10 rounded-xl bg-emerald-50 px-4 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50">
                    Marcar reparado
                  </button>
                )}
                <button onClick={() => openEdit(record)} className="flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  <Pencil className="h-4 w-4" /> Editar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <GuideMaintenanceForm
          key={editingRecord?.id ?? "new"}
          motos={motosQuery.data ?? []}
          record={editingRecord}
          pending={pending}
          error={mutationError instanceof Error ? mutationError.message : ""}
          onSubmit={submit}
          onClose={() => {
            setShowForm(false);
            setEditingRecord(null);
          }}
        />
      )}
    </section>
  );
}
