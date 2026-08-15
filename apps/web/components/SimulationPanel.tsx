'use client';

import { useState } from 'react';
import type { Architecture, SimulationResult, SimulationType } from '@/lib/types';
import { ArchGraph } from './ArchGraph';
import { Panel, StatusBadge, SeverityBadge, Field, ListItem } from './ui';

export function SimulationPanel({
  architecture,
  simulations,
  onRun,
}: {
  architecture: Architecture;
  simulations: SimulationResult[];
  onRun: (scenario: SimulationType) => Promise<SimulationResult[]>;
}) {
  const [active, setActive] = useState<SimulationType | null>(null);
  const [running, setRunning] = useState<SimulationType | null>(null);
  const [revealed, setRevealed] = useState<Set<SimulationType>>(new Set());
  const [results, setResults] = useState<Record<string, SimulationResult>>({});

  const activeResult = active ? results[active] ?? simulations.find((s) => s.scenario === active) : null;

  const run = async (s: SimulationResult) => {
    setActive(s.scenario);
    setRunning(s.scenario);
    // Show the precomputed result immediately (deterministic), refresh from API.
    setResults((prev) => ({ ...prev, [s.scenario]: s }));
    setRevealed((prev) => new Set(prev).add(s.scenario));
    try {
      const fresh = await onRun(s.scenario);
      const hit = fresh.find((x) => x.scenario === s.scenario);
      if (hit) setResults((prev) => ({ ...prev, [s.scenario]: hit }));
    } catch {
      /* keep precomputed result */
    } finally {
      setRunning(null);
    }
  };

  const highlighted = activeResult ? new Set(activeResult.affectedComponents) : new Set<string>();

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
      <Panel title="Break the System" kicker="Screen 5 · Reality checks" className="self-start">
        <p className="mb-4 text-sm text-slate-400">
          Attack the generated design with controlled failure scenarios and watch the blast radius.
        </p>
        <div className="grid gap-2">
          {simulations.map((s) => {
            const isActive = active === s.scenario;
            const isRevealed = revealed.has(s.scenario);
            const r = results[s.scenario] ?? s;
            return (
              <button
                key={s.scenario}
                onClick={() => run(s)}
                className={`group flex items-center justify-between gap-3 rounded-lg border px-3 py-3 text-left transition-colors ${
                  isActive ? 'border-accent/50 bg-accent/5' : 'border-line bg-ink-850 hover:border-accent/30'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-100">{s.label}</span>
                    <SeverityBadge severity={s.severity} />
                  </div>
                  <div className="mt-0.5 truncate text-xs text-slate-500">{s.injectedCondition}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isRevealed ? (
                    <StatusBadge status={r.status} />
                  ) : (
                    <span className="badge-neutral">{running === s.scenario ? 'running…' : 'run'}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </Panel>

      <Panel
        title={activeResult ? `Result — ${activeResult.label}` : 'Select a reality check'}
        kicker="Blast radius"
        actions={activeResult ? <StatusBadge status={activeResult.status} /> : undefined}
      >
        {activeResult ? (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-lg border border-line bg-ink-950/60 p-2">
              <ArchGraph architecture={architecture} highlighted={highlighted} compact />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Injected condition">
                <p className="text-sm leading-relaxed">{activeResult.injectedCondition}</p>
              </Field>
              <Field label="Expected behavior">
                <p className="text-sm leading-relaxed">{activeResult.expectedBehavior}</p>
              </Field>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Affected components">
                <div className="flex flex-wrap gap-1.5">
                  {activeResult.affectedComponents.length ? (
                    activeResult.affectedComponents.map((c) => <span key={c} className="mono-chip text-rose-300">{c}</span>)
                  ) : (
                    <span className="text-xs text-slate-500">none</span>
                  )}
                </div>
              </Field>
              <Field label="Mitigation">
                <ul className="space-y-1">
                  {activeResult.mitigations.map((m) => (
                    <ListItem key={m} icon="↳">
                      {m}
                    </ListItem>
                  ))}
                </ul>
              </Field>
            </div>

            <Field label="Observations">
              <ul className="space-y-1.5">
                {activeResult.observations.map((o) => (
                  <ListItem key={o} icon="▸">
                    {o}
                  </ListItem>
                ))}
              </ul>
            </Field>
          </div>
        ) : (
          <div className="grid h-full min-h-[280px] place-items-center text-center">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-slate-600">No scenario selected</div>
              <p className="mt-2 max-w-xs text-sm text-slate-500">
                Pick a failure from the left to see how the architecture holds up.
              </p>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
