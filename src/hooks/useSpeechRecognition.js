import { useCallback, useEffect, useRef, useState } from 'react';

const ERROR_MESSAGES = {
  'not-allowed': '没有获得麦克风权限哦，请在浏览器地址栏允许使用麦克风，或使用下方「家长陪伴打星」模式。',
  'service-not-allowed': '浏览器暂未开放语音识别服务，可以使用下方「家长陪伴打星」模式继续鼓励宝贝！',
  'no-speech': '刚刚声音有点小，没有听清哦，请靠近麦克风大声再试一次！',
  'audio-capture': '没有检测到麦克风设备，请检查耳机或设备麦克风后重试。',
  network: '当前网络暂时连不上浏览器语音识别服务，可使用下方「模拟识别 / 家长打星」体验评分！',
};

/**
 * 封装浏览器原生 Web Speech API (SpeechRecognition / webkitSpeechRecognition)
 * 优先使用英式英语 en-GB，含 8 秒自动停止保护定时器与儿童友好中文错误提示。
 */
export function useSpeechRecognition({ lang = 'en-GB', maxAlternatives = 5 } = {}) {
  const SpeechRec =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition || null
      : null;

  const isSupported = Boolean(SpeechRec);
  const recognitionRef = useRef(null);
  const timeoutRef = useRef(null);
  const onResultCbRef = useRef(null);

  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const cleanupTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const stopListening = useCallback(() => {
    cleanupTimer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // 忽略重复停止异常
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    (onFinalAlternatives) => {
      if (!SpeechRec) {
        setErrorMsg('当前浏览器不支持原生语音识别（推荐使用 Chrome 或 iPad Safari），下方已开启家长陪伴打星模式。');
        return false;
      }

      stopListening();
      setErrorMsg('');
      setInterimText('');
      onResultCbRef.current = onFinalAlternatives;

      try {
        const recognition = new SpeechRec();
        recognition.lang = lang;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = maxAlternatives;

        let gotFinal = false;

        recognition.onstart = () => {
          setIsListening(true);
          cleanupTimer();
          timeoutRef.current = setTimeout(() => {
            try {
              recognition.stop();
            } catch {
              // 忽略
            }
          }, 8000);
        };

        recognition.onresult = (event) => {
          let interim = '';
          const finalAlts = [];

          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const res = event.results[i];
            if (res.isFinal) {
              for (let j = 0; j < res.length; j += 1) {
                const transcript = res[j]?.transcript?.trim();
                if (transcript) finalAlts.push(transcript);
              }
            } else {
              interim += res[0]?.transcript || '';
            }
          }

          if (interim) {
            setInterimText(interim.trim());
          }

          if (finalAlts.length > 0 && !gotFinal) {
            gotFinal = true;
            cleanupTimer();
            setInterimText(finalAlts[0]);
            onResultCbRef.current?.(finalAlts);
          }
        };

        recognition.onerror = (event) => {
          cleanupTimer();
          setIsListening(false);
          const code = event?.error || '';
          if (code === 'aborted') return;
          setErrorMsg(
            ERROR_MESSAGES[code] ||
              '语音识别遇到一点小状况，宝贝可以再点一次麦克风，或用下方家长打星模式哦！'
          );
        };

        recognition.onend = () => {
          cleanupTimer();
          setIsListening(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
        return true;
      } catch {
        setIsListening(false);
        setErrorMsg('未能启动麦克风，请重试或使用下方家长陪伴打星模式。');
        return false;
      }
    },
    [SpeechRec, lang, maxAlternatives, stopListening]
  );

  useEffect(() => {
    return () => {
      cleanupTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // 忽略
        }
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    interimText,
    errorMsg,
    startListening,
    stopListening,
    clearError: () => setErrorMsg(''),
  };
}
