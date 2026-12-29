'use client';

import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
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
  ShieldCheck,
  Shuffle,
  Split,
  Loader2,
} from 'lucide-react';
import type { SequenceStep, SequenceStepType } from '@/types';
import { SEQUENCE_PRESETS } from '@/lib/scheduler/sequence';
import { cn } from '@/lib/utils';

interface SequenceBuilderProps {
  steps: SequenceStep[];
  onChange: (steps: SequenceStep[]) => void;
}

interface RiskFeedback {
  score: number;
  level: 'low' | 'medium' | 'high';
  flags: string[];
  suggestion: string;
  source: 'llm' | 'heuristic';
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
    placeholder: "Hi {{first_name}}, {{icebreaker}}",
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

const VARIABLES = ['{{first_name}}', '{{company}}', '{{title}}', '{{icebreaker}}'] as const;

export function SequenceBuilder({ steps, onChange }: SequenceBuilderProps) {
  const [tone, setTone] = useState<'casual' | 'direct' | 'founder'>('founder');
  const [busyStep, setBusyStep] = useState<string | null>(null);
  const [riskByStep, setRiskByStep] = useState<Record<string, RiskFeedback>>({});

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

  const runCopyAi = async (
    step: SequenceStep,
    action: 'rewrite' | 'risk_check' | 'spintax'
  ) => {
    if (step.type !== 'connection_request' && step.type !== 'message') return;
    const text = step.message ?? '';
    if (!text.trim() && action !== 'rewrite') {
      toast.error('Write a draft message first');
      return;
    }

    setBusyStep(`${step.id}:${action}`);
    try {
      const { data } = await axios.post('/api/ai/copy', {
        action,
        text,
        step_type: step.type,
        tone,
      });

      if (action === 'rewrite' && data.result?.rewritten) {
        updateStep(step.id, { message: data.result.rewritten });
        toast.success(data.result.changes_summary || 'Rewritten in a human tone');
      } else if (action === 'spintax' && data.result?.spintax) {
        updateStep(step.id, { message: data.result.spintax });
        toast.success(`Added Spintax (~${data.result.variations_count} variations)`);
      } else if (action === 'risk_check' && data.result) {
        setRiskByStep((prev) => ({ ...prev, [step.id]: data.result as RiskFeedback }));
      }
    } catch {
      toast.error('AI copy action failed');
    } finally {
      setBusyStep(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Presets + Global AI Tone Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-[#E4E4DF]">
        <div className="flex items-center gap-2 flex-wrap">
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

        <select
          value={tone}
          onChange={(e) => setTone(e.target.value as 'casual' | 'direct' | 'founder')}
          className="h-7 px-2.5 rounded-[6px] border border-[#E4E4DF] bg-white text-[12px] text-[#575752] focus:outline-none focus:ring-1 focus:ring-[#0B5CD5]"
          aria-label="AI rewrite tone"
        >
          <option value="founder">Tone: Founder-to-Founder</option>
          <option value="direct">Tone: Direct</option>
          <option value="casual">Tone: Casual</option>
        </select>
      </div>

      {/* Connected Node Timeline */}
      <div className="space-y-2.5">
        {steps.map((step, index) => {
          const meta = STEP_META[step.type];
          const Icon = meta.icon;
          const msgLen = step.message?.length ?? 0;
          const overLimit = meta.maxChars ? msgLen > meta.maxChars : false;
          const risk = riskByStep[step.id];

          return (
            <div key={step.id} className="relative">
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
                  <div className="space-y-2.5">
                    {/* AI Copy Assistant Toolbar */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => void runCopyAi(step, 'rewrite')}
                        disabled={busyStep === `${step.id}:rewrite`}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[6px] bg-[#EFF5FF] border border-[#C9DCFD] text-[#0B5CD5] text-[11.5px] font-medium hover:bg-[#DCE9FF] disabled:opacity-50 cursor-pointer"
                      >
                        {busyStep === `${step.id}:rewrite` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                        Rewrite Human
                      </button>
                      <button
                        type="button"
                        onClick={() => void runCopyAi(step, 'risk_check')}
                        disabled={busyStep === `${step.id}:risk_check`}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[6px] bg-white border border-[#E4E4DF] text-[#575752] text-[11.5px] font-medium hover:text-[#141413] hover:bg-[#F9F9F7] disabled:opacity-50 cursor-pointer"
                      >
                        {busyStep === `${step.id}:risk_check` ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShieldCheck className="h-3 w-3" />}
                        Check Risk
                      </button>
                      <button
                        type="button"
                        onClick={() => void runCopyAi(step, 'spintax')}
                        disabled={busyStep === `${step.id}:spintax`}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[6px] bg-white border border-[#E4E4DF] text-[#575752] text-[11.5px] font-medium hover:text-[#141413] hover:bg-[#F9F9F7] disabled:opacity-50 cursor-pointer"
                      >
                        {busyStep === `${step.id}:spintax` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Shuffle className="h-3 w-3" />}
                        Auto-Spintax
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateStep(step.id, {
                            ab_enabled: !step.ab_enabled,
                            variant_b_message: step.variant_b_message ?? '',
                          })
                        }
                        className={cn(
                          'inline-flex items-center gap-1 h-7 px-2.5 rounded-[6px] border text-[11.5px] font-medium transition-colors cursor-pointer ml-auto',
                          step.ab_enabled
                            ? 'bg-[#141413] border-[#141413] text-white'
                            : 'bg-white border-[#E4E4DF] text-[#575752] hover:bg-[#F9F9F7]'
                        )}
                      >
                        <Split className="h-3 w-3" />
                        {step.ab_enabled ? 'A/B Test On' : 'A/B Test'}
                      </button>
                    </div>

                    {/* Variant A */}
                    <div>
                      {step.ab_enabled && (
                        <p className="text-[11px] font-semibold text-[#575752] mb-1">Variant A (Control)</p>
                      )}
                      <textarea
                        value={step.message ?? ''}
                        onChange={(e) => updateStep(step.id, { message: e.target.value })}
                        maxLength={meta.maxChars}
                        rows={step.type === 'connection_request' ? 3 : 4}
                        placeholder={meta.placeholder}
                        className="w-full px-3.5 py-2.5 border border-[#E4E4DF] rounded-[8px] text-[13.5px] leading-relaxed text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] focus:border-transparent bg-[#F9F9F7] focus:bg-white transition-colors resize-none"
                      />
                    </div>

                    {/* Optional Variant B (auto-winner shifts traffic after 15 sends/variant) */}
                    {step.ab_enabled && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-[11px] font-semibold text-[#0B5CD5]">
                            Variant B (Auto-shifts 80% traffic to higher reply-rate winner)
                          </p>
                          {meta.maxChars && (
                            <span className="text-[11px] text-[#8C8C85] tabular-nums">
                              {(step.variant_b_message ?? '').length} / {meta.maxChars}
                            </span>
                          )}
                        </div>
                        <textarea
                          value={step.variant_b_message ?? ''}
                          onChange={(e) => updateStep(step.id, { variant_b_message: e.target.value })}
                          maxLength={meta.maxChars}
                          rows={step.type === 'connection_request' ? 2 : 3}
                          placeholder="Write an alternative opening to test against Variant A…"
                          className="w-full px-3.5 py-2.5 border border-[#C9DCFD] rounded-[8px] text-[13.5px] leading-relaxed text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] bg-[#EFF5FF]/40 focus:bg-white transition-colors resize-none"
                        />
                      </div>
                    )}

                    {/* Risk Check Feedback */}
                    {risk && (
                      <div
                        className={cn(
                          'rounded-[8px] border p-3 text-[12px] space-y-1',
                          risk.level === 'low'
                            ? 'bg-[#ECFDF3] border-[#ABEFC6] text-[#157F4B]'
                            : risk.level === 'medium'
                              ? 'bg-[#FFFAEB] border-[#FEDF89] text-[#B54708]'
                              : 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                        )}
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span>Reply-Friendliness Score: {risk.score} / 100</span>
                          <span className="capitalize">{risk.level} risk</span>
                        </div>
                        {risk.flags.length > 0 && (
                          <ul className="list-disc pl-4 space-y-0.5 opacity-90">
                            {risk.flags.map((flag, i) => <li key={i}>{flag}</li>)}
                          </ul>
                        )}
                        <p className="pt-0.5 font-medium">{risk.suggestion}</p>
                      </div>
                    )}

                    {/* Variables + Counter */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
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
