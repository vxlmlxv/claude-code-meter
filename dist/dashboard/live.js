import chalk from 'chalk';
import Table from 'cli-table3';
import { formatTokens, formatCost, formatDuration, truncateModel, formatTimestamp, truncateId } from './format.js';
export class LiveDashboard {
    aggregator;
    state = null;
    constructor(aggregator) {
        this.aggregator = aggregator;
        this.aggregator.on('update', (state) => {
            this.state = state;
            this.render();
        });
        process.stdout.on('resize', () => this.render());
    }
    render() {
        const state = this.state;
        // Clear screen and move cursor to top
        process.stdout.write('\x1b[2J\x1b[H');
        console.log(chalk.bold.cyan('  claude-code-meter') + chalk.dim('  ▸ Real-time token usage\n'));
        if (!state || !state.currentSessionId) {
            console.log(chalk.yellow('  Waiting for data...\n'));
            console.log(chalk.dim('  Start Claude Code with telemetry enabled:'));
            console.log(chalk.dim('  CLAUDE_CODE_ENABLE_TELEMETRY=1 \\'));
            console.log(chalk.dim('  OTEL_METRICS_EXPORTER=otlp \\'));
            console.log(chalk.dim('  OTEL_LOGS_EXPORTER=otlp \\'));
            console.log(chalk.dim('  OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \\'));
            console.log(chalk.dim('  claude'));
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
            promptTable.push([chalk.dim('Input'), chalk.white(formatTokens(p.totalInputTokens)),
                chalk.dim('Output'), chalk.white(formatTokens(p.totalOutputTokens))], [chalk.dim('Cache Read'), chalk.white(formatTokens(p.totalCacheReadTokens)),
                chalk.dim('Cache Write'), chalk.white(formatTokens(p.totalCacheCreationTokens))], [chalk.dim('Cost'), chalk.green(formatCost(p.totalCostUsd)),
                chalk.dim('Requests'), chalk.white(String(p.requestCount))]);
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
            sessionTable.push([chalk.dim('Input'), chalk.white(formatTokens(s.totalInputTokens)),
                chalk.dim('Output'), chalk.white(formatTokens(s.totalOutputTokens))], [chalk.dim('Cache Read'), chalk.white(formatTokens(s.totalCacheReadTokens)),
                chalk.dim('Cache Write'), chalk.white(formatTokens(s.totalCacheCreationTokens))], [chalk.dim('Cost'), chalk.green.bold(formatCost(s.totalCostUsd)),
                chalk.dim('Requests'), chalk.white(String(s.requestCount))]);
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
    showWaiting(port) {
        process.stdout.write('\x1b[2J\x1b[H');
        console.log(chalk.bold.cyan('  claude-code-meter') + chalk.dim('  ▸ Real-time token usage\n'));
        console.log(chalk.green(`  Listening on :${port}\n`));
        console.log(chalk.yellow('  Waiting for data...\n'));
        console.log(chalk.dim('  Start Claude Code with telemetry enabled:'));
        console.log(chalk.dim('  CLAUDE_CODE_ENABLE_TELEMETRY=1 \\'));
        console.log(chalk.dim('  OTEL_METRICS_EXPORTER=otlp \\'));
        console.log(chalk.dim('  OTEL_LOGS_EXPORTER=otlp \\'));
        console.log(chalk.dim('  OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \\'));
        console.log(chalk.dim('  claude'));
    }
}
//# sourceMappingURL=live.js.map