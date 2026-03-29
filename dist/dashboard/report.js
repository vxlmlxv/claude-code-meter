import chalk from 'chalk';
import Table from 'cli-table3';
import { formatTokens, formatCost, formatDate, truncateId } from './format.js';
export function showHistory(store) {
    const sessions = store.getSessionSummaries(20);
    if (sessions.length === 0) {
        console.log(chalk.yellow('No sessions recorded yet.'));
        return;
    }
    console.log(chalk.bold.cyan('\n  Session History\n'));
    const table = new Table({
        head: ['Session ID', 'First Seen', 'Last Seen', 'Requests', 'Input', 'Output', 'Cache Read', 'Cost'].map(h => chalk.dim(h)),
        chars: { top: '─', 'top-mid': '┬', 'top-left': '┌', 'top-right': '┐', bottom: '─', 'bottom-mid': '┴', 'bottom-left': '└', 'bottom-right': '┘', left: '│', 'left-mid': '├', mid: '─', 'mid-mid': '┼', right: '│', 'right-mid': '┤', middle: '│' },
    });
    for (const s of sessions) {
        table.push([
            truncateId(s.sessionId, 12),
            formatDate(s.firstSeen),
            formatDate(s.lastSeen),
            String(s.requestCount),
            formatTokens(s.totalInputTokens),
            formatTokens(s.totalOutputTokens),
            formatTokens(s.totalCacheReadTokens),
            chalk.green(formatCost(s.totalCostUsd)),
        ]);
    }
    console.log(table.toString());
    console.log();
}
export function showSession(store, sessionId) {
    // Try to find session by prefix match
    const sessions = store.getSessionSummaries(100);
    const matched = sessions.find(s => s.sessionId.startsWith(sessionId));
    if (!matched) {
        console.log(chalk.red(`Session not found: ${sessionId}`));
        console.log(chalk.dim('Run `claude-code-meter history` to see available sessions.'));
        return;
    }
    const fullId = matched.sessionId;
    const prompts = store.getSessionDetail(fullId);
    const totals = store.getSessionTotals(fullId);
    console.log(chalk.bold.cyan(`\n  Session: ${truncateId(fullId, 16)}\n`));
    if (totals) {
        console.log(`  ${chalk.dim('First seen:')} ${formatDate(totals.firstSeen)}`);
        console.log(`  ${chalk.dim('Last seen:')}  ${formatDate(totals.lastSeen)}`);
        console.log(`  ${chalk.dim('Requests:')}   ${totals.requestCount}`);
        console.log(`  ${chalk.dim('Total cost:')} ${chalk.green.bold(formatCost(totals.totalCostUsd))}`);
        console.log();
    }
    if (prompts.length === 0) {
        console.log(chalk.yellow('  No prompts recorded for this session.'));
        return;
    }
    console.log(chalk.bold('  Per-Prompt Breakdown\n'));
    const table = new Table({
        head: ['#', 'Prompt ID', 'Requests', 'Input', 'Output', 'Cache Read', 'Cache Write', 'Cost'].map(h => chalk.dim(h)),
        chars: { top: '─', 'top-mid': '┬', 'top-left': '┌', 'top-right': '┐', bottom: '─', 'bottom-mid': '┴', 'bottom-left': '└', 'bottom-right': '┘', left: '│', 'left-mid': '├', mid: '─', 'mid-mid': '┼', right: '│', 'right-mid': '┤', middle: '│' },
    });
    prompts.forEach((p, i) => {
        table.push([
            String(i + 1),
            truncateId(p.promptId, 12),
            String(p.requestCount),
            formatTokens(p.totalInputTokens),
            formatTokens(p.totalOutputTokens),
            formatTokens(p.totalCacheReadTokens),
            formatTokens(p.totalCacheCreationTokens),
            chalk.green(formatCost(p.totalCostUsd)),
        ]);
    });
    console.log(table.toString());
    console.log();
}
//# sourceMappingURL=report.js.map