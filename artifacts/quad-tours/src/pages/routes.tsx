import { useState } from "react";
import { useListTourRoutes, useCreateTourRoute, useUpdateTourRoute, useDeleteTourRoute } from "@workspace/api-client-react";
import type { TourRoute } from "@workspace/api-client-react";
import { Plus, Map as MapIcon, Edit, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { BadgeStatus } from "@/components/ui/badge-status";
import { formatDuration, formatCurrency } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

const routeSchema = z.object({
  name: z.string().min(1, "Requerido"),
  description: z.string().optional(),
  durationMinutes: z.coerce.number().min(1, "Mínimo 1 minuto"),
  priceBase: z.coerce.number().min(0, "Debe ser mayor a 0"),
  difficulty: z.enum(["easy", "medium", "hard"] as const),
  maxPassengers: z.coerce.number().min(1, "Mínimo 1"),
  active: z.boolean().default(true)
});

type RouteFormValues = z.infer<typeof routeSchema>;

export default function RoutesPage() {
  const queryClient = useQueryClient();
  const { data: routes, isLoading } = useListTourRoutes();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState<TourRoute | null>(null);

  const createMut = useCreateTourRoute({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/tour-routes"] });
        setIsModalOpen(false);
        toast({ title: "Ruta creada exitosamente" });
      }
    }
  });

  const updateMut = useUpdateTourRoute({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/tour-routes"] });
        setIsModalOpen(false);
        toast({ title: "Ruta actualizada exitosamente" });
      }
    }
  });

  const deleteMut = useDeleteTourRoute({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/tour-routes"] });
        toast({ title: "Ruta eliminada" });
      }
    }
  });

  const openNew = () => {
    setEditingRoute(null);
    setIsModalOpen(true);
  };

  const openEdit = (r: TourRoute) => {
    setEditingRoute(r);
    setIsModalOpen(true);
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Catálogo de Rutas</h1>
          <p className="text-muted-foreground text-sm mt-1">Configura los recorridos y sus tarifas</p>
        </div>
        <button onClick={openNew} className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
          <Plus className="w-5 h-5" /> Nueva Ruta
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-full py-12 text-center text-muted-foreground">Cargando rutas...</div>
        ) : routes?.map((route) => (
          <div key={route.id} className={`bg-card border ${route.active ? 'border-border' : 'border-border/50 opacity-60'} rounded-2xl shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col`}>
            <div className="p-5 flex-1">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center text-primary mb-2">
                  <MapIcon className="w-6 h-6" />
                </div>
                <div className="flex gap-1">
                  <BadgeStatus status={route.difficulty} label={route.difficulty === 'easy' ? 'Fácil' : route.difficulty === 'medium' ? 'Media' : 'Difícil'} />
                </div>
              </div>
              <h3 className="text-xl font-bold font-display text-foreground leading-tight">{route.name}</h3>
              <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{route.description || "Sin descripción"}</p>
              
              <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Duración</p>
                  <p className="font-semibold">{formatDuration(route.durationMinutes)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Precio Base</p>
                  <p className="font-semibold text-primary">{formatCurrency(route.priceBase)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Pasajeros Máx</p>
                  <p className="font-semibold">{route.maxPassengers} px</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Estado</p>
                  <p className="font-semibold">{route.active ? 'Activa' : 'Inactiva'}</p>
                </div>
              </div>
            </div>
            <div className="border-t border-border bg-muted/20 p-3 flex justify-end gap-2">
              <button onClick={() => openEdit(route)} className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors flex items-center gap-1 text-sm font-medium">
                <Edit className="w-4 h-4" /> Editar
              </button>
              <button 
                onClick={() => { if(confirm('¿Eliminar ruta?')) deleteMut.mutate({ id: route.id }) }}
                className="p-2 text-rose-600 hover:bg-rose-100 rounded-lg transition-colors flex items-center gap-1 text-sm font-medium"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-card w-full max-w-lg rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h2 className="text-xl font-display font-bold">{editingRoute ? 'Editar Ruta' : 'Nueva Ruta'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <div className="p-6 overflow-y-auto">
              <RouteForm 
                initialData={editingRoute} 
                onSubmit={(data) => {
                  if (editingRoute) updateMut.mutate({ id: editingRoute.id, data });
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

function RouteForm({ initialData, onSubmit, isPending }: any) {
  const { register, handleSubmit, formState: { errors } } = useForm<RouteFormValues>({
    resolver: zodResolver(routeSchema),
    defaultValues: initialData || { difficulty: 'easy', active: true, maxPassengers: 2 }
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-foreground">Nombre de la Ruta</label>
        <input {...register("name")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
        {errors.name && <span className="text-xs text-rose-500">{errors.name.message}</span>}
      </div>
      
      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-foreground">Descripción</label>
        <textarea {...register("description")} rows={3} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none resize-none" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Duración (minutos)</label>
          <input type="number" {...register("durationMinutes")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
          {errors.durationMinutes && <span className="text-xs text-rose-500">{errors.durationMinutes.message}</span>}
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Precio Base (COP)</label>
          <input type="number" {...register("priceBase")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
          {errors.priceBase && <span className="text-xs text-rose-500">{errors.priceBase.message}</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Dificultad</label>
          <select {...register("difficulty")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none">
            <option value="easy">Fácil</option>
            <option value="medium">Media</option>
            <option value="hard">Difícil</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Max Pasajeros por Moto</label>
          <input type="number" {...register("maxPassengers")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
        </div>
      </div>

      <div className="flex items-center gap-2 pt-2">
        <input type="checkbox" id="active" {...register("active")} className="w-4 h-4 rounded text-primary focus:ring-primary" />
        <label htmlFor="active" className="text-sm font-medium">Ruta Activa</label>
      </div>

      <div className="pt-4 border-t border-border flex justify-end">
        <button disabled={isPending} type="submit" className="px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold shadow-md hover:bg-primary/90 transition-colors disabled:opacity-50">
          {isPending ? 'Guardando...' : 'Guardar Ruta'}
        </button>
      </div>
    </form>
  );
}
