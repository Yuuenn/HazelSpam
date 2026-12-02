# B 站宿主 UI 本机联调

这套流程用于处理 B 站直播页 DOM 更新导致的入口失效、浮层错位和主题样式问题。核心分工是：

- 人类开发者负责通过肉眼确认“哪个宿主位置最自然”和实际交互是否正常。
- Agent 负责根据真实 DOM 样本实现探测、幂等注入、自动重挂载和回归测试。

不根据截图猜选择器，也不在找不到可信挂载点时随意注入。

## 首次准备

1. 安装 Chrome 或 Edge 与最新稳定版 Tampermonkey。
2. 在浏览器扩展管理页开启开发者模式，并在 Tampermonkey 详细页开启“允许用户脚本”。
3. 在仓库根目录执行：

```sh
corepack enable
corepack prepare pnpm@10.30.3 --activate
pnpm install --frozen-lockfile
pnpm dev:host-ui
```

4. 打开终端输出的本机地址，或直接访问：

```text
http://127.0.0.1:5173/__vite-plugin-monkey.install.user.js
```

5. 按 Tampermonkey 提示安装开发版脚本。联调时禁用正式版 HazelSpam，避免两个脚本同时注入。

`dev:host-ui` 固定使用 `127.0.0.1:5173`，端口被占用时会直接报错，不会静默切换端口导致已安装的开发脚本断开。

## 人类开发者：肉眼定位

在真实直播间中打开 DevTools，使用元素选择器依次选中：

1. 新弹幕输入框。
2. “发送”按钮。
3. 希望安放 HazelSpam 入口的原生操作区。
4. 该操作区和输入框的最小稳定共同祖先。

优先判断视觉和交互语义，不要先被 class 名引导。需要确认：

- 入口与 B 站原生图标尺寸、间距和对齐一致。
- 不会挤压输入框、发送按钮、SC 或其他操作。
- 宽屏、窄屏、网页全屏与播放器全屏下的布局均可接受。
- 浅色、深色和带直播间皮肤的页面上均清晰可见。

## 采集可交给 Agent 的样本

选中目标元素后，在 Console 执行下列片段。它只保留 DOM 结构、class 与常用语义属性，会删除文本、输入值、内联样式和其他可能携带个人数据的属性。

```js
copy(
  (() => {
    const source = $0
    if (!(source instanceof Element)) throw new Error('请先在 Elements 面板选中元素')
    const root = source.cloneNode(true)
    const allowed = new Set([
      'class', 'role', 'type', 'aria-label', 'aria-expanded', 'aria-pressed',
      'aria-disabled', 'data-report', 'data-testid'
    ])
    ;[root, ...root.querySelectorAll('*')].forEach((node) => {
      ;[...node.attributes].forEach((attr) => {
        if (!allowed.has(attr.name)) node.removeAttribute(attr.name)
      })
      if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
        node.value = ''
        node.removeAttribute('value')
        node.removeAttribute('placeholder')
      }
    })
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const texts = []
    while (walker.nextNode()) texts.push(walker.currentNode)
    texts.forEach((node) => { node.textContent = '' })
    return root.outerHTML
  })()
)
```

提交给 Agent 的最小材料包：

- 一张包含弹幕编辑器整体的截图，标出期望挂载位置。
- 输入框、发送按钮、操作区和共同祖先的四份脱敏 DOM 片段。
- 当前页面类型：普通直播间、网页全屏或其他特殊表面。
- 浏览器视口大小和主题状态。
- 复现步骤，尤其是按钮在切换房间或改变布局后才消失的情况。

不要提供 Cookie、请求头、完整页面 HTML、弹幕输入内容或账号信息。

## Agent：代码实现边界

Agent 收到样本后按以下顺序工作：

1. 在 `src/composables/useAppButtonInjection.ts` 中将输入框、发送按钮和操作区视为组合特征，不将某个单一 class 当成永久真值。
2. 优先挂载到人类确认的 B 站原生操作区；保留旧 UI 兼容分支，不创建独立悬浮入口。
3. 注入必须幂等，页面重绘后可自动重挂载，且页面内始终最多只有一个 HazelSpam 入口。
4. 找不到可信宿主时不注入，通过 `Logger('AppButtonInjection')` 输出可诊断信息。
5. 样式以 `hazelspam-*` class 或 `data-*` 属性为业务入口；B 站 class 只用于定位宿主，不承载 HazelSpam 的主要视觉语义。
6. 为新 UI、旧 UI、延迟出现、宿主重建和防重复注入补充测试。

## 联调节奏

每轮只验证一个变量，推荐顺序：

1. Agent 根据最小 DOM 样本实现首个版本并运行定向测试。
2. 人类刷新真实直播间，只判断挂载位置和默认状态。
3. Agent 处理尺寸、间距和颜色。
4. 人类按验收矩阵执行布局、主题与重挂载检查。
5. Agent 运行 `pnpm check`，整理风险与未覆盖场景。

人类反馈尽量使用“操作 → 观察结果 → 期望结果”格式，例如：

```text
操作：从普通模式切到网页全屏。
观察：B 站重建了弹幕编辑器，HazelSpam 入口消失。
期望：重建完成后入口回到原生操作区，且只有一个。
```

## 人工验收矩阵

| 场景 | 需要确认 |
| --- | --- |
| 普通宽屏 | 位置、对齐、点击打开面板 |
| 普通窄屏 | 不挤压输入框、发送按钮或 SC |
| 网页全屏 | 宿主重建后自动恢复且不重复 |
| 切换直播间 | 新编辑器出现后自动恢复 |
| 浅色 / 深色 | 默认、hover、focus-visible 和运行状态可辨识 |
| 直播间皮肤 | 图标颜色与宿主原生工具一致 |
| 未登录 / 凭据缺失 | 错误状态可辨识，点击仍能打开面板 |

修改完成后至少运行：

```sh
pnpm test
pnpm typecheck
pnpm lint
```
