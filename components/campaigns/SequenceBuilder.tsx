'use client';

import {
  Eye,
  UserPlus,
  MessageSquare,
  UserMinus,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Clock,
  Sparkles,
} from 'lucide-react';
import type { SequenceStep, SequenceStepType } from '@/types';
import { SEQUENCE_PRESETS } from '@/lib/scheduler/sequence';
import { cn } from '@/lib/utils';

interface SequenceBuilderProps {
  steps: SequenceStep[];
  onChange: (steps: SequenceStep[]) => void;
}

const STEP_META: Record<
  SequenceStepType,
  {
    label: string;
    description: string;
    icon: React.ElementType;
    badgeCls: string;
    hasMessage: boolean;
    maxChars?: number;
    placeholder?: string;
    defaultDelay: number;
  }
> = {
  profile_view: {
    label: 'Profile View',
    description: 'Visit the lead profile to warm them up and enrich their data',
    icon: Eye,
    badgeCls: 'bg-sky-50 text-sky-700 ring-sky-200',
    hasMessage: false,
    defaultDelay: 0,
  },
  connection_request: {
    label: 'Connection Request',
    description: 'Send a LinkedIn invitation (optional note, max 300 chars)',
    icon: UserPlus,
    badgeCls: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    hasMessage: true,
    maxChars: 300,
    placeholder: "Hi {{first_name}}, I'd love to connect...",
    defaultDelay: 0,
  },
  message: {
    label: 'Message / Follow-up',
    description: 'Send a direct message after connection is accepted',
    icon: MessageSquare,
    badgeCls: 'bg-violet-50 text-violet-700 ring-violet-200',
    hasMessage: true,
    placeholder: 'Hi {{first_name}}, thanks for connecting!...',
    defaultDelay: 3,
  },
  withdraw_invite: {
    label: 'Withdraw Pending Invite',
    description: 'Auto-withdraw unanswered invitation after X days to protect account health',
    icon: UserMinus,
    badgeCls: 'bg-amber-50 text-amber-700 ring-amber-200',
    hasMessage: false,
    defaultDelay: 14,
  },
};

const VARIABLES = ['{{first_name}}', '{{company}}', '{{title}}'] as const;

export function SequenceBuilder({ steps, onChange }: SequenceBuilderProps) {
  const addStep = (type: SequenceStepType) => {
    const meta = STEP_META[type];
    const next: SequenceStep = {
      id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      delay_days: steps.length === 0 ? 0 : meta.defaultDelay,
      ...(meta.hasMessage ? { message: '' } : {}),
    };
    onChange([...steps, next]);
  };

  const updateStep = (id: string, patch: Partial<SequenceStep>) => {
    onChange(steps.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeStep = (id: string) => {
    onChange(steps.filter((s) => s.id !== id));
  };

  const moveStep = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange(copy);
  };

  const insertVariable = (step: SequenceStep, variable: string) => {
    const current = step.message ?? '';
    const updated = current ? `${current} ${variable}` : variable;
    const max = STEP_META[step.type].maxChars;
    if (max && updated.length > max) return;
    updateStep(step.id, { message: updated });
  };

  return (
    <div className="space-y-4">
      {/* Presets bar */}
      <div className="flex items-center gap-2 flex-wrap pb-2 border-b border-zinc-100">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500">
          <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
          Presets:
        </span>
        {SEQUENCE_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => onChange(preset.steps.map((s) => ({ ...s, id: `${s.id}-${Date.now()}` })))}
            className="px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-100 text-zinc-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
            title={preset.description}
          >
            {preset.name}
          </button>
        ))}
      </div>

      {/* Timeline */}
      <div className="space-y-3">
        {steps.map((step, index) => {
          const meta = STEP_META[step.type];
          const Icon = meta.icon;
          const msgLen = step.message?.length ?? 0;
          const overLimit = meta.maxChars ? msgLen > meta.maxChars : false;

          return (
            <div key={step.id} className="relative">
              {/* Delay connector between steps */}
              {index > 0 && (
                <div className="flex items-center gap-2 pl-5 py-1.5">
                  <div className="w-px h-4 bg-zinc-200" />
                  <div className="inline-flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-full px-2.5 py-0.5 text-xs text-zinc-600">
                    <Clock className="h-3 w-3 text-zinc-400" />
                    <span>Wait</span>
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={step.delay_days}
                      onChange={(e) =>
                        updateStep(step.id, {
                          delay_days: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-11 text-center bg-white border border-zinc-200 rounded px-1 py-0 text-xs font-semibold text-zinc-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <span>{step.delay_days === 1 ? 'day' : 'days'}</span>
                  </div>
                </div>
              )}

              {/* Step Card */}
              <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-zinc-100 text-zinc-600 text-xs font-semibold flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset',
                        meta.badgeCls
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {meta.label}
                    </span>
                    <span className="text-xs text-zinc-400 hidden sm:inline">
                      {meta.description}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveStep(index, -1)}
                      disabled={index === 0}
                      className="p-1 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStep(index, 1)}
                      disabled={index === steps.length - 1}
                      className="p-1 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStep(step.id)}
                        className="p-1 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded"
                        title="Remove step"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {meta.hasMessage && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {VARIABLES.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => insertVariable(step, v)}
                            className="px-2 py-0.5 rounded bg-zinc-100 hover:bg-indigo-50 hover:text-indigo-700 text-[11px] font-mono text-zinc-600 transition-colors"
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                      {meta.maxChars && (
                        <span className={cn('text-xs tabular-nums', overLimit ? 'text-red-500 font-medium' : 'text-zinc-400')}>
                          {msgLen}/{meta.maxChars}
                        </span>
                      )}
                    </div>
                    <textarea
                      value={step.message ?? ''}
                      onChange={(e) => updateStep(step.id, { message: e.target.value })}
                      maxLength={meta.maxChars}
                      rows={step.type === 'connection_request' ? 2 : 3}
                      placeholder={meta.placeholder}
                      className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white resize-none"
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add step toolbar */}
      <div className="pt-2">
        <p className="text-xs font-medium text-zinc-500 mb-2">Add step to sequence:</p>
        <div className="flex items-center gap-2 flex-wrap">
          {(Object.keys(STEP_META) as SequenceStepType[]).map((type) => {
            const meta = STEP_META[type];
            const Icon = meta.icon;
            return (
              <button
                key={type}
                type="button"
                onClick={() => addStep(type)}
                disabled={steps.length >= 12}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 disabled:opacity-40 transition-colors"
              >
                <Plus className="h-3 w-3" />
                <Icon className="h-3.5 w-3.5" />
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
