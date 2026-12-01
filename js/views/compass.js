// "המצפן של גורדון" - כלי בלשונית "כלים": המצפן החינוכי (ירוק / כתום / אדום) בפרקים, חיפוש, שיתוף סעיף, ובוט "שאל את המצפן".
// התוכן כולו ב-data/compass.json (קובץ סטטי, אין בו מידע אישי). החיפוש החכם ב-js/compass-search.js.
// #/compass = הפתיחה · #/compass/<פרק> = פרק · #/compass/<סעיף> = הפרק, גלול לסעיף · #/compassask = הבוט
// הבוט: החיפוש החכם מוצא את 5 הסעיפים הקרובים, והשרת (a: "compass" ב-server/Code.gs) שואל את Groq עם הטקסט שלהם בלבד. בלי GROQ_KEY, במצב הדגמה,
// כשהמכסה נגמרה או כשאין רשת - עונים בחיפוש החכם. בכל מקרה: רק מתוך המצפן, ואם אין - אומרים שאין.
import {$, esc} from "../util.js";
import {ui, loading, empty} from "../ui.js";
import {DEMO} from "../config.js";
import {api, idToken} from "../auth.js";
import {APP_URL} from "./install.js";
import {buildIndex, search, answer, terms} from "../compass-search.js";

let C = null, IX = null, failed = false, q = "";
function load() {
  if (C || load.p) return;
  load.p = fetch("data/compass.json", {cache: "no-cache"}).then(r => r.json()).then(d => { C = d; IX = buildIndex(d); })
    .catch(() => { failed = true; }).then(() => { load.p = null; ui.render(); });
}
const notReady = () => { load(); return failed ? empty("לא הצלחנו לטעון את המצפן", "לבדוק את האינטרנט ולנסות שוב.", "fa-compass") : loading; };

// ---- עזרים ----
// טקסט מהמצפן: **מודגש**, וטווחי מספרים (0–4) עטופים ב-bdi כדי שלא יתהפכו
const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(\d+\s?[–-]\s?\d+%?)/g, '<bdi dir="ltr">$1</bdi>');
const plain = s => String(s).replace(/\*\*/g, "");
const chapter = id => C.chapters.find(c => c.id === id);
const findSec = id => { for (const ch of C.chapters) for (const sec of ch.sections) if (sec.id === id) return {ch, sec}; return null; };
const ICON = {compass: "fa-compass", green: "fa-circle", orange: "fa-circle", red: "fa-circle", hands: "fa-hand-holding-heart", list: "fa-list-check", award: "fa-award", chart: "fa-chart-line", chat: "fa-comments", card: "fa-id-card"};
const chIco = ch => '<div class="ico cp-' + esc(ch.color) + '"><i class="fa-solid ' + (ICON[ch.icon] || "fa-book-open") + '"></i></div>';
const secHref = id => "#/compass/" + encodeURIComponent(id);
function toast(msg) {
  const t = document.createElement("div"); t.className = "dtoast"; t.setAttribute("role", "status"); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2800);
}

function block(b) {
  if (b.p) return "<p>" + inl(b.p) + "</p>";
  if (b.note) return '<p class="cp-note">' + inl(b.note) + "</p>";
  if (b.example) return '<p class="cp-ex">' + inl(b.example) + "</p>";
  if (b.quote) return '<blockquote class="cp-quote"><p>״' + inl(b.quote) + "״</p><footer>" + inl(b.by || "") + "</footer></blockquote>";
  if (b.ul) return "<ul>" + b.ul.map(x => "<li>" + inl(x) + "</li>").join("") + "</ul>";
  if (b.ol) return "<ol>" + b.ol.map(x => "<li>" + inl(x) + "</li>").join("") + "</ol>";
  if (b.table) {
    const h = b.table.head;
    return '<table class="cp-tbl"><thead><tr>' + h.map(x => '<th scope="col">' + inl(x) + "</th>").join("") + "</tr></thead><tbody>" +
      b.table.rows.map(r => "<tr>" + r.map((c, i) => "<td" + (h[i] ? ' data-h="' + esc(plain(h[i])) + '"' : "") + ">" + inl(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
  }
  return "";
}

// שיתוף סעיף: תפריט השיתוף של הטלפון, ובמחשב - העתקה. הקישור פותח את הסעיף באפליקציה.
async function share(ch, sec) {
  const url = APP_URL + secHref(sec.id);
  const first = plain((sec.blocks.find(b => b.p || b.note) || {}).p || "");
  const text = "מצפן גורדון · " + sec.title + (first ? "\n" + (first.length > 200 ? first.slice(0, 200) + "…" : first) : "");
  if (navigator.share) { try { await navigator.share({title: "מצפן גורדון: " + sec.title, text, url}); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text + "\n" + url); toast("הקישור הועתק. אפשר להדביק בוואטסאפ או במייל."); }
  catch (e) { prompt("להעתקה:", url); }
}

// ---- חיפוש ----
function highlight(text, query) {
  const qt = new Set(terms(query).keys());
  return text.split(/(\s+)/).map(w => (w.trim() && [...terms(w).keys()].some(t => qt.has(t)) ? "<mark>" + inl(w) + "</mark>" : inl(w))).join("");
}
function results(query) {
  if (!query.trim()) return "";
  const res = search(IX, query, 12);
  if (!res.length) return empty("לא נמצא במצפן", 'אפשר לנסות מילה אחרת, או <a href="#/compassask">לשאול את המצפן</a>.', "fa-magnifying-glass");
  return '<p class="hint" aria-live="polite">' + res.length + ' תוצאות</p><div class="list">' + res.map(r => '<a class="item" href="' + secHref(r.sec.id) + '">' + chIco(r.ch) +
    "<div><b>" + esc(r.sec.title) + "</b><span>" + esc(r.ch.title) + " · " + highlight(r.snippet.length > 160 ? r.snippet.slice(0, 160) + "…" : r.snippet, query) + "</span></div></a>").join("") + "</div>";
}

// ---- מסכים ----
function homeHtml() {
  const L = [["green", "ירוק", "רואים ומחזקים"], ["orange", "כתום", "מטפלים וסופרים"], ["red", "אדום", "עוצרים ומערבים"]];
  return '<section class="cp-hero"><p>שלושה צבעים, שפה אחת לכל הצוות. כל המצפן במקום אחד: פרקים, חיפוש, ובוט ששואלים אותו.</p><p class="cp-motto">' + esc(C.motto) + "</p></section>" +
    '<label class="sr" for="cpq">חיפוש במצפן</label><input class="search" id="cpq" type="search" placeholder="חיפוש במצפן, למשל: טלפון" enterkeyhint="search" autocomplete="off" value="' + esc(q) + '">' +
    '<div id="cpres">' + results(q) + "</div>" +
    '<div class="cp-lights">' + L.map(x => '<a class="cp-light ' + x[0] + '" href="#/compass/' + x[0] + '"><b>' + x[1] + "</b><span>" + x[2] + "</span></a>").join("") + "</div>" +
    '<a class="btn gold" href="#/compassask"><i class="fa-solid fa-comments"></i> שאל את המצפן</a>' +
    '<div class="sec"><h3>פרקי המצפן</h3></div>' +
    '<nav class="list" aria-label="פרקי המצפן">' + C.chapters.map(ch => '<a class="item" href="#/compass/' + ch.id + '">' + chIco(ch) + "<div><b>" + esc(ch.title) + "</b><span>" + esc(ch.lead) + '</span></div><i class="fa-solid fa-chevron-left go"></i></a>').join("") + "</nav>" +
    '<p class="hint center">מבוסס על ״מדרג תגובות ותקנון גורדון תשפ״ז״ ועל מצגת ההדרכה לצוות · עודכן ' + esc(C.updated.split("-").reverse().join(".")) + "</p>";
}

function chapterHtml(ch) {
  const i = C.chapters.indexOf(ch), prev = C.chapters[i - 1], next = C.chapters[i + 1];
  return '<header class="cp-head">' + chIco(ch) + "<div><h2>" + esc(ch.title) + "</h2><p>" + esc(ch.lead) + "</p></div></header>" +
    (ch.sections.length > 1 ? '<nav class="chips cp-toc" aria-label="בפרק הזה">' + ch.sections.map(s => '<a href="' + secHref(s.id) + '">' + esc(s.title) + "</a>").join("") + "</nav>" : "") +
    ch.sections.map(s => '<article class="cp-sect" id="cp-' + esc(s.id) + '"><header><h3>' + esc(s.title) + '</h3><button type="button" class="cp-share" data-share="' + esc(s.id) + '"><i class="fa-solid fa-share-nodes"></i> שיתוף</button></header>' +
      s.blocks.map(block).join("") + "</article>").join("") +
    '<nav class="cp-nav" aria-label="פרקים">' + (prev ? '<a href="#/compass/' + prev.id + '"><small><i class="fa-solid fa-arrow-right"></i> הפרק הקודם</small>' + esc(prev.title) + "</a>" : "<span></span>") +
    (next ? '<a class="next" href="#/compass/' + next.id + '"><small>הפרק הבא <i class="fa-solid fa-arrow-left"></i></small>' + esc(next.title) + "</a>" : "<span></span>") + "</nav>";
}
const where = arg => { if (!C || !arg) return null; const ch = chapter(arg); if (ch) return {ch}; const f = findSec(arg); return f ? {ch: f.ch, sec: f.sec} : null; };

export const compass = {
  parent: "tools", tab: "tools", live: true,
  back: arg => (arg ? "compass" : "tools"),
  title: arg => { const w = where(arg); return w ? w.ch.title : "המצפן של גורדון"; },
  html(arg) {
    if (!C) return notReady();
    const w = where(arg);
    return w ? chapterHtml(w.ch) : homeHtml();
  },
  bind(el, arg) {
    if (!C) return;
    const inp = $("cpq");
    if (inp) {
      let t;
      inp.oninput = () => { clearTimeout(t); t = setTimeout(() => { q = inp.value; $("cpres").innerHTML = results(q); }, 180); };
      inp.onkeydown = e => { if (e.key === "Enter") inp.blur(); };
    }
    for (const b of el.querySelectorAll("[data-share]")) b.onclick = () => { const f = findSec(b.dataset.share); if (f) share(f.ch, f.sec); };
    const w = where(arg);
    if (w && w.sec) setTimeout(() => {   // אחרי שהאפליקציה גוללת לראש המסך
      const s = $("cp-" + w.sec.id); if (!s) return;
      s.scrollIntoView({block: "start"}); s.classList.remove("flash"); void s.offsetWidth; s.classList.add("flash");
    }, 30);
  }
};

// ---- שאל את המצפן ----
let thread = (() => { try { return JSON.parse(sessionStorage.getItem("adgCompass")) || []; } catch (e) { return []; } })(), busy = false;
const keep = () => { thread = thread.slice(-20); try { sessionStorage.setItem("adgCompass", JSON.stringify(thread)); } catch (e) {} };
const refChip = id => { const f = findSec(id); return f ? '<a class="cp-ref" href="' + secHref(id) + '"><i class="fa-solid fa-book-open"></i> ' + esc(f.sec.title) + "</a>" : ""; };
const NONE = "<p><b>אין לזה תשובה במצפן.</b> המצפן עוסק בהתנהגות, בגבולות ובחיזוקים בבית החינוך. אפשר לנסח את השאלה אחרת, לחפש מילה אחת, או לפנות למנהל/ת הבית.</p>";
const src = (icon, t) => '<p class="cp-src"><i class="fa-solid ' + icon + '"></i> ' + t + "</p>";
function aiText(t) {   // שורות שמתחילות ב"-" הופכות לרשימה. גם כשהמודל כתב הכול בשורה אחת (" - א - ב")
  t = String(t);
  if (!t.includes("\n")) t = t.replace(/\s+[-•]\s+(?=\S)/g, "\n- ");
  let h = "", inList = false;
  for (const l of t.split(/\n+/).map(s => s.trim()).filter(Boolean)) {
    const m = l.match(/^[-•*]\s*(.+)/);
    if (m) { if (!inList) { h += "<ul>"; inList = true; } h += "<li>" + inl(m[1]) + "</li>"; }
    else { if (inList) { h += "</ul>"; inList = false; } h += "<p>" + inl(l) + "</p>"; }
  }
  return h + (inList ? "</ul>" : "");
}
function local(question, note) {
  const a = answer(IX, question), s = src("fa-magnifying-glass", note || "תשובה מתוך המצפן (חיפוש חכם)");
  if (!a.found) return {none: true, html: NONE + s};
  return {html: "<p>זה מה שכתוב במצפן, בפרק <b>" + esc(a.top.ch.title) + "</b>:</p><ul>" + a.lines.map(l => "<li>" + inl(l) + "</li>").join("") + "</ul>" +
    '<div class="cp-refs">' + refChip(a.top.sec.id) + "</div>" + (a.related.length ? '<p class="hint">אולי גם:</p><div class="cp-refs">' + a.related.map(r => refChip(r.sec.id)).join("") + "</div>" : "") + s};
}
async function bot(question) {
  const ids = search(IX, question, 5).map(h => h.sec.id);
  if (DEMO || !ids.length) return local(question);   // אין שום סעיף קרוב: אין מה לשאול - "אין במצפן"
  try {
    const r = await Promise.race([idToken().then(t => api({a: "compass", t, q: question, ids})), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 25000))]);
    if (!r || !r.ok) return local(question, r && r.error === "no-key" ? "" : r && r.limit ? "הבוט הגיע למכסה, אז חיפשתי בעצמי בתוך המצפן" : "הבוט לא זמין כרגע, אז חיפשתי בעצמי בתוך המצפן");
    const s = src("fa-wand-magic-sparkles", "נוסח בעזרת בינה מלאכותית, רק מתוך המצפן. כדאי לקרוא את הסעיף המלא.");
    const refs = (r.refs || []).filter(id => findSec(id));
    if (!r.found || !refs.length) return {none: true, html: NONE + s};
    return {html: aiText(r.answer) + '<div class="cp-refs">' + refs.map(refChip).join("") + "</div>" + s};
  } catch (e) { return local(question, "הבוט לא זמין כרגע, אז חיפשתי בעצמי בתוך המצפן"); }
}
async function ask(question) {
  question = String(question || "").trim().slice(0, 300);
  if (!question || busy) return;
  busy = true;
  const m = {q: question, a: null};
  thread.push(m); ui.render();
  m.a = await bot(question);
  keep(); busy = false; ui.render();
  const last = document.querySelector(".cp-thread .cp-a:last-child"); if (last) last.scrollIntoView({block: "nearest", behavior: "smooth"});
}

export const compassask = {
  parent: "compass", tab: "tools", live: true,
  title: () => "שאל את המצפן",
  html() {
    if (!C) return notReady();
    return '<section class="cp-hero"><p>שואלים בעברית חופשית ומקבלים תשובה קצרה עם הפניה לסעיף במצפן. הבוט עונה רק לפי המצפן. אם אין לזה תשובה במצפן, הוא אומר שאין.</p>' +
      '<p class="cp-warn"><i class="fa-solid fa-lock"></i><span>לא לכתוב שמות של תלמידים או פרטים מזהים. שואלים על המקרה, לא על הילד/ה.</span></p></section>' +
      (thread.length ? '<button type="button" class="btn ghost small cp-clear" id="cpclear">שיחה חדשה</button>'
        : '<div class="sec"><h3>שאלות לדוגמה</h3></div><div class="cp-ex-q">' + C.examples.map(x => '<button type="button" data-q="' + esc(x) + '">' + esc(x) + "</button>").join("") + "</div>") +
      '<div class="cp-thread" aria-live="polite">' + thread.map(m => '<p class="cp-q">' + esc(m.q) + "</p>" +
        (m.a ? '<div class="cp-a' + (m.a.none ? " none" : "") + '">' + m.a.html + "</div>" : '<div class="cp-a" aria-label="מחפש תשובה"><span class="cp-typing"><i></i><i></i><i></i></span></div>')).join("") + "</div>" +
      '<form class="cp-composer" id="cpask"><label class="sr" for="cpaq">השאלה שלך</label><textarea id="cpaq" rows="1" maxlength="300" placeholder="למשל: מה עושים כשתלמיד מקלל?" enterkeyhint="send"></textarea>' +
      '<button class="btn" type="submit" aria-label="שליחה"><i class="fa-solid fa-paper-plane"></i></button></form>';
  },
  bind(el) {
    if (!C) return;
    const f = $("cpask"), ta = $("cpaq");
    ta.oninput = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 136) + "px"; };
    ta.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = e => { e.preventDefault(); const v = ta.value; ta.value = ""; ta.blur(); ask(v); };
    for (const b of el.querySelectorAll("[data-q]")) b.onclick = () => ask(b.dataset.q);
    const cl = $("cpclear"); if (cl) cl.onclick = () => { thread = []; keep(); ui.render(); };
  }
};
