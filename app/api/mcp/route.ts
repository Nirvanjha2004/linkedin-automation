import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import {
  MCP_TOOLS,
  handleMcpRpc,
  hashMcpApiKey,
  parseJsonRpcRequest,
} from '@/lib/mcp/server';

function extractApiKey(request: NextRequest): string | null {
  const auth = request.headers.get('authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim() || null;
  }
  const alt = request.headers.get('x-api-key');
  return alt?.trim() || null;
}

// GET /api/mcp — Server discovery & tool catalog
export async function GET() {
  return NextResponse.json({
    name: 'outreachiq-mcp',
    version: '1.0.0',
    protocolVersion: '2024-11-05',
    description: 'OutreachIQ MCP connector for Claude, ChatGPT, and custom AI agents.',
    auth: 'Pass Authorization: Bearer oiq_<token> (or x-api-key header) via POST JSON-RPC 2.0.',
    tools: MCP_TOOLS,
  });
}

// POST /api/mcp — Authenticated JSON-RPC 2.0 endpoint
export async function POST(request: NextRequest) {
  try {
    const token = extractApiKey(request);
    if (!token || !token.startsWith('oiq_')) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Unauthorized: missing or invalid oiq_ API key' } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const rpcReq = parseJsonRpcRequest(body);
    if (!rpcReq) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' } },
        { status: 400 }
      );
    }

    const keyHash = hashMcpApiKey(token);
    const admin = createAdminClient();
    const { data: keyRow, error: keyErr } = await admin
      .from('mcp_api_keys')
      .select('id, user_id')
      .eq('key_hash', keyHash)
      .maybeSingle();

    if (keyErr || !keyRow) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: rpcReq.id ?? null, error: { code: -32001, message: 'Invalid or revoked API key' } },
        { status: 401 }
      );
    }

    // Best-effort update last_used_at without blocking response
    void admin
      .from('mcp_api_keys')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', keyRow.id);

    const response = await handleMcpRpc(admin, keyRow.user_id, rpcReq);
    return NextResponse.json(response);
  } catch (err: unknown) {
    console.error('[api/mcp] POST error:', err);
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Internal server error' } },
      { status: 500 }
    );
  }
}
