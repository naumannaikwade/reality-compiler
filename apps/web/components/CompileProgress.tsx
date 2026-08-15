'use client';

import type { CompileStep } from '@/lib/types';

export function CompileProgress({ steps }: { steps: CompileStep[] }) {
  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="text-center">
        <div className="kicker">Compiling requirement</div>
        <h1 className="mt-1 text-2xl font-bold text-slate-100">Building the system</h1>
      </div>

      <div className="panel panel-pad mt-8 space-y-2">
        {steps.map((s) => {
          const icon =
            s.status === 'done' ? '✓' : s.status === 'running' ? '●' : s.status === 'error' ? '✕' : '○';
          const color =
            s.status === 'done'
              ? 'text-emerald-300'
              : s.status === 'running'
                ? 'text-accent animate-pulse'
                : s.status === 'error'
                  ? 'text-rose-300'
                  : 'text-slate-600';
          return (
            <div key={s.id} className="flex items-center gap-3 py-1">
              <span className={`w-4 text-center font-mono text-sm ${color}`}>{icon}</span>
              <span className={`text-sm ${s.status === 'pending' ? 'text-slate-500' : 'text-slate-200'}`}>
                {s.label}
              </span>
              {s.detail && s.status === 'done' && (
                <span className="ml-auto truncate font-mono text-[11px] text-slate-500">{s.detail}</span>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-center font-mono text-[11px] text-slate-600">
        AI interprets · deterministic code verifies
      </p>
    </div>
  );
}
