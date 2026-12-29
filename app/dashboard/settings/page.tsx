'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import {
  User, CreditCard, Plug, Shield, Sparkles, Loader2,
  AlertTriangle, AlertCircle,
  Plus, Trash2, Send, Copy, Check, KeyRound,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { UpgradeModal } from '@/components/billing/UpgradeModal';
import { WEBHOOK_EVENTS, type WebhookEventType } from '@/lib/webhooks/dispatcher';
import type { BillingStatus } from '@/types';

type Section = 'profile' | 'ai' | 'billing' | 'integrations' | 'security';

interface UserData {
  email?: string;
  user_metadata?: { full_name?: string };
  last_sign_in_at?: string;
}

function Field({
  label, hint, children,
}: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[13px] font-medium text-[#141413]">{label}</label>
      {children}
      {hint && <p className="text-[12px] text-[#8C8C85]">{hint}</p>}
    </div>
  );
}

const inputCls =
  'w-full px-3.5 h-10 border border-[#E4E4DF] rounded-[8px] text-[13.5px] bg-white text-[#141413] ' +
  'placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] focus:border-transparent transition-shadow';

const disabledInputCls =
  'w-full px-3.5 h-10 border border-[#E4E4DF] rounded-[8px] text-[13.5px] bg-[#F9F9F7] text-[#8C8C85] cursor-not-allowed';

function SettingsSection({
  title, description, children, footer, className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('bg-white rounded-[10px] border border-[#E4E4DF] overflow-hidden flex flex-col', className)}>
      <div className="px-6 py-4 border-b border-[#E4E4DF]">
        <p className="text-[15px] font-semibold text-[#141413]">{title}</p>
        {description && <p className="text-[12.5px] text-[#8C8C85] mt-0.5">{description}</p>}
      </div>
      <div className="px-6 py-5 space-y-4 flex-1">{children}</div>
      {footer && (
        <div className="px-6 py-3.5 bg-[#F9F9F7] border-t border-[#E4E4DF] flex items-center justify-end gap-2.5">
          {footer}
        </div>
      )}
    </div>
  );
}

function DangerSection({
  title, description, action,
}: { title: string; description: string; action: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 py-4">
      <div>
        <p className="text-[13.5px] font-medium text-[#141413]">{title}</p>
        <p className="text-[12px] text-[#8C8C85] mt-0.5">{description}</p>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}

function ConfirmModal({
  open, title, description, confirmLabel, onConfirm, onCancel, destructive,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/35" onClick={onCancel} />
      <div className="relative bg-white rounded-[12px] border border-[#E4E4DF] shadow-xl p-6 w-full max-w-sm">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-9 h-9 rounded-[8px] bg-[#FEF3F2] border border-[#FECDCA] flex items-center justify-center shrink-0">
            <AlertTriangle className="h-4 w-4 text-[#B42318]" />
          </div>
          <div>
            <p className="text-[15px] font-semibold text-[#141413]">{title}</p>
            <p className="text-[13px] text-[#575752] mt-1">{description}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            size="sm"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

const NAV: { id: Section; label: string; icon: React.ElementType }[] = [
  { id: 'profile',      label: 'Profile & Safety', icon: User       },
  { id: 'ai',           label: 'AI Co-Pilot',      icon: Sparkles   },
  { id: 'billing',      label: 'Billing & Plan',   icon: CreditCard },
  { id: 'integrations', label: 'Webhooks & Apps',  icon: Plug       },
  { id: 'security',     label: 'Security',         icon: Shield     },
];

function ProfileSection({ user }: { user: UserData | null }) {
  const [fullName, setFullName] = useState(user?.user_metadata?.full_name || '');
  const [saving, setSaving] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    setFullName(user?.user_metadata?.full_name || '');
  }, [user]);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: fullName } });
    if (error) toast.error(error.message);
    else toast.success('Profile updated');
    setSaving(false);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
      <SettingsSection
        title="Personal Information"
        description="Update your display name across OutreachIQ"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFullName(user?.user_metadata?.full_name || '')}>
              Reset
            </Button>
            <Button size="sm" onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Changes
            </Button>
          </>
        }
      >
        <Field label="Full name" hint="Shown across your workspace and sender logs">
          <input
            type="text"
            value={fullName}
            onChange={e => setFullName(e.target.value)}
            className={inputCls}
            placeholder="Your name"
          />
        </Field>
        <Field label="Email address" hint="Managed via Supabase Authentication">
          <input
            type="email"
            value={user?.email || ''}
            disabled
            className={disabledInputCls}
          />
        </Field>
      </SettingsSection>

      <SettingsSection
        title="LinkedIn Safety Limits"
        description="Automatically enforced by the background worker to protect accounts"
      >
        <div className="divide-y divide-[#EFEFEA]">
          {[
            ['Daily invite warm-up cap',   '15 → 50 / day'],
            ['Rolling weekly invite cap',  '150 / week'],
            ['Randomized action delay',    '30–90 seconds'],
            ['Connection note max length', '300 characters'],
            ['Reply auto-pause guard',     'Enabled'],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <span className="text-[13.5px] text-[#575752]">{label}</span>
              <span className="text-[13.5px] font-semibold text-[#141413] tabular-nums">{value}</span>
            </div>
          ))}
        </div>
      </SettingsSection>
    </div>
  );
}

function AiSettingsSection() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [icpDescription, setIcpDescription] = useState('');
  const [offerContext, setOfferContext] = useState('');
  const [defaultTone, setDefaultTone] = useState<'casual' | 'direct' | 'founder'>('founder');
  const [provider, setProvider] = useState<'auto' | 'openai' | 'gemini' | 'anthropic'>('auto');
  const [apiKey, setApiKey] = useState('');
  const [hasCustomKey, setHasCustomKey] = useState(false);
  const [mode, setMode] = useState<'llm' | 'heuristic'>('heuristic');
  const [activeProvider, setActiveProvider] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/ai/settings')
      .then((r) => r.json())
      .then((data) => {
        const s = data.settings;
        if (s) {
          setIcpDescription(s.icp_description || '');
          setOfferContext(s.offer_context || '');
          setDefaultTone(s.default_tone || 'founder');
          setProvider(s.provider || 'auto');
          setHasCustomKey(Boolean(s.has_custom_key));
          setMode(s.mode || 'heuristic');
          setActiveProvider(s.active_provider || null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const saveSettings = async (clearKey = false) => {
    setSaving(true);
    try {
      const res = await fetch('/api/ai/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          icp_description: icpDescription,
          offer_context: offerContext,
          default_tone: defaultTone,
          provider,
          ...(clearKey ? { api_key: '' } : apiKey.trim() ? { api_key: apiKey.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to save AI settings');
        return;
      }
      setHasCustomKey(Boolean(data.settings?.has_custom_key));
      setMode(data.settings?.mode || 'heuristic');
      setActiveProvider(data.settings?.active_provider || null);
      setApiKey('');
      toast.success('AI Co-Pilot settings saved');
    } catch {
      toast.error('Failed to save AI settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-5 w-5 animate-spin text-[#0B5CD5]" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
      <SettingsSection
        title="ICP & Product Context"
        description="Powers auto-icebreakers, ICP lead scoring, draft replies, and voice-note scripts"
        footer={
          <Button size="sm" onClick={() => void saveSettings(false)} disabled={saving}>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save AI Settings
          </Button>
        }
      >
        <Field label="Ideal Customer Profile (ICP)" hint="Describe who you want to connect with in one sentence">
          <textarea
            value={icpDescription}
            onChange={(e) => setIcpDescription(e.target.value)}
            rows={3}
            placeholder="e.g. Series A–B fintech CTOs and VPs of Engineering hiring senior engineers"
            className="w-full px-3.5 py-2.5 border border-[#E4E4DF] rounded-[8px] text-[13.5px] bg-white text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] resize-none"
          />
        </Field>
        <Field label="Your Offer / Context" hint="Briefly explain what you build or why you reach out">
          <textarea
            value={offerContext}
            onChange={(e) => setOfferContext(e.target.value)}
            rows={3}
            placeholder="e.g. We help engineering teams automate referral outreach safely across multiple LinkedIn accounts"
            className="w-full px-3.5 py-2.5 border border-[#E4E4DF] rounded-[8px] text-[13.5px] bg-white text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] resize-none"
          />
        </Field>
        <Field label="Default Writing Tone">
          <div className="grid grid-cols-3 gap-2">
            {([
              ['founder', 'Founder-to-Founder'],
              ['direct', 'Direct'],
              ['casual', 'Casual'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDefaultTone(key)}
                className={cn(
                  'h-9 rounded-[8px] border text-[12.5px] font-medium transition-colors cursor-pointer',
                  defaultTone === key
                    ? 'bg-[#141413] border-[#141413] text-white'
                    : 'bg-white border-[#E4E4DF] text-[#575752] hover:bg-[#F9F9F7]'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>
      </SettingsSection>

      <SettingsSection
        title="Model Provider (BYOK)"
        description="Use OpenAI, Gemini, or Anthropic — or run with built-in smart fallback heuristics"
      >
        <div className="flex items-center justify-between p-3.5 rounded-[8px] bg-[#F9F9F7] border border-[#E4E4DF]">
          <div>
            <p className="text-[13px] font-semibold text-[#141413]">Active Engine</p>
            <p className="text-[12px] text-[#8C8C85]">
              {mode === 'llm'
                ? `Live LLM connected (${activeProvider})`
                : 'Built-in smart fallback active (add an API key for live LLM)'}
            </p>
          </div>
          <Badge variant={mode === 'llm' ? 'success' : 'secondary'}>
            {mode === 'llm' ? 'Live LLM' : 'Fallback'}
          </Badge>
        </div>

        <Field label="Preferred Provider">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as 'auto' | 'openai' | 'gemini' | 'anthropic')}
            className={inputCls}
          >
            <option value="auto">Auto-detect (from key or env)</option>
            <option value="openai">OpenAI (GPT-4o mini)</option>
            <option value="gemini">Google Gemini (2.0 Flash)</option>
            <option value="anthropic">Anthropic (Claude 3.5 Haiku)</option>
          </select>
        </Field>

        <Field
          label="Personal API Key (encrypted at rest)"
          hint={hasCustomKey ? 'A custom key is saved. Enter a new one to replace it.' : 'Optional — falls back to server env vars OPENAI_API_KEY / GEMINI_API_KEY / ANTHROPIC_API_KEY.'}
        >
          <div className="flex gap-2">
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={hasCustomKey ? '••••••••••••••••' : 'sk-... / AIza... / sk-ant-...'}
              className={inputCls}
            />
            {hasCustomKey && (
              <Button variant="outline" size="md" onClick={() => void saveSettings(true)} disabled={saving} className="shrink-0 h-10">
                Clear
              </Button>
            )}
          </div>
        </Field>
      </SettingsSection>
    </div>
  );
}

function BillingSection() {
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [portalLoading, setPortalLoading] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  useEffect(() => {
    fetch('/api/billing/status')
      .then(r => r.json())
      .then(data => setStatus(data))
      .finally(() => setLoadingStatus(false));
  }, []);

  const openPortal = async () => {
    setPortalLoading(true);
    try {
      const res = await fetch('/api/billing/portal', { method: 'POST' });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
    } finally {
      setPortalLoading(false);
    }
  };

  const planBadge = () => {
    if (!status) return null;
    if (status.subscription_status === 'past_due') return <Badge variant="warning">Past due</Badge>;
    if (status.plan === 'paid') return <Badge variant="success">Paid Plan</Badge>;
    return <Badge variant="secondary">Free Plan</Badge>;
  };

  if (loadingStatus) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-5 w-5 animate-spin text-[#0B5CD5]" />
      </div>
    );
  }

  const isPaid = status?.plan === 'paid';
  const isPastDue = status?.subscription_status === 'past_due';

  return (
    <div className="space-y-6">
      {isPastDue && (
        <div className="flex items-start gap-3 p-4 rounded-[10px] bg-[#FFFAEB] border border-[#FEDF89]">
          <AlertCircle className="h-4 w-4 text-[#B54708] mt-0.5 shrink-0" />
          <div>
            <p className="text-[13.5px] font-semibold text-[#B54708]">Payment past due</p>
            <p className="text-[12.5px] text-[#B54708]/90 mt-0.5">
              Your payment failed. You have a 3-day grace period before access is restricted.
              {status?.grace_period_ends_at && (
                <> Grace period ends {new Date(status.grace_period_ends_at).toLocaleDateString()}.</>
              )}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        <SettingsSection
          title="Current Subscription"
          description={isPaid ? 'Unlimited campaigns & leads enabled' : '1 campaign, 50 leads, and 1 LinkedIn account included'}
        >
          <div className="flex items-center justify-between p-4 rounded-[8px] bg-[#F9F9F7] border border-[#E4E4DF]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <p className="text-[15px] font-semibold text-[#141413]">
                  {isPaid ? 'OutreachIQ Pro' : 'OutreachIQ Free'}
                </p>
                {planBadge()}
              </div>
              <p className="text-[12.5px] text-[#8C8C85]">
                {isPaid ? '$10 / additional connected LinkedIn account' : 'Upgrade to add more LinkedIn accounts'}
              </p>
            </div>
            {isPaid ? (
              <Button variant="outline" size="sm" onClick={openPortal} disabled={portalLoading}>
                {portalLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Manage Billing
              </Button>
            ) : (
              <Button size="sm" onClick={() => setUpgradeOpen(true)}>
                Upgrade
              </Button>
            )}
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-[8px] bg-[#F9F9F7] border border-[#E4E4DF]">
            <CreditCard className="h-4 w-4 text-[#8C8C85] mt-0.5 shrink-0" />
            <p className="text-[12px] text-[#575752] leading-relaxed">
              Billing is calculated from the peak number of connected LinkedIn accounts during the billing cycle.
            </p>
          </div>
        </SettingsSection>

        <SettingsSection
          title="Cycle Usage Ledger"
          description="Real-time seat and invoice meter for the current period"
        >
          <div className="divide-y divide-[#EFEFEA]">
            <div className="flex items-center justify-between py-3 first:pt-0">
              <span className="text-[13.5px] text-[#575752]">Connected accounts</span>
              <span className="text-[14px] font-semibold text-[#141413] tabular-nums">
                {status?.current_accounts ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-[13.5px] text-[#575752]">Peak accounts this cycle</span>
              <span className="text-[14px] font-semibold text-[#141413] tabular-nums">
                {status?.peak_accounts ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-[13.5px] text-[#575752]">Estimated next invoice</span>
              <span className="text-[14px] font-semibold text-[#0B5CD5] tabular-nums">
                ${status?.estimated_next_invoice ?? 0}
              </span>
            </div>
            {status?.current_period_end && (
              <div className="flex items-center justify-between py-3 last:pb-0">
                <span className="text-[13.5px] text-[#575752]">Current period ends</span>
                <span className="text-[13.5px] font-medium text-[#141413] tabular-nums">
                  {new Date(status.current_period_end).toLocaleDateString()}
                </span>
              </div>
            )}
          </div>
        </SettingsSection>
      </div>

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason="Connect more LinkedIn accounts and create additional campaigns."
        estimatedMonthlyCost={10}
      />
    </div>
  );
}

interface WebhookItem {
  id: string;
  url: string;
  secret: string;
  events: string[];
  is_active: boolean;
  ai_enrich?: boolean;
  warm_only?: boolean;
  last_triggered_at?: string | null;
  last_status_code?: number | null;
}

interface McpKeyItem {
  id: string;
  name: string;
  key_prefix: string;
  last_used_at?: string | null;
  created_at: string;
}

function IntegrationsSection() {
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [loadingHooks, setLoadingHooks] = useState(true);
  const [newUrl, setNewUrl] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<WebhookEventType[]>([
    'lead.connected',
    'lead.replied',
  ]);
  const [aiEnrich, setAiEnrich] = useState(true);
  const [warmOnly, setWarmOnly] = useState(false);
  const [creating, setCreating] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [mcpKeys, setMcpKeys] = useState<McpKeyItem[]>([]);
  const [loadingMcp, setLoadingMcp] = useState(true);
  const [mcpMigrationRequired, setMcpMigrationRequired] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);

  const loadWebhooks = useCallback(async () => {
    try {
      const res = await fetch('/api/webhooks');
      if (res.ok) {
        const data = await res.json();
        setWebhooks(data.webhooks ?? []);
      }
    } catch { /* ignore */ }
    finally { setLoadingHooks(false); }
  }, []);

  const loadMcpKeys = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/mcp-keys');
      if (res.ok) {
        const data = await res.json();
        setMcpKeys(data.keys ?? []);
        setMcpMigrationRequired(Boolean(data.migration_required));
      }
    } catch { /* ignore */ }
    finally { setLoadingMcp(false); }
  }, []);

  useEffect(() => {
    void loadWebhooks();
    void loadMcpKeys();
  }, [loadWebhooks, loadMcpKeys]);

  const toggleEvent = (ev: WebhookEventType) => {
    setSelectedEvents((prev) =>
      prev.includes(ev) ? prev.filter((e) => e !== ev) : [...prev, ev]
    );
  };

  const addWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl.trim() || !selectedEvents.length) return;
    setCreating(true);
    try {
      const res = await fetch('/api/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: newUrl.trim(),
          events: selectedEvents,
          ai_enrich: aiEnrich,
          warm_only: warmOnly,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to add webhook');
        return;
      }
      setWebhooks((prev) => [data.webhook, ...prev]);
      setNewUrl('');
      toast.success('Webhook endpoint added');
    } catch {
      toast.error('Failed to add webhook');
    } finally {
      setCreating(false);
    }
  };

  const testWebhook = async (id: string) => {
    setTestingId(id);
    try {
      const res = await fetch('/api/webhooks/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (data.delivered) toast.success(`Test delivered (HTTP ${data.status})`);
      else toast.error(`Delivery failed (HTTP ${data.status || 'timeout'})`);
      void loadWebhooks();
    } catch {
      toast.error('Test failed');
    } finally {
      setTestingId(null);
    }
  };

  const deleteWebhook = async (id: string) => {
    try {
      const res = await fetch(`/api/webhooks?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setWebhooks((prev) => prev.filter((w) => w.id !== id));
        toast.success('Webhook removed');
      }
    } catch {
      toast.error('Failed to remove webhook');
    }
  };

  const copySecret = (id: string, secret: string) => {
    navigator.clipboard.writeText(secret);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const createMcpKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingKey(true);
    try {
      const res = await fetch('/api/ai/mcp-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newKeyName.trim() || 'Claude / ChatGPT Client' }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to create MCP key');
        return;
      }
      setMcpKeys((prev) => [data.key, ...prev]);
      setRevealedKey(data.plaintext);
      setNewKeyName('');
      setMcpMigrationRequired(false);
      toast.success('MCP API key created — copy it now');
    } catch {
      toast.error('Failed to create MCP key');
    } finally {
      setCreatingKey(false);
    }
  };

  const revokeMcpKey = async (id: string) => {
    try {
      const res = await fetch(`/api/ai/mcp-keys?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setMcpKeys((prev) => prev.filter((k) => k.id !== id));
        toast.success('MCP key revoked');
      }
    } catch {
      toast.error('Failed to revoke MCP key');
    }
  };

  const mcpEndpoint =
    typeof window !== 'undefined' ? `${window.location.origin}/api/mcp` : 'https://your-app.vercel.app/api/mcp';

  const mcpConfigJson = JSON.stringify(
    {
      mcpServers: {
        outreachiq: {
          url: mcpEndpoint,
          headers: {
            Authorization: `Bearer ${revealedKey ?? 'oiq_YOUR_API_KEY'}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <SettingsSection
          title="Outbound Webhooks (Clay / Attio / Zapier / n8n)"
          description="Receive signed HMAC-SHA256 JSON events when leads connect, reply, or receive messages"
          className="xl:col-span-7"
        >
          <form onSubmit={addWebhook} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="url"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://hooks.zapier.com/hooks/catch/..."
                required
                className={inputCls}
              />
              <Button type="submit" size="md" disabled={creating || !selectedEvents.length} className="shrink-0 h-10 px-4">
                {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Add
              </Button>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {WEBHOOK_EVENTS.map((ev) => {
                const active = selectedEvents.includes(ev);
                return (
                  <button
                    key={ev}
                    type="button"
                    onClick={() => toggleEvent(ev)}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[12px] font-medium ring-1 ring-inset transition-colors cursor-pointer',
                      active
                        ? 'bg-[#EFF5FF] text-[#0B5CD5] ring-[#C9DCFD]'
                        : 'bg-white text-[#575752] ring-[#E4E4DF] hover:bg-[#F9F9F7]'
                    )}
                  >
                    {ev}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-[12.5px] text-[#575752] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={aiEnrich}
                  onChange={(e) => setAiEnrich(e.target.checked)}
                  className="rounded border-[#D4D4CE] text-[#0B5CD5] focus:ring-[#0B5CD5]"
                />
                <span>AI Summary Enrichment <span className="text-[#8C8C85]">(adds summary + next step)</span></span>
              </label>
              <label className="inline-flex items-center gap-2 text-[12.5px] text-[#575752] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={warmOnly}
                  onChange={(e) => setWarmOnly(e.target.checked)}
                  className="rounded border-[#D4D4CE] text-[#0B5CD5] focus:ring-[#0B5CD5]"
                />
                <span>Warm / Interested Replies Only</span>
              </label>
            </div>
          </form>

          {loadingHooks ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-4 w-4 animate-spin text-[#8C8C85]" />
            </div>
          ) : webhooks.length === 0 ? (
            <p className="text-[12.5px] text-[#8C8C85] pt-2">No webhook endpoints configured yet.</p>
          ) : (
            <div className="divide-y divide-[#EFEFEA] border border-[#E4E4DF] rounded-[8px] overflow-hidden">
              {webhooks.map((hook) => (
                <div key={hook.id} className="p-3.5 flex items-start justify-between gap-3 bg-white">
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-[12px] font-mono font-medium text-[#141413] truncate">{hook.url}</p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {hook.events.map((ev) => (
                        <span key={ev} className="px-2 py-0.5 rounded bg-[#F4F4F1] text-[10.5px] font-medium text-[#575752]">
                          {ev}
                        </span>
                      ))}
                      {hook.ai_enrich !== false && (
                        <span className="px-2 py-0.5 rounded bg-[#EFF5FF] text-[#0B5CD5] text-[10.5px] font-medium">
                          AI Summary
                        </span>
                      )}
                      {hook.warm_only && (
                        <span className="px-2 py-0.5 rounded bg-[#FFFAEB] text-[#B54708] text-[10.5px] font-medium">
                          Warm only
                        </span>
                      )}
                      {hook.last_status_code !== null && hook.last_status_code !== undefined && (
                        <span className={cn(
                          'px-2 py-0.5 rounded text-[10.5px] font-medium',
                          hook.last_status_code >= 200 && hook.last_status_code < 300
                            ? 'bg-[#ECFDF3] text-[#157F4B]'
                            : 'bg-[#FEF3F2] text-[#B42318]'
                        )}>
                          HTTP {hook.last_status_code || 'ERR'}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => copySecret(hook.id, hook.secret)}
                      className="p-1.5 text-[#787872] hover:text-[#141413] hover:bg-[#F4F4F1] rounded-[6px] cursor-pointer"
                      title="Copy signing secret"
                    >
                      {copiedId === hook.id ? <Check className="h-3.5 w-3.5 text-[#157F4B]" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void testWebhook(hook.id)}
                      disabled={testingId === hook.id}
                      className="p-1.5 text-[#787872] hover:text-[#0B5CD5] hover:bg-[#EFF5FF] rounded-[6px] cursor-pointer"
                      title="Send test ping"
                    >
                      {testingId === hook.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteWebhook(hook.id)}
                      className="p-1.5 text-[#787872] hover:text-[#B42318] hover:bg-[#FEF3F2] rounded-[6px] cursor-pointer"
                      title="Delete webhook"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SettingsSection>

        <SettingsSection
          title="Connected Platform Services"
          description="Active infrastructure services powering your workspace"
          className="xl:col-span-5"
        >
          <div className="divide-y divide-[#EFEFEA]">
            {[
              { name: 'LinkedIn Session Connector', status: 'Active' },
              { name: 'Supabase Auth & Database',   status: 'Active' },
              { name: 'Stripe Billing Engine',      status: 'Active' },
              { name: 'MCP JSON-RPC Server',        status: 'Ready' },
            ].map(({ name, status }) => (
              <div key={name} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-2.5">
                  <div className="h-2 w-2 rounded-full bg-[#157F4B] shrink-0" />
                  <span className="text-[13.5px] text-[#141413]">{name}</span>
                </div>
                <Badge variant="success">{status}</Badge>
              </div>
            ))}
          </div>
        </SettingsSection>
      </div>

      <SettingsSection
        title="Connect Claude / ChatGPT (MCP)"
        description="Expose campaigns, lead search, unread replies, reply drafting, and ICP scoring over Model Context Protocol"
      >
        {mcpMigrationRequired && (
          <div className="flex items-start gap-2.5 p-3 rounded-[8px] bg-[#FFFAEB] border border-[#FEDF89] text-[12.5px] text-[#B54708]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Run <code className="font-mono">supabase/migrations/013_ai_features.sql</code> in Supabase to enable persistent MCP API keys.</span>
          </div>
        )}

        <form onSubmit={createMcpKey} className="flex gap-2">
          <input
            type="text"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder="Client label (e.g. Claude Desktop)"
            className={inputCls}
          />
          <Button type="submit" size="md" disabled={creatingKey} className="shrink-0 h-10 px-4">
            {creatingKey ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
            Create Key
          </Button>
        </form>

        {revealedKey && (
          <div className="p-3.5 rounded-[8px] bg-[#ECFDF3] border border-[#ABEFC6] space-y-2">
            <p className="text-[12px] font-semibold text-[#157F4B]">
              Copy your new MCP API key now — it won&apos;t be shown again
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-[12px] font-mono bg-white border border-[#ABEFC6] rounded-[6px] px-2.5 py-1.5 text-[#141413] truncate">
                {revealedKey}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(revealedKey);
                  setCopiedToken(true);
                  setTimeout(() => setCopiedToken(false), 1800);
                }}
              >
                {copiedToken ? <Check className="h-3.5 w-3.5 text-[#157F4B]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedToken ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 pt-1">
          <div className="space-y-2">
            <p className="text-[12.5px] font-semibold text-[#141413]">Active API Keys</p>
            {loadingMcp ? (
              <div className="flex items-center justify-center py-5">
                <Loader2 className="h-4 w-4 animate-spin text-[#8C8C85]" />
              </div>
            ) : mcpKeys.length === 0 ? (
              <p className="text-[12.5px] text-[#8C8C85] py-2">No MCP keys created yet.</p>
            ) : (
              <div className="divide-y divide-[#EFEFEA] border border-[#E4E4DF] rounded-[8px] overflow-hidden">
                {mcpKeys.map((k) => (
                  <div key={k.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#141413] truncate">{k.name}</p>
                      <p className="text-[11.5px] font-mono text-[#8C8C85]">
                        {k.key_prefix}
                        {k.last_used_at ? ` · used ${new Date(k.last_used_at).toLocaleDateString()}` : ' · never used'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void revokeMcpKey(k.id)}
                      className="p-1.5 text-[#787872] hover:text-[#B42318] hover:bg-[#FEF3F2] rounded-[6px] cursor-pointer"
                      title="Revoke key"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-semibold text-[#141413]">MCP Client Config JSON</p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(mcpConfigJson);
                  setCopiedConfig(true);
                  setTimeout(() => setCopiedConfig(false), 1800);
                }}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#0B5CD5] hover:underline cursor-pointer"
              >
                {copiedConfig ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedConfig ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="p-3 rounded-[8px] bg-[#F9F9F7] border border-[#E4E4DF] text-[11.5px] font-mono text-[#141413] overflow-x-auto leading-relaxed">
              {mcpConfigJson}
            </pre>
          </div>
        </div>
      </SettingsSection>
    </div>
  );
}

function SecuritySection({ user }: { user: UserData | null }) {
  const [currentPw, setCurrentPw]     = useState('');
  const [newPw, setNewPw]             = useState('');
  const [confirmPw, setConfirmPw]     = useState('');
  const [saving, setSaving]           = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const supabase = createClient();

  const changePassword = async () => {
    if (!currentPw)          { toast.error('Please enter your current password'); return; }
    if (newPw !== confirmPw) { toast.error('Passwords do not match'); return; }
    if (newPw.length < 8)    { toast.error('Password must be at least 8 characters'); return; }
    if (!user?.email)        { toast.error('Unable to verify current user'); return; }
    setSaving(true);
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPw,
    });
    if (verifyError) {
      toast.error('Current password is incorrect');
      setSaving(false);
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPw });
    if (error) toast.error(error.message);
    else { toast.success('Password updated'); setCurrentPw(''); setNewPw(''); setConfirmPw(''); }
    setSaving(false);
  };

  const lastLogin = user?.last_sign_in_at
    ? new Date(user.last_sign_in_at).toLocaleString(undefined, {
        dateStyle: 'medium', timeStyle: 'short',
      })
    : 'Unknown';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
      <SettingsSection
        title="Change Password"
        description="Use a strong password of at least 8 characters"
        footer={
          <Button size="sm" onClick={changePassword} disabled={saving || !newPw}>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Update Password
          </Button>
        }
      >
        <Field label="Current password">
          <input type="password" value={currentPw} onChange={e => setCurrentPw(e.target.value)} className={inputCls} placeholder="••••••••" />
        </Field>
        <Field label="New password" hint="Minimum 8 characters">
          <input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} className={inputCls} placeholder="••••••••" />
        </Field>
        <Field label="Confirm new password">
          <input
            type="password"
            value={confirmPw}
            onChange={e => setConfirmPw(e.target.value)}
            className={cn(inputCls, confirmPw && newPw !== confirmPw && 'border-[#FECDCA] focus:ring-[#B42318]')}
            placeholder="••••••••"
          />
          {confirmPw && newPw !== confirmPw && (
            <p className="text-[12px] text-[#B42318] mt-1">Passwords do not match</p>
          )}
        </Field>
      </SettingsSection>

      <div className="space-y-6">
        <SettingsSection title="Session Info" description="Details about your active login session">
          <div className="divide-y divide-[#EFEFEA]">
            <div className="flex items-center justify-between py-3 first:pt-0">
              <span className="text-[13.5px] text-[#575752]">Last sign in</span>
              <span className="text-[13.5px] font-medium text-[#141413]">{lastLogin}</span>
            </div>
            <div className="flex items-center justify-between py-3 last:pb-0">
              <span className="text-[13.5px] text-[#575752]">Account email</span>
              <span className="text-[13.5px] font-medium text-[#141413]">{user?.email || '—'}</span>
            </div>
          </div>
        </SettingsSection>

        <div className="bg-white rounded-[10px] border border-[#FECDCA] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#FECDCA] bg-[#FEF3F2]">
            <p className="text-[14.5px] font-semibold text-[#B42318]">Danger Zone</p>
            <p className="text-[12px] text-[#B42318]/80 mt-0.5">Permanent actions that cannot be undone</p>
          </div>
          <div className="px-6">
            <DangerSection
              title="Delete account"
              description="Permanently delete your account, campaigns, and all synced data"
              action={
                <Button variant="destructive" size="sm" onClick={() => setShowConfirm(true)}>
                  Delete Account
                </Button>
              }
            />
          </div>
        </div>
      </div>

      <ConfirmModal
        open={showConfirm}
        title="Delete your account?"
        description="This will permanently delete your account, campaigns, and all data. This action cannot be undone."
        confirmLabel="Yes, delete account"
        destructive
        onConfirm={async () => {
          setShowConfirm(false);
          try {
            const res = await fetch('/api/account', { method: 'DELETE' });
            if (!res.ok) {
              const data = await res.json().catch(() => ({}));
              toast.error(data.error || 'Failed to delete account');
              return;
            }
            await supabase.auth.signOut();
            toast.success('Account deleted');
            window.location.href = '/login';
          } catch {
            toast.error('Failed to delete account');
          }
        }}
        onCancel={() => setShowConfirm(false)}
      />
    </div>
  );
}

export default function SettingsPage() {
  const [active, setActive] = useState<Section>('profile');
  const [user, setUser] = useState<UserData | null>(null);
  const supabase = createClient();

  const fetchUser = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
  }, [supabase]);

  useEffect(() => { fetchUser(); }, [fetchUser]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <PageHeader title="Settings" subtitle="Manage your profile, billing cycle, webhooks, and security" />

      <div className="flex flex-1 min-h-0 flex-col md:flex-row">
        {/* Left Settings Sub-Navigation */}
        <aside className="w-full md:w-[230px] shrink-0 border-b md:border-b-0 md:border-r border-[#E4E4DF] bg-[#F9F9F7] p-4 flex md:flex-col gap-1 overflow-x-auto">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActive(id)}
              className={cn(
                'flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-[13.5px] transition-colors text-left whitespace-nowrap cursor-pointer',
                active === id
                  ? 'bg-[#E6E6E1] text-[#141413] font-semibold'
                  : 'text-[#575752] font-medium hover:bg-[#ECECE7] hover:text-[#141413]'
              )}
            >
              <Icon className={cn('h-4 w-4 shrink-0 stroke-[1.75]', active === id ? 'text-[#141413]' : 'text-[#787872]')} />
              {label}
            </button>
          ))}
        </aside>

        {/* Full-Width Balanced Right Sheet */}
        <div className="flex-1 overflow-y-auto p-7">
          {active === 'profile'      && <ProfileSection user={user} />}
          {active === 'ai'           && <AiSettingsSection />}
          {active === 'billing'      && <BillingSection />}
          {active === 'integrations' && <IntegrationsSection />}
          {active === 'security'     && <SecuritySection user={user} />}
        </div>
      </div>
    </div>
  );
}
