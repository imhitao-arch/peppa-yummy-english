/**
 * Phase 3: 面向 5 岁儿童的 AI 发音匹配度评估工具（纯前端，零后端依赖）
 * - 使用 Levenshtein 编辑距离相似度 (45%) + 关键词/词袋命中率 (55%)
 * - 内置儿童常见语音识别同音词容错（如 flower -> flour, pair -> pear, icecream -> ice cream）
 * - 始终给予 1~3 颗星的正向鼓励评价，绝不出现 0 星或打击自信心的提示
 */

const HOMOPHONE_MAP = {
  flower: 'flour',
  pair: 'pear',
  pee: 'pea',
  pees: 'peas',
  bred: 'bread',
  icecream: 'ice cream',
  veggie: 'vegetable',
  veggies: 'vegetable',
  strawberries: 'strawberry',
  blackberries: 'blackberry',
  cherries: 'cherry',
  tomatoes: 'tomato',
  potatoes: 'potato',
  pancakes: 'pancake',
  apples: 'apple',
  bananas: 'banana',
  oranges: 'orange',
  grapes: 'grape',
  pears: 'pear',
  carrots: 'carrot',
  eggs: 'egg',
  mushrooms: 'mushroom',
  smoothies: 'smoothie',
  popsicles: 'popsicle',
  scoops: 'scoop',
  cones: 'cone',
  pizzas: 'pizza',
  cakes: 'cake',
  sandwiches: 'sandwich',
  cups: 'cup',
  bowls: 'bowl',
  baskets: 'basket',
};

const CONTRACTIONS = [
  [/\blet['’]s\b/g, 'let us'],
  [/\bdon['’]t\b/g, 'do not'],
  [/\bit['’]s\b/g, 'it is'],
  [/\bi['’]m\b/g, 'i am'],
  [/\bwe['’]re\b/g, 'we are'],
  [/\bthat['’]s\b/g, 'that is'],
];

export function normalizeSpeechText(text = '') {
  let clean = String(text).toLowerCase();
  for (const [pattern, replacement] of CONTRACTIONS) {
    clean = clean.replace(pattern, replacement);
  }
  clean = clean
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return '';
  return clean
    .split(' ')
    .map((tok) => HOMOPHONE_MAP[tok] || tok)
    .join(' ');
}

function canonicalToken(token) {
  const mapped = HOMOPHONE_MAP[token] || token;
  if (mapped.length > 4 && mapped.endsWith('ies')) {
    return `${mapped.slice(0, -3)}y`;
  }
  if (mapped.length > 4 && mapped.endsWith('es')) {
    return mapped.slice(0, -2);
  }
  if (mapped.length > 3 && mapped.endsWith('s')) {
    return mapped.slice(0, -1);
  }
  return mapped;
}

export function levenshteinDistance(a = '', b = '') {
  const s = String(a);
  const t = String(b);
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;

  const prev = new Array(t.length + 1);
  const curr = new Array(t.length + 1);
  for (let j = 0; j <= t.length; j += 1) prev[j] = j;

  for (let i = 1; i <= s.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= t.length; j += 1) prev[j] = curr[j];
  }
  return prev[t.length];
}

export function levenshteinSimilarity(a = '', b = '') {
  const na = normalizeSpeechText(a);
  const nb = normalizeSpeechText(b);
  if (!na && !nb) return 1;
  if (!na || !nb) return 0;
  const maxLen = Math.max(na.length, nb.length);
  return Math.max(0, 1 - levenshteinDistance(na, nb) / maxLen);
}

const PRAISE_BANK = {
  muddy_puddle: [
    { en: 'Hooray! Jump in a muddy puddle!', zh: '太棒啦！和佩奇一起开心跳泥坑欢呼！' },
    { en: 'Brilliant! You sound just like Peppa!', zh: '哇！你的英语发音超级像小猪佩奇！' },
    { en: 'Yummy! Three shiny golden stars for you!', zh: '满天小星星！宝贝读得又清楚又响亮！' },
  ],
  great: [
    { en: 'Great job! Very good try!', zh: '读得很棒哦！再大声一点就满星啦！' },
    { en: 'Well done, little chef!', zh: '小厨师真厉害，已经读对好多单词啦！' },
  ],
  encourage: [
    { en: 'Nice try! Let us listen and say it again!', zh: '勇敢开口真棒！点小喇叭听一听再试一次～' },
    { en: 'You are so brave! One more yummy try!', zh: '宝贝开口就是最棒的！跟着佩奇再来一遍吧！' },
  ],
};

function pickPraise(level, seedText = '') {
  const list = PRAISE_BANK[level] || PRAISE_BANK.encourage;
  const idx = Math.abs(
    String(seedText)
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  ) % list.length;
  return list[idx];
}

function scoreSingleCandidate(targetText, candidateText, keywords = []) {
  const normTarget = normalizeSpeechText(targetText);
  const normCand = normalizeSpeechText(candidateText);
  const rawTargetWords = String(targetText)
    .replace(/[^a-zA-Z0-9\s'’]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (!normTarget || !normCand) {
    return {
      score: 10,
      bestTranscript: candidateText || '',
      wordResults: rawTargetWords.map((word) => ({ word, matched: false })),
      similarity: 0,
      keywordHitRate: 0,
    };
  }

  const targetTokens = normTarget.split(' ').filter(Boolean);
  const candTokens = normCand.split(' ').filter(Boolean);
  const candCanonSet = new Set(candTokens.map(canonicalToken));

  // 单句/单词编辑距离相似度
  const similarity = levenshteinSimilarity(normTarget, normCand);

  // 单词命中率（若传入关键词列表则同时提升关键词权重）
  const keywordSet = new Set(
    (keywords || [])
      .flatMap((k) => normalizeSpeechText(k).split(' '))
      .map(canonicalToken)
      .filter(Boolean)
  );

  let matchedCount = 0;
  let weightedMatched = 0;
  let weightedTotal = 0;

  const wordResults = rawTargetWords.map((displayWord) => {
    const clean = normalizeSpeechText(displayWord).split(' ')[0] || '';
    const canon = canonicalToken(clean);
    const weight = keywordSet.has(canon) ? 1.5 : 1;
    weightedTotal += weight;

    let matched = candCanonSet.has(canon);
    if (!matched && clean.length >= 3) {
      // 允许 1~2 个字母以内的模糊发音匹配（更适合 5 岁儿童语音识别）
      matched = candTokens.some((ct) => {
        if (Math.abs(ct.length - clean.length) > 2) return false;
        return levenshteinSimilarity(ct, clean) >= 0.72;
      });
    }

    if (matched) {
      matchedCount += 1;
      weightedMatched += weight;
    }
    return { word: displayWord, matched };
  });

  const keywordHitRate =
    weightedTotal > 0 ? weightedMatched / weightedTotal : matchedCount / Math.max(1, targetTokens.length);

  // 单词模式下若直接包含目标词（例如宝宝说了 "a strawberry"），直接高分通过
  const isSingleWordTarget = targetTokens.length <= 2;
  let combined = similarity * 0.45 + keywordHitRate * 0.55;
  if (isSingleWordTarget && keywordHitRate >= 1) {
    combined = Math.max(combined, 0.92);
  }

  const score = Math.round(Math.max(0, Math.min(100, combined * 100)));
  return {
    score,
    bestTranscript: String(candidateText).trim(),
    wordResults,
    similarity: Number(similarity.toFixed(2)),
    keywordHitRate: Number(keywordHitRate.toFixed(2)),
  };
}

/**
 * 对 Web Speech API 返回的候选列表进行综合评分，输出 1~3 星正向鼓励结果。
 */
export function evaluatePronunciation(targetText, alternatives, keywords = []) {
  const candidates = Array.isArray(alternatives)
    ? alternatives.filter((x) => typeof x === 'string' && x.trim().length > 0)
    : typeof alternatives === 'string' && alternatives.trim().length > 0
    ? [alternatives]
    : [];

  if (!candidates.length) {
    const praise = pickPraise('encourage', targetText);
    return {
      score: 0,
      stars: 1,
      level: 'encourage',
      bestTranscript: '',
      wordResults: String(targetText)
        .replace(/[^a-zA-Z0-9\s'’]/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => ({ word, matched: false })),
      praiseEn: praise.en,
      praiseZh: praise.zh,
    };
  }

  let best = null;
  for (const cand of candidates) {
    const res = scoreSingleCandidate(targetText, cand, keywords);
    if (!best || res.score > best.score) {
      best = res;
    }
  }

  // 5 岁儿童正向鼓励星级门槛（永远 >= 1 星）
  let stars = 1;
  let level = 'encourage';
  if (best.score >= 70) {
    stars = 3;
    level = 'muddy_puddle';
  } else if (best.score >= 40) {
    stars = 2;
    level = 'great';
  }

  const praise = pickPraise(level, best.bestTranscript || targetText);
  return {
    score: best.score,
    stars,
    level,
    bestTranscript: best.bestTranscript,
    wordResults: best.wordResults,
    similarity: best.similarity,
    keywordHitRate: best.keywordHitRate,
    praiseEn: praise.en,
    praiseZh: praise.zh,
  };
}
