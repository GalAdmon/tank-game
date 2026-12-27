How tank-web.glb was made (needs Node + npm i @gltf-transform/cli@4 @gltf-transform/extensions@4):

    node split-wheels.mjs ../merkava_mk.4m.glb split.glb
    npx gltf-transform optimize split.glb tank-split.glb --compress draco --texture-compress webp --texture-size 2048 --simplify-ratio 0.5 --simplify-error 0.0005 --join false --instance false --flatten false

Then, from tank-split.glb, the two models the game loads: painted, and a lighter one for phones (also needs `meshoptimizer draco3dgltf sharp @gltf-transform/core @gltf-transform/functions`):

    node tank-lite.mjs tank-split.glb ../public/tank-web.glb ../public/tank-lite.glb

tank-split.glb is public/tank-web.glb as it was up to commit a569fb2.
