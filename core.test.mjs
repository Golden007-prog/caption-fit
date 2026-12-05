import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {analyze,exportSrt,formatTime,parseSrt,parseTime,validateCue,validateProfile} from "./core.mjs";
const data = name => JSON.parse(readFileSync(new URL(name,import.meta.url),"utf8"));
const p = {name:"Test",maxCps:10,maxLineChars:8,maxLines:2,minGapMs:80};
const cue = (start,end,text="Hello") => ({start,end,text,settings:""});

test("normalizes numbering, CRLF, BOM, legacy positions and dot timestamps", () => {
  const source = "\uFEFF25\r\n00:00:01.010 --> 00:00:04,100 X1:20 X2:50\r\n<i>Hey</i>\r\nAgain\r\n\r\n00:00:05,000 --> 00:00:06,999\r\nHi\r\n";
  const cues = parseSrt(source);
  assert.equal(cues[0].start,1010);
  assert.equal(cues[0].settings,"X1:20 X2:50");
  assert.equal(cues[0].text,"<i>Hey</i>\nAgain");
  const output = exportSrt(cues);
  assert.match(output,/^1\r\n00:00:01,010 --> 00:00:04,100 X1:20 X2:50/);
  assert.deepEqual(parseSrt(output),cues);
});
test("validates timings, cue bodies and the source block for diagnostics", () => {
  for (const value of ["00:60:01,000","00:10:62,123","00:01,200","-1:00:20,000"]) assert.throws(() => parseTime(value));
  for (const value of [0,1,59999,3600000,999*3600000+987]) assert.equal(parseTime(formatTime(value)),value);
  assert.throws(() => validateCue(cue(100,100)),/follow/);
  assert.throws(() => validateCue(cue(0,2,"x\n \ny")),/nonblank/);
  assert.throws(() => parseSrt("1\n00:00:00,000 --> 00:00:01,000\nhi\n\n2\nno timing\nhi"),/Cue 2/);
  assert.throws(() => parseSrt("  "),/empty/);
  assert.throws(() => exportSrt([]),/At least/);
});
test("counts graphemes, visible tags and entities; exact limits pass", () => {
  const rows = analyze([cue(0,1000,"<i>e\u0301&amp;</i>\n👩‍🚀")],{...p,maxLineChars:2,maxCps:3});
  assert.equal(rows[0].longest,2); assert.equal(rows[0].cps,3); assert.deepEqual(rows[0].issues,[]);
  const crowded = analyze([cue(0,500,"123456789\nabc\nd")],p);
  assert.deepEqual(crowded[0].issues,["Reading speed","Long line","Line count"]);
});
test("overlaps include nested cues and gaps use chronology, preserving file order", () => {
  const items = [cue(0,5000),cue(2500,3000),cue(1000,1500),cue(5040,6000),cue(6080,7080)];
  const rows = analyze(items,p);
  for (const i of [0,1,2]) assert.ok(rows[i].issues.includes("Overlap"));
  assert.ok(rows[2].issues.includes("Out of order"));
  assert.ok(rows[3].issues.includes("Short gap"));
  assert.ok(!rows[4].issues.includes("Short gap"));
  assert.equal(analyze([cue(0,1000),cue(1000,2000)],{...p,minGapMs:0})[1].issues.length,0);
});
test("community profiles and examples are valid, uniquely named and exportable", () => {
  const profiles = data("./profiles.json"), examples = data("./examples.json");
  for(const list of [profiles,examples]) {assert.ok(list.length>=3);assert.equal(new Set(list.map(x=>x.name)).size,list.length);}
  for(const profile of profiles) assert.equal(validateProfile(profile),profile);
  for(const entry of examples) {
    const cues = parseSrt(entry.srt); assert.deepEqual(parseSrt(exportSrt(cues)),cues);
    for(const profile of profiles) assert.equal(analyze(cues,profile).length,cues.length);
  }
  for(const change of [{maxCps:0},{maxLines:1.5},{minGapMs:-1}]) assert.throws(() => validateProfile({...p,...change}));
});
