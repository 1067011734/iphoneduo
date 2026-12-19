import { useEffect, useRef, useState } from 'react';

import { BackgroundMusic } from '@/components/BackgroundMusic';
import { Popover } from '@/components/Popover';
import { TextUnderline } from '@/components/TextUnderline';

import styles from './index.module.css';

const musicUrl = 'https://media.w3.org/2010/07/bunny/04-Death_Becomes_Fur.mp4';

// 示例数据。null 表示空位，portrait 对应本地头像图中的序号。
const hikers = [
  { id: 1, nickname: '一二三四五六七八九十', portrait: 0 },
  { id: 2, nickname: '阿澈', portrait: 1 },
  { id: 3, nickname: '一只松果', portrait: 2 },
  null,
  { id: 5, nickname: '风从松岭来', portrait: 4 },
  { id: 6, nickname: '小鹿', portrait: 5 },
  null,
  null,
  { id: 9, nickname: '去山顶看云海', portrait: 8 },
];

const sections = {
  route: {
    label: '路线',
    title: '沿途三站',
    items: [
      { name: '杉林入口', detail: '沿着林间栈道出发', distance: '0 km' },
      { name: '镜湖湖畔', detail: '在湖边停一会儿', distance: '1.8 km' },
      { name: '松岭观景台', detail: '走过最后一段缓坡', distance: '4.2 km' },
    ],
  },
  prep: {
    label: '行前',
    title: '出发前准备',
    items: [
      { name: '带上饮水', detail: '途中补给点较少' },
      { name: '穿防滑鞋', detail: '湖边木栈道容易潮湿' },
      { name: '留意返程时间', detail: '把下山时间也算进去' },
    ],
  },
} as const;

type Section = keyof typeof sections;

export default function HomePage() {
  const [section, setSection] = useState<Section>('route');
  const [saved, setSaved] = useState(false);
  const pageRef = useRef<HTMLElement>(null);
  const routeCardRef = useRef<HTMLElement>(null);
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
          山间周末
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

      <div className={styles.content}>
        <article ref={routeCardRef} className={styles.feature}>
          <div className={styles.map} aria-hidden="true">
            <div className={styles.contours} />
            <span className={styles.pin} />
          </div>
          <div className={styles.featureBody}>
            <p className={styles.category}>湖畔徒步</p>
            <h1>松岭<TextUnderline>环湖线</TextUnderline></h1>
            <p className={styles.description}>穿过杉林，沿着湖岸走到山脊上的观景台。</p>
            <div className={styles.featureFooter}>
              <p className={styles.metrics}>4.2 km <span aria-hidden="true">·</span> 约 90 分钟</p>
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
          <section className={styles.companions}>
            <h2>同行山友</h2>
            <Popover boundaryRef={routeCardRef} offset={4}>
              <div className={styles.avatars} role="group" aria-label="同行山友">
                {hikers.map((hiker, index) => {
                  const nickname = hiker?.nickname?.trim();
                  const portrait = hiker?.portrait;
                  const avatar = portrait == null ? (
                    <span className={styles.defaultAvatar} aria-hidden="true" />
                  ) : (
                    <span
                      className={styles.portrait}
                      aria-hidden="true"
                      style={{ backgroundPositionX: `${portrait * 12.5}%` }}
                    />
                  );

                  if (!hiker || !nickname) {
                    return <div key={`empty-${index}`} aria-hidden="true">{avatar}</div>;
                  }

                  return (
                    <button key={hiker.id} type="button" aria-label={nickname} data-popover={nickname}>
                      {avatar}
                    </button>
                  );
                })}
              </div>
            </Popover>
          </section>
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
