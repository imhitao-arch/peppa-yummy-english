import React, { useMemo, useState } from 'react';
import { Star, Volume2, Play, Sparkles } from 'lucide-react';
import { audioManager } from '../../utils/audioManager';

const FILTER_TABS = [
  { id: 'all', label: '全部关卡', emoji: '🗺️' },
  { id: 'cooking', label: '烹饪烘焙', emoji: '🍳' },
  { id: 'fruit_veg', label: '水果蔬菜', emoji: '🍓' },
  { id: 'dessert', label: '冰淇淋甜品', emoji: '🍦' },
  { id: 'tales', label: 'Tales 短剧', emoji: '🎬' },
];

/**
 * 首页：美食冒险地图（关卡制）
 * 支持按「烹饪烘焙 / 水果蔬菜 / 冰淇淋甜品 / Tales 短剧」快速筛选 8 个官方主题关卡。
 */
export function FoodAdventureMap({ episodes, progress, onSelectEpisode }) {
  const [activeFilter, setActiveFilter] = useState('all');

  const filteredEpisodes = useMemo(() => {
    if (activeFilter === 'all') return episodes;
    return episodes.filter((ep) => ep.themeCategory === activeFilter);
  }, [episodes, activeFilter]);

  const handleListenIntro = (event, ep) => {
    event.stopPropagation();
    audioManager.playSparkle();
    audioManager.speak(ep.welcomeSpeech || `Welcome to ${ep.title}!`, { rate: 0.92, pitch: 1.15 });
  };

  const exploredCount = Object.keys(progress.exploredWords || {}).length;
  const masteredCount = Object.keys(progress.masteredWords || {}).length;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 md:pb-12">
      {/* 顶部欢迎横幅 */}
      <section className="relative mb-5 overflow-hidden rounded-[34px] border-4 border-white bg-gradient-to-r from-peppa-pink-soft via-peppa-butter-soft to-peppa-sky-soft p-5 toy-shadow sm:p-7">
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-xs font-bold text-peppa-pink-dark shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              官方 Peppa&apos;s Best Bites 合集 &amp; Tales 短剧（共 {episodes.length} 关）
            </div>
            <h1 className="text-2xl font-bold text-peppa-cocoa sm:text-3xl">
              美食英语冒险地图 🗺️
            </h1>
            <p className="mt-1 text-sm font-bold text-peppa-cocoa/70 sm:text-base">
              听动画、点食物单词、AI 跟读赢星星，收集全部美食贴纸！
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <div className="flex items-center gap-2 rounded-2xl bg-white/90 px-4 py-2.5 shadow-sm">
              <span className="text-2xl">⭐</span>
              <div>
                <div className="text-[11px] font-bold text-peppa-cocoa/60">获得星星</div>
                <div className="text-lg font-bold leading-none text-peppa-cocoa">
                  {progress.totalStars}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-2xl bg-white/90 px-4 py-2.5 shadow-sm">
              <span className="text-2xl">🍎</span>
              <div>
                <div className="text-[11px] font-bold text-peppa-cocoa/60">已学单词</div>
                <div className="text-lg font-bold leading-none text-peppa-cocoa">
                  {exploredCount}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-2xl bg-white/90 px-4 py-2.5 shadow-sm">
              <span className="text-2xl">🎤</span>
              <div>
                <div className="text-[11px] font-bold text-peppa-cocoa/60">跟读掌握</div>
                <div className="text-lg font-bold leading-none text-peppa-cocoa">
                  {masteredCount}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute -right-4 -top-4 animate-float text-6xl opacity-30 sm:text-8xl">
          🌈
        </div>
      </section>

      {/* 主题分类筛选条 */}
      <div className="kids-scroll mb-4 flex gap-2 overflow-x-auto pb-2">
        {FILTER_TABS.map((tab) => {
          const count =
            tab.id === 'all'
              ? episodes.length
              : episodes.filter((ep) => ep.themeCategory === tab.id).length;
          const active = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                audioManager.playPop();
                setActiveFilter(tab.id);
              }}
              className={`toy-press flex shrink-0 items-center gap-1.5 rounded-full border-b-4 px-4 py-2 text-sm font-bold transition ${
                active
                  ? 'border-peppa-pink-dark bg-peppa-pink text-white shadow-md'
                  : 'border-amber-200 bg-white text-peppa-cocoa hover:bg-peppa-butter-soft'
              }`}
            >
              <span className="text-base">{tab.emoji}</span>
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs ${
                  active ? 'bg-white/25 text-white' : 'bg-peppa-cream text-peppa-cocoa/70'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 冒险地图画布 */}
      <section className="relative overflow-hidden rounded-[38px] border-8 border-white bg-gradient-to-b from-[#BCEBFF] via-[#DCF8D6] to-[#B7ED9F] p-5 toy-shadow sm:p-7">
        {/* 装饰云朵、太阳与小树 */}
        <div className="pointer-events-none absolute left-5 top-4 animate-float text-4xl sm:text-5xl">
          ☁️
        </div>
        <div
          className="pointer-events-none absolute right-12 top-3 animate-float text-5xl sm:text-6xl"
          style={{ animationDelay: '0.8s' }}
        >
          ☀️
        </div>
        <div className="pointer-events-none absolute bottom-3 left-6 text-3xl opacity-75">
          🌳🌼
        </div>
        <div className="pointer-events-none absolute bottom-3 right-8 text-3xl opacity-75">
          🌻🏡
        </div>

        {/* 8 关均衡网格（桌面 4 列 x 2 行，平板 2 列） */}
        <div className="relative z-10 grid grid-cols-1 gap-x-4 gap-y-7 py-3 sm:grid-cols-2 lg:grid-cols-4">
          {filteredEpisodes.map((ep) => {
            const node = ep.mapNode || {};
            const stars = progress.episodeStars?.[ep.id] || 0;

            return (
              <div
                key={ep.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  audioManager.playPop();
                  onSelectEpisode(ep);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    audioManager.playPop();
                    onSelectEpisode(ep);
                  }
                }}
                style={{
                  borderColor: node.borderColor || '#FF7BAC',
                }}
                className="toy-press group relative flex cursor-pointer flex-col items-center rounded-[30px] border-4 border-b-[8px] bg-white/95 p-4 text-center shadow-lg transition hover:-translate-y-1"
              >
                {/* 关卡序号角标 */}
                <div
                  style={{ backgroundColor: node.accentColor || '#FF7BAC' }}
                  className="absolute -top-4 left-4 flex h-8 items-center rounded-full px-3 text-xs font-bold text-white shadow-md"
                >
                  第 {ep.order} 关
                </div>

                {/* 直接朗读欢迎语小喇叭 */}
                <button
                  type="button"
                  aria-label={`听${node.name}英语介绍`}
                  onClick={(e) => handleListenIntro(e, ep)}
                  className="toy-press absolute -top-4 right-3 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-peppa-butter text-peppa-cocoa shadow-md"
                >
                  <Volume2 className="h-4 w-4" />
                </button>

                {/* 系列标签 */}
                <div className="mt-2.5 inline-flex items-center rounded-full bg-peppa-cream px-2.5 py-0.5 text-[11px] font-bold text-peppa-cocoa/70">
                  {ep.seriesLabelZh || '美食专题'}
                </div>

                {/* 大食物主题徽章 */}
                <div
                  style={{ backgroundColor: node.themeColor || '#FFE3EE' }}
                  className="my-2.5 flex h-20 w-20 items-center justify-center rounded-full border-4 border-white text-5xl shadow-inner transition group-hover:scale-110"
                >
                  <span className="group-hover:animate-wiggle">{ep.coverEmoji}</span>
                </div>

                <h2 className="text-lg font-bold leading-tight text-peppa-cocoa">
                  {node.name || ep.titleZh}
                </h2>
                <p className="mt-0.5 text-xs font-bold text-peppa-cocoa/55">
                  {node.nameEn || ep.title}
                </p>

                {/* 星星进度 */}
                <div className="my-2.5 flex items-center gap-1">
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      className={`h-5 w-5 transition ${
                        n <= stars
                          ? 'fill-peppa-butter text-peppa-butter-dark'
                          : 'fill-stone-100 text-stone-300'
                      }`}
                    />
                  ))}
                </div>

                {/* 单词数 & 贴纸预览 */}
                <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
                  <span className="rounded-full bg-peppa-cream px-2 py-0.5 text-peppa-cocoa/75">
                    {ep.vocabulary?.length || 0} 个单词
                  </span>
                  <span className="rounded-full bg-peppa-cream px-2 py-0.5 text-peppa-cocoa/75">
                    {node.sticker?.emoji} {node.sticker?.name}
                  </span>
                </div>

                {/* 进入按钮 */}
                <div
                  style={{ backgroundColor: node.accentColor || '#FF7BAC' }}
                  className="mt-auto flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl px-4 py-2 text-sm font-bold text-white shadow-sm"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>开始精听</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
