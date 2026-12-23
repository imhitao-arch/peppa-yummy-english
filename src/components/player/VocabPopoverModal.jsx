import React, { useEffect } from 'react';
import { Volume2, X, Film, Turtle, Headphones } from 'lucide-react';
import { audioManager } from '../../utils/audioManager';
import { KidButton } from '../common/KidButton';

const PHONICS_COLORS = [
  'bg-peppa-pink-soft text-peppa-pink-dark border-peppa-pink/40',
  'bg-peppa-sky-soft text-peppa-sky-dark border-peppa-sky/40',
  'bg-peppa-mint-soft text-peppa-cocoa border-peppa-mint-dark/40',
  'bg-peppa-butter-soft text-peppa-cocoa border-peppa-butter-dark/40',
];

/**
 * 点击台词中的高亮食物词后弹出的识字单词卡片（带自然拼读拆分、英音标准/慢速朗读与跳转视频）
 */
export function VocabPopoverModal({ vocab, onClose, onJumpToTimestamp }) {
  useEffect(() => {
    if (!vocab) return undefined;
    // 打开卡片自动轻声朗读一次英音单词
    const timer = setTimeout(() => {
      audioManager.speak(vocab.word, { rate: 0.9, pitch: 1.12 });
    }, 120);
    return () => clearTimeout(timer);
  }, [vocab]);

  if (!vocab) return null;

  const phonicsParts = String(vocab.phonics || vocab.word).split('-');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-peppa-cocoa/35 p-3 backdrop-blur-sm sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md animate-pop-in rounded-[36px] border-8 border-white bg-gradient-to-b from-peppa-cream to-white p-6 text-center toy-shadow"
      >
        {/* 关闭按钮 */}
        <button
          type="button"
          aria-label="关闭单词卡片"
          onClick={() => {
            audioManager.playPop();
            onClose();
          }}
          className="toy-press absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-peppa-cream text-peppa-cocoa/70 shadow-sm hover:text-peppa-cocoa"
        >
          <X className="h-6 w-6" />
        </button>

        {/* 超大食物图标 */}
        <div className="mx-auto mb-3 flex h-28 w-28 items-center justify-center rounded-full border-4 border-white bg-peppa-butter-soft text-7xl shadow-inner">
          <span className="animate-bounce-soft">{vocab.emoji}</span>
        </div>

        {/* 英文单词 + 音标 + 中文释义 */}
        <h3 className="text-4xl font-bold tracking-wide text-peppa-pink-dark">{vocab.word}</h3>
        <div className="mt-1 flex items-center justify-center gap-2 text-sm font-bold text-peppa-cocoa/60">
          <span>{vocab.phonetic}</span>
          <span>·</span>
          <span className="text-lg text-peppa-cocoa">{vocab.meaningZh}</span>
        </div>

        {/* 自然拼读拆分色块 */}
        <div className="my-4 flex flex-wrap items-center justify-center gap-2">
          {phonicsParts.map((part, idx) => (
            <React.Fragment key={`${part}-${idx}`}>
              <span
                className={`rounded-2xl border-2 px-3.5 py-1.5 text-xl font-bold ${
                  PHONICS_COLORS[idx % PHONICS_COLORS.length]
                }`}
              >
                {part}
              </span>
              {idx < phonicsParts.length - 1 && (
                <span className="text-lg font-bold text-peppa-cocoa/40">·</span>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* 朗读按钮组 */}
        <div className="grid grid-cols-2 gap-2.5">
          <KidButton
            variant="pink"
            silent
            onClick={() => audioManager.speak(vocab.word, { rate: 0.92, pitch: 1.12 })}
          >
            <Volume2 className="h-5 w-5" />
            <span>标准英音</span>
          </KidButton>
          <KidButton
            variant="mint"
            silent
            onClick={() => audioManager.speak(vocab.word, { rate: 0.65, pitch: 1.08 })}
          >
            <Turtle className="h-5 w-5" />
            <span>慢速跟读</span>
          </KidButton>
        </div>

        {/* 视频原句例句 */}
        {vocab.exampleEn && (
          <div className="mt-4 rounded-3xl border-2 border-peppa-sky-soft bg-peppa-sky-soft/45 p-3.5 text-left">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-bold text-peppa-sky-dark">本集原句</span>
              <button
                type="button"
                onClick={() => audioManager.speak(vocab.exampleEn, { rate: 0.9, pitch: 1.1 })}
                className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-peppa-sky-dark shadow-sm"
              >
                <Headphones className="h-3.5 w-3.5" />
                听例句
              </button>
            </div>
            <p className="text-sm font-bold text-peppa-cocoa">{vocab.exampleEn}</p>
            <p className="mt-0.5 text-xs font-bold text-peppa-cocoa/65">{vocab.exampleZh}</p>
          </div>
        )}

        {/* 跳到视频出现位置 */}
        <div className="mt-4">
          <KidButton
            variant="sky"
            className="w-full"
            onClick={() => {
              onJumpToTimestamp?.(vocab);
              onClose();
            }}
          >
            <Film className="h-5 w-5" />
            <span>跳到台词里听这句</span>
          </KidButton>
        </div>
      </div>
    </div>
  );
}
