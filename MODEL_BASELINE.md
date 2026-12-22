# Character model baseline

## Keep this original Meshy source unchanged

- Source: `assets/avatar-meshy-82kg-rigged.glb`
- Source preview: `assets/avatar-meshy-82kg-preview.png`
- Meshy rigging task: `01a29d56-1d8f-776a-8083-1f6fe20dadec`
- Meshy source task: `01a29d53-74b0-73f7-a637-2ca8f4542ad1`
- Intended scale: 1.95 m; user's stated weight: 82 kg.
- Recognizable details retained: face, glasses, brown hair, relaxed arms.

This is the best likeness source. Do not replace it with
`assets/avatar-meshy-basesuit-rigged.glb`; that alternative has a worse likeness.

## Current app build

- App model: `assets/avatar-meshy-modular.glb`
- It is derived from the source above. Wardrobe pieces are separate GLB objects and
  default to hidden. The face and neck retain the Meshy source texture; body polygons
  use a skin material so old clothing colors do not show when slots are empty.
- Body-only and clothed renders are in `.tools/verify-naked-clean.png` and
  `.tools/verify-worn-slots-clean.png`.
- The source mesh still has shallow creases around the pelvis and thighs. Meshy refused
  a new bare-body generation, so this build preserves the known face and removes the
  baked clothing colors locally. Do not replace the source while addressing those creases.

When rebuilding wardrobe meshes, start from the original rigged source above, then
inspect the body-only render and a worn-outfit render before publishing.
