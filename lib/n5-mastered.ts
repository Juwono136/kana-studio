import { N5ProgressState, QuizConfig, QuizModule } from './cookie-session';
import { N5_GRAMMAR_ITEMS } from './n5-grammar-data';
import { N5_KANJI_ITEMS } from './n5-kanji-data';
import { N5_VOCAB_ITEMS } from './n5-vocab-data';

export type N5BucketKey = 'vocab' | 'kanji' | 'bunpou';

export interface N5MasteredPoolInfo {
  isN5Module: boolean;
  bucket: N5BucketKey | null;
  totalCurriculumInModule: number;
  totalMarkedInModule: number;
  availableInFilterCount: number;
  validIdsInModule: string[];
  validIdsInFilter: string[];
}

export function getN5BucketForModule(module?: QuizModule): N5BucketKey | null {
  if (module === 'n5_vocab') return 'vocab';
  if (module === 'n5_kanji') return 'kanji';
  if (module === 'n5_bunpou') return 'bunpou';
  return null;
}

export function sanitizeMasteredIds(ids?: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const unique = new Set<string>();
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim().slice(0, 64);
    if (cleaned.length > 0 && /^[a-zA-Z0-9_-]+$/.test(cleaned)) {
      unique.add(cleaned);
    }
    if (unique.size >= 1000) break;
  }
  return Array.from(unique);
}

export function getMasteredIdsForModule(
  module: QuizModule | undefined,
  n5Progress: N5ProgressState
): string[] {
  const bucket = getN5BucketForModule(module);
  if (!bucket) return [];
  return sanitizeMasteredIds(n5Progress[bucket]);
}

export function getN5MasteredPoolInfo(
  config: QuizConfig,
  n5Progress: N5ProgressState
): N5MasteredPoolInfo {
  const mod = config.module ?? 'kana';
  const bucket = getN5BucketForModule(mod);
  if (!bucket) {
    return {
      isN5Module: false,
      bucket: null,
      totalCurriculumInModule: 0,
      totalMarkedInModule: 0,
      availableInFilterCount: 0,
      validIdsInModule: [],
      validIdsInFilter: [],
    };
  }

  const masteredSet = new Set(getMasteredIdsForModule(mod, n5Progress));

  if (mod === 'n5_vocab') {
    const validInModule = N5_VOCAB_ITEMS.filter((v) => masteredSet.has(v.id));
    const validInFilter =
      config.category === 'all'
        ? validInModule
        : validInModule.filter((v) => v.category === config.category);

    return {
      isN5Module: true,
      bucket,
      totalCurriculumInModule: N5_VOCAB_ITEMS.length,
      totalMarkedInModule: validInModule.length,
      availableInFilterCount: validInFilter.length,
      validIdsInModule: validInModule.map((v) => v.id),
      validIdsInFilter: validInFilter.map((v) => v.id),
    };
  }

  if (mod === 'n5_kanji') {
    const validInModule = N5_KANJI_ITEMS.filter((k) => masteredSet.has(k.id));
    const validInFilter =
      config.category === 'all'
        ? validInModule
        : validInModule.filter((k) => k.category === config.category);

    return {
      isN5Module: true,
      bucket,
      totalCurriculumInModule: N5_KANJI_ITEMS.length,
      totalMarkedInModule: validInModule.length,
      availableInFilterCount: validInFilter.length,
      validIdsInModule: validInModule.map((k) => k.id),
      validIdsInFilter: validInFilter.map((k) => k.id),
    };
  }

  // n5_bunpou
  const validInModule = N5_GRAMMAR_ITEMS.filter((g) => masteredSet.has(g.id));
  let validInFilter = validInModule;

  if (Array.isArray(config.selectedGrammarIds) && config.selectedGrammarIds.length > 0) {
    const customSet = new Set(sanitizeMasteredIds(config.selectedGrammarIds));
    validInFilter = validInModule.filter((g) => customSet.has(g.id));
  } else if (config.category !== 'all') {
    validInFilter = validInModule.filter((g) => g.category === config.category);
  }

  return {
    isN5Module: true,
    bucket,
    totalCurriculumInModule: N5_GRAMMAR_ITEMS.length,
    totalMarkedInModule: validInModule.length,
    availableInFilterCount: validInFilter.length,
    validIdsInModule: validInModule.map((g) => g.id),
    validIdsInFilter: validInFilter.map((g) => g.id),
  };
}
