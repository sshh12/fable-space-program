# bodies-activation-3: what the pack tool's boot listing shows on today's build, on either library (to the lead, for the pack tool's owner)

From: bodies-activation (builder 2), 2026-12-03. To: the lead. State: OPEN. NOT THE ACTIVATION'S: both findings
are the same on HEAD's three-body library and on the activated copy. Nothing of `tools/pack`, `tools/server`
or `deploy/` was changed; `deploy/boot-manifest.json` and `deploy/pack-sets.json` were not edited and nothing
was uploaded.

How it was seen: `node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/boot-set.mjs` (a scratch copy of
8af1b016; in it the copy's own `tools/dev/build-client.mjs --target=stack` and `tools/pack/cli.ts boot
--build=<that build>`, once on the copy as it is and once with the activation applied; the log is
`out/scratch/bodies-activation/boot-2.log`, the result `out/scratch/bodies-activation/boot/last.json`).

## 1. THE TOOL'S FIRST PAINT IS `index.html` ALONE: THE PROGRAM'S ENTRY CHUNK IS NOT COUNTED AGAINST THE 25 MB

`firstPaintBytes` (tools/pack/boot.ts:55) reads the scripts and stylesheets `index.html` NAMES
(`(?:src|href)="...js|css"`) and their static imports. Since the capability gate is compiled into the page
(vite.config.ts on tools/server/gatePlugin.ts: "the program becomes an entry chunk that only the gate
names"), the built `index.html` names no script: the manifest's `clientBuild` is `{ firstPaintBytes: 24233, files: ["index.html"] }`.
The program's entry chunk of that build is `assets/main-*.js`, 3,504,076 B (every `.js` of the build:
4,112,368 B), and the committed manifest of 2026-11-12 counted it (`firstPaintBytes: 2221065`, files
`assets/main-ByWn3yR-.js`, `index.html`).

| | First paint as the tool counts it | Definitions | Pack | The tool's sum | With the entry chunk |
|---|---|---|---|---|---|
| HEAD's library | 24,233 B | 657,291 B | 23,382,454 B | 24,063,978 B of 25,000,000 | about 27.57 MB |
| the activated copy | 24,233 B | 774,714 B | 23,382,454 B (the same object) | 24,181,401 B | about 27.69 MB |

WHETHER THAT CHUNK BELONGS TO THE FIRST PAINT IS THE OWNER'S TO SAY, and this request does not say it: the
tool's header counts "Vite's entry and its static graph" and leaves out "lazily imported chunks", and the
gate imports the program dynamically, once the capability check has passed; the committed manifest counted
it. If it belongs (the header: one byte budget "that also pays for the first-paint chunks of the client
build and the definition library"; nothing runs without that chunk), the boot set is 2.6 to 2.7 MB over its
budget on either library and the greedy fill took one item more than it would. Wanted: the owner's word;
and, if it belongs, `firstPaintBytes` following what the gate imports (or the gate plugin stating the entry
chunk where the tool can read it) and a test that fails when a build's first paint holds no script.

## 2. THE PACK THE TOOL MAKES TODAY IS NOT THE ONE `deploy/boot-manifest.json` NAMES

Committed: pack `5b7c3d4fe9256522a06c637853572595`, 19,969,602 B, 23 items included, 8 deferred, built from
earth `ab20fdfc579d4015` and moon `597c5d666b132450`. Today (both arms): `78980b13068c2cbff5bb620cc2608fbb`,
23,382,454 B, 24 included, 7 deferred, built from earth `2344143b520fd3c4` and moon `76a83c421fcae8c9`:
`moon/albedo levels 3-3` (3,373,080 B) is the one item more (it fits because of item 1), and eight of the 23
common items differ in bytes (the re-baked Earth and Moon tiles; `earth/manifest.json` 15,109 to 22,126 B).
This is the state the lead already holds for the user (the packs and the boot manifest wait for the user's
word on an upload); it is written down here because the listing is the first one made since the re-bake.

## What the activation itself does to the boot set (for the record; hand-off section 6)

Nothing of the 29 new bodies is an item, a tile, a texture or a file of the build outside `defs/`; the two
arms include and defer the same 24 and 7 items with the same bytes and make the same pack object; the
definitions grow by 117,423 B in 60 files (657,291 B in 175 files to 774,714 B in 235).
