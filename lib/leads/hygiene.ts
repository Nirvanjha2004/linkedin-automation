export type BlacklistEntryType = 'linkedin_url' | 'company' | 'domain';

export interface BlacklistEntry {
  id?: string;
  entry_type: BlacklistEntryType;
  value: string;
  reason?: string | null;
}

/**
 * Canonicalizes a LinkedIn profile URL for reliable deduplication and matching.
 * "https://www.linkedin.com/in/Alice-Chen/?trk=123" -> "linkedin.com/in/alice-chen"
 */
export function canonicalizeLinkedInUrl(url: string): string {
  if (!url) return '';
  const cleaned = url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[?#]/)[0]
    .replace(/\/+$/, '');
  return cleaned;
}

/**
 * Checks whether a lead matches any entry in the user's global Do-Not-Contact blacklist.
 */
export function isBlacklistedLead(
  lead: { linkedin_url: string; company?: string | null; email?: string | null },
  blacklist: BlacklistEntry[]
): boolean {
  if (!blacklist.length) return false;

  const canonicalUrl = canonicalizeLinkedInUrl(lead.linkedin_url);
  const leadCompany = (lead.company ?? '').trim().toLowerCase();
  const leadDomain = (lead.email ?? '').split('@')[1]?.trim().toLowerCase() ?? '';

  for (const entry of blacklist) {
    const val = entry.value.trim().toLowerCase();
    if (!val) continue;

    if (entry.entry_type === 'linkedin_url') {
      if (canonicalUrl && canonicalUrl === canonicalizeLinkedInUrl(val)) return true;
    } else if (entry.entry_type === 'company') {
      if (leadCompany && leadCompany === val) return true;
    } else if (entry.entry_type === 'domain') {
      const normalizedDomain = val.replace(/^@/, '');
      if (leadDomain && leadDomain === normalizedDomain) return true;
    }
  }

  return false;
}

/**
 * Filters a batch of incoming leads against:
 *  1. Global Do-Not-Contact blacklist
 *  2. Existing leads across ALL of the user's campaigns (cross-campaign dedupe)
 *  3. Duplicates within the incoming batch itself
 */
export function filterLeadsForImport<
  T extends { linkedin_url: string; company?: string | null; email?: string | null }
>(
  incoming: T[],
  existingUrls: string[],
  blacklist: BlacklistEntry[]
): { accepted: T[]; duplicates: number; blacklisted: number } {
  const seen = new Set(existingUrls.map(canonicalizeLinkedInUrl).filter(Boolean));
  const accepted: T[] = [];
  let duplicates = 0;
  let blacklisted = 0;

  for (const lead of incoming) {
    if (isBlacklistedLead(lead, blacklist)) {
      blacklisted++;
      continue;
    }

    const canonical = canonicalizeLinkedInUrl(lead.linkedin_url);
    if (!canonical || seen.has(canonical)) {
      duplicates++;
      continue;
    }

    seen.add(canonical);
    accepted.push(lead);
  }

  return { accepted, duplicates, blacklisted };
}
