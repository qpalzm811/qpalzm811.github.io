from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


root = Path(__file__).resolve().parents[1]
font_path = root.parent / '设计方案/BigDataView-master/web/042 大数据分析系统/js/bstable/fonts/fontawesome-webfont.ttf'
out = root / 'assets/air-icons'
out.mkdir(exist_ok=True)
font = ImageFont.truetype(str(font_path), size=76)
icons = {
    'flight': 0xf072, 'passenger': 0xf0c0, 'baggage': 0xf0f2,
    'inspection': 0xf046, 'detection': 0xf002, 'case': 0xf0e3,
    'tax': 0xf145, 'goods': 0xf187, 'device': 0xf108,
}
for name, code in icons.items():
    glyph = chr(code)
    box = font.getbbox(glyph)
    mask = Image.new('L', (128, 128))
    ImageDraw.Draw(mask).text(((128 - box[2] + box[0]) / 2 - box[0],
                              (128 - box[3] + box[1]) / 2 - box[1]), glyph, font=font, fill=255)
    icon = Image.new('RGBA', (128, 128))
    pixels = icon.load()
    for y in range(128):
        for x in range(128):
            t = y / 127
            pixels[x, y] = (int(160 - 100*t), int(246 - 42*t), 255, mask.getpixel((x, y)))
    assert mask.getbbox(), name
    icon.save(out / f'{name}.png')
