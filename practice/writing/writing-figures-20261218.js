"use strict";

window.UnlockWritingFigures = (() => {
  const width = 1440;
  const height = 960;
  const ink = "#191919";
  const shades = ["#353535", "#777777", "#b3b3b3", "#e0e0e0"];
  const spriteRoot = new URL("art/", document.currentScript.src);
  const spritePositions = {
    entry: ["office", 0], inspect: ["office", 1], document: ["office", 2], certificate: ["office", 3],
    mark: ["office", 3], calendar: ["office", 4], team: ["office", 5],
    monitor: ["equipment", 0], tool: ["equipment", 1], factory: ["equipment", 2],
    box: ["equipment", 3], truck: ["equipment", 4], meter: ["equipment", 5],
    signal: ["field", 0], map: ["field", 1], water: ["field", 2], stack: ["field", 3],
    folder: ["field", 3], photo: ["field", 4], building: ["field", 5]
  };
  const spriteCache = new Map();

  function position(report, stage, index) {
    return report.artwork === "clothing" ? ["clothing", [0, 1, 2, 5, 4, 3][index]] : spritePositions[stage.icon];
  }

  function ready(report) {
    if (report.type !== "process") return Promise.resolve();
    const sprites = new Set(report.stages.map((stage, i) => position(report, stage, i)?.[0]).filter(Boolean));
    return Promise.all([...sprites].map(name => {
      if (!spriteCache.has(name)) {
        const image = new Image();
        const loaded = new Promise(resolve => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        });
        spriteCache.set(name, { image, loaded });
        image.src = window.UnlockWritingPreviewArt?.[name] || new URL("process-" + name + ".png", spriteRoot).href;
      }
      return spriteCache.get(name).loaded;
    }));
  }

  function processArtwork(ctx, report, stage, index, x, y) {
    const placement = position(report, stage, index);
    const image = placement && spriteCache.get(placement[0])?.image;
    if (!image?.naturalWidth) {
      workSymbol(ctx, stage.icon, x, y);
      return;
    }
    const cell = placement[1];
    const sw = image.naturalWidth / 3, sh = image.naturalHeight / 2;
    ctx.save();
    ctx.filter = "contrast(1.06)";
    ctx.drawImage(image, (cell % 3) * sw, Math.floor(cell / 3) * sh, sw, sh, x - 115, y - 115, 230, 230);
    ctx.restore();
  }

  function text(ctx, value, x, y, { size = 31, align = "center", bold = false, fill = ink } = {}) {
    ctx.font = (bold ? "bold " : "") + size + "px Arial";
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = fill;
    ctx.fillText(String(value), x, y);
  }

  function wrapped(ctx, value, x, y, available, options = {}) {
    const size = options.size || 31;
    ctx.font = (options.bold ? "bold " : "") + size + "px Arial";
    const rows = [];
    let current = "";
    for (const word of value.split(/\s+/)) {
      const combined = current ? current + " " + word : word;
      if (current && ctx.measureText(combined).width > available) {
        rows.push(current);
        current = word;
      } else current = combined;
    }
    if (current) rows.push(current);
    rows.forEach((row, i) => text(ctx, row, x, y + (i - (rows.length - 1) / 2) * size * 1.13, options));
  }

  function stroke(ctx, points, colour = ink, lineWidth = 4, dash = []) {
    ctx.save();
    ctx.strokeStyle = colour;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function block(ctx, x, y, w, h, fill = "#ededed", edge = ink, line = 3) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (edge) {
      ctx.lineWidth = line;
      ctx.strokeStyle = edge;
      ctx.strokeRect(x, y, w, h);
    }
  }

  function polygon(ctx, points, fill = "#ddd", edge = ink, line = 3) {
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.lineWidth = line;
      ctx.strokeStyle = edge;
      ctx.stroke();
    }
  }

  function circle(ctx, x, y, radius, fill = "#fff", edge = ink, line = 3) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.lineWidth = line;
      ctx.strokeStyle = edge;
      ctx.stroke();
    }
  }

  function arrow(ctx, x, y, endX, endY) {
    stroke(ctx, [[x, y], [endX, endY]], ink, 5);
    const direction = Math.atan2(endY - y, endX - x);
    const corners = [direction + Math.PI * .84, direction - Math.PI * .84];
    polygon(ctx, [[endX, endY], ...corners.map(angle => [endX + 21 * Math.cos(angle), endY + 21 * Math.sin(angle)])], ink, null);
  }

  function legend(ctx, names, options = {}) {
    const band = Math.min(380, 1300 / names.length);
    const y = options.y ?? 878;
    for (const [index, name] of names.entries()) {
      const start = width / 2 - band * names.length / 2 + index * band;
      if (options.lines) {
        const dash = index ? [13, 9] : [];
        stroke(ctx, [[start + 16, y], [start + 67, y]], ink, 4, dash);
        if (index) block(ctx, start + 34, y - 7, 14, 14, "#fff");
        else circle(ctx, start + 41, y, 8);
      } else {
        block(ctx, start + 20, y - 15, 37, 30, shades[index], ink, 2);
      }
      wrapped(ctx, name, start + 78, y, band - 86, { size: 29, align: "left" });
    }
  }

  function maximum(values) {
    const raw = Math.max(...values) / 5 || 1;
    const scale = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map(n => n * scale).find(n => n >= raw);
    return step * 5;
  }

  function cartesian(ctx, report) {
    const x = 145, y = 173, right = 1363, bottom = 742;
    const graphWidth = right - x, graphHeight = bottom - y;
    const axisMax = maximum(report.series.flatMap(item => item.values));
    const scale = amount => bottom - amount * graphHeight / axisMax;
    text(ctx, report.unit, x, 124, { size: 29, align: "left" });
    for (let tick = 0; tick <= 5; tick++) {
      const amount = axisMax * tick / 5;
      const level = scale(amount);
      stroke(ctx, [[x, level], [right, level]], tick ? "#ccc" : ink, tick ? 2 : 3);
      text(ctx, amount.toLocaleString("en-GB", { maximumFractionDigits: 2 }), x - 15, level, { align: "right", size: 28 });
    }
    stroke(ctx, [[x, y], [x, bottom]]);
    const isLine = report.type === "line";
    const advance = graphWidth / report.labels.length;
    const point = index => x + advance * (index + .5);
    report.labels.forEach((name, index) => wrapped(ctx, name, point(index), bottom + 56, advance - 12, { size: 30 }));
    for (const [index, series] of report.series.entries()) {
      if (isLine) {
        const points = series.values.map((amount, column) => [point(column), scale(amount)]);
        stroke(ctx, points, ink, 6, index ? [18, 12] : []);
        for (const [cx, cy] of points) {
          if (index) block(ctx, cx - 11, cy - 11, 22, 22, "#fff");
          else circle(ctx, cx, cy, 11, ink, null);
        }
      } else {
        const barWidth = Math.min(72, advance * .26);
        series.values.forEach((amount, column) => {
          const top = scale(amount);
          block(ctx, point(column) + (index ? 5 : -barWidth - 5), top, barWidth, bottom - top, shades[index], ink, 2);
        });
      }
    }
    legend(ctx, report.series.map(s => s.name), { lines: isLine });
  }

  function pie(ctx, report) {
    const radius = 231;
    for (const [i, series] of report.series.entries()) {
      const cx = 405 + i * 630;
      const cy = 466;
      text(ctx, series.name, cx, 162, { size: 35, bold: true });
      let start = -Math.PI / 2;
      for (const [part, value] of series.values.entries()) {
        const end = start + Math.PI * 2 * value / 100;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, start, end);
        ctx.closePath();
        ctx.fillStyle = shades[part];
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#fff";
        ctx.stroke();
        const mid = (start + end) / 2;
        text(ctx, value + "%", cx + Math.cos(mid) * radius * .68, cy + Math.sin(mid) * radius * .68,
          { size: 37, bold: true, fill: part < 2 ? "#fff" : ink });
        start = end;
      }
    }
    legend(ctx, report.labels, { y: 813 });
  }

  function table(ctx, report) {
    const startX = 76, top = 153, first = 274, cell = 337, header = 120, row = 108;
    block(ctx, startX, top, first + 3 * cell, header, "#eee", ink, 3);
    text(ctx, "Location or group", startX + first / 2, top + header / 2, { size: 30, bold: true });
    report.series.forEach(({ name }, i) => wrapped(ctx, name, startX + first + (i + .5) * cell, top + header / 2,
      cell - 27, { size: 33, bold: true }));
    for (const [i, label] of report.labels.entries()) {
      const y = top + header + i * row;
      block(ctx, startX, y, first + 3 * cell, row, i % 2 ? "#f7f7f7" : "#fff", ink, 3);
      wrapped(ctx, label, startX + 18, y + row / 2, first - 38, { align: "left", size: 33 });
      report.series.forEach(({ values }, col) => text(ctx, values[i], startX + first + (col + .5) * cell, y + row / 2, { size: 35 }));
    }
    for (let col = 0; col < 3; col++) {
      const x = startX + first + col * cell;
      stroke(ctx, [[x, top], [x, top + header + row * report.labels.length]], ink, 3);
    }
  }

  function workSymbol(ctx, kind, cx, cy) {
    ctx.save();
    ctx.translate(cx - 130, cy - 88);
    ctx.scale(1.3, 1.28);
    const paper = (x = 60, y = 10, w = 85, h = 106) => {
      block(ctx, x, y, w, h, "#f7f7f7");
      for (let line = 0; line < 4; line++) {
        stroke(ctx, [[x + 12, y + 22 + 17 * line], [x + w - 12 - (line === 3 ? 16 : 0), y + 22 + 17 * line]], "#585858", 2.7);
      }
    };
    const monitor = () => {
      block(ctx, 26, 9, 151, 91, "#b0b0b0");
      block(ctx, 34, 17, 135, 71, "#f7f7f7", ink, 2);
      block(ctx, 94, 100, 15, 21, "#888");
      block(ctx, 72, 121, 59, 8, "#a9a9a9");
    };
    switch (kind) {
      case "inspect":
        paper(37, 14);
        circle(ctx, 130, 64, 35, "#f7f7f7");
        circle(ctx, 130, 64, 25, "#e9e9e9");
        stroke(ctx, [[153, 92], [181, 119]], ink, 12);
        break;
      case "document":
        paper(57, 12);
        break;
      case "entry":
        paper(57, 11);
        polygon(ctx, [[127, 111], [134, 85], [164, 35], [177, 43], [147, 96]], "#aaa");
        break;
      case "certificate":
      case "mark":
        paper(55, 13);
        circle(ctx, 140, 90, 23, "#e4e4e4");
        stroke(ctx, [[129, 90], [138, 99], [151, 83]], ink, 4);
        break;
      case "monitor":
      case "chart":
        monitor();
        for (const [i, h] of [17, 33, 27, 43].entries()) block(ctx, 54 + i * 26, 76 - h, 15, h, shades[i], ink, 1.5);
        break;
      case "signal":
        block(ctx, 86, 64, 28, 59, "#c9c9c9");
        circle(ctx, 100, 57, 6, ink, null);
        for (const radius of [17, 34, 51]) {
          ctx.beginPath();
          ctx.arc(100, 57, radius, Math.PI * 1.16, Math.PI * 1.84);
          ctx.lineWidth = 3;
          ctx.strokeStyle = ink;
          ctx.stroke();
        }
        break;
      case "team":
        for (const x of [51, 100, 150]) {
          circle(ctx, x, 44, 16, "#ddd");
          polygon(ctx, [[x - 23, 104], [x - 20, 80], [x - 11, 65], [x + 11, 65], [x + 20, 80],
            [x + 23, 104]], "#bcbcbc");
        }
        break;
      case "calendar":
        block(ctx, 44, 23, 112, 100, "#f4f4f4");
        block(ctx, 44, 23, 112, 23, "#999");
        for (const x of [57, 81, 105, 129]) for (const y of [58, 80, 102]) {
          block(ctx, x, y, 13, 10, y === 80 && x === 105 ? "#747474" : "#fff", ink, 1);
        }
        break;
      case "map":
        polygon(ctx, [[32, 38], [76, 24], [123, 40], [170, 25], [170, 108],
          [123, 123], [76, 107], [32, 121]], "#ededed");
        stroke(ctx, [[76, 25], [76, 107]], "#8b8b8b", 2);
        stroke(ctx, [[123, 40], [123, 122]], "#8b8b8b", 2);
        stroke(ctx, [[48, 96], [70, 75], [108, 77], [140, 62], [156, 72]], ink, 3, [6, 4]);
        break;
      case "meter":
        circle(ctx, 99, 63, 45, "#e2e2e2");
        circle(ctx, 99, 63, 36, "#fff");
        stroke(ctx, [[69, 62], [76, 62]], "#444", 2);
        stroke(ctx, [[99, 33], [99, 40]], "#444", 2);
        stroke(ctx, [[122, 63], [129, 63]], "#444", 2);
        stroke(ctx, [[99, 64], [120, 43]], ink, 4);
        circle(ctx, 99, 64, 4, ink, null);
        break;
      case "water":
        block(ctx, 24, 68, 151, 48, "#e0e0e0", null);
        stroke(ctx, [[24, 68], [40, 61], [57, 69], [74, 61], [91, 69], [108, 61], [125, 69],
          [142, 61], [159, 69], [175, 63]], ink, 3);
        block(ctx, 84, 41, 31, 44, "#bbb");
        stroke(ctx, [[99, 25], [99, 41]], ink, 3);
        break;
      case "truck":
        block(ctx, 26, 39, 99, 57, "#b6b6b6");
        polygon(ctx, [[125, 50], [153, 50], [177, 74], [177, 96], [125, 96]], "#f0f0f0");
        polygon(ctx, [[133, 58], [150, 58], [165, 74], [133, 74]], "#ccc");
        circle(ctx, 56, 101, 15, "#555");
        circle(ctx, 146, 101, 15, "#555");
        break;
      case "building":
      case "factory":
        polygon(ctx, [[27, 53], [62, 27], [100, 47], [139, 30], [172, 53], [172, 112], [27, 112]], "#d3d3d3");
        block(ctx, 81, 65, 42, 47, "#9b9b9b");
        for (const x of [42, 138]) block(ctx, x, 65, 16, 22, "#f2f2f2");
        break;
      case "tool":
        block(ctx, 30, 64, 138, 18, "#b9b9b9");
        block(ctx, 41, 82, 12, 36, "#d9d9d9");
        block(ctx, 145, 82, 12, 36, "#d9d9d9");
        block(ctx, 87, 31, 31, 32, "#8e8e8e");
        stroke(ctx, [[103, 12], [103, 31]], ink, 7);
        block(ctx, 129, 44, 25, 19, "#eee");
        break;
      case "photo":
        block(ctx, 37, 46, 120, 65, "#aaa");
        block(ctx, 61, 31, 32, 15, "#cfcfcf");
        circle(ctx, 100, 78, 24, "#eee");
        circle(ctx, 100, 78, 14, "#707070");
        break;
      case "stack":
      case "folder":
        for (let i = 0; i < 3; i++) block(ctx, 44 + 7 * i, 73 - i * 16, 111, 23, "#e3e3e3");
        break;
      case "box":
        polygon(ctx, [[45, 60], [103, 70], [157, 55], [157, 102], [104, 119], [45, 104]], "#d4d4d4");
        polygon(ctx, [[45, 60], [27, 41], [83, 29], [103, 70]], "#eee");
        polygon(ctx, [[103, 70], [123, 34], [175, 37], [157, 55]], "#bfbfbf");
        stroke(ctx, [[104, 71], [104, 118]], "#555", 3);
        break;
    }
    ctx.restore();
  }

  function process(ctx, report) {
    const centres = [256, 720, 1184, 1184, 720, 256];
    for (const [index, stage] of report.stages.entries()) {
      const x = centres[index], top = index < 3 ? 0 : 392;
      circle(ctx, x - 168, 194 + top, 21);
      text(ctx, index + 1, x - 168, 194 + top, { size: 29, bold: true });
      wrapped(ctx, stage.label, x - 133, 194 + top, 319, { align: "left", size: 31, bold: true });
      processArtwork(ctx, report, stage, index, x, 360 + top);
      if (index === 2) arrow(ctx, x, 466, x, 547);
      else if (index < 5) {
        const direction = index < 2 ? 1 : -1;
        arrow(ctx, x + 147 * direction, 360 + top, centres[index + 1] - 147 * direction, 360 + top);
      }
    }
  }

  function maps(ctx, report) {
    const fill = { forest: "#dedede", water: "#d4d4d4", open: "#f5f5f5", building: "#fff", road: "#efefef" };
    for (const [index, plan] of report.plans.entries()) {
      const left = 66 + 665 * index;
      const top = 207;
      const span = 610;
      text(ctx, plan.date, left + span / 2, 161, { size: 35, bold: true });
      block(ctx, left, top, span, 546, "#fefefe");
      const gx = left + 21;
      const cellWidth = 180;
      const mid = top + 273;
      for (const [slot, feature] of plan.features.entries()) {
        const x = gx + (slot % 3) * 195;
        const y = top + (slot < 3 ? 27 : 335);
        const dy = slot < 3 ? 208 : 182;
        block(ctx, x, y, cellWidth, dy, fill[feature.kind], "#292929", 3);
        if (feature.kind === "forest") {
          for (const shift of [36, 69, 102, 137]) {
            polygon(ctx, [[x + shift, y + 21], [x + shift - 9, y + 39], [x + shift + 9, y + 39]], "#a3a3a3", "#686868", 1.5);
          }
        } else if (feature.kind === "water") {
          stroke(ctx, [[x + 25, y + 39], [x + 50, y + 27], [x + 75, y + 39], [x + 100, y + 27],
            [x + 125, y + 39], [x + 150, y + 27]], "#686868", 2.5);
        } else if (feature.kind === "building") {
          stroke(ctx, [[x + 8, y + 9], [x + cellWidth - 8, y + 9]], "#999", 2);
        }
        wrapped(ctx, feature.label, x + cellWidth / 2, y + dy / 2 + 7, cellWidth - 19, { size: 26 });
        const edgeY = slot < 3 ? y + dy : y;
        stroke(ctx, [[x + cellWidth / 2, edgeY], [x + cellWidth / 2, mid + (slot < 3 ? -25 : 25)]], "#777", 2);
      }
      stroke(ctx, [[left + 2, mid - 25], [left + span - 2, mid - 25]], "#555", 3);
      stroke(ctx, [[left + 2, mid + 25], [left + span - 2, mid + 25]], "#555", 3);
      text(ctx, report.route, left + span / 2, mid, { size: 27 });
    }
    arrow(ctx, 124, 877, 124, 819);
    text(ctx, "N", 124, 795, { size: 28, bold: true });
  }

  function describe(report) {
    if (report.type === "process") return report.stages.map(({ label }, i) => (i + 1) + ". " + label).join(". ");
    if (report.type === "map") return report.plans.map(({ date, features }) =>
      date + ". " + ["North-west","North-central","North-east","South-west","South-central","South-east"]
        .map((direction, i) => direction + ": " + features[i].label).join(". ") + ". Central route: " + report.route).join(". ");
    return report.unit + ". " + report.series.map(series =>
      series.name + ". " + report.labels.map((label, index) => label + ": " + series.values[index]).join(", ")).join(". ");
  }

  function paint(canvas, report) {
    const ctx = canvas.getContext("2d");
    block(ctx, 0, 0, width, height, "#fff", null);
    wrapped(ctx, report.title, width / 2, 72, width - 130, { size: 42, bold: true });
    const builder = { bar: cartesian, line: cartesian, pie, table, process, map: maps }[report.type];
    builder(ctx, report);
  }

  function draw(report) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.className = "writing-chart";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", report.title + ". " + describe(report));
    paint(canvas, report);
    if (report.type === "process") ready(report).then(() => paint(canvas, report));
    return canvas;
  }

  async function imageBlob(report) {
    await ready(report);
    return new Promise((resolve, reject) => draw(report).toBlob(blob => blob ? resolve(blob) :
      reject(new Error("The task figure could not be attached. Try downloading again."))));
  }

  return { draw, imageBlob };
})();