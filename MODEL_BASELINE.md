# Character model baseline

## Approved fallback: Meshy `best_version`

Keep this exact model unchanged as the rollback point.

- Meshy task ID: `01a29d54-7a0b-7507-acfa-37b8fe158d4d`
- Meshy task type: `retexture` (SUCCEEDED)
- Original downloaded GLB: `assets/avatar-meshy-best-version.glb`
- File size: 40,395,640 bytes
- SHA-256: `FCCE27580ABD4D9AC129D2CDA11FA587AEDC1A4811862318F878FAB34A9B8588`
- Meshy dimensions: 0.53956 × 1.95000 × 0.30292 m
- Mesh density recorded for this version: about 30,000 faces and 19,100 vertices
- User approved the visible likeness and asked to preserve this as the fallback.
- Verified published page: https://drpack.github.io/weather-street/model/
- Published fallback commit: `d952fa116bf27ffbe34fa1b4b08c4753322d4c07`

Do not replace this file or task. Any trial edit must be saved separately and visually
checked against this exact baseline before updating the published page.

## Main page clothing trial

- The main page uses the exact same `assets/avatar-meshy-best-version.glb` as its
  visible base. The accepted GLB remains unchanged, with the SHA-256 listed above.
- The modular GLB is loaded only to supply separate wardrobe meshes. Its duplicate
  body and hair stay hidden; the reference model's boxer briefs remain on.
- Keep `model/index.html` as the direct rollback and comparison view at
  `/model/?v=mesh-best`.

## Meshy wardrobe v2

- Four wardrobe-only Meshy retexture tasks (SUCCEEDED), all kept separate from the
  approved body: tops `01a2a1d6-6e0a-7793-a6d5-11907548d268`, outerwear
  `01a2a1d6-8b43-7367-9cc8-19551ec933ea`, bottoms
  `01a2a1d6-b5a1-766e-ace0-49295f97c0e2`, and accessories
  `01a2a1d6-a02a-7026-9d07-fe6fa2bc4d7c`.
- The four outputs are `assets/wardrobe-v2/{tops,outerwear,bottoms,accessories}-v2.glb`.
  Their separate garment nodes retain the common fit coordinates; the short garment
  is scaled vertically to a shorter inseam while keeping its waistband position.
- `assets/wardrobe-v2/parts.json` records exact file sizes and chunk names so the
  GitHub Pages build can reconstruct the GLBs from repository-safe binary chunks.
- The underwear toggle overlays skin tone over the boxer area when switched off.
  No leaf or other cover object is added, and the approved avatar file is untouched.

## Previous Meshy wardrobe v3

- The main page previously pointed at `assets/wardrobe-v3/*.glb`. The original
  `best_version` avatar above remained the base and its file hash was unchanged.
- Meshy generated a separate texture for every item. The task IDs, prompts, reference
  links, texture resolutions, and GLB SHA-256 values are in
  `assets/wardrobe-v3/manifest.json`.
- The clothes keep the original modular garment topology, UVs, coordinates, and node
  transforms so each item stays at its established fit position. Meshy supplies the
  fabric appearance; it does not regenerate the fit geometry.
- The modular garment source and approved avatar are both 1.95 m tall. Sampled body
  width/depth bounds at 10 cm height intervals differ by at most about 3 mm. Garment
  meshes remain in that shared coordinate system. Clothing size guide: M Tall for
  tall garments, M for underwear and short-inseam shorts.
- `parts.json` and `chunks/` are the deployable binary form used to rebuild each GLB
  in the GitHub Pages workflow. The site source continues to keep the underwear toggle
  separate: when switched off, only the boxer area is recolored to sampled skin tone.

## Meshy wardrobe v4 fit pass

- The main page points at `assets/wardrobe-v4/*.glb`; the approved avatar remains
  byte-for-byte unchanged with the SHA-256 above.
- Meshy-textured tops, outerwear, and bottoms were reprojected to the approved
  avatar with an 8 mm target clearance. The short hem was corrected to a 5 in
  (0.127 m) inseam, size M, based on the avatar's measured crotch plane.
- Tall garments use M Tall. Shorts and the built-in underwear use M. The shorts
  reference remains Old Navy's cotton-rich 5 in style.
- Accessories reuse the v3 geometry because the fit pass distorted the simple
  hat, glove, sock, and shoe shapes. Their item slots remain visible and start off.
- `assets/wardrobe-v4/parts.json` and `chunks/` reconstruct the four GLBs used by
  GitHub Pages. The v3 assets remain intact as rollback material.

## Wardrobe v5 cleanup

- The approved `assets/avatar-meshy-best-version.glb` remains byte-for-byte unchanged
  (`FCCE27580ABD4D9AC129D2CDA11FA587AEDC1A4811862318F878FAB34A9B8588`).
- The v5 wardrobe uses fitted outer surfaces for tops, outerwear, and bottoms to close
  the open seams in earlier clothing meshes. The fit is derived from the approved
  avatar; the avatar itself is never remeshed or edited.
- Accessories remain separate wearable meshes. Footwear is aligned to the avatar's
  foot surface and uses a lower foot split so the shoe overlays reach the ankle.
- Tall garments use the user's M Tall fit preference; shorts and underwear use M.
- `assets/wardrobe-v5/parts.json` and `chunks/` are the source assets. `build_static.js`
  reconstructs the four GLBs at build time.

## Older source, not the approved best version

`assets/avatar-meshy-82kg-rigged.glb` came from task
`01a29d56-1d8f-776a-8083-1f6fe20dadec`; it is not the user's selected `best_version`.
Do not substitute it for the fallback.

## Wardrobe v75 trial

- The approved avatar is unchanged. The thin jeans now use a separate Meshy
  garment fitted to the reference body; the previous bottoms remain available
  in the v4 source for rollback.
- Meshy preview: `01a2a72b-af45-7396-8363-2bb368aba86c`; textured result:
  `01a2a72d-7baa-71f2-ad1e-f210399f76d1`.
- The fitted jeans were inspected from the front, back and side. The
  compressed GLB is reconstructed from `assets/wardrobe-v75/parts.json`.
- The new hoodie and joggers were evaluated but not installed: the hoodie
  still intersects the arms and the joggers have visible surface artifacts.
- The underwear switch continues to use the original avatar texture when on.
  The off state uses a softened skin color mask.

## Wardrobe v6 fit correction

- The approved `assets/avatar-meshy-best-version.glb` remains byte-for-byte unchanged with SHA-256 `FCCE27580ABD4D9AC129D2CDA11FA587AEDC1A4811862318F878FAB34A9B8588`.
- The v6 clothing meshes and accessories are separate from the avatar and are rebuilt from `assets/wardrobe-v6/parts.json` and `chunks/` by `build_static.js`.
- Tall garments use M Tall; shorts and underwear use M. The underwear switch remains unchanged.
- v6 closes the large back openings, removes the old torn knee/seat surfaces, ends sleeves at the wrist, and orients footwear toe-forward. The cap, beanies and scarf have new fit profiles.
- Thin and thick gloves remain an approximate fit and need another geometry pass; do not treat them as final.

## Wardrobe v7 recovery and QA correction

- The avatar stays on the approved `assets/avatar-meshy-best-version.glb` baseline; its
  SHA-256 remains `FCCE27580ABD4D9AC129D2CDA11FA587AEDC1A4811862318F878FAB34A9B8588`.
- v7 restores tops, bottoms, and the light, mid and winter jackets from the earlier
  Meshy v4 fit pass. A separate Meshy 7.5 rain shell was generated, but visual QA found
  a large open back panel, so it was rejected and removed from the live wardrobe.
- Socks, shoes, gloves, hats, scarf, cap, and spikes use the latest accessory source;
  boots use the earlier classic boot mesh. The underwear switch is independent of the
  clothing slots. When switched off, a cloned runtime material recolors the boxer UV
  area; the approved avatar GLB stays byte-for-byte unchanged. The original briefs
  material returns when switched on.
- v7 is a recovery pass after v6 appearance regressions. Keep v4 and v6 sources intact
  so individual categories can be swapped back without rebuilding the avatar.

## Wardrobe v77

- The approved avatar and underwear switch are unchanged. The avatar SHA-256 is
  `FCCE27580ABD4D9AC129D2CDA11FA587AEDC1A4811862318F878FAB34A9B8588`.
- Separate Meshy garments are loaded on demand from `assets/wardrobe-v77/`.
  Front, back and angled renders were reviewed before selecting the garments.
- The previous thin jeans, midweight jacket, gloves, snood and footwear remain
  available. New candidates with poor fit were rejected. Footwear no longer
  hides the avatar's feet. Socks use distinct colors.

## Wardrobe v78

- Meshy sneakers, waterproof sneakers and boots are separate fitted assets.
  Front, back and angled renders were inspected against the unchanged avatar.
- The viewer shows the outermost fitted top layer to prevent inner meshes
  protruding through jackets. Alternative items in the same slot replace each
  other. Underwear retains its independent switch and original texture.

## Wardrobe v81

- The glove slots use separate fitted shells with textures from new Meshy
  generations. The snood uses a fitted closed knit shell. The avatar and
  underwear switch remain unchanged.
- Front, back and angled renders were reviewed. Hair can overlap the back of
  the snood, as it does on the approved avatar.
# Wardrobe fit v82

The published v81 rollback is preserved in the `baseline-wardrobe-v81` branch
at `9fe911d04105a8d75b5369437ca9d3935b49c912`.
The original avatar GLB remains unchanged, with the SHA-256 recorded below.
The v82 wardrobe is stored separately in `assets/wardrobe-v82`.

The fitted tops use the approved avatar as a sizing reference. The tee,
thermal top, long shirt and hoodie body were refitted, with the hoodie hood
retained from the Meshy garment. Other changes adjust sleeves, hems, hats,
footwear and spikes. The underwear switch remains independent of trousers.
New Meshy candidates were generated for comparison but could not be downloaded
from the asset CDN in this environment. The published fits use existing
Meshy garment assets and local fitting work.


## Approved wardrobe and character, v91

The user approved all current models and requested no further model changes.
The complete published state is preserved on branch "approved-models-v91" at
"29bd6ad271f3bfcfa5717a2000184a0aa300f887". Future UI changes should preserve
the avatar, wardrobe assets and their fitting behavior.
