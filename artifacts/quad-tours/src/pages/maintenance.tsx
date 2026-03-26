import { useState } from "react";
import { useListMaintenanceRecords, useCreateMaintenanceRecord, useUpdateMaintenanceRecord, useListMotos } from "@workspace/api-client-react";
import type { MaintenanceRecord } from "@workspace/api-client-react";
import { Plus, Wrench, Search, FileText } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { BadgeStatus } from "@/components/ui/badge-status";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";

const maintSchema = z.object({
  motoId: z.coerce.number().min(1, "Selecciona moto"),
  type: z.enum(["preventive", "corrective", "inspection"] as const),
  title: z.string().min(1, "Requerido"),
  description: z.string().optional(),
  status: z.enum(["pending", "in_progress", "completed"] as const),
  priority: z.enum(["low", "medium", "high", "urgent"] as const),
  cost: z.coerce.number().optional(),
  scheduledDate: z.string().optional(),
  technicianName: z.string().optional(),
  notes: z.string().optional()
});

type MaintFormValues = z.infer<typeof maintSchema>;

export default function MaintenancePage() {
  const queryClient = useQueryClient();
  const { data: records, isLoading } = useListMaintenanceRecords();
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MaintenanceRecord | null>(null);

  const createMut = useCreateMaintenanceRecord({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/maintenance"] });
        setIsModalOpen(false);
        toast({ title: "Registro de mantenimiento creado" });
      }
    }
  });

  const updateMut = useUpdateMaintenanceRecord({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/maintenance"] });
        setIsModalOpen(false);
        toast({ title: "Registro actualizado" });
      }
    }
  });

  const filtered = records?.filter(r => 
    r.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    r.moto?.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Mantenimiento de Flota</h1>
          <p className="text-muted-foreground text-sm mt-1">Historial y tareas pendientes por moto</p>
        </div>
        <button onClick={() => { setEditingRecord(null); setIsModalOpen(true); }} className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
          <Plus className="w-5 h-5" /> Nuevo Reporte
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20 flex gap-4">
          <div className="relative w-full max-w-md">
            <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Buscar reporte o moto..." 
              className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="divide-y divide-border">
          {isLoading ? (
            <div className="p-12 text-center text-muted-foreground">Cargando...</div>
          ) : filtered?.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">No hay reportes de mantenimiento.</div>
          ) : filtered?.map(record => (
            <div key={record.id} className="p-5 hover:bg-muted/10 transition-colors flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
              <div className="flex gap-4 items-start">
                <div className={`p-3 rounded-2xl text-white mt-1 shadow-inner ${record.status === 'completed' ? 'bg-slate-400' : 'bg-primary'}`}>
                  <Wrench className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-bold text-lg text-foreground">{record.title}</span>
                    <BadgeStatus status={record.status} />
                    <BadgeStatus status={record.priority} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">Moto: {record.moto?.name}</span> • 
                    Reportado: {format(new Date(record.createdAt), "dd MMM yyyy")}
                    {record.technicianName && ` • Técnico: ${record.technicianName}`}
                  </p>
                  {record.description && <p className="text-sm mt-2 text-foreground/80">{record.description}</p>}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0 w-full md:w-auto">
                {record.cost ? <span className="font-bold font-mono">{formatCurrency(record.cost)}</span> : null}
                <div className="flex gap-2 w-full md:w-auto">
                  {record.status !== 'completed' && (
                    <button 
                      onClick={() => updateMut.mutate({ id: record.id, data: { status: 'completed' }})}
                      className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-sm font-semibold hover:bg-emerald-100 flex-1 md:flex-auto"
                    >
                      Completar
                    </button>
                  )}
                  <button onClick={() => { setEditingRecord(record); setIsModalOpen(true); }} className="px-3 py-1.5 bg-background border border-border rounded-lg text-sm hover:bg-muted font-medium flex-1 md:flex-auto">
                    Editar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-card w-full max-w-lg rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h2 className="text-xl font-display font-bold">{editingRecord ? 'Editar Reporte' : 'Nuevo Reporte'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <div className="p-6 overflow-y-auto">
              <MaintForm 
                initialData={editingRecord} 
                onSubmit={(data) => {
                  if (editingRecord) updateMut.mutate({ id: editingRecord.id, data });
                  else createMut.mutate({ data });
                }}
                isPending={createMut.isPending || updateMut.isPending}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MaintForm({ initialData, onSubmit, isPending }: any) {
  const { data: motos } = useListMotos();
  const { register, handleSubmit, formState: { errors } } = useForm<MaintFormValues>({
    resolver: zodResolver(maintSchema),
    defaultValues: initialData || { status: 'pending', priority: 'medium', type: 'preventive' }
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-sm font-semibold">Moto Afectada</label>
        <select {...register("motoId")} className="w-full px-3 py-2 border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" disabled={!!initialData}>
          <option value="">Seleccionar moto...</option>
          {motos?.map(m => <option key={m.id} value={m.id}>{m.name} - {m.plate}</option>)}
        </select>
        {errors.motoId && <span className="text-xs text-rose-500">{errors.motoId.message}</span>}
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-semibold">Título del Problema / Tarea</label>
        <input {...register("title")} className="w-full px-3 py-2 border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" placeholder="Ej: Cambio de aceite y filtros" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold">Tipo</label>
          <select {...register("type")} className="w-full px-3 py-2 border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
            <option value="preventive">Preventivo</option>
            <option value="corrective">Correctivo</option>
            <option value="inspection">Inspección</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold">Prioridad</label>
          <select {...register("priority")} className="w-full px-3 py-2 border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
            <option value="low">Baja</option>
            <option value="medium">Media</option>
            <option value="high">Alta</option>
            <option value="urgent">Urgente</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-semibold">Descripción (Opcional)</label>
        <textarea {...register("description")} rows={2} className="w-full px-3 py-2 border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold">Estado</label>
          <select {...register("status")} className="w-full px-3 py-2 border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
            <option value="pending">Pendiente</option>
            <option value="in_progress">En Progreso</option>
            <option value="completed">Completado</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold">Costo Estimado/Real (COP)</label>
          <input type="number" {...register("cost")} className="w-full px-3 py-2 border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold">Técnico Asignado</label>
          <input {...register("technicianName")} className="w-full px-3 py-2 border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold">Fecha Programada</label>
          <input type="date" {...register("scheduledDate")} className="w-full px-3 py-2 border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
        </div>
      </div>

      <div className="pt-4 border-t border-border flex justify-end">
        <button disabled={isPending} type="submit" className="px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold shadow-md hover:bg-primary/90 disabled:opacity-50">
          Guardar Reporte
        </button>
      </div>
    </form>
  );
}
