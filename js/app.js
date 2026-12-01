// המעטפת: ניווט, סרגל עליון, לשוניות. כל מסך הוא מודול ב-js/views עם {title, html, bind, update?}.
import {S, onChange} from "./state.js";
import {DEMO} from "./config.js";
import {$, esc} from "./util.js";
import {ui, avatar} from "./ui.js";
import {initAuth, loginHtml, bindLogin} from "./auth.js";
import {unreadChats, popPending, ackPop} from "./data.js";
import {syncPush} from "./push.js";
import home, {dateLine} from "./views/home.js";
import tt from "./views/tt.js";
import duty from "./views/duty.js";
import cal from "./views/cal.js";
import {msg, chat, pick, group, ginfo, newgroup, sysgroups} from "./views/msg.js";
import staff from "./views/staff.js";
import profile from "./views/profile.js";
import menu from "./views/menu.js";
import {portal, bank} from "./views/portal.js";
import tools from "./views/tools.js";
import daily from "./views/daily.js";
import changes, {mychanges} from "./views/changes.js";
import install from "./views/install.js";
import reads from "./views/reads.js";
import seat from "./views/seat.js";
import dining from "./views/dining.js";
import {compass, compassask} from "./views/compass.js";

const VIEWS = {home, msg, tt, duty, cal, chat, group, ginfo, newgroup, sysgroups, new: pick, staff, me: menu, edit: profile, portal, bank, tools, seat, dining, compass, compassask, daily, changes, mychanges, install, reads};
// המערכת והשמירות נמצאות באזור האישי (לחיצה על התמונה למעלה)
const TABS = [["home", "היום", "fa-house"], ["msg", "שיחות", "fa-comments"], ["new", "צוות", "fa-address-book"], ["portal", "מידע", "fa-book-open"], ["tools", "כלים", "fa-grip"]];
let last = "";

export const route = () => { const [name, arg] = location.hash.replace(/^#\/?/, "").split("/"); return {name: VIEWS[name] ? name : "home", arg: arg ? decodeURIComponent(arg) : ""}; };
export const go = h => { if (location.hash === "#/" + h) render(true); else location.hash = "#/" + h; };

// מסך הפתיחה: לפחות 1.4 שניות (כדי שהאנימציה תיראה), ונעלם כשהאפליקציה מוכנה
const T0 = performance.now();
function hideSplash() {
  const sp = $("splash"); if (!sp || sp.dataset.out) return;
  sp.dataset.out = "1";
  setTimeout(() => { sp.classList.add("out"); setTimeout(() => sp.remove(), 600); }, Math.max(0, 1400 - (performance.now() - T0)));
}
setTimeout(hideSplash, 6000);   // גם בלי רשת - לא נשארים תקועים

function render(force) {
  const el = $("view"), r = route(), v = VIEWS[r.name], key = r.name + "/" + r.arg;
  document.body.classList.toggle("in", !!S.user);
  if (S.ready) hideSplash();
  if (!S.ready) { el.innerHTML = '<div class="skel" role="status" aria-label="טוען"><i></i><i></i><i></i></div>'; return; }
  if (!S.user) { document.body.classList.remove("hero"); $("sub").textContent = "אפליקציית הצוות"; $("title").textContent = "בית חינוך א.ד. גורדון"; $("back").hidden = true; el.innerHTML = loginHtml(); bindLogin(); if (last !== "login") enter(el); last = "login"; return; }
  const tab = v.tab != null ? v.tab : r.name;
  for (const a of $("tabs").children) a.setAttribute("aria-current", a.dataset.t === tab ? "page" : "false");
  badge();
  popCheck(); toastCheck();
  $("title").textContent = v.title(r.arg);
  document.body.classList.toggle("hero", r.name === "home");
  document.body.classList.toggle("wide", !!v.wide);   // מסך שצריך רוחב (מפת הכיתה)
  $("sub").textContent = r.name === "home" ? dateLine() : "בית חינוך א.ד. גורדון";
  $("me").innerHTML = avatar(S.user);
  $("back").hidden = !v.parent;
  // מי שמקליד עכשיו בטופס: לא לדרוס לו את המסך כשמגיע עדכון ברקע
  const typing = el.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (!force && key === last && (typing || v.live)) { if (v.update) v.update(el, r.arg); return; }
  const top = el.scrollTop, same = key === last;
  last = key;
  el.innerHTML = (DEMO ? '<div class="demo"><b>מצב הדגמה.</b> נתוני דוגמה שנשמרים רק במכשיר הזה.</div>' : "") +
    (S.err ? '<div class="err" role="alert">' + esc(S.err) + "</div>" : "") + v.html(r.arg);
  v.bind(el, r.arg);
  if (!same) { window.scrollTo(0, 0); enter(el); } else el.scrollTop = top;
}

// כניסה מדורגת: רק כשעוברים מסך, לא בכל עדכון נתונים
function enter(el) { el.classList.remove("enter"); void el.offsetWidth; el.classList.add("enter"); clearTimeout(enter.t); enter.t = setTimeout(() => el.classList.remove("enter"), 700); }

// גודל טקסט: 100% / 112% / 125%, נשמר במכשיר. כל העיצוב ב-rem, כך שהכול גדל יחד.
const SIZES = [1, 1.12, 1.25];
function setFs(v) { document.documentElement.style.setProperty("--fs", v); $("aa").textContent = v > 1 ? "א" + "+".repeat(SIZES.indexOf(v)) : "א+"; $("aa").setAttribute("aria-label", "גודל טקסט: " + Math.round(v * 100) + "%"); }
setFs(SIZES.includes(+localStorage.getItem("adgFs")) ? +localStorage.getItem("adgFs") : 1);
$("aa").onclick = () => { const cur = +getComputedStyle(document.documentElement).getPropertyValue("--fs") || 1, v = SIZES[(SIZES.indexOf(cur) + 1) % SIZES.length]; try { localStorage.setItem("adgFs", v); } catch (e) {} setFs(v); };

// הודעה קופצת: חלון מעל כל מסך, עד שלוחצים "קראתי". אחת בכל פעם, הישנה קודם.
let popShown = "";
// פס קופץ על הודעה חדשה בשיחה (S.toast מ-data.js). נעלם אחרי 6 שניות (מההנהלה: 12), או בלחיצה.
let toastShown = "", toastT = 0;
function toastCheck() {
  const t = S.toast, el = $("toast");
  if (!t || t.id === toastShown) return;
  toastShown = t.id;
  el.href = t.href; el.className = "toast" + (t.imp ? " imp" : "");
  el.innerHTML = '<i class="fa-solid ' + (t.imp ? "fa-star" : "fa-comment") + '"></i><span>' + (t.imp ? "<em>צוות הניהול</em>" : "") + "<b>" + esc(t.title) + "</b><small>" + esc(t.text) + "</small></span>";
  el.hidden = false; void el.offsetWidth; el.classList.add("in");
  clearTimeout(toastT); toastT = setTimeout(() => { el.classList.remove("in"); setTimeout(() => { el.hidden = true; }, 300); }, t.imp ? 12000 : 6000);
  el.onclick = () => { el.hidden = true; };
}

// מספר על אייקון האפליקציה (אפליקציה מותקנת: אנדרואיד, ובאייפון מ-iOS 16.4). השרת/ה-sw מוסיף 1 בכל התראה; כאן - המספר האמיתי.
let lastBadge = -1;
function appBadge(n) {
  if (n === lastBadge) return; lastBadge = n;
  try { if (n && navigator.setAppBadge) navigator.setAppBadge(n); else if (!n && navigator.clearAppBadge) navigator.clearAppBadge(); } catch (e) {}
  if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage({badge: n});
}

function popCheck() {
  const m = S.user ? popPending()[0] : null, box = $("pop");
  if (!m) { box.hidden = true; popShown = ""; return; }
  const id = m.mid || m.id;
  if (popShown === id && !box.hidden) return;
  popShown = id;
  box.innerHTML = '<div class="popcard" role="alertdialog" aria-modal="true" aria-labelledby="popt"><div class="pophd"><i class="fa-solid fa-bell"></i> הודעה מצוות הניהול</div>' +
    '<h2 id="popt">' + esc(m.title) + "</h2><p>" + esc(m.body) + "</p><small>" + esc(m.byName || "") + '</small><button type="button" class="btn" id="popok">קראתי</button></div>';
  box.hidden = false;
  $("popok").focus();
  $("popok").onclick = async () => { $("popok").disabled = true; try { await ackPop(m); } catch (e) {} popShown = ""; popCheck(); render(false); };
}

function badge() {
  const em = document.querySelector('#tabs a[data-t="msg"] em'), n = unreadChats();
  em.hidden = !n; em.textContent = n || "";
  em.parentElement.classList.toggle("has-new", !!n);   // יש הודעה חדשה: האייקון של "שיחות" נצבע
  appBadge(n);
}

$("tabs").innerHTML = TABS.map(t => '<a href="#/' + t[0] + '" data-t="' + t[0] + '"><i class="fa-solid ' + t[2] + '"></i><span>' + t[1] + "</span><em hidden></em></a>").join("");
$("back").onclick = () => { const r = route(), v = VIEWS[r.name]; go((v.back && v.back(r.arg)) || v.parent || "home"); };
ui.render = () => render(true);
window.addEventListener("hashchange", () => render(true));
onChange(() => { render(false); syncPush().catch(() => {}); });
render(true);
initAuth();
setInterval(() => { if (S.user && !document.hidden) render(false); }, 60000);   // כרטיס "הגעתי לשמירה" מופיע ונעלם לפי השעה
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
