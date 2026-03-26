import { useState, useEffect, useRef } from "react";
import { Building2, Phone, Mail, Globe, MapPin, Hash, Upload, Save, RefreshCw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBusinessSettings } from "@/contexts/BusinessSettingsContext";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

async function apiFetch(path: string, opts?: RequestInit) {
  const r = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const body = r.status === 204 ? null : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body?.error || `HTTP ${r.status}`);
  return body;
}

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
    });
    setDirty(false);
  };

  return (
    <div className="max-w-3xl mx-auto py-8 px-6 space-y-8">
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
