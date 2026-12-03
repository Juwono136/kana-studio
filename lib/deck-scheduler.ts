/**
 * Professional Anti-Repetition & Adaptive Shuffle Engine for Kana Studio
 *
 * Guarantees:
 * 1. Exhaustive Fisher-Yates bag depletion (no item repeats until the active pool is exhausted).
 * 2. Seam Guard between deck cycles (items drawn at the end of cycle N cannot appear at the start of cycle N+1).
 * 3. Sliding Cooldown + Least-Recently-Used (LRU) fallback for narrow filtered pools.
 * 4. Cross-session Soft Deprioritization (recently practiced prompts from prior sessions move to the back of cycle 1).
 * 5. Sub-variant rotation so multi-example items (Kanji compounds, Grammar quizItems/examples) cycle evenly.
 */

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizePromptKey(prompt: string): string {
  return prompt.replace(/\s+/g, ' ').trim().toLowerCase();
}

export interface SmartDeckOptions<T> {
  getId: (item: T) => string;
  /** Entity IDs or prompt keys already answered in the current active session */
  seedUsedIds?: string[];
  /** Entity IDs seen in the immediately preceding sessions (softly pushed to the back of cycle 1) */
  softDeprioritizeIds?: Set<string>;
  /** Ratio of pool size enforced as minimum turn gap between repeats (default 0.65) */
  cooldownRatio?: number;
}

export class SmartDeck<T> {
  private pool: T[];
  private getId: (item: T) => string;
  private queue: T[] = [];
  private lastSeenTurn = new Map<string, number>();
  private useCount = new Map<string, number>();
  private recentDrawnIds: string[] = [];
  private cooldownRatio: number;
  private cycleCount = 0;

  constructor(pool: T[], options: SmartDeckOptions<T>) {
    // Deduplicate pool preserving order
    const seen = new Set<string>();
    const deduped: T[] = [];
    for (const item of pool) {
      const id = options.getId(item);
      if (!seen.has(id)) {
        seen.add(id);
        deduped.push(item);
      }
    }

    this.pool = deduped;
    this.getId = options.getId;
    this.cooldownRatio = options.cooldownRatio ?? 0.65;

    if (options.seedUsedIds && options.seedUsedIds.length > 0) {
      options.seedUsedIds.forEach((id, idx) => {
        if (seen.has(id)) {
          this.lastSeenTurn.set(id, idx + 1);
          this.useCount.set(id, (this.useCount.get(id) ?? 0) + 1);
          this.recentDrawnIds.push(id);
        }
      });
    }

    this.buildInitialQueue(options.softDeprioritizeIds);
  }

  private buildInitialQueue(softDeprioritizeIds?: Set<string>): void {
    this.cycleCount = 1;
    if (this.pool.length === 0) {
      this.queue = [];
      return;
    }

    const seedSet = new Set(this.lastSeenTurn.keys());
    const neverSeenInSession = this.pool.filter((item) => !seedSet.has(this.getId(item)));
    const alreadySeenInSession = this.pool.filter((item) => seedSet.has(this.getId(item)));

    let topTier: T[];
    let midTier: T[];

    if (softDeprioritizeIds && softDeprioritizeIds.size > 0) {
      topTier = shuffleArray(
        neverSeenInSession.filter((item) => !softDeprioritizeIds.has(this.getId(item)))
      );
      midTier = shuffleArray(
        neverSeenInSession.filter((item) => softDeprioritizeIds.has(this.getId(item)))
      );
    } else {
      topTier = shuffleArray(neverSeenInSession);
      midTier = [];
    }

    const bottomTier = shuffleArray(alreadySeenInSession);

    // Reminder: draw() pops from the END of this.queue, so topTier goes LAST in array!
    this.queue = [...bottomTier, ...midTier, ...topTier];
  }

  private refillQueue(): void {
    this.cycleCount += 1;
    if (this.pool.length === 0) {
      this.queue = [];
      return;
    }

    const shuffled = shuffleArray(this.pool);

    // Seam Guard: keep the last K drawn items out of the first K pops of the new cycle
    const seamWindow = Math.min(5, Math.floor(this.pool.length / 3));
    if (seamWindow > 0 && this.recentDrawnIds.length > 0) {
      const hotIds = new Set(this.recentDrawnIds.slice(-seamWindow));
      const cool = shuffled.filter((item) => !hotIds.has(this.getId(item)));
      const hot = shuffled.filter((item) => hotIds.has(this.getId(item)));
      // hot goes at index 0 (popped last), cool goes at the end (popped first)
      this.queue = [...hot, ...cool];
    } else {
      this.queue = shuffled;
    }
  }

  public get size(): number {
    return this.pool.length;
  }

  public get remainingInCycle(): number {
    return this.queue.length;
  }

  public get currentCycle(): number {
    return this.cycleCount;
  }

  /** Ratio of pool still unused in the first cycle (1.0 -> 0.0) */
  public freshAvailability(): number {
    if (this.pool.length === 0) return 0;
    if (this.cycleCount > 1) return 0;
    return this.queue.length / this.pool.length;
  }

  private markDrawn(item: T, currentTurn: number): void {
    const id = this.getId(item);
    this.lastSeenTurn.set(id, currentTurn);
    this.useCount.set(id, (this.useCount.get(id) ?? 0) + 1);
    this.recentDrawnIds.push(id);
    if (this.recentDrawnIds.length > 40) {
      this.recentDrawnIds.shift();
    }
  }

  public draw(
    currentTurn: number,
    options?: {
      excludeIds?: Set<string>;
      prefer?: (item: T) => boolean;
    }
  ): T | null {
    if (this.pool.length === 0) return null;
    if (this.queue.length === 0) {
      this.refillQueue();
    }

    const excludeIds = options?.excludeIds;
    const prefer = options?.prefer;
    const cooldown = Math.min(
      Math.max(0, this.pool.length - 1),
      Math.max(8, Math.floor(this.pool.length * this.cooldownRatio))
    );

    const isCooldownClear = (item: T): boolean => {
      const id = this.getId(item);
      const lastTurn = this.lastSeenTurn.get(id);
      if (lastTurn === undefined) return true;
      return currentTurn - lastTurn > cooldown;
    };

    // Pass 1: Preferred + Not Excluded + Cooldown Clear (scanning from pop-end)
    if (prefer) {
      for (let i = this.queue.length - 1; i >= 0; i--) {
        const cand = this.queue[i];
        const id = this.getId(cand);
        if (excludeIds?.has(id)) continue;
        if (prefer(cand) && isCooldownClear(cand)) {
          this.queue.splice(i, 1);
          this.markDrawn(cand, currentTurn);
          return cand;
        }
      }
    }

    // Pass 2: Any Not Excluded + Cooldown Clear
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const cand = this.queue[i];
      const id = this.getId(cand);
      if (excludeIds?.has(id)) continue;
      if (isCooldownClear(cand)) {
        this.queue.splice(i, 1);
        this.markDrawn(cand, currentTurn);
        return cand;
      }
    }

    // Pass 3: LRU among non-excluded items in current queue (preferring preferFn on ties)
    let bestIdx = -1;
    let bestScore = Infinity;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const cand = this.queue[i];
      const id = this.getId(cand);
      if (excludeIds?.has(id)) continue;
      const lastTurn = this.lastSeenTurn.get(id) ?? -1000;
      const preferBonus = prefer && prefer(cand) ? -0.5 : 0;
      const score = lastTurn + preferBonus;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx !== -1) {
      const [chosen] = this.queue.splice(bestIdx, 1);
      this.markDrawn(chosen, currentTurn);
      return chosen;
    }

    // Pass 4: Fallback (e.g. if excludeIds covered the entire remaining queue)
    if (this.queue.length > 0) {
      const chosen = this.queue.pop()!;
      this.markDrawn(chosen, currentTurn);
      return chosen;
    }

    const fallback = this.pool[Math.floor(Math.random() * this.pool.length)];
    this.markDrawn(fallback, currentTurn);
    return fallback;
  }

  public drawBatch(
    count: number,
    currentTurn: number,
    options?: {
      excludeIds?: Set<string>;
      canAdd?: (item: T, pickedSoFar: T[]) => boolean;
    }
  ): T[] {
    const result: T[] = [];
    const batchExcluded = new Set<string>(options?.excludeIds ?? []);
    const maxTries = Math.min(this.pool.length + 4, count * 6);

    for (let attempt = 0; attempt < maxTries && result.length < count; attempt++) {
      const candidate = this.draw(currentTurn, {
        excludeIds: batchExcluded,
        prefer: options?.canAdd ? (item) => options.canAdd!(item, result) : undefined,
      });
      if (!candidate) break;
      const id = this.getId(candidate);
      batchExcluded.add(id);
      if (!options?.canAdd || options.canAdd(candidate, result)) {
        result.push(candidate);
      }
    }

    return result;
  }
}

/**
 * Rotates evenly across multiple sub-items (e.g., quizItems, examples, compound words)
 * belonging to the same parent curriculum entry.
 */
export class SubVariantRotator {
  private queues = new Map<string, number[]>();

  public nextIndex(key: string, length: number): number {
    if (length <= 1) return 0;
    let q = this.queues.get(key);
    if (!q || q.length === 0) {
      q = shuffleArray(Array.from({ length }, (_, idx) => idx));
      this.queues.set(key, q);
    }
    const idx = q.pop()!;
    this.queues.set(key, q);
    return idx;
  }
}

/**
 * Tracks a rolling window of recently served prompts so identical prompts
 * never appear consecutively or within a short span.
 */
export class PromptGuard {
  private maxWindow: number;
  private recentQueue: string[] = [];
  private recentSet = new Set<string>();

  constructor(initialPrompts: string[] = [], maxWindow = 64) {
    this.maxWindow = maxWindow;
    for (const p of initialPrompts.slice(-maxWindow)) {
      this.record(p);
    }
  }

  public hasSeenRecently(prompt: string): boolean {
    const key = normalizePromptKey(prompt);
    return key.length > 0 && this.recentSet.has(key);
  }

  public record(prompt: string): void {
    const key = normalizePromptKey(prompt);
    if (!key) return;
    if (this.recentSet.has(key)) {
      this.recentQueue = this.recentQueue.filter((p) => p !== key);
    }
    this.recentQueue.push(key);
    this.recentSet.add(key);

    while (this.recentQueue.length > this.maxWindow) {
      const evicted = this.recentQueue.shift();
      if (evicted) {
        this.recentSet.delete(evicted);
      }
    }
  }
}
