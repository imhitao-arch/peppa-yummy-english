import React, { useEffect, useState } from 'react';
import {
  Mic,
  Square,
  Volume2,
  Turtle,
  Star,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { evaluatePronunciation } from '../../utils/speechScoring';
import { audioManager } from '../../utils/audioManager';
import { KidButton } from '../common/KidButton';

/**
 * AI 语音识别与正向鼓励发音打分（单词 & 短句双模式）
 * - 基于浏览器原生 Web Speech API (en-GB) + Levenshtein 编辑距离 & 关键词命中率
 * - 1~3 星正向鼓励 + 3 星佩奇跳泥坑欢呼音效
 * - 不支持麦克风/语音识别时提供「家长陪伴打星」与「模拟输入测试」降级模式
 */
export function PronunciationPractice({
  wordItems,
  sentenceItems,
  initialSubMode = 'words',
  initialWord = null,
  progress,
  onRecordResult,
}) {
  const [subMode, setSubMode] = useState(initialSubMode);
  const [index, setIndex] = useState(0);
  const [assessment, setAssessment] = useState(null);
  const [celebrating, setCelebrating] = useState(false);
  const [simText, setSimText] = useState('');

  const speech = useSpeechRecognition({ lang: 'en-GB', maxAlternatives: 5 });

  const items = subMode === 'words' ? wordItems : sentenceItems;
  const safeIndex = Math.min(index, Math.max(0, items.length - 1));
  const current = items[safeIndex];

  // 从识字卡片一键跳来练习某个特定单词
  useEffect(() => {
    if (!initialWord) return;
    setSubMode('words');
    const found = wordItems.findIndex((w) => w.word === initialWord);
    if (found >= 0) {
      setIndex(found);
      setAssessment(null);
    }
  }, [initialWord, wordItems]);

  useEffect(() => {
    setAssessment(null);
    setCelebrating(false);
    setSimText('');
  }, [subMode, safeIndex]);

  const applyEvaluation = (targetText, alternatives, keywords, itemId, word) => {
    const result = evaluatePronunciation(targetText, alternatives, keywords);
    setAssessment(result);
    onRecordResult?.({ itemId, stars: result.stars, word });

    if (result.stars === 3) {
      setCelebrating(true);
      audioManager.playSplash();
      setTimeout(() => {
        audioManager.speak(result.praiseEn, { rate: 0.95, pitch: 1.18 });
      }, 320);
      setTimeout(() => setCelebrating(false), 2600);
    } else {
      audioManager.playSparkle();
      setTimeout(() => {
        audioManager.speak(result.praiseEn, { rate: 0.94, pitch: 1.14 });
      }, 220);
    }
  };

  if (!current) {
    return (
      <div className="toy-card border-white p-10 text-center">
        <div className="text-5xl">🎤</div>
        <p className="mt-2 font-bold text-peppa-cocoa">当前关卡还没有可跟读的内容哦～</p>
      </div>
    );
  }

  const targetText = subMode === 'words' ? current.word : current.en;
  const itemId = subMode === 'words' ? `word-${current.word}` : `sent-${current.id}`;
  const keywords = subMode === 'words' ? [current.word] : current.keywords || [];
  const bestStars = progress.pronunciationScores?.[itemId] || 0;

  const handleMicToggle = () => {
    if (speech.isListening) {
      speech.stopListening();
      return;
    }
    audioManager.stopSpeaking();
    audioManager.playPop();
    setAssessment(null);
    speech.startListening((alts) => {
      applyEvaluation(targetText, alts, keywords, itemId, subMode === 'words' ? current.word : null);
    });
  };

  const handleManualStar = (stars) => {
    const fakeEn =
      stars === 3
        ? 'Hooray! Jump in a muddy puddle!'
        : stars === 2
        ? 'Great job! Little piggy!'
        : 'Nice try! Let us try again!';
    const fakeZh =
      stars === 3
        ? '爸爸妈妈给满分！跳泥坑欢呼啦！'
        : stars === 2
        ? '读得很棒哦，继续加油！'
        : '勇敢开口就是最棒的宝贝！';

    setAssessment({
      score: stars === 3 ? 95 : stars === 2 ? 70 : 40,
      stars,
      level: stars === 3 ? 'muddy_puddle' : stars === 2 ? 'great' : 'encourage',
      bestTranscript: '（家长陪伴打星）',
      wordResults: [],
      praiseEn: fakeEn,
      praiseZh: fakeZh,
    });
    onRecordResult?.({ itemId, stars, word: subMode === 'words' ? current.word : null });
    if (stars === 3) {
      setCelebrating(true);
      audioManager.playSplash();
      setTimeout(() => setCelebrating(false), 2400);
    } else {
      audioManager.playSparkle();
    }
    setTimeout(() => audioManager.speak(fakeEn, { rate: 0.95, pitch: 1.15 }), 220);
  };

  const handleSimulatedCheck = (e) => {
    e.preventDefault();
    if (!simText.trim()) return;
    applyEvaluation(targetText, [simText.trim()], keywords, itemId, subMode === 'words' ? current.word : null);
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center">
      {/* 单词 / 短句 切换 */}
      <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            audioManager.playPop();
            setSubMode('words');
            setIndex(0);
          }}
          className={`toy-press flex min-h-[46px] items-center gap-1.5 rounded-full border-b-4 px-5 py-2 text-sm font-bold ${
            subMode === 'words'
              ? 'border-peppa-pink-dark bg-peppa-pink text-white'
              : 'border-amber-200 bg-white text-peppa-cocoa'
          }`}
        >
          🍎 单词跟读 ({wordItems.length})
        </button>
        <button
          type="button"
          onClick={() => {
            audioManager.playPop();
            setSubMode('sentences');
            setIndex(0);
          }}
          className={`toy-press flex min-h-[46px] items-center gap-1.5 rounded-full border-b-4 px-5 py-2 text-sm font-bold ${
            subMode === 'sentences'
              ? 'border-peppa-sky-dark bg-peppa-sky text-white'
              : 'border-amber-200 bg-white text-peppa-cocoa'
          }`}
        >
          💬 短句跟读 ({sentenceItems.length})
        </button>
      </div>

      {/* 主跟读卡片 */}
      <div className="relative w-full overflow-hidden rounded-[38px] border-8 border-white bg-white p-6 text-center toy-shadow sm:p-8">
        {/* 3 星跳泥坑欢呼叠加动效 */}
        {celebrating && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-peppa-butter-soft/85 backdrop-blur-[2px]">
            <div className="animate-bounce text-7xl sm:text-8xl">🐷💦</div>
            <div className="mt-2 flex gap-2 text-5xl">
              <span className="animate-bounce">🌟</span>
              <span className="animate-bounce" style={{ animationDelay: '0.12s' }}>
                🌟
              </span>
              <span className="animate-bounce" style={{ animationDelay: '0.24s' }}>
                🌟
              </span>
            </div>
            <div className="mt-3 rounded-full bg-peppa-pink px-5 py-2 text-xl font-bold text-white shadow-lg">
              Splash! 跳泥坑欢呼啦！
            </div>
          </div>
        )}

        {/* 历史最高星级 */}
        <div className="mb-3 flex items-center justify-between">
          <span className="rounded-full bg-peppa-cream px-3 py-1 text-xs font-bold text-peppa-cocoa/70">
            第 {safeIndex + 1} / {items.length} 题
          </span>
          <div className="flex items-center gap-0.5 rounded-full bg-peppa-butter-soft px-3 py-1">
            <span className="mr-1 text-xs font-bold text-peppa-cocoa/70">最高</span>
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={`h-4 w-4 ${
                  n <= bestStars
                    ? 'fill-peppa-butter text-peppa-butter-dark'
                    : 'fill-white text-stone-300'
                }`}
              />
            ))}
          </div>
        </div>

        {/* 目标展示 */}
        <div className="mx-auto mb-3 flex h-24 w-24 items-center justify-center rounded-full border-4 border-peppa-cream bg-peppa-pink-soft text-6xl shadow-inner sm:h-28 sm:w-28 sm:text-7xl">
          {subMode === 'words' ? current.emoji : current.avatar || '🐷'}
        </div>

        <h2
          className={`font-bold text-peppa-cocoa ${
            subMode === 'words' ? 'text-4xl text-peppa-pink-dark sm:text-5xl' : 'text-xl sm:text-2xl'
          }`}
        >
          {targetText}
        </h2>
        <p className="mt-1.5 text-base font-bold text-peppa-cocoa/65">
          {subMode === 'words' ? `${current.phonics} · ${current.meaningZh}` : current.zh}
        </p>

        {/* 听示范 */}
        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
          <KidButton
            variant="sky"
            size="sm"
            silent
            onClick={() => audioManager.speak(targetText, { rate: 0.92, pitch: 1.12 })}
          >
            <Volume2 className="h-4 w-4" />
            <span>听佩奇示范</span>
          </KidButton>
          <KidButton
            variant="mint"
            size="sm"
            silent
            onClick={() => audioManager.speak(targetText, { rate: 0.66, pitch: 1.08 })}
          >
            <Turtle className="h-4 w-4" />
            <span>慢速示范</span>
          </KidButton>
        </div>

        {/* 超大麦克风录音按钮 */}
        <div className="my-6 flex flex-col items-center">
          <button
            type="button"
            onClick={handleMicToggle}
            className={`toy-press relative flex h-28 w-28 flex-col items-center justify-center rounded-full border-b-[8px] text-white shadow-xl transition sm:h-32 sm:w-32 ${
              speech.isListening
                ? 'animate-pulse border-rose-700 bg-rose-500'
                : 'border-peppa-pink-dark bg-gradient-to-b from-peppa-pink to-[#F25C95]'
            }`}
          >
            {speech.isListening ? (
              <>
                <Square className="h-10 w-10 fill-current" />
                <span className="mt-1 text-xs font-bold">听完点我</span>
              </>
            ) : (
              <>
                <Mic className="h-12 w-12" />
                <span className="mt-0.5 text-xs font-bold">点我跟读</span>
              </>
            )}
          </button>

          <p className="mt-3 text-sm font-bold text-peppa-cocoa/70">
            {speech.isListening
              ? '👂 正在听宝贝大声读英语...'
              : '点击大话筒，大声说出上面的英文！'}
          </p>

          {speech.interimText && (
            <div className="mt-2 rounded-2xl bg-peppa-sky-soft px-4 py-1.5 text-sm font-bold text-peppa-sky-dark">
              识别到：“{speech.interimText}”
            </div>
          )}

          {speech.errorMsg && (
            <div className="mt-3 max-w-md rounded-2xl border-2 border-peppa-butter bg-peppa-butter-soft px-4 py-2 text-xs font-bold text-peppa-cocoa">
              {speech.errorMsg}
            </div>
          )}
        </div>

        {/* 正向鼓励评分结果卡片 */}
        {assessment && (
          <div className="mb-4 animate-pop-in rounded-[28px] border-4 border-peppa-butter bg-gradient-to-b from-peppa-butter-soft to-white p-4">
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-10 w-10 transition ${
                    n <= assessment.stars
                      ? 'scale-110 fill-peppa-butter text-peppa-butter-dark drop-shadow-sm'
                      : 'fill-white text-stone-300'
                  }`}
                />
              ))}
            </div>

            <div className="mt-2 text-lg font-bold text-peppa-pink-dark">
              {assessment.praiseEn}
            </div>
            <div className="text-sm font-bold text-peppa-cocoa">{assessment.praiseZh}</div>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-peppa-cocoa/65">
              <span>匹配度 {assessment.score} 分</span>
              {assessment.bestTranscript && <span>· 听到：“{assessment.bestTranscript}”</span>}
            </div>

            {/* 逐词命中高亮 */}
            {assessment.wordResults?.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {assessment.wordResults.map((wr, idx) => (
                  <span
                    key={`${wr.word}-${idx}`}
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold ${
                      wr.matched
                        ? 'bg-peppa-mint-soft text-peppa-cocoa'
                        : 'bg-amber-100 text-peppa-cocoa/80'
                    }`}
                  >
                    {wr.matched && <CheckCircle2 className="h-3.5 w-3.5 text-peppa-mint-dark" />}
                    <span>{wr.word}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 通用降级：家长陪伴打星 & 模拟语音测试 */}
        <div className="rounded-3xl bg-peppa-cream p-3.5 text-left">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-xs font-bold text-peppa-cocoa/70">
              <Sparkles className="h-3.5 w-3.5 text-peppa-butter-dark" />
              {speech.isSupported ? '家长也可直接给宝贝鼓掌打星：' : '当前浏览器不支持麦克风识别，开启家长陪伴模式：'}
            </span>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {[1, 2, 3].map((stars) => (
              <button
                key={stars}
                type="button"
                onClick={() => handleManualStar(stars)}
                className="toy-press flex min-h-[40px] items-center gap-1 rounded-2xl border-2 border-white bg-white px-3.5 py-1.5 text-xs font-bold text-peppa-cocoa shadow-sm hover:bg-peppa-butter-soft"
              >
                <span>{'⭐'.repeat(stars)}</span>
                <span>{stars === 3 ? '超级棒' : stars === 2 ? '读对了' : '勇敢开口'}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleSimulatedCheck} className="mt-2.5 flex gap-2">
            <input
              type="text"
              value={simText}
              onChange={(e) => setSimText(e.target.value)}
              placeholder={`没开麦也可输入测试评分，如 "${targetText}"`}
              className="min-w-0 flex-1 rounded-xl border-2 border-white bg-white px-3 py-1.5 text-xs font-bold text-peppa-cocoa outline-none focus:border-peppa-pink"
            />
            <button
              type="submit"
              className="rounded-xl bg-peppa-berry px-3 py-1.5 text-xs font-bold text-white"
            >
              试打分
            </button>
          </form>
        </div>
      </div>

      {/* 上一题 / 下一题 */}
      <div className="mt-4 flex w-full gap-3">
        <KidButton
          variant="white"
          size="lg"
          className="flex-1"
          onClick={() => setIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1))}
        >
          <ChevronLeft className="h-6 w-6" />
          <span>上一个</span>
        </KidButton>
        <KidButton
          variant="sky"
          size="lg"
          className="flex-1"
          onClick={() => setIndex((prev) => (prev >= items.length - 1 ? 0 : prev + 1))}
        >
          <span>下一个</span>
          <ChevronRight className="h-6 w-6" />
        </KidButton>
      </div>
    </div>
  );
}
