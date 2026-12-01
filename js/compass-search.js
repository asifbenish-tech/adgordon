// "המצפן של גורדון": חיפוש חכם בתוך המצפן (data/compass.json), בלי בינה מלאכותית ובלי שרת.
// משמש גם את מסך החיפוש וגם את "שאל את המצפן" כשאין חיבור לבוט (או כשהמכסה נגמרה).
// עברית: מורידים ניקוד ותחיליות (ו, ה, ב, ל, מ, ש, כ), מאחדים אותיות סופיות,
// ומחברים מילים נרדפות ("פלאפון" = "טלפון", "הרביץ" = "אלימות").

const FINALS = {"ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ"};
const STOP = new Set(("של את על עם זה זו זאת מה מי איך למה מדוע מתי אם כי גם לא יש אין הוא היא הם הן אני אנחנו את אתה אתם לי לו לה להם אותו אותה אותם כל או אבל רק עוד כבר אז כך כמו " +
  "שלי שלו שלה היה היתה הייתה להיות עושים עושה לעשות צריך צריכה צריכים עכשיו אפשר בבקשה מישהו משהו כאשר כש יותר פחות הרבה מאוד אחד אחת שני שתי ככה איזה איזו אילו " +
  "אצל אל מן בין לפני אחרי תוך בזמן שלנו שלכם לנו לכם אותי אותך לך ממני שלך אצלי איתי איתו איתה " +
  "לאן איפה לאיפה ילד ילדה ילדים אחר אחרת קורה קרה מגיע מגיעה הגיע הגיעה תמיד פעם").split(" ").map(w => norm(w)));
const PREFIX = "ושהבלמכ";
const SUFFIXES = ["יות", "ימ", "ות", "ית", "ה", "ת", "י"];  // אחרי איחוד אותיות סופיות: ים -> ימ

// מילים נרדפות: כל קבוצה הופכת ל"מושג" אחד שמשותף לשאלה ולטקסט
const SYN = [
  ["טלפון", "פלאפון", "נייד", "סלולרי", "סמארטפון", "מכשיר", "שעון חכם", "אייפון"],
  ["איחור", "איחר", "איחרה", "מאחר", "מאחרת", "מאחרים", "איחורים", "באיחור", "מאוחר"],
  ["תלבושת", "חולצה", "חולצת", "מדים", "לבוש", "בגדים", "סמל"],
  ["אלימות", "אלים", "אלימה", "מכה", "מכות", "הרביץ", "הרביצה", "מרביץ", "מרביצה", "דחף", "דחפה", "דחיפה", "דוחף", "בעט", "בעיטה", "נשך", "פיזית", "תקף", "תקיפה", "קרב"],
  ["קללה", "קללות", "קילל", "קיללה", "מקלל", "מקללת", "גידף", "גידופים", "איום", "איים", "איימה", "מאיים", "מילולית", "עלב", "העליב", "העליבה"],
  ["בריונות", "בריון", "חרם", "הצקה", "מציק", "מציקה", "השפלה", "לעג", "לועג", "לועגים", "צחקו", "שיימינג", "נידוי"],
  ["רשת", "וואטסאפ", "ווטסאפ", "ווצאפ", "אינסטגרם", "טיקטוק", "קבוצת כיתה", "סושיאל", "אונליין", "צילום", "תמונה", "סרטון", "הפצה"],
  ["גניבה", "גנב", "גנבה", "גונב", "נגנב", "נגנבה", "לקח בלי רשות"],
  ["הפקיד", "הפקידה", "הופקד", "הפקדה", "מפקידים", "להפקיד", "מפקיד"],
  ["זרק", "זרקה", "זורק", "זורקת", "זריקה", "זריקת", "השליך"],
  ["רכוש", "כיסא", "שולחן", "שבר", "שברה", "שובר", "הרס", "הרסה", "ונדליזם", "נזק", "השחית", "קשקש על"],
  ["הברזה", "הבריז", "הבריזה", "מבריז", "מבריזה", "ברח", "ברחה", "בורח", "נעלם", "לא הגיע לשיעור"],
  ["הפרעה", "מפריע", "מפריעה", "הפריע", "הפריעה", "פטפוט", "מפטפט", "מפטפטת", "פטפוטים", "התפרצות", "מתפרץ", "מתפרצת", "רעש", "צועק"],
  ["ציוד", "ספר", "מחברת", "קלמר", "שיעורי בית", "מטלה", "מטלות"],
  ["הורים", "הורה", "אבא", "אמא", "משפחה"],
  ["חיזוק", "חיזוקים", "לחזק", "מחזקים", "פרגון", "לפרגן", "מחמאה", "שבח", "פרס", "פרסים", "תגמול", "שיקוף", "התנהגות טובה", "מתנהג יפה"],
  ["מחנך", "מחנכת", "מחנכים", "מחנכות"],
  ["תעודה", "ציון", "ציונים"],
  ["חיפוש", "לחפש", "לבדוק בטלפון", "לבדוק בתיק", "תיק", "חפצים", "פרטיות"],
  ["הרחקה", "השעיה", "להשעות", "להרחיק", "הביתה", "לשלוח הביתה", "יום בבית"],
  ["סמארט סקול", "סמרט סקול", "סמארטסקול", "תיעוד", "לתעד", "מתעדים", "לרשום", "רישום"],
  ["יוצא", "יוצאת", "יוצאים", "לצאת", "יציאה", "ייצא", "תצא"],
  ["מאפשר", "מאפשרת", "מאפשרים", "לאפשר", "אפשר"],
  ["פינת עבודה", "פינות עבודה", "פינה", "חדר עבודה", "להוציא מהכיתה", "הוצאה מהכיתה", "לסלק", "להעיף", "יציאה מהשיעור"],
  ["פעולה מתקנת", "תיקון", "לתקן", "התנצלות", "להתנצל"],
  ["ירוק", "ירוקים"], ["כתום", "כתומים"], ["אדום", "אדומים"],
  ["3", "שלוש", "שלושה", "שלישית", "השלישית"], ["5", "חמש", "חמישה", "חמישית"], ["10", "עשר", "עשרה"],
  ["צוות", "מורה", "מורים", "מורה מקצועי", "איש צוות", "אשת צוות"],
  ["חדר אוכל", "ארוחה", "אוכל"],
  ["הפסקה", "חצר", "מגרש", "תורנות", "תורן", "תורנית"]
];

export function norm(s) {
  return String(s || "").toLowerCase()
    .replace(/[־‐-―-]/g, " ")   // מקף עברי (ל־5) ומקפים: רווח
    .replace(/[֑-ֽֿ-ׇ]/g, "")   // ניקוד וטעמים
    .replace(/[׳״'"`]/g, "")                    // גרש וגרשיים: א׳ -> א
    .replace(/[ךםןףץ]/g, c => FINALS[c])
    .replace(/[^0-9a-zא-ת]+/g, " ")
    .trim();
}

// כל הצורות של מילה, עם משקל: המקור = 1, בלי תחיליות = 0.9 (אמין), בלי סיומות = 0.7 (פחות אמין)
function variants(t) {
  const out = new Map([[t, 1]]);
  if (/^\d+$/.test(t)) return out;
  const put = (v, w) => { if ((out.get(v) || 0) < w) out.set(v, w); };
  const bases = [t];
  for (let i = 0; i < 3 && i < t.length - 2 && PREFIX.includes(t[i]); i++) { const b = t.slice(i + 1); bases.push(b); put(b, 0.9); }
  for (const b of bases) for (const s of SUFFIXES) if (b.length - s.length >= 3 && b.endsWith(s)) put(b.slice(0, -s.length), 0.7);
  return out;
}

const SYN_ONE = new Map(), SYN_MULTI = [];
SYN.forEach((g, i) => g.forEach(w => { const n = norm(w); if (n.includes(" ")) SYN_MULTI.push([n, "#" + i]); else SYN_ONE.set(n, "#" + i); }));

// מחרוזת -> רשימת מונחים עם משקל: {term: משקל}. מילה מקורית = 1, בלי תחילית = 0.9, בלי סיומת = 0.7, מושג נרדף = 1
export function terms(s) {
  const n = norm(s), words = n.split(" ").filter(Boolean), out = new Map();
  const add = (t, w) => { if (t && (out.get(t) || 0) < w) out.set(t, w); };
  for (const w of words) {
    if (STOP.has(w) || (w.length < 2 && !/\d/.test(w))) continue;
    const vs = variants(w);
    if ([...vs.keys()].slice(1).some(v => STOP.has(v)) && w.length <= 4) continue;  // "כשזה", "ומה"
    for (const [v, wt] of vs) add(v, wt);
    for (const v of vs.keys()) if (SYN_ONE.has(v)) add(SYN_ONE.get(v), 1);
  }
  const padded = " " + n + " ";
  for (const [p, c] of SYN_MULTI) if (padded.includes(" " + p + " ") || padded.includes(p)) add(c, 1);
  return out;
}

// טקסט רגיל מבלוק תוכן (פסקה, רשימה, טבלה, ציטוט)
export function blockUnits(b) {
  const strip = s => String(s).replace(/\*\*/g, "");
  if (b.p) return [strip(b.p)];
  if (b.note) return [strip(b.note)];
  if (b.example) return [strip(b.example)];
  if (b.quote) return [strip(b.quote) + " (" + strip(b.by || "") + ")"];
  if (b.ul || b.ol) return (b.ul || b.ol).map(strip);
  if (b.table) return b.table.rows.map(r => r.map((c, i) => (b.table.head[i] ? strip(b.table.head[i]) + ": " : "") + strip(c)).join(" · "));
  return [];
}

export function sectionText(sec) { return sec.blocks.flatMap(blockUnits).join("\n"); }

// בונים אינדקס פעם אחת, כשהמצפן נטען
export function buildIndex(compass) {
  const docs = [];
  for (const ch of compass.chapters) for (const sec of ch.sections) {
    const units = sec.blocks.flatMap(blockUnits);
    const fields = [[terms(sec.title), 3], [terms((sec.tags || []).join(" ")), 2.5], [terms(ch.title), 0.6], [terms(units.join(" ")), 1]];
    const tf = new Map();
    for (const [m, boost] of fields) for (const [t, w] of m) tf.set(t, (tf.get(t) || 0) + w * boost);
    docs.push({ch, sec, units, tf, len: units.join(" ").length});
  }
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const N = docs.length;
  const idf = t => Math.log((N + 1) / ((df.get(t) || 0) + 0.5));
  return {docs, idf, N};
}

function scoreDoc(d, q, idf) {
  let s = 0;
  const matched = new Set();
  for (const [t, w] of q) {
    const f = d.tf.get(t);
    if (!f) continue;
    s += w * idf(t) * (f * 2.2) / (f + 1.2);
    matched.add(t);
  }
  return {s, matched};
}

// כמה מהשאלה מכוסה: לכל מילה בשאלה, האם היא (או צורה שלה, או מושג נרדף) נמצאת בטקסט
function coverage(qText, d, idf) {
  const words = norm(qText).split(" ").filter(w => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w));
  let tot = 0, hit = 0;
  for (const w of words) {
    const ts = terms(w);
    if (!ts.size) continue;
    const weight = Math.max(...[...ts.keys()].map(idf));
    tot += weight;
    // התאמה מלאה (המילה עצמה או מושג נרדף) = 1, רק צורה מקוצרת = 0.6
    let best = 0;
    for (const [t, w] of ts) if (d.tf.has(t)) best = Math.max(best, w >= 0.9 ? 1 : 0.6);
    hit += weight * best;
  }
  return tot ? hit / tot : 0;
}

export function search(index, qText, n = 8) {
  const q = terms(qText);
  if (!q.size) return [];
  return index.docs.map(d => Object.assign({d}, scoreDoc(d, q, index.idf)))
    .filter(r => r.s > 0).sort((a, b) => b.s - a.s).slice(0, n)
    .map(r => ({ch: r.d.ch, sec: r.d.sec, score: r.s, snippet: bestUnits(r.d, q, 1)[0] || r.d.units[0] || "", cov: coverage(qText, r.d, index.idf)}));
}

// המשפטים / שורות הכי רלוונטיים בתוך סעיף, בסדר המקורי
function bestUnits(d, q, k) {
  const scored = d.units.map((u, i) => {
    const m = terms(u);
    let s = 0;
    for (const [t, w] of q) if (m.has(t)) s += w * 1;
    return {u, i, s};
  }).filter(x => x.s > 0);
  return scored.sort((a, b) => b.s - a.s).slice(0, k).sort((a, b) => a.i - b.i).map(x => x.u);
}

// תשובה בלי בינה מלאכותית: הסעיף המתאים ביותר, השורות הרלוונטיות בו, ועוד סעיפים קשורים.
// אם השאלה לא מכוסה מספיק במצפן - מחזירים found: false ולא ממציאים.
export function answer(index, qText) {
  const res = search(index, qText, 6);
  const good = res.filter(r => r.cov >= 0.6 && r.score >= 2.5);  // רק סעיפים שמכסים את רוב השאלה
  const top = good[0];
  if (!top) return {found: false, related: []};
  const d = index.docs.find(x => x.sec === top.sec);
  const lines = bestUnits(d, terms(qText), 3);
  return {found: true, top, lines: lines.length ? lines : d.units.slice(0, 2), related: good.slice(1, 4)};
}
