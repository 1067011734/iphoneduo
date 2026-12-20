import { useEffect, useRef, useState } from 'react';

import { BackgroundMusic } from '@/components/BackgroundMusic';
import { Popover } from '@/components/Popover';
import { TextUnderline } from '@/components/TextUnderline';

import styles from './index.module.css';

const musicUrl = 'https://media.w3.org/2010/07/bunny/04-Death_Becomes_Fur.mp4';

const users = [
  { id: 1, nickname: '这是一个长昵称示例', background: '#c5e8e2', color: '#3f8f82' },
  { id: 2, nickname: '示例昵称', background: '#d5e2ff', color: '#587ad9' },
];

function AvatarList() {
  const cardRef = useRef<HTMLElement>(null);
  const [showHelp, setShowHelp] = useState(false);

  return (
    <section
      ref={cardRef}
      aria-labelledby="avatar-title"
      style={{ maxWidth: 420, margin: '0 auto 24px', padding: 16, borderRadius: 18, background: '#fff' }}
    >
      <div className={styles.featureFooter}>
        <h2 id="avatar-title" style={{ margin: 0, fontSize: 16 }}>点击头像查看昵称</h2>
        <button
          type="button"
          className={styles.distance}
          style={{ background: 'none', border: 0, padding: '8px 0', cursor: 'pointer' }}
          aria-expanded={showHelp}
          aria-controls="avatar-help"
          onClick={() => setShowHelp((value) => !value)}
        >
          {showHelp ? '收起' : '说明'}
        </button>
      </div>
      <Popover
        boundaryRef={cardRef}
        offset={4}
        maxLength={7}
        autoHide
        duration={3000}
        className={styles.nicknameBubble}
        contentClassName={styles.nicknameText}
      >
        <div className={styles.avatars} role="group" aria-label="头像列表">
          {Array.from({ length: 9 }, (_, index) => {
            const user = users[index];
            const nickname = user?.nickname?.trim();
            if (!nickname) {
              return (
                <div key={`empty-${index}`} aria-hidden="true">
                  <span className={styles.defaultAvatar} />
                </div>
              );
            }
            return (
              <button key={user.id} type="button" aria-label={nickname} data-popover={nickname}>
                <span style={{ background: user.background, color: user.color }} aria-hidden="true">
                  <svg viewBox="0 0 36 36" width="100%" height="100%" fill="currentColor">
                    <circle cx="18" cy="13" r="5.5" />
                    <path d="M8 28a10 8 0 0 1 20 0c-4 4-16 4-20 0" />
                  </svg>
                </span>
              </button>
            );
          })}
        </div>
      </Popover>
      <p id="avatar-help" className={styles.distance} hidden={!showHelp}>
        点击彩色头像查看昵称，再点一次即可收起。空位没有昵称。
      </p>
    </section>
  );
}

const sections = {
  route: {
    label: '路线',
    title: '路线示例',
    items: [
      { name: '起点', detail: '从入口出发', distance: '0 km' },
      { name: '中途站', detail: '在休息区稍作停留', distance: '1 km' },
      { name: '终点', detail: '到达出口', distance: '2 km' },
    ],
  },
  prep: {
    label: '行前',
    title: '行前清单',
    items: [
      { name: '天气', detail: '查看天气预报' },
      { name: '物品', detail: '备好饮用水' },
      { name: '时间', detail: '提前安排返程' },
    ],
  },
} as const;

type Section = keyof typeof sections;

export default function HomePage() {
  const [section, setSection] = useState<Section>('route');
  const [saved, setSaved] = useState(false);
  const pageRef = useRef<HTMLElement>(null);
  const [viewport, setViewport] = useState('—');
  const [container, setContainer] = useState('—');

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;

    const updateDimensions = () => {
      const { width, height } = page.getBoundingClientRect();
      setViewport(`${window.innerWidth} × ${window.innerHeight} px`);
      setContainer(`${Math.round(width)} × ${Math.round(height)} px`);
    };

    const observer = new ResizeObserver(updateDimensions);
    observer.observe(page, { box: 'border-box' });
    updateDimensions();
    window.addEventListener('resize', updateDimensions);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateDimensions);
    };
  }, []);

  const activeSection = sections[section];

  return (
    <main ref={pageRef} className={styles.page} lang="zh-CN">
      <header className={styles.header}>
        <span className={styles.brand}>
          <span className={styles.mark} aria-hidden="true" />
          示例页面
        </span>
        <div className={styles.headerTools}>
          <dl className={styles.dimensions}>
            <div>
              <dt>视口</dt>
              <dd>{viewport}</dd>
            </div>
            <div>
              <dt>容器</dt>
              <dd>{container}</dd>
            </div>
          </dl>
          <BackgroundMusic src={musicUrl}>
            {({ isPlaying }) => (
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M8 15V5.5l8-1.8v9.5" />
                <ellipse cx="5.65" cy="15" rx="2.35" ry="1.8" />
                <ellipse cx="13.65" cy="13.2" rx="2.35" ry="1.8" />
                {!isPlaying && (
                  <>
                    <path d="m3 3 14 14" stroke="#f2f4ee" strokeWidth="4" />
                    <path d="m3 3 14 14" />
                  </>
                )}
              </svg>
            )}
          </BackgroundMusic>
        </div>
      </header>

      <AvatarList />

      <div className={styles.content}>
        <article className={styles.feature}>
          <div className={styles.map} aria-hidden="true">
            <div className={styles.contours} />
            <span className={styles.pin} />
          </div>
          <div className={styles.featureBody}>
            <p className={styles.category}>步行路线</p>
            <h1>示例<TextUnderline>路线</TextUnderline></h1>
            <p className={styles.description}>从起点出发，经过中途站后到达终点。</p>
            <div className={styles.featureFooter}>
              <p className={styles.metrics}>2 km <span aria-hidden="true">·</span> 约 30 分钟</p>
              <button
                className={styles.save}
                type="button"
                aria-label="收藏路线"
                aria-pressed={saved}
                onClick={() => setSaved((value) => !value)}
              >
                {saved ? '已收藏' : '收藏'}
              </button>
            </div>
          </div>
        </article>

        <section className={styles.details} aria-labelledby="section-title">
          <div className={styles.switcher} role="group" aria-label="路线信息">
            {(['route', 'prep'] as const).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={section === key}
                onClick={() => setSection(key)}
              >
                {sections[key].label}
              </button>
            ))}
          </div>

          <h2 id="section-title">{activeSection.title}</h2>
          <ul className={styles.stops}>
            {activeSection.items.map((item) => (
              <li key={item.name}>
                <span className={styles.stopDot} aria-hidden="true" />
                <div>
                  <h3>{item.name}</h3>
                  <p>{item.detail}</p>
                </div>
                {'distance' in item && <span className={styles.distance}>{item.distance}</span>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
