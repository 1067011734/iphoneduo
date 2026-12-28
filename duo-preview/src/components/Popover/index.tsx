import * as React from 'react';
import { createPortal } from 'react-dom';

import styles from './index.module.css';

const edgeGap = 8;

const defaults = {
  /** 列表内触发元素的选择器，默认匹配带 data-popover 属性的元素。 */
  selector: '[data-popover]',
  /** 优先方向。默认 top（上方），可设为 bottom（下方），空间不足时自动翻转。 */
  placement: 'top',
  /** 气泡主体与触发元素的间距，默认 8px。 */
  offset: 8,
  /** 气泡最大宽度（含内边距），默认 104px。超宽昵称单行显示，末尾用省略号。 */
  maxWidth: 104,
  /** 列表昵称默认显示前 7 个字，超出追加省略号。0 表示只按宽度省略。 */
  maxLength: 7,
  /** 自动隐藏延时，单位毫秒。单独传正数可开启计时，0 表示不定时隐藏。 */
  duration: 0,
  /** 是否禁用气泡，默认 false。禁用后仍会执行原有的点击事件。 */
  disabled: false,
  /** 是否显示指向触发元素的箭头，默认 true。 */
  showArrow: true,
  /** 气泡外层容器的附加 CSS 类名，不影响触发元素或头像列表。 */
  className: '',
  /** 气泡正文的附加 CSS 类名，仅作用于内容区域。 */
  contentClassName: '',
};

const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

function shorten(text: string, limit: number) {
  if (!Number.isInteger(limit) || limit <= 0 || text.length <= limit) return text;
  // 优先按用户可见字符计数，避免把组合表情截断。旧版 WebView 按 Unicode 码点处理。
  const chars = segmenter
    ? Array.from(segmenter.segment(text), part => part.segment)
    : Array.from(text);
  return chars.length > limit ? chars.slice(0, limit).join('') + '…' : text;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

function getEffectiveZoom(element: Element) {
  if (element.currentCSSZoom) return element.currentCSSZoom;

  // 旧版 WebView 没有 currentCSSZoom，逐层累乘自身和祖先的 zoom。
  let zoom = 1;
  for (let node: Element | null = element; node; node = node.parentElement) {
    zoom *= parseFloat(getComputedStyle(node).zoom) || 1;
  }
  return zoom;
}

function positionPopover(
  trigger: Element,
  bubble: HTMLElement,
  boundary?: Element | null,
  placement = defaults.placement,
  offset = defaults.offset,
  maxWidth = defaults.maxWidth,
) {
  // DOMRect 已包含缩放。用视口坐标避让边界，写回 CSS 时只换算气泡所在层的 zoom。
  const zoom = getEffectiveZoom(bubble);
  const margin = edgeGap * zoom;
  const gap = offset * zoom;
  const target = trigger.getBoundingClientRect();
  const bounds = boundary?.getBoundingClientRect();
  const viewport = window.visualViewport;
  const x = viewport?.offsetLeft ?? 0;
  const y = viewport?.offsetTop ?? 0;
  const right = x + (viewport?.width ?? document.documentElement.clientWidth);
  const bottom = y + (viewport?.height ?? window.innerHeight) - margin;
  const leftLimit = Math.max(x, bounds?.left ?? x) + margin;
  const rightLimit = Math.min(right, bounds?.right ?? right) - margin;

  bubble.style.maxWidth = Math.max(0, Math.min(maxWidth, (rightLimit - leftLimit) / zoom)) + 'px';
  const { width, height } = bubble.getBoundingClientRect();
  const center = target.left + target.width / 2;
  // 气泡以头像为中心，越界时只移动气泡，箭头仍对准头像。
  const left = clamp(center - width / 2, leftLimit, rightLimit - width);
  const above = target.top - gap - (y + margin);
  const below = bottom - target.bottom - gap;
  const useTop = placement !== 'bottom'
    ? above >= height || above >= below
    : below < height && above > below;
  const top = useTop ? target.top - gap - height : target.bottom + gap;

  bubble.dataset.placement = useTop ? 'top' : 'bottom';
  bubble.style.left = left / zoom + 'px';
  bubble.style.top = clamp(top, y + margin, bottom - height) / zoom + 'px';
  bubble.style.setProperty('--arrow-x', clamp((center - left) / zoom, 6, width / zoom - 6) + 'px');
}

/**
 * 整个列表共用一个气泡，点击时从实际命中的元素读取 data-popover。
 * 占位元素可省略该属性。属性缺失或内容为空白时，点击只会收起已有气泡。
 * 保留列表的样式、ref 和点击事件，不添加布局节点。
 */
export function Popover({
  children,
  content,
  selector = defaults.selector,
  boundaryRef,
  placement,
  offset,
  maxWidth,
  maxLength = content === undefined ? defaults.maxLength : 0,
  autoHide,
  duration = autoHide ? 3000 : defaults.duration,
  disabled = defaults.disabled,
  showArrow = defaults.showArrow,
  className = defaults.className,
  style,
  contentClassName = defaults.contentClassName,
  contentStyle,
}: Partial<typeof defaults> & {
  /** 列表根节点或单个触发元素，需将 onClick 传给实际 DOM。 */
  children: React.ReactElement;
  /** 气泡正文。传入时使用单元素模式，省略时从列表中点击的元素读取 data-popover。 */
  content?: React.ReactNode;
  /** 横向避让的容器，默认使用视口。 */
  boundaryRef?: React.RefObject<Element | null>;
  /** 是否定时隐藏。true 默认 3 秒，false 强制关闭计时。省略时沿用 duration 配置。 */
  autoHide?: boolean;
  /** 气泡外层的行内样式，可设置背景、圆角、内边距和阴影。宽度上限请用 maxWidth。 */
  style?: React.CSSProperties;
  /** 气泡正文的行内样式，可设置文字颜色、字号、字重和行高。 */
  contentStyle?: React.CSSProperties;
}) {
  const child = React.Children.only(children);
  const id = React.useId();
  const bubbleRef = React.useRef<HTMLDivElement>(null);
  const [active, setActive] = React.useState<{
    root: Element;
    trigger: Element;
    text?: string;
  } | null>(null);
  const delegated = content === undefined;
  const message = delegated ? active?.text : content;
  const open = !!active && !disabled && message != null && message !== '';

  function handleClick(event: React.MouseEvent) {
    child.props.onClick?.(event);
    if (disabled || event.defaultPrevented || !(event.target instanceof Element)) return;

    const root = event.currentTarget;
    // 点击头像内的图片、图标等子节点时，向上找到对应头像，不能越过列表边界。
    const next = delegated ? event.target.closest(selector) : root;
    const text = next?.getAttribute('data-popover')?.trim();
    if (!next || !root.contains(next) || next === active?.trigger || (delegated && !text)) {
      setActive(null);
      return;
    }
    setActive({ root, trigger: next, text });
  }

  React.useLayoutEffect(() => {
    if (!active) return;
    const { root, trigger, text } = active;
    const close = () => setActive(null);
    const bubble = bubbleRef.current;
    if (!bubble) {
      close();
      return;
    }

    const description = trigger.getAttribute('aria-describedby');
    trigger.setAttribute('aria-describedby', [description, id].filter(Boolean).join(' '));
    const boundary = boundaryRef?.current;
    const update = () => {
      if (!root.contains(trigger) || !trigger.getClientRects().length) {
        close();
        return;
      }
      positionPopover(trigger, bubble, boundary, placement, offset, maxWidth);
    };
    const closeOutside = ({ target }: Event) => {
      if (target instanceof Node && !root.contains(target) && !bubble.contains(target)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    const onVisibilityChange = () => {
      if (document.hidden) close();
    };

    update();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    observer?.observe(trigger);
    if (delegated) observer?.observe(root);
    observer?.observe(bubble, { box: 'border-box' });
    if (boundary) observer?.observe(boundary);

    // 列表增删或重排时，头像可能只移动位置而不改变尺寸。
    const mutations = delegated ? new MutationObserver(() => {
      const name = trigger.getAttribute('data-popover')?.trim();
      if (!name || !root.contains(trigger)) return close();
      if (name !== text) setActive({ root, trigger, text: name });
      update();
    }) : null;
    mutations?.observe(root, { childList: true, subtree: true, attributeFilter: ['data-popover'] });

    // 仅改变 zoom 时，头像的布局尺寸可能不变，ResizeObserver 不一定触发。
    const zoomObserver = new MutationObserver(update);
    for (let node: Element | null = trigger; node; node = node.parentElement) {
      zoomObserver.observe(node, { attributeFilter: ['class', 'style'] });
    }

    // 列表内部的切换交给 handleClick，点击外部才关闭。
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('click', closeOutside, true);
    document.addEventListener('focusin', closeOutside, true);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('touchmove', close, { capture: true, passive: true });
    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      mutations?.disconnect();
      zoomObserver.disconnect();
      if (description === null) trigger.removeAttribute('aria-describedby');
      else trigger.setAttribute('aria-describedby', description);
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('click', closeOutside, true);
      document.removeEventListener('focusin', closeOutside, true);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('touchmove', close, true);
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [active, delegated, open, id, boundaryRef, placement, offset, maxWidth]);

  React.useEffect(() => {
    if (!open || autoHide === false || !Number.isFinite(duration) || duration <= 0) return;
    const timer = window.setTimeout(() => {
      // 切换头像后，旧计时器只能关闭它对应的气泡。
      setActive((current) => (current === active ? null : current));
    }, duration);
    return () => window.clearTimeout(timer);
  }, [open, active, autoHide, duration]);

  const control = React.cloneElement(child, { onClick: handleClick });

  return (
    <>
      {control}
      {open && createPortal(
        <div
          id={id}
          ref={bubbleRef}
          role="tooltip"
          className={`${styles.bubble} ${className}`.trim()}
          style={style}
        >
          <div className={`${styles.content} ${contentClassName}`.trim()} style={contentStyle}>
            {typeof message === 'string' ? shorten(message, maxLength) : message}
          </div>
          {showArrow && <span className={styles.arrow} data-arrow="" aria-hidden="true" />}
        </div>,
        document.body,
      )}
    </>
  );
}
