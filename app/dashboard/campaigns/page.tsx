'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { toast } from 'sonner';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { Campaign } from '@/types';
import { formatDate, cn } from '@/lib/utils';
import {
  Plus, Play, Pause, Trash2, Users, Settings,
  Loader2, Megaphone, MoreHorizontal, ArrowUpRight, Search, X,
} from 'lucide-react';

function ConfirmModal({
  open, title, description, confirmLabel, onConfirm, onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/35" onClick={onCancel} />
      <div className="relative bg-white rounded-[12px] border border-[#E4E4DF] shadow-xl p-6 w-full max-w-sm">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-9 h-9 rounded-[8px] bg-[#FEF3F2] border border-[#FECDCA] flex items-center justify-center shrink-0">
            <Trash2 className="h-4 w-4 text-[#B42318]" />
          </div>
          <div>
            <p className="text-[15px] font-semibold text-[#141413]">{title}</p>
            <p className="text-[13px] text-[#575752] mt-1">{description}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="inline-flex items-center justify-center rounded-[8px] text-[13px] font-medium h-9 px-4 border border-[#E4E4DF] bg-white text-[#141413] hover:bg-[#F9F9F7] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="inline-flex items-center justify-center rounded-[8px] text-[13px] font-medium h-9 px-4 bg-[#B42318] text-white hover:bg-[#912018] transition-colors cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface RowMenuProps {
  campaign: Campaign;
  onToggle: () => void;
  onDelete: () => void;
  loading: boolean;
}

function RowMenu({ campaign, onToggle, onDelete, loading }: RowMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const isActive = campaign.status === 'active';
  const canToggle = campaign.status !== 'archived';

  return (
    <div ref={ref} className="relative flex items-center justify-end gap-1">
      {canToggle && (
        <button
          onClick={onToggle}
          disabled={loading}
          title={isActive ? 'Pause campaign' : 'Activate campaign'}
          className={cn(
            'h-8 w-8 inline-flex items-center justify-center rounded-[7px] border transition-colors cursor-pointer disabled:opacity-40',
            isActive
              ? 'border-[#E4E4DF] text-[#575752] hover:bg-[#FFFAEB] hover:text-[#B54708] hover:border-[#FEDF89]'
              : 'border-[#E4E4DF] text-[#575752] hover:bg-[#ECFDF3] hover:text-[#157F4B] hover:border-[#ABEFC6]'
          )}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : isActive ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      <button
        onClick={() => setOpen(v => !v)}
        disabled={loading}
        className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-[#787872] hover:text-[#141413] hover:bg-[#F2F2EE] transition-colors disabled:opacity-40 cursor-pointer"
        aria-label="Campaign actions"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-[10px] border border-[#E4E4DF] shadow-lg z-20 py-1 overflow-hidden">
          <Link
            href={`/dashboard/campaigns/${campaign.id}`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#141413] hover:bg-[#F9F9F7] transition-colors no-underline"
          >
            <Users className="h-3.5 w-3.5 text-[#8C8C85]" />
            View leads
          </Link>
          <Link
            href={`/dashboard/campaigns/${campaign.id}?tab=settings`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#141413] hover:bg-[#F9F9F7] transition-colors no-underline"
          >
            <Settings className="h-3.5 w-3.5 text-[#8C8C85]" />
            Edit settings
          </Link>

          {canToggle && (
            <>
              <div className="my-1 border-t border-[#EFEFEA]" />
              <button
                onClick={() => { onToggle(); setOpen(false); }}
                className={cn(
                  'flex items-center gap-2.5 px-3.5 py-2 text-[13px] w-full text-left transition-colors cursor-pointer',
                  isActive
                    ? 'text-[#B54708] hover:bg-[#FFFAEB]'
                    : 'text-[#157F4B] hover:bg-[#ECFDF3]'
                )}
              >
                {isActive
                  ? <><Pause className="h-3.5 w-3.5" /> Pause campaign</>
                  : <><Play className="h-3.5 w-3.5" /> Activate campaign</>}
              </button>
            </>
          )}

          <div className="my-1 border-t border-[#EFEFEA]" />
          <button
            onClick={() => { onDelete(); setOpen(false); }}
            className="flex items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#B42318] hover:bg-[#FEF3F2] w-full text-left transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

function DailyProgress({ today, limit }: { today: number; limit: number }) {
  const pct = limit > 0 ? Math.min((today / limit) * 100, 100) : 0;
  const atLimit = today >= limit && limit > 0;
  const nearLimit = pct >= 75 && !atLimit;

  return (
    <div className="flex items-center gap-3 min-w-[130px] max-w-[180px]">
      <div className="flex-1 h-1.5 bg-[#EAEAE5] rounded-full overflow-hidden">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            atLimit ? 'bg-[#B42318]' : nearLimit ? 'bg-[#B54708]' : 'bg-[#0B5CD5]'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={cn(
        'text-[12.5px] tabular-nums font-medium shrink-0',
        atLimit ? 'text-[#B42318]' : 'text-[#575752]'
      )}>
        {today} / {limit}
      </span>
    </div>
  );
}

function SkeletonRow() {
  return (
    <tr className="border-b border-[#EFEFEA]">
      {[...Array(5)].map((_, i) => (
        <td key={i} className="px-6 py-4">
          <div className="h-3.5 bg-[#EFEFEA] rounded animate-pulse" style={{ width: `${[65, 25, 45, 30, 30][i]}%` }} />
        </td>
      ))}
      <td className="px-6 py-4">
        <div className="h-7 w-14 bg-[#EFEFEA] rounded animate-pulse ml-auto" />
      </td>
    </tr>
  );
}

function EmptyCampaigns() {
  return (
    <div className="flex flex-col items-center justify-center py-24 px-6 text-center">
      <div className="w-11 h-11 rounded-[10px] bg-[#F4F4F1] border border-[#E4E4DF] flex items-center justify-center mb-4">
        <Megaphone className="h-5 w-5 text-[#787872]" />
      </div>
      <p className="text-[15px] font-semibold text-[#141413] mb-1">No campaigns yet</p>
      <p className="text-[13.5px] text-[#8C8C85] max-w-xs mb-6">
        Create your first campaign to start automating LinkedIn outreach
      </p>
      <Link
        href="/dashboard/campaigns/new"
        className="inline-flex items-center gap-2 h-9 px-4 bg-[#0B5CD5] text-white rounded-[8px] text-[13.5px] font-medium hover:bg-[#094BB0] transition-colors no-underline"
      >
        <Plus className="h-4 w-4" />
        Create Campaign
      </Link>
    </div>
  );
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<'all' | 'active' | 'paused' | 'draft'>('all');
  const [search, setSearch] = useState('');

  const fetchCampaigns = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/campaigns');
      setCampaigns(data.campaigns || []);
    } catch {
      toast.error('Failed to load campaigns');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCampaigns(); }, [fetchCampaigns]);

  const updateStatus = async (id: string, status: string) => {
    setActionLoading(id);
    try {
      await axios.patch(`/api/campaigns/${id}`, { status });
      setCampaigns(prev =>
        prev.map(c => c.id === id ? { ...c, status: status as Campaign['status'] } : c)
      );
      toast.success(`Campaign ${status === 'active' ? 'activated' : 'paused'}`);
    } catch {
      toast.error('Failed to update campaign');
    } finally {
      setActionLoading(null);
    }
  };

  const deleteCampaign = async (id: string) => {
    setActionLoading(id);
    try {
      await axios.delete(`/api/campaigns/${id}`);
      setCampaigns(prev => prev.filter(c => c.id !== id));
      toast.success('Campaign deleted');
    } catch {
      toast.error('Failed to delete campaign');
    } finally {
      setActionLoading(null);
      setDeleteTarget(null);
    }
  };

  const activeCampaigns = campaigns.filter(c => c.status === 'active').length;

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (statusTab !== 'all' && c.status !== statusTab) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          (c.description ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [campaigns, statusTab, search]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <PageHeader
        title="Campaigns"
        subtitle={
          !loading && campaigns.length
            ? `${campaigns.length} total · ${activeCampaigns} active`
            : undefined
        }
        actions={
          <Link
            href="/dashboard/campaigns/new"
            className="inline-flex items-center gap-2 h-9 px-4 bg-[#0B5CD5] text-white rounded-[8px] text-[13.5px] font-medium hover:bg-[#094BB0] transition-colors no-underline"
          >
            <Plus className="h-4 w-4" />
            New Campaign
          </Link>
        }
      />

      <div className="p-7 flex-1 flex flex-col min-h-0">
        <div className="flex-1 bg-white rounded-[10px] border border-[#E4E4DF] overflow-hidden flex flex-col">
          {/* Filter & Search Toolbar */}
          <div className="px-6 py-3.5 border-b border-[#E4E4DF] bg-[#F9F9F7] flex items-center justify-between gap-4 flex-wrap shrink-0">
            <div className="inline-flex items-center gap-1 bg-[#EAEAE5] p-1 rounded-[8px]">
              {([
                ['all', 'All'],
                ['active', 'Active'],
                ['paused', 'Paused'],
                ['draft', 'Draft'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setStatusTab(key)}
                  className={cn(
                    'px-3 py-1 rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer',
                    statusTab === key
                      ? 'bg-white text-[#141413] shadow-2xs'
                      : 'text-[#575752] hover:text-[#141413]'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8C8C85] pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter campaigns…"
                className="w-full h-8 pl-8 pr-7 rounded-[7px] border border-[#E4E4DF] bg-white text-[12.5px] text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5]"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8C8C85] hover:text-[#141413] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-[#E4E4DF] bg-[#F9F9F7]/60">
                  <th className="text-left text-[12px] font-medium text-[#8C8C85] px-6 py-3">Campaign</th>
                  <th className="text-left text-[12px] font-medium text-[#8C8C85] px-4 py-3">Status</th>
                  <th className="text-left text-[12px] font-medium text-[#8C8C85] px-4 py-3">Daily Progress</th>
                  <th className="text-right text-[12px] font-medium text-[#8C8C85] px-4 py-3">Total Actions</th>
                  <th className="text-right text-[12px] font-medium text-[#8C8C85] px-4 py-3">Created</th>
                  <th className="px-6 py-3 w-24 text-right text-[12px] font-medium text-[#8C8C85]">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EFEFEA]">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
                ) : campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyCampaigns />
                    </td>
                  </tr>
                ) : filteredCampaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-[13.5px] text-[#8C8C85]">
                      No campaigns match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredCampaigns.map((campaign) => (
                    <tr
                      key={campaign.id}
                      className="group hover:bg-[#F9F9F7] transition-colors"
                    >
                      <td className="px-6 py-4 max-w-md">
                        <div className="min-w-0">
                          <Link
                            href={`/dashboard/campaigns/${campaign.id}`}
                            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#141413] hover:text-[#0B5CD5] transition-colors no-underline"
                          >
                            {campaign.name}
                            <ArrowUpRight className="h-3.5 w-3.5 text-[#8C8C85] opacity-0 group-hover:opacity-100 transition-opacity" />
                          </Link>
                          {campaign.description && (
                            <p className="text-[12.5px] text-[#8C8C85] mt-0.5 truncate">
                              {campaign.description}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <StatusBadge status={campaign.status} />
                      </td>

                      <td className="px-4 py-4">
                        <DailyProgress today={campaign.actions_today} limit={campaign.daily_limit} />
                      </td>

                      <td className="px-4 py-4 text-right">
                        <span className="text-[14px] text-[#141413] tabular-nums font-medium">
                          {(campaign.actions_total || 0).toLocaleString()}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <span className="text-[12.5px] text-[#8C8C85] tabular-nums">
                          {formatDate(campaign.created_at)}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <RowMenu
                          campaign={campaign}
                          loading={actionLoading === campaign.id}
                          onToggle={() =>
                            updateStatus(
                              campaign.id,
                              campaign.status === 'active' ? 'paused' : 'active'
                            )
                          }
                          onDelete={() => setDeleteTarget(campaign.id)}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!loading && campaigns.length > 0 && (
            <div className="px-6 py-3 border-t border-[#E4E4DF] bg-[#F9F9F7] flex items-center justify-between shrink-0">
              <p className="text-[12.5px] text-[#8C8C85]">
                Showing <span className="font-medium text-[#141413]">{filteredCampaigns.length}</span> of{' '}
                <span className="font-medium text-[#141413]">{campaigns.length}</span> campaign{campaigns.length !== 1 ? 's' : ''}
              </p>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete campaign?"
        description="All leads in this campaign will be permanently removed. This cannot be undone."
        confirmLabel="Delete campaign"
        onConfirm={() => deleteTarget && deleteCampaign(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
