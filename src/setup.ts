import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import chalk from 'chalk';

const CLAUDE_DIR = join(homedir(), '.claude');
const SETTINGS_PATH = join(CLAUDE_DIR, 'settings.json');

const TELEMETRY_ENV: Record<string, string> = {
  CLAUDE_CODE_ENABLE_TELEMETRY: '1',
  OTEL_METRICS_EXPORTER: 'otlp',
  OTEL_LOGS_EXPORTER: 'otlp',
  OTEL_EXPORTER_OTLP_PROTOCOL: 'http/json',
  OTEL_EXPORTER_OTLP_ENDPOINT: 'http://localhost:4318',
};

interface ClaudeSettings {
  env?: Record<string, string>;
  statusLine?: {
    type: string;
    command: string;
    padding?: number;
  };
  [key: string]: unknown;
}

function readSettings(): ClaudeSettings {
  try {
    const raw = readFileSync(SETTINGS_PATH, 'utf-8');
    return JSON.parse(raw) as ClaudeSettings;
  } catch {
    return {};
  }
}

function writeSettings(settings: ClaudeSettings): void {
  mkdirSync(CLAUDE_DIR, { recursive: true });
  writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2) + '\n');
}

export function runSetup(opts: { port?: string; statusline?: boolean }): void {
  const port = opts.port ?? '4318';
  const enableStatusline = opts.statusline !== false;
  const settings = readSettings();

  // Merge env vars (preserve existing user env)
  const env = settings.env ?? {};
  const endpoint = `http://localhost:${port}`;
  env.CLAUDE_CODE_ENABLE_TELEMETRY = TELEMETRY_ENV.CLAUDE_CODE_ENABLE_TELEMETRY;
  env.OTEL_METRICS_EXPORTER = TELEMETRY_ENV.OTEL_METRICS_EXPORTER;
  env.OTEL_LOGS_EXPORTER = TELEMETRY_ENV.OTEL_LOGS_EXPORTER;
  env.OTEL_EXPORTER_OTLP_PROTOCOL = TELEMETRY_ENV.OTEL_EXPORTER_OTLP_PROTOCOL;
  env.OTEL_EXPORTER_OTLP_ENDPOINT = endpoint;
  settings.env = env;

  // Configure statusline
  if (enableStatusline) {
    settings.statusLine = {
      type: 'command',
      command: 'claude-code-meter statusline',
    };
  }

  writeSettings(settings);

  console.log(chalk.green('\n  claude-code-meter configured.\n'));
  console.log(`  ${chalk.dim('Settings written to:')} ${SETTINGS_PATH}`);
  console.log();
  console.log(chalk.dim('  Added to env:'));
  for (const [k, v] of Object.entries(TELEMETRY_ENV)) {
    const val = k === 'OTEL_EXPORTER_OTLP_ENDPOINT' ? endpoint : v;
    console.log(`    ${chalk.white(k)}=${val}`);
  }
  if (enableStatusline) {
    console.log();
    console.log(chalk.dim('  Statusline:') + ' claude-code-meter statusline');
  }
  console.log();
  console.log(chalk.dim('  Every') + ' claude ' + chalk.dim('invocation will now export telemetry to the meter.'));
  console.log(chalk.dim('  Start the dashboard with:') + ' claude-code-meter');
  console.log(chalk.dim('  Undo with:') + ' claude-code-meter unsetup');
  console.log();
}

export function runUnsetup(): void {
  const settings = readSettings();
  let changed = false;

  // Remove telemetry env vars
  if (settings.env) {
    for (const key of Object.keys(TELEMETRY_ENV)) {
      if (key in settings.env) {
        delete settings.env[key];
        changed = true;
      }
    }
    if (Object.keys(settings.env).length === 0) {
      delete settings.env;
    }
  }

  // Remove statusline if it points to us
  if (settings.statusLine?.command?.includes('claude-code-meter')) {
    delete settings.statusLine;
    changed = true;
  }

  if (!changed) {
    console.log(chalk.yellow('\n  Nothing to remove — claude-code-meter is not configured.\n'));
    return;
  }

  writeSettings(settings);

  console.log(chalk.green('\n  claude-code-meter configuration removed.\n'));
  console.log(`  ${chalk.dim('Updated:')} ${SETTINGS_PATH}`);
  console.log(chalk.dim('  Telemetry env vars and statusline removed.'));
  console.log();
}

export function runStatus(): void {
  const settings = readSettings();
  const env = settings.env ?? {};

  const hasEnv = Object.keys(TELEMETRY_ENV).every(k => k in env);
  const hasStatusline = settings.statusLine?.command?.includes('claude-code-meter') ?? false;

  console.log(chalk.bold.cyan('\n  claude-code-meter status\n'));

  if (hasEnv) {
    console.log(`  ${chalk.green('+')} Telemetry env vars configured`);
    const endpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT ?? 'http://localhost:4318';
    console.log(`    ${chalk.dim('Endpoint:')} ${endpoint}`);
  } else {
    console.log(`  ${chalk.red('-')} Telemetry env vars not configured`);
  }

  if (hasStatusline) {
    console.log(`  ${chalk.green('+')} Statusline configured`);
  } else {
    console.log(`  ${chalk.red('-')} Statusline not configured`);
  }

  if (!hasEnv) {
    console.log();
    console.log(chalk.dim('  Run `claude-code-meter setup` to configure.'));
  }

  console.log();
}
