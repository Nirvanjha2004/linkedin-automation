import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { getStripeClient } from '@/lib/billing/stripe';

// DELETE /api/account — GDPR self-serve account deletion
export async function DELETE() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const admin = createAdminClient();

    // 1. Cancel any active Stripe subscription so the user isn't billed after deletion
    const { data: sub } = await admin
      .from('user_subscriptions')
      .select('stripe_subscription_id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (sub?.stripe_subscription_id && process.env.STRIPE_SECRET_KEY) {
      try {
        const stripe = getStripeClient();
        await stripe.subscriptions.cancel(sub.stripe_subscription_id);
      } catch (stripeErr) {
        console.error('[account-delete] Stripe cancel error:', stripeErr);
      }
    }

    // 2. Delete user-scoped records (cascade handles child tables)
    await admin.from('messages').delete().eq('user_id', user.id);
    await admin.from('conversations').delete().eq('user_id', user.id);
    await admin.from('campaigns').delete().eq('user_id', user.id);
    await admin.from('linkedin_accounts').delete().eq('user_id', user.id);
    await admin.from('user_subscriptions').delete().eq('user_id', user.id);

    // 3. Delete Supabase Auth user
    const { error: deleteUserError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteUserError) {
      throw deleteUserError;
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error('[account-delete] Error:', err);
    return NextResponse.json({ error: 'Failed to delete account' }, { status: 500 });
  }
}
