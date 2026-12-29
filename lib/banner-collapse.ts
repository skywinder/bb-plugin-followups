// Only an explicit collapse in an empty composer persists. A draft temporarily
// folds the tiles without changing this choice. New batches open by default.
const KEY_PREFIX = "followups:collapsed-batch:";

export function batchId(suggestions: readonly { id: string }[]): string {
  return JSON.stringify(suggestions.map((item) => item.id));
}

export function readCollapsedBatch(threadId: string): string | null {
  try {
    return localStorage.getItem(`${KEY_PREFIX}${threadId}`);
  } catch {
    return null;
  }
}

export function writeCollapsedBatch(threadId: string, batch: string | null): void {
  try {
    const key = `${KEY_PREFIX}${threadId}`;
    if (batch === null) localStorage.removeItem(key);
    else localStorage.setItem(key, batch);
  } catch {
    // Storage unavailable: the component still keeps the choice until it unmounts.
  }
}
