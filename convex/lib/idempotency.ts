/** Stable key for one reminder per request per UTC day. */
export function reminderKey(requestId: string, date: string): string {
  return `overdue:${requestId}:${date}`;
}

/** A second delivery with the same key is a no-op. */
export function shouldRecordReminder(
  existing: { status: string } | null,
): boolean {
  return existing === null;
}
