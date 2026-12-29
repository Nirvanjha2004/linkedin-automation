'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { toast } from 'sonner';
import { Clock, Calendar, ChevronDown, Plus, Trash2, Loader2, Info } from 'lucide-react';
import { Campaign, LinkedInAccount, SequenceStep, TimeWindow } from '@/types';
import { DAY_NAMES, TIMEZONES, cn } from '@/lib/utils';
import { SectionCard } from '@/components/ui/section-card';
import { UpgradeModal } from '@/components/billing/UpgradeModal';
import { SequenceBuilder } from '@/components/campaigns/SequenceBuilder';
import { normalizeSequenceSteps, stepsToMessageTemplates } from '@/lib/scheduler/sequence';

interface CampaignFormProps {
  campaign?: Campaign;
  onSuccess?: (campaign: Campaign) => void;
}

const DEFAULT_SCHEDULE = {
  time_windows: [{ start_time: '09:00', end_time: '17:00' }],
  days_of_week: [1, 2, 3, 4, 5],
  timezone: 'UTC',
};

const inputCls =
  'w-full px-3.5 h-10 border border-[#E4E4DF] rounded-[8px] text-[13.5px] text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] focus:border-transparent bg-white';
const labelCls = 'block text-[13px] font-medium text-[#141413] mb-1.5';

export default function CampaignForm({ campaign, onSuccess }: CampaignFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [upgradeModal, setUpgradeModal] = useState<{ reason: string; cost: number } | null>(null);
  const [accounts, setAccounts] = useState<LinkedInAccount[]>([]);
  const [name, setName] = useState(campaign?.name || '');
  const [description, setDescription] = useState(campaign?.description || '');
  const [linkedinAccountId, setLinkedinAccountId] = useState(campaign?.linkedin_account_id || '');
  const [priority, setPriority] = useState(campaign?.priority || 1);
  const [dailyLimit, setDailyLimit] = useState(campaign?.daily_limit || 100);
  const [schedule, setSchedule] = useState(campaign?.schedule || DEFAULT_SCHEDULE);
  const [steps, setSteps] = useState<SequenceStep[]>(() =>
    normalizeSequenceSteps(campaign?.message_templates)
  );

  const isEditing = !!campaign?.id;

  useEffect(() => {
    axios.get('/api/accounts').then(({ data }) => setAccounts(data.accounts || [])).catch(() => {});
  }, []);

  const toggleDay = (day: number) => {
    const days = schedule.days_of_week;
    const newDays = days.includes(day) ? days.filter((d: number) => d !== day) : [...days, day].sort((a, b) => a - b);
    setSchedule({ ...schedule, days_of_week: newDays });
  };

  const updateTimeWindow = (idx: number, field: keyof TimeWindow, value: string) => {
    const windows = [...schedule.time_windows];
    windows[idx] = { ...windows[idx], [field]: value };
    setSchedule({ ...schedule, time_windows: windows });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedinAccountId) { toast.error('Please select a LinkedIn account'); return; }
    if (!schedule.days_of_week.length) { toast.error('Please select at least one operational day'); return; }
    setLoading(true);
    try {
      const payload = {
        name,
        description,
        linkedin_account_id: linkedinAccountId,
        priority,
        daily_limit: dailyLimit,
        schedule,
        message_templates: stepsToMessageTemplates(steps),
      };
      let response;
      if (isEditing) {
        response = await axios.patch(`/api/campaigns/${campaign!.id}`, payload);
        toast.success('Campaign updated');
      } else {
        response = await axios.post('/api/campaigns', payload);
        toast.success('Campaign created');
      }
      if (onSuccess) onSuccess(response.data.campaign);
      else router.push(`/dashboard/campaigns/${response.data.campaign.id}`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string; reason?: string; upgrade_required?: boolean; estimated_monthly_cost?: number } } };
      if (e?.response?.data?.upgrade_required) {
        setUpgradeModal({
          reason: e.response.data.reason || 'You have reached your free plan limits.',
          cost: e.response.data.estimated_monthly_cost ?? 10,
        });
      } else {
        toast.error(e?.response?.data?.error || 'Something went wrong');
      }
    } finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleSubmit}>
      {upgradeModal && (
        <UpgradeModal
          open
          onClose={() => setUpgradeModal(null)}
          reason={upgradeModal.reason}
          estimatedMonthlyCost={upgradeModal.cost}
        />
      )}

      {/* Full-Width 2-Column Split: Left = Details & Operational Schedule | Right = Visual Sequence Canvas */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column (5 cols) */}
        <div className="xl:col-span-5 space-y-5">
          <SectionCard title="Campaign Details" description="Core identity, sender account, and daily pacing cap">
            <div className="space-y-4">
              <div>
                <label className={labelCls}>Campaign Name <span className="text-[#B42318]">*</span></label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                  className={inputCls}
                  placeholder="e.g. SaaS Founders Outreach Q2"
                />
              </div>

              <div>
                <label className={labelCls}>Description</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  rows={2}
                  className="w-full px-3.5 py-2.5 border border-[#E4E4DF] rounded-[8px] text-[13.5px] text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] focus:border-transparent bg-white resize-none"
                  placeholder="Optional campaign notes..."
                />
              </div>

              <div>
                <label className={labelCls}>LinkedIn Account <span className="text-[#B42318]">*</span></label>
                <div className="relative">
                  <select
                    value={linkedinAccountId}
                    onChange={e => setLinkedinAccountId(e.target.value)}
                    required
                    className={`${inputCls} appearance-none pr-9`}
                  >
                    <option value="">Select account...</option>
                    {accounts.map(acc => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}{!acc.is_active && ' (Inactive)'}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C8C85] pointer-events-none" />
                </div>
                {!accounts.length && (
                  <p className="text-[12px] text-[#B54708] mt-1.5">
                    No accounts connected. <a href="/dashboard/accounts" className="underline font-medium">Connect one first.</a>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className={labelCls}>
                    Priority <span className="text-[11.5px] text-[#8C8C85] font-normal">(1–10)</span>
                  </label>
                  <input
                    type="number"
                    value={priority}
                    onChange={e => setPriority(parseInt(e.target.value))}
                    min={1}
                    max={10}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Daily Action Limit</label>
                  <input
                    type="number"
                    value={dailyLimit}
                    onChange={e => setDailyLimit(parseInt(e.target.value))}
                    min={1}
                    max={100}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Operational Schedule" description="Restrict automated actions to realistic working hours">
            <div className="space-y-4">
              <div>
                <label className={labelCls}>Timezone</label>
                <div className="relative">
                  <select
                    value={schedule.timezone}
                    onChange={e => setSchedule({ ...schedule, timezone: e.target.value })}
                    className={`${inputCls} appearance-none pr-9`}
                  >
                    {TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C8C85] pointer-events-none" />
                </div>
              </div>

              <div>
                <label className={labelCls}>
                  <Calendar className="inline h-3.5 w-3.5 mr-1.5 text-[#787872]" />
                  Active Days
                </label>
                <div className="grid grid-cols-7 gap-1.5">
                  {DAY_NAMES.map((day, idx) => {
                    const selected = schedule.days_of_week.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleDay(idx)}
                        className={cn(
                          'h-9 rounded-[7px] text-[12.5px] font-medium transition-colors cursor-pointer border',
                          selected
                            ? 'bg-[#141413] border-[#141413] text-white'
                            : 'bg-[#F9F9F7] border-[#E4E4DF] text-[#787872] hover:bg-[#EFEFEA]'
                        )}
                      >
                        {day.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className={`${labelCls} mb-0`}>
                    <Clock className="inline h-3.5 w-3.5 mr-1.5 text-[#787872]" />
                    Time Windows
                  </label>
                  <button
                    type="button"
                    onClick={() => setSchedule({ ...schedule, time_windows: [...schedule.time_windows, { start_time: '09:00', end_time: '17:00' }] })}
                    className="text-[12.5px] text-[#0B5CD5] font-medium hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Add window
                  </button>
                </div>
                <div className="space-y-2">
                  {schedule.time_windows.map((window: TimeWindow, idx: number) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="time"
                        value={window.start_time}
                        onChange={e => updateTimeWindow(idx, 'start_time', e.target.value)}
                        className="flex-1 h-9 px-3 border border-[#E4E4DF] rounded-[7px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5]"
                      />
                      <span className="text-[12px] text-[#8C8C85]">to</span>
                      <input
                        type="time"
                        value={window.end_time}
                        onChange={e => updateTimeWindow(idx, 'end_time', e.target.value)}
                        className="flex-1 h-9 px-3 border border-[#E4E4DF] rounded-[7px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5]"
                      />
                      {schedule.time_windows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setSchedule({ ...schedule, time_windows: schedule.time_windows.filter((_: TimeWindow, i: number) => i !== idx) })}
                          className="p-1.5 text-[#8C8C85] hover:text-[#B42318] transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-[12px] text-[#8C8C85] mt-2 flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5 shrink-0" /> Actions execute strictly inside these windows.
                </p>
              </div>
            </div>
          </SectionCard>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => router.back()}
              className="h-10 px-4 border border-[#E4E4DF] bg-white rounded-[8px] text-[13.5px] font-medium text-[#141413] hover:bg-[#F9F9F7] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 h-10 px-5 bg-[#0B5CD5] text-white rounded-[8px] text-[13.5px] font-medium hover:bg-[#094BB0] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loading ? (
                <><Loader2 className="h-4 w-4 animate-spin" />{isEditing ? 'Saving...' : 'Creating...'}</>
              ) : isEditing ? (
                'Save Changes'
              ) : (
                'Create Campaign'
              )}
            </button>
          </div>
        </div>

        {/* Right Column (7 cols): Visual Sequence Canvas */}
        <div className="xl:col-span-7">
          <SectionCard
            title="Outreach Sequence"
            description="Build your multi-step LinkedIn sequence with delays and dynamic placeholders"
            className="bg-[#F9F9F7]"
          >
            <SequenceBuilder steps={steps} onChange={setSteps} />
          </SectionCard>
        </div>
      </div>
    </form>
  );
}
