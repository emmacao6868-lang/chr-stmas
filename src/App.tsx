import { useCallback, useEffect, useRef, useState } from 'react';
import { AllIWantChristmasPlayer } from './audio/christmasSong';
import { ChristmasStage, ChristmasStageHandle } from './components/ChristmasStage';
import { ControlDock } from './components/ControlDock';
import { YouTubeMusicPlayer, YouTubeMusicPlayerHandle } from './components/YouTubeMusicPlayer';
import { TreePosition, WeatherMode } from './types/scene';
import {
  exportPreviewImage,
  exportStandaloneHtml,
  fileToOptimizedDataUrl,
  SavedSceneState,
} from './utils/exportScene';

const YOUTUBE_VIDEO_ID = 'RmUWWVZw28E';
const STORAGE_KEY = 'christmas_tree_3d_state_v1';

const VALID_POSITIONS: TreePosition[] = ['left', 'center', 'right'];
const VALID_WEATHERS: WeatherMode[] = ['auto', 'snow', 'rain', 'sun', 'rainbow'];

function loadInitialState(): SavedSceneState {
  let saved: Partial<SavedSceneState> = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw) as Partial<SavedSceneState>;
  } catch {
    saved = {};
  }

  const params = new URLSearchParams(window.location.search);
  const urlText = params.get('text');
  const urlPos = params.get('pos') as TreePosition | null;
  const urlWx = params.get('wx') as WeatherMode | null;

  const signText =
    urlText !== null
      ? urlText.slice(0, 28)
      : typeof saved.signText === 'string'
        ? saved.signText
        : 'TÊN MUỐN GHI';

  const treePosition =
    urlPos && VALID_POSITIONS.includes(urlPos)
      ? urlPos
      : saved.treePosition && VALID_POSITIONS.includes(saved.treePosition)
        ? saved.treePosition
        : 'right';

  const weatherMode =
    urlWx && VALID_WEATHERS.includes(urlWx)
      ? urlWx
      : saved.weatherMode && VALID_WEATHERS.includes(saved.weatherMode)
        ? saved.weatherMode
        : 'auto';

  const photoDataUrl = typeof saved.photoDataUrl === 'string' ? saved.photoDataUrl : null;

  return { signText, treePosition, weatherMode, photoDataUrl };
}

export default function App() {
  const [initial] = useState<SavedSceneState>(() => loadInitialState());

  const stageRef = useRef<ChristmasStageHandle | null>(null);
  const ytRef = useRef<YouTubeMusicPlayerHandle | null>(null);
  const tintRef = useRef<HTMLDivElement | null>(null);
  const synthRef = useRef<AllIWantChristmasPlayer | null>(null);
  const customAudioRef = useRef<HTMLAudioElement | null>(null);

  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showAudioHint, setShowAudioHint] = useState(false);
  const [ytFailed, setYtFailed] = useState(false);
  const [weatherMode, setWeatherMode] = useState<WeatherMode>(initial.weatherMode);
  const [treePosition, setTreePosition] = useState<TreePosition>(initial.treePosition);
  const [signText, setSignText] = useState(initial.signText);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(initial.photoDataUrl);
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [replayCount, setReplayCount] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const hasCustomAudioRef = useRef(Boolean(customAudioUrl));
  hasCustomAudioRef.current = Boolean(customAudioUrl);
  const ytFailedRef = useRef(ytFailed);
  ytFailedRef.current = ytFailed;

  const usingYouTube = !customAudioUrl && !ytFailed;

  // Auto-save current preview customization to localStorage & URL query parameters
  useEffect(() => {
    const state: SavedSceneState = { signText, treePosition, weatherMode, photoDataUrl };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // If quota exceeded with a huge image, save settings without image
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ signText, treePosition, weatherMode, photoDataUrl: null }),
        );
      } catch {
        // Ignore storage restrictions
      }
    }

    try {
      const url = new URL(window.location.href);
      if (signText && signText !== 'TÊN MUỐN GHI') url.searchParams.set('text', signText);
      else url.searchParams.delete('text');

      if (treePosition !== 'right') url.searchParams.set('pos', treePosition);
      else url.searchParams.delete('pos');

      if (weatherMode !== 'auto') url.searchParams.set('wx', weatherMode);
      else url.searchParams.delete('wx');

      window.history.replaceState(null, '', url.toString());
    } catch {
      // Ignore URL history restrictions in sandboxed frames
    }
  }, [signText, treePosition, weatherMode, photoDataUrl]);

  const tryPlayMusic = useCallback(() => {
    if (mutedRef.current || pausedRef.current) return;

    if (hasCustomAudioRef.current && customAudioRef.current) {
      const el = customAudioRef.current;
      if (!el.paused) {
        setShowAudioHint(false);
        return;
      }
      el.play()
        .then(() => setShowAudioHint(false))
        .catch(() => setShowAudioHint(true));
      return;
    }

    if (!ytFailedRef.current) {
      ytRef.current?.playNow();
      return;
    }

    const synth = synthRef.current;
    if (!synth) return;
    synth
      .tryStart()
      .then((started) => {
        setShowAudioHint(!started);
      })
      .catch(() => {
        setShowAudioHint(true);
      });
  }, []);

  // Fallback Web Audio synthesizer only runs if YouTube embed fails/is blocked
  useEffect(() => {
    if (!ytFailed || customAudioUrl) {
      synthRef.current?.dispose();
      synthRef.current = null;
      return;
    }

    const synth = new AllIWantChristmasPlayer();
    synthRef.current = synth;
    synth.setMuted(mutedRef.current);
    synth.setPaused(pausedRef.current);

    if (!pausedRef.current && !mutedRef.current) {
      void synth.tryStart().then((ok) => setShowAudioHint(!ok));
    }

    return () => {
      synth.dispose();
      synthRef.current = null;
    };
  }, [ytFailed, customAudioUrl]);

  // First-gesture listener to unlock audio playback on browsers that block autoplay
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) tryPlayMusic();
    };
    const handleGesture = () => {
      tryPlayMusic();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    const gestureEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'touchstart',
      'keydown',
      'click',
    ];
    gestureEvents.forEach((evt) => window.addEventListener(evt, handleGesture));

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      gestureEvents.forEach((evt) => window.removeEventListener(evt, handleGesture));
    };
  }, [tryPlayMusic]);

  // Manage optional user-uploaded audio file override
  useEffect(() => {
    if (!customAudioUrl) {
      if (customAudioRef.current) {
        customAudioRef.current.pause();
        customAudioRef.current.src = '';
        customAudioRef.current = null;
      }
      return;
    }

    const audio = new Audio(customAudioUrl);
    audio.loop = true;
    audio.volume = 0.9;
    audio.muted = mutedRef.current;
    customAudioRef.current = audio;

    if (!pausedRef.current && !mutedRef.current) {
      audio
        .play()
        .then(() => setShowAudioHint(false))
        .catch(() => setShowAudioHint(true));
    }

    return () => {
      audio.pause();
      audio.src = '';
      customAudioRef.current = null;
      URL.revokeObjectURL(customAudioUrl);
    };
  }, [customAudioUrl]);

  const handleTogglePause = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      if (customAudioRef.current) {
        if (next) {
          customAudioRef.current.pause();
        } else if (!mutedRef.current) {
          customAudioRef.current
            .play()
            .then(() => setShowAudioHint(false))
            .catch(() => setShowAudioHint(true));
        }
      } else if (ytFailedRef.current) {
        synthRef.current?.setPaused(next);
        if (!next && !mutedRef.current) {
          void synthRef.current?.tryStart().then((ok) => setShowAudioHint(!ok));
        }
      } else {
        if (next) ytRef.current?.pauseNow();
        else ytRef.current?.playNow();
      }
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (customAudioRef.current) {
        customAudioRef.current.muted = next;
        if (next) {
          setShowAudioHint(false);
        } else if (customAudioRef.current.paused && !pausedRef.current) {
          customAudioRef.current
            .play()
            .then(() => setShowAudioHint(false))
            .catch(() => setShowAudioHint(true));
        }
      } else if (ytFailedRef.current) {
        synthRef.current?.setMuted(next);
        if (next) {
          setShowAudioHint(false);
        } else if (!pausedRef.current) {
          void synthRef.current?.tryStart().then((ok) => setShowAudioHint(!ok));
        }
      } else {
        ytRef.current?.syncMute(next);
        if (next) {
          setShowAudioHint(false);
        } else if (!pausedRef.current) {
          ytRef.current?.playNow();
        }
      }
      return next;
    });
  }, []);

  const handleReplay = useCallback(() => {
    stageRef.current?.replay();
    if (customAudioRef.current) {
      customAudioRef.current.currentTime = 0;
    } else if (ytFailedRef.current) {
      synthRef.current?.restart();
    } else {
      ytRef.current?.restartNow();
    }
    setReplayCount((c) => c + 1);
  }, []);

  const handleYouTubeError = useCallback(() => {
    setYtFailed(true);
    setShowAudioHint(false);
  }, []);

  const handleSelectPhoto = useCallback((file: File) => {
    void fileToOptimizedDataUrl(file)
      .then((dataUrl) => setPhotoDataUrl(dataUrl))
      .catch(() => {});
  }, []);

  const handleClearPhoto = useCallback(() => {
    setPhotoDataUrl(null);
  }, []);

  const handleSelectAudio = useCallback((file: File) => {
    const nextUrl = URL.createObjectURL(file);
    setCustomAudioUrl(nextUrl);
  }, []);

  const handleClearAudio = useCallback(() => {
    setCustomAudioUrl(null);
  }, []);

  const handleExportImage = useCallback(() => {
    const snap = stageRef.current?.captureSnapshot();
    if (!snap) return;
    void exportPreviewImage(snap, photoDataUrl);
  }, [photoDataUrl]);

  const handleExportHtml = useCallback(() => {
    exportStandaloneHtml({
      signText,
      treePosition,
      weatherMode,
      photoDataUrl,
    });
  }, [signText, treePosition, weatherMode, photoDataUrl]);

  const handleCopyShareLink = useCallback(() => {
    const url = window.location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      void navigator.clipboard
        .writeText(url)
        .then(() => {
          setCopiedLink(true);
          window.setTimeout(() => setCopiedLink(false), 2000);
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePause();
      } else if (e.key.toLowerCase() === 'r') {
        handleReplay();
      } else if (e.key.toLowerCase() === 'h') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReplay, handleTogglePause]);

  return (
    <main className="relative h-full w-full overflow-hidden select-none">
      {/* Backdrop layer: uploaded portrait photo or twilight winter gradient */}
      <div
        className={`absolute inset-0 ${photoDataUrl ? 'bg-cover bg-no-repeat' : 'winter-backdrop'}`}
        style={
          photoDataUrl
            ? {
                backgroundImage: `url(${photoDataUrl})`,
                backgroundPosition: '50% 28%',
              }
            : undefined
        }
      />

      {/* Atmospheric weather tint */}
      <div ref={tintRef} className="pointer-events-none absolute inset-0" />

      {/* 3D WebGL stage */}
      <ChristmasStage
        ref={stageRef}
        paused={paused}
        weatherMode={weatherMode}
        treePosition={treePosition}
        signText={signText}
        onUserInteract={tryPlayMusic}
        tintRef={tintRef}
      />

      {/* 4s intro curtain reveal */}
      <div key={replayCount} className="intro-veil pointer-events-none absolute inset-0 z-10" />

      {/* Hidden audio-only YouTube player (RmUWWVZw28E) */}
      <YouTubeMusicPlayer
        ref={ytRef}
        videoId={YOUTUBE_VIDEO_ID}
        active={usingYouTube}
        paused={paused}
        muted={muted}
        onNeedsInteraction={setShowAudioHint}
        onEmbedError={handleYouTubeError}
      />

      {/* Audio autoplay unblock hint */}
      {showAudioHint && !muted && (
        <button
          type="button"
          onClick={tryPlayMusic}
          className="fixed top-3 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-md border border-white/20 bg-zinc-950/90 px-3.5 py-1.5 text-xs font-medium text-white shadow-lg"
        >
          Chạm vào màn hình để bật nhạc nền
        </button>
      )}

      {/* Collapsible bottom control dock */}
      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        paused={paused}
        onTogglePause={handleTogglePause}
        muted={muted}
        onToggleMute={handleToggleMute}
        onReplay={handleReplay}
        weatherMode={weatherMode}
        onChangeWeather={setWeatherMode}
        treePosition={treePosition}
        onChangeTreePosition={setTreePosition}
        signText={signText}
        onChangeSignText={setSignText}
        hasCustomPhoto={Boolean(photoDataUrl)}
        onSelectPhoto={handleSelectPhoto}
        onClearPhoto={handleClearPhoto}
        hasCustomAudio={Boolean(customAudioUrl)}
        onSelectAudio={handleSelectAudio}
        onClearAudio={handleClearAudio}
        onExportImage={handleExportImage}
        onExportHtml={handleExportHtml}
        onCopyShareLink={handleCopyShareLink}
        copiedLink={copiedLink}
      />
    </main>
  );
}
