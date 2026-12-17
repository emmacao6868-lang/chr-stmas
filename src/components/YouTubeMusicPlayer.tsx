import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId: string;
      width?: number | string;
      height?: number | string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayer }) => void;
        onStateChange?: (event: { data: number; target: YTPlayer }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayer;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface YouTubeMusicPlayerHandle {
  playNow: () => void;
  pauseNow: () => void;
  syncMute: (muted: boolean) => void;
  restartNow: () => void;
}

interface YouTubeMusicPlayerProps {
  videoId: string;
  active: boolean;
  paused: boolean;
  muted: boolean;
  onNeedsInteraction: (needs: boolean) => void;
  onEmbedError: (errorCode: number) => void;
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      if (window.YT) resolve(window.YT);
      else reject(new Error('YouTube API unavailable'));
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => reject(new Error('Failed to load YouTube API'));
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

export const YouTubeMusicPlayer = forwardRef<YouTubeMusicPlayerHandle, YouTubeMusicPlayerProps>(
  function YouTubeMusicPlayer(
    { videoId, active, paused, muted, onNeedsInteraction, onEmbedError },
    ref,
  ) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const playerRef = useRef<YTPlayer | null>(null);
    const readyRef = useRef(false);

    const activeRef = useRef(active);
    activeRef.current = active;
    const pausedRef = useRef(paused);
    pausedRef.current = paused;
    const mutedRef = useRef(muted);
    mutedRef.current = muted;
    const onNeedsInteractionRef = useRef(onNeedsInteraction);
    onNeedsInteractionRef.current = onNeedsInteraction;
    const onEmbedErrorRef = useRef(onEmbedError);
    onEmbedErrorRef.current = onEmbedError;

    useImperativeHandle(
      ref,
      () => ({
        playNow: () => {
          const player = playerRef.current;
          if (!player || !readyRef.current || !activeRef.current || pausedRef.current) return;
          if (mutedRef.current) player.mute();
          else player.unMute();
          player.playVideo();
        },
        pauseNow: () => {
          const player = playerRef.current;
          if (!player || !readyRef.current) return;
          player.pauseVideo();
        },
        syncMute: (nextMuted: boolean) => {
          const player = playerRef.current;
          if (!player || !readyRef.current) return;
          if (nextMuted) player.mute();
          else player.unMute();
        },
        restartNow: () => {
          const player = playerRef.current;
          if (!player || !readyRef.current) return;
          player.seekTo(0, true);
          if (activeRef.current && !pausedRef.current) {
            player.playVideo();
          }
        },
      }),
      [],
    );

    useEffect(() => {
      let cancelled = false;
      let checkTimer = 0;

      loadYouTubeApi()
        .then((YT) => {
          if (cancelled || !hostRef.current) return;
          hostRef.current.innerHTML = '';
          const slot = document.createElement('div');
          hostRef.current.appendChild(slot);

          const player = new YT.Player(slot, {
            videoId,
            width: 200,
            height: 120,
            playerVars: {
              autoplay: 1,
              controls: 0,
              loop: 1,
              playlist: videoId,
              playsinline: 1,
              rel: 0,
              modestbranding: 1,
              origin: window.location.origin,
            },
            events: {
              onReady: ({ target }) => {
                if (cancelled) return;
                readyRef.current = true;
                target.setVolume(90);
                if (mutedRef.current) {
                  target.mute();
                } else {
                  target.unMute();
                }
                if (activeRef.current && !pausedRef.current) {
                  target.playVideo();
                  checkTimer = window.setTimeout(() => {
                    if (cancelled || !readyRef.current) return;
                    const state = target.getPlayerState();
                    if (state !== YT.PlayerState.PLAYING && state !== YT.PlayerState.BUFFERING) {
                      onNeedsInteractionRef.current(true);
                    }
                  }, 900);
                }
              },
              onStateChange: ({ data, target }) => {
                if (cancelled) return;
                if (data === YT.PlayerState.PLAYING) {
                  onNeedsInteractionRef.current(false);
                } else if (data === YT.PlayerState.ENDED) {
                  target.seekTo(0, true);
                  if (activeRef.current && !pausedRef.current) {
                    target.playVideo();
                  }
                }
              },
              onError: ({ data }) => {
                if (cancelled) return;
                onEmbedErrorRef.current(data);
              },
            },
          });

          playerRef.current = player;
        })
        .catch(() => {
          if (!cancelled) onEmbedErrorRef.current(-1);
        });

      return () => {
        cancelled = true;
        window.clearTimeout(checkTimer);
        readyRef.current = false;
        try {
          playerRef.current?.destroy();
        } catch {
          // Ignore teardown errors
        }
        playerRef.current = null;
      };
    }, [videoId]);

    useEffect(() => {
      const player = playerRef.current;
      if (!player || !readyRef.current) return;
      if (!active || paused) {
        player.pauseVideo();
      } else {
        if (muted) player.mute();
        else player.unMute();
        player.playVideo();
      }
    }, [active, paused, muted]);

    if (!active) return null;

    // Audio-only hidden iframe kept inside viewport at tiny opacity so browsers do not suspend playback
    return (
      <div
        ref={hostRef}
        aria-hidden="true"
        className="pointer-events-none fixed right-0 bottom-0 z-0 h-[120px] w-[200px] overflow-hidden opacity-[0.001]"
      />
    );
  },
);
