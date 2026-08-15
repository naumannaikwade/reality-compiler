'use client';

import type { VerificationResult } from '@/lib/types';
import { Panel, StatusBadge } from './ui';

const TYPE_COLOR: Record<string, string> = {
  unit: 'text-accent',
  integration: 'text-amber-300',
  acceptance: 'text-emerald-300',
};

export function VerificationPanel({ verification }: { verification: VerificationResult }) {
  const passed = verification.checks.filter((c) => c.status === 'PASS').length;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Panel title="Verification" kicker="Screen 4 · Deterministic checks">
        <div className="space-y-3">
          {verification.checks.map((c) => (
            <div key={c.id} className="flex items-start justify-between gap-4 rounded-lg border border-line bg-ink-850 px-3 py-3">
              <div>
                <div className="text-sm font-medium text-slate-200">{c.label}</div>
                <div className="mt-1 text-xs text-slate-500">{c.detail}</div>
              </div>
              <StatusBadge status={c.status} />
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-lg border border-line bg-ink-850 px-3 py-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Checks passed</span>
            <span className="font-semibold text-slate-100">
              {passed}/{verification.checks.length}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-750">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${(passed / verification.checks.length) * 100}%` }}
            />
          </div>
        </div>
      </Panel>

      <Panel
        title="Test cases"
        kicker="Generated tests"
        className="lg:col-span-2"
        actions={
          <span className="badge-neutral">
            {verification.coverage.acceptanceCovered}/{verification.coverage.acceptanceCriteria} criteria covered
          </span>
        }
      >
        <div className="space-y-3">
          {verification.tests.map((t) => (
            <div key={t.id} className="rounded-lg border border-line bg-ink-850 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-slate-600">{t.id}</span>
                <span className={`font-mono text-[11px] uppercase ${TYPE_COLOR[t.type]}`}>{t.type}</span>
                <span className="text-sm font-semibold text-slate-100">{t.name}</span>
              </div>
              <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                <div>
                  <div className="mb-0.5 text-[10px] uppercase tracking-wider text-slate-600">Scenario</div>
                  <p className="text-slate-300">{t.scenario}</p>
                </div>
                <div>
                  <div className="mb-0.5 text-[10px] uppercase tracking-wider text-slate-600">Expected</div>
                  <p className="text-slate-300">{t.expected}</p>
                </div>
              </div>
              <div className="mt-2 border-t border-line pt-2">
                <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-600">Maps to acceptance criteria</div>
                <div className="flex flex-wrap gap-1.5">
                  {t.acceptanceCriteria.map((a) => (
                    <span key={a} className="rounded bg-accent/10 px-2 py-0.5 font-mono text-[10.5px] text-accent">
                      {a}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-2 font-mono text-[11px] text-emerald-300/80">{t.file}</div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
