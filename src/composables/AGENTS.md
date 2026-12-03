# AGENTS.md

本文件补充 `src/composables/` 中涉及 B 站直播间主题的约定。

- 面板跟随主题时，从宿主已经应用的样式表读取深浅配色。样式表无法判断时可以读取 `lab-style`。
- `theme_style` Cookie 和 `bililiveThemeV2.getTheme()` 可能与页面当前渲染不一致。Dark Reader 的接管结果也不代表宿主主题。
- 正式实现只更新 HazelSpam 自身配色。直播间根节点状态、原生主题 API 和实验室偏好由宿主控制。
- 修改跟随行为时，覆盖初始浅色和深色、宿主实时切换、面板手动选择和观察器清理。结合真实直播页和自动化测试验收。
- 涉及浏览器同步或首屏接管的研究见 `codex/host-theme-research` 分支和 `docs/bilibili-live-theme-model.md`。
