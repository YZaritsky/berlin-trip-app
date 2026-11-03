// Berlin trip widget for Scriptable (small + medium). v5
// Data: trip.json from SITE (cached for offline). Weather: Open-Meteo, no key. Photographic Brandenburg Gate background with offline fallback.
const SITE = "https://berlin-trip-app.vercel.app/";
const BER = { lat: 52.52, lon: 13.405 };
const FALLBACK = { start: "2026-12-10T10:20:00+02:00", end: "2026-12-13T20:10:00+02:00", days: [] };

const C = {
  gold: new Color("#e7b65a"), cream: new Color("#fbf3e6"), soft: new Color("#fbf3e6", 0.75),
  glass: new Color("#ffffff", 0.14)
};

const fm = FileManager.local();
const dir = fm.documentsDirectory();
const cacheTrip = fm.joinPath(dir, "berlin-trip.json");
const cacheWx = fm.joinPath(dir, "berlin-trip-weather.json");

function readCache(p) { try { return fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null; } catch (e) { return null; } }
async function getJSON(url, p) {
  try {
    const r = new Request(url); r.timeoutInterval = 8;
    const j = await r.loadJSON();
    if (j && typeof j === "object" && !j.error) { fm.writeString(p, JSON.stringify({ at: Date.now(), data: j })); return { data: j, live: true, at: Date.now() }; }
  } catch (e) {}
  const c = readCache(p);
  if (c && c.data) return { data: c.data, live: false, at: c.at };
  if (c && c.days) return { data: c, live: false, at: 0 }; // cache written by the old widget version
  return null;
}

const WX = [[0, "\u2600\ufe0f", "\u05d1\u05d4\u05d9\u05e8"], [1, "\ud83c\udf24\ufe0f", "\u05d1\u05d4\u05d9\u05e8 \u05d1\u05e8\u05d5\u05d1\u05d5"], [2, "\u26c5", "\u05de\u05e2\u05d5\u05e0\u05df \u05d7\u05dc\u05e7\u05d9\u05ea"], [3, "\u2601\ufe0f", "\u05de\u05e2\u05d5\u05e0\u05df"], [48, "\ud83c\udf2b\ufe0f", "\u05e2\u05e8\u05e4\u05dc"],
  [57, "\ud83c\udf26\ufe0f", "\u05d8\u05e4\u05d8\u05d5\u05e3"], [67, "\ud83c\udf27\ufe0f", "\u05d2\u05e9\u05dd"], [77, "\ud83c\udf28\ufe0f", "\u05e9\u05dc\u05d2"], [82, "\ud83c\udf27\ufe0f", "\u05de\u05de\u05d8\u05e8\u05d9\u05dd"], [86, "\ud83c\udf28\ufe0f", "\u05de\u05de\u05d8\u05e8\u05d9 \u05e9\u05dc\u05d2"], [99, "\u26c8\ufe0f", "\u05e1\u05d5\u05e4\u05ea \u05e8\u05e2\u05de\u05d9\u05dd"]];
function wxInfo(code) { for (const [max, ico, txt] of WX) if (code <= max) return { ico, txt }; return { ico: "\ud83c\udf21\ufe0f", txt: "" }; }

function berlinNow(now) { return new Date(now.toLocaleString("en-US", { timeZone: "Europe/Berlin" })); }
function ymd(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

function flight(T) {
  const d0 = (T.days || [])[0];
  const it = d0 && d0.items.find(x => /BZ\d+/.test(x.text));
  if (!it) return { line: "\u2708\ufe0f BZ272 \u00b7 10.12 \u00b7 10:20", land: "" };
  const [, m, dd] = d0.date.split("-");
  const land = (it.text.match(/\u05e0\u05d7\u05d9\u05ea\u05d4 (\d{1,2}:\d{2})/) || [])[1];
  return { line: `\u2708\ufe0f ${it.text.match(/BZ\d+/)[0]} \u00b7 ${+dd}.${+m} \u00b7 ${it.time || ""}`.trim(), land: land ? `\u05e0\u05d7\u05d9\u05ea\u05d4 ${land}` : "" };
}

function tripState(T, now) {
  const s = new Date(T.start), e = new Date(T.end);
  if (now < s) {
    const ms = s - now, days = Math.ceil(ms / 864e5), hours = Math.max(Math.floor(ms / 36e5), 0);
    if (ms < 864e5) return { phase: "pre", big: String(hours), unit: hours === 1 ? "\u05e9\u05e2\u05d4 \u05dc\u05d8\u05d9\u05e1\u05d4" : "\u05e9\u05e2\u05d5\u05ea \u05dc\u05d8\u05d9\u05e1\u05d4" };
    return { phase: "pre", big: String(days), unit: days === 1 ? "\u05d9\u05d5\u05dd \u05dc\u05d8\u05d9\u05e1\u05d4" : "\u05d9\u05de\u05d9\u05dd \u05dc\u05d8\u05d9\u05e1\u05d4" };
  }
  if (now < e) {
    const b = berlinNow(now), days = T.days || [];
    const idx = days.findIndex(x => x.date === ymd(b)), day = days[idx];
    const st = { phase: "trip", big: idx >= 0 ? String(idx + 1) : "\ud83c\udde9\ud83c\uddea", unit: idx >= 0 ? `\u05d9\u05d5\u05dd ${idx + 1} \u05de\u05ea\u05d5\u05da ${days.length}` : "\u05d1\u05d1\u05e8\u05dc\u05d9\u05df", day };
    if (day) {
      const hm = b.getHours() * 60 + b.getMinutes();
      st.next = day.items.filter(x => x.time).find(x => { const [h, m] = x.time.split(":"); return h * 60 + +m >= hm; });
      st.rest = day.items.filter(x => !x.time).map(x => x.text);
    }
    return st;
  }
  return { phase: "post", big: "\ud83c\udfe0", unit: "\u05d4\u05d8\u05d9\u05d5\u05dc \u05d4\u05e1\u05ea\u05d9\u05d9\u05dd" };
}

// Background: night-blue -> burgundy gradient with a Berlin skyline (Brandenburg Gate + TV tower), drawn as vectors.
function background(W, H) {
  const ctx = new DrawContext();
  ctx.size = new Size(W, H); ctx.opaque = true; ctx.respectScreenScale = true;
  const top = [13, 21, 48], mid = [92, 22, 34], bot = [155, 47, 58], N = 48;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = t < 0.6 ? top : mid, z = t < 0.6 ? mid : bot, k = t < 0.6 ? t / 0.6 : (t - 0.6) / 0.4;
    const c = a.map((v, j) => Math.round(v + (z[j] - v) * k));
    ctx.setFillColor(new Color("#" + c.map(v => v.toString(16).padStart(2, "0")).join("")));
    ctx.fillRect(new Rect(0, Math.floor(i * H / N), W, Math.ceil(H / N) + 1));
  }
  ctx.setFillColor(new Color("#ffffff", 0.55));
  [[.08, .1], [.22, .06], [.35, .16], [.5, .05], [.63, .12], [.78, .08], [.9, .18], [.15, .26], [.7, .24], [.44, .28]]
    .forEach(([x, y], i) => { const r = i % 3 ? 1 : 1.6; ctx.fillEllipse(new Rect(x * W, y * H, r, r)); });
  ctx.setFillColor(new Color("#08060c", 0.78));
  const bl = [[0, .8], [.06, .74], [.11, .82], [.17, .72], [.24, .78], [.31, .7], [.37, .76], [.44, .81], [.5, .73], [.57, .79],
    [.64, .71], [.71, .77], [.79, .82], [.85, .75], [.92, .8], [1, .8]];
  for (let i = 0; i < bl.length - 1; i++) ctx.fillRect(new Rect(bl[i][0] * W, bl[i][1] * H, (bl[i + 1][0] - bl[i][0]) * W + 1, H));
  // warm windows
  ctx.setFillColor(new Color("#e7b65a", 0.45));
  for (let i = 0; i < 26; i++) { const x = ((i * 37) % 100) / 100 * W, y = H * (0.84 + ((i * 13) % 12) / 100); ctx.fillRect(new Rect(x, y, 2, 2.5)); }
  ctx.setFillColor(new Color("#08060c", 0.82));
  // Brandenburg Gate: medium only, far left under the weather. TV tower: in the empty band between text columns.
  const small = W < 250;
  const gw = 58, gx = W * 0.05, gy = H * 0.69;
  if (!small) {
    for (let i = 0; i < 6; i++) ctx.fillRect(new Rect(gx + i * (gw - 4) / 5, gy, 4, H));
    ctx.fillRect(new Rect(gx - 3, gy - H * 0.035, gw + 6, H * 0.04));
    ctx.fillRect(new Rect(gx + gw * 0.2, gy - H * 0.075, gw * 0.6, H * 0.045));
    ctx.fillRect(new Rect(gx + gw * 0.4, gy - H * 0.11, gw * 0.2, H * 0.04));
  }
  const tx = small ? W * 0.13 : W * 0.655, sphY = H * (small ? 0.5 : 0.4), sr = H * 0.05;
  const p = new Path();
  p.move(new Point(tx - sr * 0.45, H)); p.addLine(new Point(tx - sr * 0.22, sphY)); p.addLine(new Point(tx + sr * 0.22, sphY));
  p.addLine(new Point(tx + sr * 0.45, H)); p.closeSubpath();
  ctx.addPath(p); ctx.fillPath();
  ctx.fillEllipse(new Rect(tx - sr, sphY - sr, sr * 2, sr * 2));
  ctx.fillRect(new Rect(tx - sr * 0.28, sphY - sr * 2.1, sr * 0.56, sr * 1.2));
  ctx.fillRect(new Rect(tx - 1, sphY - sr * 3.8, 2, sr * 1.8));
  ctx.setFillColor(new Color("#ff5a5a", 0.9)); ctx.fillEllipse(new Rect(tx - 1.5, sphY - sr * 3.9, 3, 3));
  for (let i = 0; i < 20; i++) { ctx.setFillColor(new Color("#000000", 0.012 * i)); ctx.fillRect(new Rect(0, H * (0.5 + i * 0.025), W, H * 0.025 + 1)); }
  return ctx.getImage();
}

// "\u200F" (RIGHT-TO-LEFT MARK) makes iOS lay out each line as RTL even when it starts with a time or a Latin name.
function txt(stack, s, font, color, shadow) {
  const t = stack.addText("\u200F" + s); t.font = font; t.textColor = color || C.cream;
  t.rightAlignText(); t.lineLimit = 1; t.minimumScaleFactor = 0.6;
  if (shadow) { t.shadowColor = new Color("#000000", 0.55); t.shadowRadius = 3; t.shadowOffset = new Point(0, 1); }
  return t;
}
function rowRight(parent) { const r = parent.addStack(); r.layoutHorizontally(); r.centerAlignContent(); r.addSpacer(); return r; }
function pill(parent, s, size) {
  const p = parent.addStack(); p.backgroundColor = C.glass; p.cornerRadius = 8; p.setPadding(3, 8, 3, 8);
  txt(p, s, Font.semiboldSystemFont(size), C.cream);
  return p;
}

async function photoBackground(W,H){
  const file=fm.joinPath(dir,"berlin-widget-gate-v4.jpg");
  let img=null;
  try{if(fm.fileExists(file))img=fm.readImage(file)}catch(e){}
  if(!img){try{const req=new Request(SITE+"img/tor.jpg");req.timeoutInterval=10;img=await req.loadImage();if(img)fm.writeImage(file,img)}catch(e){}}
  if(!img)return background(W,H);
  const ctx=new DrawContext();ctx.size=new Size(W,H);ctx.opaque=true;ctx.respectScreenScale=true;
  const k=Math.max(W/img.size.width,H/img.size.height);
  const dw=img.size.width*k,dh=img.size.height*k;
  ctx.drawImageInRect(img,new Rect((W-dw)/2,(H-dh)/2,dw,dh));
  // Single translucent full-image overlay: no overlapping vertical/horizontal strips.
  ctx.setFillColor(new Color("#071323",0.42));
  ctx.fillRect(new Rect(0,0,W,H));
  return ctx.getImage();
}
async function build() {
  const fam = config.widgetFamily || "medium";
  const trip = await getJSON(SITE + "trip.json", cacheTrip);
  const T = trip ? trip.data : FALLBACK;
  const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${BER.lat}&longitude=${BER.lon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=Europe%2FBerlin&forecast_days=7`;
  const wxr = await getJSON(wxUrl, cacheWx);
  const wx = wxr && Date.now() - (wxr.at || 0) < 6 * 36e5 ? wxr.data : null; // never show weather older than 6h
  const now = new Date(), st = tripState(T, now), fl = flight(T);
  const small = fam === "small";

  const w = new ListWidget();
  w.url = SITE;
  w.backgroundImage = await photoBackground(small ? 170 : 364, 170);
  w.setPadding(12, 14, 12, 14);

  const head = w.addStack(); head.layoutHorizontally(); head.centerAlignContent();
  if (wx && wx.current) txt(head, `${wxInfo(wx.current.weather_code).ico} ${Math.round(wx.current.temperature_2m)}\u00b0`, Font.semiboldSystemFont(small ? 12 : 13), C.cream, true);
  head.addSpacer();
  txt(head, "\u05d1\u05e8\u05dc\u05d9\u05df \ud83c\udf84", Font.boldRoundedSystemFont(small ? 14 : 15), C.gold, true);

  const title = st.phase === "trip" && st.day ? st.day.title : st.unit;
  if (small) {
    w.addSpacer();
    const dayN = st.phase === "trip" && st.day ? `\u05d9\u05d5\u05dd ${st.big}` : st.big;
    txt(rowRight(w), dayN, Font.heavyRoundedSystemFont(st.phase === "trip" ? 30 : 46), C.gold, true);
    txt(rowRight(w), title, Font.boldSystemFont(13), C.cream, true);
    w.addSpacer(6);
    if (st.phase === "pre") pill(rowRight(w), `${fl.line.replace(/^\u2708\ufe0f /, "")} \u2708\ufe0f`, 10);
    else if (st.phase === "trip" && st.next) pill(rowRight(w), `${st.next.time} \u00b7 ${st.next.text.split(/[,(]/)[0].trim()}`, 10);
    else if (st.phase === "trip" && st.rest && st.rest.length) pill(rowRight(w), st.rest[0].split(/[,(]/)[0].trim(), 10);
    if (trip && !trip.live) { w.addSpacer(2); txt(rowRight(w), "\u05dc\u05d0 \u05de\u05e7\u05d5\u05d5\u05df \u00b7 \u05e0\u05ea\u05d5\u05e0\u05d9\u05dd \u05e9\u05de\u05d5\u05e8\u05d9\u05dd", Font.systemFont(8), C.soft); }
  } else {
    w.addSpacer(6);
    const body = w.addStack(); body.layoutHorizontally(); body.topAlignContent();
    const L = body.addStack(); L.layoutVertically(); L.size = new Size(190, 0);
    const line = (s, f, c) => txt(rowRight(L), s, f || Font.systemFont(11), c || C.cream, true);
    if (st.phase === "pre") {
      line("\u05d8\u05d9\u05d5\u05dc \u05d7\u05d5\u05e8\u05e3 \u05d1\u05d1\u05e8\u05dc\u05d9\u05df", Font.boldSystemFont(12), C.cream);
      line("10\u201313.12.2026", Font.semiboldSystemFont(13), C.cream);
      line("\u2708\ufe0f BZ272 \u00b7 10:20", Font.semiboldSystemFont(11), C.soft);
    } else if (st.phase === "trip" && st.day) {
      line(st.next ? "\u05d4\u05d1\u05d0 \u05d1\u05ea\u05d5\u05e8, \u05d5\u05d1\u05d4\u05de\u05e9\u05da \u05d4\u05d9\u05d5\u05dd" : "\u05d4\u05d9\u05d5\u05dd", Font.semiboldSystemFont(11), C.soft);
      [st.next ? `${st.next.time} ${st.next.text}` : null, ...(st.rest || [])].filter(Boolean).slice(0, 3).forEach(s => line(s));
    } else line("\u05e0\u05e9\u05de\u05d7 \u05dc\u05d8\u05d9\u05d5\u05dc \u05d4\u05d1\u05d0 \u2728", Font.systemFont(12));
    if (wx && wx.daily && st.phase === "trip") {
      const k = wx.daily.time.indexOf(ymd(berlinNow(now)));
      if (k >= 0) { L.addSpacer(3); line(`\u05d4\u05d9\u05d5\u05dd \u05d1\u05d1\u05e8\u05dc\u05d9\u05df: ${wxInfo(wx.daily.weather_code[k]).txt}, \u05d1\u05d9\u05df ${Math.round(wx.daily.temperature_2m_min[k])}\u00b0 \u05dc\u05be${Math.round(wx.daily.temperature_2m_max[k])}\u00b0`, Font.systemFont(10), C.soft); }
    }
    body.addSpacer();
    const R = body.addStack(); R.layoutVertically();
    txt(rowRight(R), st.big, Font.heavyRoundedSystemFont(st.phase === "trip" ? 38 : 50), C.gold, true);
    txt(rowRight(R), title, Font.boldSystemFont(13), C.cream, true);
    w.addSpacer();
    const foot = w.addStack(); foot.layoutHorizontally(); foot.centerAlignContent();
    if (trip && !trip.live) txt(foot, "\u05dc\u05d0 \u05de\u05e7\u05d5\u05d5\u05df \u00b7 \u05e0\u05ea\u05d5\u05e0\u05d9\u05dd \u05e9\u05de\u05d5\u05e8\u05d9\u05dd", Font.systemFont(9), C.soft);
    foot.addSpacer();
    if (st.phase === "pre") pill(foot, fl.land ? `${fl.line} \u00b7 ${fl.land}` : fl.line, 10);
    else if (st.phase === "trip") pill(foot, st.unit, 10);
  }
  w.refreshAfterDate = new Date(Date.now() + (st.phase === "trip" ? 15 : 60) * 60 * 1000);
  return { w, small };
}

const { w, small } = await build();
if (config.runsInWidget) Script.setWidget(w);
else if (small) await w.presentSmall();
else await w.presentMedium();
Script.complete();
