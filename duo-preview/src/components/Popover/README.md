# Popover · 好友昵称气泡

在 React H5 页面中，用一个 `Popover` 包住现有头像列表。点击已助力好友的头像显示昵称，再次点击同一个头像收起。列表的间距、布局和原有点击事件由页面保留。

![邀好友助力卡片。点击第一个头像后，气泡显示一二三四五六七和省略号](./preview.png)

## 截图对应的交互

- **9 个头像位**。示例中前 2 位是已助力好友，后 7 位是默认占位。头像直径 28px。空位不会弹出昵称，点击空位会收起当前气泡。
- **昵称最多 7 个字**。正好 7 个字时完整显示，第 8 个字起替换为一个省略号。例如 `一二三四五六七八九十` 显示为 `一二三四五六七…`。完整昵称仍保留在头像的 `data-popover` 和 `aria-label` 中。
- **只有一个气泡**。切换头像时替换昵称、更新箭头位置并重新计时。默认头像图片也可以属于真实用户，能否弹出取决于昵称是否有效。
- **自动避让**。优先在头像上方居中显示。碰到容器或屏幕边缘时，气泡向内移动，箭头指向头像中心。上方放不下且下方空间更大时翻到下方。

[首页示例](../../pages/index.tsx)中的 `InviteFriends` 负责助力卡片、规则详情和 9 个头像位。[气泡组件](./index.tsx)只负责提示交互和定位，复用时无需带上整张卡片。示例昵称、头像、积分和发放日期均为演示数据。

## 接入已有列表

将 `Popover` 放在列表循环外。给有昵称的头像按钮设置完整的 `data-popover`，空位省略该属性。保留原列表的 CSS 和头像数据。

```tsx
import { useRef } from 'react';
import { Popover } from '@/components/Popover';

export function FriendList() {
  const cardRef = useRef<HTMLElement>(null);
  const friends = [
    { id: 1, nickname: '一二三四五六七八九十' },
    { id: 2, nickname: '阿澈' },
  ];

  return (
    <section ref={cardRef}>
      <h2>邀好友助力</h2>
      <Popover boundaryRef={cardRef} maxLength={7} offset={4} autoHide duration={3000}>
        <div className="avatars" role="group" aria-label="助力好友">
          {Array.from({ length: 9 }, (_, index) => {
            const friend = friends[index];
            const name = friend?.nickname?.trim();
            if (!name) {
              return <span key={`empty-${index}`} className="empty-avatar" aria-hidden="true" />;
            }
            return (
              <button key={friend.id} type="button" data-popover={name} aria-label={name}>
                <span className="avatar" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </Popover>
    </section>
  );
}
```

上面的头像样式名用来示意接入位置，可以直接换成项目已有的图片或头像组件。完整布局见[首页样式](../../pages/index.module.css)。请给占位和用户使用不同的 key，避免列表补位后复用错误的元素。

## 控制自动隐藏

| 配置 | 结果 |
| --- | --- |
| 两个属性都省略 | 保持显示，直到用户操作或页面隐藏 |
| `autoHide={true}` | 默认 3 秒后隐藏 |
| `autoHide={true} duration={1500}` | 1.5 秒后隐藏 |
| `autoHide={false} duration={3000}` | 不定时隐藏，开关优先 |
| 只传 `duration={2000}` | 兼容原用法，2 秒后隐藏 |
| `duration={0}` | 取消计时，即使开启了 `autoHide` |

计时从本次打开或切换头像时开始。修改开关或延时会更新计时器，关闭气泡和卸载组件时会清理计时器。

`autoHide={false}` 只关闭定时器。再次点击当前头像、点击外部或空位、按 Esc、滑动或滚动页面、页面进入后台时仍会收起。需要完全禁止弹出时使用 `disabled`。

## 外层和正文样式

外层负责背景、圆角、阴影和内边距，箭头继承外层背景。正文可以独立设置文字颜色、字号、字重和行高。两层都支持 CSS 类和行内样式。

```tsx
<Popover
  className="nickname-bubble"
  style={{ backgroundColor: '#fff', borderRadius: 8 }}
  contentClassName="nickname-text"
  contentStyle={{ color: '#24242b', fontSize: 11, lineHeight: '16px' }}
>
  <button type="button" data-popover="一二三四五六七八九十">查看昵称</button>
</Popover>
```

气泡通过 Portal 挂到 `document.body`，不会撑开头像间距。样式请直接传到相应层，避免使用依赖列表父节点的后代选择器。位置由组件计算，建议通过 `offset`、`placement`、`boundaryRef` 和 `maxWidth` 调整。

## Props

仅 `children` 必填。距离单位为 CSS px，时间单位为毫秒。

| 属性 | 默认值 | 说明 |
| --- | --- | --- |
| `children` | 必填 | 一个列表根元素或单个触发元素。自定义组件需把 `onClick` 传给实际 DOM |
| `content` | 省略 | 省略时读取被点击项的 `data-popover`。传入字符串或 React 节点时，整个子元素作为单一触发器 |
| `selector` | `[data-popover]` | 仅列表模式生效，从点击位置向上查找匹配元素。昵称仍从该元素的 `data-popover` 读取 |
| `autoHide` | 由 `duration` 决定 | 是否启用定时隐藏，显式传 `false` 可暂停使用已配置的延时 |
| `duration` | 关闭时 0，开启时 3000 | 正数表示显示时长，0 表示不计时 |
| `maxLength` | 列表 7，单元素 0 | 字符串的最大展示字数，省略号不计入。0 仅按宽度省略，React 节点不做字符截断 |
| `maxWidth` | 104 | 气泡总宽度上限，包含左右内边距。短昵称按实际宽度显示 |
| `placement` | `top` | 优先方向，可选 `top` 或 `bottom` |
| `offset` | 8 | 气泡主体和触发元素之间的距离。示例按钮高 36px，头像高 28px，设为 4 后距头像边缘为 8px |
| `boundaryRef` | 可见视口 | 限制左右边界的容器引用。示例传入助力卡片，边界内侧预留 8px |
| `showArrow` | `true` | 显示指向头像的箭头 |
| `disabled` | `false` | 禁用气泡，保留原有点击事件 |
| `className` / `style` | 无 | 气泡外层的附加类名和行内样式 |
| `contentClassName` / `contentStyle` | 无 | 正文的附加类名和行内样式 |

## 接口数据与适配检查

- 头像图片和昵称分开处理。昵称缺失、空字符串或全空格时，省略 `data-popover`，避免把空值拼成字符串。用户列表更新后，当前头像被删除或昵称被清空时，气泡会收起。
- 保持点击事件能冒泡到列表根节点。点击头像内部的图片或图标也能找到对应按钮。原事件调用 `preventDefault()` 后，组件会跳过本次切换。
- 支持 `Intl.Segmenter` 的环境按可见字符计数，组合表情按一个字符处理。旧版 WebView 回退到按 Unicode 码点计数，复杂表情可能占多个位置。
- 字数限制和宽度限制同时生效。自定义大字号、较宽的表情或窄容器可能让 CSS 提前省略。需要多留空间时调大 `maxWidth`，并在目标 App 内检查长昵称、首尾头像及页面缩放。
