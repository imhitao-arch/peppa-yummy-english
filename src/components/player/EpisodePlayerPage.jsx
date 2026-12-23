import React, { useState, useCallback, useEffect } from 'react';
import { BookOpen, Utensils, Sparkles } from 'lucide-react';
import { VideoStage } from './VideoStage';
import { InteractiveTranscript } from './InteractiveTranscript';
import { VocabPopoverModal } from './VocabPopoverModal';
import { audioManager } from '../../utils/audioManager';

export function EpisodePlayerPage({
  episode,
  progress,
  onWordExplored,
  onSentencePracticed,
  onOpenLearn,
  onUpcomingFeature,
}) {
  const sentences = episode.sentences || [];
  const vocabulary = episode.vocabulary || [];

  const [sourceMode, setSourceMode] = useState('storybook');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLooping, setIsLooping] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [selectedVocab, setSelectedVocab] = useState(null);
  const [externalSeekSignal, setExternalSeekSignal] = useState(null);

  // 切换剧集时复位播放状态
  useEffect(() => {
    setActiveIndex(0);
    setIsLooping(false);
    setSelectedVocab(null);
    setExternalSeekSignal(null);
  }, [episode.id]);

  // 根据视频当前时间自动同步高亮台词
  const handleTimeSync = useCallback(
    (time) => {
      if (isLooping) return;
      const foundIdx = sentences.findIndex((s) => time >= s.start - 0.1 && time <= s.end + 0.15);
      if (foundIdx !== -1 && foundIdx !== activeIndex) {
        setActiveIndex(foundIdx);
      }
    },
    [sentences, activeIndex, isLooping]
  );

  // 点击控制栏上/下一句或绘本进度点
  const handleSelectIndex = useCallback(
    (nextIdx, { triggerSeek = false } = {}) => {
      const clamped = Math.max(0, Math.min(sentences.length - 1, nextIdx));
      const target = sentences[clamped];
      setActiveIndex(clamped);
      if (target) {
        onSentencePracticed?.(episode.id, target.id, sentences.length);
        if (triggerSeek) {
          setExternalSeekSignal({ time: target.start, sentenceIndex: clamped, ts: Date.now() });
        }
      }
    },
    [sentences, episode.id, onSentencePracticed]
  );

  // 点击台词：跳转并开启 A-B 单句循环复读
  const handleSelectSentence = useCallback(
    (idx, sentence) => {
      setActiveIndex(idx);
      setIsLooping(true);
      onSentencePracticed?.(episode.id, sentence.id, sentences.length);
      setExternalSeekSignal({ time: sentence.start, sentenceIndex: idx, ts: Date.now() });
    },
    [episode.id, sentences.length, onSentencePracticed]
  );

  // 点击高亮食物词：打开单词卡并记录已探索
  const handleSelectVocab = useCallback(
    (vocab) => {
      setSelectedVocab(vocab);
      onWordExplored?.(vocab.word);
    },
    [onWordExplored]
  );

  // 从单词卡片跳转到对应原句
  const handleJumpToTimestamp = useCallback(
    (vocab) => {
      const idx = sentences.findIndex(
        (s) => s.id === vocab.sentenceId || Math.abs(s.start - vocab.timestamp) < 0.2
      );
      const targetIdx = idx >= 0 ? idx : 0;
      const target = sentences[targetIdx];
      if (!target) return;
      setActiveIndex(targetIdx);
      setIsLooping(true);
      setExternalSeekSignal({ time: target.start, sentenceIndex: targetIdx, ts: Date.now() });
    },
    [sentences]
  );

  const exploredInEp = vocabulary.filter((v) => progress.exploredWords?.[v.word]).length;

  return (
    <div className="mx-auto w-full max-w-6xl px-3 pb-28 pt-4 sm:px-5 md:pb-12">
      {/* 剧集头信息卡片 */}
      <div
        style={{ backgroundColor: episode.mapNode?.themeColor || '#FFE3EE' }}
        className="mb-4 flex flex-col gap-3 rounded-[30px] border-4 border-white p-4 toy-shadow sm:flex-row sm:items-center sm:justify-between sm:p-5"
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-white text-4xl shadow-sm">
            {episode.coverEmoji}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-peppa-cocoa/60">
              <span>
                第 {episode.order} 关 · {episode.mapNode?.nameEn}
              </span>
              <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] text-peppa-pink-dark">
                {episode.seriesLabelZh || '美食专题'}
              </span>
            </div>
            <h1 className="text-xl font-bold text-peppa-cocoa sm:text-2xl">{episode.titleZh}</h1>
            <p className="mt-0.5 text-xs font-bold text-peppa-cocoa/70 sm:text-sm">
              {episode.summaryZh}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 rounded-2xl bg-white/85 px-4 py-2 text-sm font-bold text-peppa-cocoa shadow-sm">
          <Sparkles className="h-4 w-4 text-peppa-butter-dark" />
          <span>
            已学单词 {exploredInEp} / {vocabulary.length}
          </span>
        </div>
      </div>

      {/* 主学习布局：平板横屏/桌面左右双栏，手机端上下堆叠 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <VideoStage
            episode={episode}
            sentences={sentences}
            activeIndex={activeIndex}
            isLooping={isLooping}
            playbackRate={playbackRate}
            onToggleLoop={() => setIsLooping((v) => !v)}
            onToggleSpeed={() => setPlaybackRate((r) => (r === 1 ? 0.75 : 1))}
            onSelectIndex={handleSelectIndex}
            onTimeSync={handleTimeSync}
            sourceMode={sourceMode}
            onSourceModeChange={setSourceMode}
            externalSeekSignal={externalSeekSignal}
          />

          {/* 后续阶段入口（Phase 3 已上线，Phase 4 预告） */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                audioManager.playSparkle();
                onOpenLearn?.(episode.id, 'flashcards');
              }}
              className="toy-press flex items-center gap-3 rounded-[26px] border-4 border-white border-b-peppa-mint-dark bg-peppa-mint-soft p-4 text-left shadow-sm hover:brightness-105"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-peppa-mint-dark shadow-sm">
                <BookOpen className="h-6 w-6" />
              </span>
              <div>
                <div className="text-sm font-bold text-peppa-cocoa">
                  识字卡片 & AI 跟读
                </div>
                <div className="text-xs font-bold text-peppa-mint-dark">
                  ✨ 立即练习 · 1~3星泥坑欢呼打分
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                audioManager.playPop();
                onUpcomingFeature('佩奇烹饪游戏 & 听音选图', 'Phase 4');
              }}
              className="toy-press flex items-center gap-3 rounded-[26px] border-4 border-white border-b-peppa-butter-dark bg-peppa-butter-soft p-4 text-left shadow-sm"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-peppa-butter-dark shadow-sm">
                <Utensils className="h-6 w-6" />
              </span>
              <div>
                <div className="text-sm font-bold text-peppa-cocoa">
                  听音喂食 & 烹饪厨房
                </div>
                <div className="text-xs font-bold text-peppa-cocoa/60">
                  Phase 4 即将解锁 · {episode.cookingRecipe?.titleZh || '小游戏'}
                </div>
              </div>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <InteractiveTranscript
            episode={episode}
            sentences={sentences}
            vocabulary={vocabulary}
            activeIndex={activeIndex}
            isLooping={isLooping}
            exploredWords={progress.exploredWords}
            onSelectSentence={handleSelectSentence}
            onSelectVocab={handleSelectVocab}
          />
        </div>
      </div>

      {/* 词汇卡片弹窗 */}
      <VocabPopoverModal
        vocab={selectedVocab}
        onClose={() => setSelectedVocab(null)}
        onJumpToTimestamp={handleJumpToTimestamp}
      />
    </div>
  );
}
