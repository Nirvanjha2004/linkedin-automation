'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/stat-card';
import { LinkedInAccount } from '@/types';
import {
  Link2, Plus, ExternalLink,
  Loader2, Trash2, AlertTriangle, Key, X, ChevronRight,
} from 'lucide-react';
import { UpgradeModal } from '@/components/billing/UpgradeModal';

function DailyInviteBar({ sent, limit }: { sent: number; limit: number }) {
  const pct = limit > 0 ? Math.min((sent / limit) * 100, 100) : 0;
  const atLimit = sent >= limit && limit > 0;
  const nearLimit = pct >= 70 && !atLimit;
  const now = new Date();
  const midnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const hoursLeft = Math.ceil((midnight.getTime() - now.getTime()) / 3_600_000);
  const barColor = atLimit ? 'bg-[#B42318]' : nearLimit ? 'bg-[#B54708]' : 'bg-[#0B5CD5]';
  const labelColor = atLimit ? 'text-[#B42318]' : nearLimit ? 'text-[#B54708]' : 'text-[#575752]';

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between mb-1.5">
        <span className={`text-[12.5px] font-medium flex items-center gap-1 ${labelColor}`}>
          {atLimit && <AlertTriangle className="h-3.5 w-3.5" />}
          {atLimit ? 'Daily limit reached' : nearLimit ? 'Near daily limit' : 'Today’s invites'}
        </span>
        <span className={`text-[12.5px] font-semibold tabular-nums ${labelColor}`}>
          {sent} / {limit}
        </span>
      </div>
      <div className="w-full bg-[#EAEAE5] rounded-full h-2 overflow-hidden">
        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[11.5px] text-[#8C8C85] mt-1.5">
        Resets in ~{hoursLeft}h (midnight UTC)
      </p>
    </div>
  );
}

function ConnectModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [liAt, setLiAt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [upgradeModal, setUpgradeModal] = useState<{ reason: string; cost: number } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liAt.trim()) return;
    setLoading(true); setError('');
    try {
      await axios.post('/api/accounts/connect', { li_at: liAt.trim() });
      toast.success('LinkedIn account connected');
      onSuccess(); onClose();
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.data?.upgrade_required) {
        setUpgradeModal({
          reason: err.response.data.reason || 'You have reached your free plan limits.',
          cost: err.response.data.estimated_monthly_cost ?? 10,
        });
      } else {
        const msg = axios.isAxiosError(err)
          ? err.response?.data?.message ?? err.response?.data?.error ?? 'Connection failed'
          : 'Connection failed';
        setError(msg);
      }
    } finally { setLoading(false); }
  };

  const steps = [
    <>Open <strong>linkedin.com</strong> and sign in</>,
    <>Press <kbd className="bg-[#F4F4F1] border border-[#E4E4DF] rounded px-1.5 py-0.5 text-[11px] font-mono">F12</kbd> to open DevTools</>,
    <>Go to <strong>Application</strong> → <strong>Cookies</strong> → <code className="bg-[#F4F4F1] px-1 rounded text-[11.5px]">linkedin.com</code></>,
    <>Copy the value of the <code className="bg-[#EFF5FF] border border-[#C9DCFD] px-1.5 py-0.5 rounded text-[#0B5CD5] text-[11.5px] font-mono">li_at</code> cookie</>,
  ];

  return (
    <div className="fixed inset-0 bg-black/35 z-50 flex items-center justify-center p-4">
      {upgradeModal && (
        <UpgradeModal
          open
          onClose={() => setUpgradeModal(null)}
          reason={upgradeModal.reason}
          estimatedMonthlyCost={upgradeModal.cost}
        />
      )}
      <div className="bg-white rounded-[12px] border border-[#E4E4DF] w-full max-w-md shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4DF]">
          <div>
            <p className="text-[15.5px] font-semibold text-[#141413]">Connect LinkedIn Account</p>
            <p className="text-[12.5px] text-[#8C8C85]">Paste your session cookie below</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[#8C8C85] hover:text-[#141413] hover:bg-[#F4F4F1] rounded-[6px] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 pt-5">
          <p className="text-[12.5px] font-medium text-[#141413] mb-3">
            How to retrieve your <code className="bg-[#EFF5FF] px-1.5 py-0.5 rounded text-[#0B5CD5] font-mono">li_at</code> cookie:
          </p>
          <ol className="space-y-2.5">
            {steps.map((step, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="shrink-0 w-5 h-5 bg-[#141413] text-white rounded-full text-[11px] font-semibold flex items-center justify-center mt-0.5">
                  {i + 1}
                </span>
                <span className="text-[12.5px] text-[#575752]">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <label className="block text-[12.5px] font-medium text-[#141413] mb-1.5">
            <Key className="inline h-3.5 w-3.5 mr-1 text-[#8C8C85]" />
            li_at value
          </label>
          <textarea
            value={liAt}
            onChange={e => setLiAt(e.target.value)}
            placeholder="AQEDAUSxiWADNIPm..."
            rows={3}
            className="w-full rounded-[8px] border border-[#E4E4DF] px-3.5 py-2.5 text-[12.5px] font-mono text-[#141413] placeholder-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] focus:border-transparent resize-none bg-[#F9F9F7] focus:bg-white"
          />
          {error && (
            <div className="mt-3 flex items-start gap-2 bg-[#FEF3F2] border border-[#FECDCA] rounded-[8px] p-3">
              <AlertTriangle className="h-4 w-4 text-[#B42318] shrink-0 mt-0.5" />
              <p className="text-[12.5px] text-[#B42318]">{error}</p>
            </div>
          )}
          <div className="flex gap-2.5 mt-5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-9 px-4 text-[13.5px] font-medium text-[#141413] bg-white border border-[#E4E4DF] rounded-[8px] hover:bg-[#F9F9F7] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !liAt.trim()}
              className="flex-1 h-9 flex items-center justify-center gap-1.5 px-4 text-[13.5px] font-medium text-white bg-[#0B5CD5] rounded-[8px] hover:bg-[#094BB0] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Connect <ChevronRight className="h-4 w-4" /></>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AccountsContent() {
  const [accounts, setAccounts] = useState<LinkedInAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const fetchAccounts = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/accounts');
      setAccounts(data.accounts || []);
    } catch { toast.error('Failed to load accounts'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAccounts(); }, [fetchAccounts]);

  const deleteAccount = async (id: string) => {
    if (!confirm('Remove this LinkedIn account? Campaigns using it will be affected.')) return;
    try {
      await axios.delete(`/api/accounts/${id}`);
      setAccounts(prev => prev.filter(a => a.id !== id));
      toast.success('Account removed');
    } catch { toast.error('Failed to remove account'); }
  };

  const activeCount = accounts.filter(a => a.is_active).length;
  const totalSentToday = accounts.reduce((s, a) => s + (a.daily_invites_sent ?? 0), 0);
  const totalDailyCap = accounts.reduce((s, a) => s + (a.daily_limit ?? 100), 0);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {showModal && <ConnectModal onClose={() => setShowModal(false)} onSuccess={fetchAccounts} />}

      <PageHeader
        title="LinkedIn Accounts"
        subtitle="Manage connected LinkedIn sender profiles and daily invite capacity"
        actions={
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 h-9 px-4 bg-[#0B5CD5] text-white rounded-[8px] text-[13.5px] font-medium hover:bg-[#094BB0] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Connect Account
          </button>
        }
      />

      <div className="p-7 flex-1 flex flex-col gap-6">
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-[#0B5CD5]" />
          </div>
        ) : accounts.length === 0 ? (
          <div className="flex-1 bg-white rounded-[10px] border border-[#E4E4DF] flex">
            <EmptyState
              icon={Link2}
              title="No LinkedIn accounts connected"
              description="Connect your LinkedIn account using your session cookie to start running automated outreach campaigns"
              action={
                <button
                  onClick={() => setShowModal(true)}
                  className="inline-flex items-center gap-2 h-9 px-4 bg-[#0B5CD5] text-white rounded-[8px] text-[13.5px] font-medium hover:bg-[#094BB0] transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Connect Account
                </button>
              }
            />
          </div>
        ) : (
          <>
            {/* 3-Cell Sender Pool Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#E4E4DF] rounded-[10px] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[#E4E4DF] shrink-0">
              <StatCard
                label="Connected Senders"
                value={accounts.length}
                sub="LinkedIn profiles linked"
              />
              <StatCard
                label="Active Sessions"
                value={`${activeCount} / ${accounts.length}`}
                sub="Valid session cookies"
              />
              <StatCard
                label="Today’s Pool Invites"
                value={`${totalSentToday} / ${totalDailyCap}`}
                sub="Aggregate daily invite usage"
                accent
              />
            </div>

            {/* Sender Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {accounts.map(account => {
                const atLimit = account.daily_invites_sent >= account.daily_limit && account.daily_limit > 0;
                const initial = (account.name || '?')[0].toUpperCase();
                return (
                  <div
                    key={account.id}
                    className={`bg-white rounded-[10px] border p-6 flex flex-col justify-between ${
                      atLimit ? 'border-[#FECDCA]' : 'border-[#E4E4DF]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-[#EFF5FF] border border-[#C9DCFD] text-[#0B5CD5] text-[14px] font-semibold flex items-center justify-center shrink-0">
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[15px] font-semibold text-[#141413] truncate">{account.name}</p>
                            {account.email && <p className="text-[12.5px] text-[#8C8C85] truncate">{account.email}</p>}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1.5 text-[12px] px-2.5 py-0.5 rounded-full font-medium ring-1 ring-inset shrink-0 ${
                            account.is_active
                              ? 'bg-[#ECFDF3] text-[#157F4B] ring-[#ABEFC6]'
                              : 'bg-[#FEF3F2] text-[#B42318] ring-[#FECDCA]'
                          }`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {account.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <DailyInviteBar sent={account.daily_invites_sent ?? 0} limit={account.daily_limit ?? 100} />
                    </div>

                    <div className="flex items-center justify-between mt-5 pt-3.5 border-t border-[#EFEFEA]">
                      <span className="text-[12px] text-[#8C8C85]">Session Connector</span>
                      <div className="flex items-center gap-1">
                        {account.profile_url && (
                          <a
                            href={account.profile_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-[#787872] hover:text-[#0B5CD5] hover:bg-[#EFF5FF] rounded-[6px] transition-colors"
                            title="Open LinkedIn profile"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => deleteAccount(account.id)}
                          className="p-1.5 text-[#787872] hover:text-[#B42318] hover:bg-[#FEF3F2] rounded-[6px] transition-colors cursor-pointer"
                          title="Remove account"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              <button
                onClick={() => setShowModal(true)}
                className="bg-[#F9F9F7] rounded-[10px] border-2 border-dashed border-[#D4D4CE] p-6 flex flex-col items-center justify-center gap-2 hover:border-[#0B5CD5] hover:bg-[#EFF5FF]/50 transition-colors min-h-[190px] cursor-pointer"
              >
                <Plus className="h-5 w-5 text-[#787872]" />
                <span className="text-[13.5px] font-medium text-[#575752]">Connect another LinkedIn account</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function AccountsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[#0B5CD5]" />
        </div>
      }
    >
      <AccountsContent />
    </Suspense>
  );
}
