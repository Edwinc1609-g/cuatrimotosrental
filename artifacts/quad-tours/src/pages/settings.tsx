import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, Phone, Mail, Globe, MapPin, Hash, Upload, Save, RefreshCw, X, Palette, Tag, Plus, Pencil, Trash2, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBusinessSettings } from "@/contexts/BusinessSettingsContext";
import { useToast } from "@/hooks/use-toast";

import { authFetch as apiFetch } from "@/lib/auth-fetch";

function Field({
  label, icon: Icon, value, onChange, placeholder, type = "text", required = false
}: {
  label: string;
  icon?: React.FC<any>;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <div className="relative">
        {Icon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 pointer-events-none">
            <Icon className="w-4 h-4" />
          </div>
        )}
        <input
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className={cn(
            "w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all",
            Icon && "pl-9"
          )}
        />
      </div>
    </div>
  );
}

function ExpenseCategoriesSection() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: categories = [], isLoading } = useQuery({
    queryKey: ["/api/expense-categories"],
    queryFn: () => apiFetch("/api/expense-categories"),
  });

  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    try {
      await apiFetch("/api/expense-categories", { method: "POST", body: JSON.stringify({ name: newName.trim() }) });
      setNewName("");
      queryClient.invalidateQueries({ queryKey: ["/api/expense-categories"] });
      toast({ title: "Categoría creada" });
    } catch { toast({ title: "Error al crear categoría", variant: "destructive" }); }
    finally { setAdding(false); }
  };

  const handleUpdate = async (id: number) => {
    if (!editName.trim()) return;
    try {
      await apiFetch(`/api/expense-categories/${id}`, { method: "PUT", body: JSON.stringify({ name: editName.trim() }) });
      setEditId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/expense-categories"] });
      toast({ title: "Categoría actualizada" });
    } catch { toast({ title: "Error al actualizar", variant: "destructive" }); }
  };

  const handleToggle = async (id: number, active: boolean) => {
    try {
      await apiFetch(`/api/expense-categories/${id}`, { method: "PUT", body: JSON.stringify({ active: !active }) });
      queryClient.invalidateQueries({ queryKey: ["/api/expense-categories"] });
    } catch { toast({ title: "Error al actualizar", variant: "destructive" }); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("¿Eliminar esta categoría?")) return;
    try {
      await apiFetch(`/api/expense-categories/${id}`, { method: "DELETE" });
      queryClient.invalidateQueries({ queryKey: ["/api/expense-categories"] });
      toast({ title: "Categoría eliminada" });
    } catch { toast({ title: "Error al eliminar", variant: "destructive" }); }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6">
      <h2 className="font-bold text-sm mb-4 flex items-center gap-2">
        <Tag className="w-4 h-4 text-primary" />
        Categorías de Gastos
      </h2>

      {/* Add form */}
      <form onSubmit={handleAdd} className="flex gap-2 mb-4">
        <input
          value={newName}
          onChange={e => setNewName(e.target.value)}
          placeholder="Nueva categoría (ej: Combustible, Limpieza...)"
          className="flex-1 px-3 py-2 border border-border rounded-xl text-sm bg-background outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
        />
        <button
          type="submit"
          disabled={adding || !newName.trim()}
          className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" /> Agregar
        </button>
      </form>

      {isLoading ? (
        <p className="text-sm text-muted-foreground text-center py-4">Cargando...</p>
      ) : (categories as any[]).length === 0 ? (
        <div className="py-6 text-center text-muted-foreground text-sm border border-dashed border-border rounded-xl">
          <Tag className="w-7 h-7 mx-auto mb-2 opacity-30" />
          Sin categorías. Crea la primera para organizar tus gastos.
        </div>
      ) : (
        <div className="space-y-2">
          {(categories as any[]).map((cat: any) => (
            <div key={cat.id} className={cn("flex items-center gap-3 p-3 border rounded-xl transition-colors", cat.active ? "border-border bg-background" : "border-border/50 bg-muted/30 opacity-60")}>
              {editId === cat.id ? (
                <input
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") handleUpdate(cat.id); if (e.key === "Escape") setEditId(null); }}
                  autoFocus
                  className="flex-1 px-2 py-1 border border-primary/50 rounded-lg text-sm bg-background outline-none focus:ring-1 focus:ring-primary/30"
                />
              ) : (
                <span className="flex-1 text-sm font-medium">{cat.name}</span>
              )}
              <div className="flex items-center gap-1">
                {editId === cat.id ? (
                  <>
                    <button onClick={() => handleUpdate(cat.id)} className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-600 transition-colors"><Check className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setEditId(null)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"><X className="w-3.5 h-3.5" /></button>
                  </>
                ) : (
                  <>
                    <button onClick={() => { setEditId(cat.id); setEditName(cat.name); }} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => handleToggle(cat.id, cat.active)} className={cn("p-1.5 rounded-lg transition-colors text-xs font-bold px-2", cat.active ? "hover:bg-amber-50 text-amber-600" : "hover:bg-emerald-50 text-emerald-600")}>
                      {cat.active ? "Ocultar" : "Activar"}
                    </button>
                    <button onClick={() => handleDelete(cat.id)} className="p-1.5 rounded-lg hover:bg-rose-50 text-muted-foreground hover:text-rose-500 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground border-t border-border pt-3 mt-4">
        Las categorías activas aparecen al registrar un gasto. Las ocultas no aparecen pero se conservan en el historial.
      </p>
    </div>
  );
}

export default function SettingsPage() {
  const { settings, refresh } = useBusinessSettings();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [form, setForm] = useState({
    name: "",
    legalName: "",
    nit: "",
    address: "",
    city: "",
    phone: "",
    email: "",
    website: "",
    logoUrl: "",
    colorNoPago: "#ef4444",
    colorAnticipo: "#f59e0b",
    colorPagado: "#22c55e",
  });

  useEffect(() => {
    setForm({
      name: settings.name || "",
      legalName: settings.legalName || "",
      nit: settings.nit || "",
      address: settings.address || "",
      city: settings.city || "",
      phone: settings.phone || "",
      email: settings.email || "",
      website: settings.website || "",
      logoUrl: settings.logoUrl || "",
      colorNoPago: settings.colorNoPago || "#ef4444",
      colorAnticipo: settings.colorAnticipo || "#f59e0b",
      colorPagado: settings.colorPagado || "#22c55e",
    });
    setDirty(false);
  }, [settings]);

  function update(key: keyof typeof form) {
    return (value: string) => {
      setForm(prev => ({ ...prev, [key]: value }));
      setDirty(true);
    };
  }

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast({ title: "El nombre del establecimiento es requerido", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/api/business-settings", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      await refresh();
      setDirty(false);
      toast({ title: "Configuración guardada", description: "Los cambios ya son visibles en todo el sistema." });
    } catch (e: any) {
      toast({ title: "Error al guardar", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setForm({
      name: settings.name || "",
      legalName: settings.legalName || "",
      nit: settings.nit || "",
      address: settings.address || "",
      city: settings.city || "",
      phone: settings.phone || "",
      email: settings.email || "",
      website: settings.website || "",
      logoUrl: settings.logoUrl || "",
      colorNoPago: settings.colorNoPago || "#ef4444",
      colorAnticipo: settings.colorAnticipo || "#f59e0b",
      colorPagado: settings.colorPagado || "#22c55e",
    });
    setDirty(false);
  };

  return (
    <div className="max-w-3xl mx-auto py-4 sm:py-8 px-4 sm:px-6 space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Configuración del Establecimiento</h1>
          <p className="text-muted-foreground text-sm mt-1">
            La información aquí se muestra en todo el sistema y en los reportes.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          {dirty && (
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm bg-secondary text-secondary-foreground hover:bg-secondary/80 font-medium transition-colors"
            >
              <X className="w-4 h-4" />
              Descartar
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={saving || !dirty}
            className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm bg-primary text-primary-foreground font-bold hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </div>

      {/* Logo preview */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <h2 className="font-bold text-sm mb-4 flex items-center gap-2">
          <Upload className="w-4 h-4 text-primary" />
          Logo del establecimiento
        </h2>
        <div className="flex items-center gap-5">
          {/* Preview */}
          <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-border bg-muted/30 flex items-center justify-center overflow-hidden shrink-0">
            {form.logoUrl ? (
              <img
                src={form.logoUrl}
                alt="Logo"
                className="w-full h-full object-contain p-1"
                onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
              />
            ) : (
              <Building2 className="w-8 h-8 text-muted-foreground/40" />
            )}
          </div>
          <div className="flex-1 space-y-2">
            <label className="text-xs font-semibold text-muted-foreground block">URL del logo</label>
            <input
              type="url"
              value={form.logoUrl}
              onChange={e => update("logoUrl")(e.target.value)}
              placeholder="https://ejemplo.com/logo.png"
              className="w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20"
            />
            <p className="text-xs text-muted-foreground">
              Pega la URL de tu logo (PNG, SVG o JPG recomendado). Se mostrará en la barra lateral del sistema.
            </p>
          </div>
        </div>
      </div>

      {/* Basic info */}
      <div className="bg-card border border-border rounded-2xl p-6 space-y-5">
        <h2 className="font-bold text-sm flex items-center gap-2">
          <Building2 className="w-4 h-4 text-primary" />
          Información básica
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <Field
            label="Nombre del establecimiento"
            icon={Building2}
            value={form.name}
            onChange={update("name")}
            placeholder="QuadTours"
            required
          />
          <Field
            label="Razón social / Nombre legal"
            value={form.legalName}
            onChange={update("legalName")}
            placeholder="QuadTours S.A.S."
          />
          <Field
            label="NIT / Identificación fiscal"
            icon={Hash}
            value={form.nit}
            onChange={update("nit")}
            placeholder="900.123.456-7"
          />
          <Field
            label="Ciudad"
            icon={MapPin}
            value={form.city}
            onChange={update("city")}
            placeholder="Medellín, Antioquia"
          />
        </div>

        <Field
          label="Dirección"
          icon={MapPin}
          value={form.address}
          onChange={update("address")}
          placeholder="Carrera 45 #12-30, Barrio El Poblado"
        />
      </div>

      {/* Contact info */}
      <div className="bg-card border border-border rounded-2xl p-6 space-y-5">
        <h2 className="font-bold text-sm flex items-center gap-2">
          <Phone className="w-4 h-4 text-primary" />
          Contacto
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <Field
            label="Teléfono / WhatsApp"
            icon={Phone}
            value={form.phone}
            onChange={update("phone")}
            placeholder="+57 300 123 4567"
            type="tel"
          />
          <Field
            label="Correo electrónico"
            icon={Mail}
            value={form.email}
            onChange={update("email")}
            placeholder="info@quadtours.com"
            type="email"
          />
          <Field
            label="Sitio web"
            icon={Globe}
            value={form.website}
            onChange={update("website")}
            placeholder="https://www.quadtours.com"
            type="url"
          />
        </div>
      </div>

      {/* Reservation Colors */}
      <div className="bg-card border border-border rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="font-bold text-sm flex items-center gap-2">
            <Palette className="w-4 h-4 text-primary" />
            Colores de reservas en el calendario
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Los chips del calendario se colorean según el estado de pago de cada reserva. Haz clic en cada color para personalizarlo.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { key: "colorNoPago" as const, label: "Sin pago", desc: "Reserva creada, pago $0", defaultColor: "#ef4444" },
            { key: "colorAnticipo" as const, label: "Con anticipo", desc: "Pago parcial registrado", defaultColor: "#f59e0b" },
            { key: "colorPagado" as const, label: "Pagado total", desc: "Monto total recibido", defaultColor: "#22c55e" },
          ].map(({ key, label, desc, defaultColor }) => (
            <div key={key} className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-muted-foreground">{label}</label>
              <div className="flex items-center gap-3 p-3 border border-border rounded-xl bg-background">
                <div className="relative shrink-0">
                  <div
                    className="w-10 h-10 rounded-lg border-2 border-white shadow-md cursor-pointer transition-transform hover:scale-105"
                    style={{ backgroundColor: form[key] }}
                    onClick={() => document.getElementById(`color-${key}`)?.click()}
                  />
                  <input
                    id={`color-${key}`}
                    type="color"
                    value={form[key]}
                    onChange={e => { setForm(prev => ({ ...prev, [key]: e.target.value })); setDirty(true); }}
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold truncate">{desc}</div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[10px] font-mono text-muted-foreground uppercase">{form[key]}</span>
                    <button
                      type="button"
                      onClick={() => { setForm(prev => ({ ...prev, [key]: defaultColor })); setDirty(true); }}
                      className="text-[10px] text-muted-foreground hover:text-foreground underline underline-offset-2"
                      title="Restaurar color por defecto"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </div>
              {/* Preview chip */}
              <div
                className="text-white text-[11px] font-bold px-2 py-1 rounded text-center shadow-sm"
                style={{ backgroundColor: form[key] }}
              >
                {label}
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs text-muted-foreground border-t border-border pt-3">
          Las reservas canceladas siempre se muestran en rojo tachado, independiente de este ajuste.
        </p>
      </div>

      {/* Expense Categories */}
      <ExpenseCategoriesSection />

      {/* Preview card */}
      <div className="bg-muted/30 border border-border rounded-2xl p-6">
        <h2 className="font-bold text-sm text-muted-foreground mb-4">Vista previa en el sistema</h2>
        <div className="flex items-center gap-3 bg-card border border-border rounded-xl p-3">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shrink-0 overflow-hidden">
            {form.logoUrl ? (
              <img src={form.logoUrl} alt="Logo" className="w-full h-full object-contain p-0.5"
                onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
            ) : (
              <Building2 className="w-5 h-5 text-primary-foreground" />
            )}
          </div>
          <div>
            <p className="font-bold text-sm leading-tight">{form.name || "QuadTours"}</p>
            {form.city && <p className="text-xs text-muted-foreground leading-tight">{form.city}</p>}
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          Así aparecerá el nombre en la barra lateral y en los reportes del sistema.
        </p>
      </div>
    </div>
  );
}
