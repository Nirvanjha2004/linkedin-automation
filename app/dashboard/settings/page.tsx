'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  User, CreditCard, Plug, Shield, Loader2,
  AlertTriangle, ChevronRight, Zap, AlertCircle,
  Plus, Trash2, Send, Copy, Check,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { UpgradeModal } from '@/components/billing/UpgradeModal';
import { WEBHOOK_EVENTS, type WebhookEventType } from '@/lib/webhooks/dispatcher';
import type { BillingStatus } from '@/types';

// ─── Types ────────────────────────────────────────────────────────────────────

type Section = 'profile' | 'billing' | 'integrations' | 'security';

interface UserData {
  email?: string;
  user_metadata?: { full_name?: string };
  last_sign_in_at?: string;
}

// ─── Input ────────────────────────────────────────────────────────────────────

function Field({
  label, hint, children,
}: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-zinc-700">{label}</label>
      {children}
      {hint && <p className="text-xs text-zinc-400">{hint}</p>}
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm bg-white text-zinc-900 ' +
  'placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-shadow';

const disabledInputCls =
  'w-full px-3 py-2.5 border border-zinc-100 rounded-lg text-sm bg-zinc-50 text-zinc-400 cursor-not-allowed';

// ─── Section card ─────────────────────────────────────────────────────────────

function SettingsSection({
  title, description, children, footer,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
      <div className="px-6 py-5 border-b border-zinc-100">
        <p className="text-base font-semibold text-zinc-900">{title}</p>
        {description && <p className="text-sm text-zinc-500 mt-0.5">{description}</p>}
      </div>
      <div className="px-6 py-5 space-y-5">{children}</div>
      {footer && (
        <div className="px-6 py-4 bg-zinc-50/60 border-t border-zinc-100 flex items-center justify-end gap-3">
          {footer}
        </div>
      )}
    </div>
  );
}

// ─── Danger zone card ─────────────────────────────────────────────────────────

function DangerSection({
  title, description, action,
}: { title: string; description: string; action: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 py-4">
      <div>
        <p className="text-sm font-medium text-zinc-900">{title}</p>
        <p className="text-xs text-zinc-500 mt-0.5">{description}</p>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}

// ─── Confirm modal ────────────────────────────────────────────────────────────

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
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" onClick={onCancel} />
      <div className="relative bg-white rounded-xl border border-zinc-200 shadow-xl p-6 w-full max-w-sm mx-4">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-9 h-9 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </div>
          <div>
            <p className="text-sm font-semibold text-zinc-900">{title}</p>
            <p className="text-sm text-zinc-500 mt-1">{description}</p>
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

// ─── Nav items ────────────────────────────────────────────────────────────────

const NAV: { id: Section; label: string; icon: React.ElementType }[] = [
  { id: 'profile',      label: 'Profile',        icon: User      },
  { id: 'billing',      label: 'Billing',         icon: CreditCard },
  { id: 'integrations', label: 'Integrations',    icon: Plug      },
  { id: 'security',     label: 'Security',        icon: Shield    },
];

// ─── Sections ─────────────────────────────────────────────────────────────────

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
    <div className="space-y-5">
      <SettingsSection
        title="Personal information"
        description="Update your name and email address"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFullName(user?.user_metadata?.full_name || '')}>
              Cancel
            </Button>
            <Button size="sm" onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save changes
            </Button>
          </>
        }
      >
        <Field label="Full name" hint="This is your display name across the app">
          <input
            type="text"
            value={fullName}
            onChange={e => setFullName(e.target.value)}
            className={inputCls}
            placeholder="Your name"
          />
        </Field>
        <Field label="Email address" hint="Email cannot be changed here — contact support">
          <input
            type="email"
            value={user?.email || ''}
            disabled
            className={disabledInputCls}
          />
        </Field>
      </SettingsSection>

      <SettingsSection
        title="LinkedIn safety limits"
        description="These limits are enforced automatically to protect your LinkedIn account"
      >
        <div className="divide-y divide-zinc-50">
          {[
            ['Daily invite warm-up cap',    '15 → 50 / day'],
            ['Rolling weekly invite cap',   '150 / week'],
            ['Min delay between actions',   '30–90 seconds'],
            ['Connection note max length',  '300 characters'],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <span className="text-sm text-zinc-600">{label}</span>
              <span className="text-sm font-semibold text-zinc-900 tabular-nums">{value}</span>
            </div>
          ))}
        </div>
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
    if (status.subscription_status === 'past_due') {
      return <Badge variant="warning">Past due</Badge>;
    }
    if (status.plan === 'paid') {
      return <Badge variant="success">Paid</Badge>;
    }
    return <Badge variant="secondary">Free</Badge>;
  };

  if (loadingStatus) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
      </div>
    );
  }

  const isPaid = status?.plan === 'paid';
  const isPastDue = status?.subscription_status === 'past_due';

  return (
    <div className="space-y-5">
      {/* Grace period warning */}
      {isPastDue && (
        <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-50 border border-amber-200">
          <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium text-amber-800">Payment past due</p>
            <p className="text-xs text-amber-700 mt-0.5">
              Your payment failed. You have a 3-day grace period before access is restricted.
              {status?.grace_period_ends_at && (
                <> Grace period ends {new Date(status.grace_period_ends_at).toLocaleDateString()}.</>
              )}
            </p>
          </div>
        </div>
      )}

      <SettingsSection
        title="Current plan"
        description={isPaid ? 'You are on the paid plan' : 'You are on the free plan'}
      >
        <div className="flex items-center justify-between p-4 rounded-lg bg-indigo-50 border border-indigo-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-100 flex items-center justify-center">
              <Zap className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-indigo-900">
                {isPaid ? 'Paid plan' : 'Free plan'}
              </p>
              {planBadge()}
            </div>
          </div>
          {isPaid ? (
            <Button variant="outline" size="sm" onClick={openPortal} disabled={portalLoading}>
              {portalLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Manage billing
            </Button>
          ) : (
            <Button size="sm" onClick={() => setUpgradeOpen(true)}>
              Upgrade
            </Button>
          )}
        </div>

        {/* Usage stats */}
        <div className="space-y-3 pt-1">
          <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide">Account usage this cycle</p>
          <div className="divide-y divide-zinc-50">
            <div className="flex items-center justify-between py-2.5 first:pt-0">
              <span className="text-sm text-zinc-600">Connected accounts</span>
              <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                {status?.current_accounts ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-sm text-zinc-600">Peak accounts this cycle</span>
              <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                {status?.peak_accounts ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-sm text-zinc-600">Estimated next invoice</span>
              <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                ${status?.estimated_next_invoice ?? 0}
              </span>
            </div>
            {status?.current_period_end && (
              <div className="flex items-center justify-between py-2.5">
                <span className="text-sm text-zinc-600">Current period ends</span>
                <span className="text-sm font-medium text-zinc-900">
                  {new Date(status.current_period_end).toLocaleDateString()}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Policy notice */}
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-zinc-50 border border-zinc-200">
          <CreditCard className="h-4 w-4 text-zinc-400 mt-0.5 shrink-0" />
          <p className="text-xs text-zinc-500">
            Billing is based on highest number of connected accounts during the billing period.
            Deleting accounts does not reduce charges already accrued in the current period.
          </p>
        </div>
      </SettingsSection>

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
  last_triggered_at?: string | null;
  last_status_code?: number | null;
}

function IntegrationsSection() {
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [loadingHooks, setLoadingHooks] = useState(true);
  const [newUrl, setNewUrl] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<WebhookEventType[]>([
    'lead.connected',
    'lead.replied',
  ]);
  const [creating, setCreating] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  useEffect(() => { void loadWebhooks(); }, [loadWebhooks]);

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
        body: JSON.stringify({ url: newUrl.trim(), events: selectedEvents }),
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

  return (
    <div className="space-y-5">
      <SettingsSection
        title="Outbound Webhooks (Zapier / Make / n8n / CRM)"
        description="Receive signed HMAC-SHA256 JSON events when leads connect, reply, or receive messages"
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
            <Button type="submit" size="sm" disabled={creating || !selectedEvents.length} className="shrink-0 h-auto px-4">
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
                    'px-2.5 py-1 rounded-full text-xs font-medium ring-1 ring-inset transition-colors',
                    active
                      ? 'bg-indigo-50 text-indigo-700 ring-indigo-200'
                      : 'bg-white text-zinc-500 ring-zinc-200 hover:bg-zinc-50'
                  )}
                >
                  {ev}
                </button>
              );
            })}
          </div>
        </form>

        {loadingHooks ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
          </div>
        ) : webhooks.length === 0 ? (
          <p className="text-xs text-zinc-400 pt-1">No webhook endpoints configured yet.</p>
        ) : (
          <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg overflow-hidden">
            {webhooks.map((hook) => (
              <div key={hook.id} className="p-3.5 flex items-start justify-between gap-3 bg-white">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-mono font-medium text-zinc-800 truncate">{hook.url}</p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {hook.events.map((ev) => (
                      <span key={ev} className="px-1.5 py-0.5 rounded bg-zinc-100 text-[10px] font-medium text-zinc-600">
                        {ev}
                      </span>
                    ))}
                    {hook.last_status_code !== null && hook.last_status_code !== undefined && (
                      <span className={cn(
                        'px-1.5 py-0.5 rounded text-[10px] font-medium',
                        hook.last_status_code >= 200 && hook.last_status_code < 300
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-red-50 text-red-600'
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
                    className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-md"
                    title="Copy signing secret"
                  >
                    {copiedId === hook.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void testWebhook(hook.id)}
                    disabled={testingId === hook.id}
                    className="p-1.5 text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md"
                    title="Send test ping"
                  >
                    {testingId === hook.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteWebhook(hook.id)}
                    className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-md"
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

      <SettingsSection title="Connected services" description="Active platform services configured for your workspace">
        {[
          { name: 'LinkedIn Session Connector', status: 'Active', color: 'text-emerald-600 bg-emerald-50 ring-emerald-200' },
          { name: 'Supabase Auth & Database',   status: 'Active', color: 'text-emerald-600 bg-emerald-50 ring-emerald-200' },
          { name: 'Stripe Billing',             status: 'Active', color: 'text-emerald-600 bg-emerald-50 ring-emerald-200' },
        ].map(({ name, status, color }) => (
          <div key={name} className="flex items-center justify-between py-2.5 border-b border-zinc-50 last:border-0">
            <div className="flex items-center gap-2.5">
              <div className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="text-sm text-zinc-700">{name}</span>
            </div>
            <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset', color)}>
              {status}
            </span>
          </div>
        ))}
      </SettingsSection>
    </div>
  );
}

function SecuritySection({ user }: { user: UserData | null }) {
  const [currentPw, setCurrentPw]   = useState('');
  const [newPw, setNewPw]           = useState('');
  const [confirmPw, setConfirmPw]   = useState('');
  const [saving, setSaving]         = useState(false);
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
    <div className="space-y-5">
      <SettingsSection
        title="Change password"
        description="Use a strong password of at least 8 characters"
        footer={
          <Button size="sm" onClick={changePassword} disabled={saving || !newPw}>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Update password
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
            className={cn(inputCls, confirmPw && newPw !== confirmPw && 'border-red-300 focus:ring-red-400')}
            placeholder="••••••••"
          />
          {confirmPw && newPw !== confirmPw && (
            <p className="text-xs text-red-500 mt-1">Passwords do not match</p>
          )}
        </Field>
      </SettingsSection>

      <SettingsSection title="Session info" description="Details about your current session">
        <div className="divide-y divide-zinc-50">
          <div className="flex items-center justify-between py-3 first:pt-0">
            <span className="text-sm text-zinc-600">Last sign in</span>
            <span className="text-sm font-medium text-zinc-900">{lastLogin}</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-sm text-zinc-600">Email</span>
            <span className="text-sm font-medium text-zinc-900">{user?.email || '—'}</span>
          </div>
        </div>
      </SettingsSection>

      <div className="bg-white rounded-xl border border-red-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-red-100 bg-red-50/40">
          <p className="text-sm font-semibold text-red-700">Danger zone</p>
          <p className="text-xs text-red-500 mt-0.5">These actions are permanent and cannot be undone</p>
        </div>
        <div className="px-6 divide-y divide-zinc-50">
          <DangerSection
            title="Delete account"
            description="Permanently delete your account and all associated data"
            action={
              <Button variant="destructive" size="sm" onClick={() => setShowConfirm(true)}>
                Delete account
              </Button>
            }
          />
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

// ─── Page ─────────────────────────────────────────────────────────────────────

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
    <div className="flex flex-col h-full">
      {/* Page header */}
      <div className="px-8 py-5 border-b border-zinc-200 bg-white">
        <h1 className="text-xl font-semibold text-zinc-900">Settings</h1>
        <p className="text-sm text-zinc-500 mt-0.5">Manage your account and preferences</p>
      </div>

      {/* 2-column layout */}
      <div className="flex flex-1 min-h-0">

        {/* Left nav */}
        <aside className="w-52 shrink-0 border-r border-zinc-200 bg-white px-3 py-4 space-y-0.5">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActive(id)}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left',
                active === id
                  ? 'bg-indigo-50 text-indigo-700 font-medium'
                  : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
              )}
            >
              <Icon className={cn('h-4 w-4 shrink-0', active === id ? 'text-indigo-600' : 'text-zinc-400')} />
              {label}
              {active === id && <ChevronRight className="h-3.5 w-3.5 ml-auto text-indigo-400" />}
            </button>
          ))}
        </aside>

        {/* Right panel */}
        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-2xl space-y-5">
            {active === 'profile'      && <ProfileSection user={user} />}
            {active === 'billing'      && <BillingSection />}
            {active === 'integrations' && <IntegrationsSection />}
            {active === 'security'     && <SecuritySection user={user} />}
          </div>
        </main>

      </div>
    </div>
  );
}
