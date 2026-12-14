'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { money } from '@/lib/treasury';

export default function CashCollectionsChart({ series }: { series: { mes: string; soles: number }[] }) {
  return <div className="h-52 w-full" aria-label="Gráfico de cobros mensuales">
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={series} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
        <XAxis dataKey="mes" tickLine={false} fontSize={10} interval="preserveStartEnd" />
        <YAxis width={33} tickLine={false} fontSize={10} tickFormatter={(v: number) => v >= 1000 ? `${v / 1000}k` : String(v)} />
        <Tooltip formatter={(v: number) => [money(v), 'Cobrado']}
          contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderColor: 'hsl(var(--border))' }} />
        <Bar dataKey="soles" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  </div>;
}
