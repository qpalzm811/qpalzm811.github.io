import json

from pathlib import Path
import openpyxl
from PIL import Image

out = Path(__file__).resolve().parents[1] / 'assets'
out.mkdir(exist_ok=True)
root = out.parents[1]
inputs = root / '二次修改需求'
sheet = openpyxl.load_workbook(next(inputs.glob('*13县区*.xlsx')), data_only=True).active
rows = list(sheet.values)[3:17]
base = root / '设计方案' / 'BigDataView-master'

def outlines(path, bounds):
    west, north, sx, sy = bounds
    result = []
    for item in json.loads(path.read_text(encoding='utf-8-sig'))['features']:
        geo = item['geometry']
        if geo['type'] not in ('Polygon', 'MultiPolygon'):
            continue
        polys = [geo['coordinates']] if geo['type']=='Polygon' else geo['coordinates']
        paths = []
        for poly in polys:
            for ring in poly:
                coords = [f'{(x-west)*sx:.1f},{(north-y)*sy:.1f}' for x,y,*_ in ring]
                paths.append('M'+' '.join(coords)+'Z')
        result.append([item['properties']['name'], ''.join(paths)])
    return result

county = outlines(next(base.rglob('350500.json')), (117.48,25.96,245,272))
china_file = next(p for p in base.rglob('china.json') if not json.loads(p.read_text(encoding='utf-8-sig')).get('UTF8Encoding'))
china = outlines(china_file,(73,54,10,11))
(out/'data.js').write_text('const source = '+json.dumps(dict(rows=rows,county=county,china=china),ensure_ascii=False,separators=(',',':'))+';', encoding='utf8')
refs = inputs/'1+3+n_需求界面参考图.assets'
with Image.open(refs / 'image-20261113093344628.png') as img:
    box = (.28, .23, .72, .75)
    crop = tuple(round(fraction * img.size[i % 2]) for i, fraction in enumerate(box))
    img.convert('RGB').crop(crop).save(out / 'air.webp', quality=95)


