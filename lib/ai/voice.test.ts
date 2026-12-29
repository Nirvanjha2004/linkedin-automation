import { describe, expect, it } from 'vitest';
import { generateVoiceNoteScriptWithAi } from './voice';

const noKeyConfig = { provider: null, apiKey: null, model: null };

describe('AI voice-note script generator', () => {
  it('generates a concise ~20-second spoken script mentioning lead name and company', async () => {
    const res = await generateVoiceNoteScriptWithAi(
      { first_name: 'Rohan', company: 'LinearPay', title: 'VP Eng' },
      { offerContext: 'automate multi-sender LinkedIn referrals safely' },
      noKeyConfig
    );

    expect(res.script).toContain('Rohan');
    expect(res.script).toContain('LinearPay');
    expect(res.estimated_seconds).toBeGreaterThanOrEqual(15);
    expect(res.estimated_seconds).toBeLessThanOrEqual(35);
    expect(res.word_count).toBeGreaterThan(30);
  });
});
