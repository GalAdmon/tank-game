// Everything the two voices say (the script: Gal and Claude, 31.12.2026). One line = one id, and a recording of it, if there is
// one, is src/assets/voice/<id>.mp3: recorded clean, the radio sound of קודקוד is added by the game (radio.js).
//   kod_  קודקוד: a man somewhere else, on the radio. Gives orders. He is the one the player answers with "רות"
//   kar_  קרני: a system on the tank itself, a clear and close voice. Reports what is there, never an order and never an opinion
// Nobody mentions smoke in the ambush: the button is there to be discovered (Gal 2026-12-31).
export const LINES = {
  // 1. practice
  kod_call: "מ׳, כאן קודקוד. שומע אותי? עבור.",
  kod_turret: "מצוין. נתחיל לאט. צודד צריח.",
  kod_range: "טוב. צא למטווח.",
  kod_ramp: "עלה לרמפה. נגמ״ש מולך. אש.",
  kod_miss: "לא נורא. עוד אחד.",
  kod_mg: "פגיעה. עכשיו מקלע על הרכב.",
  kod_mortar: "ומרגמה, מעל הסוללה.",
  kod_go: "עבודה יפה. כוח חי״ר שלנו בקרב, והוא צריך טנק. סע אליו.",
  kod_nag: "מ׳, אני צריך לשמוע ממך. לחץ רות.",
  // 2. the side charge
  kar_charge: "מ׳, כאן קרני, מערכת הסיוע של הטנק. זיהיתי מטען צד.",
  kar_rock: "הסלע משמאל לדרך.",
  kar_cleared: "המטען נוטרל.",
  kar_blown: "המטען התפוצץ. זחל נפגע.",
  kar_role: "אני מזהה. אתה מחליט.",
  // 2. the ambush
  kod_trophy: "מעיל רוח, עכשיו!",
  kar_launch: "שיגור. שתי רקטות.",
  kar_stopped: "יירוט.",
  kar_found: "זיהוי. חוליות נ״ט.",
  kar_eye: "התצפיתן חוסל.",
  kar_left: "אויב משמאל.",
  kar_right: "אויב מימין.",
  kar_behind: "אויב מאחור.",
  kar_mortar: "פצמ״ר.",
  kod_move: "אל תעמוד. תמשיך לזוז.",
  kar_track: "זחל נפגע.",
  kar_engine: "מנוע נפגע.",
  kar_turret: "צידוד נפגע.",
  kar_gun: "תותח נפגע. טעינה איטית.",
  kar_fire: "שריפה בטנק. בכיבוי.",
  kar_heavy: "נזק כבד.",
  kar_leave: "הם נסוגים.",
  kod_alive: "יצאת מזה. לא כולם יוצאים.",
  // 3. the ammunition and the pickup
  kod_ammo: "יש תחמושת בדרך. תעמיס.",
  kar_truck: "רכב מתקרב לתחמושת. טנדר.",
  kar_unarmed: "לא חמוש. לא מהווה איום.",
  kod_stop: "זו התחמושת שלנו. נטרל אותו.",
  kar_killed: "הרכב הושמד.",
  kod_killed: "פחות בעיה אחת. תמשיך.",
  kar_fled: "הרכב נסוג.",
  kod_fled: "הוא יחזור. תמשיך.",
  kod_next: "החי״ר מחכה לך. האחריות עליי, אתה רק תגיע.",
};
