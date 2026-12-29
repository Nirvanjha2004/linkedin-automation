'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import {
  RefreshCw, Send, Loader2, MessageSquare, CalendarDays,
  Bold, Italic, Underline, List, Link as LinkIcon, ChevronDown,
  Search, Sparkles, Tag, Clock, FileText, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { createClient } from '@/lib/supabase/client';
import {
  PIPELINE_STAGES,
  STAGE_COLORS,
  REPLY_SNIPPETS,
  filterConversations,
  getLeadStage,
  toggleLeadStageTag,
  formatReplySnippet,
  type PipelineStage,
} from '@/lib/inbox/helpers';
import { LinkedInAccount } from '@/types';

interface ConversationSummary {
  id: string;
  unread_count: number;
  last_message_at: string | null;
  last_message_preview: string;
  ai_sentiment?: string | null;
  ai_summary?: string | null;
  ai_next_step?: string | null;
  snoozed_until?: string | null;
  snooze_reason?: string | null;
  lead: { id: string; name: string; profile_pic_url?: string | null; status: string; tags?: string[] };
  account: { id: string; name: string };
}

interface MessageItem {
  id: string;
  sender_type: 'linkedin_account' | 'lead';
  direction: 'outbound' | 'inbound';
  content_text: string;
  content_html?: string | null;
  sent_at: string;
  metadata?: { source?: string; [key: string]: unknown };
}

interface ConversationDetails {
  id: string;
  lead: { id: string; name: string; profile_pic_url?: string | null; status: string; tags?: string[] };
  account: { id: string; name: string };
}

function fmtShort(value: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const isThisYear = d.getFullYear() === now.getFullYear();
  if (isToday) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isThisYear) return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: '2-digit' });
}

function fmtTime(value: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function fmtDate(value: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
}

function thirtyDaysAgo(): string {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().split('T')[0];
}

function mergeConversations(
  existing: ConversationSummary[],
  incoming: ConversationSummary[],
): ConversationSummary[] {
  if (!existing.length) return incoming;
  const next = [...existing];
  const idx = new Map(next.map((c, i) => [c.id, i]));
  for (const c of incoming) {
    const i = idx.get(c.id);
    if (i === undefined) { idx.set(c.id, next.length); next.push(c); }
    else next[i] = c;
  }
  return next;
}

function groupByDate(messages: MessageItem[]): Array<{ date: string; items: MessageItem[] }> {
  const groups: Array<{ date: string; items: MessageItem[] }> = [];
  for (const msg of messages) {
    const d = new Date(msg.sent_at);
    const key = Number.isNaN(d.getTime()) ? 'Unknown' : d.toDateString();
    const last = groups[groups.length - 1];
    if (last && last.date === key) last.items.push(msg);
    else groups.push({ date: key, items: [msg] });
  }
  return groups;
}

const AVATAR_COLORS = [
  'bg-[#EFF5FF] text-[#0B5CD5] border border-[#C9DCFD]',
  'bg-[#ECFDF3] text-[#157F4B] border border-[#ABEFC6]',
  'bg-[#FFFAEB] text-[#B54708] border border-[#FEDF89]',
  'bg-[#FEF3F2] text-[#B42318] border border-[#FECDCA]',
  'bg-[#F4F4F1] text-[#141413] border border-[#D4D4CE]',
];

function nameColor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  const cls = size === 'sm' ? 'h-7 w-7 text-[10.5px]' : 'h-9 w-9 text-xs';
  return (
    <div className={cn('rounded-full font-semibold flex items-center justify-center shrink-0', cls, nameColor(name))}>
      {name[0]?.toUpperCase() ?? '?'}
    </div>
  );
}

function ConvItem({
  conv,
  active,
  onClick,
}: {
  conv: ConversationSummary;
  active: boolean;
  onClick: () => void;
}) {
  const stage = getLeadStage(conv.lead.tags);
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left px-4 py-3.5 transition-colors flex items-start gap-3 cursor-pointer',
        active
          ? 'bg-[#EFF5FF] border-l-[3px] border-[#0B5CD5]'
          : 'border-l-[3px] border-transparent hover:bg-[#F9F9F7]',
      )}
    >
      <Avatar name={conv.lead.name} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 mb-0.5">
          <p className={cn('text-[13.5px] truncate leading-snug', active ? 'font-semibold text-[#141413]' : 'font-medium text-[#141413]')}>
            {conv.lead.name}
          </p>
          <span className={cn('text-[11px] shrink-0 tabular-nums', active ? 'text-[#0B5CD5] font-semibold' : 'text-[#8C8C85]')}>
            {fmtShort(conv.last_message_at)}
          </span>
        </div>
        <p className="text-[12.5px] text-[#575752] truncate leading-snug">
          {conv.last_message_preview || 'No messages yet'}
        </p>
        <div className="flex items-center justify-between gap-1.5 mt-1.5">
          <p className="text-[11px] text-[#8C8C85] truncate">via {conv.account.name}</p>
          <div className="flex items-center gap-1 shrink-0">
            {conv.snoozed_until && (
              <span
                title={conv.snooze_reason ?? 'Snoozed'}
                className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[10px] font-medium bg-[#FFFAEB] text-[#B54708] ring-1 ring-inset ring-[#FEDF89]"
              >
                <Clock className="h-2.5 w-2.5" />
                {new Date(conv.snoozed_until).toLocaleDateString([], { month: 'short', day: 'numeric' })}
              </span>
            )}
            {stage && (
              <span className={cn('inline-flex items-center px-2 py-0 rounded-full text-[10.5px] font-medium ring-1 ring-inset shrink-0', STAGE_COLORS[stage])}>
                {stage}
              </span>
            )}
          </div>
        </div>
      </div>
      {conv.unread_count > 0 && (
        <span className="shrink-0 h-4.5 min-w-4.5 px-1.5 rounded-full bg-[#0B5CD5] text-white text-[10.5px] font-semibold flex items-center justify-center tabular-nums">
          {conv.unread_count}
        </span>
      )}
    </button>
  );
}

function ConvSkeleton() {
  return (
    <div className="px-4 py-4 flex items-start gap-3">
      <div className="h-9 w-9 rounded-full bg-[#EFEFEA] animate-pulse shrink-0" />
      <div className="flex-1 space-y-2 pt-0.5">
        <div className="flex justify-between gap-2">
          <div className="h-3.5 bg-[#EFEFEA] rounded animate-pulse w-28" />
          <div className="h-2.5 bg-[#EFEFEA] rounded animate-pulse w-10" />
        </div>
        <div className="h-3 bg-[#EFEFEA] rounded animate-pulse w-44" />
        <div className="h-2.5 bg-[#EFEFEA] rounded animate-pulse w-24" />
      </div>
    </div>
  );
}

function MessageBubble({
  msg,
  isOutbound,
  senderName,
}: {
  msg: MessageItem;
  isOutbound: boolean;
  senderName: string;
}) {
  return (
    <div className={cn('flex items-end gap-2.5', isOutbound ? 'flex-row-reverse' : 'flex-row')}>
      {!isOutbound && <Avatar name={senderName} size="sm" />}

      <div className={cn('flex flex-col gap-1', isOutbound ? 'items-end' : 'items-start', 'max-w-[70%]')}>
        <div
          className={cn(
            'px-4 py-3 text-[13.5px] leading-relaxed break-words [overflow-wrap:anywhere]',
            isOutbound
              ? 'bg-white text-[#141413] rounded-[12px] rounded-br-[3px] border border-[#E4E4DF]'
              : 'bg-[#EFF5FF] text-[#141413] rounded-[12px] rounded-bl-[3px] border border-[#C9DCFD]',
          )}
        >
          {msg.content_html ? (
            <div
              className="prose prose-sm max-w-none [&_a]:text-[#0B5CD5] [&_strong]:text-[#141413]"
              dangerouslySetInnerHTML={{ __html: msg.content_html }}
            />
          ) : (
            <p className="whitespace-pre-wrap">{msg.content_text}</p>
          )}
        </div>

        <span className="text-[11px] text-[#8C8C85] px-1 tabular-nums">
          {fmtTime(msg.sent_at)}
        </span>
      </div>
    </div>
  );
}

function DateSeparator({ dateStr }: { dateStr: string }) {
  const label = (() => {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Today';
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return fmtDate(dateStr);
  })();

  return (
    <div className="flex items-center gap-3 py-3">
      <div className="flex-1 h-px bg-[#E4E4DF]" />
      <span className="text-[11.5px] font-medium text-[#8C8C85] shrink-0">{label}</span>
      <div className="flex-1 h-px bg-[#E4E4DF]" />
    </div>
  );
}

function MessageSkeleton() {
  return (
    <div className="flex-1 flex flex-col justify-end gap-4 p-7">
      {[
        { out: false, w: 'w-52' },
        { out: true,  w: 'w-72' },
        { out: false, w: 'w-64' },
        { out: true,  w: 'w-48' },
      ].map((s, i) => (
        <div key={i} className={cn('flex items-end gap-2', s.out ? 'flex-row-reverse' : 'flex-row')}>
          {!s.out && <div className="h-7 w-7 rounded-full bg-[#EFEFEA] animate-pulse shrink-0" />}
          <div className={cn('h-11 rounded-[12px] bg-[#EFEFEA] animate-pulse', s.w)} />
        </div>
      ))}
    </div>
  );
}

export default function MessagesInbox() {
  const PAGE_SIZE = 25;

  const [accounts, setAccounts] = useState<LinkedInAccount[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversation, setActiveConversation] = useState<ConversationDetails | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);

  const [selectedAccountId, setSelectedAccountId] = useState('all');
  const [fromDate, setFromDate] = useState(thirtyDaysAgo());
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [stageFilter, setStageFilter] = useState<PipelineStage | 'all'>('all');
  const [showSnippets, setShowSnippets] = useState(false);
  const [updatingStage, setUpdatingStage] = useState(false);
  const [drafts, setDrafts] = useState<Array<{ label: string; tone: string; body: string }>>([]);
  const [draftingAi, setDraftingAi] = useState(false);
  const [recap, setRecap] = useState<{ bullets: string[]; next_step: string } | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [analyzingAi, setAnalyzingAi] = useState(false);

  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMoreConversations, setLoadingMoreConversations] = useState(false);
  const [refreshingConversations, setRefreshingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [sending, setSending] = useState(false);

  const [conversationPage, setConversationPage] = useState(1);
  const [conversationPages, setConversationPages] = useState(1);

  const editorRef = useRef<HTMLDivElement>(null);
  const conversationsRef = useRef<ConversationSummary[]>([]);
  const activeConversationRef = useRef<ConversationDetails | null>(null);
  const queryKeyRef = useRef('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const sortedMessages = useMemo(
    () => [...messages].sort((a, b) => new Date(a.sent_at).getTime() - new Date(b.sent_at).getTime()),
    [messages],
  );

  const messageGroups = useMemo(() => groupByDate(sortedMessages), [sortedMessages]);

  const visibleConversations = useMemo(
    () =>
      filterConversations(conversations, {
        search: searchQuery,
        unreadOnly,
        stage: stageFilter,
      }),
    [conversations, searchQuery, unreadOnly, stageFilter],
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sortedMessages]);

  useEffect(() => { conversationsRef.current = conversations; }, [conversations]);
  useEffect(() => { activeConversationRef.current = activeConversation; }, [activeConversation]);

  const fetchAccounts = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/accounts');
      setAccounts(data.accounts || []);
    } catch { toast.error('Failed to load accounts'); }
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    setLoadingMessages(true);
    setDrafts([]);
    setRecap(null);
    setConversations(prev => prev.map(c => c.id === id ? { ...c, unread_count: 0 } : c));
    try {
      const { data } = await axios.get(`/api/messages/conversations/${id}`);
      setActiveConversation(data.conversation);
      setMessages(data.messages || []);
    } catch { toast.error('Failed to load conversation'); }
    finally { setLoadingMessages(false); }
  }, []);

  const fetchConversations = useCallback(async (nextPage = 1, append = false) => {
    const queryKey = `${selectedAccountId}|${fromDate}|${toDate}`;
    const queryChanged = queryKeyRef.current !== queryKey;

    if (append) setLoadingMoreConversations(true);
    else if (!conversationsRef.current.length) setLoadingConversations(true);
    else setRefreshingConversations(true);

    try {
      const params: Record<string, string> = {
        from: fromDate, to: toDate,
        page: String(nextPage), limit: String(PAGE_SIZE),
      };
      if (selectedAccountId !== 'all') params.account_id = selectedAccountId;

      const { data } = await axios.get('/api/messages/conversations', { params });
      const rows: ConversationSummary[] = data.conversations || [];
      const shouldReplace = !append && queryChanged;
      const next = shouldReplace ? rows : mergeConversations(conversationsRef.current, rows);

      setConversations(next);
      conversationsRef.current = next;
      queryKeyRef.current = queryKey;
      setConversationPage(data.page || nextPage);
      setConversationPages(data.pages || 1);

      if (!next.length) {
        setActiveConversation(null);
        activeConversationRef.current = null;
        setMessages([]);
        return;
      }
      const cur = activeConversationRef.current;
      if (!cur || !next.some(r => r.id === cur.id)) void loadConversation(next[0].id);
    } catch { toast.error('Failed to load conversations'); }
    finally {
      if (append) setLoadingMoreConversations(false);
      else { setLoadingConversations(false); setRefreshingConversations(false); }
    }
  }, [selectedAccountId, fromDate, toDate, loadConversation]);

  useEffect(() => { void fetchAccounts(); }, [fetchAccounts]);
  useEffect(() => { setConversationPage(1); void fetchConversations(1, false); }, [fetchConversations]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('inbox-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const incoming = payload.new as MessageItem & { conversation_id?: string };
          if (incoming.conversation_id && activeConversationRef.current?.id === incoming.conversation_id) {
            setMessages((prev) =>
              prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
            );
          }
          void fetchConversations(1, false);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'conversations' },
        () => {
          void fetchConversations(1, false);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchConversations]);

  const handleToggleStage = async (stage: PipelineStage) => {
    if (!activeConversation || updatingStage) return;
    const nextTags = toggleLeadStageTag(activeConversation.lead.tags, stage);
    setUpdatingStage(true);
    try {
      await axios.patch(`/api/leads/${activeConversation.lead.id}`, { tags: nextTags });
      setActiveConversation((prev) =>
        prev ? { ...prev, lead: { ...prev.lead, tags: nextTags } } : prev
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.lead.id === activeConversation.lead.id
            ? { ...c, lead: { ...c.lead, tags: nextTags } }
            : c
        )
      );
      toast.success(nextTags.includes(stage) ? `Marked as ${stage}` : 'Stage cleared');
    } catch {
      toast.error('Failed to update lead stage');
    } finally {
      setUpdatingStage(false);
    }
  };

  const insertSnippet = (body: string) => {
    if (!activeConversation || !editorRef.current) return;
    const text = formatReplySnippet(body, activeConversation.lead.name);
    editorRef.current.focus();
    editorRef.current.textContent = editorRef.current.textContent
      ? `${editorRef.current.textContent}\n${text}`
      : text;
    setShowSnippets(false);
  };

  const applyAiDraft = (body: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    editorRef.current.textContent = body;
    setDrafts([]);
  };

  const handleDraftWithAi = async () => {
    if (!activeConversation) return;
    setDraftingAi(true);
    try {
      const { data } = await axios.post('/api/ai/inbox/draft', {
        conversation_id: activeConversation.id,
      });
      setDrafts(data.drafts || []);
      if (data.source === 'heuristic') {
        toast.info('Drafts generated with smart fallback');
      }
    } catch {
      toast.error('Failed to generate reply drafts');
    } finally {
      setDraftingAi(false);
    }
  };

  const handleSummarizeThread = async () => {
    if (!activeConversation) return;
    setSummarizing(true);
    try {
      const { data } = await axios.post('/api/ai/inbox/summarize', {
        conversation_id: activeConversation.id,
      });
      setRecap({ bullets: data.bullets || [], next_step: data.next_step || '' });
    } catch {
      toast.error('Failed to summarize conversation');
    } finally {
      setSummarizing(false);
    }
  };

  const handleAnalyzeWithAi = async () => {
    if (!activeConversation) return;
    setAnalyzingAi(true);
    try {
      const { data } = await axios.post('/api/ai/inbox/analyze', {
        conversation_id: activeConversation.id,
      });
      const updatedTags = Array.isArray(data.tags) ? data.tags : activeConversation.lead.tags;
      setActiveConversation((prev) =>
        prev ? { ...prev, lead: { ...prev.lead, tags: updatedTags } } : prev
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                ai_sentiment: data.analysis?.sentiment,
                ai_next_step: data.analysis?.suggested_next_step,
                snoozed_until: data.analysis?.snoozed_until,
                snooze_reason: data.analysis?.snooze_reason,
                lead: { ...c.lead, tags: updatedTags },
              }
            : c
        )
      );
      toast.success(
        `AI tagged: ${data.analysis?.sentiment}${data.analysis?.snooze_reason ? ` · ${data.analysis.snooze_reason}` : ''}`
      );
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      toast.error(e?.response?.data?.error || 'Failed to analyze reply');
    } finally {
      setAnalyzingAi(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await axios.post('/api/messages/sync', {
        account_id: selectedAccountId !== 'all' ? selectedAccountId : undefined,
      });
      toast.success('Messages synced');
      setConversationPage(1);
      await fetchConversations(1, false);
    } catch { toast.error('Sync failed'); }
    finally { setSyncing(false); }
  };

  const runCmd = (cmd: 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'createLink') => {
    editorRef.current?.focus();
    if (cmd === 'createLink') {
      const url = window.prompt('Enter URL');
      if (url) document.execCommand('createLink', false, url);
      return;
    }
    document.execCommand(cmd, false);
  };

  const handleSend = async () => {
    if (!activeConversation || !editorRef.current) return;
    const contentHtml = editorRef.current.innerHTML.trim();
    const contentText = editorRef.current.textContent?.trim() || '';
    if (!contentText) { toast.error('Message cannot be empty'); return; }
    setSending(true);
    try {
      const { data } = await axios.post('/api/messages/send', {
        conversation_id: activeConversation.id,
        content_html: contentHtml,
        content_text: contentText,
      });
      setMessages(prev => [...prev, data.message]);
      editorRef.current.innerHTML = '';
      toast.success('Message sent');
      setConversationPage(1);
      await fetchConversations(1, false);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      toast.error(e?.response?.data?.error || 'Failed to send message');
    } finally { setSending(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <div className="flex-1 bg-white flex flex-col min-h-0 overflow-hidden">
      {/* Top Filter & Sync Toolbar */}
      <div className="px-7 py-3 border-b border-[#E4E4DF] bg-[#F9F9F7] flex items-center justify-between gap-3 flex-wrap shrink-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative">
            <select
              value={selectedAccountId}
              onChange={e => setSelectedAccountId(e.target.value)}
              className="h-8 appearance-none pl-3 pr-7 rounded-[7px] border border-[#E4E4DF] text-[12.5px] text-[#141413] bg-white focus:outline-none focus:ring-2 focus:ring-[#0B5CD5]"
            >
              <option value="all">All accounts</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8C8C85] pointer-events-none" />
          </div>

          <div className="flex items-center gap-1.5 text-xs text-[#575752]">
            <CalendarDays className="h-3.5 w-3.5 text-[#8C8C85] shrink-0" />
            <input
              type="date"
              value={fromDate}
              onChange={e => setFromDate(e.target.value)}
              className="h-8 rounded-[7px] border border-[#E4E4DF] bg-white px-2.5 text-[12px] text-[#141413] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5]"
            />
            <span className="text-[#8C8C85]">–</span>
            <input
              type="date"
              value={toDate}
              onChange={e => setToDate(e.target.value)}
              className="h-8 rounded-[7px] border border-[#E4E4DF] bg-white px-2.5 text-[12px] text-[#141413] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5]"
            />
          </div>
        </div>

        <button
          onClick={handleSync}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[7px] bg-[#0B5CD5] text-white text-[12.5px] font-medium hover:bg-[#094BB0] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Sync Messages
        </button>
      </div>

      {/* Main Split: 340px Thread Rail | Full-Height Chat & Composer */}
      <div className="flex flex-1 min-h-0">
        {/* Left Conversation Rail */}
        <div className="w-[340px] shrink-0 border-r border-[#E4E4DF] flex flex-col min-h-0 bg-white">
          <div className="p-3.5 border-b border-[#E4E4DF] space-y-2.5 shrink-0">
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-semibold text-[#141413]">
                Conversations
                {visibleConversations.length > 0 && (
                  <span className="ml-1.5 text-[#8C8C85] font-normal tabular-nums">
                    ({visibleConversations.length})
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={() => setUnreadOnly((v) => !v)}
                className={cn(
                  'px-2.5 py-0.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer border',
                  unreadOnly
                    ? 'bg-[#0B5CD5] border-[#0B5CD5] text-white'
                    : 'bg-[#F4F4F1] border-[#E4E4DF] text-[#575752] hover:text-[#141413]'
                )}
              >
                Unread only
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8C8C85]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search leads or messages…"
                className="w-full h-8 pl-8 pr-3 rounded-[7px] border border-[#E4E4DF] text-[12.5px] text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5]"
              />
            </div>

            <div className="relative">
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as PipelineStage | 'all')}
                className="w-full h-8 appearance-none pl-3 pr-7 rounded-[7px] border border-[#E4E4DF] text-[12px] text-[#575752] bg-[#F9F9F7] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5]"
              >
                <option value="all">All pipeline stages</option>
                {PIPELINE_STAGES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8C8C85] pointer-events-none" />
            </div>
          </div>

          {loadingConversations && !conversations.length ? (
            <div className="flex-1 overflow-hidden divide-y divide-[#EFEFEA]">
              {Array.from({ length: 6 }).map((_, i) => <ConvSkeleton key={i} />)}
            </div>
          ) : visibleConversations.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <div className="w-10 h-10 rounded-[8px] bg-[#F4F4F1] border border-[#E4E4DF] flex items-center justify-center mb-3">
                <MessageSquare className="h-5 w-5 text-[#8C8C85]" />
              </div>
              <p className="text-[13.5px] font-semibold text-[#141413] mb-0.5">No conversations</p>
              <p className="text-[12px] text-[#8C8C85]">Adjust your filters or sync messages</p>
            </div>
          ) : (
            <>
              {refreshingConversations && (
                <div className="px-4 py-2 border-b border-[#E4E4DF] text-[11.5px] text-[#8C8C85] flex items-center gap-1.5 shrink-0">
                  <Loader2 className="h-3 w-3 animate-spin text-[#0B5CD5]" />
                  Refreshing…
                </div>
              )}
              <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#EFEFEA]">
                {visibleConversations.map(conv => (
                  <ConvItem
                    key={conv.id}
                    conv={conv}
                    active={activeConversation?.id === conv.id}
                    onClick={() => void loadConversation(conv.id)}
                  />
                ))}
              </div>
              {conversationPage < conversationPages && (
                <div className="p-3 border-t border-[#E4E4DF] shrink-0">
                  <button
                    onClick={() => void fetchConversations(conversationPage + 1, true)}
                    disabled={loadingMoreConversations}
                    className="w-full h-8 rounded-[7px] border border-[#E4E4DF] text-[12.5px] font-medium text-[#141413] hover:bg-[#F9F9F7] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {loadingMoreConversations
                      ? <span className="flex items-center justify-center gap-1.5"><Loader2 className="h-3 w-3 animate-spin" />Loading…</span>
                      : 'Load more'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Chat Workspace */}
        <div className="flex-1 flex flex-col min-h-0 min-w-0 bg-[#F9F9F7]">
          {!activeConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <div className="w-12 h-12 rounded-[10px] bg-white border border-[#E4E4DF] flex items-center justify-center mb-4">
                <MessageSquare className="h-6 w-6 text-[#8C8C85]" />
              </div>
              <p className="text-[15px] font-semibold text-[#141413] mb-1">No conversation selected</p>
              <p className="text-[13px] text-[#8C8C85]">Select a thread on the left to read and reply</p>
            </div>
          ) : (
            <>
              {/* Chat Header + Stage Quick-Tagger */}
              <div className="px-6 py-3.5 border-b border-[#E4E4DF] bg-white flex items-center justify-between gap-3 flex-wrap shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={activeConversation.lead.name} />
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-semibold text-[#141413] truncate leading-snug">
                      {activeConversation.lead.name}
                    </p>
                    <p className="text-[12px] text-[#8C8C85] truncate leading-snug">
                      via {activeConversation.account.name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <Tag className="h-3.5 w-3.5 text-[#8C8C85] mr-0.5" />
                  {PIPELINE_STAGES.map((stage) => {
                    const isSelected = getLeadStage(activeConversation.lead.tags) === stage;
                    return (
                      <button
                        key={stage}
                        type="button"
                        disabled={updatingStage}
                        onClick={() => void handleToggleStage(stage)}
                        className={cn(
                          'px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ring-1 ring-inset transition-all cursor-pointer',
                          isSelected
                            ? STAGE_COLORS[stage]
                            : 'bg-white text-[#575752] ring-[#E4E4DF] hover:bg-[#F4F4F1]'
                        )}
                      >
                        {stage}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={analyzingAi}
                    onClick={() => void handleAnalyzeWithAi()}
                    title="Auto-tag reply sentiment & detect follow-up snooze date"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[#EFF5FF] text-[#0B5CD5] ring-1 ring-inset ring-[#C9DCFD] hover:bg-[#DCE9FF] disabled:opacity-50 cursor-pointer ml-1"
                  >
                    {analyzingAi ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                    Auto-tag
                  </button>
                  <button
                    type="button"
                    disabled={summarizing}
                    onClick={() => void handleSummarizeThread()}
                    title="Generate 2-bullet thread summary"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-white text-[#575752] ring-1 ring-inset ring-[#E4E4DF] hover:bg-[#F4F4F1] disabled:opacity-50 cursor-pointer"
                  >
                    {summarizing ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileText className="h-3 w-3" />}
                    Recap
                  </button>
                </div>
              </div>

              {/* AI 2-Bullet Recap Banner */}
              {recap && (
                <div className="px-6 py-3 bg-[#EFF5FF]/70 border-b border-[#C9DCFD] flex items-start justify-between gap-3 shrink-0">
                  <div className="space-y-1 text-[12.5px] text-[#141413]">
                    <p className="font-semibold text-[#0B5CD5] inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI Thread Recap
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-[#575752]">
                      {recap.bullets.map((b, i) => <li key={i}>{b}</li>)}
                    </ul>
                    {recap.next_step && (
                      <p className="text-[12px] font-medium text-[#141413] pt-0.5">
                        Suggested next step: {recap.next_step}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRecap(null)}
                    className="p-1 text-[#575752] hover:text-[#141413] cursor-pointer"
                    aria-label="Close recap"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Messages Stream */}
              <div className="flex-1 min-h-0 overflow-y-auto">
                {loadingMessages ? (
                  <MessageSkeleton />
                ) : sortedMessages.length === 0 ? (
                  <div className="h-full flex items-center justify-center">
                    <p className="text-[13.5px] text-[#8C8C85]">No messages yet in this thread</p>
                  </div>
                ) : (
                  <div className="px-7 py-5 space-y-2">
                    {messageGroups.map(group => (
                      <div key={group.date}>
                        <DateSeparator dateStr={group.date} />
                        <div className="space-y-3.5 mt-1">
                          {group.items.map(msg => {
                            const isOutbound =
                              msg.direction === 'outbound' || msg.sender_type === 'linkedin_account';
                            return (
                              <MessageBubble
                                key={msg.id}
                                msg={msg}
                                isOutbound={isOutbound}
                                senderName={activeConversation.lead.name}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Rich Composer */}
              <div className="p-4 bg-white border-t border-[#E4E4DF] shrink-0">
                <div className="rounded-[10px] border border-[#D4D4CE] bg-white overflow-hidden focus-within:border-[#0B5CD5] focus-within:ring-1 focus-within:ring-[#0B5CD5]">
                  <div className="relative flex items-center justify-between px-3.5 py-2 border-b border-[#EFEFEA] bg-[#F9F9F7]">
                    <div className="flex items-center gap-0.5">
                      {([
                        ['bold', Bold, 'Bold'],
                        ['italic', Italic, 'Italic'],
                        ['underline', Underline, 'Underline'],
                        ['insertUnorderedList', List, 'Bullet list'],
                        ['createLink', LinkIcon, 'Insert link'],
                      ] as const).map(([cmd, Icon, label]) => (
                        <button
                          key={cmd}
                          type="button"
                          onClick={() => runCmd(cmd)}
                          title={label}
                          className="p-1.5 rounded-[6px] text-[#575752] hover:text-[#141413] hover:bg-[#EAEAE5] transition-colors cursor-pointer"
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      ))}
                    </div>

                    <div className="relative flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDraftWithAi()}
                        disabled={draftingAi || !activeConversation}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[12px] font-medium bg-[#EFF5FF] border border-[#C9DCFD] text-[#0B5CD5] hover:bg-[#DCE9FF] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {draftingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                        Draft with AI
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowSnippets((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[12px] font-medium text-[#575752] hover:bg-[#EAEAE5] transition-colors cursor-pointer"
                      >
                        Snippets
                      </button>
                      {showSnippets && (
                        <div className="absolute right-0 bottom-full mb-1.5 w-72 bg-white rounded-[10px] border border-[#E4E4DF] shadow-xl p-1.5 z-20 space-y-0.5">
                          {REPLY_SNIPPETS.map((snippet) => (
                            <button
                              key={snippet.label}
                              type="button"
                              onClick={() => insertSnippet(snippet.body)}
                              className="w-full text-left px-3 py-2 rounded-[7px] hover:bg-[#F9F9F7] transition-colors cursor-pointer"
                            >
                              <p className="text-[12.5px] font-semibold text-[#141413]">{snippet.label}</p>
                              <p className="text-[11.5px] text-[#8C8C85] truncate mt-0.5">
                                {formatReplySnippet(snippet.body, activeConversation.lead.name)}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {drafts.length > 0 && (
                    <div className="px-3.5 py-2.5 border-b border-[#EFEFEA] bg-[#EFF5FF]/40 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11.5px] font-semibold text-[#0B5CD5]">
                          Choose a draft to edit before sending:
                        </span>
                        <button
                          type="button"
                          onClick={() => setDrafts([])}
                          className="text-[11px] text-[#575752] hover:text-[#141413] cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {drafts.map((d, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => applyAiDraft(d.body)}
                            className="text-left p-2.5 rounded-[7px] bg-white border border-[#C9DCFD] hover:border-[#0B5CD5] transition-colors cursor-pointer"
                          >
                            <p className="text-[11.5px] font-semibold text-[#141413] mb-0.5">{d.label}</p>
                            <p className="text-[12px] text-[#575752] line-clamp-2">{d.body}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="px-3.5 py-2.5">
                    <div
                      ref={editorRef}
                      contentEditable
                      onKeyDown={handleKeyDown}
                      className={cn(
                        'min-h-[68px] max-h-[140px] overflow-y-auto scrollbar-hide',
                        'text-[13.5px] text-[#141413] leading-relaxed',
                        'break-words [overflow-wrap:anywhere]',
                        'focus:outline-none',
                        'empty:before:content-[attr(data-placeholder)] empty:before:text-[#8C8C85] empty:before:pointer-events-none',
                      )}
                      suppressContentEditableWarning
                      data-placeholder="Write a reply… (⌘↵ to send)"
                    />
                  </div>

                  <div className="px-3.5 py-2 border-t border-[#F4F4F1] flex items-center justify-between">
                    <p className="text-[11.5px] text-[#8C8C85]">Press ⌘↵ to send</p>
                    <button
                      onClick={handleSend}
                      disabled={sending || !activeConversation}
                      className="inline-flex items-center gap-1.5 h-8 px-4 rounded-[7px] bg-[#0B5CD5] text-white text-[12.5px] font-medium hover:bg-[#094BB0] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      Send
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
