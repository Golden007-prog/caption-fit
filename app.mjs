import { analyze, exportSrt, formatTime, parseSrt, parseTime, validateCue, validateProfile, visibleText } from "./core.mjs";
const el = id => document.getElementById(id);
let cues = [], profiles = [], examples = [], selected = 0, dirty = false, revision = false, docName = "captions", ticket = 0;
const status = text => { el("status").textContent = text; };
const profile = () => profiles[Number(el("profile").value)];
function span(text, css) {
  const node = document.createElement("span"); node.textContent = text; node.className = css; return node;
}
function display() {
  const rows = analyze(cues,profile()), row = rows[selected], cue = cues[selected];
  const flagged = rows.filter(item => item.issues.length).length;
  el("totals").textContent = flagged + " of " + rows.length + " flagged";
  const p = profile();
  el("limits").textContent = "Limits: " + p.maxCps + " chars/s · " + p.maxLineChars + " per line · " + p.maxLines + " lines · " + p.minGapMs + " ms gap";
  const buttons = document.createDocumentFragment();
  cues.forEach((current,i) => {
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "cue"; btn.dataset.index = i;
    btn.setAttribute("aria-current",String(i === selected));
    btn.append(span((i+1) + " · " + formatTime(current.start), "stamp"), span(visibleText(current.text), "excerpt"));
    if (rows[i].issues.length) btn.append(span(rows[i].issues.join(" · "), "flags"));
    btn.addEventListener("click", () => {
      if (dirty && !save()) return;
      selected = i; display(); el("text").focus();
    });
    buttons.append(btn);
  });
  el("cues").replaceChildren(buttons);
  el("position").textContent = (selected+1) + " / " + cues.length;
  el("start").value = formatTime(cue.start); el("end").value = formatTime(cue.end); el("text").value = cue.text;
  el("preview").textContent = visibleText(cue.text);
  el("metrics").textContent = (row.duration/1000).toFixed(2) + " s · " + row.cps.toFixed(1) + " chars/s · longest line " + row.longest;
  for (const id of ["save","download"]) el(id).disabled = false;
  dirty = false;
}
function save() {
  try {
    const cue = validateCue({...cues[selected],start:parseTime(el("start").value.trim()),end:parseTime(el("end").value.trim()),text:el("text").value});
    cues[selected] = cue; revision = true; display(); status("Cue saved."); return true;
  } catch (error) { status(error.message); return false; }
}
function openText(source,name) {
  const parsed = parseSrt(source);
  if ((dirty || revision) && !window.confirm("Replace the edited subtitles in this tab?")) return false;
  cues = parsed; docName = name; selected = 0; revision = false; display(); status("Opened " + name + "."); return true;
}
el("edit").addEventListener("submit", event => { event.preventDefault(); if(cues.length) save(); });
el("edit").addEventListener("input", () => { dirty = true; status("Cue has unsaved edits."); el("preview").textContent = visibleText(el("text").value); });
el("edit").addEventListener("keydown", event => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); if(cues.length) save(); }
});
el("profile").addEventListener("change", () => {
  if (!cues.length) return;
  if (dirty && !save()) { status("Fix this cue, then save to apply the selected profile."); return; }
  display(); status("Applied " + profile().name + ".");
});
el("sample").addEventListener("change", () => {
  ticket++;
  const sample = examples[el("sample").value];
  if (sample) { try { if (!openText(sample.srt,sample.name)) el("sample").value = ""; } catch(error){status(error.message);} }
});
el("file").addEventListener("change", async () => {
  const file = el("file").files[0]; if (!file) return;
  const request = ++ticket;
  try {
    const text = await file.text(); if (request !== ticket) return;
    if (openText(text,file.name.replace(/\.srt$/i,""))) el("sample").value = "";
  } catch (error) { if (request === ticket) status(error.message); }
  el("file").value = "";
});
el("load").addEventListener("click", () => {
  ticket++;
  try { if (openText(el("source").value,"pasted-captions")) el("sample").value = ""; } catch (error) { status(error.message); }
});
el("download").addEventListener("click", () => {
  if (dirty && !save()) return;
  const url = URL.createObjectURL(new Blob([exportSrt(cues)],{type:"application/x-subrip;charset=utf-8"}));
  const a = document.createElement("a"); a.href = url; a.download = docName + ".srt"; a.click();
  setTimeout(() => URL.revokeObjectURL(url),1000); revision = false; status("Exported " + docName + ".srt.");
});
try {
  const load = async name => { const r = await fetch(name); if (!r.ok) throw new Error(name); return r.json(); };
  [profiles,examples] = await Promise.all([load("./profiles.json"),load("./examples.json")]);
  profiles.forEach((p,i) => { validateProfile(p); el("profile").append(new Option(p.name,String(i))); });
  examples.forEach((s,i) => el("sample").append(new Option(s.name,String(i))));
  for (const id of ["profile","sample","file","load"]) el(id).disabled = false;
  el("sample").value = "0"; openText(examples[0].srt,examples[0].name);
} catch { status("Could not load the built-in profiles and examples. Serve this directory over HTTP, then reload."); }
