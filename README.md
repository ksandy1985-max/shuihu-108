# 水浒卡 · 梁山干脆面

肉鸽卡牌构筑网页游戏，单文件 HTML，手机竖屏可玩。

选一位好汉为主角闯荡三章（每章 8 层），每场战斗胜利后撕开一包「梁山干脆面」，三选一把好汉卡收入卡组，收集一百单八将。

- **在线游玩**：https://ksandy1985-max.github.io/shuihu-108/
- **一期**：三十六天罡（8 张金闪立绘 + 28 张书法剪影卡）、6 位主角、6 组羁绊、12 件宝物、8 个奇遇
- **二期**：七十二地煞

## 目录

```
index.html        # 构建产物（GitHub Pages 直接托管）
build.py          # 打包脚本：内联 CSS/JS、立绘 base64、书法字体子集
src/
  template.html   # HTML 外壳
  style.css       # 样式（红金怀旧卡面）
  data.js         # 卡牌 / 主角 / 羁绊 / 敌人 / 宝物 / 奇遇 数据
  game.js         # 引擎与界面
  art/*.webp      # 8 张金卡立绘
```

## 构建

```bash
pip install fonttools brotli
python3 build.py   # 生成 index.html
```

书法字体：[Ma Shan Zheng](https://fonts.google.com/specimen/Ma+Shan+Zheng)（SIL Open Font License 1.1），构建时只截取用到的汉字内嵌。

> 「梁山干脆面」为原创包装，仅向 90 年代干脆面集卡文化致敬，与任何商业品牌无关。
