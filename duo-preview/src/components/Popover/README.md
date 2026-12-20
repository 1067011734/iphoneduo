# 点击头像显示昵称

点击头像，昵称会显示在头像上方。点击另一个头像，气泡随之切换。再点当前头像或点空白处即可收起。

![用通用头像演示点击中间头像后显示昵称的效果](./preview.png)

## 已有头像列表，怎么接入？

引入 `Popover` 后，只改两处。

1. **在循环外**，用一个 `<Popover>` 包住现有的列表容器。原来的布局、间距和点击事件都可以保留。
2. **在循环内**，给每个头像的点击区域加上 `data-popover`，值为该用户的完整昵称。没有昵称就省略这个属性。

下面带 `+` 的行是需要添加的内容。导入路径和字段名按你的代码替换。

```diff
+ import { Popover } from './Popover';

+ <Popover>
    <div className="avatars">
      {users.map(user => (
        <button
          key={user.id}
          type="button"
+         data-popover={user.name?.trim() || undefined}
        >
          <img src={user.avatar} alt={user.name || '默认头像'} />
        </button>
      ))}
    </div>
+ </Popover>
```

**先试一个头像。** 把它的属性临时写成 `data-popover="示例昵称"`。点击能看到气泡后，再换成你自己的昵称字段。列表直接渲染图片时，也可以把属性加在 `img` 上。

默认图片和空位分开处理。有昵称的用户即使用默认图片，也照常传昵称。空位不传昵称，点击只会收起已打开的气泡。

## 想调整效果，改哪里？

下面的设置都加在外层 `<Popover>` 上。比如，想显示前 7 个字、2 秒后自动收起，把开始标签改为 `<Popover maxLength={7} autoHide duration={2000}>`。

| 想要的效果 | 添加的属性 |
| --- | --- |
| 3 秒后自动收起 | `autoHide` |
| 关闭定时隐藏，仍可手动收起 | `autoHide={false}` |
| 自定义显示时间，单位毫秒 | `autoHide duration={1500}` |
| 显示前 7 个字，超过才加省略号 | `maxLength={7}`，列表默认如此 |
| 仅按可用宽度省略 | `maxLength={0} maxWidth={160}` |
| 优先显示在头像下方 | `placement="bottom"` |
| 调整气泡间距或隐藏箭头 | `offset={6}` 或 `showArrow={false}` |
| 设置气泡背景和圆角 | `style={{ backgroundColor: '#fff', borderRadius: 8 }}` |
| 设置昵称字号和颜色 | `contentStyle={{ fontSize: 12, color: '#333' }}` |
| 使用已有的 CSS 类 | `className="bubble"` 设置外层，`contentClassName="label"` 设置正文 |

不传 `autoHide` 和 `duration` 时不会计时。单独传正数 `duration` 也会启用计时，切换头像会重新计时。`autoHide={false}` 或 `duration={0}` 都能关闭计时。

## 常见问题

- **点哪个头像都显示同一个昵称？** 列表模式下省略 `content`。确认每个 `data-popover` 都在对应头像上，列表容器上不要设置它。
- **点击没反应？** 检查头像元素上是否有非空的 `data-popover`。自定义列表组件需要把 `onClick` 传给实际 DOM 元素，头像的点击事件需要能冒泡到列表。
- **气泡超出容器？** 给外部容器设置 `ref={boxRef}`，再给 `Popover` 设置 `boundaryRef={boxRef}`。气泡会在左右边缘内移，箭头仍指向头像。
- **昵称提前出现省略号？** 字数和宽度同时生效。加大字号后可以相应调大 `maxWidth`，默认宽度上限为 104px，包含内边距。
