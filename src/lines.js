// Everything the two voices say. One line = one id, and a recording of it, if there is one, is src/assets/voice/<id>.mp3:
// recorded clean, the radio sound of קודקוד is added by the game (radio.js).
//   kod_  קודקוד: a man somewhere else, on the radio. Gives orders about where to go and what to do there, and nothing else: he cannot see the ground around the tank, so he never
//         speaks of what happens on it, and never urges the player on (Gal 1.1.2027). Nobody answers him: the player has no choice anyway, so there is no button for it (Gal 31.12.2026)
//   kar_  קרני: a system on the tank itself, a clear and close voice. She is the one who speaks of the fight: what her map shows and the player may
//         have missed, and what would be wise to do about it. Everyday words, no army terms and no radio talk: she is on our side (Gal 1.1.2027)
// Rules for a line (Gal 31.12.2026):
//   - it adds something the player cannot see on the screen. What is seen is not said
//   - קודקוד, at first: professional orders, with nouns for actions: "תחילת תנועה", not "תתחיל לנסוע"; "אש", not "תירה"
//   - קרני says one clear fact, once, and leaves the conclusion to the player: "לא חמוש", and no more
//   - every line earns its place: it helps the player to play, or it moves the story or the player. If not, it is not said
//   - קרני says only what a system on the tank can know: what its sensors pick up, and the state of the tank itself. A disguised charge is
//     "something suspicious" to her, not a charge (Gal 1.1.2027)
//   - never "אנשים": everybody in a fight is. Enemy, our forces or uninvolved, and if she cannot tell which, she does not speak of them. And she never
//     advises to stay away: this is a fighting vehicle with a mission down this road (Gal 1.1.2027)
//   - in a fight she speaks little: each thing once, and only what teaches the player or saves him
//   - our own forces are "כוחותינו". "עבור" is not used: it asks for an answer, and the player gives none
//   - code words are welcome, the players know them from the army, but never a whole line of nothing else (Gal 31.12.2026).
//     Only קודקוד uses them: כבד = tank, סוכריות = ammunition, לכלוכית = enemy vehicle. Where the player must understand something new, plain words
//   - the two cannot hear each other: she is inside the tank and speaks to the player alone, he is outside on the radio (Gal 31.12.2026).
//     So neither answers, corrects or argues with the other. After her he starts afresh, "מ׳, כאן קודקוד". She never says "כאן" or "עבור": those belong to the radio
export const LINES = {
  // 1. practice
  kod_call: "מ׳, כאן קודקוד. בדיקת צידוד.",
  kod_range: "צידוד תקין. תחילת תנועה למטווח.",
  kod_ramp: "תפיסת עמדה ברמפה. רשאי אש.",
  kod_mg: "מעבר למקלע. צרורות קצרים.",
  kod_mortar: "מעבר למרגמה. מטרה מאחורי סוללה.",
  kod_go: "כוחותינו במגע ומבקשים כבד. תחילת תנועה.",
  // 2. the side charge
  kar_hello: "קרני, מערכת הסיוע של הטנק. כל המערכות תקינות.", // like an operating system that has started, some time before there is anything to warn of
  kar_object: "יש חפץ חשוד ליד הדרך. סימנתי לך אותו במפה.",
  // 2. a fight, this one and all that come after
  kar_scan: "זה היה מטען צד. אולי יש עוד משהו בהמשך. כדאי לסרוק את הדרך בטרמי.", // now it has blown up, and she knows what it was
  kar_trophy: "מכוונים עלינו רקטה. תפעיל מעיל רוח.",
  // the first rocket, in slow motion (rpglesson.js). Gal's own words (1.1.2027), so they go before the rules above
  kar_rpg: "RPG!",
  kar_press: "הפעל מעיל רוח!",
  kar_slew: "צידוד אוטומטי.",
  kar_shell: "פגז מהיר!",
  kar_marked: "סימנתי לך אויב במפה.",
  kar_flank: "האויב מאגף אותנו. כדאי לנסוע אחורה.",
  kar_behind: "יש אויב מאחורינו.",
  kar_mortar: "יורים עלינו במרגמה. תמשיך לזוז.",
  kar_low: "הטנק פגוע קשה. כדאי לסגת למחסה.",
  kar_leave: "הם נסוגים.",
  // 3. the ammunition and the pickup. He warns of the thieves before they come, since he cannot see them: who they are, what they want and what
  // it costs (Gal 1.1.2027: it was not clear what the pickup wants). In plain words, and "רשאי": whether to fire is the player's choice
  kod_ammo: "מ׳, כאן קודקוד. תחמושת בהמשך הדרך. בגזרה פועלים גנבי תחמושת. אם יגיעו לפניך, ייקחו כמעט הכול. רשאי אש.",
  kar_truck: "רכב מתקרב לתחמושת.",
  kar_unarmed: "לא חמוש.",
  kar_killed: "היה בו אדם אחד.",
  kod_next: "מ׳, כאן קודקוד. החי״ר ממתין. האחריות עליי. תחילת תנועה.",
};
