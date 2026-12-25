const $ = id => document.getElementById(id), NS = "http://www.w3.org/2000/svg";
const num = (x, d = 0) => x == null ? "none" : (x < 0 ? "−" : "") + Math.abs(x).toLocaleString("en-SG", { minimumFractionDigits: d, maximumFractionDigits: d });
const BLUE = "var(--s1)", ORANGE = "var(--s2)";
const tip = $("tip");

function add(parent, tag, attrs, text) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  parent.appendChild(e);
  return e;
}
function start(id, height) {
  const svg = $(id), width = Math.max(240, svg.clientWidth || svg.parentNode.clientWidth);
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.style.height = height + "px";
  return [svg, width];
}
function showTip(x, y, title, lines) {
  tip.replaceChildren();
  const b = document.createElement("b");
  b.textContent = title;
  tip.appendChild(b);
  lines.forEach(t => { const d = document.createElement("div"); d.textContent = t; tip.appendChild(d); });
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.transform = `translate(${Math.min(Math.max(6, x + 14), innerWidth - w - 6)}px,${y - h - 12 < 6 ? y + 18 : y - h - 12}px)`;
  tip.style.opacity = 1;
}
const hideTip = () => { tip.style.opacity = 0; };
function hover(el, title, lines) {
  el.addEventListener("pointermove", e => showTip(e.clientX, e.clientY, title, lines));
  el.addEventListener("pointerleave", hideTip);
}
// A bar that starts square at the zero line and ends rounded.
function bar(svg, x0, x1, y, h, fill) {
  const w = Math.abs(x1 - x0), r = Math.min(4, w), s = x1 >= x0 ? 1 : -1;
  add(svg, "path", { fill, d: `M${x0},${y}h${s * (w - r)}q${s * r},0 ${s * r},${r}v${h - 2 * r}q0,${r} ${-s * r},${r}h${-s * (w - r)}z` });
}
// Horizontal bars: rows = [label, value, value...], one colour per value.
function bars(id, rows, colours, names, o = {}) {
  const n = colours.length, thick = n > 1 ? 13 : 20, group = 20 + n * thick + (n - 1) * 2 + 14, unit = o.unit || "";
  const [svg, W] = start(id, rows.length * group);
  const all = rows.flatMap(r => r.slice(1)), lo = Math.min(0, ...all), hi = Math.max(0, ...all);
  const left = lo < 0 ? 58 : 0, right = 58, X = v => left + (v - lo) / (hi - lo) * (W - left - right);
  rows.forEach((r, i) => {
    const top = i * group;
    add(svg, "text", { x: 0, y: top + 13, class: "n" }, r[0]);
    if (lo < 0) add(svg, "line", { x1: X(0), x2: X(0), y1: top + 18, y2: top + 20 + n * (thick + 2), stroke: "var(--ink2)", "stroke-width": 1 });
    r.slice(1).forEach((v, j) => {
      const y = top + 20 + j * (thick + 2);
      bar(svg, X(0), X(v), y, thick, colours[j]);
      add(svg, "text", { x: X(v) + (v < 0 ? -6 : 6), y: y + thick / 2 + 4.5, "text-anchor": v < 0 ? "end" : "start", class: "v" }, num(v, o.d) + unit);
    });
    hover(add(svg, "rect", { x: 0, y: top, width: W, height: group - 6, fill: "transparent" }), r[0], r.slice(1).map((v, j) => `${names[j]}: ${num(v, o.d)}${unit}`));
  });
}
function dots(id, rows) {
  const top = 6, step = 38, [svg, W] = start(id, top + rows.length * step + 26);
  const left = 92, X = v => left + v / 8 * (W - left - 14), end = top + rows.length * step;
  for (let v = 0; v <= 8; v += 2) {
    add(svg, "line", { x1: X(v), x2: X(v), y1: top, y2: end, stroke: "var(--grid)" });
    add(svg, "text", { x: X(v), y: end + 18, "text-anchor": "middle" }, v);
  }
  rows.forEach(([name, claim, est, truth, low, high], i) => {
    const y = top + i * step + step / 2;
    add(svg, "text", { x: 0, y: y + 4.5, class: "n" }, name);
    add(svg, "line", { x1: X(low), x2: X(high), y1: y, y2: y, stroke: BLUE, "stroke-width": 2, opacity: .45 });
    if (claim) add(svg, "circle", { cx: X(claim), cy: y, r: 6, fill: ORANGE, stroke: "var(--page)", "stroke-width": 2 });
    add(svg, "circle", { cx: X(est), cy: y, r: 6, fill: BLUE, stroke: "var(--page)", "stroke-width": 2 });
    add(svg, "circle", { cx: X(truth), cy: y, r: 7.5, fill: "none", stroke: "var(--ink)", "stroke-width": 1.8 });
    hover(add(svg, "rect", { x: 0, y: y - step / 2, width: W, height: step, fill: "transparent" }), name,
      [`Claimed: ${num(claim, 1)}`, `My estimate: ${num(est, 1)} (${num(low, 1)} to ${num(high, 1)})`, `True value: ${num(truth, 1)}`]);
  });
}
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const month = m => MONTHS[+m.slice(5) - 1] + " " + m.slice(0, 4);
// Lines with a crosshair: series = [{name, colour, values}], labels drawn at the line ends.
function lines(id, months, series, o) {
  const H = 262, [svg, W] = start(id, H), left = 34, right = o.right || 12, top = o.top || 10, bottom = 26;
  const X = i => left + i / (months.length - 1) * (W - left - right), Y = v => H - bottom - (v - o.min) / (o.max - o.min) * (H - top - bottom);
  for (let v = o.min; v <= o.max + 1e-9; v += o.step) {
    add(svg, "line", { x1: left, x2: W - right, y1: Y(v), y2: Y(v), stroke: "var(--grid)" });
    add(svg, "text", { x: left - 7, y: Y(v) + 4.5, "text-anchor": "end" }, num(v, o.d));
  }
  o.ticks(W).forEach(([i, t]) => add(svg, "text", { x: X(i), y: H - 6, "text-anchor": i === 0 ? "start" : i === months.length - 1 ? "end" : "middle" }, t));
  (o.marks || []).forEach(([i, t, a]) => {
    add(svg, "line", { x1: X(i), x2: X(i), y1: top, y2: H - bottom, stroke: "var(--ink2)", "stroke-dasharray": "3 3" });
    add(svg, "text", { x: X(i) + (a === "end" ? -6 : 6), y: top + 10, "text-anchor": a || "start" }, t);
  });
  series.forEach(s => {
    add(svg, "path", { d: s.values.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(""), fill: "none", stroke: s.colour, "stroke-width": 2, "stroke-linejoin": "round" });
    if (series.length > 1) add(svg, "text", { x: W - right + 9, y: Y(s.values.at(-1)) + 4.5, class: "n" }, s.name);
  });
  const g = add(svg, "g", { opacity: 0 }), cross = add(g, "line", { y1: top, y2: H - bottom, stroke: "var(--ink2)" });
  const heads = series.map(s => add(g, "circle", { r: 5, fill: s.colour, stroke: "var(--page)", "stroke-width": 2 }));
  let at = months.length - 1;
  const show = i => {
    at = Math.max(0, Math.min(months.length - 1, i));
    cross.setAttribute("x1", X(at)); cross.setAttribute("x2", X(at));
    heads.forEach((h, k) => { h.setAttribute("cx", X(at)); h.setAttribute("cy", Y(series[k].values[at])); });
    g.setAttribute("opacity", 1);
    const b = svg.getBoundingClientRect();
    showTip(b.left + X(at), b.top + Y(Math.max(...series.map(s => s.values[at]))), month(months[at]), o.tip(at));
  };
  const hide = () => { g.setAttribute("opacity", 0); hideTip(); };
  const hit = add(svg, "rect", { x: left, y: 0, width: W - left - right, height: H, fill: "transparent" });
  hit.addEventListener("pointermove", e => show(Math.round((e.clientX - svg.getBoundingClientRect().left - left) / (W - left - right) * (months.length - 1))));
  hit.addEventListener("pointerleave", hide);
  svg.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); show(at + d); } };
  svg.onblur = hide;
}
function table(id, head, rows) {
  const t = document.createElement("table"), line = (cells, tag) => {
    const tr = document.createElement("tr");
    cells.forEach(c => { const x = document.createElement(tag); x.textContent = c; tr.appendChild(x); });
    return tr;
  };
  t.appendChild(document.createElement("thead")).appendChild(line(head, "th"));
  const b = t.appendChild(document.createElement("tbody"));
  rows.forEach(r => b.appendChild(line(r, "td")));
  $(id).replaceChildren(t);
}

const GROUPS = { Revolver: "Carry a balance", Transactor: "Pay in full each month", Occasional: "Use it now and then", Inactive: "Never use it" };
const RULES = { "Expected value rule": "By expected value", "Highest risk, same number": "By highest risk", "Random, same number": "At random" };
const segments = DATA.segments.map(([a, b, c]) => [GROUPS[a] || a, b, c]), offers = DATA.offers.map(([a, b]) => [RULES[a], b]);
const err = DATA.errors, errors = [["2015 to 2019", err["1|pre_covid|seasonal_naive"], err["1|pre_covid|gbm"]], ["2024 to 2026", err["1|post_covid|seasonal_naive"], err["1|post_covid|gbm"]]];
const arr = DATA.arrivals, price = DATA.pricing, before = k => price.slice(0, 6).reduce((s, r) => s + r[k], 0) / 6;
const index = k => price.map(r => r[k] / before(k) * 100);

function draw() {
  bars("c1", DATA.campaigns, [ORANGE, BLUE], ["Credited", "Caused"]);
  bars("c2", DATA.ages.map(r => ["Age " + r[0].replace("-", "–"), r[1]]), [BLUE], ["Extra applications per 100"], { d: 1 });
  bars("c3", segments, [ORANGE, BLUE], ["Share of cards", "Share of value"], { unit: "%", d: 1 });
  bars("c4", offers, [BLUE], ["Net value, SGD"]);
  dots("c5", DATA.mix);
  lines("c6", arr.map(r => r[0]), [{ name: "Arrivals", colour: BLUE, values: arr.map(r => r[1] / 1e6) }], {
    min: 0, max: 2, step: .5, d: 1, ticks: W => arr.map((r, i) => [i, r[0]]).filter(([, m]) => m.endsWith("-01") && (+m.slice(0, 4) - 2008) % (W < 420 ? 6 : 4) === 0).map(([i, m]) => [i, m.slice(0, 4)]),
    marks: [[arr.findIndex(r => r[0] === "2020-02"), "Border closures", "end"]], tip: i => [num(arr[i][1]) + " visitors"] });
  bars("c7", errors, [ORANGE, BLUE], ["Same month last year", "My model"], { unit: "%", d: 1 });
  const v = index(1), n = index(2);
  lines("c8", price.map(r => r[0]), [{ name: "Volume", colour: ORANGE, values: v }, { name: "Net revenue", colour: BLUE, values: n }], {
    min: 0, max: 160, step: 40, right: 92, top: 22, ticks: W => (W < 520 ? [0, 6, 11] : [0, 3, 6, 9, 11]).map(i => [i, month(price[i][0])]),
    marks: [[6, "Price cut", "end"]], tip: i => [`Volume: ${num(v[i])} (SGD ${num(price[i][1])})`, `Net revenue: ${num(n[i])} (SGD ${num(price[i][2])})`] });
  bars("c9", [["Before the change", 92.4], ["After fraudsters changed tactics", 21.6], ["After retraining, on later payments", 85.2]], [BLUE], ["Fraud caught"], { unit: "%", d: 1 });
}
table("t1", ["Campaign", "Credited", "Really caused"], DATA.campaigns.map(r => [r[0], num(r[1]), num(r[2])]));
table("t2", ["Age", "Extra per 100", "95% range"], DATA.ages.map(r => [r[0], num(r[1], 1), `${num(r[2], 1)} to ${num(r[3], 1)}`]));
table("t3", ["Group", "Share of cards", "Share of value"], segments.map(r => [r[0], num(r[1], 1) + "%", num(r[2], 1) + "%"]));
table("t4", ["Chosen", "Net value, SGD"], offers.map(r => [r[0], num(r[1])]));
table("t5", ["Channel", "Claimed", "My estimate", "90% range", "True value"], DATA.mix.map(r => [r[0], num(r[1], 1), num(r[2], 1), `${num(r[4], 1)} to ${num(r[5], 1)}`, num(r[3], 1)]));
const years = {};
arr.forEach(([m, x]) => { years[m.slice(0, 4)] = (years[m.slice(0, 4)] || 0) + x; });
table("t6", ["Year", "Visitors"], Object.entries(years).map(([y, x]) => [y === "2026" ? "2026 (Jan to Sep)" : y, num(x)]));
table("t8", ["Month", "Volume, SGD", "Net revenue, SGD"], price.map(r => [month(r[0]), num(r[1]), num(r[2])]));
draw();
// The charts change the page height, so go to the linked section again once they are drawn.
const go = () => { const target = location.hash && $(location.hash.slice(1)); if (target) target.scrollIntoView(); };
go();
addEventListener("load", go);
let last = innerWidth;
addEventListener("resize", () => { if (innerWidth !== last) { last = innerWidth; draw(); } });
addEventListener("scroll", hideTip, { passive: true });
