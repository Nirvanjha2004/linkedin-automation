'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import axios from 'axios';
import { Lead } from '@/types';
import { formatRelativeTime, cn } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  ExternalLink, ChevronLeft, ChevronRight,
  Users, MapPin, ChevronDown, Search, X, Tag, FileText, Sparkles, Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import LeadDrawer from './LeadDrawer';

interface LeadTableProps {
  campaignId?: string;
}

const AVATAR_COLORS = [
  ['bg-[#EFF5FF] text-[#0B5CD5]', 'border-[#C9DCFD]'],
  ['bg-[#ECFDF3] text-[#157F4B]', 'border-[#ABEFC6]'],
  ['bg-[#FFFAEB] text-[#B54708]', 'border-[#FEDF89]'],
  ['bg-[#FEF3F2] text-[#B42318]', 'border-[#FECDCA]'],
  ['bg-[#F4F4F1] text-[#141413]', 'border-[#D4D4CE]'],
  ['bg-[#F0F9FF] text-[#0369A1]', 'border-[#BAE6FD]'],
];

function avatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function LeadAvatar({ lead }: { lead: Lead }) {
  const [imgFailed, setImgFailed] = useState(false);
  const name = lead.full_name || `${lead.first_name ?? ''} ${lead.last_name ?? ''}`.trim() || '?';
  const initial = name[0].toUpperCase();
  const [bg, border] = avatarColor(name);

  if (lead.profile_pic_url && !imgFailed) {
    return (
      <img
        src={`/api/proxy/image?url=${encodeURIComponent(lead.profile_pic_url)}`}
        alt={name}
        onError={() => setImgFailed(true)}
        className="h-8 w-8 rounded-full object-cover shrink-0 bg-[#F4F4F1] border border-[#E4E4DF]"
      />
    );
  }
  return (
    <div className={cn('h-8 w-8 rounded-full text-xs font-semibold shrink-0 flex items-center justify-center border', bg, border)}>
      {initial}
    </div>
  );
}

function SkeletonRow() {
  return (
    <tr className="border-b border-[#EFEFEA]">
      <td className="px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-[#EFEFEA] animate-pulse shrink-0" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 bg-[#EFEFEA] rounded animate-pulse w-32" />
            <div className="h-2.5 bg-[#EFEFEA] rounded animate-pulse w-48" />
          </div>
        </div>
      </td>
      <td className="px-4 py-4">
        <div className="space-y-1.5">
          <div className="h-3.5 bg-[#EFEFEA] rounded animate-pulse w-28" />
          <div className="h-2.5 bg-[#EFEFEA] rounded animate-pulse w-36" />
        </div>
      </td>
      <td className="px-4 py-4"><div className="h-5 bg-[#EFEFEA] rounded-full animate-pulse w-24" /></td>
      <td className="px-4 py-4"><div className="h-3.5 bg-[#EFEFEA] rounded animate-pulse w-24" /></td>
      <td className="px-6 py-4"><div className="h-4 w-4 bg-[#EFEFEA] rounded animate-pulse ml-auto" /></td>
    </tr>
  );
}

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: '',                label: 'All statuses' },
  { value: 'pending',         label: 'Pending' },
  { value: 'connection_sent', label: 'Connection sent' },
  { value: 'connected',       label: 'Connected' },
  { value: 'message_sent',    label: 'Message sent' },
  { value: 'replied',         label: 'Replied' },
  { value: 'followup_sent',   label: 'Follow-up sent' },
  { value: 'completed',       label: 'Completed' },
  { value: 'failed',          label: 'Failed' },
  { value: 'skipped',         label: 'Skipped' },
];

const QUICK_PILLS = [
  { value: '',                label: 'All' },
  { value: 'pending',         label: 'Pending' },
  { value: 'connection_sent', label: 'Invite sent' },
  { value: 'connected',       label: 'Connected' },
  { value: 'replied',         label: 'Replied' },
] as const;

const STATUS_DOT: Record<string, string> = {
  pending:          'bg-[#8C8C85]',
  connection_sent:  'bg-[#0B5CD5]',
  connected:        'bg-[#157F4B]',
  message_sent:     'bg-[#0B5CD5]',
  replied:          'bg-[#157F4B]',
  followup_sent:    'bg-[#B54708]',
  completed:        'bg-[#0B5CD5]',
  failed:           'bg-[#B42318]',
  skipped:          'bg-[#8C8C85]',
};

function IcpBadge({ score }: { score?: number | null }) {
  if (score === null || score === undefined) {
    return <span className="text-[12px] text-[#8C8C85]">—</span>;
  }
  const cls =
    score >= 80 ? 'bg-[#ECFDF3] text-[#157F4B] ring-[#ABEFC6]' :
    score >= 60 ? 'bg-[#EFF5FF] text-[#0B5CD5] ring-[#C9DCFD]' :
    score >= 40 ? 'bg-[#FFFAEB] text-[#B54708] ring-[#FEDF89]' :
                  'bg-[#F4F4F1] text-[#575752] ring-[#E4E4DF]';
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[12px] font-semibold ring-1 ring-inset tabular-nums', cls)}>
      {score}
    </span>
  );
}

interface FilterBarProps {
  total: number;
  statusFilter: string;
  onStatusChange: (v: string) => void;
  search: string;
  onSearchChange: (v: string) => void;
  onAiSearch: () => void;
  aiSearching: boolean;
  onBatchResearch: () => void;
  researching: boolean;
  aiNote: string | null;
  onClearAiFilters: () => void;
  loading: boolean;
}

function FilterBar({
  total,
  statusFilter,
  onStatusChange,
  search,
  onSearchChange,
  onAiSearch,
  aiSearching,
  onBatchResearch,
  researching,
  aiNote,
  onClearAiFilters,
  loading,
}: FilterBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [dropdownOpen]);

  const activeLabel = STATUS_OPTIONS.find(o => o.value === statusFilter)?.label ?? 'All statuses';

  return (
    <div className="border-b border-[#E4E4DF] bg-[#F9F9F7] shrink-0">
      <div className="flex items-center justify-between gap-3 px-6 py-3.5 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap flex-1">
          {/* Plain-English Search + AI Search trigger */}
          <div className="relative flex items-center w-full sm:w-80">
            <Search className="absolute left-3 h-3.5 w-3.5 text-[#8C8C85] pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={e => onSearchChange(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onAiSearch(); } }}
              placeholder="Search or ask: “founders in London…”"
              className="h-8 w-full pl-8 pr-20 rounded-[7px] border border-[#E4E4DF] text-[12.5px] text-[#141413] bg-white placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] focus:border-transparent"
            />
            {search && (
              <button
                type="button"
                onClick={() => { onSearchChange(''); onClearAiFilters(); }}
                className="absolute right-[62px] text-[#8C8C85] hover:text-[#141413] transition-colors cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={onAiSearch}
              disabled={aiSearching || !search.trim()}
              title="Run plain-English AI filter"
              className="absolute right-1 inline-flex items-center gap-1 h-6 px-2 rounded-[5px] bg-[#EFF5FF] text-[#0B5CD5] border border-[#C9DCFD] text-[11px] font-medium hover:bg-[#DCE9FF] disabled:opacity-40 cursor-pointer"
            >
              {aiSearching ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
              AI
            </button>
          </div>

          {/* Quick 1-click filter pills */}
          <div className="hidden lg:inline-flex items-center gap-1 bg-[#EAEAE5] p-1 rounded-[8px]">
            {QUICK_PILLS.map((pill) => (
              <button
                key={pill.label}
                type="button"
                onClick={() => onStatusChange(pill.value)}
                className={cn(
                  'px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer',
                  statusFilter === pill.value
                    ? 'bg-white text-[#141413] shadow-2xs'
                    : 'text-[#575752] hover:text-[#141413]'
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: batch AI research + total count + full status dropdown */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onBatchResearch}
            disabled={researching || loading}
            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[7px] bg-white border border-[#C9DCFD] text-[#0B5CD5] text-[12px] font-medium hover:bg-[#EFF5FF] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {researching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            AI Research
          </button>

          <span className="text-[12.5px] text-[#8C8C85] tabular-nums hidden sm:block">
            {loading ? (
              <span className="inline-block h-3 w-16 bg-[#EFEFEA] rounded animate-pulse" />
            ) : (
              <><span className="font-medium text-[#141413]">{total.toLocaleString()}</span> lead{total !== 1 ? 's' : ''}</>
            )}
          </span>

          <div ref={dropdownRef} className="relative">
            <button
              onClick={() => setDropdownOpen(v => !v)}
              className={cn(
                'h-8 flex items-center gap-2 pl-3 pr-2.5 rounded-[7px] border text-[12.5px] font-medium transition-colors cursor-pointer',
                dropdownOpen
                  ? 'border-[#0B5CD5] bg-[#EFF5FF] text-[#0B5CD5]'
                  : 'border-[#E4E4DF] bg-white text-[#141413] hover:bg-[#F4F4F1]',
              )}
            >
              {statusFilter && (
                <span className={cn('h-2 w-2 rounded-full shrink-0', STATUS_DOT[statusFilter] ?? 'bg-[#8C8C85]')} />
              )}
              {activeLabel}
              <ChevronDown className={cn('h-3 w-3 text-[#8C8C85] transition-transform', dropdownOpen && 'rotate-180')} />
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-[10px] border border-[#E4E4DF] shadow-lg z-20 py-1 overflow-hidden">
                {STATUS_OPTIONS.map(o => (
                  <button
                    key={o.value}
                    onClick={() => { onStatusChange(o.value); setDropdownOpen(false); }}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-3.5 py-2 text-[12.5px] text-left transition-colors cursor-pointer',
                      o.value === statusFilter
                        ? 'bg-[#EFF5FF] text-[#0B5CD5] font-medium'
                        : 'text-[#141413] hover:bg-[#F9F9F7]',
                    )}
                  >
                    {o.value ? (
                      <span className={cn('h-2 w-2 rounded-full shrink-0', STATUS_DOT[o.value] ?? 'bg-[#8C8C85]')} />
                    ) : (
                      <span className="h-2 w-2 rounded-full shrink-0 border border-[#D4D4CE]" />
                    )}
                    {o.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {aiNote && (
        <div className="px-6 py-2 border-t border-[#E4E4DF] bg-[#EFF5FF]/60 flex items-center justify-between gap-2 text-[12px] text-[#0B5CD5]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            {aiNote}
          </span>
          <button
            type="button"
            onClick={onClearAiFilters}
            className="text-[11.5px] font-medium hover:underline cursor-pointer"
          >
            Clear AI filters
          </button>
        </div>
      )}
    </div>
  );
}

interface PaginationProps {
  page: number;
  pages: number;
  total: number;
  perPage: number;
  onPrev: () => void;
  onNext: () => void;
}

function Pagination({ page, pages, total, perPage, onPrev, onNext }: PaginationProps) {
  const from = (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);

  return (
    <div className="flex items-center justify-between px-6 py-3 border-t border-[#E4E4DF] bg-[#F9F9F7] shrink-0">
      <p className="text-[12.5px] text-[#8C8C85]">
        Showing <span className="font-medium text-[#141413]">{from}–{to}</span> of{' '}
        <span className="font-medium text-[#141413]">{total.toLocaleString()}</span>
      </p>
      <div className="flex items-center gap-1.5">
        <button
          onClick={onPrev}
          disabled={page === 1}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-[#141413] bg-white border border-[#E4E4DF] rounded-[7px] hover:bg-[#F4F4F1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>
        <span className="px-2.5 py-1.5 text-[12.5px] text-[#575752] tabular-nums">
          {page} / {pages}
        </span>
        <button
          onClick={onNext}
          disabled={page === pages}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-[#141413] bg-white border border-[#E4E4DF] rounded-[7px] hover:bg-[#F4F4F1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

const PER_PAGE = 50;

export default function LeadTable({ campaignId }: LeadTableProps) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [aiQuery, setAiQuery] = useState<{
    q: string;
    location: string;
    minIcpScore: number | null;
    excludeReplied: boolean;
    explanation: string;
  } | null>(null);
  const [aiSearching, setAiSearching] = useState(false);
  const [researching, setResearching] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(PER_PAGE) });
      if (campaignId) params.append('campaign_id', campaignId);
      if (statusFilter) params.append('status', statusFilter);
      if (aiQuery?.q) params.append('q', aiQuery.q);
      if (aiQuery?.location) params.append('location', aiQuery.location);
      if (aiQuery?.minIcpScore !== null && aiQuery?.minIcpScore !== undefined) {
        params.append('min_icp_score', String(aiQuery.minIcpScore));
      }
      if (aiQuery?.excludeReplied) params.append('exclude_replied', 'true');
      const { data } = await axios.get(`/api/leads?${params}`);
      setLeads(data.leads || []);
      setTotal(data.total || 0);
      setPages(data.pages || 1);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [campaignId, page, statusFilter, aiQuery]);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  const handleStatusChange = (v: string) => {
    setStatusFilter(v);
    setPage(1);
  };

  const handleAiSearch = async () => {
    if (!search.trim()) return;
    setAiSearching(true);
    try {
      const { data } = await axios.post('/api/ai/leads/search', { query: search.trim() });
      const f = data.filters;
      if (f.status) setStatusFilter(f.status);
      setAiQuery({
        q: f.search || '',
        location: f.location || '',
        minIcpScore: f.minIcpScore ?? null,
        excludeReplied: Boolean(f.excludeReplied),
        explanation: f.explanation,
      });
      setPage(1);
    } catch {
      toast.error('AI search failed');
    } finally {
      setAiSearching(false);
    }
  };

  const handleClearAiFilters = () => {
    setAiQuery(null);
    setStatusFilter('');
    setPage(1);
  };

  const handleBatchResearch = async () => {
    const targetIds = leads.slice(0, 25).map((l) => l.id);
    if (!targetIds.length) return;
    setResearching(true);
    try {
      const { data } = await axios.post('/api/ai/leads/research', { lead_ids: targetIds });
      const updatedMap = new Map<string, Partial<Lead>>(
        (data.results || []).map((r: {
          id: string;
          icp_score: number;
          icp_reason: string;
          ai_icebreaker: string;
          custom_fields: Record<string, string>;
        }) => [r.id, {
          icp_score: r.icp_score,
          icp_reason: r.icp_reason,
          ai_icebreaker: r.ai_icebreaker,
          custom_fields: r.custom_fields,
        }])
      );
      setLeads((prev) => prev.map((l) => (updatedMap.has(l.id) ? { ...l, ...updatedMap.get(l.id)! } : l)));
      setSelectedLead((prev) =>
        prev && updatedMap.has(prev.id) ? { ...prev, ...updatedMap.get(prev.id)! } : prev
      );
      toast.success(
        `Scored & drafted icebreakers for ${updatedMap.size} leads${data.mode === 'heuristic' ? ' (smart fallback)' : ''}`
      );
    } catch {
      toast.error('Failed to run AI research');
    } finally {
      setResearching(false);
    }
  };

  const handleLeadUpdate = useCallback((updated: Partial<Lead> & { id: string }) => {
    setLeads(prev => prev.map(l => l.id === updated.id ? { ...l, ...updated } : l));
    setSelectedLead(prev => prev?.id === updated.id ? { ...prev, ...updated } : prev);
  }, []);

  const visibleLeads = useMemo(() => {
    if (aiQuery || !search.trim()) return leads;
    const q = search.trim().toLowerCase();
    return leads.filter(lead => {
      const name = (lead.full_name || `${lead.first_name ?? ''} ${lead.last_name ?? ''}`).toLowerCase();
      const company = (lead.company ?? '').toLowerCase();
      return name.includes(q) || company.includes(q);
    });
  }, [leads, search, aiQuery]);

  return (
    <div className="flex-1 bg-white rounded-[10px] border border-[#E4E4DF] overflow-hidden flex flex-col min-h-0">
      <FilterBar
        total={total}
        statusFilter={statusFilter}
        onStatusChange={handleStatusChange}
        search={search}
        onSearchChange={(val) => { setSearch(val); if (!val && aiQuery) setAiQuery(null); }}
        onAiSearch={() => void handleAiSearch()}
        aiSearching={aiSearching}
        onBatchResearch={() => void handleBatchResearch()}
        researching={researching}
        aiNote={aiQuery?.explanation ?? null}
        onClearAiFilters={handleClearAiFilters}
        loading={loading}
      />

      <div className="overflow-x-auto flex-1">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[#E4E4DF] bg-[#F9F9F7]/60">
              <th className="text-left text-[12px] font-medium text-[#8C8C85] px-6 py-3 min-w-[240px]">
                Person
              </th>
              <th className="text-left text-[12px] font-medium text-[#8C8C85] px-4 py-3 min-w-[200px]">
                Company &amp; Role
              </th>
              <th className="text-left text-[12px] font-medium text-[#8C8C85] px-4 py-3 w-[150px]">
                Status
              </th>
              <th className="text-right text-[12px] font-medium text-[#8C8C85] px-4 py-3 w-[90px]">
                ICP Fit
              </th>
              <th className="text-right text-[12px] font-medium text-[#8C8C85] px-4 py-3 w-[130px]">
                Last Action
              </th>
              <th className="px-6 py-3 w-20 text-right text-[12px] font-medium text-[#8C8C85]">
                Profile
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#EFEFEA]">
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)
            ) : visibleLeads.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="flex flex-col items-center justify-center py-24 text-center">
                    <div className="w-11 h-11 rounded-[10px] bg-[#F4F4F1] border border-[#E4E4DF] flex items-center justify-center mb-3.5">
                      <Users className="h-5 w-5 text-[#787872]" />
                    </div>
                    <p className="text-[14.5px] font-semibold text-[#141413] mb-1">
                      {search ? `No results for "${search}"` : statusFilter ? 'No leads match this filter' : 'No leads yet'}
                    </p>
                    <p className="text-[13px] text-[#8C8C85]">
                      {search ? 'Try a different name or company' : statusFilter ? 'Try a different status filter' : 'Upload a CSV inside a campaign to get started'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              visibleLeads.map((lead) => {
                const name = lead.full_name || `${lead.first_name ?? ''} ${lead.last_name ?? ''}`.trim() || '—';
                const isSelected = selectedLead?.id === lead.id;
                return (
                  <tr
                    key={lead.id}
                    onClick={() => setSelectedLead(lead)}
                    className={cn(
                      'group transition-colors cursor-pointer',
                      isSelected ? 'bg-[#EFF5FF]/70' : 'hover:bg-[#F9F9F7]'
                    )}
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <LeadAvatar lead={lead} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-[14px] font-medium text-[#141413] truncate leading-snug">
                              {name}
                            </p>
                            {lead.notes && (
                              <span title="Has notes" className="text-[#8C8C85] shrink-0">
                                <FileText className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                          {lead.headline ? (
                            <p className="text-[12px] text-[#8C8C85] truncate max-w-[240px] mt-0.5 leading-snug">
                              {lead.headline}
                            </p>
                          ) : lead.location ? (
                            <p className="text-[12px] text-[#8C8C85] flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {lead.location}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      {lead.company ? (
                        <p className="text-[13.5px] font-medium text-[#141413] truncate max-w-[200px] leading-snug">
                          {lead.company}
                        </p>
                      ) : (
                        <span className="text-[13.5px] text-[#8C8C85]">—</span>
                      )}
                      {lead.title && (
                        <p className="text-[12px] text-[#8C8C85] truncate max-w-[200px] mt-0.5 leading-snug">
                          {lead.title}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <StatusBadge status={lead.status} />
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <IcpBadge score={lead.icp_score} />
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      {lead.last_action_at ? (
                        <span
                          className="text-[12.5px] text-[#575752] tabular-nums"
                          title={new Date(lead.last_action_at).toLocaleString()}
                        >
                          {formatRelativeTime(lead.last_action_at)}
                        </span>
                      ) : (
                        <span className="text-[12.5px] text-[#8C8C85]">—</span>
                      )}
                    </td>

                    <td className="px-6 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        {lead.tags && lead.tags.length > 0 && (
                          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F4F4F1] border border-[#E4E4DF]">
                            <Tag className="h-3 w-3 text-[#787872]" />
                            <span className="text-[11.5px] text-[#575752] tabular-nums">{lead.tags.length}</span>
                          </div>
                        )}
                        <a
                          href={lead.linkedin_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open LinkedIn profile"
                          onClick={e => e.stopPropagation()}
                          className="inline-flex items-center justify-center h-7 w-7 rounded-[6px] text-[#787872] hover:text-[#0B5CD5] hover:bg-[#EFF5FF] transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && pages > 1 && (
        <Pagination
          page={page}
          pages={pages}
          total={total}
          perPage={PER_PAGE}
          onPrev={() => setPage(p => Math.max(1, p - 1))}
          onNext={() => setPage(p => Math.min(pages, p + 1))}
        />
      )}

      <LeadDrawer
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
        onUpdate={handleLeadUpdate}
      />
    </div>
  );
}
