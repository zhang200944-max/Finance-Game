# 原型和早期作品（只做参考，不再更新）

| 文件 | 是什么 | 状态 |
|---|---|---|
| `mv-collage-sample_散户的那一夜.html` | 复古剪报拼贴风的 MV 样片，现在游戏里 MV 的样式就是照它做的 | 已用进游戏 |
| `art-styles_模板画风大全.html` | 各种画风的样板，用来挑以后换的画风 | 参考 |
| `3d-street_鲸与狼3D.html` | 瑞幸 3D 第三人称街道样品（v4），需要联网加载 three.js | 已放弃 3D |
| `3d-diorama_2号店的两年.html` | 斜 45 度“町景”小模型，九句歌词九种天气，需要联网加载 three.js | 已放弃 |
| `old_小小理财家.html` | 最早的柠檬水小摊关卡 | 已放弃，从零重来 |
| `old_交易所学徒.html` | 最早的 30 天 A 股模拟交易 | 已放弃 |

相关文档：`docs/3D化-进度.md`、`docs/3D模型-提示词.md`、`docs/町景样品.md`、`docs/小小理财家-关卡计划.md`。

## 3D 样品（2026-12-25，还在讨论，没有替换游戏）

`3d-tavern_金葡萄酒馆.html`：双击就能玩，不需要联网。1637 年 2 月 3 日的哈勒姆运河街 + “金葡萄”酒馆 + 那场没人举手的拍卖，三四分钟。手机、电脑都能玩。

- 源码在 `3d-tavern/src/`：`gfx.js` 画法（动画上色、描边、自动积雪、柔光和光束），`figures.js` 人物，`street.js` 街道，`tavern.js` 酒馆，`main.js` 走路 / 镜头 / 剧情，`audio.js` 声音，`sky/` 三张画好的天空（怎么画的见 `3d-tavern/tools/README.md`）。
- 改完重新打包：`cd prototypes/3d-tavern && npm install && npm run build`。
- 网址后面加 `?test`，画面停住，由 `window.__T.step(秒)` 推进，给自动试玩用。
