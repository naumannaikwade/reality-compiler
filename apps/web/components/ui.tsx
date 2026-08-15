'use client';

import type { ReactNode } from 'react';
import type { Status, Severity } from '@/lib/types';

export function StatusBadge({ status }: { status: Status }) {
  const cls = status === 'PASS' ? 'badge-pass' : status === 'WARN' ? 'badge-warn' : 'badge-fail';
  const label = status === 'PASS' ? 'PASS' : status === 'WARN' ? 'WARN' : 'FAIL';
  return <span className={cls}>{label}</span>;
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const map: Record<Severity, string> = {
    LOW: 'badge-neutral',
    MEDIUM: 'badge-warn',
    HIGH: 'badge-fail',
    CRITICAL: 'badge-fail',
  };
  return <span className={map[severity]}>{severity}</span>;
}

export function Kicker({ children }: { children: ReactNode }) {
  return <div className="kicker">{children}</div>;
}

export function Panel({
  title,
  kicker,
  actions,
  children,
  className = '',
}: {
  title?: ReactNode;
  kicker?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || kicker || actions) && (
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            {kicker && <Kicker>{kicker}</Kicker>}
            {title && <h2 className="mt-0.5 text-[15px] font-semibold text-slate-100">{title}</h2>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Chip({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`mono-chip ${className}`}>{children}</span>;
}

export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[12px] text-slate-300">{children}</span>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className="text-sm text-slate-200">{children}</div>
    </div>
  );
}

export function ListItem({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-sm text-slate-300">
      <span className="mt-0.5 shrink-0 text-slate-500">{icon ?? '•'}</span>
      <span>{children}</span>
    </li>
  );
}
