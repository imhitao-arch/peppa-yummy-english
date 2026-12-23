import React, { useRef, useState, useEffect } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Tv,
  Film,
  BookOpen,
  Upload,
  WifiOff,
  Link2,
  ExternalLink,
} from 'lucide-react';
import { useYouTubePlayer } from '../../hooks/useYouTubePlayer';
import { audioManager } from '../../utils/audioManager';

/**
 * 多源自适应视听舞台：
 * 1. storybook（绘本配音剧场）：零网络内置降级模式，用英音 TTS + 动态表情剧场同步驱动台词与 A-B 复读
 * 2. youtube（YouTube IFrame 原片）：检测国内网络 5s 超时自动提示一键切换降级源
 * 3. mp4（本地/CDN MP4）：支持默认 ./media/*.mp4、自定义链接、或直接选择 iPad/电脑本地视频文件
 */
export function VideoStage({
  episode,
  sentences,
  activeIndex,
  isLooping,
  playbackRate,
  onToggleLoop,
  onToggleSpeed,
  onSelectIndex,
  onTimeSync,
  sourceMode,
  onSourceModeChange,
  externalSeekSignal,
}) {
  const videoRef = useRef(null);
  const fileInputRef = useRef(null);
  const [mp4Url, setMp4Url] = useState(episode.fallbackVideoUrl || '');
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [showUrlEditor, setShowUrlEditor] = useState(false);
  const [mp4Error, setMp4Error] = useState(false);
  const [isStoryPlaying, setIsStoryPlaying] = useState(false);
  const [isMp4Playing, setIsMp4Playing] = useState(false);
  const [storyLoopTick, setStoryLoopTick] = useState(0);

  const objectUrlRef = useRef(null);
  const activeSentence = sentences[activeIndex] || sentences[0];
  const loopRange = isLooping && activeSentence ? { start: activeSentence.start, end: activeSentence.end } : null;

  // 切换剧集时重置 MP4 源与状态
  useEffect(() => {
    setMp4Url(episode.fallbackVideoUrl || '');
    setMp4Error(false);
    setIsStoryPlaying(false);
    setIsMp4Playing(false);
    audioManager.stopSpeaking();
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [episode.id, episode.fallbackVideoUrl]);

  const yt = useYouTubePlayer({
    videoId: episode.youtubeId,
    enabled: sourceMode === 'youtube',
    playbackRate,
    loopRange,
    onTimeUpdate: (time) => {
      if (sourceMode === 'youtube') onTimeSync(time);
    },
  });

  // 响应外部点击台词/单词卡片引发的跳转播放
  useEffect(() => {
    if (!externalSeekSignal) return;
    const { time, sentenceIndex } = externalSeekSignal;
    if (sourceMode === 'youtube') {
      yt.seekTo(time, true);
    } else if (sourceMode === 'mp4' && videoRef.current) {
      videoRef.current.currentTime = Math.max(0, time);
      videoRef.current.play().catch(() => {});
    } else if (sourceMode === 'storybook') {
      const target = sentences[sentenceIndex] || activeSentence;
      if (target) {
        setIsStoryPlaying(true);
        setStoryLoopTick((t) => t + 1);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSeekSignal]);

  // MP4 播放速度同步
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, mp4Url]);

  // 绘本配音剧场自动播放与 A-B 复读驱动
  useEffect(() => {
    if (sourceMode !== 'storybook' || !isStoryPlaying || !activeSentence) {
      return undefined;
    }

    let cancelled = false;
    let replayTimer = null;

    audioManager.speak(activeSentence.en, {
      rate: playbackRate === 0.75 ? 0.7 : 0.94,
      pitch: 1.12,
      onEnd: () => {
        if (cancelled) return;
        replayTimer = setTimeout(() => {
          if (cancelled) return;
          if (isLooping) {
            onSelectIndex(activeIndex, { triggerSpeech: false });
            setStoryLoopTick((t) => t + 1);
          } else if (activeIndex < sentences.length - 1) {
            onSelectIndex(activeIndex + 1, { triggerSpeech: false });
          } else {
            setIsStoryPlaying(false);
            audioManager.playSplash();
          }
        }, 600);
      },
    });

    return () => {
      cancelled = true;
      if (replayTimer) clearTimeout(replayTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceMode, isStoryPlaying, activeIndex, isLooping, playbackRate, storyLoopTick]);

  // 离开绘本模式时停止 TTS 自动朗读
  useEffect(() => {
    if (sourceMode !== 'storybook') {
      setIsStoryPlaying(false);
      audioManager.stopSpeaking();
    }
  }, [sourceMode]);

  const handleMp4TimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    const t = el.currentTime;
    onTimeSync(t);
    if (loopRange && !el.paused && t >= loopRange.end - 0.08) {
      el.currentTime = loopRange.start;
    }
  };

  const handlePickLocalFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const blobUrl = URL.createObjectURL(file);
    objectUrlRef.current = blobUrl;
    setMp4Url(blobUrl);
    setMp4Error(false);
    audioManager.playSparkle();
  };

  const handleApplyCustomUrl = () => {
    const trimmed = customUrlInput.trim();
    if (!trimmed) return;
    setMp4Url(trimmed);
    setMp4Error(false);
    setShowUrlEditor(false);
    audioManager.playSparkle();
  };

  const isPlaying =
    sourceMode === 'youtube'
      ? yt.isPlaying
      : sourceMode === 'mp4'
      ? isMp4Playing
      : isStoryPlaying;

  const handleTogglePlay = () => {
    audioManager.playPop();
    if (sourceMode === 'youtube') {
      if (yt.isPlaying) yt.pause();
      else yt.play();
    } else if (sourceMode === 'mp4') {
      const el = videoRef.current;
      if (!el) return;
      if (el.paused) el.play().catch(() => {});
      else el.pause();
    } else {
      if (isStoryPlaying) {
        setIsStoryPlaying(false);
        audioManager.stopSpeaking();
      } else {
        setIsStoryPlaying(true);
      }
    }
  };

  const handlePrev = () => {
    audioManager.playPop();
    const prevIdx = Math.max(0, activeIndex - 1);
    onSelectIndex(prevIdx, { triggerSeek: true });
  };

  const handleNext = () => {
    audioManager.playPop();
    const nextIdx = Math.min(sentences.length - 1, activeIndex + 1);
    onSelectIndex(nextIdx, { triggerSeek: true });
  };

  // 获取当前句匹配的美食 Emoji 用于绘本剧场放大展示
  const matchingEmojis = (activeSentence?.keywords || [])
    .map((kw) => episode.vocabulary?.find((v) => v.word === kw)?.emoji)
    .filter(Boolean);

  return (
    <div className="toy-card overflow-hidden border-white bg-white p-3 sm:p-4">
      {/* 顶栏：视频源切换（兼容国内外网络） */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-peppa-cream p-1">
          {[
            { id: 'storybook', label: '绘本剧场', icon: BookOpen },
            { id: 'youtube', label: 'YouTube 原片', icon: Tv },
            { id: 'mp4', label: '本地 / CDN MP4', icon: Film },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = sourceMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  audioManager.playPop();
                  onSourceModeChange(tab.id);
                }}
                className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition sm:text-sm ${
                  active
                    ? 'bg-peppa-pink text-white shadow-sm'
                    : 'text-peppa-cocoa/70 hover:bg-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <a
            href={episode.youtubeUrl || `https://www.youtube.com/watch?v=${episode.youtubeId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-peppa-pink-soft px-2.5 py-1 text-xs font-bold text-peppa-pink-dark hover:brightness-95"
          >
            <span>YouTube</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          <span className="rounded-full bg-peppa-sky-soft px-3 py-1 text-xs font-bold text-peppa-sky-dark">
            第 {activeIndex + 1} / {sentences.length} 句
          </span>
        </div>
      </div>

      {/* 视听主区域 16:9 */}
      <div className="relative aspect-video w-full overflow-hidden rounded-[26px] border-4 border-peppa-cream bg-gradient-to-br from-peppa-sky-soft via-peppa-butter-soft to-peppa-pink-soft">
        {/* 模式 A：内置绘本配音剧场（离线 & 国内秒开） */}
        {sourceMode === 'storybook' && activeSentence && (
          <div className="relative flex h-full w-full flex-col items-center justify-center px-5 py-4 text-center">
            <div className="pointer-events-none absolute left-4 top-3 animate-float text-3xl opacity-80 sm:text-4xl">
              ☁️
            </div>
            <div
              className="pointer-events-none absolute right-5 top-3 animate-float text-3xl opacity-80 sm:text-4xl"
              style={{ animationDelay: '0.7s' }}
            >
              ✨
            </div>

            {/* 角色头像 + 核心美食大图标 */}
            <div className="mb-3 flex items-center justify-center gap-3 sm:gap-5">
              <div
                className={`flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-white text-5xl shadow-lg sm:h-24 sm:w-24 sm:text-6xl ${
                  isStoryPlaying ? 'animate-wiggle' : ''
                }`}
              >
                {activeSentence.avatar || '🐷'}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {(matchingEmojis.length ? matchingEmojis : [episode.coverEmoji]).map((emoji, idx) => (
                  <span
                    key={`${emoji}-${idx}`}
                    className={`inline-block text-5xl drop-shadow-sm sm:text-6xl ${
                      isStoryPlaying ? 'animate-bounce-soft' : ''
                    }`}
                    style={{ animationDelay: `${idx * 0.18}s` }}
                  >
                    {emoji}
                  </span>
                ))}
              </div>
            </div>

            {/* 当前角色名与英中台词 */}
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-0.5 text-xs font-bold text-peppa-pink-dark shadow-sm">
              <span>{activeSentence.speaker}</span>
              {isLooping && (
                <span className="rounded-full bg-peppa-butter px-2 py-0.5 text-[10px] text-peppa-cocoa">
                  🔁 单句复读中
                </span>
              )}
            </div>

            <p className="max-w-xl text-lg font-bold leading-snug text-peppa-cocoa sm:text-2xl">
              {activeSentence.en}
            </p>
            <p className="mt-1 text-sm font-bold text-peppa-cocoa/65 sm:text-base">
              {activeSentence.zh}
            </p>

            {/* 底部句进度点 */}
            <div className="absolute bottom-3 flex items-center gap-1.5">
              {sentences.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`跳到第 ${idx + 1} 句`}
                  onClick={() => onSelectIndex(idx, { triggerSeek: true })}
                  className={`h-2.5 rounded-full transition-all ${
                    idx === activeIndex ? 'w-7 bg-peppa-pink' : 'w-2.5 bg-white/80 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* 模式 B：YouTube IFrame 播放器 */}
        {sourceMode === 'youtube' && (
          <>
            <div ref={yt.containerRef} className="h-full w-full" />
            {yt.ytUnavailable && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-peppa-cream/95 p-5 text-center">
                <WifiOff className="mb-2 h-10 w-10 text-peppa-pink-dark" />
                <h3 className="text-lg font-bold text-peppa-cocoa">
                  当前网络暂时连不上 YouTube 原片
                </h3>
                <p className="mt-1 max-w-md text-xs font-bold text-peppa-cocoa/65 sm:text-sm">
                  {yt.errorMsg || '不用担心，宝贝可以立刻切换到零网络的「绘本配音剧场」或「本地 MP4」继续学英语！'}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playSparkle();
                      onSourceModeChange('storybook');
                    }}
                    className="toy-press flex min-h-[46px] items-center gap-2 rounded-2xl border-b-4 border-peppa-pink-dark bg-peppa-pink px-4 py-2 text-sm font-bold text-white"
                  >
                    <BookOpen className="h-4 w-4" />
                    一键切到绘本剧场
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playPop();
                      onSourceModeChange('mp4');
                    }}
                    className="toy-press flex min-h-[46px] items-center gap-2 rounded-2xl border-b-4 border-peppa-sky-dark bg-peppa-sky px-4 py-2 text-sm font-bold text-white"
                  >
                    <Film className="h-4 w-4" />
                    使用本地 / CDN MP4
                  </button>
                  <a
                    href={episode.youtubeUrl || `https://www.youtube.com/watch?v=${episode.youtubeId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="toy-press flex min-h-[46px] items-center gap-1.5 rounded-2xl border-b-4 border-peppa-butter-dark bg-peppa-butter px-4 py-2 text-sm font-bold text-peppa-cocoa"
                  >
                    <span>在 YouTube 打开</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </div>
            )}
          </>
        )}

        {/* 模式 C：本地 / CDN MP4 降级播放器 */}
        {sourceMode === 'mp4' && (
          <div className="relative h-full w-full bg-stone-900">
            {!mp4Error && mp4Url ? (
              <video
                ref={videoRef}
                src={mp4Url}
                controls
                playsInline
                onTimeUpdate={handleMp4TimeUpdate}
                onPlay={() => setIsMp4Playing(true)}
                onPause={() => setIsMp4Playing(false)}
                onError={() => setMp4Error(true)}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-peppa-cream p-5 text-center">
                <div className="mb-2 text-5xl">🎬</div>
                <p className="text-base font-bold text-peppa-cocoa">
                  还没有放入本集的 MP4 视频文件哦
                </p>
                <p className="mt-1 text-xs font-bold text-peppa-cocoa/60">
                  可将视频放到 <code className="rounded bg-white px-1.5 py-0.5">public/media/{episode.id}.mp4</code>，或在下面直接选择设备里的视频 / 粘贴 CDN 链接。
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="toy-press flex min-h-[44px] items-center gap-1.5 rounded-2xl border-b-4 border-peppa-sky-dark bg-peppa-sky px-4 py-2 text-sm font-bold text-white"
                  >
                    <Upload className="h-4 w-4" />
                    选择本地视频
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUrlEditor((v) => !v)}
                    className="toy-press flex min-h-[44px] items-center gap-1.5 rounded-2xl border-b-4 border-peppa-butter-dark bg-peppa-butter px-4 py-2 text-sm font-bold text-peppa-cocoa"
                  >
                    <Link2 className="h-4 w-4" />
                    粘贴 CDN 链接
                  </button>
                  <button
                    type="button"
                    onClick={() => onSourceModeChange('storybook')}
                    className="toy-press flex min-h-[44px] items-center gap-1.5 rounded-2xl border-b-4 border-peppa-pink-dark bg-peppa-pink px-4 py-2 text-sm font-bold text-white"
                  >
                    <BookOpen className="h-4 w-4" />
                    先用绘本剧场
                  </button>
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handlePickLocalFile}
              className="hidden"
            />
          </div>
        )}
      </div>

      {/* MP4 自定义链接小抽屉 */}
      {sourceMode === 'mp4' && (showUrlEditor || (!mp4Error && mp4Url)) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-2xl bg-peppa-cream p-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-peppa-cocoa shadow-sm"
          >
            <Upload className="h-3.5 w-3.5" />
            换本地视频
          </button>
          <input
            type="url"
            value={customUrlInput}
            onChange={(e) => setCustomUrlInput(e.target.value)}
            placeholder="https://cdn.example.com/peppa-pancakes.mp4"
            className="min-w-[180px] flex-1 rounded-xl border-2 border-white bg-white px-3 py-1.5 text-xs font-bold text-peppa-cocoa outline-none focus:border-peppa-sky"
          />
          <button
            type="button"
            onClick={handleApplyCustomUrl}
            className="min-h-[38px] rounded-xl bg-peppa-sky px-3 py-1.5 text-xs font-bold text-white"
          >
            加载
          </button>
        </div>
      )}

      {/* 大触控儿童控制栏：上一句 / 播放暂停 / 下一句 / A-B 复读 / 慢速 */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="上一句"
            onClick={handlePrev}
            disabled={activeIndex <= 0}
            className="toy-press flex h-12 w-12 items-center justify-center rounded-2xl border-b-4 border-amber-200 bg-peppa-butter-soft text-peppa-cocoa disabled:opacity-40 sm:h-14 sm:w-14"
          >
            <SkipBack className="h-6 w-6" />
          </button>

          <button
            type="button"
            aria-label={isPlaying ? '暂停' : '播放'}
            onClick={handleTogglePlay}
            className="toy-press flex h-14 min-w-[116px] items-center justify-center gap-2 rounded-[22px] border-b-[5px] border-peppa-pink-dark bg-peppa-pink px-5 text-lg font-bold text-white shadow-md sm:h-14"
          >
            {isPlaying ? (
              <>
                <Pause className="h-6 w-6 fill-current" />
                <span>暂停</span>
              </>
            ) : (
              <>
                <Play className="h-6 w-6 fill-current" />
                <span>播放</span>
              </>
            )}
          </button>

          <button
            type="button"
            aria-label="下一句"
            onClick={handleNext}
            disabled={activeIndex >= sentences.length - 1}
            className="toy-press flex h-12 w-12 items-center justify-center rounded-2xl border-b-4 border-amber-200 bg-peppa-butter-soft text-peppa-cocoa disabled:opacity-40 sm:h-14 sm:w-14"
          >
            <SkipForward className="h-6 w-6" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              audioManager.playPop();
              onToggleLoop();
            }}
            className={`toy-press flex min-h-[48px] items-center gap-1.5 rounded-2xl border-b-4 px-3.5 py-2 text-sm font-bold transition ${
              isLooping
                ? 'border-peppa-butter-dark bg-peppa-butter text-peppa-cocoa'
                : 'border-stone-200 bg-stone-100 text-peppa-cocoa/70'
            }`}
          >
            <Repeat className="h-4 w-4" />
            <span>{isLooping ? '复读开 A-B' : '单句复读'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.playPop();
              onToggleSpeed();
            }}
            className={`toy-press flex min-h-[48px] items-center gap-1 rounded-2xl border-b-4 px-3.5 py-2 text-sm font-bold transition ${
              playbackRate === 0.75
                ? 'border-peppa-mint-dark bg-peppa-mint text-peppa-cocoa'
                : 'border-stone-200 bg-stone-100 text-peppa-cocoa/70'
            }`}
          >
            <span>{playbackRate === 0.75 ? '🐢 0.75x' : '🐰 1.0x'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
