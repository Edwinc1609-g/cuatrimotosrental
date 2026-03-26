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
  Ticket
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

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
