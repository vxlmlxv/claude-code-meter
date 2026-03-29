import { formatTokens, formatCost } from './format.js';

interface StatusLineInput {
  model?: { id?: string; display_name?: string };
  cost?: {
    total_cost_usd?: number;
    total_duration_ms?: number;
    total_lines_added?: number;
    total_lines_removed?: number;
  };
  context_window?: {
    total_input_tokens?: number;
    total_output_tokens?: number;
    context_window_size?: number;
    used_percentage?: number;
    remaining_percentage?: number;
    current_usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_creation_input_tokens?: number;
      cache_read_input_tokens?: number;
    };
  };
  session_id?: string;
}

export function renderStatusLine(input: StatusLineInput): string {
  const ctx = input.context_window;
  const cost = input.cost?.total_cost_usd ?? 0;

  const parts: string[] = [];

  const totalIn = ctx?.total_input_tokens ?? 0;
  const totalOut = ctx?.total_output_tokens ?? 0;
  parts.push(`\x1b[2min:\x1b[0m${formatTokens(totalIn)}`);
  parts.push(`\x1b[2mout:\x1b[0m${formatTokens(totalOut)}`);

  const cacheRead = ctx?.current_usage?.cache_read_input_tokens ?? 0;
  if (cacheRead > 0) {
    parts.push(`\x1b[2mcache:\x1b[0m${formatTokens(cacheRead)}`);
  }

  if (cost > 0) {
    parts.push(`\x1b[32m${formatCost(cost)}\x1b[0m`);
  }

  return parts.join('  ');
}

export async function runStatusLine(): Promise<void> {
  const chunks: Buffer[] = [];

  const input = await new Promise<string>((resolve) => {
    process.stdin.on('data', (chunk) => chunks.push(chunk));
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
  });

  try {
    const data = JSON.parse(input) as StatusLineInput;
    process.stdout.write(renderStatusLine(data));
  } catch {
    process.stdout.write('\x1b[2mno data\x1b[0m');
  }
}
