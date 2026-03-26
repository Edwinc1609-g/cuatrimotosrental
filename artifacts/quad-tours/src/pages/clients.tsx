import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch";
import { formatCurrency } from "@/lib/utils";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import {
  Search, Plus, X, Pencil, Trash2, ContactRound, Phone, Mail,
  CreditCard, CalendarDays, Users, ShieldCheck, ChevronRight, CheckCircle2,
  ArrowLeft, Ticket,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const DOC_TYPES: Record<string, string> = {
  cedula: "Cédula", passport: "Pasaporte", cedula_extranjera: "Cédula Extranjera", otro: "Otro",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "text-amber-600 bg-amber-50 border-amber-200",
  confirmed: "text-blue-600 bg-blue-50 border-blue-200",
  in_progress: "text-violet-600 bg-violet-50 border-violet-200",
  completed: "text-emerald-600 bg-emerald-50 border-emerald-200",
  cancelled: "text-rose-500 bg-rose-50 border-rose-200",
};
const STATUS_LABELS: Record<string, string> = {
  pending: "Pendiente", confirmed: "Confirmado", in_progress: "En curso",
  completed: "Completado", cancelled: "Cancelado",
};

type Client = {
  id: number; name: string; email?: string; phone?: string;
  documentType?: string; documentNumber?: string; birthDate?: string;
  emergencyContact?: string; emergencyPhone?: string; notes?: string;
  totalTours: number; createdAt: string; updatedAt: string;
};

type ClientDetail = Client & {
  reservations: any[];
  asPassengerInReservationIds: number[];
};

function useClients(search: string) {
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
  return useQuery<Client[]>({
    queryKey: ["/api/clients", search],
    queryFn: () => authFetch(`${base}/api/clients${search ? `?search=${encodeURIComponent(search)}` : ""}`),
    staleTime: 30000,
  });
}

function useClientDetail(id: number | null) {
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
  return useQuery<ClientDetail>({
    queryKey: ["/api/clients", id],
    queryFn: () => authFetch(`${base}/api/clients/${id}`),
    enabled: !!id,
  });
}

function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const initials = name.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase();
  const sizes = { sm: "w-8 h-8 text-xs", md: "w-10 h-10 text-sm", lg: "w-14 h-14 text-lg" };
  const colors = ["bg-orange-100 text-orange-700", "bg-blue-100 text-blue-700", "bg-violet-100 text-violet-700",
    "bg-emerald-100 text-emerald-700", "bg-rose-100 text-rose-700", "bg-amber-100 text-amber-700"];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={cn("rounded-xl font-bold flex items-center justify-center shrink-0", sizes[size], color)}>
      {initials || "?"}
    </div>
  );
}

function ClientForm({ initial, onSave, onCancel, isPending }: {
  initial?: Partial<Client>; onSave: (data: any) => void; onCancel: () => void; isPending: boolean;
}) {
  const [form, setForm] = useState({
    name: initial?.name || "", email: initial?.email || "", phone: initial?.phone || "",
    documentType: initial?.documentType || "cedula", documentNumber: initial?.documentNumber || "",
    birthDate: initial?.birthDate || "", emergencyContact: initial?.emergencyContact || "",
    emergencyPhone: initial?.emergencyPhone || "", notes: initial?.notes || "",
  });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Nombre completo *</label>
          <input value={form.name} onChange={e => set("name", e.target.value)}
            placeholder="Ej: María García López"
            className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Teléfono</label>
          <input value={form.phone} onChange={e => set("phone", e.target.value)}
            placeholder="Ej: 3001234567"
            className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Correo electrónico</label>
          <input value={form.email} onChange={e => set("email", e.target.value)} type="email"
            placeholder="correo@ejemplo.com"
            className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Tipo de documento</label>
          <select value={form.documentType} onChange={e => set("documentType", e.target.value)}
            className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30">
            {Object.entries(DOC_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
            Número de documento <span className="text-primary font-bold">(usado para evitar duplicados)</span>
          </label>
          <input value={form.documentNumber} onChange={e => set("documentNumber", e.target.value)}
            placeholder="Ej: 1234567890"
            className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Fecha de nacimiento</label>
          <input value={form.birthDate} onChange={e => set("birthDate", e.target.value)} type="date"
            className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Contacto de emergencia</label>
          <input value={form.emergencyContact} onChange={e => set("emergencyContact", e.target.value)}
            placeholder="Nombre del contacto"
            className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Teléfono de emergencia</label>
          <input value={form.emergencyPhone} onChange={e => set("emergencyPhone", e.target.value)}
            placeholder="Ej: 3009876543"
            className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
      </div>
      <div>
        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Notas internas</label>
        <textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={2}
          placeholder="Notas adicionales sobre el cliente..."
          className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none" />
      </div>
      <div className="flex gap-2 justify-end pt-1">
        <button onClick={onCancel} className="px-4 py-2 text-sm text-muted-foreground hover:bg-muted rounded-xl transition-colors">
          Cancelar
        </button>
        <button onClick={() => onSave(form)} disabled={!form.name.trim() || isPending}
          className="px-5 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50">
          {isPending ? "Guardando..." : initial?.id ? "Guardar cambios" : "Crear cliente"}
        </button>
      </div>
    </div>
  );
}

export default function ClientsPage() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editClient, setEditClient] = useState<Client | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const { toast } = useToast();
  const qc = useQueryClient();
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

  const { data: clients = [], isLoading } = useClients(debouncedSearch);
  const { data: detail, isLoading: loadingDetail } = useClientDetail(selectedId);

  const invalidate = () => { qc.invalidateQueries({ queryKey: ["/api/clients"] }); };

  const createMut = useMutation({
    mutationFn: (data: any) => authFetch(`${base}/api/clients`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
    onSuccess: () => { toast({ title: "Cliente creado" }); setShowForm(false); invalidate(); },
    onError: () => toast({ title: "Error al crear cliente", variant: "destructive" }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: any) => authFetch(`${base}/api/clients/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
    onSuccess: () => { toast({ title: "Cliente actualizado" }); setEditClient(null); invalidate(); qc.invalidateQueries({ queryKey: ["/api/clients", selectedId] }); },
    onError: () => toast({ title: "Error al actualizar", variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => authFetch(`${base}/api/clients/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast({ title: "Cliente eliminado" }); setDeleteConfirm(null); setSelectedId(null); invalidate(); },
    onError: () => toast({ title: "Error al eliminar", variant: "destructive" }),
  });

  const handleSearch = (v: string) => {
    setSearch(v);
    clearTimeout((window as any).__clientsSearch);
    (window as any).__clientsSearch = setTimeout(() => setDebouncedSearch(v), 350);
  };

  const thisMonth = clients.filter(c => {
    const d = new Date(c.createdAt);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Detail panel (right side) */}
      {selectedId ? (
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setSelectedId(null)}
              className="p-2 rounded-xl hover:bg-muted transition-colors">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-2xl font-display font-bold">Perfil del Cliente</h1>
          </div>

          {loadingDetail ? (
            <div className="flex items-center justify-center py-20 text-muted-foreground">Cargando...</div>
          ) : detail ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left: client info card */}
              <div className="lg:col-span-1 space-y-4">
                <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
                  {editClient?.id === detail.id ? (
                    <>
                      <p className="font-semibold mb-3">Editar datos</p>
                      <ClientForm
                        initial={detail}
                        onSave={data => updateMut.mutate({ id: detail.id, data })}
                        onCancel={() => setEditClient(null)}
                        isPending={updateMut.isPending}
                      />
                    </>
                  ) : (
                    <>
                      <div className="flex items-start gap-3 mb-4">
                        <Avatar name={detail.name} size="lg" />
                        <div className="flex-1 min-w-0">
                          <h2 className="text-xl font-display font-bold leading-tight">{detail.name}</h2>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Cliente desde {format(new Date(detail.createdAt), "MMM yyyy", { locale: es })}
                          </p>
                        </div>
                        <button onClick={() => setEditClient(detail)}
                          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {detail.phone && (
                          <div className="flex items-center gap-2 text-sm">
                            <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span>{detail.phone}</span>
                          </div>
                        )}
                        {detail.email && (
                          <div className="flex items-center gap-2 text-sm">
                            <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span className="truncate">{detail.email}</span>
                          </div>
                        )}
                        {detail.documentNumber && (
                          <div className="flex items-center gap-2 text-sm">
                            <CreditCard className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span>{DOC_TYPES[detail.documentType || "cedula"]} {detail.documentNumber}</span>
                          </div>
                        )}
                        {detail.birthDate && (
                          <div className="flex items-center gap-2 text-sm">
                            <CalendarDays className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span>{format(parseISO(detail.birthDate), "d MMM yyyy", { locale: es })}</span>
                          </div>
                        )}
                        {detail.emergencyContact && (
                          <div className="flex items-center gap-2 text-sm">
                            <ShieldCheck className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span>{detail.emergencyContact} {detail.emergencyPhone && `· ${detail.emergencyPhone}`}</span>
                          </div>
                        )}
                      </div>

                      {detail.notes && (
                        <div className="mt-4 p-3 bg-muted/50 rounded-xl text-sm text-muted-foreground">
                          {detail.notes}
                        </div>
                      )}

                      <div className="mt-4 pt-4 border-t border-border">
                        <div className="text-center">
                          <p className="text-3xl font-display font-bold text-foreground">{detail.totalTours}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">tours realizados</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <button onClick={() => setDeleteConfirm(detail.id)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-xl transition-colors">
                  <Trash2 className="w-4 h-4" /> Eliminar cliente
                </button>
              </div>

              {/* Right: reservation history */}
              <div className="lg:col-span-2">
                <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-border">
                    <h3 className="font-display font-bold">Historial de Tours</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{detail.reservations.length} reserva{detail.reservations.length !== 1 ? "s" : ""} como titular</p>
                  </div>
                  {detail.reservations.length === 0 ? (
                    <div className="py-12 flex flex-col items-center text-muted-foreground">
                      <Ticket className="w-8 h-8 mb-2 opacity-30" />
                      <p className="text-sm">Sin reservas registradas como titular</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {detail.reservations.map(r => (
                        <div key={r.id} className="px-5 py-3.5 flex items-center gap-4">
                          <div className="w-12 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-xs shrink-0">
                            {r.startTime}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm">{format(parseISO(r.date), "d MMM yyyy", { locale: es })}</p>
                            <p className="text-xs text-muted-foreground">{r.numPassengers} pax · {formatCurrency(r.totalPrice || 0)}</p>
                          </div>
                          <span className={cn("px-2 py-0.5 rounded-full text-xs font-semibold border", STATUS_COLORS[r.status])}>
                            {STATUS_LABELS[r.status] ?? r.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="px-4 sm:px-6 pt-4 sm:pt-6 pb-4 flex flex-col gap-4 border-b border-border shrink-0">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-display font-bold">Clientes</h1>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  Base de datos de clientes — sin duplicados por cédula
                </p>
              </div>
              <button onClick={() => { setShowForm(true); setEditClient(null); }}
                className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors shadow-sm shrink-0">
                <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Nuevo</span> Cliente
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-card border border-border rounded-xl p-3 text-center">
                <p className="text-2xl font-display font-bold">{clients.length}</p>
                <p className="text-xs text-muted-foreground">Total clientes</p>
              </div>
              <div className="bg-card border border-border rounded-xl p-3 text-center">
                <p className="text-2xl font-display font-bold text-primary">{thisMonth}</p>
                <p className="text-xs text-muted-foreground">Nuevos este mes</p>
              </div>
              <div className="bg-card border border-border rounded-xl p-3 text-center">
                <p className="text-2xl font-display font-bold text-emerald-600">
                  {clients.filter(c => c.documentNumber).length}
                </p>
                <p className="text-xs text-muted-foreground">Con cédula</p>
              </div>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={e => handleSearch(e.target.value)}
                placeholder="Buscar por nombre, teléfono, cédula o correo..."
                className="w-full pl-9 pr-4 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              {search && (
                <button onClick={() => { setSearch(""); setDebouncedSearch(""); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* New client form */}
          {showForm && !editClient && (
            <div className="px-6 py-4 border-b border-border bg-muted/30 shrink-0">
              <p className="font-semibold mb-3 flex items-center gap-2">
                <Plus className="w-4 h-4 text-primary" /> Nuevo cliente
              </p>
              <ClientForm
                onSave={data => createMut.mutate(data)}
                onCancel={() => setShowForm(false)}
                isPending={createMut.isPending}
              />
            </div>
          )}

          {/* Client list */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-20 text-muted-foreground">Cargando clientes...</div>
            ) : clients.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <ContactRound className="w-12 h-12 mb-3 opacity-20" />
                <p className="font-medium">{debouncedSearch ? "Sin resultados para tu búsqueda" : "No hay clientes registrados"}</p>
                <p className="text-xs mt-1">
                  {debouncedSearch
                    ? "Prueba con otro término"
                    : "Los clientes se agregan automáticamente al crear reservas o pasajeros"}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {clients.map(client => (
                  <div key={client.id}
                    className="px-6 py-4 flex items-center gap-4 hover:bg-muted/30 transition-colors cursor-pointer group"
                    onClick={() => setSelectedId(client.id)}>
                    <Avatar name={client.name} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-foreground truncate">{client.name}</p>
                        {client.documentNumber && (
                          <span className="text-xs text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                            <CheckCircle2 className="w-3 h-3" /> ID verificado
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
                        {client.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{client.phone}</span>}
                        {client.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{client.email}</span>}
                        {client.documentNumber && <span className="flex items-center gap-1"><CreditCard className="w-3 h-3" />{DOC_TYPES[client.documentType || "cedula"]} {client.documentNumber}</span>}
                      </div>
                    </div>
                    <div className="text-center shrink-0 hidden sm:block">
                      <p className="text-lg font-display font-bold text-foreground">{client.totalTours}</p>
                      <p className="text-xs text-muted-foreground">tour{client.totalTours !== 1 ? "s" : ""}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Delete confirmation modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl shadow-2xl p-6 max-w-sm w-full">
            <h3 className="font-display font-bold text-lg mb-2">¿Eliminar cliente?</h3>
            <p className="text-sm text-muted-foreground mb-5">
              Esta acción no se puede deshacer. El historial de reservas no se verá afectado.
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 text-sm text-muted-foreground hover:bg-muted rounded-xl transition-colors">
                Cancelar
              </button>
              <button onClick={() => deleteMut.mutate(deleteConfirm)} disabled={deleteMut.isPending}
                className="px-4 py-2 text-sm font-semibold bg-rose-500 text-white rounded-xl hover:bg-rose-600 transition-colors disabled:opacity-50">
                {deleteMut.isPending ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
