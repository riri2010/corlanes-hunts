# Creature workshop

The cryptids are sculpted from code and end up as one `.glb` each in `assets/models/`. Nothing here is needed to play or host the game.

    pip install bpy==4.5.* numpy scipy scikit-image pillow      # Python 3.11; bpy is Blender as a library
    python tools/creatures/make.py bigfoot                      # sculpt -> decimate -> unwrap -> bake -> assets/models/bigfoot.glb (about 35 s)
    python tools/creatures/make.py bigfoot --quick out.glb      # raw sculpt with vertex colours, no Blender (about 6 s), for modelling

* `sculpt.py`: the toolkit. Soft-blended shapes (`ell`, `cone`, `tube`, `box`), hard parts (`horn`, `ball`, `mesh`), `eye`, `hair` clumps, `bone`.
* `parts.py`: hands, feet, eyelids and rows of teeth shared by the two-legged creatures.
* `build.py`: Blender decimation, UVs and Cycles baking (normal, ambient occlusion, colour), skin weights and the .glb writer.
* `<creature>.py`: `make()` returns the `Sculpt`; `OPTS` / `QUICK` are the grid size, triangle budget and texture size.

Metres, +Y up, the creature faces +Z, its left is +X, feet on y = 0. Bones have positions only (no rest rotation), so in the game
`rotation.x` swings anything forward and back. `src/entities/creature.js` expects these bones: `hips spine spine2 chest neck head jaw eye.L/R`,
`clav.L arm.L fore.L hand.L` + `fing0..3.L`, `fing0b..3b.L`, `thumb.L`, `leg.L shin.L foot.L toe.L` (all mirrored to `.R`), optional `ear.L/R`, `tail0..n`.
The arms are sculpted hanging out about 35 degrees from the body. In three.js the dots in names disappear (`arm.L` is `armL`).
