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
  const key = JSON.stringify([props.src, props.lazy ?? false]);
  return <BackgroundMusicPlayer key={key} {...props} />;
}

function BackgroundMusicPlayer({
  src,
  lazy = false,
  isOpen = true,
  pauseOnBackground = true,
  children,
  style,
  onError,
}: {
  /** 背景音乐文件地址（必填），例如带音轨的 MP4 文件地址。更换地址会重置播放进度。 */
  src: string;
  /**
   * 是否等文件下载完成后再显示播放图标并允许播放。默认 `false`，立即显示图标。
   * 开启后会立即下载完整文件，跨域资源需支持 CORS。
   */
  lazy?: boolean;
  /**
   * 是否在初始化时尝试自动播放。默认 `true`。若被 WebView 拦截，用户可点击图标播放。
   * 仅设置初始状态，后续修改此属性不会切换播放状态。
   */
  isOpen?: boolean;
  /** 默认 `true`。WebView 通知页面隐藏或冻结时暂停，回到前台后点击图标从原进度续播。 */
  pauseOnBackground?: boolean;
  children?: React.ReactNode | ((state: { isPlaying: boolean }) => React.ReactNode);
  style?: React.CSSProperties;
  onError?: (error: unknown) => void;
}) {
  const audioRef = React.useRef<HTMLAudioElement>(null);
  // 自动播放只尝试一次。用户关闭或退后台后，只有点击图标才能重新允许播放。
  const intent = React.useRef<'autoplay' | 'play' | 'pause'>(isOpen ? 'autoplay' : 'pause');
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

  const pausePlayback = React.useCallback(() => {
    // 即使音频还在下载，也要取消本次自动播放。
    intent.current = 'pause';
    const audio = audioRef.current;
    if (audio && !audio.paused) audio.pause();
    setIsPlaying(false);
  }, []);

  const checkPlayback = React.useCallback(() => {
    // 有些 WebView 会在切回前台时恢复媒体，需再次核对用户的播放状态。
    if (intent.current === 'pause' || (pauseOnBackground && document.hidden)) {
      pausePlayback();
      return false;
    }
    return true;
  }, [pauseOnBackground, pausePlayback]);

  const requestPlay = React.useCallback(async (audio: HTMLAudioElement) => {
    intent.current = 'play';
    // 下载或定时器完成时，页面可能已经隐藏，visibilitychange 尚未派发。
    if (!checkPlayback()) return;

    try {
      await audio.play();
    } catch (error) {
      if (audioRef.current !== audio) return;
      // 旧请求被打断时，不能覆盖用户刚刚发起的新播放。
      if (audio.paused) pausePlayback();
      if (error instanceof DOMException && ['NotAllowedError', 'AbortError'].includes(error.name)) {
        return;
      }
      onErrorRef.current?.(error);
    }
  }, [checkPlayback, pausePlayback]);

  React.useEffect(() => {
    if (!pauseOnBackground) return;

    // 弹窗也可能触发 blur，不能据此判断 App 已退到后台。
    checkPlayback();
    document.addEventListener('visibilitychange', checkPlayback);
    document.addEventListener('freeze', pausePlayback);
    window.addEventListener('pagehide', pausePlayback);
    window.addEventListener('pageshow', checkPlayback);
    return () => {
      document.removeEventListener('visibilitychange', checkPlayback);
      document.removeEventListener('freeze', pausePlayback);
      window.removeEventListener('pagehide', pausePlayback);
      window.removeEventListener('pageshow', checkPlayback);
    };
  }, [pauseOnBackground, pausePlayback, checkPlayback]);

  React.useEffect(() => {
    const audio = audioRef.current;
    if (!mediaUrl || !audio || intent.current !== 'autoplay') return;

    // 延迟到挂载完成后执行，避免 React 严格模式重复尝试。
    const autoplayTimer = window.setTimeout(() => {
      if (audioRef.current !== audio || intent.current !== 'autoplay') return;
      void requestPlay(audio);
    }, 0);

    return () => window.clearTimeout(autoplayTimer);
  }, [mediaUrl, requestPlay]);

  // 只有卸载播放器才清理音频，动态修改后台暂停策略时保留当前播放。
  React.useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (audio && !audio.paused) audio.pause();
    };
  }, []);

  function togglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      void requestPlay(audio);
    } else {
      pausePlayback();
    }
  }

  function handleError() {
    setIsPlaying(false);
    onErrorRef.current?.(audioRef.current?.error ?? new Error('Could not play background audio.'));
  }

  return (
    <>
      <audio
        ref={audioRef}
        hidden
        src={mediaUrl || undefined}
        preload="auto"
        loop
        onPlay={checkPlayback}
        onPlaying={({ currentTarget }) => {
          if (checkPlayback()) setIsPlaying(!currentTarget.paused && !currentTarget.ended);
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onError={handleError}
      />
      {mediaUrl && (
        <button
          type="button"
          aria-label={isPlaying ? '暂停背景音乐' : '播放背景音乐'}
          onClick={togglePlayback}
          style={{ ...buttonStyle, ...style }}
        >
          {typeof children === 'function' ? children({ isPlaying }) : children ?? (
            <span aria-hidden="true" style={defaultIconStyle}>
              {isPlaying ? 'Ⅱ' : '▶'}
            </span>
          )}
        </button>
      )}
    </>
  );
}
