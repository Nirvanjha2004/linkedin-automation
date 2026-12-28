import { describe, it, expect } from 'vitest';
import { personalizeMessage, resolveSpintax } from '@/lib/scheduler/personalizer';

describe('lib/scheduler/personalizer (Spintax & custom fields)', () => {
  it('resolves spintax options deterministically when picker is supplied', () => {
    const template = '{Hi|Hey|Hello} there, {loved|enjoyed} your work!';
    expect(resolveSpintax(template, () => 0)).toBe('Hi there, loved your work!');
    expect(resolveSpintax(template, () => 0.99)).toBe('Hello there, enjoyed your work!');
  });

  it('replaces standard and custom_fields placeholders alongside spintax', () => {
    const result = personalizeMessage(
      '{Hi|Hey} {{first_name}} from {{company}} — saw your {{industry}} post about {{topic}}!',
      {
        first_name: 'Alice',
        company: 'Acme',
        custom_fields: {
          industry: 'FinTech',
          topic: 'AI agents',
        },
      },
      () => 0.99
    );

    expect(result).toBe('Hey Alice from Acme — saw your FinTech post about AI agents!');
  });

  it('leaves unknown custom placeholders empty rather than raw braces', () => {
    const result = personalizeMessage('Hi {{first_name}} {{missing_field}}', {
      first_name: 'Bob',
      custom_fields: {},
    });
    expect(result.trim()).toBe('Hi Bob');
  });
});
