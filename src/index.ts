import { Command } from 'commander';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { getDb, closeDb } from './db/connection.js';
import { initSchema } from './db/schema.js';
import { Store } from './db/store.js';
import { createOtlpReceiver } from './server/otlp-receiver.js';
import { Aggregator } from './aggregator/aggregator.js';
import { LiveDashboard } from './dashboard/live.js';
import { showHistory, showSession } from './dashboard/report.js';
import { runStatusLine } from './dashboard/statusline.js';
import { runSetup, runUnsetup, runStatus } from './setup.js';

const DEFAULT_DB = join(homedir(), '.claude-code-meter', 'data.db');
const DEFAULT_PORT = 4318;

const program = new Command();

program
  .name('claude-code-meter')
  .description('Real-time token usage dashboard for Claude Code')
  .version('0.1.0');

program
  .command('setup')
  .description('Configure Claude Code to export telemetry to the meter automatically')
  .option('-p, --port <port>', 'OTLP receiver port', String(DEFAULT_PORT))
  .option('--no-statusline', 'Skip statusline configuration')
  .action((opts) => {
    runSetup({ port: opts.port, statusline: opts.statusline });
  });

program
  .command('unsetup')
  .description('Remove telemetry configuration from Claude Code settings')
  .action(() => {
    runUnsetup();
  });

program
  .command('status')
  .description('Check if Claude Code is configured for telemetry export')
  .action(() => {
    runStatus();
  });

program
  .command('serve', { isDefault: true })
  .description('Start OTLP receiver and live dashboard')
  .option('-p, --port <port>', 'OTLP receiver port', String(DEFAULT_PORT))
  .option('-d, --db <path>', 'SQLite database path', DEFAULT_DB)
  .action(async (opts) => {
    const port = parseInt(opts.port, 10);
    const dbPath = opts.db;

    const db = getDb(dbPath);
    initSchema(db);
    const store = new Store(db);
    const aggregator = new Aggregator(store);
    const dashboard = new LiveDashboard(aggregator);

    const receiver = createOtlpReceiver(port, (events) => {
      aggregator.handleEvents(events);
    }, (msg) => {
      dashboard.addLog(msg);
    });

    await receiver.start();
    dashboard.showWaiting(port);

    // Graceful shutdown
    const shutdown = async () => {
      process.stdout.write('\n');
      await receiver.stop();
      closeDb();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  });

program
  .command('history')
  .description('Show recent session summaries')
  .option('-d, --db <path>', 'SQLite database path', DEFAULT_DB)
  .action((opts) => {
    const db = getDb(opts.db);
    initSchema(db);
    const store = new Store(db);
    showHistory(store);
    closeDb();
  });

program
  .command('session <id>')
  .description('Show detailed session view with per-prompt breakdown')
  .option('-d, --db <path>', 'SQLite database path', DEFAULT_DB)
  .action((id, opts) => {
    const db = getDb(opts.db);
    initSchema(db);
    const store = new Store(db);
    showSession(store, id);
    closeDb();
  });

program
  .command('export')
  .description('Export data as CSV or JSON')
  .option('--csv', 'Export as CSV')
  .option('--json', 'Export as JSON (default)')
  .option('--since <date>', 'Only export data since date (ISO 8601)')
  .option('-d, --db <path>', 'SQLite database path', DEFAULT_DB)
  .action((opts) => {
    const db = getDb(opts.db);
    initSchema(db);
    const store = new Store(db);

    const format = opts.csv ? 'csv' as const : 'json' as const;
    const since = opts.since ? new Date(opts.since).getTime() : undefined;

    const output = store.exportData({ format, since });
    process.stdout.write(output + '\n');
    closeDb();
  });

program
  .command('statusline')
  .description('Output a status line for Claude Code (reads JSON from stdin)')
  .action(async () => {
    await runStatusLine();
  });

program.parse();
