'use client';

import { useState, useEffect, useCallback, use } from 'react';
import { useSearchParams } from 'next/navigation';
import axios from 'axios';
import { toast } from 'sonner';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import CampaignForm from '@/components/campaigns/CampaignForm';
import CSVUploader from '@/components/leads/CSVUploader';
import LeadTable from '@/components/leads/LeadTable';
import { Campaign } from '@/types';
import { cn } from '@/lib/utils';
import {
  Play, Pause, Upload, Settings, Users, Loader2, X,
} from 'lucide-react';

type Tab = 'leads' | 'settings';

export default function CampaignDetailClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'settings' ? 'settings' : 'leads';

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [showUploader, setShowUploader] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchCampaign = useCallback(async () => {
    try {
      const { data } = await axios.get(`/api/campaigns/${id}`);
      setCampaign(data.campaign);
    } catch { toast.error('Campaign not found'); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { fetchCampaign(); }, [fetchCampaign]);

  const toggleStatus = async () => {
    if (!campaign) return;
    setActionLoading(true);
    const newStatus = campaign.status === 'active' ? 'paused' : 'active';
    try {
      await axios.patch(`/api/campaigns/${id}`, { status: newStatus });
      setCampaign({ ...campaign, status: newStatus as Campaign['status'] });
      toast.success(`Campaign ${newStatus === 'active' ? 'activated' : 'paused'}`);
    } catch { toast.error('Failed to update status'); }
    finally { setActionLoading(false); }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-[#0B5CD5]" />
      </div>
    );
  }
  if (!campaign) {
    return <div className="p-8 text-center text-[#8C8C85]">Campaign not found</div>;
  }

  const stats = (campaign as Campaign & { stats?: Record<string, number> }).stats || {};

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <PageHeader
        title={campaign.name}
        subtitle={campaign.description}
        actions={
          <div className="flex items-center gap-2.5">
            <StatusBadge status={campaign.status} />
            <button
              onClick={toggleStatus}
              disabled={actionLoading}
              className={cn(
                'inline-flex items-center gap-2 h-9 px-3.5 rounded-[8px] text-[13px] font-medium border transition-colors cursor-pointer',
                campaign.status === 'active'
                  ? 'bg-[#FFFAEB] border-[#FEDF89] text-[#B54708] hover:bg-[#FEF0C7]'
                  : 'bg-[#ECFDF3] border-[#ABEFC6] text-[#157F4B] hover:bg-[#D1FADF]'
              )}
            >
              {actionLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : campaign.status === 'active' ? (
                <><Pause className="h-3.5 w-3.5" /> Pause</>
              ) : (
                <><Play className="h-3.5 w-3.5" /> Activate</>
              )}
            </button>
          </div>
        }
      />

      <div className="p-7 flex-1 flex flex-col gap-6 min-h-0">
        {/* 6-Cell 1px-Ruled Funnel Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border border-[#E4E4DF] rounded-[10px] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[#E4E4DF] bg-[#F9F9F7] shrink-0">
          {[
            { label: 'Total Leads', value: stats.total_leads || 0 },
            { label: 'Pending',     value: stats.pending || 0 },
            { label: 'Connected',   value: stats.connected || 0 },
            { label: 'Messaged',    value: stats.message_sent || 0 },
            { label: 'Replied',     value: stats.replied || 0, accent: true },
            { label: 'Today',       value: `${campaign.actions_today || 0} / ${campaign.daily_limit}` },
          ].map((s) => (
            <div key={s.label} className="px-5 py-4">
              <p className="text-[12px] font-medium text-[#575752]">{s.label}</p>
              <p className={cn(
                'text-[24px] font-semibold tracking-[-0.025em] tabular-nums mt-1 leading-none',
                s.accent ? 'text-[#0B5CD5]' : 'text-[#141413]'
              )}>
                {typeof s.value === 'number' ? s.value.toLocaleString() : s.value}
              </p>
            </div>
          ))}
        </div>

        {/* Mode Bar: Segmented Tabs + Upload CSV Action */}
        <div className="flex items-center justify-between gap-4 flex-wrap shrink-0">
          <div className="inline-flex items-center gap-1 bg-[#EAEAE5] p-1 rounded-[8px]">
            {([
              ['leads', `Leads (${stats.total_leads || 0})`, Users],
              ['settings', 'Sequence & Settings', Settings],
            ] as const).map(([key, label, Icon]) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={cn(
                  'flex items-center gap-2 px-4 py-1.5 rounded-[6px] text-[13px] font-medium transition-all cursor-pointer',
                  activeTab === key
                    ? 'bg-white text-[#141413] shadow-2xs'
                    : 'text-[#575752] hover:text-[#141413]'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'leads' && (
            <button
              onClick={() => setShowUploader(!showUploader)}
              className="inline-flex items-center gap-2 h-9 px-4 bg-[#0B5CD5] text-white rounded-[8px] text-[13.5px] font-medium hover:bg-[#094BB0] transition-colors cursor-pointer"
            >
              {showUploader ? <><X className="h-4 w-4" /> Close Uploader</> : <><Upload className="h-4 w-4" /> Upload CSV</>}
            </button>
          )}
        </div>

        {activeTab === 'leads' && (
          <div className="flex-1 flex flex-col gap-5 min-h-0">
            {showUploader && (
              <CSVUploader
                campaignId={campaign.id}
                onSuccess={() => { setShowUploader(false); fetchCampaign(); }}
              />
            )}
            <div className="flex-1 flex flex-col min-h-0">
              <LeadTable campaignId={campaign.id} />
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="flex-1">
            <CampaignForm campaign={campaign} onSuccess={updated => setCampaign(updated)} />
          </div>
        )}
      </div>
    </div>
  );
}
