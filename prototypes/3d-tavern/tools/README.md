# 天空是怎么画的

游戏里用的三张天空（`src/sky/*.webp`）是先算好再放进去的，玩的时候不用现算，手机不费力。

1. `clouds.py`：摆好一朵朵积雨云，算出太阳照上去的明暗。
2. `paint.py`：给云和天上色，黄昏、白天、夜里各一套颜色。

重新生成（要先装 `numpy numba scipy pillow`，全程不到两分钟）：

```
mkdir -p /tmp/sky && python3 clouds.py /tmp/sky && python3 paint.py /tmp/sky ../src/sky 1 93
```

`paint.py` 会顺手存三张 `view-*.jpg` 预览，看完删掉就行。想改天空颜色，只改 `paint.py` 里的 `P`。
