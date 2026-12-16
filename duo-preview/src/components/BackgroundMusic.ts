import * as React from 'react';

const buttonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 'max-content',
  height: 'max-content',
  minWidth: 0,
  minHeight: 0,
  flex: '0 0 auto',
  verticalAlign: 'middle',
  margin: 0,
  padding: 0,
  border: 0,
  appearance: 'none',
  background: 'transparent',
  color: 'inherit',
  font: 'inherit',
  lineHeight: 0,
  cursor: 'pointer',
  touchAction: 'manipulation',
};

const defaultIconStyle: React.CSSProperties = {
  display: 'inline-grid',
  placeItems: 'center',
  width: 20,
  height: 20,
  fontSize: 14,
  lineHeight: 1,
};

export function BackgroundMusic(props: React.ComponentProps<typeof BackgroundMusicPlayer>) {
  // A different source or download mode starts a new media session.
  return React.createElement(BackgroundMusicPlayer, {
    ...props,
    key: JSON.stringify([props.src, props.lazy ?? false]),
  });
}

function BackgroundMusicPlayer({
  src,
  lazy = false,
  isOpen = true,
  children,
  style,
  onError,
}: {
  src: string;
  lazy?: boolean;
  isOpen?: boolean;
  children?: React.ReactNode | ((state: { isPlaying: boolean }) => React.ReactNode);
  style?: React.CSSProperties;
  onError?: (error: unknown) => void;
}) {
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const skipAutoplay = React.useRef(!isOpen);
  const onErrorRef = React.useRef(onError);
  const [downloadedUrl, setDownloadedUrl] = React.useState('');
  const [isPlaying, setIsPlaying] = React.useState(false);
  const mediaUrl = lazy ? downloadedUrl : src;

  React.useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  React.useEffect(() => {
    if (!lazy || !src) return;

    const controller = new AbortController();
    let objectUrl = '';

    async function download() {
      try {
        const response = await fetch(src, { signal: controller.signal });
        if (!response.ok || response.status === 206) {
          throw new Error(`Could not download the complete background audio (HTTP ${response.status}).`);
        }

        const blob = await response.blob();
        if (controller.signal.aborted) return;
        if (blob.size === 0) throw new Error('The background audio file is empty.');

        objectUrl = URL.createObjectURL(blob);
        setDownloadedUrl(objectUrl);
      } catch (error) {
        if (!controller.signal.aborted) onErrorRef.current?.(error);
      }
    }

    void download();

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [lazy, src]);

  const requestPlay = React.useCallback((audio: HTMLAudioElement) => {
    audio.play()?.catch((error: unknown) => {
      if (audioRef.current !== audio) return;

      setIsPlaying(!audio.paused && !audio.ended);
      if (error instanceof DOMException && ['NotAllowedError', 'AbortError'].includes(error.name)) {
        return;
      }
      onErrorRef.current?.(error);
    });
    setIsPlaying(!audio.paused && !audio.ended);
  }, []);

  React.useEffect(() => {
    const audio = audioRef.current;
    if (!mediaUrl || !audio) return;

    // Let the control mount first and cancel React Strict Mode's rehearsal attempt.
    const autoplayTimer = window.setTimeout(() => {
      if (audioRef.current !== audio || skipAutoplay.current) return;
      skipAutoplay.current = true;
      requestPlay(audio);
    }, 0);

    return () => {
      window.clearTimeout(autoplayTimer);
      if (!audio.paused) audio.pause();
    };
  }, [mediaUrl, requestPlay]);

  function togglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;

    skipAutoplay.current = true;
    if (audio.paused) {
      requestPlay(audio);
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }

  function syncPlayback() {
    const audio = audioRef.current;
    if (audio) setIsPlaying(!audio.paused && !audio.ended);
  }

  const audio = React.createElement('audio', {
    ref: audioRef,
    hidden: true,
    src: mediaUrl || undefined,
    preload: 'auto',
    loop: true,
    onPlay: syncPlayback,
    onPlaying: syncPlayback,
    onPause: syncPlayback,
    onEnded: syncPlayback,
    onError: () => {
      setIsPlaying(false);
      onErrorRef.current?.(audioRef.current?.error ?? new Error('Could not play background audio.'));
    },
  });

  if (!mediaUrl) return React.createElement(React.Fragment, null, audio, null);

  const icon = typeof children === 'function'
    ? children({ isPlaying })
    : children ?? React.createElement(
        'span',
        { 'aria-hidden': true, style: defaultIconStyle },
        isPlaying ? 'Ⅱ' : '▶',
      );

  const button = React.createElement(
    'button',
    {
      type: 'button',
      'aria-label': isPlaying ? '暂停背景音乐' : '播放背景音乐',
      onClick: togglePlayback,
      style: { ...buttonStyle, ...style },
    },
    icon,
  );

  return React.createElement(React.Fragment, null, audio, button);
}
