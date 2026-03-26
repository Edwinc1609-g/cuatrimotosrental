import { useState } from "react";
import { Users, Plus, Shield, Compass, UserCheck, UserX, KeyRound, Pencil, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "@/hooks/use-toast";
import { authFetch } from "@/lib/auth-fetch";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

type CompanyUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  active: boolean;
  createdAt: string;
};

const ROLES = [
  { value: "admin", label: "Admin", icon: Shield, color: "text-violet-600 bg-violet-50 border-violet-200" },
  { value: "guide", label: "Guía", icon: Compass, color: "text-emerald-600 bg-emerald-50 border-emerald-200" },
  { value: "staff", label: "Staff", icon: UserCheck, color: "text-blue-600 bg-blue-50 border-blue-200" },
];

function getRoleMeta(role: string) {
  return ROLES.find(r => r.value === role) ?? ROLES[2];
}

const createSchema = z.object({
  name: z.string().min(2, "Mínimo 2 caracteres"),
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Mínimo 6 caracteres"),
  role: z.enum(["admin", "guide", "staff"]),
});

const editSchema = z.object({
  name: z.string().min(2, "Mínimo 2 caracteres"),
  role: z.enum(["admin", "guide", "staff"]),
  password: z.string().optional(),
});

function useUsers() {
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
  return useQuery<CompanyUser[]>({
    queryKey: ["/api/users"],
    queryFn: () => authFetch(`${base}/api/users`).then(r => {
      if (!r.ok) throw new Error("Error al cargar usuarios");
      return r.json();
    }),
  });
}

export default function UsersPage() {
  const { data: users, isLoading } = useUsers();
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [editUser, setEditUser] = useState<CompanyUser | null>(null);
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

  const deactivateMut = useMutation({
    mutationFn: (id: number) => authFetch(`${base}/api/users/${id}`, { method: "DELETE" }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Usuario desactivado" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const activateMut = useMutation({
    mutationFn: (id: number) => authFetch(`${base}/api/users/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: true }) }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Usuario activado" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const activeUsers = users?.filter(u => u.active) ?? [];
  const inactiveUsers = users?.filter(u => !u.active) ?? [];

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Usuarios</h1>
          <p className="text-muted-foreground text-sm mt-1">Gestión del equipo de tu empresa</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
          <Plus className="w-5 h-5" /> Nuevo Usuario
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {ROLES.map(role => {
          const count = users?.filter(u => u.role === role.value && u.active).length ?? 0;
          const Icon = role.icon;
          return (
            <div key={role.value} className={`border rounded-2xl p-4 flex items-center gap-4 ${role.color}`}>
              <Icon className="w-8 h-8" />
              <div>
                <p className="font-bold text-2xl">{count}</p>
                <p className="text-sm font-medium">{role.label}{count !== 1 ? "s" : ""} activos</p>
              </div>
            </div>
          );
        })}
      </div>

      {isLoading ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center text-muted-foreground">Cargando...</div>
      ) : (
        <div className="space-y-6">
          <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-border bg-muted/20">
              <h2 className="font-semibold flex items-center gap-2"><Users className="w-4 h-4"/> Usuarios activos ({activeUsers.length})</h2>
            </div>
            {activeUsers.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">No hay usuarios activos</div>
            ) : (
              <div className="divide-y divide-border">
                {activeUsers.map(user => <UserRow key={user.id} user={user} onEdit={() => setEditUser(user)} onDeactivate={() => { if (confirm(`¿Desactivar a ${user.name}?`)) deactivateMut.mutate(user.id); }} />)}
              </div>
            )}
          </div>

          {inactiveUsers.length > 0 && (
            <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden opacity-60">
              <div className="p-4 border-b border-border bg-muted/20">
                <h2 className="font-semibold flex items-center gap-2 text-muted-foreground"><UserX className="w-4 h-4"/> Inactivos ({inactiveUsers.length})</h2>
              </div>
              <div className="divide-y divide-border">
                {inactiveUsers.map(user => <UserRow key={user.id} user={user} inactive onActivate={() => activateMut.mutate(user.id)} />)}
              </div>
            </div>
          )}
        </div>
      )}

      <AnimatePresence>
        {showCreate && <CreateUserPanel onClose={() => setShowCreate(false)} />}
        {editUser && <EditUserPanel user={editUser} onClose={() => setEditUser(null)} />}
      </AnimatePresence>
    </div>
  );
}

function UserRow({ user, onEdit, onDeactivate, onActivate, inactive }: { user: CompanyUser, onEdit?: () => void, onDeactivate?: () => void, onActivate?: () => void, inactive?: boolean }) {
  const meta = getRoleMeta(user.role);
  const Icon = meta.icon;
  return (
    <div className="px-6 py-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-sm">
          {user.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
        </div>
        <div>
          <p className="font-semibold text-foreground">{user.name}</p>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 ml-auto">
        <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${meta.color}`}>
          <Icon className="w-3 h-3" /> {meta.label}
        </span>
        {inactive ? (
          <button onClick={onActivate} className="px-3 py-1.5 rounded-lg border border-border text-sm text-muted-foreground hover:bg-muted">Activar</button>
        ) : (
          <div className="flex items-center gap-1">
            <button onClick={onEdit} className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Editar">
              <Pencil className="w-4 h-4" />
            </button>
            <button onClick={onDeactivate} className="p-2 rounded-lg hover:bg-rose-50 text-muted-foreground hover:text-rose-600 transition-colors" title="Desactivar">
              <UserX className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function CreateUserPanel({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(createSchema),
    defaultValues: { role: "guide" as const },
  });

  const createMut = useMutation({
    mutationFn: (data: any) => authFetch(`${base}/api/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then(async r => {
      if (!r.ok) { const err = await r.json(); throw new Error(err.error || "Error"); }
      return r.json();
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Usuario creado exitosamente" });
      onClose();
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 25, stiffness: 200 }} className="fixed inset-y-0 right-0 w-full max-w-md bg-card border-l border-border shadow-2xl z-50 flex flex-col">
        <div className="p-6 border-b border-border bg-muted/10 flex justify-between items-center">
          <h2 className="text-xl font-display font-bold">Nuevo Usuario</h2>
          <button onClick={onClose} className="p-2 text-muted-foreground hover:bg-muted rounded-full"><X className="w-5 h-5"/></button>
        </div>
        <form onSubmit={handleSubmit(d => createMut.mutate(d))} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Nombre completo</label>
            <input {...register("name")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" placeholder="Ej: Carlos López" />
            {errors.name && <span className="text-xs text-rose-500">{errors.name.message}</span>}
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Email</label>
            <input {...register("email")} type="email" className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" placeholder="carlos@empresa.com" />
            {errors.email && <span className="text-xs text-rose-500">{errors.email.message}</span>}
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold flex items-center gap-2"><KeyRound className="w-4 h-4"/> Contraseña inicial</label>
            <input {...register("password")} type="password" className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" placeholder="Mínimo 6 caracteres" />
            {errors.password && <span className="text-xs text-rose-500">{errors.password.message}</span>}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold">Rol</label>
            <div className="grid grid-cols-3 gap-2">
              {ROLES.map(role => {
                const Icon = role.icon;
                return (
                  <label key={role.value} className="cursor-pointer">
                    <input {...register("role")} type="radio" value={role.value} className="sr-only peer" />
                    <div className={`border-2 rounded-xl p-3 flex flex-col items-center gap-1 text-center transition-all peer-checked:border-primary peer-checked:bg-primary/5 border-border hover:border-primary/50`}>
                      <Icon className="w-5 h-5 text-muted-foreground peer-checked:text-primary" />
                      <span className="text-xs font-semibold">{role.label}</span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="pt-4 border-t border-border">
            <button disabled={createMut.isPending} type="submit" className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90 disabled:opacity-50">
              {createMut.isPending ? "Creando..." : "Crear Usuario"}
            </button>
          </div>
        </form>
      </motion.div>
    </>
  );
}

function EditUserPanel({ user, onClose }: { user: CompanyUser, onClose: () => void }) {
  const queryClient = useQueryClient();
  const base = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(editSchema),
    defaultValues: { name: user.name, role: user.role as any, password: "" },
  });

  const editMut = useMutation({
    mutationFn: (data: any) => {
      const payload: any = { name: data.name, role: data.role };
      if (data.password) payload.password = data.password;
      return authFetch(`${base}/api/users/${user.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then(async r => {
        if (!r.ok) { const err = await r.json(); throw new Error(err.error || "Error"); }
        return r.json();
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Usuario actualizado" });
      onClose();
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 25, stiffness: 200 }} className="fixed inset-y-0 right-0 w-full max-w-md bg-card border-l border-border shadow-2xl z-50 flex flex-col">
        <div className="p-6 border-b border-border bg-muted/10 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-display font-bold">Editar Usuario</h2>
            <p className="text-sm text-muted-foreground">{user.email}</p>
          </div>
          <button onClick={onClose} className="p-2 text-muted-foreground hover:bg-muted rounded-full"><X className="w-5 h-5"/></button>
        </div>
        <form onSubmit={handleSubmit(d => editMut.mutate(d))} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Nombre completo</label>
            <input {...register("name")} className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" />
            {errors.name && <span className="text-xs text-rose-500">{errors.name.message}</span>}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold">Rol</label>
            <div className="grid grid-cols-3 gap-2">
              {ROLES.map(role => {
                const Icon = role.icon;
                return (
                  <label key={role.value} className="cursor-pointer">
                    <input {...register("role")} type="radio" value={role.value} className="sr-only peer" />
                    <div className="border-2 rounded-xl p-3 flex flex-col items-center gap-1 text-center transition-all peer-checked:border-primary peer-checked:bg-primary/5 border-border hover:border-primary/50">
                      <Icon className="w-5 h-5 text-muted-foreground peer-checked:text-primary" />
                      <span className="text-xs font-semibold">{role.label}</span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold flex items-center gap-2"><KeyRound className="w-4 h-4"/> Nueva contraseña <span className="text-muted-foreground font-normal">(dejar vacío para no cambiar)</span></label>
            <input {...register("password")} type="password" className="w-full px-3 py-2 bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none" placeholder="Mínimo 6 caracteres" />
            {errors.password && <span className="text-xs text-rose-500">{errors.password.message}</span>}
          </div>
          <div className="pt-4 border-t border-border">
            <button disabled={editMut.isPending} type="submit" className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90 disabled:opacity-50">
              {editMut.isPending ? "Guardando..." : "Guardar Cambios"}
            </button>
          </div>
        </form>
      </motion.div>
    </>
  );
}
