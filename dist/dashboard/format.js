export function formatTokens(n) {
    if (n >= 1_000_000)
        return (n / 1_000_000).toFixed(1) + 'M';
    if (n >= 1_000)
        return (n / 1_000).toFixed(1) + 'k';
    return n.toLocaleString('en-US');
}
export function formatCost(usd) {
    if (usd < 0.001)
        return '$0.00';
    if (usd < 0.01)
        return '$' + usd.toFixed(4);
    return '$' + usd.toFixed(2);
}
export function formatDuration(ms) {
    if (ms < 1000)
        return ms.toFixed(0) + 'ms';
    return (ms / 1000).toFixed(1) + 's';
}
export function truncateModel(model, maxLen = 30) {
    if (model.length <= maxLen)
        return model;
    return model.slice(0, maxLen - 1) + '…';
}
export function formatTimestamp(epochMs) {
    const d = new Date(epochMs);
    return d.toLocaleTimeString('en-US', { hour12: false });
}
export function formatDate(epochMs) {
    const d = new Date(epochMs);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
export function truncateId(id, len = 8) {
    if (id.length <= len)
        return id;
    return id.slice(0, len) + '…';
}
//# sourceMappingURL=format.js.map