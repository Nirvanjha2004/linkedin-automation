import { decryptSecret } from '@/lib/crypto';
import {
  resolveAiConfig,
  type AiProviderPreference,
  type AiRuntimeConfig,
  type AiTone,
} from '@/lib/ai/provider';

export interface UserAiContext {
  icpDescription: string;
  offerContext: string;
  defaultTone: AiTone;
  preferredProvider: AiProviderPreference;
  hasCustomKey: boolean;
  runtimeConfig: AiRuntimeConfig;
}

/**
 * Loads the user's AI settings from Supabase and resolves the runtime LLM config.
 * Gracefully degrades to env-only config if the migration table isn't applied yet.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadUserAiContext(supabase: any, userId: string): Promise<UserAiContext> {
  let icpDescription = '';
  let offerContext = '';
  let defaultTone: AiTone = 'founder';
  let preferredProvider: AiProviderPreference = 'auto';
  let userApiKey: string | null = null;

  try {
    const { data } = await supabase
      .from('ai_settings')
      .select('icp_description, offer_context, default_tone, provider, api_key_encrypted')
      .eq('user_id', userId)
      .maybeSingle();

    if (data) {
      icpDescription = data.icp_description ?? '';
      offerContext = data.offer_context ?? '';
      if (data.default_tone === 'casual' || data.default_tone === 'direct' || data.default_tone === 'founder') {
        defaultTone = data.default_tone;
      }
      if (
        data.provider === 'auto' ||
        data.provider === 'openai' ||
        data.provider === 'gemini' ||
        data.provider === 'anthropic'
      ) {
        preferredProvider = data.provider;
      }
      if (data.api_key_encrypted) {
        try {
          userApiKey = decryptSecret(data.api_key_encrypted);
        } catch {
          userApiKey = null;
        }
      }
    }
  } catch {
    // Migration may not be applied yet — continue with env defaults
  }

  return {
    icpDescription,
    offerContext,
    defaultTone,
    preferredProvider,
    hasCustomKey: Boolean(userApiKey),
    runtimeConfig: resolveAiConfig({ preferredProvider, userApiKey }),
  };
}
