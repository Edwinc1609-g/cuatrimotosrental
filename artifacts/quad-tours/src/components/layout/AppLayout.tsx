import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  CalendarDays, 
  Map, 
  Bike, 
  Wallet, 
  Wrench, 
  BarChart3, 
  Building2,
  Menu,
  X,
  Ticket,
  LockOpen,
  Lock,
  DollarSign,
  ChevronDown,
  Plus,
  Minus
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useGetCurrentCashSession, useOpenCashSession, useCloseCashSession } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calendar", label: "Calendario", icon: CalendarDays },
  { href: "/reservations", label: "Reservas", icon: Ticket },
  { href: "/cash", label: "Caja", icon: Wallet },
  { href: "/motos", label: "Motos", icon: Bike },
  { href: "/routes", label: "Rutas", icon: Map },
  { href: "/alliances", label: "Alianzas", icon: Building2 },
  { href: "/maintenance", label: "Mantenimiento", icon: Wrench },
  { href: "/reports", label: "Reportes", icon: BarChart3 },
];

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(amount);
}

function CashBar() {
  const queryClient = useQueryClient();
  const { data: session, isLoading } = useGetCurrentCashSession();
  const openSession = useOpenCashSession();
  const closeSession = useCloseCashSession();

  const [showOpenForm, setShowOpenForm] = useState(false);
  const [showCloseForm, setShowCloseForm] = useState(false);
  const [openingBalance, setOpeningBalance] = useState("");
  const [closingBalance, setClosingBalance] = useState("");
  const [operatorName, setOperatorName] = useState("");

  const handleOpen = async () => {
    if (!operatorName.trim()) return alert("Ingresa el nombre del responsable");
    await openSession.mutateAsync({
      data: { openingBalance: parseFloat(openingBalance) || 0, openedBy: operatorName }
    });
    queryClient.invalidateQueries();
    setShowOpenForm(false);
    setOpeningBalance("");
    setOperatorName("");
  };

  const handleClose = async () => {
    if (!session) return;
    if (!operatorName.trim()) return alert("Ingresa el nombre del responsable");
    await closeSession.mutateAsync({
      id: session.id,
      data: { closingBalance: parseFloat(closingBalance) || 0, closedBy: operatorName }
    });
    queryClient.invalidateQueries();
    setShowCloseForm(false);
    setClosingBalance("");
    setOperatorName("");
  };

  const isOpen = session?.status === "open";
  const balance = isOpen ? ((session?.openingBalance || 0) + (session?.totalIncome || 0) - (session?.totalExpenses || 0)) : 0;

  if (isLoading) return null;

  return (
    <div className="relative">
      <div className={cn(
        "flex items-center justify-between px-4 py-2 border-b text-sm",
        isOpen
          ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800"
          : "bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800"
      )}>
        {/* Left: Status */}
        <div className="flex items-center gap-3">
          <div className={cn(
            "flex items-center gap-1.5 font-semibold text-xs px-2.5 py-1 rounded-full",
            isOpen
              ? "bg-emerald-500 text-white"
              : "bg-amber-500 text-white"
          )}>
            {isOpen ? <LockOpen className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
            {isOpen ? "CAJA ABIERTA" : "CAJA CERRADA"}
          </div>

          {isOpen && (
            <>
              <div className="hidden sm:flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <DollarSign className="w-3.5 h-3.5" />
                <span className="font-semibold">{formatCurrency(balance)}</span>
              </div>
              <div className="hidden md:flex items-center gap-3 text-xs text-emerald-600 dark:text-emerald-400">
                <span className="flex items-center gap-1">
                  <Plus className="w-3 h-3" />
                  {formatCurrency(session?.totalIncome || 0)}
                </span>
                <span className="flex items-center gap-1">
                  <Minus className="w-3 h-3" />
                  {formatCurrency(session?.totalExpenses || 0)}
                </span>
              </div>
              {session?.openedBy && (
                <span className="hidden lg:block text-xs text-emerald-600 dark:text-emerald-400">
                  Responsable: <strong>{session.openedBy}</strong>
                </span>
              )}
            </>
          )}

          {!isOpen && (
            <span className="text-xs text-amber-700 dark:text-amber-300">
              Abre la caja para registrar movimientos
            </span>
          )}
        </div>

        {/* Right: Action button */}
        <button
          onClick={() => {
            if (isOpen) {
              setShowCloseForm(!showCloseForm);
              setShowOpenForm(false);
            } else {
              setShowOpenForm(!showOpenForm);
              setShowCloseForm(false);
            }
          }}
          className={cn(
            "flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all",
            isOpen
              ? "bg-red-500 hover:bg-red-600 text-white"
              : "bg-emerald-500 hover:bg-emerald-600 text-white"
          )}
        >
          {isOpen ? (
            <><Lock className="w-3 h-3" /> Cerrar Caja</>
          ) : (
            <><LockOpen className="w-3 h-3" /> Abrir Caja</>
          )}
          <ChevronDown className={cn("w-3 h-3 transition-transform", (showOpenForm || showCloseForm) && "rotate-180")} />
        </button>
      </div>

      {/* Open Cash Form */}
      <AnimatePresence>
        {showOpenForm && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute top-full right-0 z-50 bg-card border border-border rounded-xl shadow-xl p-4 w-80 mt-1 mr-2"
          >
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
              <LockOpen className="w-4 h-4 text-emerald-500" /> Abrir Caja
            </h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Responsable *</label>
                <input
                  type="text"
                  placeholder="Nombre del operador"
                  value={operatorName}
                  onChange={e => setOperatorName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg focus:ring-2 focus:ring-emerald-500/30 outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Saldo Inicial</label>
                <input
                  type="number"
                  placeholder="0"
                  value={openingBalance}
                  onChange={e => setOpeningBalance(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg focus:ring-2 focus:ring-emerald-500/30 outline-none"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setShowOpenForm(false)}
                  className="flex-1 px-3 py-2 text-sm bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/80"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleOpen}
                  disabled={openSession.isPending}
                  className="flex-1 px-3 py-2 text-sm bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {openSession.isPending ? "Abriendo..." : "Abrir Caja"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Close Cash Form */}
      <AnimatePresence>
        {showCloseForm && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute top-full right-0 z-50 bg-card border border-border rounded-xl shadow-xl p-4 w-80 mt-1 mr-2"
          >
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
              <Lock className="w-4 h-4 text-red-500" /> Cerrar Caja
            </h3>
            <div className="space-y-2 bg-muted/30 rounded-lg p-3 mb-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Ingresos</span>
                <span className="text-emerald-600 font-semibold">{formatCurrency(session?.totalIncome || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gastos</span>
                <span className="text-red-500 font-semibold">{formatCurrency(session?.totalExpenses || 0)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 font-bold">
                <span>Balance</span>
                <span>{formatCurrency(balance)}</span>
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Responsable *</label>
                <input
                  type="text"
                  placeholder="Nombre del operador"
                  value={operatorName}
                  onChange={e => setOperatorName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg focus:ring-2 focus:ring-red-500/30 outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Saldo Final en Efectivo</label>
                <input
                  type="number"
                  placeholder="0"
                  value={closingBalance}
                  onChange={e => setClosingBalance(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg focus:ring-2 focus:ring-red-500/30 outline-none"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setShowCloseForm(false)}
                  className="flex-1 px-3 py-2 text-sm bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/80"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleClose}
                  disabled={closeSession.isPending}
                  className="flex-1 px-3 py-2 text-sm bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {closeSession.isPending ? "Cerrando..." : "Cerrar Caja"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const NavLinks = () => (
    <>
      {navItems.map((item) => {
        const isActive = location === item.href;
        return (
          <Link key={item.href} href={item.href}>
            <span
              onClick={() => setIsMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 px-4 py-3 mx-3 my-1 rounded-xl text-sm font-medium transition-all duration-200 cursor-pointer",
                isActive 
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20" 
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <item.icon className={cn("w-5 h-5", isActive ? "text-primary-foreground" : "text-sidebar-foreground/70")} />
              {item.label}
            </span>
          </Link>
        );
      })}
    </>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 bg-sidebar border-r border-sidebar-border z-20">
        <div className="flex items-center gap-3 px-6 py-8">
          <div className="bg-primary/10 p-2 rounded-xl">
            <Bike className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-display font-bold text-sidebar-foreground">QuadTours</h1>
            <p className="text-xs text-sidebar-foreground/60">Gestión de Reservas</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto py-4">
          <NavLinks />
        </nav>
      </aside>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isMobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
              onClick={() => setIsMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", bounce: 0, duration: 0.3 }}
              className="fixed inset-y-0 left-0 w-72 bg-sidebar border-r border-sidebar-border z-50 flex flex-col"
            >
              <div className="flex items-center justify-between px-6 py-6 border-b border-sidebar-border">
                <div className="flex items-center gap-3">
                  <div className="bg-primary/10 p-2 rounded-xl">
                    <Bike className="w-6 h-6 text-primary" />
                  </div>
                  <h1 className="text-xl font-display font-bold">QuadTours</h1>
                </div>
                <button onClick={() => setIsMobileOpen(false)} className="p-2 bg-sidebar-accent rounded-full text-sidebar-foreground hover:bg-sidebar-accent/80">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto py-4">
                <NavLinks />
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 max-h-screen">
        {/* Mobile top bar */}
        <header className="lg:hidden flex items-center justify-between px-4 py-4 bg-background border-b border-border sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <Bike className="w-6 h-6 text-primary" />
            <span className="font-display font-bold text-lg">QuadTours</span>
          </div>
          <button 
            onClick={() => setIsMobileOpen(true)}
            className="p-2 bg-secondary text-secondary-foreground rounded-lg"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        {/* Persistent Cash Bar — always visible */}
        <CashBar />

        <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={location}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="max-w-7xl mx-auto h-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
