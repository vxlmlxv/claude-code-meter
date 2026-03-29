function attrValue(attr) {
    const v = attr.value;
    if (v.stringValue !== undefined)
        return v.stringValue;
    if (v.intValue !== undefined)
        return typeof v.intValue === 'string' ? parseInt(v.intValue, 10) : v.intValue;
    if (v.doubleValue !== undefined)
        return v.doubleValue;
    if (v.boolValue !== undefined)
        return v.boolValue;
    return '';
}
export function decodeJsonLogs(body) {
    const payload = JSON.parse(body.toString('utf-8'));
    const records = [];
    for (const rl of payload.resourceLogs ?? []) {
        for (const sl of rl.scopeLogs ?? []) {
            for (const lr of sl.logRecords ?? []) {
                const timeNano = lr.timeUnixNano ?? lr.observedTimeUnixNano ?? '0';
                const timestamp = Math.floor(Number(BigInt(timeNano) / 1000000n));
                const name = lr.body?.stringValue ?? '';
                const attributes = new Map();
                for (const attr of lr.attributes ?? []) {
                    attributes.set(attr.key, attrValue(attr));
                }
                records.push({ timestamp, name, attributes });
            }
        }
    }
    return records;
}
export function decodeJsonMetrics(body) {
    // We don't process metrics — we rely on log events for token data.
    // This function exists to accept and discard metric payloads gracefully.
    const _payload = JSON.parse(body.toString('utf-8'));
}
//# sourceMappingURL=decode-json.js.map