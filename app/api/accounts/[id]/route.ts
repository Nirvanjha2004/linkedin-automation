import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { updateAccountCounters } from '@/lib/billing/entitlement';

// DELETE /api/accounts/:id
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: deleted, error } = await supabase
      .from('linkedin_accounts')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)
      .select('id');

    if (error) throw error;
    if (!deleted?.length) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    // Decrement current_accounts (peak is never reduced — anti-abuse)
    await updateAccountCounters(user.id, -1);

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH /api/accounts/:id
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const allowedFields: Record<string, unknown> = {};
    if ('name' in body) allowedFields.name = body.name;
    if ('is_active' in body) allowedFields.is_active = Boolean(body.is_active);
    if ('email' in body) allowedFields.email = body.email;
    if ('profile_url' in body) allowedFields.profile_url = body.profile_url;

    if (!Object.keys(allowedFields).length) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const { data: account, error } = await supabase
      .from('linkedin_accounts')
      .update(allowedFields)
      .eq('id', id)
      .eq('user_id', user.id)
      .select('id, user_id, name, email, profile_url, vanity_name, is_active, created_at, updated_at')
      .single();

    if (error) throw error;
    return NextResponse.json({ account });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
