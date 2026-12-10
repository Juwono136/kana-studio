/**
 * Professional Anti-Repetition, Full-Deck Exhaustion & Spaced-Mistake-Retry Engine for Kana Studio
 *
 * Guarantees:
 * 1. Strict Full-Deck Exhaustion: Every item in the active pool is shuffled via Fisher-Yates
 *    and served once before the cycle wraps back to the beginning with a fresh random shuffle.
 * 2. Graduated Mastery Lock: Once a question is answered correctly, it NEVER repeats again
 *    until the entire active deck finishes and starts a new shuffled cycle.
 * 3. Spaced Mistake Recovery: Questions answered incorrectly stay eligible for spaced retry
 *    after a non-intrusive cooldown gap (never consecutively or frequently) until answered
 *    correctly, at which point they immediately graduate.
 * 4. Seam Guard between deck cycles (items at the tail of cycle N stay away from the start of cycle N+1).
 * 5. Cross-format ConceptTracker + external deck synchronization so linked decks
 *    (e.g. vocabDeck <-> vocabExampleDeck, Bunpou topicDeck) stay 100% consistent.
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

export function normalizeSurfaceKey(text: string): string {
  return text
    .replace(/\(\s*\)/g, '')
    .replace(/[＿_]+/g, '')
    .replace(/[。？！、.,!?・「」『』（）()\s　〜~]/g, '')
    .trim()
    .toLowerCase();
}

export interface SmartDeckOptions<T> {
  getId: (item: T) => string;
  /** Entity IDs already answered correctly in the current active session */
  seedUsedIds?: string[];
  /** Entity IDs answered incorrectly in the current session without a later correct fix */
  seedWrongIds?: string[];
  /** Entity IDs seen in prior completed sessions (softly pushed to the back of Cycle 1) */
  softDeprioritizeIds?: Set<string>;
  /** Ratio used for cooldown / retry spacing (default 0.3) */
  cooldownRatio?: number;
}

interface WrongRetryState {
  wrongCount: number;
  eligibleAtTurn: number;
  lastWrongTurn: number;
}

export class SmartDeck<T> {
  private pool: T[];
  private byId = new Map<string, T>();
  private getId: (item: T) => string;
  private cycleQueue: T[] = [];
  private drawnInCycle = new Set<string>();
  private solvedInCycle = new Set<string>();
  private wrongRetries = new Map<string, WrongRetryState>();
  private lastSeenTurn = new Map<string, number>();
  private useCount = new Map<string, number>();
  private recentDrawnIds: string[] = [];
  private lastRetryServedTurn = -100;
  private cooldownRatio: number;
  private cycleCount = 0;

  constructor(pool: T[], options: SmartDeckOptions<T>) {
    const seen = new Set<string>();
    const deduped: T[] = [];
    for (const item of pool) {
      const id = options.getId(item);
      if (!seen.has(id)) {
        seen.add(id);
        deduped.push(item);
        this.byId.set(id, item);
      }
    }

    this.pool = deduped;
    this.getId = options.getId;
    this.cooldownRatio = options.cooldownRatio ?? 0.3;

    const solvedSeed = new Set<string>();
    if (options.seedUsedIds && options.seedUsedIds.length > 0) {
      options.seedUsedIds.forEach((id, idx) => {
        if (seen.has(id)) {
          solvedSeed.add(id);
          this.solvedInCycle.add(id);
          this.drawnInCycle.add(id);
          this.lastSeenTurn.set(id, idx + 1);
          this.useCount.set(id, (this.useCount.get(id) ?? 0) + 1);
          this.recentDrawnIds.push(id);
        }
      });
    }

    if (options.seedWrongIds && options.seedWrongIds.length > 0) {
      const baseTurn = options.seedUsedIds?.length ?? 0;
      const gap = this.computeRetryGap(1);
      options.seedWrongIds.forEach((id, idx) => {
        if (seen.has(id) && !solvedSeed.has(id)) {
          this.drawnInCycle.add(id);
          this.wrongRetries.set(id, {
            wrongCount: 1,
            eligibleAtTurn: baseTurn + gap + idx,
            lastWrongTurn: baseTurn,
          });
        }
      });
    }

    this.buildInitialQueue(options.softDeprioritizeIds);
  }

  private computeRetryGap(wrongCount: number): number {
    const n = this.pool.length;
    if (n <= 2) return Math.max(1, n - 1);
    if (n <= 6) return Math.max(2, n - 2);
    if (n <= 12) return Math.max(4, Math.floor(n * 0.5)) + Math.min(3, (wrongCount - 1) * 2);
    return (
      Math.min(12, Math.max(6, Math.floor(n * this.cooldownRatio))) +
      Math.min(6, (wrongCount - 1) * 2)
    );
  }

  private buildInitialQueue(softDeprioritizeIds?: Set<string>): void {
    this.cycleCount = 1;
    if (this.pool.length === 0) {
      this.cycleQueue = [];
      return;
    }

    // Only include items not yet solved OR scheduled for wrong retry in Cycle 1
    const remaining = this.pool.filter((item) => {
      const id = this.getId(item);
      return !this.solvedInCycle.has(id) && !this.wrongRetries.has(id);
    });

    if (remaining.length === 0 && this.wrongRetries.size === 0) {
      // Seed already covered 100% of Cycle 1 cleanly; start a fresh shuffled Cycle 2
      this.solvedInCycle.clear();
      this.drawnInCycle.clear();
      this.refillQueue();
      return;
    }

    if (softDeprioritizeIds && softDeprioritizeIds.size > 0) {
      const topTier = shuffleArray(
        remaining.filter((item) => !softDeprioritizeIds.has(this.getId(item)))
      );
      const midTier = shuffleArray(
        remaining.filter((item) => softDeprioritizeIds.has(this.getId(item)))
      );
      // Pop comes from the END of cycleQueue, so topTier goes last
      this.cycleQueue = [...midTier, ...topTier];
    } else {
      this.cycleQueue = shuffleArray(remaining);
    }
  }

  public refillQueue(): void {
    this.cycleCount += 1;
    this.solvedInCycle.clear();
    this.drawnInCycle.clear();
    if (this.pool.length === 0) {
      this.cycleQueue = [];
      return;
    }

    const shuffled = shuffleArray(this.pool);

    // Seam Guard: push items drawn near the end of the previous cycle toward the back of the new cycle
    const seamWindow = Math.min(8, Math.floor(this.pool.length * 0.35));
    if (seamWindow > 0 && this.recentDrawnIds.length > 0) {
      const hotIds = new Set(this.recentDrawnIds.slice(-seamWindow));
      const cool = shuffled.filter((item) => !hotIds.has(this.getId(item)));
      const hot = shuffled.filter((item) => hotIds.has(this.getId(item)));
      this.cycleQueue = [...hot, ...cool];
    } else {
      this.cycleQueue = shuffled;
    }
  }

  public get size(): number {
    return this.pool.length;
  }

  public get remainingInCycle(): number {
    return this.cycleQueue.length;
  }

  public get pendingWrongCount(): number {
    return this.wrongRetries.size;
  }

  public hasPendingInCycle(): boolean {
    return this.cycleQueue.length > 0 || this.wrongRetries.size > 0;
  }

  public hasReadyInCycle(currentTurn: number): boolean {
    return this.cycleQueue.length > 0 || this.hasDueWrongRetry(currentTurn);
  }

  public get currentCycle(): number {
    return this.cycleCount;
  }

  /** Ratio of pool still unserved in the current cycle (1.0 -> 0.0) */
  public freshAvailability(): number {
    if (this.pool.length === 0) return 0;
    return this.cycleQueue.length / this.pool.length;
  }

  public isSolvedInCycle(id: string): boolean {
    return this.solvedInCycle.has(id);
  }

  public isItemCool(id: string, _currentTurn: number): boolean {
    return !this.solvedInCycle.has(id) && !this.drawnInCycle.has(id);
  }

  /**
   * Count how many non-excluded items remain unseen in the current cycle.
   */
  public coolCount(_currentTurn: number, excludeIds?: Set<string>): number {
    let count = 0;
    for (const item of this.cycleQueue) {
      const id = this.getId(item);
      if (excludeIds?.has(id)) continue;
      if (!this.solvedInCycle.has(id)) count++;
    }
    return count;
  }

  /**
   * Report whether the user answered an item right or wrong.
   * - Correct: immediately graduates (never repeats until the entire pool completes this cycle).
   * - Wrong: scheduled for spaced retry after a safe cooldown gap until answered right.
   */
  public reportOutcome(id: string, isCorrect: boolean, currentTurn: number): void {
    if (!this.byId.has(id)) return;
    if (isCorrect) {
      this.solvedInCycle.add(id);
      this.drawnInCycle.add(id);
      this.wrongRetries.delete(id);
      const idx = this.cycleQueue.findIndex((item) => this.getId(item) === id);
      if (idx !== -1) {
        this.cycleQueue.splice(idx, 1);
      }
      return;
    }

    this.solvedInCycle.delete(id);
    this.drawnInCycle.add(id);
    const prev = this.wrongRetries.get(id);
    const wrongCount = (prev?.wrongCount ?? 0) + 1;
    const gap = this.computeRetryGap(wrongCount);
    this.wrongRetries.set(id, {
      wrongCount,
      eligibleAtTurn: currentTurn + gap,
      lastWrongTurn: currentTurn,
    });
  }

  /**
   * Synchronize graduation from a linked deck (e.g., vocabDeck <-> vocabExampleDeck)
   */
  public markGraduated(id: string): void {
    if (!this.byId.has(id)) return;
    this.solvedInCycle.add(id);
    this.drawnInCycle.add(id);
    this.wrongRetries.delete(id);
    const idx = this.cycleQueue.findIndex((item) => this.getId(item) === id);
    if (idx !== -1) {
      this.cycleQueue.splice(idx, 1);
    }
  }

  /**
   * Synchronize draws made via an adjacent deck or batch so the same item
   * is cleanly removed from the current cycle without double-serving.
   */
  public markExternalDraw(id: string, currentTurn: number): void {
    if (!this.byId.has(id)) return;
    if (this.lastSeenTurn.get(id) === currentTurn) return;
    const idx = this.cycleQueue.findIndex((item) => this.getId(item) === id);
    if (idx !== -1) {
      this.cycleQueue.splice(idx, 1);
    }
    this.drawnInCycle.add(id);
    this.lastSeenTurn.set(id, currentTurn);
    this.useCount.set(id, (this.useCount.get(id) ?? 0) + 1);
    this.recentDrawnIds.push(id);
    if (this.recentDrawnIds.length > 48) {
      this.recentDrawnIds.shift();
    }
  }

  /**
   * Push a candidate back into the current cycle queue if an attempt could not use it.
   */
  public deferBackToCycle(item: T): void {
    const id = this.getId(item);
    if (!this.byId.has(id) || this.solvedInCycle.has(id)) return;
    if (!this.cycleQueue.some((x) => this.getId(x) === id)) {
      this.cycleQueue.unshift(item);
    }
    this.drawnInCycle.delete(id);
  }

  private markDrawn(item: T, currentTurn: number, isRetry = false): void {
    const id = this.getId(item);
    this.drawnInCycle.add(id);
    this.lastSeenTurn.set(id, currentTurn);
    this.useCount.set(id, (this.useCount.get(id) ?? 0) + 1);
    if (isRetry) {
      this.lastRetryServedTurn = currentTurn;
    }
    this.recentDrawnIds.push(id);
    if (this.recentDrawnIds.length > 48) {
      this.recentDrawnIds.shift();
    }
  }

  private pickDueWrongRetry(
    currentTurn: number,
    options?: {
      excludeIds?: Set<string>;
      prefer?: (item: T) => boolean;
      forceAnyIfCycleEmpty?: boolean;
    }
  ): T | null {
    if (this.wrongRetries.size === 0) return null;

    const minGlobalRetryGap = this.pool.length <= 8 ? 2 : 5;
    const cycleExhausted = this.cycleQueue.length === 0;
    if (!cycleExhausted && currentTurn - this.lastRetryServedTurn < minGlobalRetryGap) {
      return null;
    }

    const candidates: Array<{ item: T; id: string; state: WrongRetryState; preferred: boolean }> = [];
    for (const [id, state] of this.wrongRetries.entries()) {
      if (this.solvedInCycle.has(id)) continue;
      if (options?.excludeIds?.has(id) && !options?.forceAnyIfCycleEmpty) continue;
      if (!cycleExhausted && currentTurn < state.eligibleAtTurn) continue;
      const item = this.byId.get(id);
      if (!item) continue;
      candidates.push({
        item,
        id,
        state,
        preferred: options?.prefer ? options.prefer(item) : true,
      });
    }

    if (candidates.length === 0 && cycleExhausted && options?.forceAnyIfCycleEmpty) {
      for (const [id, state] of this.wrongRetries.entries()) {
        if (this.solvedInCycle.has(id)) continue;
        const item = this.byId.get(id);
        if (!item) continue;
        candidates.push({
          item,
          id,
          state,
          preferred: options?.prefer ? options.prefer(item) : true,
        });
      }
    }

    if (candidates.length === 0) return null;

    candidates.sort((a, b) => {
      if (a.preferred !== b.preferred) return a.preferred ? -1 : 1;
      if (a.state.lastWrongTurn !== b.state.lastWrongTurn) {
        return a.state.lastWrongTurn - b.state.lastWrongTurn;
      }
      return a.state.wrongCount - b.state.wrongCount;
    });

    const chosen = candidates[0];
    // Push temporary cooldown ahead in case reportOutcome isn't immediately invoked
    this.wrongRetries.set(chosen.id, {
      ...chosen.state,
      eligibleAtTurn: currentTurn + this.computeRetryGap(chosen.state.wrongCount),
    });
    this.markDrawn(chosen.item, currentTurn, true);
    return chosen.item;
  }

  public hasDueWrongRetry(currentTurn: number): boolean {
    if (this.wrongRetries.size === 0) return false;
    const minGlobalRetryGap = this.pool.length <= 8 ? 2 : 5;
    const cycleExhausted = this.cycleQueue.length === 0;
    if (!cycleExhausted && currentTurn - this.lastRetryServedTurn < minGlobalRetryGap) {
      return false;
    }
    for (const [id, state] of this.wrongRetries.entries()) {
      if (this.solvedInCycle.has(id)) continue;
      if (cycleExhausted || currentTurn >= state.eligibleAtTurn) return true;
    }
    return false;
  }

  public draw(
    currentTurn: number,
    options?: {
      excludeIds?: Set<string>;
      prefer?: (item: T) => boolean;
      softDeprioritizeIds?: Set<string>;
      allowRetry?: boolean;
      deferRefillIfEmpty?: boolean;
    }
  ): T | null {
    if (this.pool.length === 0) return null;

    // 1. Check spaced retry for previously missed questions (never consecutive/frequent)
    if (options?.allowRetry !== false) {
      const retryItem = this.pickDueWrongRetry(currentTurn, {
        excludeIds: options?.excludeIds,
        prefer: options?.prefer,
      });
      if (retryItem) return retryItem;
    }

    // 2. If cycleQueue is empty: either flush remaining unresolved wrong retries OR start next shuffled cycle
    if (this.cycleQueue.length === 0) {
      if (options?.allowRetry !== false && this.wrongRetries.size > 0) {
        const tailRetry = this.pickDueWrongRetry(currentTurn, {
          excludeIds: options?.excludeIds,
          prefer: options?.prefer,
          forceAnyIfCycleEmpty: true,
        });
        if (tailRetry) return tailRetry;
      }
      if (options?.deferRefillIfEmpty) {
        return null;
      }
      this.refillQueue();
    }

    const excludeIds = options?.excludeIds;
    const prefer = options?.prefer;
    const softSkip = options?.softDeprioritizeIds;

    const pickFromCycle = (predicate: (item: T, id: string) => boolean): T | null => {
      for (let i = this.cycleQueue.length - 1; i >= 0; i--) {
        const cand = this.cycleQueue[i];
        const id = this.getId(cand);
        if (predicate(cand, id)) {
          this.cycleQueue.splice(i, 1);
          this.markDrawn(cand, currentTurn, false);
          return cand;
        }
      }
      return null;
    };

    // Pass 1: Preferred + Not Excluded + Not Soft-Skipped (strictly within current cycle!)
    if (prefer) {
      const p1 = pickFromCycle(
        (cand, id) => !excludeIds?.has(id) && !softSkip?.has(id) && prefer(cand)
      );
      if (p1) return p1;
    }

    // Pass 2: Any Not Excluded + Not Soft-Skipped in current cycle
    const p2 = pickFromCycle((_cand, id) => !excludeIds?.has(id) && !softSkip?.has(id));
    if (p2) return p2;

    // Pass 3: Preferred + Not Excluded in current cycle (ignoring softSkip)
    if (prefer) {
      const p3 = pickFromCycle((cand, id) => !excludeIds?.has(id) && prefer(cand));
      if (p3) return p3;
    }

    // Pass 4: Any Not Excluded in current cycle
    const p4 = pickFromCycle((_cand, id) => !excludeIds?.has(id));
    if (p4) return p4;

    // Pass 5: Any remaining item in current cycle (NEVER wraps early while cycleQueue is non-empty!)
    if (prefer) {
      const p5 = pickFromCycle((cand) => prefer(cand));
      if (p5) return p5;
    }

    const fallback = this.cycleQueue.pop();
    if (fallback) {
      this.markDrawn(fallback, currentTurn, false);
      return fallback;
    }

    return null;
  }

  public drawBatch(
    count: number,
    currentTurn: number,
    options?: {
      excludeIds?: Set<string>;
      softDeprioritizeIds?: Set<string>;
      canAdd?: (item: T, pickedSoFar: T[]) => boolean;
    }
  ): T[] {
    const result: T[] = [];
    const batchExcluded = new Set<string>(options?.excludeIds ?? []);
    const maxTries = Math.min(this.pool.length + 6, count * 6);

    for (let attempt = 0; attempt < maxTries && result.length < count; attempt++) {
      const candidate = this.draw(currentTurn, {
        excludeIds: batchExcluded,
        softDeprioritizeIds: options?.softDeprioritizeIds,
        allowRetry: false,
        deferRefillIfEmpty: true,
        prefer: options?.canAdd ? (item) => options.canAdd!(item, result) : undefined,
      });
      if (!candidate) break;
      const id = this.getId(candidate);
      batchExcluded.add(id);
      if (!options?.canAdd || options.canAdd(candidate, result)) {
        result.push(candidate);
      } else {
        this.deferBackToCycle(candidate);
      }
    }

    return result;
  }
}

/**
 * Balanced Format Bag: cycles evenly across enabled formats in shuffled order
 * so formats stay varied without clustering or over-hitting sentence/pair formats.
 */
export class FormatBag<F extends string> {
  private queue: F[] = [];
  private lastChosen: F | null = null;

  public next(enabled: F[], allowFilter?: (fmt: F) => boolean, rareFormats?: Set<F>): F {
    const filtered = allowFilter ? enabled.filter(allowFilter) : enabled;
    const pool = filtered.length > 0 ? filtered : enabled;
    if (pool.length === 1) {
      this.lastChosen = pool[0];
      return pool[0];
    }

    // Keep queue aligned with current allowed pool
    const poolSet = new Set(pool);
    this.queue = this.queue.filter((f) => poolSet.has(f));

    if (this.queue.length === 0) {
      // Single pass per cycle, with rareFormats appearing once every 2 bags (unless alone)
      const baseItems = pool.filter(
        (f) => !rareFormats?.has(f) || Math.random() < 0.45 || pool.length <= 2
      );
      const bagItems = baseItems.length > 0 ? baseItems : pool;
      this.queue = shuffleArray(bagItems);
      // Avoid immediate consecutive repeat across bag seam
      if (
        this.lastChosen &&
        this.queue.length > 1 &&
        this.queue[this.queue.length - 1] === this.lastChosen
      ) {
        const swapIdx = 0;
        const lastIdx = this.queue.length - 1;
        [this.queue[swapIdx], this.queue[lastIdx]] = [this.queue[lastIdx], this.queue[swapIdx]];
      }
    }

    // Prefer picking one != lastChosen
    for (let i = this.queue.length - 1; i >= 0; i--) {
      if (this.queue[i] !== this.lastChosen) {
        const [picked] = this.queue.splice(i, 1);
        this.lastChosen = picked;
        return picked;
      }
    }

    const picked = this.queue.pop() ?? pool[0];
    this.lastChosen = picked;
    return picked;
  }
}

/**
 * Cross-Format & Cross-Deck Concept Coordinator.
 */
export class ConceptTracker {
  private entries = new Map<string, { lastTurn: number; cooldown: number }>();

  public recordConcept(keys: Array<string | undefined | null>, turn: number, cooldown: number): void {
    const safeCooldown = Math.max(0, cooldown);
    for (const raw of keys) {
      if (!raw) continue;
      const key = raw.trim();
      if (!key) continue;
      const existing = this.entries.get(key);
      if (!existing || turn >= existing.lastTurn) {
        this.entries.set(key, {
          lastTurn: turn,
          cooldown: Math.max(safeCooldown, existing?.cooldown ?? 0),
        });
      }
    }
  }

  public isKeyHot(key: string | undefined | null, currentTurn: number): boolean {
    if (!key) return false;
    const rec = this.entries.get(key.trim());
    if (!rec) return false;
    return currentTurn - rec.lastTurn <= rec.cooldown;
  }

  public isAnyHot(keys: Array<string | undefined | null>, currentTurn: number): boolean {
    for (const k of keys) {
      if (this.isKeyHot(k, currentTurn)) return true;
    }
    return false;
  }

  public getHotIdsByPrefix(prefix: string, currentTurn: number): Set<string> {
    const hot = new Set<string>();
    for (const [key, rec] of this.entries.entries()) {
      if (key.startsWith(prefix) && currentTurn - rec.lastTurn <= rec.cooldown) {
        hot.add(key.slice(prefix.length));
      }
    }
    return hot;
  }
}

/**
 * Rotates evenly across multiple sub-items belonging to the same parent curriculum entry.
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

  constructor(initialPrompts: string[] = [], maxWindow = 200) {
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
