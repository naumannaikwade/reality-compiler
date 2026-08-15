'use client';

import type { RequirementSpec } from '@/lib/types';
import { Panel, Chip, Field, ListItem } from './ui';

export function SpecificationPanel({ spec }: { spec: RequirementSpec }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Requirement Specification" kicker="Screen 1 · Compiled" className="lg:col-span-2">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Goal">
            <p className="leading-relaxed text-slate-100">{spec.goal}</p>
          </Field>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="kicker">Confidence</span>
              <span className="badge-neutral">{Math.round(spec.confidence * 100)}% · {spec.source}</span>
            </div>
            <p className="text-xs text-slate-500">
              Every claim below is derived from the requirement and traced to repository evidence downstream.
            </p>
          </div>
        </div>
      </Panel>

      <Panel title="Actors" kicker="Who participates">
        <div className="flex flex-wrap gap-2">
          {spec.actors.map((a) => (
            <Chip key={a}>{a}</Chip>
          ))}
        </div>
      </Panel>

      <Panel title="Entities" kicker="What is affected">
        <div className="flex flex-wrap gap-2">
          {spec.entities.map((e) => (
            <Chip key={e}>{e}</Chip>
          ))}
        </div>
      </Panel>

      <Panel title="Events" kicker="Signals">
        <ul className="space-y-1.5">
          {spec.events.map((e) => (
            <li key={e} className="font-mono text-sm text-accent">
              {e}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Constraints" kicker="Hard rules">
        <ul className="space-y-2">
          {spec.constraints.map((c) => (
            <ListItem key={c}>{c}</ListItem>
          ))}
        </ul>
      </Panel>

      <Panel title="Business rules" kicker="Behavior">
        <ul className="space-y-2">
          {spec.businessRules.map((r) => (
            <ListItem key={r}>{r}</ListItem>
          ))}
        </ul>
      </Panel>

      <Panel title="Acceptance criteria" kicker="Definition of done">
        <ul className="space-y-2">
          {spec.acceptanceCriteria.map((a) => (
            <ListItem key={a} icon="✓">
              {a}
            </ListItem>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
