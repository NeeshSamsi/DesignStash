const KEEP = 10
const WITHIN_MS = 10 * 60_000

/**
 * The ids of this launch's latest exceptions, so a problem report can name the errors it follows
 * (`related_exception_ids`). One list per launch, so switching usage data off and on keeps it.
 */
export class RecentExceptions {
  private entries: Array<{ id: string; at: number }> = []

  constructor(private readonly now: () => number = Date.now) {}

  add(id: string): void {
    this.entries = [...this.entries, { id, at: this.now() }].slice(-KEEP)
  }

  ids(): string[] {
    const since = this.now() - WITHIN_MS
    return this.entries.filter((entry) => entry.at >= since).map((entry) => entry.id)
  }
}
