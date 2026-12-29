import { describe, expect, it } from 'vitest';
import { parseJsonFromAi, resolveAiConfig } from './provider';

describe('AI provider helpers', () => {
  it('detects provider from user BYOK key prefix', () => {
    expect(resolveAiConfig({ userApiKey: 'sk-ant-test123' }).provider).toBe('anthropic');
    expect(resolveAiConfig({ userApiKey: 'sk-proj-test123' }).provider).toBe('openai');
    expect(resolveAiConfig({ userApiKey: 'AIzaSyTestKey' }).provider).toBe('gemini');
  });

  it('parses JSON wrapped in markdown fences', () => {
    const parsed = parseJsonFromAi<{ score: number }>('```json\n{"score": 88}\n```');
    expect(parsed).toEqual({ score: 88 });
  });

  it('returns null for unparseable text', () => {
    expect(parseJsonFromAi('not json at all')).toBeNull();
  });
});
