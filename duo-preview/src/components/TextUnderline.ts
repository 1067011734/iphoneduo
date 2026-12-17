import { createElement, type CSSProperties, type ReactNode } from 'react';

import styles from './TextUnderline.module.css';

type Length = number | string;

function cssLength(value?: Length) {
  return typeof value === 'number' ? `${value}px` : value;
}

export function TextUnderline({
  children,
  height,
  leftRadius,
  rightRadius,
  leftExtend,
  rightExtend,
  gradient,
  opacity,
  offsetY,
}: {
  children: ReactNode;
  height?: Length;
  leftRadius?: Length;
  rightRadius?: Length;
  leftExtend?: Length;
  rightExtend?: Length;
  gradient?: string;
  opacity?: number;
  offsetY?: Length;
}) {
  const style = {
    '--text-underline-height': cssLength(height),
    '--text-underline-left-radius': cssLength(leftRadius),
    '--text-underline-right-radius': cssLength(rightRadius),
    '--text-underline-left-extend': cssLength(leftExtend),
    '--text-underline-right-extend': cssLength(rightExtend),
    '--text-underline-gradient': gradient,
    '--text-underline-opacity': opacity,
    '--text-underline-offset-y': cssLength(offsetY),
  } as CSSProperties;

  return createElement('span', { className: styles.underline, style }, children);
}
