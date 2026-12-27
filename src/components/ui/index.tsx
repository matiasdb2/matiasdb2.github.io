import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import {
  Activity, Bot, Boxes, Cable, ChartColumn, ChartPie, CloudLightning, Cpu, Database, Factory, FileCode,
  FingerprintPattern, FlaskConical, FolderInput, Gauge, GitBranch, GitFork, Globe, KeyRound, Layers, Lock,
  Package, Radio, Rocket, ScanSearch, Search, Server, ShieldCheck, Sparkles, Table2, Workflow, Zap, Box,
  Briefcase, Building2, Cloud, Contact, DatabaseZap, FolderSync, HardDrive, Share2, Snowflake, Webhook,
  ArrowUpFromLine, BrickWall, Castle, Network, Route, Signpost, Waypoints,
  AppWindow, Braces, FolderArchive, LayoutDashboard, ShieldEllipsis,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentCategory, ComponentDefinition, Severity } from '../../types';
import { categoryColor } from '../../theme';
import { tr, tx } from '../../i18n/site';

const ICONS: Record<string, LucideIcon> = {
  Activity, Bot, Boxes, Cable, ChartColumn, ChartPie, CloudLightning, Cpu, Database, Factory, FileCode,
  FingerprintPattern, FlaskConical, FolderInput, Gauge, GitBranch, GitFork, Globe, KeyRound, Layers, Lock,
  Package, Radio, Rocket, ScanSearch, Search, Server, ShieldCheck, Sparkles, Table2, Workflow, Zap,
  Briefcase, Building2, Cloud, Contact, DatabaseZap, FolderSync, HardDrive, Share2, Snowflake, Webhook,
  ArrowUpFromLine, BrickWall, Castle, Network, Route, Signpost, Waypoints,
  AppWindow, Braces, FolderArchive, LayoutDashboard, ShieldEllipsis,
};

/** Component icon, coloured by what the component does (its category), not by vendor. */
export function ComponentIcon({ def, size = 16 }: { def: Pick<ComponentDefinition, 'icon' | 'category'>; size?: number }) {
  const Icon = ICONS[def.icon] ?? Box;
  return <Icon size={size} color={categoryColor(def.category)} aria-hidden strokeWidth={1.75} />;
}

/** Vendor label. Neutral on purpose: colour is reserved for component categories. */
export function VendorBadge({ vendor }: { vendor: ComponentDefinition['vendor'] }) {
  const label = { azure: tr('Azure'), databricks: tr('Databricks'), partner: tr('IaC tool'), external: tr('Source system') }[vendor];
  return <span className="rounded border border-line px-1.5 py-px font-sans tabular-nums text-[10px] uppercase tracking-wide text-soft">{label}</span>;
}

/** Category indicator: a small dot and a lightly tinted outline in the category colour. */
export function CategoryBadge({ category, label }: { category: ComponentCategory; label?: string }) {
  const c = categoryColor(category);
  return (
    <span className="inline-flex items-center gap-1.5 rounded border px-1.5 py-px font-sans tabular-nums text-[10px] uppercase tracking-wide text-soft"
      style={{ borderColor: `color-mix(in srgb, ${c} 45%, transparent)`, background: `color-mix(in srgb, ${c} 8%, transparent)` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} aria-hidden />
      {label ?? tr(category, 'category')}
    </span>
  );
}

export const SEVERITY_STYLE: Record<Severity, { label: string; text: string; dot: string }> = {
  error: { label: tr('Error'), text: 'text-err', dot: 'bg-err' },
  warning: { label: tr('Warning'), text: 'text-warn', dot: 'bg-warn' },
  recommendation: { label: tr('Recommendation'), text: 'text-rec', dot: 'bg-rec' },
  unknown: { label: tr('Decision needed'), text: 'text-accent-fg', dot: 'bg-accent' },
  passed: { label: tr('Passed'), text: 'text-ok', dot: 'bg-ok' },
};

type BtnVariant = 'primary' | 'ghost' | 'subtle' | 'danger';
export function Button({ variant = 'ghost', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; ref?: Ref<HTMLButtonElement> }) {
  const v = {
    primary: 'border-primary bg-primary text-on-primary hover:border-primary-hover hover:bg-primary-hover',
    ghost: 'border-line bg-panel text-fg hover:border-line-strong hover:bg-raised active:bg-elevated aria-pressed:border-primary aria-pressed:text-primary',
    subtle: 'border-transparent text-soft hover:bg-raised hover:text-fg active:bg-elevated aria-pressed:bg-raised aria-pressed:text-fg',
    danger: 'border-err/40 text-err hover:bg-err/10',
  }[variant];
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-control border px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${v} ${className}`}
      {...rest}
    />
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="mb-2 font-sans tabular-nums text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{children}</div>;
}

export function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const color = score >= 90 ? 'var(--color-ok)' : score >= 75 ? 'var(--color-primary)' : score >= 60 ? 'var(--color-warn)' : 'var(--color-err)';
  return (
    <svg width={size} height={size} role="img" aria-label={tx`Score ${score} of 100`}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--color-line)" strokeWidth={5} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={5} fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="52%" dominantBaseline="middle" textAnchor="middle" fill="var(--color-fg)" fontSize={size / 3.4} fontFamily="var(--font-sans)">{score}</text>
    </svg>
  );
}
