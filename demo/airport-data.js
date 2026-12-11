const airportSheets = {
  "统计信息": ["统计年月", "现场日期"],
  "总体数据概览": ["指标", "本期", "上年同期"],
  "旅客月度数据": ["年份", "月份", "入境人次", "出境人次"],
  "航线来源": ["国家或地区", "航班架次"],
  "风险态势分析": ["指标", "数量", "单位"],
  "设备运行情况": ["设备名称", "运行状态"],
  "当日现场数据": ["指标", "数量"],
};

const airportMetrics = {
  /* 总体数据概览按甲方原界面补齐到 7 项；卫生检出量是纯数字指标，没有单位 */
  overview: {
    航班数: "架次", 旅客人数: "人次", 案件数: "件", 征税票数: "票",
    托运行李数: "件", 截留物批次: "批次", 卫生检出量: null,
  },
  /* 风险态势分析 4 项：案件数取概览，另外三项在本表填。单位固定的不强制改，卫生检出量可留空 */
  risk: { 征税票数: "票", 截留物批次: "批次", 卫生检出量: null },
  daily: { 航班数: "架次", 旅客人数: "人次", 托运行李数: "件", 查验数: "次", 查获数: "次" },
};

const airportData = (() => {
  const storageKey = "qzui.airport.snapshot.v1";
  const demo = {
    period: "2026-10", date: "2026-10-31",
    overview: {
      航班数: [911, 762], 旅客人数: [107363, 91347], 案件数: [11, 14], 征税票数: [10, 10],
      托运行李数: [80702, 67252], 截留物批次: [11, 11], 卫生检出量: [15, 15],
    },
    passengers: [
      [2025, 1, 4190, 3870], [2025, 2, 4260, 4000], [2025, 3, 3880, 3560],
      [2025, 4, 4100, 3900], [2025, 5, 4610, 4010], [2025, 6, 4820, 4460],
      [2025, 7, 4760, 4360], [2025, 8, 5050, 4690], [2025, 9, 4790, 4520],
      [2025, 10, 5060, 4700], [2025, 11, 4540, 4220], [2025, 12, 4810, 4660],
      [2026, 1, 4320, 3930], [2026, 2, 4890, 4230], [2026, 3, 4260, 3980],
      [2026, 4, 4790, 4070], [2026, 5, 5050, 4510], [2026, 6, 5320, 5110],
      [2026, 7, 5690, 5320], [2026, 8, 5910, 5350], [2026, 9, 5670, 4930],
      [2026, 10, 6010, 5310],
    ],
    routes: [["菲律宾", 341], ["马来西亚", 251], ["中国香港", 191], ["日本", 128]],
    risk: { 征税票数: [10, "票"], 截留物批次: [11, "批次"], 卫生检出量: [15, null] },
    devices: [
      ["红外测温设备 1", "在线"], ["红外测温设备 2", "在线"],
      ["全景核辐射设备", "在线"], ["先期机检设备 1", "检修"],
      ["先期机检设备 2", "离线"], ["毫米波人体安检仪", "在线"],
    ],
    daily: { 航班数: 12, 旅客人数: 1426, 托运行李数: 1188, 查验数: 129, 查获数: 8 },
  };

  function fail(context, message) {
    throw new Error(`${context}：${message}`);
  }

  function text(value, field, limit) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > limit) {
      fail(field, `请填写 1 至 ${limit} 字的文本`);
    }
    return value.trim();
  }

  function quantity(value, field, decimal = false) {
    if (value == null || value === "") return null;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 ||
        value > 999999999999 || (!decimal && !Number.isInteger(value))) {
      fail(field, `请填写非负${decimal ? "数值" : "整数"}，或留空`);
    }
    return value;
  }

  function readRows(book, sheetName) {
    const headings = airportSheets[sheetName];
    if (sheetName === "旅客月度数据" && !book.Sheets[sheetName] && book.Sheets.旅客月度同比) {
      sheetName = "旅客月度同比";
    }
    const sheet = book.Sheets[sheetName];
    if (!sheet || !sheet["!ref"]) fail(sheetName, "缺少工作表或表头");
    const range = XLSX.utils.decode_range(sheet["!ref"]);
    if (range.e.r > 1000 || range.e.c > 30) fail(sheetName, "表格超出 1000 条记录或 31 列");
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1, range: 0, raw: true, defval: null, blankrows: true,
    });
    if (headings.some((heading, i) => rows[0]?.[i] !== heading)) {
      fail(sheetName, `第 1 行的表头应为 ${headings.join("、")}`);
    }
    return rows.slice(1).flatMap((row, i) => {
      const context = `${sheetName}第 ${i + 2} 行`;
      for (let col = 0; col < headings.length; col++) {
        const cell = sheet[XLSX.utils.encode_cell({ r: i + 1, c: col })];
        if (cell?.f != null || cell?.t === "e") fail(context, "请粘贴数值，不要使用公式或错误值");
      }
      const values = row.slice(0, headings.length);
      return values.every(value => value == null || value === "") ? [] : [[values, context]];
    });
  }

  function uniqueRows(rows, parse) {
    const found = new Map();
    for (const [row, context] of rows) {
      const [key, value] = parse(row, context);
      if (found.has(key)) fail(context, `“${key}”重复`);
      found.set(key, value);
    }
    return found;
  }

  function namedRows(rows, metrics, parse) {
    return Object.fromEntries(uniqueRows(rows, ([key, ...values], context) => {
      if (!Object.hasOwn(metrics, key)) fail(context, `指标须为 ${Object.keys(metrics).join("、")}`);
      return [key, parse(values, context, metrics[key])];
    }));
  }

  function read(bytes) {
    const book = XLSX.read(bytes, { type: "array", cellFormula: true });
    const rows = Object.fromEntries(Object.keys(airportSheets).map(name => [name, readRows(book, name)]));
    if (rows.统计信息.length !== 1) fail("统计信息", "请填写一个统计月份");
    const [[metadata]] = rows.统计信息;
    const [period, date] = metadata;
    if (typeof period !== "string" || !/^20\d\d-(0[1-9]|1[0-2])$/.test(period)) {
      fail("统计信息", "统计年月请按 YYYY-MM 文本填写");
    }
    if (date != null && date !== "" && (typeof date !== "string" || !date.startsWith(`${period}-`) ||
        !/^20\d\d-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date)) {
      fail("统计信息", "现场日期请填写统计月内的 YYYY-MM-DD 文本");
    }

    const overview = namedRows(rows.总体数据概览, airportMetrics.overview, ([current, prior], field) =>
      [quantity(current, `${field}本期`), quantity(prior, `${field}上年同期`)]);
    const passengers = [...uniqueRows(rows.旅客月度数据, ([year, month, inbound, outbound], field) => {
      if (!Number.isInteger(year) || year < 1999 || year > 2099 ||
          !Number.isInteger(month) || month < 1 || month > 12) {
        fail(field, "年份请填写 1999 至 2099 的整数，月份请填写 1 至 12 的整数");
      }
      return [`${year} 年 ${month} 月`, [year, month, quantity(inbound, `${field}入境人次`), quantity(outbound, `${field}出境人次`)]];
    }).values()];
    const routes = [...uniqueRows(rows.航线来源, ([country, flights], field) =>
      [text(country, `${field}国家或地区`, 24), quantity(flights, `${field}航班架次`)]).entries()];
    const risk = namedRows(rows.风险态势分析, airportMetrics.risk, ([value, unit], field, defaultUnit) => {
      const number = quantity(value, `${field}数量`, defaultUnit == null);
      if (defaultUnit && unit != null && unit !== "" && unit !== defaultUnit) fail(field, `单位应为“${defaultUnit}”`);
      /* 单位固定的项目按固定单位走；没有固定单位的（如卫生检出量）填了就用，没填就留空，不强制 */
      const filled = unit == null || unit === "" ? null : text(unit, `${field}单位`, 12);
      return [number, defaultUnit ?? filled];
    });
    const devices = [...uniqueRows(rows.设备运行情况, ([name, status], field) =>
      [text(name, `${field}设备名称`, 40), text(status, `${field}运行状态`, 12)]).entries()];
    const daily = namedRows(rows.当日现场数据, airportMetrics.daily, ([value], field) => quantity(value, field));
    const hasDaily = Object.values(daily).some(value => value != null);
    if (hasDaily && !date) fail("统计信息", "填报当日现场数据时请同时填写现场日期");
    if (!hasDaily && !Object.values(overview).some(values => values.some(value => value != null)) &&
        !passengers.some(row => row[2] != null || row[3] != null) && !routes.some(row => row[1] != null) &&
        !Object.values(risk).some(([value]) => value != null) && !devices.length) {
      fail("工作簿", "请至少填写一项业务数据");
    }
    return { period, date: date || null, overview, passengers, routes, risk, devices, daily };
  }

  function stored() {
    try {
      return JSON.parse(localStorage.getItem(storageKey));
    } catch {
      return null;
    }
  }

  function save(data) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  return { demo, read, stored, save };
})();

if (typeof module === "object" && module.exports) module.exports = { airportSheets, airportMetrics };
