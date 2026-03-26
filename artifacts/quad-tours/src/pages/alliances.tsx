import { useState } from "react";
import { useListAlliances, useCreateAlliance, useUpdateAlliance, useDeleteAlliance } from "@workspace/api-client-react";
import type { Alliance } from "@workspace/api-client-react";
import { Plus, Building2, Edit, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { BadgeStatus } from "@/components/ui/badge-status";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

const allianceSchema = z.object({
  name: z.string().min(1, "Requerido"),
  type: z.enum(["hotel", "agency", "other"] as const),
  contactName: z.string().optional(),
  contactEmail: z.string().email("Email inválido").optional().or(z.literal('')),
  contactPhone: z.string().optional(),
  commissionPercent: z.coerce.number().min(0).max(100),
  active: z.boolean().default(true),
  notes: z.string().optional()
});

type AllianceFormValues = z.infer<typeof allianceSchema>;

export default function AlliancesPage() {
  const queryClient = useQueryClient();
  const { data: alliances, isLoading } = useListAlliances();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAlliance, setEditingAlliance] = useState<Alliance | null>(null);

  const createMut = useCreateAlliance({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/alliances"] });
        setIsModalOpen(false);
        toast({ title: "Alianza creada" });
      }
    }
  });

  const updateMut = useUpdateAlliance({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/alliances"] });
        setIsModalOpen(false);
        toast({ title: "Alianza actualizada" });
      }
    }
  });

  const deleteMut = useDeleteAlliance({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/alliances"] });
        toast({ title: "Alianza eliminada" });
      }
    }
  });

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Gestión de Alianzas</h1>
          <p className="text-muted-foreground text-sm mt-1">Hoteles y agencias con comisiones</p>
        </div>
        <button onClick={() => { setEditingAlliance(null); setIsModalOpen(true); }} className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
          <Plus className="w-5 h-5" /> Nueva Alianza
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        {/* ── Mobile card list ─────────────────────────────────────── */}
        <div className="sm:hidden divide-y divide-border">
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground text-sm">Cargando...</div>
          ) : alliances?.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">No hay alianzas.</div>
          ) : alliances?.map((alliance) => (
            <div key={alliance.id} className="flex items-center gap-3 px-4 py-4 hover:bg-muted/30 transition-colors">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground truncate">{alliance.name}</span>
                  <span className="font-bold text-primary text-sm shrink-0">{alliance.commissionPercent}%</span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <BadgeStatus status={alliance.type} />
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${alliance.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-800'}`}>
                    {alliance.active ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
                {alliance.contactName && <p className="text-xs text-muted-foreground mt-0.5">{alliance.contactName} · {alliance.contactPhone}</p>}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => { setEditingAlliance(alliance); setIsModalOpen(true); }} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                  <Edit className="w-4 h-4" />
                </button>
                <button onClick={() => { if(confirm('¿Eliminar alianza?')) deleteMut.mutate({ id: alliance.id }) }} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* ── Desktop table ─────────────────────────────────────────── */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 text-muted-foreground text-sm border-b border-border">
                <th className="px-6 py-4 font-semibold">Aliado</th>
                <th className="px-6 py-4 font-semibold">Tipo</th>
                <th className="px-6 py-4 font-semibold">Contacto</th>
                <th className="px-6 py-4 font-semibold">Comisión</th>
                <th className="px-6 py-4 font-semibold">Estado</th>
                <th className="px-6 py-4 font-semibold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">Cargando...</td></tr>
              ) : alliances?.map((alliance) => (
                <tr key={alliance.id} className="hover:bg-muted/30 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <span className="font-bold text-foreground">{alliance.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4"><BadgeStatus status={alliance.type} /></td>
                  <td className="px-6 py-4 text-sm">
                    <p className="font-medium">{alliance.contactName || '-'}</p>
                    <p className="text-muted-foreground">{alliance.contactPhone}</p>
                  </td>
                  <td className="px-6 py-4 font-bold text-primary">{alliance.commissionPercent}%</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${alliance.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-800'}`}>
                      {alliance.active ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => { setEditingAlliance(alliance); setIsModalOpen(true); }} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                        <Edit className="w-4 h-4" />
                      </button>
                      <button onClick={() => { if(confirm('¿Eliminar alianza?')) deleteMut.mutate({ id: alliance.id }) }} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-card w-full max-w-lg rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h2 className="text-xl font-display font-bold">{editingAlliance ? 'Editar Alianza' : 'Nueva Alianza'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <div className="p-6 overflow-y-auto">
              <AllianceForm 
                initialData={editingAlliance} 
                onSubmit={(data) => {
                  if (editingAlliance) updateMut.mutate({ id: editingAlliance.id, data });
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

function AllianceForm({ initialData, onSubmit, isPending }: any) {
  const { register, handleSubmit, formState: { errors } } = useForm<AllianceFormValues>({
    resolver: zodResolver(allianceSchema),
    defaultValues: initialData || { type: 'hotel', commissionPercent: 10, active: true }
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Nombre / Razón Social</label>
          <input {...register("name")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
          {errors.name && <span className="text-xs text-rose-500">{errors.name.message}</span>}
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Tipo</label>
          <select {...register("type")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
            <option value="hotel">Hotel</option>
            <option value="agency">Agencia</option>
            <option value="other">Otro</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-foreground">Nombre de Contacto</label>
        <input {...register("contactName")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Teléfono</label>
          <input {...register("contactPhone")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Email</label>
          <input type="email" {...register("contactEmail")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
          {errors.contactEmail && <span className="text-xs text-rose-500">{errors.contactEmail.message}</span>}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-foreground">Comisión (%)</label>
        <input type="number" step="0.1" {...register("commissionPercent")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
        {errors.commissionPercent && <span className="text-xs text-rose-500">{errors.commissionPercent.message}</span>}
      </div>

      <div className="flex items-center gap-2 pt-2">
        <input type="checkbox" id="active" {...register("active")} className="w-4 h-4 rounded text-primary focus:ring-primary" />
        <label htmlFor="active" className="text-sm font-medium">Alianza Activa</label>
      </div>

      <div className="pt-4 border-t border-border flex justify-end">
        <button disabled={isPending} type="submit" className="px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold shadow-md hover:bg-primary/90 transition-colors disabled:opacity-50">
          {isPending ? 'Guardando...' : 'Guardar Alianza'}
        </button>
      </div>
    </form>
  );
}
