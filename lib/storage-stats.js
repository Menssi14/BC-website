// Read-only inventory of current S3 objects. This is not NAS disk capacity:
// historical object versions, snapshots, other buckets and cloud records differ.
const GROUPS = [
  ['orders', 'Order photos', '_orders/art/'],
  ['designs', 'Design files', '_designs/'],
  ['shop', 'Shop files', '_store/'],
  ['shared', 'Shared files', '_share/'],
  ['fonts', 'Fonts', '_fonts/'],
  ['other', 'Other files', ''],
];

export async function scanStorage(listPage, options = {}) {
  const now = options.now || Date.now;
  const started = now();
  const budget = options.budgetMs ?? 10000;
  const maxPages = options.maxPages ?? 50;
  const groups = GROUPS.map(([id, label]) => ({ id, label, files: 0, bytes: 0 }));
  let files = 0, bytes = 0, token, complete = false, reason = 'scan_limit';
  const seen = new Set();
  for (let page = 0; page < maxPages; page++) {
    const remaining = budget - (now() - started);
    if (remaining <= 0) { reason = 'time_limit'; break; }
    let out;
    try {
      out = await listPage(token, AbortSignal.timeout(Math.max(1, Math.min(8000, remaining))));
    } catch (error) {
      if (page && ['AbortError', 'TimeoutError'].includes(error?.name)) {
        reason = 'time_limit'; break;
      }
      throw error;
    }
    if (!out || (out.Contents !== undefined && !Array.isArray(out.Contents))) {
      throw new Error('Storage returned an invalid file listing.');
    }
    for (const item of out.Contents || []) {
      if (typeof item.Key !== 'string' || !Number.isSafeInteger(item.Size) || item.Size < 0 ||
          !Number.isSafeInteger(bytes + item.Size)) {
        throw new Error('Storage returned an invalid file size.');
      }
      const index = GROUPS.findIndex(([, , prefix]) => item.Key.startsWith(prefix));
      groups[index].files++;
      groups[index].bytes += item.Size;
      files++; bytes += item.Size;
    }
    if (!out.IsTruncated) { complete = true; break; }
    const next = out.NextContinuationToken;
    if (typeof next !== 'string' || !next || seen.has(next)) {
      throw new Error('Storage could not finish listing its files.');
    }
    seen.add(next); token = next;
  }
  return {
    files, bytes, complete, groups: groups.filter(g => g.files),
    checkedAt: new Date(now()).toISOString(),
    scope: 'current-bucket-objects', excludesVersionsAndSnapshots: true,
    ...(complete ? {} : { partialReason: reason }),
  };
}
