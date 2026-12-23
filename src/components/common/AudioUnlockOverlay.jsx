import React from 'react';
import { Volume2, VolumeX, Sparkles } from 'lucide-react';
import { audioManager } from '../../utils/audioManager';

/**
 * 首次进入全屏欢迎遮罩：
 * 解决 iPad Safari / 手机浏览器的 Autoplay 静音限制，只需孩子点一下大按钮即可开启全程英音配音。
 */
export function AudioUnlockOverlay({ onUnlock }) {
  const handleStart = (muted = false) => {
    audioManager.unlockAudio({ speakWelcome: !muted, muted });
    onUnlock({ muted });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-gradient-to-b from-peppa-sky-soft via-peppa-cream to-peppa-pink-soft p-5">
      {/* 漂浮装饰 */}
      <div className="pointer-events-none absolute left-6 top-8 animate-float text-5xl opacity-90 sm:text-6xl">
        ☁️
      </div>
      <div
        className="pointer-events-none absolute right-8 top-12 animate-float text-5xl opacity-90 sm:text-6xl"
        style={{ animationDelay: '0.9s' }}
      >
        ☀️
      </div>
      <div
        className="pointer-events-none absolute bottom-10 left-8 animate-bounce-soft text-5xl sm:text-6xl"
        style={{ animationDelay: '0.4s' }}
      >
        🍓
      </div>
      <div
        className="pointer-events-none absolute bottom-12 right-10 animate-bounce-soft text-5xl sm:text-6xl"
        style={{ animationDelay: '1.1s' }}
      >
        🍕
      </div>

      <div className="relative flex w-full max-w-lg animate-pop-in flex-col items-center rounded-[40px] border-8 border-white bg-white/90 px-7 py-10 text-center toy-shadow backdrop-blur-sm">
        <div className="mb-3 flex items-center gap-3 text-6xl sm:text-7xl">
          <span className="animate-wiggle">🐷</span>
          <span className="animate-bounce-soft">🥞</span>
        </div>

        <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-peppa-butter-soft px-4 py-1.5 text-sm font-bold text-peppa-cocoa">
          <Sparkles className="h-4 w-4 text-peppa-butter-dark" />
          5岁宝宝 · 互动美食英语
        </span>

        <h1 className="text-3xl font-bold tracking-tight text-peppa-pink-dark sm:text-4xl">
          Peppa Yummy English
        </h1>
        <p className="mt-2 text-lg font-bold text-peppa-cocoa/80">
          点一点佩奇，开启英语美食之旅！
        </p>

        <button
          type="button"
          onClick={() => handleStart(false)}
          className="toy-press mt-7 flex min-h-[76px] w-full max-w-sm items-center justify-center gap-3 rounded-[28px] border-b-[6px] border-peppa-pink-dark bg-peppa-pink px-6 py-4 text-2xl font-bold text-white shadow-lg hover:brightness-105"
        >
          <Volume2 className="h-8 w-8 shrink-0" />
          <span>开始冒险 Tap to Start!</span>
        </button>

        <button
          type="button"
          onClick={() => handleStart(true)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-peppa-cream px-4 py-2 text-sm font-bold text-peppa-cocoa/60 transition hover:text-peppa-cocoa"
        >
          <VolumeX className="h-4 w-4" />
          先静音进入
        </button>
      </div>
    </div>
  );
}
