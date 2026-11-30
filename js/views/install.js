// התקנת האפליקציה בטלפון (PWA): אנדרואיד - כפתור התקנה (beforeinstallprompt) או תפריט הדפדפן; אייפון - ספארי, שיתוף, "הוסף למסך הבית".
// באייפון התראות עובדות רק אחרי התקנה. במסך הבית מופיעה תזכורת קטנה למי שעוד לא התקין (אפשר להסתיר).
import {$, ls} from "../util.js";
import {ui} from "../ui.js";

export const APP_URL = "https://asifbenish-tech.github.io/adgordon/";
let deferred = null;   // אירוע ההתקנה של אנדרואיד/כרום
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; ui.render(); });
addEventListener("appinstalled", () => { deferred = null; ls("adgInstalled", 1); ui.render(); });

export const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true || !!ls("adgInstalled");
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// תזכורת במסך הבית
export function installCard() {
  if (installed() || ls("adgInstallHide")) return "";
  return '<div class="instcard"><i class="fa-solid fa-mobile-screen-button"></i><div><b>להתקין את האפליקציה בטלפון</b><span>כמו אפליקציה רגילה: אייקון במסך הבית והתראות' + (isIOS() ? ". <b>באייפון התראות עובדות רק אחרי התקנה</b>" : "") + ".</span>" +
    '<div class="instacts">' + (deferred ? '<button type="button" class="btn small" id="instgo">התקנה</button>' : '<a class="btn small" href="#/install">איך מתקינים</a>') +
    '<button type="button" class="link" id="insthide">לא עכשיו</button></div></div></div>';
}
export function bindInstallCard() {
  const g = $("instgo"); if (g) g.onclick = async () => { if (!deferred) return; deferred.prompt(); const r = await deferred.userChoice.catch(() => ({})); deferred = null; if (r && r.outcome === "accepted") ls("adgInstalled", 1); ui.render(); };
  const h = $("insthide"); if (h) h.onclick = () => { ls("adgInstallHide", 1); ui.render(); };
}

const step = (n, html) => '<li><span class="num">' + n + "</span><div>" + html + "</div></li>";
export default {
  parent: "me", tab: "home",
  title: () => "התקנת האפליקציה",
  html() {
    const ios = isIOS();
    const iphone = '<h3 class="month"><i class="fa-brands fa-apple"></i> באייפון</h3><ol class="steps">' +
      step(1, "לפתוח את הקישור ב-<b>Safari</b> (לא בתוך וואטסאפ ולא בכרום). מוואטסאפ: לחיצה ארוכה על הקישור ← \"פתיחה ב-Safari\".") +
      step(2, 'ללחוץ על כפתור השיתוף <i class="fa-solid fa-arrow-up-from-bracket"></i> בתחתית המסך.') +
      step(3, 'לגלול ולבחור <b>"הוספה למסך הבית"</b>, ואז <b>"הוסף"</b>.') +
      step(4, "לפתוח את האפליקציה מהאייקון החדש במסך הבית, להיכנס, ולאשר התראות כשמופיעה השאלה.") + "</ol>";
    const android = '<h3 class="month"><i class="fa-brands fa-android"></i> באנדרואיד</h3><ol class="steps">' +
      step(1, "לפתוח את הקישור ב-<b>Chrome</b>.") +
      step(2, deferred ? 'ללחוץ כאן: <button type="button" class="btn small" id="instgo2">התקנה</button>' : 'ללחוץ על <b>⋮</b> למעלה ← <b>"התקנת אפליקציה"</b> (או "הוספה למסך הבית").') +
      step(3, "לפתוח את האפליקציה מהאייקון, להיכנס, ולאשר התראות.") + "</ol>";
    return (installed() ? '<p class="okline"><i class="fa-solid fa-circle-check"></i> האפליקציה כבר מותקנת במכשיר הזה.</p>' : "") +
      '<p class="lead">האפליקציה לא נמצאת בחנות. מתקינים אותה ישר מהקישור, פעם אחת, וזה לוקח חצי דקה.</p>' +
      (ios ? iphone + android : android + iphone) +
      '<h3 class="month">לשלוח לצוות</h3><div class="sharebox"><input readonly dir="ltr" value="' + APP_URL + '" aria-label="הקישור לאפליקציה"><button type="button" class="btn" id="shareapp"><i class="fa-solid fa-share-nodes"></i> שליחת הקישור</button></div>' +
      '<p class="hint">כדאי לצרף להודעה את ההוראות: "באייפון - לפתוח בספארי, שיתוף, הוספה למסך הבית. באנדרואיד - בכרום, תפריט, התקנת אפליקציה."</p>';
  },
  bind() {
    const g = $("instgo2"); if (g) g.onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; ui.render(); };
    $("shareapp").onclick = async () => {
      const text = "אפליקציית הצוות של בית חינוך א.ד. גורדון. באייפון: לפתוח בספארי ← שיתוף ← הוספה למסך הבית. באנדרואיד: בכרום ← ⋮ ← התקנת אפליקציה.";
      try { if (navigator.share) { await navigator.share({title: "גורדון", text, url: APP_URL}); return; } } catch (e) { if (e && e.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(text + "\n" + APP_URL); alert("הקישור וההוראות הועתקו. אפשר להדביק בוואטסאפ."); } catch (e) { alert(APP_URL); }
    };
  }
};
