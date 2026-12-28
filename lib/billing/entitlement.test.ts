import { describe, it, expect } from 'vitest';
import { calculateStripeBillableQuantity } from '@/lib/billing/stripe';

describe('lib/billing/stripe (metering quantity)', () => {
  it('returns minimum quantity of 1 when within or at base accounts', () => {
    expect(calculateStripeBillableQuantity(0)).toBe(1);
    expect(calculateStripeBillableQuantity(1)).toBe(1);
    expect(calculateStripeBillableQuantity(2)).toBe(1);
  });

  it('scales quantity linearly for extra accounts beyond base included', () => {
    expect(calculateStripeBillableQuantity(3)).toBe(2);
    expect(calculateStripeBillableQuantity(5)).toBe(4);
  });
});
