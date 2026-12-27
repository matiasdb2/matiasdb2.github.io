import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatUSD } from '../../engine/requirements';
import { usePalette } from '../../theme';

/** Monthly cost by category. In its own file so Recharts loads only when the Cost tab is opened. */
export default function CategoryChart({ data }: { data: { name: string; value: number; fill: string }[] }) {
  const palette = usePalette();
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ left: 4, right: 12 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" width={110} interval={0} tick={{ fill: palette.soft, fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: palette.raised }} contentStyle={{ background: palette.panel, border: `1px solid ${palette.line}`, color: palette.fg, fontSize: 12 }} formatter={(v) => formatUSD(Number(v))} />
        <Bar dataKey="value" radius={[0, 3, 3, 0]} isAnimationActive={false}>{data.map((d) => <Cell key={d.name} fill={d.fill} />)}</Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
