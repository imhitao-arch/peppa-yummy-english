import React, { useState, useCallback } from 'react';
import episodesData from './data/episodes.json';
import { AudioUnlockOverlay } from './components/common/AudioUnlockOverlay';
import { TopNavBar } from './components/common/TopNavBar';
import { FoodAdventureMap } from './components/map/FoodAdventureMap';
import { EpisodePlayerPage } from './components/player/EpisodePlayerPage';
import { LearnHubPage } from './components/learn/LearnHubPage';
import { KidButton } from './components/common/KidButton';
import { audioManager } from './utils/audioManager';
import {
  loadProgress,
  markWordExplored,
  markSentencePracticed,
  recordPronunciationResult,
} from './utils/progressStore';

export default function App() {
  const episodes = episodesData.episodes || [];

  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [muted, setMuted] = useState(false);
  const [view, setView] = useState('map'); // 'map' | 'episode' | 'learn'
  const [activeEpisodeId, setActiveEpisodeId] = useState(episodes[0]?.id || null);
  const [learnEpisodeId, setLearnEpisodeId] = useState('all');
  const [learnMode, setLearnMode] = useState('flashcards');
  const [progress, setProgress] = useState(() => loadProgress());
  const [upcomingModal, setUpcomingModal] = useState(null);

  const activeEpisode = episodes.find((ep) => ep.id === activeEpisodeId) || episodes[0];

  const handleUnlock = ({ muted: startMuted }) => {
    setMuted(Boolean(startMuted));
    setAudioUnlocked(true);
  };

  const handleSelectEpisode = useCallback((ep) => {
    setActiveEpisodeId(ep.id);
    setView('episode');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBackToMap = useCallback(() => {
    audioManager.stopSpeaking();
    setView('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenLearn = useCallback((episodeId = 'all', mode = 'flashcards') => {
    audioManager.stopSpeaking();
    setLearnEpisodeId(episodeId || 'all');
    setLearnMode(mode || 'flashcards');
    setView('learn');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleWordExplored = useCallback((word) => {
    setProgress((prev) => markWordExplored(prev, word));
  }, []);

  const handleSentencePracticed = useCallback((episodeId, sentenceId, totalSentences) => {
    setProgress((prev) => markSentencePracticed(prev, episodeId, sentenceId, totalSentences));
  }, []);

  const handleRecordPronunciation = useCallback((payload) => {
    setProgress((prev) => recordPronunciationResult(prev, payload));
  }, []);

  const handleSelectNav = useCallback(
    (item) => {
      if (item.id === 'map') {
        handleBackToMap();
      } else if (item.id === 'flashcards') {
        handleOpenLearn('all', 'flashcards');
      } else {
        setUpcomingModal({ title: item.label, phase: item.phase || '后续阶段' });
      }
    },
    [handleBackToMap, handleOpenLearn]
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-peppa-cream via-[#FFF8EC] to-peppa-pink-soft/40">
      {!audioUnlocked && <AudioUnlockOverlay onUnlock={handleUnlock} />}

      <TopNavBar
        view={view}
        onBackToMap={handleBackToMap}
        totalStars={progress.totalStars}
        muted={muted}
        onToggleMute={setMuted}
        onSelectNav={handleSelectNav}
      />

      <main>
        {view === 'learn' ? (
          <LearnHubPage
            key={`${learnEpisodeId}-${learnMode}`}
            episodes={episodes}
            initialEpisodeId={learnEpisodeId}
            initialMode={learnMode}
            progress={progress}
            onWordExplored={handleWordExplored}
            onRecordResult={handleRecordPronunciation}
          />
        ) : view === 'episode' && activeEpisode ? (
          <EpisodePlayerPage
            episode={activeEpisode}
            progress={progress}
            onWordExplored={handleWordExplored}
            onSentencePracticed={handleSentencePracticed}
            onOpenLearn={handleOpenLearn}
            onUpcomingFeature={(title, phase) => setUpcomingModal({ title, phase })}
          />
        ) : (
          <FoodAdventureMap
            episodes={episodes}
            progress={progress}
            onSelectEpisode={handleSelectEpisode}
          />
        )}
      </main>

      {/* Phase 4/5 预告弹窗 */}
      {upcomingModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-peppa-cocoa/35 p-4 backdrop-blur-sm"
          onClick={() => setUpcomingModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm animate-pop-in rounded-[34px] border-8 border-white bg-white p-6 text-center toy-shadow"
          >
            <div className="mb-2 text-6xl">🚧</div>
            <span className="inline-block rounded-full bg-peppa-butter-soft px-3 py-1 text-xs font-bold text-peppa-cocoa">
              {upcomingModal.phase} 建设中
            </span>
            <h3 className="mt-2 text-2xl font-bold text-peppa-pink-dark">{upcomingModal.title}</h3>
            <p className="mt-2 text-sm font-bold text-peppa-cocoa/70">
              当前已完成 Phase 1（8 大官方视频数据管道）、Phase 2（美食地图 & 精听点读剧场）与 Phase 3（识字卡片 & AI 发音跟读打分）。
            </p>
            <KidButton
              variant="pink"
              className="mt-5 w-full"
              onClick={() => setUpcomingModal(null)}
            >
              太棒了，先继续学习！
            </KidButton>
          </div>
        </div>
      )}
    </div>
  );
}
