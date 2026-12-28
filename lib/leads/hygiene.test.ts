import { describe, it, expect } from 'vitest';
import { canonicalizeLinkedInUrl, isBlacklistedLead, filterLeadsForImport } from '@/lib/leads/hygiene';

describe('lib/leads/hygiene (blacklist & cross-campaign dedupe)', () => {
  it('canonicalizes LinkedIn URLs regardless of protocol, www, case, trailing slash, or query params', () => {
    expect(canonicalizeLinkedInUrl('https://www.linkedin.com/in/Alice-Chen/?trk=abc')).toBe(
      'linkedin.com/in/alice-chen'
    );
    expect(canonicalizeLinkedInUrl('http://linkedin.com/in/alice-chen/')).toBe(
      'linkedin.com/in/alice-chen'
    );
    expect(canonicalizeLinkedInUrl('linkedin.com/in/ALICE-CHEN#about')).toBe(
      'linkedin.com/in/alice-chen'
    );
  });

  it('matches leads against linkedin_url, company, and email domain blacklist entries', () => {
    const blacklist = [
      { entry_type: 'linkedin_url' as const, value: 'https://www.linkedin.com/in/blocked-user/' },
      { entry_type: 'company' as const, value: 'Competitor Inc' },
      { entry_type: 'domain' as const, value: 'rival.io' },
    ];

    expect(isBlacklistedLead({ linkedin_url: 'http://linkedin.com/in/BLOCKED-USER' }, blacklist)).toBe(true);
    expect(isBlacklistedLead({ linkedin_url: 'https://linkedin.com/in/ok', company: 'competitor inc' }, blacklist)).toBe(true);
    expect(isBlacklistedLead({ linkedin_url: 'https://linkedin.com/in/ok', email: 'ceo@rival.io' }, blacklist)).toBe(true);
    expect(isBlacklistedLead({ linkedin_url: 'https://linkedin.com/in/clean', company: 'Acme', email: 'hi@acme.com' }, blacklist)).toBe(false);
  });

  it('deduplicates across campaigns and within the same CSV batch, and filters blacklisted leads', () => {
    const incoming = [
      { linkedin_url: 'https://www.linkedin.com/in/existing-user/' },
      { linkedin_url: 'https://linkedin.com/in/new-lead/' },
      { linkedin_url: 'http://www.linkedin.com/in/NEW-LEAD?ref=1' }, // duplicate within same CSV
      { linkedin_url: 'https://linkedin.com/in/blocked-lead/', company: 'Rival Corp' },
    ];

    const result = filterLeadsForImport(
      incoming,
      ['https://linkedin.com/in/existing-user'],
      [{ entry_type: 'company', value: 'rival corp' }]
    );

    expect(result.accepted).toHaveLength(1);
    expect(result.accepted[0].linkedin_url).toBe('https://linkedin.com/in/new-lead/');
    expect(result.duplicates).toBe(2);
    expect(result.blacklisted).toBe(1);
  });
});
