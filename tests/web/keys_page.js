// The notes the keys send, for the specs: which pitches the live voice is
// told to play, from the keybed, the computer's keys or MIDI. Not a spec:
// `playwright.config.js` matches `*.spec.js` only. `app.audioCounts` counts
// the notes; this says which they were, so a key that played the wrong
// pitch is seen.

/** From here on, record the MIDI number of each note sent to the live voice
 *  (`live.noteOn`, after `app.audioState`); `notesPlayed` reads them in
 *  order. Again, it starts the record over. */
function recordNotes(page) {
  return page.evaluate(() => {
    const lv = window.__aur.getLive();
    window.__notesPlayed = [];
    if (lv.__notesRecorded) return;
    lv.__notesRecorded = true;
    const on = lv.noteOn.bind(lv);
    lv.noteOn = (n, ...rest) => (window.__notesPlayed.push(n), on(n, ...rest));
  });
}

/** The notes recorded since `recordNotes`, by MIDI number, in order. */
function notesPlayed(page) {
  return page.evaluate(() => window.__notesPlayed || []);
}

module.exports = { recordNotes, notesPlayed };
