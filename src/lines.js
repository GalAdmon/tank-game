// Everything the two voices say. One line = one id, and a recording of it, if there is one, is src/assets/voice/<id>.mp3:
// recorded clean, the radio sound of קודקוד is added by the game (radio.js).
//   kod_  קודקוד: a man somewhere else, on the radio. Gives orders. He is the one the player answers with "רות"
//   kar_  קרני: a system on the tank itself, a clear and close voice. Reports what is there, never an order and never an opinion
// Rules for a line (Gal 31.12.2026):
//   - it adds something the player cannot see on the screen. What is seen is not said
//   - קודקוד, at first: professional orders, with nouns for actions: "תחילת תנועה", not "תתחיל לנסוע"; "אש", not "תירה"
//   - קרני says one clear fact, once, and leaves the conclusion to the player: "לא חמוש", and no more
//   - radio words (Gal asked for the research, 31.12.2026): "רות" = heard and understood; "עבור" ends every line that waits for the player's "רות", and no other
//   - code words are welcome, the players know them from the army, but never a whole line of nothing else (Gal 31.12.2026).
//     Only קודקוד uses them, except גלגלים: חמש = all good, כבד = tank, סוכריות = ammunition, לכלוכית = enemy vehicle.
//     So the same pickup is "גלגלים" to her and "לכלוכית" to him
//   - the two cannot hear each other: she is inside the tank and speaks to the player alone, he is outside on the radio (Gal 31.12.2026).
//     So neither answers, corrects or argues with the other. After her he starts afresh, "מ׳, כאן קודקוד", and what he knows he
//     knows from elsewhere, not from her. She never says "כאן" or "עבור": those belong to the radio
// Nobody mentions smoke in the ambush: the button is there to be discovered.
export const LINES = {
  // 1. practice
  kod_call: "מ׳, כאן קודקוד. בדיקת קשר, עבור.",
  kod_turret: "רות. בדיקת צידוד.",
  kod_range: "צידוד חמש. תחילת תנועה למטווח.",
  kod_ramp: "תפיסת עמדה ברמפה. יש אישור אש.",
  kod_miss: "תיקון. אש.",
  kod_mg: "מעבר למקלע. צרורות קצרים.",
  kod_mortar: "מעבר למרגמה. מטרה מאחורי סוללה.",
  kod_go: "כוח חי״ר שלנו במגע ומבקש כבד. תחילת תנועה, עבור.",
  kod_nag: "מ׳, כאן קודקוד. ממתין לאישור, עבור.",
  // 2. the side charge
  kar_charge: "אני קרני, מערכת הסיוע של הטנק. זיהיתי מטען צד.",
  kar_rock: "מוסווה כסלע. מופעל ממרחק שמונה מטר.",
  kar_cleared: "המטען טרי. הונח היום.",
  // 2. the ambush
  kod_trophy: "מעיל רוח, הפעלה!",
  kar_found: "חוליות נ״ט. לפחות שלוש.",
  kar_eye: "זה היה התצפיתן שלהם.",
  kar_left: "אויב משמאל.",
  kar_right: "אויב מימין.",
  kar_behind: "אויב מאחור.",
  kar_mortar: "פצמ״ר באוויר.",
  kod_move: "מ׳, אין עצירה. המשך תנועה.",
  kar_track: "זחל. רבע דקה לתיקון.",
  kar_engine: "מנוע. עשרים שניות לתיקון.",
  kar_turret: "צידוד. שתים עשרה שניות לתיקון.",
  kar_gun: "תותח. הטעינה תהיה איטית.",
  kar_fire: "אש מאחור. כיבוי אוטומטי.",
  kar_crew: "מערכות פנים נפגעו.", // (not "the crew": nobody is in there, and she does not lie)
  kar_heavy: "עוד פגיעה אחת, אולי שתיים.",
  kar_leave: "האויב בנסיגה.",
  kod_alive: "מ׳, כאן קודקוד. לא כל טנק יוצא משם.",
  // 3. the ammunition and the pickup
  kod_ammo: "העמסת סוכריות, ואז המשך תנועה.",
  kar_truck: "גלגלים בדרך לתחמושת.",
  kar_unarmed: "לא חמוש.",
  kod_stop: "מ׳, כאן קודקוד. תצפית מדווחת על לכלוכית ליד התחמושת. אש.",
  kar_killed: "היה בו אדם אחד.",
  kod_killed: "מ׳, כאן קודקוד. הגזרה נקייה. המשך משימה.",
  kod_fled: "הלכלוכית תחזור. המשך משימה.",
  kod_next: "החי״ר ממתין. האחריות עליי. תחילת תנועה, עבור.",
};
