import { useState } from "react";
import { useListReservations, useListMotos } from "@workspace/api-client-react";
import { format, addDays, subDays, startOfWeek, endOfWeek, eachDayOfInterval, isSameDay } from "date-fns";
import { es } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Calendar as CalIcon } from "lucide-react";
import { BadgeStatus } from "@/components/ui/badge-status";

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<"day" | "week">("day");
  
  const startDate = view === "day" ? currentDate : startOfWeek(currentDate, { weekStartsOn: 1 });
  const endDate = view === "day" ? currentDate : endOfWeek(currentDate, { weekStartsOn: 1 });

  const { data: reservations, isLoading } = useListReservations({ 
    startDate: format(startDate, "yyyy-MM-dd"), 
    endDate: format(endDate, "yyyy-MM-dd") 
  });
  
  const { data: motos } = useListMotos();

  const handlePrev = () => setCurrentDate(subDays(currentDate, view === "day" ? 1 : 7));
  const handleNext = () => setCurrentDate(addDays(currentDate, view === "day" ? 1 : 7));

  // Time slots 8AM to 6PM
  const hours = Array.from({ length: 11 }, (_, i) => i + 8);

  const renderDayView = () => (
    <div className="bg-card border border-border rounded-2xl shadow-sm overflow-x-auto">
      <div className="min-w-[800px]">
        {/* Header Row */}
        <div className="grid grid-cols-[150px_1fr] border-b border-border bg-muted/30">
          <div className="p-4 font-bold text-muted-foreground border-r border-border">Motos</div>
          <div className="grid grid-cols-11 divide-x divide-border">
            {hours.map(h => (
              <div key={h} className="p-3 text-center text-sm font-semibold">{h}:00</div>
            ))}
          </div>
        </div>
        
        {/* Moto Rows */}
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Cargando disponibilidad...</div>
        ) : motos?.filter(m=>m.status !== 'retired').map(moto => (
          <div key={moto.id} className="grid grid-cols-[150px_1fr] border-b border-border group hover:bg-muted/10">
            <div className="p-4 font-semibold text-sm border-r border-border bg-background z-10 sticky left-0 flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${moto.status === 'available' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              {moto.name}
            </div>
            <div className="grid grid-cols-11 divide-x divide-border relative">
              {hours.map(h => {
                // Simplified block rendering based on start hour
                const hStr = h.toString().padStart(2, '0');
                const res = reservations?.find(r => 
                  r.motoId === moto.id && 
                  isSameDay(new Date(r.date), currentDate) && 
                  r.startTime.startsWith(hStr)
                );
                
                return (
                  <div key={h} className="h-20 relative p-1">
                    {res && (
                      <div className="absolute inset-2 bg-primary/10 border-l-4 border-primary rounded-r shadow-sm p-2 overflow-hidden hover:z-10 hover:shadow-md transition-all cursor-pointer">
                        <p className="text-xs font-bold truncate leading-tight">{res.clientName}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{res.startTime} - {res.endTime}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-card p-4 rounded-2xl border border-border shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex bg-muted rounded-lg p-1">
            <button 
              onClick={() => setView("day")} 
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${view === "day" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >Día</button>
            <button 
              onClick={() => setView("week")} 
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${view === "week" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >Semana</button>
          </div>
          
          <div className="flex items-center gap-2 ml-4">
            <button onClick={handlePrev} className="p-2 border border-border rounded-lg hover:bg-muted"><ChevronLeft className="w-4 h-4"/></button>
            <button onClick={() => setCurrentDate(new Date())} className="px-3 py-2 text-sm font-medium border border-border rounded-lg hover:bg-muted">Hoy</button>
            <button onClick={handleNext} className="p-2 border border-border rounded-lg hover:bg-muted"><ChevronRight className="w-4 h-4"/></button>
          </div>
        </div>
        <h2 className="text-xl font-display font-bold flex items-center gap-2">
          <CalIcon className="w-5 h-5 text-primary" />
          {view === "day" 
            ? format(currentDate, "EEEE, d 'de' MMMM yyyy", { locale: es })
            : `${format(startDate, "d MMM")} - ${format(endDate, "d MMM yyyy", { locale: es })}`
          }
        </h2>
      </div>

      <div className="flex-1">
        {view === "day" ? renderDayView() : (
          <div className="bg-card border border-border rounded-2xl p-12 text-center text-muted-foreground">
            <CalIcon className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p className="text-lg">La vista semanal es similar, mostrando los días en columnas.</p>
            <p className="text-sm mt-2">Para este demo funcional, la vista Diaria contiene la grilla completa de motos vs horas.</p>
            <button onClick={() => setView("day")} className="mt-4 text-primary font-medium hover:underline">Volver a vista Diaria</button>
          </div>
        )}
      </div>
    </div>
  );
}
