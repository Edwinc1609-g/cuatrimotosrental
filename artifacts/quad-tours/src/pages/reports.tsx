import { useState } from "react";
import { format, startOfWeek, subDays, getMonth, getYear } from "date-fns";
import { es } from "date-fns/locale";
import { useGetDailyReport, useGetWeeklyReport, useGetMonthlyReport } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from "recharts";

export default function ReportsPage() {
  const [tab, setTab] = useState<"daily"|"weekly"|"monthly">("daily");
  
  const today = format(new Date(), "yyyy-MM-dd");
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");
  
  const dailyQuery = useGetDailyReport({ date: today }, { query: { enabled: tab === 'daily' }});
  const weeklyQuery = useGetWeeklyReport({ startDate: weekStart }, { query: { enabled: tab === 'weekly' }});
  const monthlyQuery = useGetMonthlyReport({ year: getYear(new Date()), month: getMonth(new Date()) + 1 }, { query: { enabled: tab === 'monthly' }});

  const isLoading = dailyQuery.isLoading || weeklyQuery.isLoading || monthlyQuery.isLoading;
  const activeData = tab === 'daily' ? dailyQuery.data : tab === 'weekly' ? weeklyQuery.data : monthlyQuery.data;

  // Mock chart data structure based on the active report
  const barData = [
    { name: 'Directo', ingresos: activeData?.totalDirectIncome || 0 },
    { name: 'Alianzas', ingresos: activeData?.totalAllianceIncome || 0 },
  ];

  const pieData = activeData?.byAlliance?.map(a => ({
    name: a.allianceName, value: a.numReservations
  })) || [];

  const COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6'];

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Reportes Financieros</h1>
          <p className="text-muted-foreground text-sm mt-1">Análisis de ingresos, comisiones y desempeño</p>
        </div>
        
        <div className="flex bg-card border border-border rounded-xl p-1 shadow-sm">
          <button onClick={() => setTab("daily")} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${tab === 'daily' ? 'bg-primary text-primary-foreground shadow' : 'hover:bg-muted text-muted-foreground'}`}>Diario</button>
          <button onClick={() => setTab("weekly")} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${tab === 'weekly' ? 'bg-primary text-primary-foreground shadow' : 'hover:bg-muted text-muted-foreground'}`}>Semanal</button>
          <button onClick={() => setTab("monthly")} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${tab === 'monthly' ? 'bg-primary text-primary-foreground shadow' : 'hover:bg-muted text-muted-foreground'}`}>Mensual</button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-24 text-center text-muted-foreground">Generando reporte...</div>
      ) : activeData ? (
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-card p-5 rounded-2xl border border-border shadow-sm">
              <p className="text-sm text-muted-foreground font-medium mb-1">Ingresos Totales</p>
              <p className="text-2xl font-bold font-display text-emerald-600">{formatCurrency(activeData.totalIncome)}</p>
            </div>
            <div className="bg-card p-5 rounded-2xl border border-border shadow-sm">
              <p className="text-sm text-muted-foreground font-medium mb-1">Gastos Operativos</p>
              <p className="text-2xl font-bold font-display text-rose-600">{formatCurrency(activeData.totalExpenses)}</p>
            </div>
            <div className="bg-card p-5 rounded-2xl border border-border shadow-sm">
              <p className="text-sm text-muted-foreground font-medium mb-1">Comisiones Pagadas</p>
              <p className="text-2xl font-bold font-display text-indigo-600">{formatCurrency(activeData.totalCommissions)}</p>
            </div>
            <div className="bg-primary text-primary-foreground p-5 rounded-2xl shadow-lg">
              <p className="text-sm text-primary-foreground/80 font-medium mb-1">Utilidad Neta</p>
              <p className="text-3xl font-bold font-display">{formatCurrency(activeData.netBalance)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
              <h3 className="font-display font-bold text-lg mb-6">Canales de Venta (Ingresos)</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={(val) => `$${val/1000}k`} />
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    <Bar dataKey="ingresos" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
              <h3 className="font-display font-bold text-lg mb-6">Reservas por Alianza</h3>
              {pieData.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                        {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-muted-foreground">Sin datos de alianzas para este periodo</div>
              )}
            </div>
          </div>

          {activeData.byAlliance && activeData.byAlliance.length > 0 && (
            <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
              <div className="p-5 border-b border-border">
                <h3 className="font-display font-bold text-lg">Desglose de Alianzas</h3>
              </div>
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-muted/30 text-muted-foreground">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Alianza</th>
                    <th className="px-6 py-3 font-semibold text-center">Reservas</th>
                    <th className="px-6 py-3 font-semibold text-right">Ingreso Generado</th>
                    <th className="px-6 py-3 font-semibold text-right">Comisión a Pagar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {activeData.byAlliance.map(a => (
                    <tr key={a.allianceId} className="hover:bg-muted/20">
                      <td className="px-6 py-4 font-semibold">{a.allianceName}</td>
                      <td className="px-6 py-4 text-center">{a.numReservations}</td>
                      <td className="px-6 py-4 text-right font-medium text-emerald-600">{formatCurrency(a.totalIncome)}</td>
                      <td className="px-6 py-4 text-right font-bold text-indigo-600">{formatCurrency(a.commissionAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
