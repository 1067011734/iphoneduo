import React, { useCallback, useEffect, useRef, useState } from 'react';
import { bindDuoImages } from './duo-images.mjs';
import './duo-image-viewer.css';

export default function DuoImageViewer({
  photo,
  secondaryPhoto,
  minWidth,
  minHeight,
  className,
  canDownload = true,
}) {
  const containerRef = useRef(null);
  const firstFrameRef = useRef(null);
  const secondFrameRef = useRef(null);
  const pressRef = useRef(null);
  const hintTimerRef = useRef(null);
  const [downloadHint, setDownloadHint] = useState(false);

  const hasPhoto = photo != null;
  const isPair = secondaryPhoto != null;
  const { coverUrl, duoLandscapeUrl, alt } = photo ?? {};
  const { coverUrl: secondCoverUrl, alt: secondAlt } = secondaryPhoto ?? {};

  const cancelLongPress = useCallback(() => {
    if (!pressRef.current) return;
    window.clearTimeout(pressRef.current.timer);
    pressRef.current = null;
  }, []);

  useEffect(() => cancelLongPress, [cancelLongPress, canDownload, hasPhoto]);
  useEffect(() => () => window.clearTimeout(hintTimerRef.current), []);

  function showDownloadHint() {
    window.clearTimeout(hintTimerRef.current);
    setDownloadHint(true);
    hintTimerRef.current = window.setTimeout(() => setDownloadHint(false), 2500);
  }

  function startLongPress(event) {
    if (canDownload || !event.isPrimary || event.button !== 0 || event.target.tagName !== 'IMG') return;
    cancelLongPress();
    pressRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      timer: window.setTimeout(() => {
        pressRef.current = null;
        showDownloadHint();
      }, 500),
    };
  }

  function moveLongPress(event) {
    const press = pressRef.current;
    if (press?.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) cancelLongPress();
  }

  function finishLongPress(event) {
    if (pressRef.current?.pointerId === event.pointerId) cancelLongPress();
  }

  function handleContextMenu(event) {
    if (canDownload || event.target.tagName !== 'IMG') return;
    event.preventDefault();
    cancelLongPress();
    showDownloadHint();
  }

  useEffect(() => {
    if (!hasPhoto) return;

    const items = [{
      frame: firstFrameRef.current,
      coverUrl,
      duoLandscapeUrl,
      alt: alt ?? '',
    }];

    if (isPair) {
      items.push({
        frame: secondFrameRef.current,
        coverUrl: secondCoverUrl,
        alt: secondAlt ?? '',
      });
    }

    return bindDuoImages({
      container: containerRef.current,
      view: isPair ? 'pair' : 'single',
      items,
      minWidth,
      minHeight,
    });
  }, [
    hasPhoto, isPair, coverUrl, duoLandscapeUrl, alt,
    secondCoverUrl, secondAlt, minWidth, minHeight,
  ]);

  if (!hasPhoto) return null;

  const viewerClassName = ['duo-viewer', isPair && 'duo-viewer--pair', className]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={containerRef} className={viewerClassName}>
      <div
        className="duo-viewer__grid"
        onPointerDown={startLongPress}
        onPointerMove={moveLongPress}
        onPointerUp={finishLongPress}
        onPointerCancel={finishLongPress}
        onPointerLeave={finishLongPress}
        onContextMenu={handleContextMenu}
        style={canDownload ? undefined : { WebkitTouchCallout: 'none' }}
      >
        <div ref={firstFrameRef} className="duo-frame" />
        {isPair && <div ref={secondFrameRef} className="duo-frame" />}
      </div>
      {!canDownload && downloadHint && (
        <div className="duo-viewer__download-hint" role="status">当前无法下载图片</div>
      )}
    </div>
  );
}
