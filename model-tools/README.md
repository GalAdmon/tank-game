How tank-web.glb was made (needs Node + npm i @gltf-transform/cli@4 @gltf-transform/extensions@4):

    node split-wheels.mjs ../merkava_mk.4m.glb split.glb
    npx gltf-transform optimize split.glb ../tank-web.glb --compress draco --texture-compress webp --texture-size 2048 --simplify-ratio 0.5 --simplify-error 0.0005 --join false --instance false --flatten false
