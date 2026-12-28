/**
 * Resolves Spintax blocks like "{Hi|Hey|Hello}" by picking one option per block.
 * Avoids touching double-brace variable placeholders like "{{first_name}}".
 */
export function resolveSpintax(
  input: string,
  randomFn: () => number = Math.random
): string {
  if (!input) return input;

  // Match single-brace blocks containing at least one '|' and not part of '{{...}}'
  return input.replace(/(?<!\{)\{([^{}]+?\|[^{}]+?)\}(?!\})/g, (_match, group: string) => {
    const options = group.split('|');
    const idx = Math.min(options.length - 1, Math.floor(randomFn() * options.length));
    return options[idx] ?? options[0] ?? '';
  });
}

/**
 * Personalizes a message template with Spintax, standard lead fields,
 * and arbitrary custom_fields ({{industry}}, {{icebreaker}}, etc.).
 */
export function personalizeMessage(
  template: string,
  lead: {
    first_name?: string | null;
    last_name?: string | null;
    full_name?: string | null;
    company?: string | null;
    title?: string | null;
    email?: string | null;
    custom_fields?: Record<string, string> | null;
  },
  randomFn: () => number = Math.random
): string {
  if (!template) return template;

  const name =
    lead.full_name ||
    [lead.first_name, lead.last_name].filter(Boolean).join(' ') ||
    'there';

  let output = resolveSpintax(template, randomFn)
    .replace(/\{\{first_name\}\}/gi, lead.first_name || name.split(' ')[0] || 'there')
    .replace(/\{\{last_name\}\}/gi, lead.last_name || '')
    .replace(/\{\{full_name\}\}/gi, name)
    .replace(/\{\{company\}\}/gi, lead.company || 'your company')
    .replace(/\{\{title\}\}/gi, lead.title || 'your role')
    .replace(/\{\{email\}\}/gi, lead.email || '');

  // Replace any remaining {{custom_field}} placeholders from lead.custom_fields
  const customMap = new Map<string, string>();
  for (const [k, v] of Object.entries(lead.custom_fields ?? {})) {
    customMap.set(k.toLowerCase(), v ?? '');
  }

  output = output.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_m, key: string) => {
    return customMap.get(key.toLowerCase()) ?? '';
  });

  return output;
}
