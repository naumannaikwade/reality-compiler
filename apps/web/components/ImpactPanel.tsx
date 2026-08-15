'use client';

import type { ImpactAnalysis } from '@/lib/types';
import { Panel, Field, StatusBadge } from './ui';

const CHANGE_COLOR: Record<string, string> = {
  modify: 'text-amber-300',
  create: 'text-emerald-300',
  test: 'text-accent',
};

export function ImpactPanel({ impact }: { impact: ImpactAnalysis }) {
  const riskBadge =
    impact.riskLevel === 'HIGH' ? 'badge-fail' : impact.riskLevel === 'MEDIUM' ? 'badge-warn' : 'badge-pass';

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="grid gap-4 lg:col-span-2">
        <Panel title="Code impact" kicker="Screen 3 · Mapped to repository">
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Modules" value={impact.affectedModules.length} />
            <Stat label="Files" value={impact.files.length} />
            <Stat label="New files" value={impact.files.filter((f) => f.change === 'create').length} />
            <Stat label="Risk" value={impact.riskScore} suffix={`/100 ${impact.riskLevel}`} accent />
          </div>

          <div className="space-y-2">
            {impact.files.map((f) => (
              <div key={f.path} className="flex items-start gap-3 rounded-lg border border-line bg-ink-850 px-3 py-2.5">
                <span className={`mt-0.5 shrink-0 font-mono text-[11px] uppercase ${CHANGE_COLOR[f.change]}`}>
                  {f.change}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono text-[12.5px] text-slate-200">{f.path}</div>
                  <div className="mt-0.5 text-xs text-slate-500">{f.reason}</div>
                </div>
                {!f.existing && f.change === 'create' && <span className="badge-warn shrink-0">new</span>}
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Retry & idempotency" kicker="Reliability analysis">
          <div className="space-y-3">
            {impact.retryIdempotency.map((r, i) => (
              <div key={i} className="flex items-start justify-between gap-4 rounded-lg border border-line bg-ink-850 px-3 py-3">
                <div>
                  <div className="text-sm font-medium text-slate-200">{r.concern}</div>
                  <div className="mt-1 text-xs text-slate-400">{r.mitigation}</div>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="space-y-4">
        <Panel title="Change order" kicker="Suggested sequence">
          <ol className="space-y-2">
            {impact.changeOrder.map((p, i) => (
              <li key={p} className="flex items-start gap-2 text-sm">
                <span className="font-mono text-[11px] text-slate-600">{String(i + 1).padStart(2, '0')}</span>
                <span className="truncate font-mono text-[12px] text-slate-300">{p}</span>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Traceability" kicker="Requirement → code">
          <div className="space-y-2">
            {impact.traceability.slice(0, 8).map((t, i) => (
              <div key={i} className="rounded-lg border border-line bg-ink-850 px-3 py-2">
                <div className="text-xs font-medium text-slate-300">{t.component}</div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500">{t.module} · {t.file}</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Stat({ label, value, suffix, accent }: { label: string; value: number; suffix?: string; accent?: boolean }) {
  return (
    <div className="rounded-lg border border-line bg-ink-850 px-3 py-2.5">
      <div className="text-[11px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-0.5 text-xl font-semibold ${accent ? 'text-accent' : 'text-slate-100'}`}>
        {value}
        {suffix && <span className="ml-1 text-xs font-normal text-slate-500">{suffix}</span>}
      </div>
    </div>
  );
}
