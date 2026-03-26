import React, { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  CalendarDays, 
  Map as MapIcon,
  Bike, 
  Wallet, 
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
  CreditCard
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useGetCurrentCashSession, useOpenCashSession, useCloseCashSession } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

function formatCOP(amount: number) {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(amount);
}

// ─── Left icon sidebar items ───────────────────────────────────────────────
const sidebarIcons = [
  { href: "/", icon: Home, label: "Dashboard" },
  { href: "/calendar", icon: CalendarDays, label: "Calendario" },
  { href: "/reservations", icon: Ticket, label: "Reservas" },
  { href: "/motos", icon: Bike, label: "Motos" },
  { href: "/routes", icon: MapIcon, label: "Rutas" },
  { href: "/alliances", icon: Building2, label: "Alianzas" },
  { href: "/maintenance", icon: Wrench, label: "Mantenimiento" },
  { href: "/reports", icon: BarChart3, label: "Reportes" },
  { href: "/cash", icon: Wallet, label: "Caja" },
  { href: "/payment-methods", icon: CreditCard, label: "Medios de Pago" },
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

// ─── Cash status widget (center of header) ────────────────────────────────
function CashWidget() {
  const queryClient = useQueryClient();
  const { data: session } = useGetCurrentCashSession();
  const openSession = useOpenCashSession();
  const closeSession = useCloseCashSession();

  const [showForm, setShowForm] = useState(false);
  const [openingBalance, setOpeningBalance] = useState("");
  const [closingBalance, setClosingBalance] = useState("");
  const [operatorName, setOperatorName] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setShowForm(false);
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
    setShowForm(false); setOpeningBalance(""); setOperatorName("");
  };

  const handleClose = async () => {
    if (!session || !operatorName.trim()) return;
    await closeSession.mutateAsync({ id: session.id, data: { closingBalance: parseFloat(closingBalance) || 0, closedBy: operatorName } });
    queryClient.invalidateQueries();
    setShowForm(false); setClosingBalance(""); setOperatorName("");
  };

  return (
    <div ref={ref} className="relative flex items-center gap-0">
      {/* Cash info block */}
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
            <button title="Ver historial" className="p-1.5 rounded-lg hover:bg-muted transition-colors">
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

      {/* Action button */}
      <button
        onClick={() => setShowForm(!showForm)}
        className={cn(
          "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all mx-2",
          isOpen
            ? "bg-red-500 hover:bg-red-600 text-white"
            : "bg-emerald-500 hover:bg-emerald-600 text-white"
        )}
      >
        {isOpen ? (
          <><Lock className="w-3.5 h-3.5" /> Cerrar la caja</>
        ) : (
          <><LockOpen className="w-3.5 h-3.5" /> Abrir caja</>
        )}
      </button>

      {/* Dropdown form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-1/2 -translate-x-1/2 z-50 mt-2 bg-card border border-border rounded-2xl shadow-2xl p-5 w-80"
          >
            <h3 className="font-bold text-base mb-4 flex items-center gap-2">
              {isOpen
                ? <><Lock className="w-4 h-4 text-red-500" /> Cerrar Caja</>
                : <><LockOpen className="w-4 h-4 text-emerald-500" /> Abrir Caja</>
              }
            </h3>

            {isOpen && (
              <div className="grid grid-cols-3 gap-2 mb-4 text-xs">
                <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-xl p-3 text-center">
                  <div className="text-muted-foreground mb-1">Ingresos</div>
                  <div className="font-bold text-emerald-600">{formatCOP(session?.totalIncome || 0)}</div>
                </div>
                <div className="bg-red-50 dark:bg-red-950/30 rounded-xl p-3 text-center">
                  <div className="text-muted-foreground mb-1">Gastos</div>
                  <div className="font-bold text-red-500">{formatCOP(session?.totalExpenses || 0)}</div>
                </div>
                <div className="bg-muted/50 rounded-xl p-3 text-center">
                  <div className="text-muted-foreground mb-1">Neto</div>
                  <div className="font-bold">{formatCOP(balance)}</div>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Responsable *</label>
                <input
                  type="text"
                  placeholder="Nombre del operador"
                  value={operatorName}
                  onChange={e => setOperatorName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">
                  {isOpen ? "Saldo Final en Efectivo" : "Saldo Inicial"}
                </label>
                <input
                  type="number"
                  placeholder="0"
                  value={isOpen ? closingBalance : openingBalance}
                  onChange={e => isOpen ? setClosingBalance(e.target.value) : setOpeningBalance(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setShowForm(false)}
                  className="flex-1 px-3 py-2 text-sm bg-secondary text-secondary-foreground rounded-xl hover:bg-secondary/80 font-medium"
                >
                  Cancelar
                </button>
                <button
                  onClick={isOpen ? handleClose : handleOpen}
                  disabled={openSession.isPending || closeSession.isPending}
                  className={cn(
                    "flex-1 px-3 py-2 text-sm text-white rounded-xl font-bold disabled:opacity-50 transition-colors",
                    isOpen ? "bg-red-500 hover:bg-red-600" : "bg-emerald-500 hover:bg-emerald-600"
                  )}
                >
                  {(openSession.isPending || closeSession.isPending) ? "..." : isOpen ? "Cerrar Caja" : "Abrir Caja"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Main layout ──────────────────────────────────────────────────────────
export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const tabs = sectionTabs[location] || sectionTabs["/"];

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">

      {/* ── Narrow icon-only left sidebar ─────────────────────────────── */}
      <aside className="hidden lg:flex flex-col w-16 bg-sidebar border-r border-sidebar-border z-20 items-center py-3 gap-1">
        {/* Logo mark */}
        <div className="mb-4 mt-1">
          <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center">
            <Bike className="w-5 h-5 text-primary-foreground" />
          </div>
        </div>

        {sidebarIcons.map(({ href, icon: Icon, label }) => {
          const isActive = location === href;
          return (
            <Link key={href} href={href}>
              <span
                title={label}
                className={cn(
                  "flex items-center justify-center w-10 h-10 rounded-xl transition-all cursor-pointer",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                )}
              >
                <Icon className="w-5 h-5" />
              </span>
            </Link>
          );
        })}

        {/* Bottom settings */}
        <div className="mt-auto flex flex-col items-center gap-1">
          <button title="Configuración" className="w-10 h-10 rounded-xl flex items-center justify-center text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-all">
            <Settings className="w-4.5 h-4.5" />
          </button>
          <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm cursor-pointer hover:bg-primary/20 transition-all">
            QT
          </div>
        </div>
      </aside>

      {/* ── Right side: header + tabs + content ──────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* ── Top header ─────────────────────────────────────────────── */}
        <header className="flex items-center justify-between h-14 px-4 bg-background border-b border-border z-30 shrink-0">
          {/* Left: Brand name */}
          <div className="flex items-center gap-2 w-40">
            <span className="font-bold text-xl tracking-tight text-foreground">QuadTours</span>
          </div>

          {/* Center: Cash widget */}
          <div className="flex items-center">
            <CashWidget />
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-1 w-40 justify-end">
            <button className="w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors">
              <Search className="w-4.5 h-4.5" />
            </button>
            <button className="w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors relative">
              <Bell className="w-4.5 h-4.5" />
            </button>
            <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center text-primary-foreground text-xs font-bold cursor-pointer ml-1">
              QT
            </div>
          </div>
        </header>

        {/* ── Secondary tab navigation ───────────────────────────────── */}
        <nav className="flex items-center gap-1 px-4 h-12 border-b border-border bg-background shrink-0">
          {tabs.map(({ href, label, icon: Icon }) => {
            const isActive = location === href;
            return (
              <Link key={href} href={href}>
                <span className={cn(
                  "flex items-center gap-2 px-4 h-9 rounded-lg text-sm font-medium transition-all cursor-pointer",
                  isActive
                    ? "text-primary border-b-2 border-primary bg-primary/5"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}>
                  <Icon className="w-4 h-4" />
                  {label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* ── Page content ───────────────────────────────────────────── */}
        <main className="flex-1 overflow-y-auto bg-background">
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
    </div>
  );
}
