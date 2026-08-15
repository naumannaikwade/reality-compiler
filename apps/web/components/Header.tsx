'use client';

export function Header({ model, deterministic, repoName }: { model: string; deterministic: boolean; repoName: string }) {
  return (
    <header className="flex items-center justify-between border-b border-line px-6 py-4">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-lg border border-accent/40 bg-accent/10">
          <svg viewBox="0 0 24 24" className="h-5 w-5 text-accent" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M4 20l4-16 4 16 4-16 4 16" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div>
          <div className="text-[15px] font-bold tracking-tight text-slate-100">
            REALITY <span className="text-accent">COMPILER</span>
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-slate-500">
            Build it. Break it. Prove it.
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="badge-neutral">
          <span className={`h-1.5 w-1.5 rounded-full ${deterministic ? 'bg-emerald-400' : 'bg-accent'}`} />
          {deterministic ? 'deterministic core' : model}
        </span>
        <span className="badge-neutral">
          <span className="text-slate-400">target:</span> {repoName}
        </span>
      </div>
    </header>
  );
}

const STEPS = ['Compile', 'Specification', 'Architecture', 'Impact', 'Verify', 'Break', 'Proof'];

export function StepIndicator({ active, max }: { active: number; max: number }) {
  return (
    <div className="flex items-center gap-1 overflow-x-auto px-6 py-3">
      {STEPS.map((label, i) => {
        const state = i < active ? 'done' : i === active ? 'active' : 'idle';
        const reachable = i <= max;
        return (
          <div key={label} className="flex items-center gap-1">
            {i > 0 && <div className={`mx-1 h-px w-4 ${i <= active ? 'bg-accent/50' : 'bg-line'}`} />}
            <div
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 font-mono text-[11px] ${
                state === 'active'
                  ? 'bg-accent/15 text-accent'
                  : state === 'done'
                    ? 'text-emerald-300'
                    : reachable
                      ? 'text-slate-400'
                      : 'text-slate-600'
              }`}
            >
              <span>{state === 'done' ? '✓' : state === 'active' ? '●' : '○'}</span>
              {label}
            </div>
          </div>
        );
      })}
    </div>
  );
}
