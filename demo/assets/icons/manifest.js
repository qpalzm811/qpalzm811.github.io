/* 由 tools/build-icons.py 生成，别手改。
   图形按 24×24 画满，没有外框。
   页面插进 <svg viewBox="0 0 24 24"> 用，颜色走 CSS 变量。
   加图标：改脚本里的 GLYPHS 再跑一次 python tools/build-icons.py。 */
const ICONS = {
  alert: '<path fill-rule="evenodd" d="M12 2l10 19H2z M11.1 8h1.8v6.8h-1.8z M11.1 16.5h1.8v1.8h-1.8z"/>',
  baggage: '<path fill-rule="evenodd" d="M6 7h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7h-2V6h-2v1zM8.5 10H10v8H8.5zM14 10h1.5v8H14z"/>',
  case: '<path fill-rule="evenodd" d="M12 2l8 3v6c0 5-3.5 9.3-8 11-4.5-1.7-8-6-8-11V5zM12 7.2l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z"/>',
  detection: '<circle cx="8.5" cy="7" r="3.2"/><path d="M3 20v-2a5 5 0 0 1 5-5h1A5 5 0 0 1 12.118 14.091A5 5 0 0 0 12.929 20z"/><path fill-rule="evenodd" d="M16.5 12.3a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4zM16.5 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/><path d="M18.53 19.87l1.34-1.34 2.8 2.8-1.34 1.34z"/>',
  device: '<path fill-rule="evenodd" d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM10 17h4v2h3v2H7v-2h3z"/>',
  flight: '<path fill-rule="evenodd" d="M11 2h2v8l9 5v2l-9-2.5V19l3 2v1.5L12 21.5 8 22.5V21l3-2v-6.5L2 17v-2l9-5z"/>',
  goods: '<path fill-rule="evenodd" d="M5 6h14a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 5 6zM11 6h2v7h-2z"/>',
  health: '<path fill-rule="evenodd" d="M5 7h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7h-2V6h-2v1zM11 10h2v2.5h2.5v2H13V17h-2v-2.5H8.5v-2H11z"/>',
  inspection: '<path fill-rule="evenodd" d="M5 2h8l4 4v5.525A5 5 0 0 0 12.929 20H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM6 6.5h7v1.6H6zM6 10h7v1.6H6zM6 13.5h4v1.6H6z"/><path fill-rule="evenodd" d="M16.5 12.3a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4zM16.5 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/><path d="M18.53 19.87l1.34-1.34 2.8 2.8-1.34 1.34z"/>',
  overdue: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z M12 4.6a7.4 7.4 0 1 1 0 14.8 7.4 7.4 0 1 1 0-14.8z"/><path d="M11.1 5.6h1.8v7h-1.8z M12 11.1h5.2v1.8H12z M10.8 10.8h2.4v2.4h-2.4z"/>',
  passenger: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/>',
  pending: '<path fill-rule="evenodd" d="M1 6h12v2H1z M2.5 8h9A1.5 1.5 0 0 1 13 9.5v10a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 1 19.5v-10A1.5 1.5 0 0 1 2.5 8z M6.2 9.5h1.6V20H6.2z"/><path fill-rule="evenodd" d="M17.5 9.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 1 0 0-8.4z M17.5 11.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 1 1 0-5.2z"/><path d="M20.47 16.97l1.4-1.4 2.63 2.63-1.4 1.4z"/>',
  scanDay: '<path d="M2 3h20v3H2z M2 6h2.5v13H2z M19.5 6H22v13h-2.5z M6 17h12v2H6z M11.2 6h1.6l-.8 2.6z"/><path fill-rule="evenodd" d="M9 9h6v8H9z M10.5 11.5h3v1.6h-3z"/>',
  scanTotal: '<path d="M2 3h20v3H2z M2 6h2.5v13H2z M19.5 6H22v13h-2.5z M6 17h12v2H6z M11.2 6h1.6l-.8 2.6z"/><path d="M9 9.2h6v2H9z M8 12h8v2H8z M7 15h10v2H7z"/>',
  stock: '<path fill-rule="evenodd" d="M8 3h8v8H8z M10 5h4v1.6h-4z"/><path fill-rule="evenodd" d="M3 12h8v8H3z M5 14h4v1.6H5z"/><path fill-rule="evenodd" d="M13 12h8v8h-8z M15 14h4v1.6h-4z"/><path d="M2 20h20v2H2z"/>',
  tax: '<path d="M6 3h2.8l3.2 5.4L15.2 3H18l-5 8v2h4v2h-4v1h4v2h-4v3h-2v-3H7v-2h4v-1H7v-2h4v-2z"/>',
};
