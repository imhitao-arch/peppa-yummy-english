import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, Repeat, Languages, Sparkles } from 'lucide-react';
import { audioManager } from '../../utils/audioManager';

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = String(s % 60).padStart(2, '0');
  return `${m}:${rem}`;
}

/**
 * 构建词汇变体 -> vocab 对象的查找表与正则，用于高亮台词中的食物核心词。
 */
function buildVocabMatcher(vocabulary = []) {
  const tokenMap = new Map();
  const variants = [];

  for (const item of vocabulary) {
    const list = item.variants?.length ? item.variants : [item.word];
    for (const v of list) {
      const lower = String(v).toLowerCase();
      if (!tokenMap.has(lower)) {
        tokenMap.set(lower, item);
        variants.push(lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      }
    }
  }

  variants.sort((a, b) => b.length - a.length);
  const regex = variants.length ? new RegExp(`\\b(${variants.join('|')})\\b`, 'gi') : null;
  return { tokenMap, regex };
}

/**
 * 同步滚动双语台词本：
 * - 点击任意句子：立即跳转到该句并开启 A-B 循环复读
 * - 点击高亮食物词：弹出单词卡片并播放标准英音
 */
export function InteractiveTranscript({
  episode,
  sentences,
  vocabulary,
  activeIndex,
  isLooping,
  exploredWords,
  onSelectSentence,
  onSelectVocab,
}) {
  const [showZh, setShowZh] = useState(true);
  const rowRefs = useRef({});
  const matcher = useMemo(() => buildVocabMatcher(vocabulary), [vocabulary]);

  // 自动将当前播放句滚到视野中
  useEffect(() => {
    const active = sentences[activeIndex];
    if (!active) return;
    const node = rowRefs.current[active.id];
    if (node?.scrollIntoView) {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeIndex, sentences]);

  const renderHighlightedEnglish = (text) => {
    if (!matcher.regex) return text;
    const parts = [];
    let lastIndex = 0;
    const regex = new RegExp(matcher.regex.source, 'gi');
    let match = regex.exec(text);

    while (match !== null) {
      if (match.index > lastIndex) {
        parts.push(text.slice(lastIndex, match.index));
      }
      const rawToken = match[0];
      const vocab = matcher.tokenMap.get(rawToken.toLowerCase());
      if (vocab) {
        parts.push(
          <button
            key={`${match.index}-${rawToken}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              audioManager.playSparkle();
              onSelectVocab(vocab);
            }}
            className="mx-0.5 inline-flex items-center gap-1 rounded-xl border-2 border-peppa-butter-dark/40 bg-peppa-butter-soft px-2 py-0.5 font-bold text-peppa-pink-dark shadow-sm transition hover:scale-105 hover:bg-peppa-butter"
          >
            <span className="text-base leading-none">{vocab.emoji}</span>
            <span className="underline decoration-dotted decoration-2 underline-offset-2">
              {rawToken}
            </span>
          </button>
        );
      } else {
        parts.push(rawToken);
      }
      lastIndex = regex.lastIndex;
      match = regex.exec(text);
    }

    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex));
    }
    return parts;
  };

  return (
    <div className="toy-card flex h-full flex-col overflow-hidden border-white bg-white p-3.5 sm:p-4">
      {/* 标题与双语切换 */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-lg font-bold text-peppa-cocoa">
            <Sparkles className="h-5 w-5 text-peppa-butter-dark" />
            点读台词本
          </h2>
          <p className="text-xs font-bold text-peppa-cocoa/55">
            点句子循环复读 · 点彩色食物词学发音
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            audioManager.playPop();
            setShowZh((v) => !v);
          }}
          className="toy-press flex min-h-[40px] items-center gap-1.5 rounded-2xl border-b-4 border-peppa-berry-dark bg-peppa-berry px-3.5 py-1.5 text-xs font-bold text-white"
        >
          <Languages className="h-4 w-4" />
          <span>{showZh ? '中英双语' : '纯英文'}</span>
        </button>
      </div>

      {/* 本集核心食物词快捷横向条 */}
      <div className="kids-scroll mb-3 flex gap-2 overflow-x-auto pb-2">
        {vocabulary.map((vocab) => {
          const seen = Boolean(exploredWords?.[vocab.word]);
          return (
            <button
              key={vocab.id}
              type="button"
              onClick={() => {
                audioManager.playSparkle();
                onSelectVocab(vocab);
              }}
              className={`toy-press flex shrink-0 items-center gap-1.5 rounded-2xl border-2 px-3 py-1.5 text-sm font-bold transition ${
                seen
                  ? 'border-peppa-mint bg-peppa-mint-soft text-peppa-cocoa'
                  : 'border-peppa-pink-soft bg-peppa-cream text-peppa-cocoa'
              }`}
            >
              <span className="text-lg">{vocab.emoji}</span>
              <span>{vocab.word}</span>
              {seen && <span className="text-xs">⭐</span>}
            </button>
          );
        })}
      </div>

      {/* 台词滚动列表 */}
      <div className="kids-scroll max-h-[460px] flex-1 space-y-2.5 overflow-y-auto pr-1 lg:max-h-[540px]">
        {sentences.map((sentence, idx) => {
          const active = idx === activeIndex;
          return (
            <div
              key={sentence.id}
              ref={(el) => {
                rowRefs.current[sentence.id] = el;
              }}
              role="button"
              tabIndex={0}
              onClick={() => {
                audioManager.playPop();
                onSelectSentence(idx, sentence);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  audioManager.playPop();
                  onSelectSentence(idx, sentence);
                }
              }}
              className={`cursor-pointer rounded-[24px] border-2 border-b-4 p-3.5 transition sm:p-4 ${
                active
                  ? 'border-peppa-butter-dark bg-peppa-butter-soft shadow-md'
                  : 'border-peppa-cream bg-peppa-cream/60 hover:bg-peppa-pink-soft/40'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-lg shadow-sm">
                    {sentence.avatar || '🐷'}
                  </span>
                  <span className="text-xs font-bold text-peppa-cocoa/70">{sentence.speaker}</span>
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-bold text-peppa-cocoa/50 tabular-nums">
                    {formatTime(sentence.start)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {active && isLooping && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-peppa-pink px-2 py-0.5 text-[11px] font-bold text-white">
                      <Repeat className="h-3 w-3" />
                      复读
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label="单独朗读这一句"
                    onClick={(e) => {
                      e.stopPropagation();
                      audioManager.speak(sentence.en, { rate: 0.9, pitch: 1.12 });
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-peppa-pink-dark shadow-sm hover:scale-110"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="text-base font-bold leading-relaxed text-peppa-cocoa sm:text-lg">
                {renderHighlightedEnglish(sentence.en)}
              </div>

              {showZh && (
                <div className="mt-1 text-sm font-bold text-peppa-cocoa/65">{sentence.zh}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* 底部小贴士 */}
      <div className="mt-3 rounded-2xl bg-peppa-sky-soft/70 px-3 py-2 text-center text-xs font-bold text-peppa-sky-dark">
        💡 点击任意带表情的黄色单词，打开自然拼读卡片！ · {episode.mapNode?.name}
      </div>
    </div>
  );
}
