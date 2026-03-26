import React from "react";
import { cn } from "@/lib/utils";

type StatusType = 
  | "pending" | "confirmed" | "completed" | "cancelled" 
  | "available" | "maintenance" | "retired"
  | "in_progress" | "open" | "closed" | "hotel" | "agency" | "other"
  | "preventive" | "corrective" | "inspection"
  | "low" | "medium" | "high" | "urgent"
  | "income" | "expense";

interface BadgeStatusProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: StatusType | string;
  label?: string;
}

export function BadgeStatus({ status, label, className, ...props }: BadgeStatusProps) {
  const getStatusStyles = (s: string) => {
    switch (s) {
      // Success / Good
      case "confirmed":
      case "completed":
      case "available":
      case "open":
      case "income":
        return "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800/50";
      
      // Warning / Action needed
      case "pending":
      case "maintenance":
      case "in_progress":
      case "medium":
      case "agency":
        return "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800/50";
        
      // Danger / Critical
      case "cancelled":
      case "urgent":
      case "high":
      case "expense":
        return "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800/50";
      
      // Neutral / Info
      case "retired":
      case "closed":
      case "low":
      case "preventive":
      case "corrective":
      case "inspection":
      case "hotel":
      case "other":
      default:
        return "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
    }
  };

  const getLabel = (s: string) => {
    if (label) return label;
    const map: Record<string, string> = {
      pending: "Pendiente",
      confirmed: "Confirmado",
      completed: "Completado",
      cancelled: "Cancelado",
      available: "Disponible",
      maintenance: "Mantenimiento",
      retired: "Retirado",
      in_progress: "En Progreso",
      open: "Abierta",
      closed: "Cerrada",
      hotel: "Hotel",
      agency: "Agencia",
      other: "Otro",
      income: "Ingreso",
      expense: "Gasto",
      preventive: "Preventivo",
      corrective: "Correctivo",
      inspection: "Inspección",
      low: "Baja",
      medium: "Media",
      high: "Alta",
      urgent: "Urgente"
    };
    return map[s] || s;
  };

  return (
    <span 
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border",
        getStatusStyles(status),
        className
      )}
      {...props}
    >
      {getLabel(status)}
    </span>
  );
}
