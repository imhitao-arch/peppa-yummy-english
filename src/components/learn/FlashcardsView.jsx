import React, { useEffect, useState } from 'react';
import {
  Volume2,
  Turtle,
  Mic,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Star,
  Headphones,
} from 'lucide-react';
import { audioManager } from '../../utils/audioManager';
import { KidButton } from '../common/KidButton';

const PHONICS_COLORS = [
  'bg-peppa-pink-soft text-peppa-pink-dark border-peppa-pink/40',
  'bg-peppa-sky-soft text-peppa-sky-dark border-peppa-sky/40',
  'bg-peppa-mint-soft text-peppa-cocoa border-peppa-mint-dark/40',
  'bg-peppa-butter-soft text-peppa-cocoa border-peppa-butter-dark/40',
];

/**
 * 趣味识字卡片（Flashcards）：
 * 大食物图 + 自然拼读分色音节（点击可听） + 英式标准/慢速发音 + 翻面例句 + 一键跳转 AI 跟读
 */
export function FlashcardsView({ cards, progress, onWordExplored, onPracticeWord }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const safeIndex = Math.min(index, Math.max(0, cards.length - 1));
  const card = cards[safeIndex];

  useEffect(() => {
    setIndex(0);
    setFlipped(false);
  }, [cards.length]);

  useEffect(() => {
    if (!card) return;
    onWordExplored?.(card.word);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.word]);

  if (!card) {
    return (
      <div className="toy-card border-white p-10 text-center">
        <div className="text-5xl">🍽️</div>
        <p className="mt-2 font-bold text-peppa-cocoa">这一关还没有单词卡片哦～</p>
      </div>
    );
  }

  const phonicsParts = String(card.phonics || card.word).split('-');
  const bestStars = progress.pronunciationScores?.[`word-${card.word}`] || 0;
  const isMastered = Boolean(progress.masteredWords?.[card.word]);

  const goPrev = () => {
    audioManager.playPop();
    setFlipped(false);
    setIndex((prev) => (prev <= 0 ? cards.length - 1 : prev - 1));
  };

  const goNext = () => {
    audioManager.playPop();
    setFlipped(false);
    setIndex((prev) => (prev >= cards.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center">
      {/* 顶部进度条 */}
      <div className="mb-3 flex w-full items-center justify-between px-1">
        <span className="rounded-full bg-white px-3.5 py-1 text-sm font-bold text-peppa-cocoa shadow-sm">
          卡片 {safeIndex + 1} / {cards.length}
        </span>
        <span className="rounded-full bg-peppa-butter-soft px-3.5 py-1 text-xs font-bold text-peppa-cocoa">
          {card.episodeNameZh || '美食英语'}
        </span>
      </div>

      {/* 主识字大卡片 */}
      <div className="relative w-full animate-pop-in rounded-[38px] border-8 border-white bg-gradient-to-b from-white via-peppa-cream/60 to-white p-6 text-center toy-shadow sm:p-8">
        {/* 右上角星级/掌握皇冠 */}
        <div className="absolute right-4 top-4 flex items-center gap-0.5 rounded-full bg-peppa-butter-soft px-2.5 py-1">
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className={`h-4 w-4 ${
                n <= bestStars
                  ? 'fill-peppa-butter text-peppa-butter-dark'
                  : 'fill-white text-stone-300'
              }`}
            />
          ))}
        </div>

        {/* 翻面按钮 */}
        <button
          type="button"
          onClick={() => {
            audioManager.playPop();
            setFlipped((v) => !v);
          }}
          className="toy-press absolute left-4 top-4 inline-flex items-center gap-1 rounded-full bg-peppa-sky-soft px-3 py-1.5 text-xs font-bold text-peppa-sky-dark"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{flipped ? '看单词' : '看例句'}</span>
        </button>

        {!flipped ? (
          <div className="mt-6 flex flex-col items-center">
            {/* 超大食物图片（Emoji） */}
            <button
              type="button"
              onClick={() => {
                audioManager.playSparkle();
                audioManager.speak(card.word, { rate: 0.9, pitch: 1.14 });
              }}
              className="toy-press relative mb-4 flex h-36 w-36 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-peppa-butter-soft to-peppa-pink-soft text-8xl shadow-inner sm:h-44 sm:w-44 sm:text-9xl"
            >
              <span className="animate-bounce-soft">{card.emoji}</span>
              {isMastered && (
                <span className="absolute -right-1 -top-1 rounded-full bg-peppa-mint px-2.5 py-1 text-sm font-bold text-peppa-cocoa shadow-md">
                  👑
                </span>
              )}
            </button>

            <h2 className="text-4xl font-bold tracking-wide text-peppa-pink-dark sm:text-5xl">
              {card.word}
            </h2>
            <div className="mt-1.5 flex items-center justify-center gap-2 text-base font-bold text-peppa-cocoa/60">
              <span>{card.phonetic}</span>
              <span>·</span>
              <span className="text-xl text-peppa-cocoa">{card.meaningZh}</span>
            </div>

            {/* 可点击的自然拼读拆分音节 */}
            <div className="my-5 flex flex-wrap items-center justify-center gap-2">
              {phonicsParts.map((part, idx) => (
                <React.Fragment key={`${part}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playPop();
                      audioManager.speak(part, { rate: 0.72, pitch: 1.15 });
                    }}
                    className={`toy-press rounded-2xl border-2 px-4 py-2 text-2xl font-bold shadow-sm ${
                      PHONICS_COLORS[idx % PHONICS_COLORS.length]
                    }`}
                  >
                    {part}
                  </button>
                  {idx < phonicsParts.length - 1 && (
                    <span className="text-xl font-bold text-peppa-cocoa/35">·</span>
                  )}
                </React.Fragment>
              ))}
            </div>
            <p className="mb-4 text-xs font-bold text-peppa-cocoa/50">
              点一点彩色音节拼读，或点大图片听整词读音！
            </p>
          </div>
        ) : (
          <div className="mt-8 flex min-h-[270px] flex-col items-center justify-center rounded-[28px] bg-peppa-sky-soft/50 p-5 sm:p-7">
            <div className="mb-3 text-6xl">{card.emoji}</div>
            <span className="mb-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-peppa-sky-dark">
              来自：{card.episodeTitleZh}
            </span>
            <p className="text-xl font-bold leading-relaxed text-peppa-cocoa sm:text-2xl">
              {card.exampleEn}
            </p>
            <p className="mt-2 text-base font-bold text-peppa-cocoa/65">{card.exampleZh}</p>
            <KidButton
              variant="sky"
              className="mt-5"
              silent
              onClick={() => audioManager.speak(card.exampleEn, { rate: 0.9, pitch: 1.12 })}
            >
              <Headphones className="h-5 w-5" />
              <span>听佩奇读例句</span>
            </KidButton>
          </div>
        )}

        {/* 发音与跟读操作按钮 */}
        <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <KidButton
            variant="pink"
            silent
            onClick={() => audioManager.speak(card.word, { rate: 0.92, pitch: 1.12 })}
          >
            <Volume2 className="h-5 w-5" />
            <span>标准英音</span>
          </KidButton>
          <KidButton
            variant="mint"
            silent
            onClick={() => audioManager.speak(card.word, { rate: 0.62, pitch: 1.08 })}
          >
            <Turtle className="h-5 w-5" />
            <span>慢速拼读</span>
          </KidButton>
          <KidButton
            variant="butter"
            onClick={() => onPracticeWord?.(card)}
          >
            <Mic className="h-5 w-5" />
            <span>AI 跟读打分</span>
          </KidButton>
        </div>
      </div>

      {/* 上一张 / 下一张 大按钮 */}
      <div className="mt-4 flex w-full items-center justify-between gap-3">
        <KidButton variant="white" size="lg" onClick={goPrev} className="flex-1">
          <ChevronLeft className="h-6 w-6" />
          <span>上一张</span>
        </KidButton>
        <KidButton variant="sky" size="lg" onClick={goNext} className="flex-1">
          <span>下一张</span>
          <ChevronRight className="h-6 w-6" />
        </KidButton>
      </div>

      {/* 底部快捷缩略点选条 */}
      <div className="kids-scroll mt-4 flex w-full gap-2 overflow-x-auto pb-2">
        {cards.map((item, idx) => {
          const active = idx === safeIndex;
          const stars = progress.pronunciationScores?.[`word-${item.word}`] || 0;
          return (
            <button
              key={`${item.word}-${idx}`}
              type="button"
              onClick={() => {
                audioManager.playPop();
                setFlipped(false);
                setIndex(idx);
              }}
              className={`toy-press flex shrink-0 items-center gap-1.5 rounded-2xl border-2 px-3 py-1.5 text-sm font-bold ${
                active
                  ? 'border-peppa-pink bg-peppa-pink-soft text-peppa-pink-dark'
                  : 'border-white bg-white text-peppa-cocoa/80'
              }`}
            >
              <span className="text-lg">{item.emoji}</span>
              <span>{item.word}</span>
              {stars >= 2 && <span className="text-xs">⭐</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
