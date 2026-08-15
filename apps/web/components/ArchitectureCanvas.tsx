'use client';

import { useState } from 'react';
import type { Architecture, ArchComponent } from '@/lib/types';
import { ArchGraph } from './ArchGraph';
import { Panel, Field, ListItem, Chip } from './ui';

export function ArchitectureCanvas({ architecture }: { architecture: Architecture }) {
  const [selected, setSelected] = useState<ArchComponent | null>(null);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <Panel
        title="Architecture"
        kicker="Screen 2 · Generated design"
        actions={
          <div className="flex gap-2">
            {architecture.components.map((c) => (
              <Chip key={c.id}>{c.name}</Chip>
            ))}
          </div>
        }
        className="overflow-hidden"
      >
        <div className="overflow-x-auto pb-2">
          <ArchGraph architecture={architecture} selectedId={selected?.id ?? null} onSelect={setSelected} />
        </div>
        <p className="mt-2 text-center text-xs text-slate-500">Click a node to inspect its purpose, files, and risks.</p>
      </Panel>

      <div className="space-y-4">
        <Panel title={selected ? selected.name : 'Flow'} kicker={selected ? selected.type : 'Primary request/event flow'}>
          {selected ? (
            <div className="space-y-4">
              <Field label="Purpose">
                <p className="text-sm leading-relaxed">{selected.purpose}</p>
              </Field>
              {selected.inputs.length > 0 && (
                <Field label="Inputs">
                  <ul className="space-y-1">{selected.inputs.map((i) => <ListItem key={i} icon="←">{i}</ListItem>)}</ul>
                </Field>
              )}
              {selected.outputs.length > 0 && (
                <Field label="Outputs">
                  <ul className="space-y-1">{selected.outputs.map((o) => <ListItem key={o} icon="→">{o}</ListItem>)}</ul>
                </Field>
              )}
              <Field label="Repository files">
                {selected.files.length ? (
                  <ul className="space-y-1">
                    {selected.files.map((f) => (
                      <li key={f} className="font-mono text-[12px] text-emerald-300">{f}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-amber-300">No existing file — proposed as new</p>
                )}
              </Field>
              {selected.risks.length > 0 && (
                <Field label="Risks">
                  <ul className="space-y-1">{selected.risks.map((r) => <ListItem key={r} icon="⚠">{r}</ListItem>)}</ul>
                </Field>
              )}
            </div>
          ) : (
            <ol className="space-y-2">
              {architecture.flow.map((id, i) => {
                const comp = architecture.components.find((c) => c.id === id);
                return (
                  <li key={id} className="flex items-center gap-2 text-sm">
                    <span className="font-mono text-[11px] text-slate-600">{String(i + 1).padStart(2, '0')}</span>
                    <span className="text-slate-300">{comp?.name ?? id}</span>
                    {i < architecture.flow.length - 1 && <span className="ml-auto text-slate-600">↓</span>}
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>

        <Panel title="APIs" kicker="Endpoints">
          {architecture.apis.length ? (
            <ul className="space-y-2">
              {architecture.apis.map((a, i) => (
                <li key={i} className="text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-[11px] ${a.method === 'POST' ? 'text-amber-300' : 'text-emerald-300'}`}>
                      {a.method}
                    </span>
                    <span className="font-mono text-[12px] text-slate-200">{a.path}</span>
                    {!a.existing && <span className="badge-warn">new</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{a.description}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">No API endpoints were generated.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
