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
    badgeCls: 'bg-[#F4F4F1] text-[#141413] ring-[#E4E4DF]',
    hasMessage: false,
    defaultDelay: 0,
  },
  connection_request: {
    label: 'Connection Request',
    description: 'Send a LinkedIn invitation (optional note, max 300 chars)',
    icon: UserPlus,
    badgeCls: 'bg-[#EFF5FF] text-[#0B5CD5] ring-[#C9DCFD]',
    hasMessage: true,
    maxChars: 300,
    placeholder: "Hi {{first_name}}, I'd love to connect...",
    defaultDelay: 0,
  },
  message: {
    label: 'Message / Follow-up',
    description: 'Send a direct message after connection is accepted (auto-pauses on reply)',
    icon: MessageSquare,
    badgeCls: 'bg-[#ECFDF3] text-[#157F4B] ring-[#ABEFC6]',
    hasMessage: true,
    placeholder: 'Hi {{first_name}}, thanks for connecting!...',
    defaultDelay: 3,
  },
  withdraw_invite: {
    label: 'Withdraw Pending Invite',
    description: 'Auto-withdraw unanswered invitation after X days to protect account health',
    icon: UserMinus,
    badgeCls: 'bg-[#FFFAEB] text-[#B54708] ring-[#FEDF89]',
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
      <div className="flex items-center gap-2 flex-wrap pb-3 border-b border-[#E4E4DF]">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#575752]">
          <Sparkles className="h-3.5 w-3.5 text-[#0B5CD5]" />
          Presets:
        </span>
        {SEQUENCE_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => onChange(preset.steps.map((s) => ({ ...s, id: `${s.id}-${Date.now()}` })))}
            className="px-3 py-1 rounded-full text-[12px] font-medium bg-white border border-[#E4E4DF] text-[#141413] hover:border-[#0B5CD5] hover:text-[#0B5CD5] transition-colors cursor-pointer"
            title={preset.description}
          >
            {preset.name}
          </button>
        ))}
      </div>

      {/* Connected Node Timeline */}
      <div className="space-y-2.5">
        {steps.map((step, index) => {
          const meta = STEP_META[step.type];
          const Icon = meta.icon;
          const msgLen = step.message?.length ?? 0;
          const overLimit = meta.maxChars ? msgLen > meta.maxChars : false;

          return (
            <div key={step.id} className="relative">
              {/* Delay connector between steps */}
              {index > 0 && (
                <div className="flex items-center gap-2.5 pl-6 py-1.5">
                  <div className="w-[1.5px] h-5 bg-[#D4D4CE]" />
                  <div className="inline-flex items-center gap-1.5 bg-white border border-[#E4E4DF] rounded-full px-3 py-1 text-[12px] text-[#575752]">
                    <Clock className="h-3 w-3 text-[#8C8C85]" />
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
                      className="w-11 text-center bg-[#F9F9F7] border border-[#E4E4DF] rounded-[5px] px-1 py-0.5 text-[12px] font-semibold text-[#141413] focus:outline-none focus:ring-1 focus:ring-[#0B5CD5]"
                    />
                    <span>{step.delay_days === 1 ? 'day' : 'days'}</span>
                  </div>
                </div>
              )}

              {/* Step Card */}
              <div className="rounded-[10px] border border-[#E4E4DF] bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="w-6 h-6 rounded-full bg-[#141413] text-white text-[11.5px] font-semibold flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-medium ring-1 ring-inset',
                        meta.badgeCls
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {meta.label}
                    </span>
                    <span className="text-[12px] text-[#8C8C85]">
                      {meta.description}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveStep(index, -1)}
                      disabled={index === 0}
                      className="p-1.5 text-[#8C8C85] hover:text-[#141413] hover:bg-[#F4F4F1] rounded-[6px] disabled:opacity-30 cursor-pointer"
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStep(index, 1)}
                      disabled={index === steps.length - 1}
                      className="p-1.5 text-[#8C8C85] hover:text-[#141413] hover:bg-[#F4F4F1] rounded-[6px] disabled:opacity-30 cursor-pointer"
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStep(step.id)}
                        className="p-1.5 text-[#8C8C85] hover:text-[#B42318] hover:bg-[#FEF3F2] rounded-[6px] cursor-pointer"
                        title="Remove step"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {meta.hasMessage && (
                  <div className="space-y-2">
                    <textarea
                      value={step.message ?? ''}
                      onChange={(e) => updateStep(step.id, { message: e.target.value })}
                      maxLength={meta.maxChars}
                      rows={step.type === 'connection_request' ? 3 : 4}
                      placeholder={meta.placeholder}
                      className="w-full px-3.5 py-2.5 border border-[#E4E4DF] rounded-[8px] text-[13.5px] leading-relaxed text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] focus:border-transparent bg-[#F9F9F7] focus:bg-white transition-colors resize-none"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {VARIABLES.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => insertVariable(step, v)}
                            className="px-2.5 py-1 rounded-[6px] bg-[#F4F4F1] border border-[#E4E4DF] hover:border-[#0B5CD5] hover:bg-[#EFF5FF] hover:text-[#0B5CD5] text-[11.5px] font-mono text-[#575752] transition-colors cursor-pointer"
                          >
                            + {v}
                          </button>
                        ))}
                      </div>
                      {meta.maxChars && (
                        <span className={cn('text-[12px] tabular-nums', overLimit ? 'text-[#B42318] font-medium' : 'text-[#8C8C85]')}>
                          {msgLen} / {meta.maxChars}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add step dock */}
      <div className="pt-2 border-t border-[#E4E4DF]">
        <p className="text-[12px] font-medium text-[#575752] mb-2">Add step to sequence:</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(Object.keys(STEP_META) as SequenceStepType[]).map((type) => {
            const meta = STEP_META[type];
            const Icon = meta.icon;
            return (
              <button
                key={type}
                type="button"
                onClick={() => addStep(type)}
                disabled={steps.length >= 12}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[8px] border border-[#E4E4DF] bg-white text-[12px] font-medium text-[#141413] hover:border-[#0B5CD5] hover:bg-[#EFF5FF] hover:text-[#0B5CD5] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Plus className="h-3 w-3 shrink-0" />
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{meta.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
