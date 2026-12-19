import * as React from 'react';
import { createPortal } from 'react-dom';

import styles from './index.module.css';

const edgeGap = 8;

const defaults = {
  /** 列表内触发元素的选择器。 */
  selector: '[data-popover]',
  /** 优先展示在上方或下方，空间不足时自动翻转。 */
  placement: 'top',
  /** 气泡主体与触发元素的间距，单位 px。 */
  offset: 8,
  /** 气泡最大宽度（含内边距），默认 104px。超宽昵称单行显示，末尾用省略号。 */
  maxWidth: 104,
  /** 自动关闭时间，单位毫秒。0 表示不自动关闭。 */
  duration: 0,
  /** 禁用气泡，保留原点击行为。 */
  disabled: false,
  showArrow: true,
  className: '',
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

function positionPopover(
  trigger: Element,
  bubble: HTMLElement,
  boundary?: Element | null,
  placement = defaults.placement,
  offset = defaults.offset,
  maxWidth = defaults.maxWidth,
) {
  // 触发元素和气泡都使用视口坐标，包含祖先元素的缩放效果。
  const target = trigger.getBoundingClientRect();
  const bounds = boundary?.getBoundingClientRect();
  const viewport = window.visualViewport;
  const x = viewport?.offsetLeft ?? 0;
  const y = viewport?.offsetTop ?? 0;
  const right = x + (viewport?.width ?? document.documentElement.clientWidth);
  const bottom = y + (viewport?.height ?? window.innerHeight) - edgeGap;
  const leftLimit = Math.max(x, bounds?.left ?? x) + edgeGap;
  const rightLimit = Math.min(right, bounds?.right ?? right) - edgeGap;

  bubble.style.maxWidth = Math.max(0, Math.min(maxWidth, rightLimit - leftLimit)) + 'px';
  const { width, height } = bubble.getBoundingClientRect();
  const center = target.left + target.width / 2;
  // 气泡以头像为中心，越界时只移动气泡，箭头仍对准头像。
  const left = clamp(center - width / 2, leftLimit, rightLimit - width);
  const above = target.top - offset - (y + edgeGap);
  const below = bottom - target.bottom - offset;
  const useTop = placement !== 'bottom'
    ? above >= height || above >= below
    : below < height && above > below;
  const top = useTop ? target.top - offset - height : target.bottom + offset;

  bubble.dataset.placement = useTop ? 'top' : 'bottom';
  bubble.style.left = left + 'px';
  bubble.style.top = clamp(top, y + edgeGap, bottom - height) + 'px';
  bubble.style.setProperty('--arrow-x', clamp(center - left, 6, width - 6) + 'px');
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
  duration = defaults.duration,
  disabled = defaults.disabled,
  showArrow = defaults.showArrow,
  className = defaults.className,
  style,
}: Partial<typeof defaults> & {
  /** 列表根节点，需将 onClick 传给实际 DOM。 */
  children: React.ReactElement;
  /** 传入时使用单元素模式，直接锚定子元素。 */
  content?: React.ReactNode;
  /** 横向避让的容器，默认使用视口。 */
  boundaryRef?: React.RefObject<Element | null>;
  style?: React.CSSProperties;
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
    observer?.observe(bubble);
    if (boundary) observer?.observe(boundary);

    // 列表增删或重排时，头像可能只移动位置而不改变尺寸。
    const mutations = delegated ? new MutationObserver(() => {
      const name = trigger.getAttribute('data-popover')?.trim();
      if (!name || !root.contains(trigger)) return close();
      if (name !== text) setActive({ root, trigger, text: name });
      update();
    }) : null;
    mutations?.observe(root, { childList: true, subtree: true, attributeFilter: ['data-popover'] });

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
    if (!open || duration <= 0) return;
    const timer = window.setTimeout(() => setActive(null), duration);
    return () => window.clearTimeout(timer);
  }, [open, active?.trigger, duration]);

  const control = React.cloneElement(child, { onClick: handleClick });

  return (
    <>
      {control}
      {open && createPortal(
        <div id={id} ref={bubbleRef} role="tooltip" className={`${styles.bubble} ${className}`} style={style}>
          <div className={styles.content}>{message}</div>
          {showArrow && <span className={styles.arrow} data-arrow="" aria-hidden="true" />}
        </div>,
        document.body,
      )}
    </>
  );
}
