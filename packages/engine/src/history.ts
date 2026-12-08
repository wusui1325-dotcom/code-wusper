export const DEFAULT_HISTORY_LIMIT = 100;

export class HistoryManager<T> {
  private readonly maxSize: number;
  private past: T[] = [];
  private future: T[] = [];
  private transactionBase: T | null = null;
  private hasActiveTransaction = false;

  constructor(maxSize: number = DEFAULT_HISTORY_LIMIT) {
    this.maxSize = Math.max(1, maxSize);
  }

  get limit(): number {
    return this.maxSize;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  get undoCount(): number {
    return this.past.length;
  }

  get redoCount(): number {
    return this.future.length;
  }

  get isTransactionActive(): boolean {
    return this.hasActiveTransaction;
  }

  /**
   * Records the snapshot prior to a state mutation.
   * Automatically clears redo future and enforces the maximum history cap.
   */
  push(previousState: T): void {
    this.past.push(previousState);
    if (this.past.length > this.maxSize) {
      this.past.splice(0, this.past.length - this.maxSize);
    }
    this.future = [];
  }

  /**
   * Starts a coalesced multi-frame transaction (e.g., a drag operation).
   * Intermediate updates will not create separate history entries until committed.
   */
  beginTransaction(initialState: T): void {
    if (!this.hasActiveTransaction) {
      this.transactionBase = initialState;
      this.hasActiveTransaction = true;
    }
  }

  /**
   * Commits an active transaction as a single history step if state actually changed.
   */
  commitTransaction(finalState: T, isEqual?: (a: T, b: T) => boolean): boolean {
    if (!this.hasActiveTransaction) {
      return false;
    }
    const base = this.transactionBase as T;
    this.transactionBase = null;
    this.hasActiveTransaction = false;

    const unchanged = isEqual ? isEqual(base, finalState) : Object.is(base, finalState);
    if (unchanged) {
      return false;
    }
    this.push(base);
    return true;
  }

  cancelTransaction(): void {
    this.transactionBase = null;
    this.hasActiveTransaction = false;
  }

  undo(currentState: T): T | null {
    if (this.past.length === 0) {
      return null;
    }
    this.cancelTransaction();
    const previous = this.past.pop() as T;
    this.future.push(currentState);
    if (this.future.length > this.maxSize) {
      this.future.splice(0, this.future.length - this.maxSize);
    }
    return previous;
  }

  redo(currentState: T): T | null {
    if (this.future.length === 0) {
      return null;
    }
    this.cancelTransaction();
    const next = this.future.pop() as T;
    this.past.push(currentState);
    if (this.past.length > this.maxSize) {
      this.past.splice(0, this.past.length - this.maxSize);
    }
    return next;
  }

  clear(): void {
    this.past = [];
    this.future = [];
    this.cancelTransaction();
  }
}
