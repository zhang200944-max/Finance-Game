# 不卡死、不丢进度：13 项检查

在真的浏览器里打开 `game/index.html`，故意制造麻烦（字体连不上、画面出错、中途离开、切到后台、存档坏掉……），看游戏能不能自己缓过来。大约 10 秒跑完。

```
cd tests/robust
npm install
npx playwright-core install chromium     # 电脑上已有 Chromium 就跳过，把路径写进环境变量 CHROMIUM_PATH
node run.js                              # 测现在的游戏
node run.js 旧版.html                     # 测别的版本，用来对比
node run.js ../../game/index.html 存档    # 只跑名字里带“存档”的几项
```

有一项没过，命令就返回 1。
