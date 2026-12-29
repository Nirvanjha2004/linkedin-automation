'use client';

import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { SectionCard } from '@/components/ui/section-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/utils';
import {
  Megaphone, Users, UserCheck, MessageSquare,
  ArrowRight, Plus, Clock, CheckCircle2, Circle, ArrowUpRight,
} from 'lucide-react';

interface DashboardData {
  total_campaigns: number;
  active_campaigns: number;
  connected_accounts: number;
  total_leads: number;
  connections_sent: number;
  messages_sent: number;
  replied: number;
  recent_campaigns: Array<{
    id: string;
    name: string;
    status: string;
    actions_today: number;
    daily_limit: number;
    actions_total: number;
  }>;
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn('bg-[#EFEFEA] rounded animate-pulse', className)} />;
}

function DashboardSkeleton() {
  return (
    <div className="p-7 flex-1 flex flex-col gap-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E4E4DF] rounded-[10px] overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-[#E4E4DF]">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-[#F9F9F7] px-6 py-5 space-y-3">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>

      <div className="flex-1 bg-white rounded-[10px] border border-[#E4E4DF] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E4DF] flex items-center justify-between">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3.5 w-16" />
        </div>
        <div className="divide-y divide-[#EFEFEA]">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="px-6 py-4 flex items-center gap-4">
              <Skeleton className="h-4 flex-1 max-w-[240px]" />
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-3.5 w-28 ml-auto" />
              <Skeleton className="h-3.5 w-12" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/dashboard');
      setData({
        total_campaigns:    data.stats.total_campaigns,
        active_campaigns:   data.stats.active_campaigns,
        connected_accounts: data.stats.connected_accounts ?? 0,
        total_leads:        data.stats.total_leads,
        connections_sent:   data.stats.connections_sent,
        messages_sent:      data.stats.messages_sent,
        replied:            data.stats.replied,
        recent_campaigns:   data.recent_campaigns || [],
      });
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  const showOnboarding = data && (
    data.connected_accounts === 0 ||
    data.total_campaigns === 0 ||
    data.total_leads === 0 ||
    data.active_campaigns === 0
  );

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <PageHeader
        title="Overview"
        subtitle="Your referral engine for dream companies."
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

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="p-7 flex-1 flex flex-col gap-6 min-h-0">
          {/* 1px-Ruled Attio-Style 4-Metric Ledger Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E4E4DF] rounded-[10px] overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-[#E4E4DF] shrink-0">
            <StatCard
              label="Total Campaigns"
              value={data?.total_campaigns ?? 0}
              sub={`${data?.active_campaigns ?? 0} active · Last 30 days`}
              icon={Megaphone}
              href="/dashboard/campaigns"
            />
            <StatCard
              label="Total Leads"
              value={data?.total_leads === 0 ? '—' : (data?.total_leads ?? '—')}
              sub="across all campaigns"
              icon={Users}
              href="/dashboard/leads"
            />
            <StatCard
              label="Connections Accepted"
              value={data?.connections_sent === 0 ? '—' : (data?.connections_sent ?? '—')}
              sub="all time"
              icon={UserCheck}
              href="/dashboard/analytics"
            />
            <StatCard
              label="Messages Sent"
              value={data?.messages_sent === 0 ? '—' : (data?.messages_sent ?? '—')}
              sub={data?.replied ? `${data.replied} replies received` : 'all time'}
              icon={MessageSquare}
              accent
              href="/dashboard/analytics"
            />
          </div>

          {/* Onboarding Stepper Strip — shown until all 4 setup steps are completed */}
          {showOnboarding && data && (
            <div className="rounded-[10px] border border-[#E4E4DF] bg-[#F9F9F7] px-6 py-4 shrink-0">
              <div className="flex items-center justify-between gap-4 mb-3">
                <p className="text-[13.5px] font-semibold text-[#141413]">Getting Started</p>
                <p className="text-[12px] text-[#8C8C85]">Complete these 4 steps to launch automated outreach</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { label: 'Connect LinkedIn account', done: data.connected_accounts > 0, href: '/dashboard/accounts' },
                  { label: 'Create a campaign',        done: data.total_campaigns > 0,    href: '/dashboard/campaigns/new' },
                  { label: 'Import leads via CSV',     done: data.total_leads > 0,        href: '/dashboard/campaigns' },
                  { label: 'Activate campaign',        done: data.active_campaigns > 0,   href: '/dashboard/campaigns' },
                ].map((step) => (
                  <Link
                    key={step.label}
                    href={step.href}
                    className={cn(
                      'flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] border text-[13px] font-medium transition-colors no-underline',
                      step.done
                        ? 'bg-[#ECFDF3] border-[#ABEFC6] text-[#157F4B]'
                        : 'bg-white border-[#E4E4DF] text-[#141413] hover:border-[#0B5CD5] hover:bg-[#EFF5FF]/50'
                    )}
                  >
                    {step.done
                      ? <CheckCircle2 className="h-4 w-4 text-[#157F4B] shrink-0" />
                      : <Circle className="h-4 w-4 text-[#8C8C85] shrink-0" />}
                    <span className="truncate">{step.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Recent Campaigns Ledger — stretches cleanly to fill viewport height */}
          <SectionCard
            title="Recent Campaigns"
            className="flex-1"
            actions={
              <Link
                href="/dashboard/campaigns"
                className="inline-flex items-center gap-1 text-[13px] text-[#0B5CD5] hover:underline font-medium no-underline"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
            noPadding
          >
            {!data?.recent_campaigns.length ? (
              <EmptyState
                icon={Clock}
                title="No campaigns yet"
                description="Create your first campaign to start automating LinkedIn outreach"
                action={
                  <Link
                    href="/dashboard/campaigns/new"
                    className="inline-flex items-center gap-2 h-9 px-4 bg-[#0B5CD5] text-white rounded-[8px] text-[13.5px] font-medium hover:bg-[#094BB0] transition-colors no-underline"
                  >
                    <Plus className="h-4 w-4" /> Create Campaign
                  </Link>
                }
              />
            ) : (
              <div className="overflow-x-auto flex-1">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E4DF] bg-[#F9F9F7]">
                      <th className="text-left text-[12px] font-medium text-[#8C8C85] px-6 py-3">Campaign</th>
                      <th className="text-left text-[12px] font-medium text-[#8C8C85] px-6 py-3">Status</th>
                      <th className="text-left text-[12px] font-medium text-[#8C8C85] px-6 py-3">Today&apos;s Actions</th>
                      <th className="text-right text-[12px] font-medium text-[#8C8C85] px-6 py-3">Total Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEA]">
                    {data.recent_campaigns.map((c) => {
                      const pct = c.daily_limit > 0 ? Math.min((c.actions_today / c.daily_limit) * 100, 100) : 0;
                      return (
                        <tr key={c.id} className="group hover:bg-[#F9F9F7] transition-colors">
                          <td className="px-6 py-4">
                            <Link
                              href={`/dashboard/campaigns/${c.id}`}
                              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#141413] hover:text-[#0B5CD5] transition-colors no-underline"
                            >
                              {c.name}
                              <ArrowUpRight className="h-3.5 w-3.5 text-[#8C8C85] opacity-0 group-hover:opacity-100 transition-opacity" />
                            </Link>
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge status={c.status} />
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3 max-w-[200px]">
                              <div className="flex-1 h-1.5 bg-[#EAEAE5] rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#0B5CD5] rounded-full transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-[13px] text-[#575752] tabular-nums shrink-0">
                                {c.actions_today} / {c.daily_limit}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right text-[14px] font-medium text-[#141413] tabular-nums">
                            {(c.actions_total ?? 0).toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}
