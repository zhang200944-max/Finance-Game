# 金融档案馆（暂名）

一个讲真实金融历史案件的网页游戏，给高中生玩，零基础也能懂。

- **玩**：双击 `game/index.html`，或者在 `game` 文件夹里运行 `python3 -m http.server 8000` 后打开 http://localhost:8000
- **案件**：《一杯咖啡的账》（瑞幸咖啡，2019—2023）、郁金香泡沫（1637 哈勒姆，名字待定）

## 用 Claude Code 打开
1. 把这个文件夹解压到电脑上，比如 `~/finance-game`
2. 终端里：`cd ~/finance-game && claude`
3. Claude Code 会自动读 `CLAUDE.md`（项目说明和规矩）和 `.claude/skills/`（做新案件的流程）
4. 已经是 git 仓库，有一次初始提交。第一次可以说：“看看 CLAUDE.md 里的已知问题，先修手机上的”

## 文件夹
| 位置 | 内容 |
|---|---|
| `CLAUDE.md` | 给 Claude Code 的项目说明：代码地图、用户定的规矩、下一步、已知问题 |
| `game/index.html` | 主游戏最新版（会客厅 + 两个案件） |
| `game/luckin-standalone.html` | 瑞幸单独版（公开发布过的那份） |
| `docs/` | 设计、史实、进度、试玩报告等 19 份文档 |
| `prototypes/` | 放弃的方向和早期作品，只做参考 |
| `.claude/skills/finance-case-pipeline/` | 做新案件的全自动流程 |

## 原来在 claude.ai 上的链接
- 合并版游戏：https://claude.ai/artifact/WLnEDHsDwxxR7DJreKqotU
- 瑞幸单独版（公开）：https://claude.ai/artifact/JX7dRPFkZkw8JJARMbwRWU
- 思维导图（白板，没法导出成文件，留链接）：https://claude.ai/artifact/EUUSSqD2BrUpveXFxTGzpE
