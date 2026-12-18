import type { ButtonHTMLAttributes, ReactNode } from 'react';
import {
  Activity, Bot, Boxes, Cable, ChartColumn, ChartPie, CloudLightning, Cpu, Database, Factory, FileCode,
  FingerprintPattern, FlaskConical, FolderInput, Gauge, GitBranch, GitFork, Globe, KeyRound, Layers, Lock,
  Package, Radio, Rocket, ScanSearch, Search, Server, ShieldCheck, Sparkles, Table2, Workflow, Zap, Box,
  Briefcase, Building2, Cloud, Contact, DatabaseZap, FolderSync, HardDrive, Share2, Snowflake, Webhook,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentDefinition, Severity } from '../../types';

const ICONS: Record<string, LucideIcon> = {
  Activity, Bot, Boxes, Cable, ChartColumn, ChartPie, CloudLightning, Cpu, Database, Factory, FileCode,
  FingerprintPattern, FlaskConical, FolderInput, Gauge, GitBranch, GitFork, Globe, KeyRound, Layers, Lock,
  Package, Radio, Rocket, ScanSearch, Search, Server, ShieldCheck, Sparkles, Table2, Workflow, Zap,
  Briefcase, Building2, Cloud, Contact, DatabaseZap, FolderSync, HardDrive, Share2, Snowflake, Webhook,
};

export function ComponentIcon({ def, size = 16 }: { def: Pick<ComponentDefinition, 'icon' | 'vendor'>; size?: number }) {
  const Icon = ICONS[def.icon] ?? Box;
  const color = def.vendor === 'databricks' ? 'var(--color-databricks)' : def.vendor === 'azure' ? 'var(--color-azure)' : 'var(--color-soft)';
  return <Icon size={size} color={color} aria-hidden strokeWidth={1.75} />;
}

export function VendorBadge({ vendor }: { vendor: ComponentDefinition['vendor'] }) {
  const map = {
    azure: ['Azure', 'text-azure border-azure/40'],
    databricks: ['Databricks', 'text-databricks border-databricks/40'],
    partner: ['IaC tool', 'text-soft border-line'],
    external: ['Source system', 'text-soft border-line'],
  } as const;
  const [label, cls] = map[vendor];
  return <span className={`rounded border px-1.5 py-px font-sans tabular-nums text-[10px] uppercase tracking-wide ${cls}`}>{label}</span>;
}

export const SEVERITY_STYLE: Record<Severity, { label: string; text: string; dot: string }> = {
  error: { label: 'Error', text: 'text-err', dot: 'bg-err' },
  warning: { label: 'Warning', text: 'text-warn', dot: 'bg-warn' },
  recommendation: { label: 'Recommendation', text: 'text-rec', dot: 'bg-rec' },
  passed: { label: 'Passed', text: 'text-ok', dot: 'bg-ok' },
};

type BtnVariant = 'primary' | 'ghost' | 'subtle' | 'danger';
export function Button({ variant = 'ghost', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  const v = {
    primary: 'bg-accent text-accent-ink hover:brightness-110 border-accent',
    ghost: 'border-line text-fg hover:border-soft hover:bg-raised',
    subtle: 'border-transparent text-soft hover:text-fg hover:bg-raised',
    danger: 'border-err/40 text-err hover:bg-err/10',
  }[variant];
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${v} ${className}`}
      {...rest}
    />
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="mb-2 font-sans tabular-nums text-[11px] uppercase tracking-wider text-muted">{children}</div>;
}

export function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const color = score >= 90 ? 'var(--color-ok)' : score >= 75 ? 'var(--color-accent)' : score >= 60 ? 'var(--color-warn)' : 'var(--color-err)';
  return (
    <svg width={size} height={size} role="img" aria-label={`Score ${score} of 100`}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--color-line)" strokeWidth={5} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={5} fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="52%" dominantBaseline="middle" textAnchor="middle" fill="var(--color-fg)" fontSize={size / 3.4} fontFamily="var(--font-sans)">{score}</text>
    </svg>
  );
}
