import Stripe from 'stripe';
import { PAID_PLAN_PRICING } from './constants';

let stripeClient: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: '2026-02-25.clover',
    });
  }
  return stripeClient;
}

/**
 * Computes the Stripe subscription quantity for a paid plan based on peak_accounts.
 * Minimum quantity is 1; extra accounts beyond BASE_ACCOUNTS_INCLUDED scale linearly.
 */
export function calculateStripeBillableQuantity(peakAccounts: number): number {
  const extra = Math.max(0, peakAccounts - PAID_PLAN_PRICING.BASE_ACCOUNTS_INCLUDED);
  return Math.max(1, extra);
}

/**
 * Syncs a paid user's Stripe subscription item quantity to match their peak_accounts.
 * Best-effort: logs and skips if Stripe is not configured.
 */
export async function syncStripeSubscriptionQuantity(
  stripeSubscriptionId: string | null | undefined,
  peakAccounts: number
): Promise<void> {
  if (!stripeSubscriptionId || !process.env.STRIPE_SECRET_KEY) return;

  const stripe = getStripeClient();
  const sub = await stripe.subscriptions.retrieve(stripeSubscriptionId);
  const item = sub.items.data[0];
  if (!item) return;

  const desiredQuantity = calculateStripeBillableQuantity(peakAccounts);
  if (item.quantity === desiredQuantity) return;

  await stripe.subscriptions.update(stripeSubscriptionId, {
    items: [{ id: item.id, quantity: desiredQuantity }],
    proration_behavior: 'create_prorations',
  });
}
