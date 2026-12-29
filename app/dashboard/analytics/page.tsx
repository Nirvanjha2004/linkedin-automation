'use client';

import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { cn } from '@/lib/utils';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area,
} from 'recharts';
import type { TooltipProps } from 'recharts';
import {
  TrendingUp, Users, MessageSquare, UserCheck, ChevronDown, Sparkles, RefreshCw, Loader2,
} from 'lucide-react';
import type { DailySeriesPoint, FunnelStage } from '@/lib/analytics/metrics';
import type { CampaignDigestResult } from '@/lib/ai/analytics';

interface CampaignStat {
  id: string;
  name: string;
  status: string;
  actions_today: number;
  actions_total: number;
  stats?: {
    total_leads: number;
    connected: number;
    message_sent: number;
    replied: number;
    failed: number;
  };
}

// Restrained Precision Ledger Chart Palette
const SERIES = [
  { key: 'connected', label: 'Connected', color: '#0B5CD5' },
  { key: 'messaged',  label: 'Messaged',  color: '#141413' },
  { key: 'replied',   label: 'Replied',   color: '#157F4B' },
] as const;

const PIE_COLORS = ['#0B5CD5', '#141413', '#157F4B', '#D4D4CE'];

function ChartCard({
  title,
  description,
  headerRight,
  children,
  className,
}: {
  title: string;
  description?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('bg-white rounded-[10px] border border-[#E4E4DF] overflow-hidden flex flex-col', className)}>
      <div className="px-6 py-4 border-b border-[#E4E4DF] flex items-center justify-between gap-4 flex-wrap shrink-0">
        <div>
          <p className="text-[14.5px] font-semibold text-[#141413]">{title}</p>
          {description && <p className="text-[12px] text-[#8C8C85] mt-0.5">{description}</p>}
        </div>
        {headerRight}
      </div>
      <div className="p-6 flex-1 flex flex-col justify-center">{children}</div>
    </div>
  );
}

type RechartsPayloadItem = {
  dataKey?: string | number;
  name?: string | number;
  value?: number;
  color?: string;
  payload?: Record<string, unknown>;
};

function BarTooltip({ active, payload, label }: TooltipProps<number, string> & { label?: string; payload?: RechartsPayloadItem[] }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-[#E4E4DF] rounded-[8px] shadow-md px-3.5 py-2.5 text-xs min-w-[140px]">
      <p className="font-semibold text-[#141413] mb-1.5 truncate max-w-[180px]">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-[#575752]">
            <span className="h-2 w-2 rounded-[2px] shrink-0" style={{ background: p.color }} />
            {String(p.name ?? '')}
          </span>
          <span className="font-semibold text-[#141413] tabular-nums">{p.value?.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
}

function ChartLegend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex items-center gap-3.5 flex-wrap">
      {items.map(item => (
        <div key={item.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[2px] shrink-0" style={{ background: item.color }} />
          <span className="text-[12px] text-[#575752]">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function RatePill({ rate }: { rate: number }) {
  const color =
    rate >= 30 ? 'bg-[#ECFDF3] text-[#157F4B] ring-[#ABEFC6]' :
    rate >= 15 ? 'bg-[#FFFAEB] text-[#B54708] ring-[#FEDF89]' :
                 'bg-[#F4F4F1] text-[#575752] ring-[#E4E4DF]';
  return (
    <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-semibold ring-1 ring-inset tabular-nums', color)}>
      {rate}%
    </span>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn('bg-[#EFEFEA] rounded animate-pulse', className)} />;
}

function PageSkeleton() {
  return (
    <div className="p-7 space-y-6 flex-1">
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E4E4DF] rounded-[10px] overflow-hidden divide-x divide-[#E4E4DF]">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-[#F9F9F7] px-6 py-5 space-y-3">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-[10px] border border-[#E4E4DF] p-6">
          <Skeleton className="h-[250px] w-full rounded-[8px]" />
        </div>
        <div className="bg-white rounded-[10px] border border-[#E4E4DF] p-6">
          <Skeleton className="h-[250px] w-full rounded-[8px]" />
        </div>
      </div>
    </div>
  );
}

function EmptyAnalytics() {
  return (
    <div className="flex-1 bg-white rounded-[10px] border border-[#E4E4DF] flex flex-col items-center justify-center py-24 text-center">
      <div className="w-11 h-11 rounded-[10px] bg-[#F4F4F1] border border-[#E4E4DF] flex items-center justify-center mb-4">
        <TrendingUp className="h-5 w-5 text-[#787872]" />
      </div>
      <p className="text-[15px] font-semibold text-[#141413] mb-1">No analytics data yet</p>
      <p className="text-[13.5px] text-[#8C8C85] max-w-xs">
        Create and activate campaigns to track outreach trends and conversion rates here
      </p>
    </div>
  );
}

export default function AnalyticsPage() {
  const [campaigns, setCampaigns] = useState<CampaignStat[]>([]);
  const [accounts, setAccounts] = useState<Array<{ id: string; name: string }>>([]);
  const [funnel, setFunnel] = useState<FunnelStage[]>([]);
  const [timeseries, setTimeseries] = useState<DailySeriesPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<'7' | '30' | '90' | 'all'>('30');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [digest, setDigest] = useState<CampaignDigestResult | null>(null);
  const [loadingDigest, setLoadingDigest] = useState(false);

  const fetchDigest = useCallback(async (selectedRange: string, accountId: string) => {
    setLoadingDigest(true);
    try {
      const { data } = await axios.get(`/api/ai/analytics/digest?days=${selectedRange}&account_id=${accountId}`);
      setDigest(data.digest || null);
    } catch { /* non-fatal */ }
    finally { setLoadingDigest(false); }
  }, []);

  const fetchData = useCallback(async (selectedRange: string, accountId: string) => {
    setLoading(true);
    try {
      const { data } = await axios.get(`/api/analytics?days=${selectedRange}&account_id=${accountId}`);
      setCampaigns(data.campaigns || []);
      setAccounts(data.accounts || []);
      setFunnel(data.funnel || []);
      setTimeseries(data.timeseries || []);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    fetchData(range, selectedAccountId);
    void fetchDigest(range, selectedAccountId);
  }, [fetchData, fetchDigest, range, selectedAccountId]);

  const totalLeads     = campaigns.reduce((s, c) => s + (c.stats?.total_leads || 0), 0);
  const totalConnected = campaigns.reduce((s, c) => s + (c.stats?.connected    || 0), 0);
  const totalMessaged  = campaigns.reduce((s, c) => s + (c.stats?.message_sent || 0), 0);
  const totalReplied   = campaigns.reduce((s, c) => s + (c.stats?.replied      || 0), 0);
  const connectionRate = totalLeads     > 0 ? Math.round((totalConnected / totalLeads)     * 100) : 0;
  const replyRate      = totalConnected > 0 ? Math.round((totalReplied   / totalConnected) * 100) : 0;

  const barData = campaigns.map(c => ({
    name:      c.name.length > 18 ? c.name.slice(0, 18) + '…' : c.name,
    connected: c.stats?.connected    || 0,
    messaged:  c.stats?.message_sent || 0,
    replied:   c.stats?.replied      || 0,
  }));

  const pieData = [
    { name: 'Connected', value: totalConnected, color: PIE_COLORS[0] },
    { name: 'Messaged',  value: totalMessaged,  color: PIE_COLORS[1] },
    { name: 'Replied',   value: totalReplied,   color: PIE_COLORS[2] },
    { name: 'Pending',   value: Math.max(0, totalLeads - totalConnected), color: PIE_COLORS[3] },
  ].filter(d => d.value > 0);

  const rangeSelector = (
    <div className="flex items-center gap-2.5 flex-wrap">
      {accounts.length > 0 && (
        <div className="relative">
          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="h-9 appearance-none pl-3 pr-8 rounded-[8px] border border-[#E4E4DF] text-[13px] text-[#141413] bg-white focus:outline-none focus:ring-2 focus:ring-[#0B5CD5]"
          >
            <option value="all">All accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8C8C85] pointer-events-none" />
        </div>
      )}

      <div className="inline-flex items-center rounded-[8px] bg-[#EAEAE5] p-1">
        {([
          ['7', '7d'],
          ['30', '30d'],
          ['90', '90d'],
          ['all', 'All'],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setRange(value)}
            className={cn(
              'px-3 py-1 rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer',
              range === value
                ? 'bg-[#141413] text-white'
                : 'text-[#575752] hover:text-[#141413]'
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex-1 flex flex-col min-h-0">
        <PageHeader title="Analytics" subtitle="Campaign performance & conversion funnel" actions={rangeSelector} />
        <PageSkeleton />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <PageHeader title="Analytics" subtitle="Campaign performance & conversion funnel" actions={rangeSelector} />

      <div className="p-7 space-y-6 flex-1 flex flex-col">
        {/* 4-Column 1px-Ruled KPI Ledger Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E4E4DF] rounded-[10px] overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-[#E4E4DF] shrink-0">
          <StatCard
            label="Total Leads"
            value={totalLeads}
            sub="across all campaigns"
            icon={Users}
          />
          <StatCard
            label="Connected"
            value={totalConnected}
            sub={`${connectionRate}% connection rate`}
            icon={UserCheck}
          />
          <StatCard
            label="Messaged"
            value={totalMessaged}
            sub="initial messages sent"
            icon={MessageSquare}
          />
          <StatCard
            label="Reply Rate"
            value={`${replyRate}%`}
            sub={`${totalReplied} replies received`}
            icon={TrendingUp}
            accent
          />
        </div>

        {digest && (
          <div className="bg-[#F9F9F7] rounded-[10px] border border-[#E4E4DF] overflow-hidden shrink-0">
            <div className="px-6 py-3.5 border-b border-[#E4E4DF] flex items-center justify-between gap-4 flex-wrap bg-white">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#141413] inline-flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#0B5CD5]" />
                  AI Campaign Coach &amp; Weekly Digest
                </p>
                <p className="text-[12.5px] text-[#575752] mt-0.5">{digest.headline}</p>
              </div>
              <button
                type="button"
                onClick={() => void fetchDigest(range, selectedAccountId)}
                disabled={loadingDigest}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[7px] border border-[#E4E4DF] bg-white text-[12px] font-medium text-[#141413] hover:bg-[#F4F4F1] disabled:opacity-50 cursor-pointer"
              >
                {loadingDigest ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                Refresh
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E4E4DF]">
              {digest.insights.map((ins, idx) => (
                <div key={idx} className="p-5 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      'h-2 w-2 rounded-full shrink-0',
                      ins.type === 'positive' ? 'bg-[#157F4B]' : ins.type === 'warning' ? 'bg-[#B54708]' : 'bg-[#0B5CD5]'
                    )} />
                    <p className="text-[13px] font-semibold text-[#141413]">{ins.title}</p>
                  </div>
                  <p className="text-[12.5px] text-[#575752] leading-snug">{ins.detail}</p>
                  <p className="text-[12px] font-medium text-[#0B5CD5] pt-0.5">→ {ins.action}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {campaigns.length === 0 ? (
          <EmptyAnalytics />
        ) : (
          <>
            {/* Row 1: Daily Time-Series & 5-Stage Conversion Funnel */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <ChartCard
                title="Outreach Activity Over Time"
                description="Daily invites, accepted connections, messages, and replies"
                className="lg:col-span-2"
                headerRight={
                  <ChartLegend
                    items={[
                      { label: 'Invited',  color: '#9E9E96' },
                      { label: 'Accepted', color: '#0B5CD5' },
                      { label: 'Messaged', color: '#141413' },
                      { label: 'Replied',  color: '#157F4B' },
                    ]}
                  />
                }
              >
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={timeseries} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="0" stroke="#ECECE7" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11.5, fill: '#8C8C85' }}
                      axisLine={{ stroke: '#141413', strokeWidth: 1 }}
                      tickLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      tick={{ fontSize: 11.5, fill: '#8C8C85' }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip content={<BarTooltip />} />
                    <Area type="linear" dataKey="invited"  name="Invited"  stroke="#9E9E96" fill="#9E9E96" fillOpacity={0.06} strokeWidth={1.75} />
                    <Area type="linear" dataKey="accepted" name="Accepted" stroke="#0B5CD5" fill="#0B5CD5" fillOpacity={0.09} strokeWidth={2.2} />
                    <Area type="linear" dataKey="messaged" name="Messaged" stroke="#141413" fill="none" strokeWidth={1.8} />
                    <Area type="linear" dataKey="replied"  name="Replied"  stroke="#157F4B" fill="#157F4B" fillOpacity={0.08} strokeWidth={2.2} />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Conversion Funnel"
                description="Step-to-step lead progression"
              >
                <div className="space-y-4">
                  {funnel.map((step, idx) => {
                    const barColors = [
                      'bg-[#D4D4CE]',
                      'bg-[#8C8C85]',
                      'bg-[#0B5CD5]',
                      'bg-[#141413]',
                      'bg-[#157F4B]',
                    ];
                    return (
                      <div key={step.stage} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-medium text-[#141413]">{step.stage}</span>
                          <div className="flex items-center gap-2 tabular-nums">
                            <span className="font-semibold text-[#141413]">
                              {step.count.toLocaleString()}
                            </span>
                            {idx > 0 && (
                              <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#F4F4F1] text-[#575752] font-medium">
                                {step.conversionFromPrev}%
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="w-full h-2.5 bg-[#EAEAE5] rounded-full overflow-hidden">
                          <div
                            className={cn('h-full rounded-full transition-all', barColors[idx % barColors.length])}
                            style={{ width: `${Math.max(step.percentOfTotal, step.count > 0 ? 4 : 0)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ChartCard>
            </div>

            {/* Row 2: Actions by Campaign & Lead Status Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ChartCard
                title="Actions by Campaign"
                description="Connected, messaged, and replied per campaign"
                headerRight={<ChartLegend items={SERIES.map(s => ({ label: s.label, color: s.color }))} />}
              >
                <ResponsiveContainer width="100%" height={230}>
                  <BarChart
                    data={barData}
                    margin={{ top: 6, right: 6, left: -20, bottom: barData.length > 3 ? 40 : 6 }}
                    barCategoryGap="28%"
                    barGap={3}
                  >
                    <CartesianGrid strokeDasharray="0" stroke="#ECECE7" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11.5, fill: '#8C8C85' }}
                      axisLine={{ stroke: '#141413', strokeWidth: 1 }}
                      tickLine={false}
                      angle={barData.length > 3 ? -25 : 0}
                      textAnchor={barData.length > 3 ? 'end' : 'middle'}
                      interval={0}
                    />
                    <YAxis
                      tick={{ fontSize: 11.5, fill: '#8C8C85' }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip content={<BarTooltip />} cursor={{ fill: '#F4F4F1' }} />
                    {SERIES.map(s => (
                      <Bar
                        key={s.key}
                        dataKey={s.key}
                        name={s.label}
                        fill={s.color}
                        radius={[2, 2, 0, 0]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Lead Status Distribution"
                description="Current breakdown across all enrolled leads"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-6">
                  <ResponsiveContainer width="100%" height={210}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={88}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {pieData.map((entry, i) => (
                          <Cell
                            key={i}
                            fill={entry.color}
                            stroke="white"
                            strokeWidth={2}
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="space-y-3">
                    {pieData.map((item) => {
                      const share = totalLeads > 0 ? Math.round((item.value / totalLeads) * 100) : 0;
                      return (
                        <div key={item.name} className="flex items-center justify-between py-1.5 border-b border-[#EFEFEA] last:border-0">
                          <span className="flex items-center gap-2 text-[13px] text-[#575752]">
                            <span className="h-2.5 w-2.5 rounded-[2px] shrink-0" style={{ background: item.color }} />
                            {item.name}
                          </span>
                          <span className="text-[13.5px] font-semibold text-[#141413] tabular-nums">
                            {item.value.toLocaleString()} <span className="text-[12px] font-normal text-[#8C8C85]">({share}%)</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </ChartCard>
            </div>

            {/* Row 3: Campaign Breakdown Ledger */}
            <div className="bg-white rounded-[10px] border border-[#E4E4DF] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E4E4DF]">
                <p className="text-[14.5px] font-semibold text-[#141413]">Campaign Breakdown</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E4DF] bg-[#F9F9F7]">
                      <th className="text-left text-[12px] font-medium text-[#8C8C85] px-6 py-3">Campaign</th>
                      <th className="text-right text-[12px] font-medium text-[#8C8C85] px-4 py-3">Leads</th>
                      <th className="text-right text-[12px] font-medium text-[#8C8C85] px-4 py-3">Connected</th>
                      <th className="text-right text-[12px] font-medium text-[#8C8C85] px-4 py-3">Messaged</th>
                      <th className="text-right text-[12px] font-medium text-[#8C8C85] px-4 py-3">Replied</th>
                      <th className="text-right text-[12px] font-medium text-[#8C8C85] px-6 py-3">Conn. Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEA]">
                    {campaigns.map((c) => {
                      const total = c.stats?.total_leads || 0;
                      const conn  = c.stats?.connected   || 0;
                      const rate  = total > 0 ? Math.round((conn / total) * 100) : 0;
                      return (
                        <tr key={c.id} className="hover:bg-[#F9F9F7] transition-colors">
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <span className={cn(
                                'h-2 w-2 rounded-full shrink-0',
                                c.status === 'active'    && 'bg-[#157F4B]',
                                c.status === 'paused'    && 'bg-[#B54708]',
                                c.status === 'draft'     && 'bg-[#8C8C85]',
                                c.status === 'archived'  && 'bg-[#D4D4CE]',
                                c.status === 'completed' && 'bg-[#0B5CD5]',
                              )} />
                              <span className="text-[14px] font-medium text-[#141413] truncate max-w-[260px]">
                                {c.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right text-[13.5px] text-[#575752] tabular-nums">
                            {total.toLocaleString()}
                          </td>
                          <td className="px-4 py-3.5 text-right text-[13.5px] font-medium text-[#0B5CD5] tabular-nums">
                            {conn.toLocaleString()}
                          </td>
                          <td className="px-4 py-3.5 text-right text-[13.5px] text-[#141413] tabular-nums">
                            {(c.stats?.message_sent || 0).toLocaleString()}
                          </td>
                          <td className="px-4 py-3.5 text-right text-[13.5px] font-medium text-[#157F4B] tabular-nums">
                            {(c.stats?.replied || 0).toLocaleString()}
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <RatePill rate={rate} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  <tfoot>
                    <tr className="border-t border-[#E4E4DF] bg-[#F9F9F7]">
                      <td className="px-6 py-3.5 text-[12.5px] font-semibold text-[#141413]">Total</td>
                      <td className="px-4 py-3.5 text-right text-[13.5px] font-semibold text-[#141413] tabular-nums">
                        {totalLeads.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-right text-[13.5px] font-semibold text-[#0B5CD5] tabular-nums">
                        {totalConnected.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-right text-[13.5px] font-semibold text-[#141413] tabular-nums">
                        {totalMessaged.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-right text-[13.5px] font-semibold text-[#157F4B] tabular-nums">
                        {totalReplied.toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <RatePill rate={connectionRate} />
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
