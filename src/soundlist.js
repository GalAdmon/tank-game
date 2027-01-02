// Every sound in the game, for the sound catalog in the lobby (catalog.js): what it is called and when it is heard.
// Adding a sound to the game? Add a line here too. A sound method on game.sound that has no line still shows up in
// the catalog, under "לא ממוין" with its name in the code, so none can go missing.
//   id: the method on game.sound (":x" tells apart several sounds of one method)
//   play(s, at): s = game.sound, at = a point on the sand in front of the tank, where things that happen away from it happen
//   fresh: added recently, marked "חדש"
export const SOUNDS = [
  { group: "הטנק בנסיעה", list: [
    { id: "engineStart", name: "התנעה", what: "כשלוחצים על פעל והמנוע נדלק", play: (s) => s.startDemo() },
    { id: "simulate:idle", name: "מנוע בסרק", what: "הטנק עומד במקום והמנוע עובד", play: (s) => s.simulate("idle") },
    { id: "simulate:drive", name: "מנוע בהאצה", what: "נסיעה מהמקום עד מהירות מלאה, עם החלפות הילוכים", play: (s) => s.simulate("drive") },
    { id: "simulate:tracks", name: "זחלים", what: "הזחלים מתגלגלים על החול, מתגבר עם המהירות", play: (s) => s.simulate("tracks") },
    { id: "simulate:squeal", name: "זחלים בפנייה", what: "חול וחריקת פלדה כשהטנק פונה", play: (s) => s.simulate("squeal") },
    { id: "simulate:chains", name: "שרשראות הצריח", what: "השרשראות מתנדנדות חזק בקפיצות ובעצירות", play: (s) => s.simulate("chains") },
    { id: "cough", name: "שיעול אגזוז", what: "נשיפה קצרה של המנוע כשהטנק נעצר", fresh: true, play: (s) => s.cough() },
  ] },
  { group: "צריח ותותח", list: [
    { id: "simulate:turret", name: "סיבוב צריח", what: "הצריח מסתובב אל המקום שמכוונים אליו", play: (s) => s.simulate("turret") },
    { id: "simulate:gun", name: "הרמת התותח", what: "הקנה עולה ויורד", play: (s) => s.simulate("gun") },
    { id: "charge", name: "דריכה לפני ירי", what: "האוויר נשאב אל הקנה רגע לפני הפגז", fresh: true, play: (s) => s.charge() },
    { id: "cannon", name: "ירי תותח", what: "הפגז יוצא", play: (s) => s.cannon() },
    { id: "reload", name: "טעינת תותח", what: "הפגז הבא נכנס לתותח", play: (s) => s.reload() },
    { id: "impact", name: "פיצוץ פגז בחול", what: "הפגז פוגע בקרקע", play: (s, at) => s.impact(at, true) },
    { id: "dry", name: "נקישת הדק", what: "לחיצה על ירי כשאין מה לירות: בטעינה, מקלע חם או ריק, או בלי עשן", fresh: true, play: (s) => s.dry() },
    { id: "rack", name: "מילוי תחמושת", what: "אחרי 10 פגזים, הצוות מעביר פגזים מהבטן לצריח", fresh: true, play: (s) => s.rack() },
    { id: "rackDone", name: "התחמושת מוכנה", what: "סוף המילוי, אפשר לירות שוב", fresh: true, play: (s) => s.rackDone() },
  ] },
  { group: "מקלע מקביל", list: [
    { id: "mg", name: "ירי מקלע", what: "צרור קצר. במשחק הוא נמשך כל עוד לוחצים", play: (s) => s.mg(), times: 6, every: 0.1 },
    { id: "sand:mg", name: "כדורים בחול", what: "כדורי המקלע פוגעים בקרקע", play: (s, at) => { s.sand(at, 0.25); s.impact(at, false); }, times: 5, every: 0.12 },
    { id: "ping", name: "כדור על מטרה", what: "כדור מקלע פוגע במטרה במטווח", play: (s, at) => s.ping(at) },
    { id: "mgHot", name: "קנה לוהט", what: "אחרי 7 שניות ירי המקלע מתחמם ונעצר", fresh: true, play: (s) => s.mgHot() },
    { id: "mgReady", name: "המקלע התקרר", what: "המקלע שוב מוכן לירי, אחרי שהתקרר או אחרי ששרשור חדש נכנס", fresh: true, play: (s) => s.mgReady() },
  ] },
  { group: "מרגמה", list: [
    { id: "mortarLoad", name: "טעינת מרגמה", what: "הפצצה הבאה נכנסת, רגע לפני שאפשר לירות שוב", fresh: true, play: (s) => s.mortarLoad() },
    { id: "mortar", name: "ירי מרגמה", what: "הפצצה יוצאת מהקנה. ארבע יריות אמיתיות שמתחלפות בכל לחיצה", fresh: true, play: (s) => s.mortar() },
    { id: "bombFall", name: "פצצה נופלת", what: "השריקה לפני הפיצוץ. ככל שהפצצה נופלת רחוק יותר, היא חלשה יותר", fresh: true, play: (s, at) => s.bombFall(at) },
    { id: "mortarHit", name: "פיצוץ מרגמה", what: "הפצצה פוגעת בקרקע. ככל שהיא רחוקה יותר, הפיצוץ חלש ועמום יותר", fresh: true, play: (s, at) => s.mortarHit(at) },
  ] },
  { group: "איסוף תחמושת", list: [
    { id: "supply:mg", name: "העמסת כדורי מקלע", what: "הצוות מעמיס ארגזי כדורים. עשן ומרגמה נשמעים דומה, בגובה אחר", fresh: true, play: (s) => s.supply("mg") },
    { id: "supply:shells", name: "העמסת פגזים", what: "הצוות מעמיס פגזים לתותח", fresh: true, play: (s) => s.supply("shells") },
  ] },
  { group: "עשן, מעיל רוח ומכת צריח", list: [
    { id: "smoke", name: "ירי רימוני עשן", what: "שישה רימונים יוצאים ומתפוצצים באוויר", play: (s) => s.smoke() },
    { id: "smokeBurn", name: "עשן בוער", what: "הזרחן נדלק ובוער אחרי הפיצוץ באוויר", fresh: true, play: (s) => s.smokeBurn() },
    { id: "locked", name: "אזהרת נעילה", what: "האויב מכוון אליכם, אפשר להפעיל מעיל רוח", play: (s) => s.locked() },
    { id: "latch", name: "דריכת מעיל רוח", what: "לחצתם על מעיל רוח והוא דרוך, או שמשגר ריק נטען שוב", play: (s) => s.latch(0.8) },
    { id: "launcherTurn", name: "משגר מסתובב", what: "משגר מעיל רוח פונה אל האיום", play: (s) => s.launcherTurn(1) },
    { id: "trophy", name: "יירוט מעיל רוח", what: "המשגר מפוצץ את האיום באוויר", play: (s, at) => s.trophy(1, at) },
    { id: "spin", name: "מכת צריח", what: "הצריח עושה סיבוב מלא ומהיר", play: (s) => s.spin() },
    { id: "spinHit", name: "הקנה פוגע במשהו קשה", what: "מכת הצריח תפסה עמוד או מטרה", play: (s) => s.spinHit(1) },
    { id: "softHit", name: "הקנה פוגע בעכביש", what: "הקנה המסתובב חובט בעכביש או בעכבישון", fresh: true, play: (s) => s.softHit(1) },
    { id: "swing", name: "הדיפה קלה", what: "הקנה מפיל עמוד, או עכבישון עף מהטנק", play: (s) => s.swing(1) },
    { id: "ram", name: "נגיחה", what: "הטנק נכנס בעכביש במהירות", play: (s) => s.ram(1) },
  ] },
  { group: "מטרות במטווח", list: [
    { id: "pierce", name: "פגז חודר שריון", what: "הפגז נכנס לנגמ״ש ונשאר בפנים", fresh: true, play: (s, at) => s.pierce(at) },
    { id: "ricochet", name: "ריקושט", what: "הפגז פוגע בשוליים וניתז הצידה", fresh: true, play: (s, at) => s.ricochet(at) },
    { id: "carHit", name: "פח נמחץ", what: "פגז עובר דרך רכב ישן", fresh: true, play: (s, at) => s.carHit(at) },
    { id: "scrap", name: "חלק נופל", what: "דלת או מכסה מנוע נוחתים על החול", fresh: true, play: (s, at) => s.scrap(at) },
    { id: "glass", name: "שמשה נשברת", what: "כדור או פגז פוגעים בחלון של רכב", fresh: true, play: (s, at) => s.glass(at) },
    { id: "tin", name: "כדור בפח", what: "כדור מקלע חודר רכב", fresh: true, play: (s, at) => s.tin(at), times: 4, every: 0.12 },
    { id: "cardboard", name: "קרטון נפגע", what: "פגיעה בחייל קרטון", fresh: true, play: (s, at) => s.cardboard(at) },
    { id: "netTear", name: "רשת הסוואה נקרעת", what: "פצצת מרגמה מעיפה את הסוכה", fresh: true, play: (s, at) => s.netTear(at) },
  ] },
  { group: "עכביש ענק", list: [
    { id: "heave", name: "רעידת אדמה", what: "עכביש או עכבישונים בוקעים מהחול", fresh: true, play: (s, at) => s.heave(at, 1) },
    { id: "spider:step", name: "צעדי עכביש", what: "הרגליים שלו בחול כשהוא קרוב", play: (s, at) => s.spider("step", at, 1), times: 4, every: 0.32 },
    { id: "spider:hiss", name: "לחישה", what: "העכביש עוצר לרגע ומגשש", play: (s, at) => s.spider("hiss", at, 1) },
    { id: "spider:attack", name: "התקפה", what: "העכביש מזדקף ומסתער", play: (s, at) => s.spider("attack", at) },
    { id: "spider:bite", name: "נשיכה", what: "הלסתות פוגעות בטנק", play: (s, at) => s.spider("bite", at) },
    { id: "spider:tick", name: "כדור בעכביש", what: "כדור מקלע פוגע בו", play: (s, at) => s.spider("tick", at), times: 4, every: 0.15 },
    { id: "spider:hurt", name: "העכביש נפצע", what: "פגז פוגע בו", play: (s, at) => s.spider("hurt", at) },
    { id: "spider:die", name: "מות העכביש", what: "העכביש קורס", play: (s, at) => s.spider("die", at) },
  ] },
  { group: "עכבישונים", list: [
    { id: "broodCry", name: "צווחת עכבישון", what: "כשהם יוצאים מהחול ותוקפים", play: (s, at) => s.broodCry(at, 1) },
    { id: "patter", name: "ריצת עכבישונים", what: "הרבה רגליים קטנות בחול", play: (s, at) => s.patter(at), times: 8, every: 0.2 },
    { id: "splat", name: "עכבישון נמעך", what: "נורה או נדרס, הצליל הרטוב בלבד", play: (s, at) => s.splat(at, 1) },
    { id: "gnaw", name: "כרסום", what: "עכבישון על הטנק נוגס בפלדה", play: (s) => s.gnaw() },
    { id: "broodDie", name: "מות עכבישון", what: "נורה או נדרס", play: (s, at) => s.broodDie(at) },
  ] },
  { group: "חוליות RPG", list: [
    { id: "rpg", name: "ירי RPG", what: "חייל יורה רקטה על הטנק", fresh: true, play: (s, at) => s.rpg(at) },
    { id: "rpgHit", name: "RPG פוגע בטנק", what: "הרקטה מתפוצצת על השריון", fresh: true, play: (s, at) => s.rpgHit(at) },
    { id: "rifle", name: "ירי רובה", what: "צרור קצר של חייל", fresh: true, play: (s, at) => s.rifle(at), times: 3, every: 0.1 },
    { id: "plink", name: "כדור רובה בשריון", what: "ניתז מהטנק, לא מזיק", fresh: true, play: (s, at) => s.plink(at) },
  ] },
  { group: "מארב נ״ט", list: [
    { id: "sniper", name: "ירי צלף", what: "הצלף יורה על הכוונות של הטנק", fresh: true, play: (s, at) => s.sniper(at) },
    { id: "theirMortar", name: "מרגמה של האויב", what: "פצצה נורית אליכם מרחוק", fresh: true, play: (s, at) => s.theirMortar(at) },
    { id: "sideCharge", name: "מטען צד", what: "מטען מתפוצץ בצד הדרך", fresh: true, play: (s, at) => s.sideCharge(at) },
    { id: "wallFall", name: "קיר מתמוטט", what: "קיר של חורבה או מחסום בטון נשבר", fresh: true, play: (s, at) => s.wallFall(at) },
    { id: "tankLost", name: "הטנק מושמד", what: "כשהטנק ספג יותר מדי", fresh: true, play: (s, at) => s.tankLost(at) },
  ] },
  { group: "הטנדר שגונב תחמושת", list: [
    { id: "pickupEscape", name: "טנדר בורח", what: "כשהוא נבהל או אחרי שגנב. המנוע והנסיעה נשמעים רק במשחק", fresh: true, play: (s, at) => s.pickupEscape(at) },
    { id: "pickupSkid", name: "החלקה על חצץ", what: "כשהוא עוצר ליד התחמושת או מזנק", fresh: true, play: (s, at) => s.pickupSkid(at) },
    { id: "fuelBlast", name: "פיצוץ דלק", what: "הטנדר מתפוצץ", fresh: true, play: (s, at) => s.fuelBlast(at) },
  ] },
  { group: "דברים שנשברים", list: [
    { id: "woodSnap", name: "עץ נשבר", what: "עמוד עץ או דגל מטווח נדרס", fresh: true, play: (s, at) => s.woodSnap(at) },
    { id: "poleClang", name: "עמוד פלדה נופל", what: "תורן הדגל ליד השער נשבר", fresh: true, play: (s, at) => s.poleClang(at) },
    { id: "canvas", name: "בד נקרע", what: "האוהל נדרס", fresh: true, play: (s, at) => s.canvas(at) },
    { id: "bend", name: "מגדל קורס", what: "הפלדה של מגדל השמירה מתעקמת", play: (s, at) => s.bend(at) },
    { id: "sand", name: "נפילה על החול", what: "משהו כבד נוחת בחול", play: (s, at) => s.sand(at, 1) },
  ] },
  { group: "תפריט וקשר", list: [
    { id: "songDemo", name: "מוזיקת מסך הבית", what: "השיר של גל, כאילו הוא מתנגן ברדיו ישן. מתנגן בלולאה עד שלוחצים על פעל", fresh: true, play: (s) => s.songDemo() },
    { id: "menu", name: "לחיצה בתפריט", what: "כל כפתור בתפריט", fresh: true, play: (s) => s.menu() },
    { id: "reward", name: "ציוד חדש", what: "השחקן מקבל כלי חדש: מצלמה טרמית, מכת צריח או מסך עשן", fresh: true, play: (s) => s.reward() },
    { id: "rewardGo", name: "הציוד עף למקום", what: "הכלי החדש טס אל הכפתור שלו", fresh: true, play: (s) => s.rewardGo() },
    { id: "rewardSet", name: "הציוד במקום", what: "הכפתור החדש ננעל במקומו ונדלק", fresh: true, play: (s) => s.rewardSet() },
    { id: "hint", name: "רמז חדש", what: "שורת הסבר מופיעה במשחק", fresh: true, play: (s) => s.hint() },
    { id: "radio", name: "קשר", what: "הרעש והפצפוצים מאחורי הקול של קודקוד", secs: 2.4, play: (s, at, game) => game.radio?.demo(1.8) },
  ] },
];

// methods of game.sound that are not sounds
const NOT_SOUNDS = new Set(["setMuted", "setVolume", "unlock", "catalog", "stopPreview", "previewLeft", "simulate", "startDemo", "lobbySong", "hush", "engineStart", "pickupDrive"]);

// the list, plus whatever the game can play that nobody has described yet
export function allSounds(sound) {
  const known = new Set(SOUNDS.flatMap((g) => g.list.map((x) => x.id.split(":")[0])));
  const rest = Object.keys(sound || {}).filter((k) => typeof sound[k] === "function" && !known.has(k) && !NOT_SOUNDS.has(k) && k[0] !== "_");
  if (!rest.length) return SOUNDS;
  return [...SOUNDS, { group: "לא ממוין", list: rest.map((k) => ({ id: k, name: k, what: "סאונד חדש, עוד אין לו תיאור", fresh: true, play: (s, at) => s[k](at) })) }];
}
