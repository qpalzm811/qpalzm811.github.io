"""图标生成器：纯图形，矢量高清。

用法：python tools/build-icons.py

产物两份：

  assets/icons/<名字>.svg   独立 SVG（96×96），双击能看、方便核对形状
  assets/icons/manifest.js  内联用的图形片段，页面直接插进 <svg>

图形直接在 24×24 的画布上画满，不套任何外框 —— 之前套过六边形徽章，
徽章吃掉了一圈边距，4K 大屏上中间那个图形小到看不清，已经去掉。

为什么页面用内联 SVG 而不是 <img> 或 mask-image：
  - 内联 SVG 的 fill 可以吃 CSS 变量，A / C 两版换色不用重画图标
  - Chrome 在 file:// 下会按 CORS 拦掉 mask-image 的外部文件（data URI 才放行），
    而我们必须双击 index.html 就能开，不能依赖本地服务器
  - 矢量任意倍率都锐利，4K 大屏放大也不糊

改图标：改下面的 GLYPHS，再跑一次脚本。镂空用 fill-rule="evenodd"，
同一个 path 里重叠的子路径会互相抵消，零件之间不要重叠。
"""

from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "assets" / "icons"

SIZE = 24                      # 画布，图形按 24×24 画满

# 24×24 画布上的实心图形。镂空子路径靠 evenodd 挖洞。
GLYPHS = {
    # 航班数：俯视客机，机头朝上
    "flight": '<path fill-rule="evenodd" d="M11 2h2v8l9 5v2l-9-2.5V19l3 2v1.5L12 21.5 8 22.5V21l3-2v-6.5L2 17v-2l9-5z"/>',
    # 旅客人数：人形
    "passenger": '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/>',
    # 托运行李数：带拉杆的行李箱，两道竖槽镂空
    "baggage": '<path fill-rule="evenodd" d="M6 7h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z'
               'M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7h-2V6h-2v1z'
               'M8.5 10H10v8H8.5zM14 10h1.5v8H14z"/>',
    # 查验数：照原界面 —— 一张带横线的文件，右下角压一个放大镜。
    # 放大镜要压在文件上又不能被糊住，所以文件的轮廓在右下角直接沿圆弧缺一块，
    # 缺口半径（5）比放大镜外圈（4.2）略大，留出一圈缝。
    # 注意：别用「整圆 + evenodd」当缺口 —— 圆落在文件外面的部分会被填成实心。
    "inspection": '<path fill-rule="evenodd" d="M5 2h8l4 4v5.525A5 5 0 0 0 12.929 20H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z'
                  'M6 6.5h7v1.6H6zM6 10h7v1.6H6zM6 13.5h4v1.6H6z"/>'
                  '<path fill-rule="evenodd" d="M16.5 12.3a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4z'
                  'M16.5 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>'
                  '<path d="M18.53 19.87l1.34-1.34 2.8 2.8-1.34 1.34z"/>',
    # 查获数：照原界面 —— 人形，右下角压一个放大镜（跟查验数区分开）。
    # 身体右上那段圆弧在 (12.118, 14.091) 被缺口圆（圆心 16.5,16.5 半径 5）截断，
    # 之后沿缺口圆走到下边缘 (12.929, 20)。
    "detection": '<circle cx="8.5" cy="7" r="3.2"/>'
                 '<path d="M3 20v-2a5 5 0 0 1 5-5h1A5 5 0 0 1 12.118 14.091A5 5 0 0 0 12.929 20z"/>'
                 '<path fill-rule="evenodd" d="M16.5 12.3a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4z'
                 'M16.5 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>'
                 '<path d="M18.53 19.87l1.34-1.34 2.8 2.8-1.34 1.34z"/>',
    # 案件数：盾形 + 星（照原界面）
    "case": '<path fill-rule="evenodd" d="M12 2l8 3v6c0 5-3.5 9.3-8 11-4.5-1.7-8-6-8-11V5z'
            'M12 7.2l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z"/>',
    # 征税票数：人民币符号
    "tax": '<path d="M6 3h2.8l3.2 5.4L15.2 3H18l-5 8v2h4v2h-4v1h4v2h-4v3h-2v-3H7v-2h4v-1H7v-2h4v-2z"/>',
    # 截留物批次：带封箱带的纸箱
    "goods": '<path fill-rule="evenodd" d="M5 6h14a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 5 6z'
             'M11 6h2v7h-2z"/>',
    # 卫生检出量：医疗箱 + 十字
    "health": '<path fill-rule="evenodd" d="M5 7h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z'
              'M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7h-2V6h-2v1z'
              'M11 10h2v2.5h2.5v2H13V17h-2v-2.5H8.5v-2H11z"/>',
    # 设备总数：显示器
    "device": '<path fill-rule="evenodd" d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'
              'M10 17h4v2h3v2H7v-2h3z"/>',
    # 陆港六项监控图标（视觉方向修订 §8.2；scanTotal 采用体验修订 §11.2 的 6/8/10 堆叠宽度）
    # 在库数：三只封带箱 + 托盘（封带为 4×1.6 镂空短条，不做整条贯通）
    "stock": '<path fill-rule="evenodd" d="M8 3h8v8H8z M10 5h4v1.6h-4z"/><path fill-rule="evenodd" d="M3 12h8v8H3z M5 14h4v1.6H5z"/><path fill-rule="evenodd" d="M13 12h8v8h-8z M15 14h4v1.6h-4z"/><path d="M2 20h20v2H2z"/>',
    # 当日过机数：扫描门 + 向下扫描束 + 门内单件（门底敞开，避免看成显示器）
    "scanDay": '<path d="M2 3h20v3H2z M2 6h2.5v13H2z M19.5 6H22v13h-2.5z M6 17h12v2H6z M11.2 6h1.6l-.8 2.6z"/><path fill-rule="evenodd" d="M9 9h6v8H9z M10.5 11.5h3v1.6h-3z"/>',
    # 累计过机数：同一座扫描门 + 门内三层由窄到宽的堆叠件（6/8/10，梯度更明确）
    "scanTotal": '<path d="M2 3h20v3H2z M2 6h2.5v13H2z M19.5 6H22v13h-2.5z M6 17h12v2H6z M11.2 6h1.6l-.8 2.6z"/><path d="M9 9.2h6v2H9z M8 12h8v2H8z M7 15h10v2H7z"/>',
    # 15 天未过机：纯时钟，画满画布（用户 12-10 确认去掉货箱）
    "overdue": '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z M12 4.6a7.4 7.4 0 1 1 0 14.8 7.4 7.4 0 1 1 0-14.8z"/><path d="M11.1 5.6h1.8v7h-1.8z M12 11.1h5.2v1.8H12z M10.8 10.8h2.4v2.4h-2.4z"/>',
    # 待查验：封带货箱 + 放大镜（用户 12-10 确认换掉清单+沙漏；两者左右不重叠，放大镜内圈才透得出底）
    "pending": '<path fill-rule="evenodd" d="M1 6h12v2H1z M2.5 8h9A1.5 1.5 0 0 1 13 9.5v10a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 1 19.5v-10A1.5 1.5 0 0 1 2.5 8z M6.2 9.5h1.6V20H6.2z"/><path fill-rule="evenodd" d="M17.5 9.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 1 0 0-8.4z M17.5 11.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 1 1 0-5.2z"/><path d="M20.47 16.97l1.4-1.4 2.63 2.63-1.4 1.4z"/>',
    # 查验异常：纯警示三角，感叹号用 evenodd 挖两条（用户 12-10 确认去掉清单）
    "alert": '<path fill-rule="evenodd" d="M12 2l10 19H2z M11.1 8h1.8v6.8h-1.8z M11.1 16.5h1.8v1.8h-1.8z"/>',
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for stale in OUT.glob("*.svg"):
        stale.unlink()

    names = sorted(GLYPHS)

    for name in names:
        # 独立文件用固定颜色，双击就能看；页面里走 CSS 变量
        (OUT / f"{name}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}" width="96" height="96">\n'
            f'  <g fill="#3ed9ee">{GLYPHS[name]}</g>\n'
            f'</svg>\n',
            encoding="utf-8",
        )

    # 图形片段里全是双引号，所以 JS 字符串用单引号包
    entries = ",\n".join(f"  {name}: '{GLYPHS[name]}'" for name in names)
    (OUT / "manifest.js").write_text(
        "/* 由 tools/build-icons.py 生成，别手改。\n"
        f"   图形按 {SIZE}×{SIZE} 画满，没有外框。\n"
        f"   页面插进 <svg viewBox=\"0 0 {SIZE} {SIZE}\"> 用，颜色走 CSS 变量。\n"
        "   加图标：改脚本里的 GLYPHS 再跑一次 python tools/build-icons.py。 */\n"
        f"const ICONS = {{\n{entries},\n}};\n",
        encoding="utf-8",
    )
    print(f"已生成 {len(names)} 个图标 → {OUT}")
    for name in names:
        print(f"  {name}.svg")


if __name__ == "__main__":
    main()
