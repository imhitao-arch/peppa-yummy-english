import { useEffect, useRef, useState, useCallback } from 'react';

let ytApiPromise = null;

function loadYouTubeIframeAPI(timeoutMs = 5000) {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('YouTube API 加载超时（可能受当前网络环境影响）'));
    }, timeoutMs);

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      prevReady?.();
      resolve(window.YT);
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        clearTimeout(timer);
        ytApiPromise = null;
        reject(new Error('无法连接 YouTube IFrame API'));
      };
      document.head.appendChild(tag);
    }
  });

  return ytApiPromise;
}

/**
 * 封装 YouTube IFrame Player API：
 * - 自动检测国内网络不可达（5s 超时）并给出 ytUnavailable 状态便于一键降级
 * - 实时同步播放时间、倍速、A-B 区间循环复读
 */
export function useYouTubePlayer({
  videoId,
  enabled,
  playbackRate = 1,
  loopRange = null,
  onTimeUpdate,
  onPlayingChange,
  onError,
}) {
  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const loopRangeRef = useRef(loopRange);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onPlayingChangeRef = useRef(onPlayingChange);
  const onErrorRef = useRef(onError);

  const [ready, setReady] = useState(false);
  const [ytUnavailable, setYtUnavailable] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);

  loopRangeRef.current = loopRange;
  onTimeUpdateRef.current = onTimeUpdate;
  onPlayingChangeRef.current = onPlayingChange;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!enabled || !videoId) {
      setReady(false);
      setIsPlaying(false);
      return undefined;
    }

    let cancelled = false;
    setReady(false);
    setYtUnavailable(false);
    setErrorMsg('');

    loadYouTubeIframeAPI(5000)
      .then((YT) => {
        if (cancelled || !containerRef.current) return;
        const player = new YT.Player(containerRef.current, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            controls: 1,
            iv_load_policy: 3,
          },
          events: {
            onReady: () => {
              if (cancelled) return;
              playerRef.current = player;
              setReady(true);
              try {
                player.setPlaybackRate(playbackRate);
              } catch {
                // 忽略
              }
            },
            onStateChange: (event) => {
              const playing = event.data === YT.PlayerState.PLAYING;
              setIsPlaying(playing);
              onPlayingChangeRef.current?.(playing);
            },
            onError: (event) => {
              const msg = `YouTube 播放器提示无法加载该视频（错误码 ${event.data}）`;
              setErrorMsg(msg);
              setYtUnavailable(true);
              onErrorRef.current?.(msg);
            },
          },
        });
        playerRef.current = player;
      })
      .catch((err) => {
        if (cancelled) return;
        setYtUnavailable(true);
        setErrorMsg(err?.message || '当前网络无法加载 YouTube 视频');
        onErrorRef.current?.(err?.message || 'YouTube unavailable');
      });

    return () => {
      cancelled = true;
      setReady(false);
      setIsPlaying(false);
      if (playerRef.current?.destroy) {
        try {
          playerRef.current.destroy();
        } catch {
          // 忽略
        }
      }
      playerRef.current = null;
    };
  }, [videoId, enabled]);

  // 同步倍速
  useEffect(() => {
    if (!ready || !playerRef.current?.setPlaybackRate) return;
    try {
      playerRef.current.setPlaybackRate(playbackRate);
    } catch {
      // 忽略
    }
  }, [ready, playbackRate]);

  // 轮询时间并执行 A-B 复读
  useEffect(() => {
    if (!enabled || !ready) return undefined;
    const id = setInterval(() => {
      const player = playerRef.current;
      if (!player || typeof player.getCurrentTime !== 'function') return;
      try {
        const time = player.getCurrentTime();
        if (typeof time !== 'number' || Number.isNaN(time)) return;
        onTimeUpdateRef.current?.(time);

        const range = loopRangeRef.current;
        if (range && isPlaying && time >= range.end - 0.1) {
          player.seekTo(range.start, true);
        }
      } catch {
        // 忽略
      }
    }, 120);

    return () => clearInterval(id);
  }, [enabled, ready, isPlaying]);

  const seekTo = useCallback((seconds, autoPlay = true) => {
    const player = playerRef.current;
    if (!player || typeof player.seekTo !== 'function') return;
    try {
      player.seekTo(Math.max(0, seconds), true);
      if (autoPlay && typeof player.playVideo === 'function') {
        player.playVideo();
      }
    } catch {
      // 忽略
    }
  }, []);

  const play = useCallback(() => {
    try {
      playerRef.current?.playVideo?.();
    } catch {
      // 忽略
    }
  }, []);

  const pause = useCallback(() => {
    try {
      playerRef.current?.pauseVideo?.();
    } catch {
      // 忽略
    }
  }, []);

  return {
    containerRef,
    ready,
    ytUnavailable,
    errorMsg,
    isPlaying,
    seekTo,
    play,
    pause,
  };
}
