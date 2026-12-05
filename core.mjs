const stamp = /^(\d{2,}):([0-5]\d):([0-5]\d)[,.](\d{3})$/;
export function parseTime(text) {
  const match = stamp.exec(text);
  if (!match) throw new Error("Use HH:MM:SS,mmm for each time.");
  const ms = (+match[1] * 3600 + +match[2] * 60 + +match[3]) * 1000 + +match[4];
  if (!Number.isSafeInteger(ms)) throw new Error("Timestamp is too large.");
  return ms;
}

export function formatTime(ms) {
  if (!Number.isSafeInteger(ms) || ms < 0) throw new Error("Invalid time in milliseconds.");
  const pad = (n, width = 2) => String(n).padStart(width, "0");
  return pad(Math.floor(ms / 3600000)) + ":" + pad(Math.floor(ms / 60000) % 60) + ":" +
    pad(Math.floor(ms / 1000) % 60) + "," + pad(ms % 1000, 3);
}

export function validateCue(cue) {
  formatTime(cue.start);
  formatTime(cue.end);
  if (cue.end <= cue.start) throw new Error("End time must follow start time.");
  if (typeof cue.text !== "string" || !cue.text.trim() || cue.text.split("\n").some(line => !line.trim()) || cue.text.includes("\r"))
    throw new Error("Cue text needs one or more nonblank lines.");
  if (cue.settings !== undefined && (typeof cue.settings !== "string" || /[\n\r]/.test(cue.settings)))
    throw new Error("Timing settings must fit on one line.");
  return cue;
}

export function parseSrt(input) {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, "");
  if (!text.trim()) throw new Error("The subtitle file is empty.");
  return text.split(/\n[ \t]*\n(?:[ \t]*\n)*/).map((block, i) => {
    try {
      const lines = block.split("\n");
      if (/^\s*\d+\s*$/.test(lines[0])) lines.shift();
      const timing = /^\s*(\S+)\s*-->\s*(\S+)(?:[ \t]+(.*?))?\s*$/.exec(lines.shift());
      if (!timing) throw new Error("Missing start and end timestamps.");
      return validateCue({start:parseTime(timing[1]), end:parseTime(timing[2]), settings:timing[3] || "", text:lines.join("\n")});
    } catch (error) { throw new Error("Cue " + (i + 1) + ": " + error.message); }
  });
}

export function exportSrt(cues) {
  if (!cues.length) throw new Error("At least one cue is needed.");
  return cues.map((cue,i) => {
    validateCue(cue);
    const timing = formatTime(cue.start) + " --> " + formatTime(cue.end) + (cue.settings ? " " + cue.settings : "");
    return [i + 1, timing, ...cue.text.split("\n")].join("\r\n");
  }).join("\r\n\r\n") + "\r\n";
}

export function validateProfile(profile) {
  if (!profile || typeof profile.name !== "string" || !profile.name.trim()) throw new Error("Profile needs a name.");
  for (const field of ["maxCps", "maxLineChars", "maxLines", "minGapMs"]) {
    if (!Number.isFinite(profile[field]) || profile[field] < (field === "minGapMs" ? 0 : 1) ||
        (field !== "maxCps" && !Number.isSafeInteger(profile[field]))) throw new Error("Invalid " + field + " in " + profile.name);
  }
  return profile;
}

const segmenter = new Intl.Segmenter(undefined, {granularity:"grapheme"});
export function visibleText(line) {
  const named = {amp:"&", lt:"<", gt:">", quot:'"', apos:"'", nbsp:" "};
  return line.replace(/<\/?(?:i|b|u|font)(?:\s+[^>]*)?>/gi, "")
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (original, value) => {
      const key = value.toLowerCase();
      if (Object.hasOwn(named,key)) return named[key];
      const num = key.startsWith("#x") ? parseInt(key.slice(2),16) : Number(key.slice(1));
      return Number.isInteger(num) && num >= 0 && num <= 0x10ffff ? String.fromCodePoint(num) : original;
    });
}

function visibleLength(line) {
  let length = 0;
  for (const part of segmenter.segment(visibleText(line))) length++;
  return length;
}

export function analyze(cues, profile) {
  validateProfile(profile);
  const rows = cues.map((cue,i) => {
    validateCue(cue);
    const lines = cue.text.split("\n").map(visibleLength);
    const duration = cue.end - cue.start;
    const cps = lines.reduce((a,b) => a+b,0) * 1000 / duration;
    const longest = lines.reduce((max,n) => Math.max(max,n),0);
    const issues = [];
    if (cps > profile.maxCps) issues.push("Reading speed");
    if (longest > profile.maxLineChars) issues.push("Long line");
    if (lines.length > profile.maxLines) issues.push("Line count");
    if (i && cue.start < cues[i-1].start) issues.push("Out of order");
    return {duration, cps, longest, lines:lines.length, issues};
  });
  const order = cues.map((cue,i) => i).sort((a,b) => cues[a].start-cues[b].start || a-b);
  let furthest;
  for (const i of order) {
    if (furthest !== undefined) {
      const gap = cues[i].start - cues[furthest].end;
      if (gap < 0) {
        for (const index of [i,furthest]) if (!rows[index].issues.includes("Overlap")) rows[index].issues.push("Overlap");
      } else if (gap < profile.minGapMs) rows[i].issues.push("Short gap");
    }
    if (furthest === undefined || cues[i].end > cues[furthest].end) furthest = i;
  }
  return rows;
}
