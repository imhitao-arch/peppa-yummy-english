import React from 'react';
import { ArrowLeft, Star, Volume2, VolumeX, Map, BookOpen, Utensils, Award } from 'lucide-react';
import { audioManager } from '../../utils/audioManager';

const NAV_ITEMS = [
  { id: 'map', label: '美食地图', icon: Map, ready: true },
  { id: 'flashcards', label: '识字跟读', icon: BookOpen, ready: true },
  { id: 'games', label: '烹饪游戏', icon: Utensils, ready: false, phase: 'Phase 4' },
  { id: 'stickers', label: '贴纸墙', icon: Award, ready: false, phase: 'Phase 5' },
];

export function TopNavBar({
  view,
  onBackToMap,
  totalStars = 0,
  muted,
  onToggleMute,
  onSelectNav,
}) {
  const handleToggleMute = () => {
    const next = !muted;
    if (!next) {
      audioManager.setMuted(false);
      audioManager.playPop();
    } else {
      audioManager.setMuted(true);
    }
    onToggleMute(next);
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b-4 border-white/80 bg-white/85 px-3 py-2.5 backdrop-blur-md sm:px-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          {/* 左侧：返回地图 / Logo */}
          <div className="flex items-center gap-2.5">
            {view !== 'map' ? (
              <button
                type="button"
                onClick={() => {
                  audioManager.playPop();
                  onBackToMap();
                }}
                className="toy-press flex min-h-[46px] items-center gap-1.5 rounded-2xl border-b-4 border-peppa-sky-dark bg-peppa-sky px-3.5 py-2 text-sm font-bold text-white sm:text-base"
              >
                <ArrowLeft className="h-5 w-5" />
                <span className="hidden sm:inline">回地图</span>
              </button>
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-peppa-pink-soft text-2xl shadow-inner">
                🐷
              </span>
            )}
            <div className="leading-tight">
              <div className="text-base font-bold text-peppa-pink-dark sm:text-xl">
                Peppa Yummy
              </div>
              <div className="text-[11px] font-bold text-peppa-cocoa/60 sm:text-xs">
                小猪佩奇美食英语
              </div>
            </div>
          </div>

          {/* 中间：平板/桌面端阶段导航 */}
          <nav className="hidden items-center gap-1.5 rounded-full bg-peppa-cream p-1.5 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                (item.id === 'map' && (view === 'map' || view === 'episode')) ||
                (item.id === 'flashcards' && view === 'learn');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    audioManager.playPop();
                    onSelectNav(item);
                  }}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold transition ${
                    isActive
                      ? 'bg-peppa-pink text-white shadow-sm'
                      : 'text-peppa-cocoa/70 hover:bg-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {!item.ready && (
                    <span className="rounded-full bg-peppa-butter-soft px-1.5 py-0.5 text-[10px] text-peppa-cocoa/70">
                      {item.phase}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* 右侧：星星 & 静音大按钮 */}
          <div className="flex items-center gap-2">
            <div className="flex min-h-[44px] items-center gap-1.5 rounded-full border-2 border-peppa-butter bg-peppa-butter-soft px-3.5 py-1 font-bold text-peppa-cocoa">
              <Star className="h-5 w-5 fill-peppa-butter text-peppa-butter-dark" />
              <span className="text-base tabular-nums">{totalStars}</span>
            </div>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? '开启声音' : '静音'}
              className={`toy-press flex h-11 w-11 items-center justify-center rounded-2xl border-b-4 text-white ${
                muted
                  ? 'border-stone-400 bg-stone-300'
                  : 'border-peppa-mint-dark bg-peppa-mint text-peppa-cocoa'
              }`}
            >
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* 手机/竖屏 iPad 底部大图标导航栏 */}
      <nav className="pb-safe fixed bottom-0 left-0 right-0 z-30 border-t-4 border-white bg-white/95 px-2 pt-1.5 shadow-[0_-6px_20px_rgba(75,54,44,0.08)] backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              (item.id === 'map' && (view === 'map' || view === 'episode')) ||
              (item.id === 'flashcards' && view === 'learn');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  audioManager.playPop();
                  onSelectNav(item);
                }}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-bold transition ${
                  isActive ? 'bg-peppa-pink-soft text-peppa-pink-dark' : 'text-peppa-cocoa/65'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
