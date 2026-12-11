import json
import subprocess
from pathlib import Path

from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from PIL import Image


root = Path(__file__).resolve().parents[1]
schema = json.loads(subprocess.check_output(
    ['node', '-p', "JSON.stringify(require('./airport-data.js'))"], cwd=root,
).decode('utf-8'))
assets = root / 'assets'

with Image.open(root / '空港复刻ui.jpg') as reference:
    reference.convert('RGB').crop((472, 173, 1338, 882)).save(
        assets / 'air-scene.webp', quality=94,
    )

book = Workbook()
guide = book.active
guide.title = '填写说明'
guide.append(['工作表', '填报口径', '格式示例（仅供参考）'])
guide.append(['全部工作表', '蓝字浅蓝底为填报区。保留工作表名称、字段和固定指标名称。粘贴数值，缺项留空，确认无量时填 0。', '空白和 0 含义不同'])
guide.append(['统计信息', '只填一行。统计年月和现场日期为文本。填写当日现场数据时，现场日期必须在统计月内。', '2026-10 / 2026-10-31'])
guide.append(['总体数据概览', '填写统计月和上年同月的汇总原值，共 7 项固定指标。案件数同时用于风险态势分析。同比由页面计算。', '航班数 / 91 / 76'])
guide.append(['旅客月度数据', '每个年月一行，可填写多个年份。月度同比要跟上年同月比，请至少填满两个年度。年度图汇总实际填报值，非完整年度有标记；同比缺月不计算。', '2025 / 10 / 5060 / 4700'])
guide.append(['航线来源', '填报统计月的各航线分类架次。同一个国家或地区只填一行。国家分类与入出境汇总口径以现场确认结果为准。', '日本 / 13'])
guide.append(['风险态势分析', '征税票数按票、截留物批次按批次填报，这两项单位已固定。卫生检出量只填数量，单位可留空；如需标注请填现场实际单位。三项与总体数据概览的同名指标请填同一数值。', '卫生检出量 / 15'])
guide.append(['设备运行情况', '每台设备一行。使用唯一的设备名称，状态按现场文本填写。', '先期机检设备 1 / 在线'])
guide.append(['当日现场数据', '填写现场日期当天的汇总数据。航班数用架次、旅客用人次、托运行李用件、查验及查获用次。', '托运行李数 / 1188'])
guide.append(['导入方式', '将填好的文件另存为 .xlsx，在空港页点击“导入 Excel”。导入后本机大屏以当前工作簿为准。', '示例仅在本页，不参与导入'])

metrics = schema['airportMetrics']
prefilled = {
    '总体数据概览': [[name] for name in metrics['overview']],
    '风险态势分析': [[name, None, unit] for name, unit in metrics['risk'].items()],
    '当日现场数据': [[name] for name in metrics['daily']],
}
fixed_labels = set(prefilled)
widths = {
    '统计信息': (24, 24),
    '总体数据概览': (24, 22, 22),
    '旅客月度数据': (14, 14, 22, 22),
    '航线来源': (32, 24),
    '风险态势分析': (24, 22, 22),
    '设备运行情况': (38, 24),
    '当日现场数据': (24, 22),
    '填写说明': (23, 86, 34),
}

for name, headings in schema['airportSheets'].items():
    sheet = book.create_sheet(name)
    sheet.append(headings)
    for row in prefilled.get(name, []):
        sheet.append(row)
    rows = 2 if name == '统计信息' else sheet.max_row if name in fixed_labels else 30
    for row in sheet.iter_rows(min_row=2, max_row=rows, max_col=len(headings)):
        for cell in row:
            # 指标名和固定单位是模板写死的，不算填报区
            if name in fixed_labels and (cell.column == 1 or cell.value in ('票', '批次')):
                cell.font = Font(name='Arial', size=11, color='172F45')
                continue
            cell.fill = PatternFill('solid', fgColor='EEF7FF')
            cell.font = Font(name='Arial', size=11, color='144E8D')
            if name == '统计信息' or name == '设备运行情况' or (
                name == '航线来源' and cell.column == 1
            ) or (name == '风险态势分析' and cell.column == 3):
                cell.number_format = '@'
    if name == '总体数据概览':
        sheet['A4'].comment = Comment('统计月案件数也用于页面的风险态势分析。', '填报说明')
    if name == '风险态势分析':
        sheet['C3'].comment = Comment('截留物批次的单位固定为“批次”，不需要改。', '填报说明')
        sheet['C4'].comment = Comment('卫生检出量的单位可留空；如需标注请填现场采用的单位，例如件、千克。', '填报说明')

for sheet in book:
    sheet.freeze_panes = 'A2'
    sheet.sheet_view.showGridLines = False
    sheet.sheet_format.defaultRowHeight = 21
    for column, width in enumerate(widths[sheet.title], 1):
        sheet.column_dimensions[get_column_letter(column)].width = width
    for cell in sheet[1]:
        cell.fill = PatternFill('solid', fgColor='123951')
        cell.font = Font(name='Arial', size=11, color='FFFFFF', bold=True)
    sheet.row_dimensions[1].height = 26
    if sheet is guide:
        for row in sheet.iter_rows(min_row=2):
            sheet.row_dimensions[row[0].row].height = 39
            for cell in row:
                cell.font = Font(name='Arial', size=11, color='172F45')
                cell.alignment = Alignment(wrap_text=True, vertical='center')

book.save(assets / '空港旅检数据填报模板.xlsx')
