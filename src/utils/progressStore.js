/**
 * LocalStorage 学习进度存储（兼容 Phase 2~5）
 */

const STORAGE_KEY = 'peppa_yummy_progress_v1';

const DEFAULT_PROGRESS = {
  totalStars: 0,
  exploredWords: {}, // { [word]: true }
  masteredWords: {}, // { [word]: true } （跟读获得 >= 2 颗星）
  pronunciationScores: {}, // { [itemId]: bestStars (1..3) }
  completedSentences: {}, // { [episodeId]: [sentenceId, ...] }
  episodeStars: {}, // { [episodeId]: 0..3 }
  unlockedStickers: [],
  dailyMinutes: 0,
  lastActiveDate: '',
};

export function loadProgress() {
  if (typeof window === 'undefined') return { ...DEFAULT_PROGRESS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      exploredWords: parsed.exploredWords || {},
      masteredWords: parsed.masteredWords || {},
      pronunciationScores: parsed.pronunciationScores || {},
      completedSentences: parsed.completedSentences || {},
      episodeStars: parsed.episodeStars || {},
      unlockedStickers: Array.isArray(parsed.unlockedStickers) ? parsed.unlockedStickers : [],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(next) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 忽略隐私模式下存储受限
  }
}

export function markWordExplored(prev, word) {
  if (!word || prev.exploredWords[word]) return prev;
  const next = {
    ...prev,
    totalStars: prev.totalStars + 1,
    exploredWords: {
      ...prev.exploredWords,
      [word]: true,
    },
    lastActiveDate: new Date().toISOString().slice(0, 10),
  };
  saveProgress(next);
  return next;
}

export function markSentencePracticed(prev, episodeId, sentenceId, totalSentences = 8) {
  if (!episodeId || !sentenceId) return prev;
  const existing = prev.completedSentences[episodeId] || [];
  if (existing.includes(sentenceId)) return prev;

  const updatedList = [...existing, sentenceId];
  const ratio = updatedList.length / Math.max(1, totalSentences);
  const newEpStars = Math.min(3, Math.max(prev.episodeStars[episodeId] || 0, Math.ceil(ratio * 3)));
  const prevEpStars = prev.episodeStars[episodeId] || 0;

  const next = {
    ...prev,
    totalStars: prev.totalStars + Math.max(0, newEpStars - prevEpStars),
    completedSentences: {
      ...prev.completedSentences,
      [episodeId]: updatedList,
    },
    episodeStars: {
      ...prev.episodeStars,
      [episodeId]: newEpStars,
    },
    lastActiveDate: new Date().toISOString().slice(0, 10),
  };
  saveProgress(next);
  return next;
}

/**
 * 记录一次跟读发音星级结果（1~3星），并按提升差值累加总星星。
 */
export function recordPronunciationResult(prev, { itemId, stars = 1, word = null }) {
  const clampedStars = Math.max(1, Math.min(3, Math.round(stars)));
  const prevBest = prev.pronunciationScores?.[itemId] || 0;
  const delta = clampedStars > prevBest ? clampedStars - prevBest : 0;

  const nextMastered = { ...(prev.masteredWords || {}) };
  if (word && clampedStars >= 2) {
    nextMastered[word] = true;
  }

  const nextExplored = { ...(prev.exploredWords || {}) };
  if (word) {
    nextExplored[word] = true;
  }

  const next = {
    ...prev,
    totalStars: prev.totalStars + delta,
    exploredWords: nextExplored,
    masteredWords: nextMastered,
    pronunciationScores: {
      ...(prev.pronunciationScores || {}),
      [itemId]: Math.max(prevBest, clampedStars),
    },
    lastActiveDate: new Date().toISOString().slice(0, 10),
  };
  saveProgress(next);
  return next;
}
