import React, { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  CalendarDays, 
  Map as MapIcon,
  Bike, 
  Wrench, 
  BarChart3, 
  Building2,
  Ticket,
  LockOpen,
  Lock,
  DollarSign,
  Plus,
  Minus,
  Bell,
  Search,
  ChevronDown,
  Settings,
  LogOut,
  UserCircle2,
  RefreshCw,
  Eye,
  History,
  ClipboardList,
  Home,
  CreditCard,
  Users,
  ContactRound,
  Menu,
  X,
  Receipt,
  TrendingUp,
  Package,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useGetCurrentCashSession, useOpenCashSession } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { CloseCashModal } from "@/components/ui/close-cash-modal";
import { useBusinessSettings } from "@/contexts/BusinessSettingsContext";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/auth-fetch";

function formatCOP(amount: number) {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(amount);
}

// ─── Left icon sidebar items ───────────────────────────────────────────────
type SidebarItem = {
  href: string;
  icon: React.ComponentType<any>;
  label: string;
  children?: { href: string; label: string }[];
};

const sidebarIcons: SidebarItem[] = [
  { href: "/", icon: Home, label: "Dashboard" },
  { href: "/calendar", icon: CalendarDays, label: "Calendario" },
  { href: "/reservations", icon: Ticket, label: "Reservas" },
  { href: "/motos", icon: Bike, label: "Motos" },
  { href: "/routes", icon: MapIcon, label: "Rutas" },
  { href: "/alliances", icon: Building2, label: "Alianzas" },
  { href: "/maintenance", icon: Wrench, label: "Mantenimiento" },
  { href: "/income", icon: TrendingUp, label: "Ingresos", children: [
    { href: "/income/debtors", label: "Quién me debe" },
  ] },
  { href: "/paquetes", icon: Package, label: "Paquetes" },
  { href: "/expenses", icon: Receipt, label: "Gastos", children: [
    { href: "/expenses/creditors", label: "A quién le debo" },
  ] },
  { href: "/reports", icon: BarChart3, label: "Reportes" },
  { href: "/payment-methods", icon: CreditCard, label: "Medios de Pago" },
  { href: "/clients", icon: ContactRound, label: "Clientes" },
  { href: "/users", icon: Users, label: "Usuarios" },
];

// ─── Bottom nav (mobile) — top 4 + "Más" ──────────────────────────────────
const bottomNavItems = [
  { href: "/", icon: Home, label: "Inicio" },
  { href: "/calendar", icon: CalendarDays, label: "Calendario" },
  { href: "/reservations", icon: Ticket, label: "Reservas" },
  { href: "/clients", icon: ContactRound, label: "Clientes" },
];

// ─── Secondary tabs per section ───────────────────────────────────────────
const sectionTabs: Record<string, { href: string; label: string; icon: React.FC<any> }[]> = {
  "/calendar": [
    { href: "/calendar", label: "Calendario", icon: CalendarDays },
    { href: "/reservations", label: "Reservas", icon: Ticket },
    { href: "/maintenance", label: "Mantenimiento", icon: Wrench },
    { href: "/reports", label: "Reportes", icon: BarChart3 },
  ],
  "/reservations": [
    { href: "/calendar", label: "Calendario", icon: CalendarDays },
    { href: "/reservations", label: "Reservas", icon: Ticket },
    { href: "/maintenance", label: "Mantenimiento", icon: Wrench },
    { href: "/reports", label: "Reportes", icon: BarChart3 },
  ],
  "/": [
    { href: "/calendar", label: "Calendario", icon: CalendarDays },
    { href: "/reservations", label: "Reservas", icon: Ticket },
    { href: "/maintenance", label: "Mantenimiento", icon: Wrench },
    { href: "/reports", label: "Reportes", icon: BarChart3 },
  ],
};

// ─── Cash History Modal ────────────────────────────────────────────────────
function CashHistoryModal({ onClose }: { onClose: () => void }) {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [expandedTxs, setExpandedTxs] = useState<Record<number, any[]>>({});
  const [loadingTxs, setLoadingTxs] = useState<number | null>(null);

  useEffect(() => {
    authFetch("/api/cash-sessions")
      .then((data: any[]) => setSessions([...data].reverse()))
      .catch(() => setSessions([]))
      .finally(() => setLoading(false));
  }, []);

  const toggleSession = async (id: number) => {
    if (expandedId === id) { setExpandedId(null); return; }
    setExpandedId(id);
    if (!expandedTxs[id]) {
      setLoadingTxs(id);
      try {
        const detail = await authFetch(`/api/cash-sessions/${id}`);
        setExpandedTxs(prev => ({ ...prev, [id]: detail.transactions || [] }));
      } catch { setExpandedTxs(prev => ({ ...prev, [id]: [] })); }
      finally { setLoadingTxs(null); }
    }
  };

  const fmtDate = (iso: string) => {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.18 }}
        className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col z-10"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center">
              <History className="w-4.5 h-4.5 text-primary" />
            </div>
            <div>
              <h2 className="font-bold text-base leading-tight">Historial de Caja</h2>
              <p className="text-xs text-muted-foreground">Sesiones anteriores</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-muted transition-colors text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-4 space-y-2">
          {loading && (
            <div className="py-16 text-center text-muted-foreground text-sm flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" /> Cargando historial...
            </div>
          )}

          {!loading && sessions.length === 0 && (
            <div className="py-16 text-center text-muted-foreground text-sm">
              <History className="w-10 h-10 mx-auto mb-3 opacity-20" />
              <p>No hay sesiones de caja registradas</p>
            </div>
          )}

          {sessions.map((s: any) => {
            const isExpanded = expandedId === s.id;
            const net = (s.openingBalance || 0) + (s.totalIncome || 0) - (s.totalExpenses || 0);
            const txs = expandedTxs[s.id] || [];

            return (
              <div key={s.id} className="border border-border rounded-xl overflow-hidden">
                {/* Session row */}
                <button
                  className="w-full text-left px-4 py-3 hover:bg-muted/30 transition-colors flex items-center gap-3"
                  onClick={() => toggleSession(s.id)}
                >
                  {/* Status dot */}
                  <div className={cn("w-2 h-2 rounded-full shrink-0", s.status === "open" ? "bg-emerald-500" : "bg-slate-400")} />

                  {/* Date & operator */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold">{fmtDate(s.openedAt)}</span>
                      {s.status === "open" && (
                        <span className="text-xs bg-emerald-100 text-emerald-700 font-semibold rounded-full px-2 py-0.5">Activa</span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Operador: {s.openedBy || "—"}
                      {s.closedAt && <> · Cerrada: {fmtDate(s.closedAt)}</>}
                    </p>
                  </div>

                  {/* Amounts */}
                  <div className="hidden sm:flex items-center gap-5 text-right shrink-0">
                    <div>
                      <p className="text-xs text-muted-foreground">Apertura</p>
                      <p className="text-sm font-semibold">{formatCOP(s.openingBalance || 0)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Ingresos</p>
                      <p className="text-sm font-semibold text-emerald-600">{formatCOP(s.totalIncome || 0)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Egresos</p>
                      <p className="text-sm font-semibold text-rose-600">{formatCOP(s.totalExpenses || 0)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Balance</p>
                      <p className={cn("text-sm font-bold", net >= 0 ? "text-emerald-600" : "text-rose-600")}>{formatCOP(net)}</p>
                    </div>
                  </div>

                  <ChevronDown className={cn("w-4 h-4 text-muted-foreground shrink-0 ml-2 transition-transform", isExpanded && "rotate-180")} />
                </button>

                {/* Mobile amounts */}
                {isExpanded && (
                  <div className="sm:hidden grid grid-cols-4 gap-2 px-4 pb-2 border-b border-border text-center">
                    {[["Apertura", s.openingBalance || 0, ""], ["Ingresos", s.totalIncome || 0, "text-emerald-600"], ["Egresos", s.totalExpenses || 0, "text-rose-600"], ["Balance", net, net >= 0 ? "text-emerald-600" : "text-rose-600"]].map(([lbl, val, cls]: any) => (
                      <div key={lbl}>
                        <p className="text-xs text-muted-foreground">{lbl}</p>
                        <p className={cn("text-xs font-bold", cls)}>{formatCOP(val)}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Transactions */}
                {isExpanded && (
                  <div className="bg-muted/20 border-t border-border">
                    {loadingTxs === s.id ? (
                      <div className="py-6 text-center text-muted-foreground text-xs flex items-center justify-center gap-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Cargando movimientos...
                      </div>
                    ) : txs.length === 0 ? (
                      <div className="py-5 text-center text-muted-foreground text-xs">Sin movimientos registrados</div>
                    ) : (
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-muted-foreground">
                            <th className="px-4 py-2 text-left font-semibold">Descripción</th>
                            <th className="px-4 py-2 text-left font-semibold hidden sm:table-cell">Categoría</th>
                            <th className="px-4 py-2 text-left font-semibold hidden sm:table-cell">Hora</th>
                            <th className="px-4 py-2 text-right font-semibold">Monto</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {txs.map((t: any) => (
                            <tr key={t.id} className="hover:bg-muted/30">
                              <td className="px-4 py-2.5">{t.description || "—"}</td>
                              <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground capitalize">{t.category || t.type}</td>
                              <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground">
                                {t.createdAt ? new Date(t.createdAt).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }) : "—"}
                              </td>
                              <td className={cn("px-4 py-2.5 text-right font-bold", t.type === "income" ? "text-emerald-600" : "text-rose-600")}>
                                {t.type === "income" ? "+" : "−"}{formatCOP(t.amount || 0)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}

// ─── Cash status widget (center of header) ────────────────────────────────
function CashWidget() {
  const queryClient = useQueryClient();
  const { data: session } = useGetCurrentCashSession();
  const openSession = useOpenCashSession();

  const [showOpenForm, setShowOpenForm] = useState(false);
  const [openingBalance, setOpeningBalance] = useState("");
  const [operatorName, setOperatorName] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setShowOpenForm(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const isOpen = session?.status === "open";
  const balance = isOpen
    ? (session?.openingBalance || 0) + (session?.totalIncome || 0) - (session?.totalExpenses || 0)
    : 0;

  const handleOpen = async () => {
    if (!operatorName.trim()) return;
    await openSession.mutateAsync({ data: { openingBalance: parseFloat(openingBalance) || 0, openedBy: operatorName } });
    queryClient.invalidateQueries();
    setShowOpenForm(false);
    setOpeningBalance("");
    setOperatorName("");
  };

  const handleClosed = () => {
    queryClient.invalidateQueries();
    setShowCloseModal(false);
  };

  return (
    <>
      <div ref={ref} className="relative flex items-center gap-0">
        {/* Desktop: full cash info */}
        <div className="hidden sm:flex items-center gap-0">
          {isOpen ? (
            <div className="flex items-center gap-4 px-4 py-1.5 border-x border-border/60">
              <div className="text-xs">
                <div className="text-muted-foreground leading-none mb-0.5">Caja activa</div>
                <div className="font-bold text-foreground leading-none">{session?.openedBy || "Operador"}</div>
              </div>
              <div className="text-xs">
                <div className="text-muted-foreground leading-none mb-0.5">Balance:</div>
                <div className="font-bold text-emerald-600 leading-none">{formatCOP(balance)}</div>
              </div>
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <button title="Ingresos" className="p-1.5 rounded-lg hover:bg-muted transition-colors">
                  <Plus className="w-3.5 h-3.5 text-emerald-500" />
                </button>
                <button title="Gastos" className="p-1.5 rounded-lg hover:bg-muted transition-colors">
                  <Minus className="w-3.5 h-3.5 text-red-500" />
                </button>
                <button title="Ver historial de caja" onClick={() => setShowHistoryModal(true)} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
                  <History className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 px-4 py-1.5 border-x border-border/60">
              <div className="text-xs text-amber-600 font-medium flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                Caja cerrada
              </div>
            </div>
          )}
        </div>

        {/* Mobile: compact cash icon */}
        <div className="sm:hidden flex items-center px-2">
          <div className={cn("flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg",
            isOpen ? "text-emerald-600 bg-emerald-50" : "text-amber-600 bg-amber-50"
          )}>
            {isOpen ? <LockOpen className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span className="hidden xs:inline">{isOpen ? "Abierta" : "Cerrada"}</span>
          </div>
        </div>

        {/* Action button */}
        <button
          onClick={() => isOpen ? setShowCloseModal(true) : setShowOpenForm(v => !v)}
          className={cn(
            "flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all mx-1 sm:mx-2",
            isOpen
              ? "bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200"
              : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
          )}
        >
          {isOpen ? (
            <><Lock className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Cerrar la caja</span></>
          ) : (
            <><LockOpen className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Abrir caja</span></>
          )}
        </button>

        {/* Open cash form dropdown */}
        <AnimatePresence>
          {showOpenForm && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-72 bg-card border border-border rounded-2xl shadow-xl z-50 p-5"
            >
              <div className="flex items-center gap-2 mb-4">
                <LockOpen className="w-4 h-4 text-emerald-500" /> 
                <h3 className="font-bold text-sm">Abrir Caja</h3>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">Operador</label>
                  <input
                    value={operatorName}
                    onChange={e => setOperatorName(e.target.value)}
                    placeholder="Nombre del operador"
                    className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">Saldo inicial ($)</label>
                  <input
                    type="number"
                    value={openingBalance}
                    onChange={e => setOpeningBalance(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <button
                  onClick={handleOpen}
                  disabled={openSession.isPending || !operatorName.trim()}
                  className="w-full py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-bold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                >
                  {openSession.isPending ? "..." : "Abrir Caja"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {showCloseModal && (
          <CloseCashModal
            session={session}
            onClose={() => setShowCloseModal(false)}
            onClosed={handleClosed}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showHistoryModal && (
          <CashHistoryModal onClose={() => setShowHistoryModal(false)} />
        )}
      </AnimatePresence>
    </>
  );
}

// ─── Main layout ──────────────────────────────────────────────────────────
export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { settings } = useBusinessSettings();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedSidebarMenus, setExpandedSidebarMenus] = useState<Record<string, boolean>>({});

  const toggleSidebarMenu = (href: string) => {
    const childIsActive = sidebarIcons.find(item => item.href === href)?.children?.some(child => child.href === location) ?? false;
    setExpandedSidebarMenus(current => ({ ...current, [href]: !(current[href] ?? childIsActive) }));
  };

  // Close mobile menu on navigation
  useEffect(() => { setMobileMenuOpen(false); }, [location]);

  const tabs = sectionTabs[location] || sectionTabs["/"];

  const initials = settings.name
    .split(/\s+/)
    .map(w => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase() || "QT";

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">

      {/* ── Hover-expand left sidebar (desktop only) ─────────────────── */}
      <div className="hidden lg:block shrink-0 relative w-16">
        <aside className="group absolute inset-y-0 left-0 flex flex-col bg-sidebar border-r border-sidebar-border z-30 py-3 gap-0.5 overflow-hidden transition-[width,box-shadow] duration-200 ease-in-out w-16 hover:w-56 hover:shadow-xl">

          {/* Logo + company name */}
          <Link href="/">
            <div className="mb-3 mt-1 flex items-center gap-3 px-3.5 cursor-pointer">
              <div className="w-9 h-9 shrink-0 bg-primary rounded-xl flex items-center justify-center overflow-hidden">
                {settings.logoUrl ? (
                  <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-contain p-0.5"
                    onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                ) : (
                  <Bike className="w-5 h-5 text-primary-foreground" />
                )}
              </div>
              <span className="font-bold text-sm text-sidebar-foreground whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 truncate">
                {settings.name}
              </span>
            </div>
          </Link>

          {/* Nav items — scrollable */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-sidebar-border/60 [&::-webkit-scrollbar-track]:transparent flex flex-col gap-0.5">
            {sidebarIcons.map(({ href, icon: Icon, label, children }) => {
              const childIsActive = children?.some(child => child.href === location) ?? false;
              const isActive = location === href || childIsActive;
              const isExpanded = expandedSidebarMenus[href] ?? childIsActive;
              return (
                <div key={href} className="relative">
                  <Link href={href}>
                    <span
                      className={cn(
                        "flex items-center gap-3 mx-1.5 px-2.5 h-10 rounded-xl transition-all cursor-pointer",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-md"
                          : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                      )}
                    >
                      <Icon className="w-5 h-5 shrink-0" />
                      <span className="text-sm font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                        {label}
                      </span>
                    </span>
                  </Link>
                  {children && (
                    <button type="button" onClick={() => toggleSidebarMenu(href)} aria-label={`Mostrar opciones de ${label}`}
                      aria-expanded={isExpanded}
                      className="absolute right-2 top-2 p-1 rounded-md text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground opacity-0 group-hover:opacity-100 transition-all">
                      <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", isExpanded && "rotate-180")} />
                    </button>
                  )}
                  {children && isExpanded && (
                    <div className="ml-10 mr-2 border-l border-sidebar-border pl-2 py-1 space-y-0.5">
                      {children.map(child => (
                        <Link key={child.href} href={child.href}>
                          <span className={cn(
                            "block px-2 py-2 rounded-lg text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-colors cursor-pointer",
                            location === child.href
                              ? "text-primary bg-primary/10"
                              : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                          )}>
                            {child.label}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom: settings + avatar */}
          <div className="mt-auto flex flex-col gap-0.5">
            <Link href="/settings">
              <span
                className={cn(
                  "flex items-center gap-3 mx-1.5 px-2.5 h-10 rounded-xl transition-all cursor-pointer",
                  location === "/settings"
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                )}
              >
                <Settings className="w-5 h-5 shrink-0" />
                <span className="text-sm font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                  Configuración
                </span>
              </span>
            </Link>
            <div className="flex items-center gap-3 mx-1.5 px-2.5 h-10">
              <div className="w-9 h-9 shrink-0 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-xs overflow-hidden">
                {settings.logoUrl ? (
                  <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-contain p-0.5"
                    onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                ) : initials}
              </div>
              <span className="text-xs font-semibold text-sidebar-foreground whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 truncate">
                {settings.name}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* ── Right side: header + tabs + content ──────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* ── Top header ─────────────────────────────────────────────── */}
        <header className="flex items-center justify-between h-14 px-3 sm:px-4 bg-background border-b border-border z-30 shrink-0">
          {/* Left: Brand name */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Mobile logo mark */}
            <div className="lg:hidden w-8 h-8 bg-primary rounded-xl flex items-center justify-center overflow-hidden shrink-0">
              {settings.logoUrl ? (
                <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-contain p-0.5"
                  onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
              ) : (
                <Bike className="w-4 h-4 text-primary-foreground" />
              )}
            </div>
            <span className="font-bold text-base sm:text-xl tracking-tight text-foreground truncate">{settings.name}</span>
          </div>

          {/* Center: Cash widget */}
          <div className="flex items-center">
            <CashWidget />
          </div>

          {/* Right: User + logout */}
          <div className="flex items-center gap-1 sm:gap-2 flex-1 justify-end">
            {user && (
              <div className="hidden md:flex flex-col items-end leading-none">
                <span className="text-xs font-semibold text-foreground truncate max-w-[100px]">{user.name}</span>
                <span className="text-[10px] text-muted-foreground truncate max-w-[100px]">{user.email}</span>
              </div>
            )}
            <div className="w-8 h-8 bg-primary rounded-xl flex items-center justify-center text-primary-foreground text-xs font-bold overflow-hidden" title={user?.name}>
              {user?.name?.charAt(0).toUpperCase() || initials}
            </div>
            <button
              onClick={logout}
              title="Cerrar sesión"
              className="w-8 h-8 rounded-xl flex items-center justify-center text-muted-foreground hover:bg-red-50 hover:text-red-500 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* ── Secondary tab navigation ───────────────────────────────── */}
        <nav className="flex items-center px-2 sm:px-4 h-11 border-b border-border bg-background shrink-0 overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-0.5 min-w-max">
            {tabs.map(({ href, label, icon: Icon }) => {
              const isActive = location === href;
              return (
                <Link key={href} href={href}>
                  <span className={cn(
                    "flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer whitespace-nowrap",
                    isActive
                      ? "text-primary border-b-2 border-primary bg-primary/5"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}>
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* ── Page content ───────────────────────────────────────────── */}
        <main className="flex-1 overflow-y-auto bg-background pb-16 lg:pb-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={location}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="h-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* ── Bottom navigation bar (mobile only) ──────────────────────── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur border-t border-border safe-area-inset-bottom">
        <div className="flex items-center justify-around h-16 px-1">
          {bottomNavItems.map(({ href, icon: Icon, label }) => {
            const isActive = location === href;
            return (
              <Link key={href} href={href}>
                <button className={cn(
                  "flex flex-col items-center justify-center gap-0.5 px-4 py-1.5 rounded-xl transition-all min-w-[56px]",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}>
                  <div className={cn(
                    "w-10 h-6 flex items-center justify-center rounded-full transition-all",
                    isActive && "bg-primary/10"
                  )}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-medium leading-none">{label}</span>
                </button>
              </Link>
            );
          })}

          {/* "Más" button */}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 px-4 py-1.5 rounded-xl transition-all min-w-[56px]",
              mobileMenuOpen ? "text-primary" : "text-muted-foreground"
            )}
          >
            <div className={cn(
              "w-10 h-6 flex items-center justify-center rounded-full transition-all",
              mobileMenuOpen && "bg-primary/10"
            )}>
              <Menu className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-medium leading-none">Más</span>
          </button>
        </div>
      </nav>

      {/* ── Mobile full-menu drawer ───────────────────────────────────── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="lg:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-background rounded-t-3xl border-t border-border shadow-2xl max-h-[80vh] overflow-y-auto"
            >
              {/* Handle */}
              <div className="flex justify-center pt-3 pb-2">
                <div className="w-10 h-1 bg-muted-foreground/30 rounded-full" />
              </div>

              {/* Header */}
              <div className="flex items-center justify-between px-5 pb-3">
                <div>
                  <p className="font-bold text-base">{settings.name}</p>
                  <p className="text-xs text-muted-foreground">{user?.name} · {user?.role}</p>
                </div>
                <button onClick={() => setMobileMenuOpen(false)} className="p-2 rounded-full hover:bg-muted text-muted-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Nav items grid */}
              <div className="px-4 pb-4 grid grid-cols-3 gap-2">
                {sidebarIcons.map(({ href, icon: Icon, label, children }) => {
                  const childIsActive = children?.some(child => child.href === location) ?? false;
                  const isActive = location === href || childIsActive;
                  const isExpanded = expandedSidebarMenus[href] ?? childIsActive;
                  const itemContent = (
                    <button
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "w-full flex flex-col items-center gap-1.5 py-4 px-2 rounded-2xl transition-all text-center",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-md"
                          : "bg-muted/50 text-foreground hover:bg-muted"
                      )}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-[11px] font-medium leading-tight">{label}</span>
                    </button>
                  );
                  if (children) {
                    return (
                      <div key={href} className="col-span-3 grid grid-cols-3 gap-2">
                        <Link href={href} className="col-span-2">{itemContent}</Link>
                        <button type="button" onClick={() => toggleSidebarMenu(href)} aria-expanded={isExpanded}
                          className="flex flex-col items-center justify-center gap-1.5 py-3 rounded-2xl bg-muted/50 text-muted-foreground">
                          <ChevronDown className={cn("w-4 h-4 transition-transform", isExpanded && "rotate-180")} />
                          <span className="text-[10px]">{isExpanded ? "Ocultar" : "Opciones"}</span>
                        </button>
                        {isExpanded && children.map(child => (
                          <Link key={child.href} href={child.href}>
                            <button onClick={() => setMobileMenuOpen(false)} className={cn(
                              "w-full py-3 px-2 rounded-xl text-xs font-semibold text-center transition-colors",
                              location === child.href ? "bg-primary/10 text-primary" : "bg-muted/50 text-foreground hover:bg-muted",
                            )}>
                              {child.label}
                            </button>
                          </Link>
                        ))}
                      </div>
                    );
                  }
                  return (
                    <Link key={href} href={href}>
                      {itemContent}
                    </Link>
                  );
                })}
              </div>

              {/* Bottom actions */}
              <div className="border-t border-border mx-4 pt-3 pb-6 flex gap-3">
                <Link href="/settings" className="flex-1">
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-medium transition-colors",
                      location === "/settings" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground hover:bg-muted/80"
                    )}
                  >
                    <Settings className="w-4 h-4" />
                    Configuración
                  </button>
                </Link>
                <button
                  onClick={() => { setMobileMenuOpen(false); logout(); }}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-medium bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Cerrar sesión
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
