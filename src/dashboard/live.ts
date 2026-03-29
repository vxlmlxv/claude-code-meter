import chalk from 'chalk';
import Table from 'cli-table3';
import type { Aggregator } from '../aggregator/aggregator.js';
import type { LiveState } from '../types.js';
import { formatTokens, formatCost, formatDuration, truncateModel, formatTimestamp, truncateId } from './format.js';

const ENV_HINT = [
  'CLAUDE_CODE_ENABLE_TELEMETRY=1 \\',
  'OTEL_METRICS_EXPORTER=otlp \\',
  'OTEL_LOGS_EXPORTER=otlp \\',
  'OTEL_EXPORTER_OTLP_PROTOCOL=http/json \\',
  'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \\',
  'claude',
];

export class LiveDashboard {
  private state: LiveState | null = null;
  private logLines: string[] = [];
  private maxLogLines = 4;

  constructor(private aggregator: Aggregator) {
    this.aggregator.on('update', (state: LiveState) => {
      this.state = state;
      this.render();
    });

    process.stdout.on('resize', () => this.render());
  }

  addLog(msg: string): void {
    this.logLines.push(msg);
    if (this.logLines.length > this.maxLogLines) {
      this.logLines.shift();
    }
    this.render();
  }

  render(): void {
    const state = this.state;

    process.stdout.write('\x1b[2J\x1b[H');

    console.log(chalk.bold.cyan('  claude-code-meter') + chalk.dim('  ▸ Real-time token usage\n'));

    if (!state || !state.currentSessionId) {
      console.log(chalk.yellow('  Waiting for data...\n'));
      console.log(chalk.dim('  Start Claude Code with telemetry enabled:'));
      for (const line of ENV_HINT) {
        console.log(chalk.dim('  ' + line));
      }
      if (this.logLines.length > 0) {
        console.log();
        for (const line of this.logLines) {
          console.log(chalk.dim('  ' + line));
        }
      }
      return;
    }

    // Current prompt
    if (state.promptTotals) {
      const p = state.promptTotals;
      console.log(chalk.bold(' Current Prompt ') + chalk.dim(`(${truncateId(p.promptId)})`));
      const promptTable = new Table({
        chars: { top: '', 'top-mid': '', 'top-left': '', 'top-right': '', bottom: '', 'bottom-mid': '', 'bottom-left': '', 'bottom-right': '', left: '  ', 'left-mid': '', mid: '', 'mid-mid': '', right: '', 'right-mid': '', middle: '  ' },
        style: { 'padding-left': 0, 'padding-right': 1 },
      });
      promptTable.push(
        [chalk.dim('Input'), chalk.white(formatTokens(p.totalInputTokens)),
         chalk.dim('Output'), chalk.white(formatTokens(p.totalOutputTokens))],
        [chalk.dim('Cache Read'), chalk.white(formatTokens(p.totalCacheReadTokens)),
         chalk.dim('Cache Write'), chalk.white(formatTokens(p.totalCacheCreationTokens))],
        [chalk.dim('Cost'), chalk.green(formatCost(p.totalCostUsd)),
         chalk.dim('Requests'), chalk.white(String(p.requestCount))],
      );
      console.log(promptTable.toString());
      console.log();
    }

    // Session totals
    if (state.sessionTotals) {
      const s = state.sessionTotals;
      console.log(chalk.bold(' Session Totals ') + chalk.dim(`(${truncateId(s.sessionId)})`));
      const sessionTable = new Table({
        chars: { top: '', 'top-mid': '', 'top-left': '', 'top-right': '', bottom: '', 'bottom-mid': '', 'bottom-left': '', 'bottom-right': '', left: '  ', 'left-mid': '', mid: '', 'mid-mid': '', right: '', 'right-mid': '', middle: '  ' },
        style: { 'padding-left': 0, 'padding-right': 1 },
      });
      sessionTable.push(
        [chalk.dim('Input'), chalk.white(formatTokens(s.totalInputTokens)),
         chalk.dim('Output'), chalk.white(formatTokens(s.totalOutputTokens))],
        [chalk.dim('Cache Read'), chalk.white(formatTokens(s.totalCacheReadTokens)),
         chalk.dim('Cache Write'), chalk.white(formatTokens(s.totalCacheCreationTokens))],
        [chalk.dim('Cost'), chalk.green.bold(formatCost(s.totalCostUsd)),
         chalk.dim('Prompts'), chalk.white(String(s.promptCount))],
        [chalk.dim('Requests'), chalk.white(String(s.requestCount)),
         '', ''],
      );
      console.log(sessionTable.toString());
      console.log();
    }

    // Model breakdown
    if (state.modelBreakdown.length > 0) {
      console.log(chalk.bold(' Model Breakdown'));
      const modelTable = new Table({
        head: ['Model', 'Requests', 'Input', 'Output', 'Cost'].map(h => chalk.dim(h)),
        chars: { top: '', 'top-mid': '', 'top-left': '', 'top-right': '', bottom: '', 'bottom-mid': '', 'bottom-left': '', 'bottom-right': '', left: '  ', 'left-mid': '', mid: '', 'mid-mid': '', right: '', 'right-mid': '', middle: ' │ ' },
        style: { 'padding-left': 0, 'padding-right': 0 },
      });
      for (const m of state.modelBreakdown) {
        modelTable.push([
          truncateModel(m.model),
          String(m.requestCount),
          formatTokens(m.totalInputTokens),
          formatTokens(m.totalOutputTokens),
          formatCost(m.totalCostUsd),
        ]);
      }
      console.log(modelTable.toString());
      console.log();
    }

    // Recent requests
    if (state.recentRequests.length > 0) {
      console.log(chalk.bold(' Recent API Calls'));
      const recentTable = new Table({
        head: ['Time', 'Model', 'In', 'Out', 'Cache R', 'Cost', 'Duration'].map(h => chalk.dim(h)),
        chars: { top: '', 'top-mid': '', 'top-left': '', 'top-right': '', bottom: '', 'bottom-mid': '', 'bottom-left': '', 'bottom-right': '', left: '  ', 'left-mid': '', mid: '', 'mid-mid': '', right: '', 'right-mid': '', middle: ' │ ' },
        style: { 'padding-left': 0, 'padding-right': 0 },
      });
      for (const r of state.recentRequests.slice(0, 10)) {
        recentTable.push([
          formatTimestamp(r.timestamp),
          truncateModel(r.model, 20),
          formatTokens(r.inputTokens),
          formatTokens(r.outputTokens),
          formatTokens(r.cacheReadTokens),
          formatCost(r.costUsd),
          formatDuration(r.durationMs),
        ]);
      }
      console.log(recentTable.toString());
    }
  }

  showWaiting(port: number): void {
    process.stdout.write('\x1b[2J\x1b[H');
    console.log(chalk.bold.cyan('  claude-code-meter') + chalk.dim('  ▸ Real-time token usage\n'));
    console.log(chalk.green(`  Listening on :${port}\n`));
    console.log(chalk.yellow('  Waiting for data...\n'));
    console.log(chalk.dim('  Start Claude Code with telemetry enabled:'));
    for (const line of ENV_HINT) {
      console.log(chalk.dim('  ' + line));
    }
  }
}
