# Caption Fit

Find subtitles that disappear too quickly, overlap another cue, or crowd a narrow display. Open an SRT, choose a reading profile, and repair the flagged cues in your browser. All subtitle processing takes place in your tab.

[Open Caption Fit](https://golden007-prog.github.io/caption-fit/)

[![Night Train subtitles with the second overlapping cue selected for a timing edit.](docs/preview.png)](https://golden007-prog.github.io/caption-fit/)

## Try a real edit

Open **Night train · timing**. Cue 2 starts before cue 1 ends. Select cue 2, set its start to `00:00:04,080`, then save. The overlap clears. Cue 3 still shows the short gap, which you can inspect separately. Export the result as a new SRT file.

**Garden tour · reading speed** contains a long sentence in a short interval. **Studio notes · wrapping** gives you a three-line cue to reshape. All controls support the keyboard. Tab to a cue, press Enter, edit its text or timestamps, and save with Ctrl+Enter or ⌘+Enter.

## How it measures

- Speed is visible grapheme clusters per second, including spaces within each line. Line breaks have zero length. Common SRT emphasis tags and common HTML entities are recognized.
- A profile sets limits for speed, line length, line count and the minimum gap. The three included profiles are editable project presets.
- Overlap checks include nested intervals. Gap checks use the latest preceding end. The editor keeps cues in input order and flags backward start times.
- Export writes UTF-8 text with sequential cue numbers, canonical millisecond timestamps, CRLF line endings, original inline markup and any timing-line position settings. Supported input is UTF-8 text with standard SRT time ranges. Long pauses between subtitles may be intentional.
- The review uses cue text and timestamps. Video playback and audio alignment require a separate subtitle editor.

## Run locally

Serve this directory over HTTP. For example, run `python -m http.server 8000` and open `http://localhost:8000`. The browser loads only files from the local site. Run `node --test` with Node 20 or newer to validate the parser, analysis, exporter, profiles and examples. No package installation is required.

The reusable functions live in [core.mjs](./core.mjs). Import `parseSrt`, `analyze` and `exportSrt` in Node or any modern browser with `Intl.Segmenter` support. [Add a profile or sample](./CONTRIBUTING.md).

## Related work

The Library of Congress documents SRT blocks and common formatting. Subtitle Edit provides a full subtitle authoring and synchronization environment. Caption Fit focuses on a text-only review and export pass. [SubRip format](https://www.loc.gov/preservation/digital/formats/fdd/fdd000569.shtml) · [Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit)

MIT licensed. Original examples may be reused under the same license.
