#!/usr/bin/env python3
"""把 src/ 下的 CSS、JS、立绘、书法字体子集打包成单文件 index.html。

用法：python3 build.py
依赖：pip install fonttools brotli
书法字体 Ma Shan Zheng（SIL OFL 1.1）不入库，缺失时自动下载。
"""
import base64
import pathlib
import re
import subprocess
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / 'src'
FONT = SRC / 'fonts' / 'MaShanZheng-Regular.ttf'
FONT_URL = 'https://github.com/google/fonts/raw/main/ofl/mashanzheng/MaShanZheng-Regular.ttf'

# 动态拼接、正则抓不到的书法字
EXTRA = ('水浒卡梁山干脆面一百单八将零一二三四五六七八九十百第位章江湖初闯逼上替天行道战恶奇市宝酒首'
         '胜利英雄末路忠义堂排座次卡册好汉选择豪气结束回合撕开包装再来一包吃面收入组集肆遇箱淬炼痛饮离开'
         '继续新的旅程玩法说明出发天罡地煞二期待续金闪银铜基础星击败铜钱生命格挡菜单获得物又是锁殁'
         '大获全胜旗开得胜宝物我的抽牌弃牌堆点翻淬炼后知道了关闭取消确定再想想算了买下删除'
         '羁绊泊替天行道香辣味附张★')


def font_face(chars: str) -> str:
    if not FONT.exists():
        FONT.parent.mkdir(parents=True, exist_ok=True)
        print('downloading font ...')
        urllib.request.urlretrieve(FONT_URL, FONT)
    out = SRC / 'fonts' / 'calli.woff2'
    subprocess.run([sys.executable, '-m', 'fontTools.subset', str(FONT), f'--text={chars}',
                    '--flavor=woff2', f'--output-file={out}', '--no-hinting', '--desubroutinize'], check=True)
    b64 = base64.b64encode(out.read_bytes()).decode()
    print(f'font subset: {len(chars)} glyphs, {out.stat().st_size // 1024} KB')
    return f"@font-face{{font-family:Calli;src:url(data:font/woff2;base64,{b64}) format('woff2');font-display:swap}}"


def main():
    css = (SRC / 'style.css').read_text('utf-8')
    data = (SRC / 'data.js').read_text('utf-8')
    game = (SRC / 'game.js').read_text('utf-8')
    tpl = (SRC / 'template.html').read_text('utf-8')

    chars = set(EXTRA)
    for m in re.finditer(r"\b(?:name|nick|sk|ch|star|title|seal|n|passive|bg)\s*:\s*'([^']*)'", data):
        chars.update(m.group(1))
    for m in re.finditer(r'class="[^"]*calli[^"]*"[^>]*>([^<]*)<', game):
        chars.update(re.sub(r'\$\{[^}]*\}', '', m.group(1)))
    for m in re.finditer(r"calli\">([^<$]*)", game):
        chars.update(m.group(1))
    chars = ''.join(sorted(c for c in chars if ord(c) > 0x2000))

    art = ''.join(
        f".a-{p.stem}{{background-image:url(data:image/webp;base64,{base64.b64encode(p.read_bytes()).decode()})}}"
        for p in sorted((SRC / 'art').glob('*.webp')))

    js = data + '\n' + game
    html = (tpl.replace('/*@@FONT@@*/', font_face(chars))
               .replace('/*@@ART@@*/', art)
               .replace('/*@@CSS@@*/', css)
               .replace('/*@@JS@@*/', js))
    (ROOT / 'index.html').write_text(html, 'utf-8')
    print(f'index.html: {len(html.encode()) // 1024} KB')


if __name__ == '__main__':
    main()
