import { useState } from "react";
import { useListMotos, useCreateMoto, useUpdateMoto, useDeleteMoto } from "@workspace/api-client-react";
import type { Moto, CreateMotoRequestStatus } from "@workspace/api-client-react";
import { Plus, Bike, Edit, Trash2, Search } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { BadgeStatus } from "@/components/ui/badge-status";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

const motoSchema = z.object({
  name: z.string().min(1, "Requerido"),
  plate: z.string().min(1, "Requerido"),
  brand: z.string().min(1, "Requerido"),
  model: z.string().min(1, "Requerido"),
  year: z.coerce.number().optional(),
  color: z.string().optional(),
  status: z.enum(["available", "maintenance", "retired"] as const).optional(),
  notes: z.string().optional(),
});

type MotoFormValues = z.infer<typeof motoSchema>;

export default function MotosPage() {
  const queryClient = useQueryClient();
  const { data: motos, isLoading } = useListMotos();
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMoto, setEditingMoto] = useState<Moto | null>(null);

  const createMut = useCreateMoto({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/motos"] });
        setIsModalOpen(false);
        toast({ title: "Moto creada exitosamente" });
      }
    }
  });

  const updateMut = useUpdateMoto({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/motos"] });
        setIsModalOpen(false);
        toast({ title: "Moto actualizada exitosamente" });
      }
    }
  });

  const deleteMut = useDeleteMoto({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/motos"] });
        toast({ title: "Moto eliminada" });
      }
    }
  });

  const filteredMotos = motos?.filter(m => 
    m.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    m.plate.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openNew = () => {
    setEditingMoto(null);
    setIsModalOpen(true);
  };

  const openEdit = (m: Moto) => {
    setEditingMoto(m);
    setIsModalOpen(true);
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Inventario de Motos</h1>
          <p className="text-muted-foreground text-sm mt-1">Gestiona las cuatrimotos y su estado</p>
        </div>
        <button onClick={openNew} className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
          <Plus className="w-5 h-5" /> Nueva Moto
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20 flex items-center">
          <div className="relative w-full max-w-md">
            <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Buscar por nombre o placa..." 
              className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        
        {/* ── Mobile card list ───────────────────────────────────── */}
        <div className="sm:hidden divide-y divide-border">
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground text-sm">Cargando motos...</div>
          ) : filteredMotos?.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">No se encontraron motos.</div>
          ) : filteredMotos?.map((moto) => (
            <div key={moto.id} className="flex items-center gap-3 px-4 py-4 hover:bg-muted/30 transition-colors">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <Bike className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground truncate">{moto.name}</span>
                  <BadgeStatus status={moto.status} />
                </div>
                <p className="text-xs text-muted-foreground font-mono mt-0.5">{moto.plate}</p>
                <p className="text-xs text-muted-foreground">{moto.brand} {moto.model}{moto.year ? ` · ${moto.year}` : ""}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => openEdit(moto)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                  <Edit className="w-4 h-4" />
                </button>
                <button onClick={() => { if(confirm('¿Eliminar esta moto?')) deleteMut.mutate({ id: moto.id }) }}
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* ── Desktop table ──────────────────────────────────────── */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 text-muted-foreground text-sm">
                <th className="px-6 py-4 font-semibold">Moto</th>
                <th className="px-6 py-4 font-semibold">Placa</th>
                <th className="px-6 py-4 font-semibold">Marca/Modelo</th>
                <th className="px-6 py-4 font-semibold">Año</th>
                <th className="px-6 py-4 font-semibold">Estado</th>
                <th className="px-6 py-4 font-semibold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">Cargando motos...</td></tr>
              ) : filteredMotos?.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">No se encontraron motos.</td></tr>
              ) : (
                filteredMotos?.map((moto) => (
                  <tr key={moto.id} className="hover:bg-muted/30 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                          <Bike className="w-5 h-5" />
                        </div>
                        <span className="font-bold text-foreground">{moto.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono text-sm">{moto.plate}</td>
                    <td className="px-6 py-4">{moto.brand} {moto.model}</td>
                    <td className="px-6 py-4">{moto.year || '-'}</td>
                    <td className="px-6 py-4">
                      <BadgeStatus status={moto.status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEdit(moto)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                          <Edit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => { if(confirm('¿Eliminar esta moto?')) deleteMut.mutate({ id: moto.id }) }}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-card w-full max-w-lg rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h2 className="text-xl font-display font-bold">{editingMoto ? 'Editar Moto' : 'Nueva Moto'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <div className="p-6 overflow-y-auto">
              <MotoForm 
                initialData={editingMoto} 
                onSubmit={(data) => {
                  if (editingMoto) {
                    updateMut.mutate({ id: editingMoto.id, data });
                  } else {
                    createMut.mutate({ data });
                  }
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

function MotoForm({ initialData, onSubmit, isPending }: any) {
  const { register, handleSubmit, formState: { errors } } = useForm<MotoFormValues>({
    resolver: zodResolver(motoSchema),
    defaultValues: initialData || { status: 'available' }
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Nombre / Alias</label>
          <input {...register("name")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
          {errors.name && <span className="text-xs text-rose-500">{errors.name.message}</span>}
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Placa</label>
          <input {...register("plate")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none uppercase" />
          {errors.plate && <span className="text-xs text-rose-500">{errors.plate.message}</span>}
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Marca</label>
          <input {...register("brand")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
          {errors.brand && <span className="text-xs text-rose-500">{errors.brand.message}</span>}
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Modelo</label>
          <input {...register("model")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
          {errors.model && <span className="text-xs text-rose-500">{errors.model.message}</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Año (Opcional)</label>
          <input type="number" {...register("year")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Color (Opcional)</label>
          <input {...register("color")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-foreground">Estado</label>
        <select {...register("status")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
          <option value="available">Disponible</option>
          <option value="maintenance">Mantenimiento</option>
          <option value="retired">Retirada</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-foreground">Notas (Opcional)</label>
        <textarea {...register("notes")} rows={3} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none resize-none" />
      </div>

      <div className="pt-4 border-t border-border flex justify-end">
        <button disabled={isPending} type="submit" className="px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold shadow-md hover:bg-primary/90 transition-colors disabled:opacity-50">
          {isPending ? 'Guardando...' : 'Guardar Moto'}
        </button>
      </div>
    </form>
  );
}
