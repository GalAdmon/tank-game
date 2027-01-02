// The parts of the Babylon.js engine that the game uses, each from its own file. Importing them all from "./babylon.js" also
// brought virtual reality, visual editors, physics and a second graphics system: 6 MB of code that every phone had to download and read.
// Something new from the engine? Add its line here. If the console then says that something "needs to be imported before", add that file too.
export { Axis } from "@babylonjs/core/Maths/math.axis.js";
export { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
export { Matrix, Quaternion, Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector.js";
export { Scalar } from "@babylonjs/core/Maths/math.scalar.js";
export { Constants } from "@babylonjs/core/Engines/constants.js";
export { Engine } from "@babylonjs/core/Engines/engine.js";
export { Scene } from "@babylonjs/core/scene.js";
export { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation.js";
export { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera.js";
export { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
export { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
export { PointLight } from "@babylonjs/core/Lights/pointLight.js";
export { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
export { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
export { Mesh } from "@babylonjs/core/Meshes/mesh.js";
export { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
export { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
export { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
export { DracoDecoder } from "@babylonjs/core/Meshes/Compression/dracoDecoder.js";
export { Bone } from "@babylonjs/core/Bones/bone.js";
export { Skeleton } from "@babylonjs/core/Bones/skeleton.js";
export { BakedVertexAnimationManager } from "@babylonjs/core/BakedVertexAnimation/bakedVertexAnimationManager.js";
export { Effect } from "@babylonjs/core/Materials/effect.js";
export { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration.js";
export { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
export { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
export { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
export { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
export { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
export { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
export { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
export { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture.js";
export { PostProcess } from "@babylonjs/core/PostProcesses/postProcess.js";
export { ParticleSystem } from "@babylonjs/core/Particles/particleSystem.js";
export { ThinParticleSystem } from "@babylonjs/core/Particles/thinParticleSystem.js";
export { SceneLoader } from "@babylonjs/core/Loading/sceneLoader.js";

// What these add to the engine without a name of their own
export { Ray } from "@babylonjs/core/Culling/ray.js";                 // picking and scene.createPickingRay
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js";
import "@babylonjs/core/Particles/particleSystemComponent.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import "@babylonjs/core/Meshes/instancedMesh.js";
import "@babylonjs/core/Animations/animatable.js";                    // the soldiers' movements

// Models: only glTF 2, with what our files use
import "@babylonjs/loaders/glTF/2.0/glTFLoader.js";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_draco_mesh_compression.js";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization.js";
import "@babylonjs/loaders/glTF/2.0/Extensions/EXT_texture_webp.js";
