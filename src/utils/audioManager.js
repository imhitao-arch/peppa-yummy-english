/**
 * Peppa Yummy English - 音频与英音朗读管理器
 * 专门针对 iPad Safari / 手机浏览器的 Autoplay 权限限制做了首次点击解锁处理。
 * 所有反馈音效均使用 Web Audio API 实时合成，零外部音频资源依赖，离线可用。
 */

const PREFERRED_UK_VOICES = [
  'Google UK English Female',
  'Martha',
  'Kate',
  'Serena',
  'Stephanie',
  'Libby',
  'Sonia',
  'Amy',
];

class AudioManager {
  constructor() {
    this.audioCtx = null;
    this.unlocked = false;
    this.muted = false;
    this.preferredVoice = null;
    this.voiceListenerAttached = false;
    this.keepAliveTimer = null;
    this.currentUtteranceId = 0;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this._pickVoice();
      if (!this.voiceListenerAttached) {
        window.speechSynthesis.addEventListener?.('voiceschanged', () => this._pickVoice());
        this.voiceListenerAttached = true;
      }
    }
  }

  _ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  _pickVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    for (const name of PREFERRED_UK_VOICES) {
      const exact = voices.find((v) => v.name.includes(name));
      if (exact) {
        this.preferredVoice = exact;
        return exact;
      }
    }

    const gbFemale = voices.find(
      (v) =>
        v.lang.toLowerCase().startsWith('en-gb') &&
        /female|woman|girl|natural|enhanced/i.test(v.name)
    );
    if (gbFemale) {
      this.preferredVoice = gbFemale;
      return gbFemale;
    }

    const anyGb = voices.find((v) => v.lang.toLowerCase().startsWith('en-gb'));
    if (anyGb) {
      this.preferredVoice = anyGb;
      return anyGb;
    }

    const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    this.preferredVoice = anyEn || voices[0];
    return this.preferredVoice;
  }

  getPreferredVoiceName() {
    const v = this.preferredVoice || this._pickVoice();
    return v ? `${v.name} (${v.lang})` : '默认英语语音';
  }

  isUnlocked() {
    return this.unlocked;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(nextMuted) {
    this.muted = Boolean(nextMuted);
    if (this.muted) {
      this.stopSpeaking();
    }
    return this.muted;
  }

  /**
   * 必须在用户的真实点击手势内调用（如启动遮罩按钮）。
   * 1. 创建并 resume AudioContext
   * 2. 播放一个极短无感暖机脉冲 + 可爱欢迎音
   * 3. 唤醒 Safari/Chrome 的 SpeechSynthesis 队列
   */
  unlockAudio({ speakWelcome = true, muted = false } = {}) {
    this.muted = Boolean(muted);
    const ctx = this._ensureContext();
    if (ctx) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
      } catch {
        // 忽略低版本浏览器偶发异常
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        this._pickVoice();
        const warm = new SpeechSynthesisUtterance(' ');
        warm.volume = 0;
        warm.rate = 1;
        window.speechSynthesis.speak(warm);
      } catch {
        // 忽略
      }
    }

    this.unlocked = true;

    if (!this.muted) {
      this.playSparkle();
      if (speakWelcome) {
        setTimeout(() => {
          this.speak("Hello! Let's learn yummy English with Peppa!", {
            rate: 0.94,
            pitch: 1.15,
          });
        }, 180);
      }
    }
  }

  stopSpeaking() {
    this.currentUtteranceId += 1;
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // 忽略
      }
    }
  }

  speak(text, { rate = 0.92, pitch = 1.12, onStart, onEnd, onError } = {}) {
    if (!text || this.muted) {
      onEnd?.();
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onError?.(new Error('SpeechSynthesis not supported'));
      onEnd?.();
      return;
    }

    this.stopSpeaking();
    const myId = this.currentUtteranceId;
    const utterance = new SpeechSynthesisUtterance(String(text));
    const voice = this.preferredVoice || this._pickVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang || 'en-GB';
    } else {
      utterance.lang = 'en-GB';
    }
    utterance.rate = Math.max(0.55, Math.min(1.4, rate));
    utterance.pitch = Math.max(0.7, Math.min(1.6, pitch));
    utterance.volume = 1;

    utterance.onstart = () => {
      if (myId === this.currentUtteranceId) {
        onStart?.();
      }
    };

    const finish = (cb) => {
      if (this.keepAliveTimer) {
        clearInterval(this.keepAliveTimer);
        this.keepAliveTimer = null;
      }
      if (myId === this.currentUtteranceId) {
        cb?.();
      }
    };

    utterance.onend = () => finish(onEnd);
    utterance.onerror = (err) => {
      // cancel 导致的 interrupted 不视作错误
      if (err?.error !== 'interrupted' && err?.error !== 'canceled') {
        finish(() => {
          onError?.(err);
          onEnd?.();
        });
      }
    };

    try {
      window.speechSynthesis.speak(utterance);
      // 防止部分 Chrome / iPad Safari 长句朗读卡顿
      this.keepAliveTimer = setInterval(() => {
        if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
          window.speechSynthesis.pause();
          window.speechSynthesis.resume();
        }
      }, 9000);
    } catch (err) {
      finish(() => {
        onError?.(err);
        onEnd?.();
      });
    }
  }

  _playTone({ freq, endFreq, duration = 0.14, type = 'sine', gain = 0.12, delay = 0 }) {
    if (this.muted) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** 清脆泡泡点击音 */
  playPop() {
    this._playTone({ freq: 520, endFreq: 760, duration: 0.09, type: 'sine', gain: 0.11 });
  }

  /** 魔法星光音 */
  playSparkle() {
    this._playTone({ freq: 659, duration: 0.12, type: 'triangle', gain: 0.1, delay: 0 });
    this._playTone({ freq: 880, duration: 0.14, type: 'triangle', gain: 0.1, delay: 0.07 });
    this._playTone({ freq: 1175, duration: 0.2, type: 'sine', gain: 0.09, delay: 0.14 });
  }

  /** 佩奇跳泥坑欢呼水花音 */
  playSplash() {
    this._playTone({ freq: 240, endFreq: 680, duration: 0.16, type: 'sine', gain: 0.11, delay: 0 });
    this._playTone({ freq: 523, endFreq: 784, duration: 0.18, type: 'triangle', gain: 0.12, delay: 0.1 });
    this._playTone({ freq: 784, endFreq: 1046, duration: 0.24, type: 'triangle', gain: 0.1, delay: 0.22 });
  }

  /** 温柔弹簧音 */
  playGentleBoing() {
    this._playTone({ freq: 340, endFreq: 210, duration: 0.15, type: 'sine', gain: 0.09 });
  }
}

export const audioManager = new AudioManager();
