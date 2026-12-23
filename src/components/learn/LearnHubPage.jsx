import React, { useMemo, useState } from 'react';
import { BookOpen, Mic, Crown } from 'lucide-react';
import { FlashcardsView } from './FlashcardsView';
import { PronunciationPractice } from './PronunciationPractice';
import { audioManager } from '../../utils/audioManager';

/**
 * Phase 3 识字与 AI 发音打分中心：
 * 可自由切换「全部 8 关」或某一关，并在「趣味识字卡片」与「AI 跟读打分」之间一键衔接。
 */
export function LearnHubPage({
  episodes,
  initialEpisodeId = 'all',
  initialMode = 'flashcards',
  progress,
  onWordExplored,
  onRecordResult,
}) {
  const [selectedEpId, setSelectedEpId] = useState(initialEpisodeId || 'all');
  const [mode, setMode] = useState(initialMode || 'flashcards');
  const [practiceWord, setPracticeWord] = useState(null);

  const scopedEpisodes = useMemo(() => {
    if (selectedEpId === 'all') return episodes;
    return episodes.filter((ep) => ep.id === selectedEpId);
  }, [episodes, selectedEpId]);

  // 合并单词并按英文词去重，保留来自哪一集的信息
  const wordItems = useMemo(() => {
    const map = new Map();
    for (const ep of scopedEpisodes) {
      for (const vocab of ep.vocabulary || []) {
        if (!map.has(vocab.word)) {
          map.set(vocab.word, {
            ...vocab,
            episodeId: ep.id,
            episodeTitleZh: ep.titleZh,
            episodeNameZh: ep.mapNode?.name || ep.titleZh,
          });
        }
      }
    }
    return Array.from(map.values());
  }, [scopedEpisodes]);

  const sentenceItems = useMemo(() => {
    const list = [];
    for (const ep of scopedEpisodes) {
      for (const s of ep.sentences || []) {
        list.push({
          ...s,
          id: `${ep.id}-${s.id}`,
          episodeNameZh: ep.mapNode?.name || ep.titleZh,
        });
      }
    }
    return list;
  }, [scopedEpisodes]);

  const masteredCount = wordItems.filter((w) => progress.masteredWords?.[w.word]).length;

  const handlePracticeWordFromCard = (card) => {
    setPracticeWord(card.word);
    setMode('pronunciation');
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 md:pb-12">
      {/* 顶部标题卡片 */}
      <section className="mb-5 flex flex-col gap-3 rounded-[34px] border-4 border-white bg-gradient-to-r from-peppa-mint-soft via-peppa-butter-soft to-peppa-pink-soft p-5 toy-shadow sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-peppa-cocoa sm:text-3xl">
            识字卡片 &amp; AI 跟读教室 🎤
          </h1>
          <p className="mt-1 text-sm font-bold text-peppa-cocoa/70">
            点自然拼读音节听英音，再大声跟读赢取 1~3 颗鼓励星星！
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-white/90 px-4 py-2.5 shadow-sm">
          <Crown className="h-6 w-6 text-peppa-butter-dark" />
          <div>
            <div className="text-[11px] font-bold text-peppa-cocoa/60">已跟读掌握</div>
            <div className="text-lg font-bold leading-none text-peppa-cocoa">
              {masteredCount} / {wordItems.length}
            </div>
          </div>
        </div>
      </section>

      {/* 模式切换 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 rounded-full bg-white p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => {
              audioManager.playPop();
              setMode('flashcards');
            }}
            className={`toy-press flex min-h-[44px] items-center gap-1.5 rounded-full px-5 py-2 text-sm font-bold transition ${
              mode === 'flashcards'
                ? 'bg-peppa-mint text-peppa-cocoa shadow-sm'
                : 'text-peppa-cocoa/65 hover:bg-peppa-cream'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>趣味识字卡片</span>
          </button>
          <button
            type="button"
            onClick={() => {
              audioManager.playPop();
              setMode('pronunciation');
            }}
            className={`toy-press flex min-h-[44px] items-center gap-1.5 rounded-full px-5 py-2 text-sm font-bold transition ${
              mode === 'pronunciation'
                ? 'bg-peppa-pink text-white shadow-sm'
                : 'text-peppa-cocoa/65 hover:bg-peppa-cream'
            }`}
          >
            <Mic className="h-4 w-4" />
            <span>AI 发音跟读打分</span>
          </button>
        </div>
      </div>

      {/* 剧集筛选条 */}
      <div className="kids-scroll mb-5 flex gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => {
            audioManager.playPop();
            setSelectedEpId('all');
            setPracticeWord(null);
          }}
          className={`toy-press shrink-0 rounded-full border-2 px-3.5 py-1.5 text-xs font-bold sm:text-sm ${
            selectedEpId === 'all'
              ? 'border-peppa-butter-dark bg-peppa-butter text-peppa-cocoa'
              : 'border-white bg-white text-peppa-cocoa/70'
          }`}
        >
          🌟 全部 8 关
        </button>
        {episodes.map((ep) => {
          const active = selectedEpId === ep.id;
          return (
            <button
              key={ep.id}
              type="button"
              onClick={() => {
                audioManager.playPop();
                setSelectedEpId(ep.id);
                setPracticeWord(null);
              }}
              className={`toy-press flex shrink-0 items-center gap-1 rounded-full border-2 px-3.5 py-1.5 text-xs font-bold sm:text-sm ${
                active
                  ? 'border-peppa-pink bg-peppa-pink-soft text-peppa-pink-dark'
                  : 'border-white bg-white text-peppa-cocoa/70'
              }`}
            >
              <span>{ep.coverEmoji}</span>
              <span>{ep.mapNode?.name}</span>
            </button>
          );
        })}
      </div>

      {/* 主体视图 */}
      {mode === 'flashcards' ? (
        <FlashcardsView
          cards={wordItems}
          progress={progress}
          onWordExplored={onWordExplored}
          onPracticeWord={handlePracticeWordFromCard}
        />
      ) : (
        <PronunciationPractice
          wordItems={wordItems}
          sentenceItems={sentenceItems}
          initialSubMode="words"
          initialWord={practiceWord}
          progress={progress}
          onRecordResult={onRecordResult}
        />
      )}
    </div>
  );
}
