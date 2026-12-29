'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { Lead } from '@/types';
import { StatusBadge } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils';
import {
  X, ExternalLink, MapPin, Building2, Briefcase,
  Tag, FileText, Plus, Loader2,
} from 'lucide-react';

const PRESET_TAGS = [
  { label: 'Hot lead',       color: 'bg-[#FEF3F2] text-[#B42318] ring-[#FECDCA]' },
  { label: 'Warm lead',      color: 'bg-[#FFFAEB] text-[#B54708] ring-[#FEDF89]' },
  { label: 'Not interested', color: 'bg-[#F4F4F1] text-[#575752] ring-[#E4E4DF]' },
  { label: 'Follow up',      color: 'bg-[#EFF5FF] text-[#0B5CD5] ring-[#C9DCFD]' },
  { label: 'Wrong person',   color: 'bg-[#FEF3F2] text-[#B42318] ring-[#FECDCA]' },
  { label: 'Referred',       color: 'bg-[#EFF5FF] text-[#0B5CD5] ring-[#C9DCFD]' },
  { label: 'Converted',      color: 'bg-[#ECFDF3] text-[#157F4B] ring-[#ABEFC6]' },
];

function tagColor(label: string): string {
  const preset = PRESET_TAGS.find(p => p.label === label);
  if (preset) return preset.color;
  const COLORS = [
    'bg-[#EFF5FF] text-[#0B5CD5] ring-[#C9DCFD]',
    'bg-[#ECFDF3] text-[#157F4B] ring-[#ABEFC6]',
    'bg-[#FFFAEB] text-[#B54708] ring-[#FEDF89]',
    'bg-[#F4F4F1] text-[#141413] ring-[#D4D4CE]',
  ];
  let hash = 0;
  for (let i = 0; i < label.length; i++) hash = label.charCodeAt(i) + ((hash << 5) - hash);
  return COLORS[Math.abs(hash) % COLORS.length];
}

function TagPill({ label, onRemove }: { label: string; onRemove?: () => void }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-medium ring-1 ring-inset',
      tagColor(label),
    )}>
      {label}
      {onRemove && (
        <button
          onClick={onRemove}
          className="ml-0.5 opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
          aria-label={`Remove tag ${label}`}
        >
          <X className="h-2.5 w-2.5" />
        </button>
      )}
    </span>
  );
}

interface LeadDrawerProps {
  lead: Lead | null;
  onClose: () => void;
  onUpdate: (updated: Pick<Lead, 'id' | 'notes' | 'tags'>) => void;
}

export default function LeadDrawer({ lead, onClose, onUpdate }: LeadDrawerProps) {
  const [notes, setNotes]             = useState('');
  const [tags, setTags]               = useState<string[]>([]);
  const [tagInput, setTagInput]       = useState('');
  const [saving, setSaving]           = useState(false);
  const [dirty, setDirty]             = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const presetsRef  = useRef<HTMLDivElement>(null);
  const saveTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!lead) return;
    setNotes(lead.notes ?? '');
    setTags(lead.tags ?? []);
    setDirty(false);
    setTagInput('');
  }, [lead?.id]);

  useEffect(() => {
    if (!showPresets) return;
    const handler = (e: MouseEvent) => {
      if (presetsRef.current && !presetsRef.current.contains(e.target as Node)) {
        setShowPresets(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showPresets]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const save = useCallback(async (nextNotes: string, nextTags: string[]) => {
    if (!lead) return;
    setSaving(true);
    try {
      await axios.patch(`/api/leads/${lead.id}`, { notes: nextNotes, tags: nextTags });
      onUpdate({ id: lead.id, notes: nextNotes, tags: nextTags });
      setDirty(false);
    } catch { /* ignore */ }
    finally { setSaving(false); }
  }, [lead, onUpdate]);

  const handleNotesChange = (value: string) => {
    setNotes(value);
    setDirty(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => save(value, tags), 800);
  };

  const addTag = (label: string) => {
    const trimmed = label.trim();
    if (!trimmed || tags.includes(trimmed)) return;
    const next = [...tags, trimmed];
    setTags(next);
    setTagInput('');
    setShowPresets(false);
    save(notes, next);
  };

  const removeTag = (label: string) => {
    const next = tags.filter(t => t !== label);
    setTags(next);
    save(notes, next);
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(tagInput);
    } else if (e.key === 'Backspace' && !tagInput && tags.length) {
      removeTag(tags[tags.length - 1]);
    }
  };

  const availablePresets = PRESET_TAGS.filter(p => !tags.includes(p.label));

  if (!lead) return null;

  const name = lead.full_name || `${lead.first_name ?? ''} ${lead.last_name ?? ''}`.trim() || '—';

  return (
    <>
      <div
        className="fixed inset-0 bg-black/20 z-40 transition-opacity"
        onClick={onClose}
      />

      <aside className="fixed right-0 top-0 h-full w-full max-w-md bg-white border-l border-[#E4E4DF] shadow-2xl z-50 flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-[#E4E4DF] shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            {lead.profile_pic_url ? (
              <img
                src={`/api/proxy/image?url=${encodeURIComponent(lead.profile_pic_url)}`}
                alt={name}
                className="h-11 w-11 rounded-full object-cover shrink-0 border border-[#E4E4DF]"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            ) : (
              <div className="h-11 w-11 rounded-full bg-[#EFF5FF] text-[#0B5CD5] border border-[#C9DCFD] text-[14px] font-semibold shrink-0 flex items-center justify-center">
                {name[0]?.toUpperCase() ?? '?'}
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <p className="text-[16px] font-semibold text-[#141413] truncate">{name}</p>
              <StatusBadge status={lead.status} />
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            <a
              href={lead.linkedin_url}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[7px] border border-[#E4E4DF] text-[12px] font-medium text-[#141413] hover:bg-[#F9F9F7] transition-colors no-underline"
              title="Open LinkedIn profile"
            >
              LinkedIn <ExternalLink className="h-3.5 w-3.5 text-[#787872]" />
            </a>
            <button
              onClick={onClose}
              className="h-8 w-8 flex items-center justify-center rounded-[7px] text-[#8C8C85] hover:text-[#141413] hover:bg-[#F4F4F1] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Full-Height Body (Notes stretches cleanly to bottom so zero empty space) */}
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
          {/* Profile Metadata */}
          {(lead.headline || lead.company || lead.title || lead.location) && (
            <div className="px-6 py-4 border-b border-[#E4E4DF] bg-[#F9F9F7] space-y-2.5 shrink-0">
              {lead.headline && (
                <p className="text-[13px] text-[#575752] leading-relaxed">{lead.headline}</p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {lead.company && (
                  <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#141413]">
                    <Building2 className="h-3.5 w-3.5 text-[#8C8C85] shrink-0" />
                    {lead.company}
                  </span>
                )}
                {lead.title && (
                  <span className="flex items-center gap-1.5 text-[12.5px] text-[#575752]">
                    <Briefcase className="h-3.5 w-3.5 text-[#8C8C85] shrink-0" />
                    {lead.title}
                  </span>
                )}
                {lead.location && (
                  <span className="flex items-center gap-1.5 text-[12.5px] text-[#575752]">
                    <MapPin className="h-3.5 w-3.5 text-[#8C8C85] shrink-0" />
                    {lead.location}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Tags */}
          <div className="px-6 py-5 border-b border-[#E4E4DF] shrink-0">
            <div className="flex items-center gap-2 mb-3">
              <Tag className="h-3.5 w-3.5 text-[#8C8C85]" />
              <p className="text-[12.5px] font-semibold text-[#141413]">Tags</p>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-3">
              {tags.map(t => (
                <TagPill key={t} label={t} onRemove={() => removeTag(t)} />
              ))}
              {tags.length === 0 && (
                <p className="text-[12.5px] text-[#8C8C85]">No tags applied</p>
              )}
            </div>

            <div className="relative" ref={presetsRef}>
              <div className="flex items-center gap-2">
                <input
                  ref={tagInputRef}
                  type="text"
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={handleTagKeyDown}
                  onFocus={() => setShowPresets(true)}
                  placeholder="Add or pick a tag…"
                  className="flex-1 h-9 px-3 rounded-[7px] border border-[#E4E4DF] text-[13px] text-[#141413] bg-white placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5]"
                />
                <button
                  onClick={() => addTag(tagInput)}
                  disabled={!tagInput.trim()}
                  className="h-9 px-3.5 rounded-[7px] bg-[#0B5CD5] text-white text-[12.5px] font-medium hover:bg-[#094BB0] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              {showPresets && availablePresets.length > 0 && (
                <div className="absolute left-0 top-full mt-1 w-full bg-white rounded-[10px] border border-[#E4E4DF] shadow-lg z-10 py-1.5 overflow-hidden">
                  <p className="px-3 py-1 text-[11px] font-medium text-[#8C8C85]">
                    Suggested tags
                  </p>
                  {availablePresets
                    .filter(p => !tagInput || p.label.toLowerCase().includes(tagInput.toLowerCase()))
                    .map(p => (
                      <button
                        key={p.label}
                        onMouseDown={(e) => { e.preventDefault(); addTag(p.label); }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F9F9F7] transition-colors cursor-pointer"
                      >
                        <TagPill label={p.label} />
                      </button>
                    ))
                  }
                </div>
              )}
            </div>
          </div>

          {/* Notes — flex-1 fills entire remaining drawer height cleanly */}
          <div className="px-6 py-5 flex-1 flex flex-col min-h-[220px]">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-[#8C8C85]" />
                <p className="text-[12.5px] font-semibold text-[#141413]">Notes</p>
              </div>
              {saving && (
                <span className="flex items-center gap-1 text-[11.5px] text-[#8C8C85]">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving…
                </span>
              )}
              {!saving && !dirty && notes && (
                <span className="text-[11.5px] text-[#157F4B] font-medium">Saved ✓</span>
              )}
            </div>
            <textarea
              value={notes}
              onChange={e => handleNotesChange(e.target.value)}
              placeholder="Write call notes, referral context, or follow-up reminders…"
              className="flex-1 w-full p-3.5 rounded-[8px] border border-[#E4E4DF] text-[13.5px] text-[#141413] bg-[#F9F9F7] focus:bg-white resize-none placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] leading-relaxed transition-colors"
            />
          </div>
        </div>
      </aside>
    </>
  );
}
