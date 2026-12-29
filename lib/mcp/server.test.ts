import { describe, expect, it } from 'vitest';
import {
  generateMcpApiKey,
  handleMcpRpc,
  hashMcpApiKey,
  MCP_TOOLS,
  parseJsonRpcRequest,
} from './server';

describe('MCP connector server helpers', () => {
  it('generates prefixed API keys and deterministic SHA-256 hashes', () => {
    const key = generateMcpApiKey();
    expect(key.plaintext.startsWith('oiq_')).toBe(true);
    expect(key.hash).toBe(hashMcpApiKey(key.plaintext));
    expect(key.prefix).toContain('oiq_');
  });

  it('validates JSON-RPC 2.0 envelopes and lists all OutreachIQ tools', async () => {
    const req = parseJsonRpcRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    expect(req).not.toBeNull();

    const resp = await handleMcpRpc({}, 'user-1', req!);
    expect('result' in resp && resp.result).toBeTruthy();
    const tools = (resp as { result: { tools: readonly unknown[] } }).result.tools;
    expect(tools.length).toBe(MCP_TOOLS.length);
  });

  it('returns method-not-found for unsupported RPC methods', async () => {
    const resp = await handleMcpRpc({}, 'user-1', {
      jsonrpc: '2.0',
      id: 2,
      method: 'unknown/method',
    });
    expect((resp as { error?: { code: number } }).error?.code).toBe(-32601);
  });
});
