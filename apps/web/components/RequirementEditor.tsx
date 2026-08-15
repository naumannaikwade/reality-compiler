'use client';

import { useState } from 'react';
import type { RepoContext } from '@/lib/types';

const EXAMPLES = [
  'Notify repository owners when a repository receives a new star, while preventing duplicate notifications for the same event.',
  'Send a confirmation email exactly once when an order is placed.',
  'Auto-assign a new issue to the repository owner, deduplicating repeated webhooks.',
];

export function RequirementEditor({
  context,
  onCompile,
  busy,
  error,
}: {
  context: RepoContext | null;
  onCompile: (requirement: string) => void;
  busy: boolean;
  error: string | null;
}) {
  const [value, setValue] = useState('');
  const canSubmit = value.trim().length >= 8 && !busy;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-100">
          What should the system do?
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Describe a feature in plain language. Reality Compiler turns it into a specification, an architecture,
          tests, and failure simulations — grounded in your real repository.
        </p>
      </div>

      <div className="panel panel-pad mt-8">
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          rows={5}
          placeholder="e.g. Notify repository owners when a repository receives a new star, while preventing duplicate notifications for the same event."
          className="w-full resize-none rounded-lg border border-line bg-ink-850 p-4 font-mono text-sm text-slate-100 placeholder:text-slate-600 focus:border-accent/60 focus:outline-none focus:ring-1 focus:ring-accent/40"
        />

        <div className="mt-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-mono uppercase tracking-wider text-slate-500">Target system</span>
            <span className="badge-neutral">{context ? context.name : 'loading…'}</span>
            {context && (
              <span className="hidden font-mono text-[11px] text-slate-600 sm:inline">
                {context.summary.totalModules} modules · {context.summary.routes} routes · {context.summary.models} models
              </span>
            )}
          </div>
          <button className="btn-primary" disabled={!canSubmit} onClick={() => onCompile(value.trim())}>
            {busy ? 'Compiling…' : 'Compile System'}
            <span aria-hidden>→</span>
          </button>
        </div>

        {error && <div className="mt-3 rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{error}</div>}
      </div>

      <div className="mt-6">
        <div className="kicker mb-2">Try one</div>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.slice(0, 20)}
              onClick={() => setValue(ex)}
              className="rounded-lg border border-line bg-ink-800/60 px-3 py-1.5 text-left text-xs text-slate-300 transition-colors hover:border-accent/40 hover:text-slate-100"
            >
              {ex.length > 60 ? ex.slice(0, 60) + '…' : ex}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
