'use client';

import type { ProofReport } from '@/lib/types';
import { Panel, Field, StatusBadge, ListItem } from './ui';

export function ProofReport({ report }: { report: ProofReport }) {
  const passed = report.simulations.filter((s) => s.status === 'PASS').length;

  const download = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reality-compiler-report.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Panel
        title="Proof Report"
        kicker="Screen 6 · Evidence over confidence"
        actions={
          <button className="btn-ghost" onClick={download}>
            ↓ Export JSON
          </button>
        }
      >
        <div className="space-y-6">
          <Field label="Requirement">
            <p className="leading-relaxed text-slate-100">{report.requirement}</p>
          </Field>

          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Components" value={report.architecture.components.length} />
            <Stat label="Relevant files" value={report.impact.files.length} />
            <Stat label="Risk" value={report.impact.riskScore} suffix={`${report.impact.riskLevel}`} />
          </div>

          <Field label="Verification">
            <p className="text-sm text-slate-300">
              {report.verification.checks.filter((c) => c.status === 'PASS').length}/{report.verification.checks.length}{' '}
              checks passed · {report.verification.coverage.acceptanceCovered}/{report.verification.coverage.acceptanceCriteria}{' '}
              acceptance criteria covered by {report.verification.coverage.totalTests} tests.
            </p>
          </Field>

          <div>
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-slate-500">Reality checks</div>
            <div className="space-y-2">
              {report.simulations.map((s) => (
                <div key={s.scenario} className="flex items-center justify-between gap-4 rounded-lg border border-line bg-ink-850 px-3 py-2.5">
                  <div className="flex items-center gap-2 text-sm text-slate-200">
                    <span>{s.status === 'PASS' ? '✓' : s.status === 'WARN' ? '⚠' : '✕'}</span>
                    {s.label}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="hidden text-xs text-slate-500 sm:inline">{s.mitigations[0]}</span>
                    <StatusBadge status={s.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Key assumptions">
              <ul className="space-y-1.5">
                {report.assumptions.map((a) => (
                  <ListItem key={a}>{a}</ListItem>
                ))}
              </ul>
            </Field>
            <Field label="Detected risks">
              <ul className="space-y-1.5">
                {report.risks.map((r) => (
                  <ListItem key={r} icon="⚠">
                    {r}
                  </ListItem>
                ))}
              </ul>
            </Field>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-accent/30 bg-accent/5 px-4 py-3">
            <span className="text-sm text-slate-300">Overall confidence</span>
            <span className="text-lg font-semibold text-accent">{Math.round(report.confidence * 100)}%</span>
          </div>
        </div>
      </Panel>

      <p className="mt-6 text-center text-sm text-slate-500">
        Reality Compiler does not stop when the system is generated. It asks what happens when reality attacks it.
      </p>
    </div>
  );
}

function Stat({ label, value, suffix }: { label: string; value: number; suffix?: string }) {
  return (
    <div className="rounded-lg border border-line bg-ink-850 px-3 py-2.5">
      <div className="text-[11px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-0.5 text-xl font-semibold text-slate-100">
        {value}
        {suffix && <span className="ml-1 text-xs font-normal text-slate-500">{suffix}</span>}
      </div>
    </div>
  );
}
