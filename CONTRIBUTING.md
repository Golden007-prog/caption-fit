# Contribute a reading profile or example

1. Fork the repository and create a branch.
2. For a profile, append an object to `profiles.json` with a unique `name`, positive `maxCps`, positive integer `maxLineChars` and `maxLines`, and nonnegative integer `minGapMs`. Give the intended setting in your pull request. Identify thresholds as your preferences unless the original source supports an official claim.
3. For a sample, append `{"name":"Scene name · issue","srt":"..."}` to `examples.json`. Use original or synthetic lines you can contribute under MIT. Include a few short cues with at least one issue that a visitor can repair.
4. Run `node --test` (Node 20+) and load your entry in the browser. In the pull request describe the issue you expect the reader to find and one edit that clears it.

Both catalogs are data-only. You can use GitHub’s file editor and submit the change in a pull request.
