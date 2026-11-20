import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { Box3, Group, Mesh, MeshStandardMaterial } from "three"
import { FBXLoader } from "three/addons/loaders/FBXLoader.js"
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js"
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js"

import { skeletonPlates } from "../src/skeleton-data.js"

const revision = "6c7f9016bd5899ac8edafd31b9900c151df42ed6"
const sha256 = "294a649765cd060a62a4095da52b9c8ef2d97769aa447e196448aa5f7d596dea"
const output = new URL("../src/assets/adult-skeleton.glb", import.meta.url)
const catalog = new Set(skeletonPlates.flatMap((plate) => plate.bones.map((bone) => bone.id)))
const ordinals = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth"]
const central = {
  c1: ["Atlas_(C1)"], c2: ["Axis_(C2)"], mandible: ["Mandible"],
  sphenoid: ["Sphenoid_bone"], ethmoid: ["Ethmoid_bone"], frontal: ["Frontal_bone"],
  occipital: ["Occipital_bone"], hyoid: ["Hyoid_bone"], vomer: ["Vomer"],
  sacrum: ["Sacrum"], coccyx: ["Coccyx"],
  sternum: ["Manubrium_of_sternum", "Body_of_sternum", "Xiphoid_process"],
}
const boneSuffix = new Set([
  "inferior-nasal-concha", "parietal", "temporal", "zygomatic", "lacrimal", "nasal", "palatine",
  "scaphoid", "lunate", "triquetrum", "pisiform", "trapezium", "trapezoid", "capitate", "hamate",
  "navicular", "cuboid", "medial-cuneiform", "intermediate-cuneiform", "lateral-cuneiform",
])

function namesFor(id) {
  if (central[id]) return central[id]
  if (/^[ctl]\d+$/.test(id)) return [`Vertebra_${id.toUpperCase()}`]
  const [, side, part] = /^(left|right)-(.+)$/.exec(id)
  const suffix = side[0]
  const numbered = /^(rib|metacarpal|metatarsal)-(\d+)$/.exec(part)
  if (numbered) {
    const [, kind, n] = numbered
    return [`${ordinals[n - 1]}_${kind}${kind === "rib" ? "" : "_bone"}${suffix}`]
  }
  const phalanx = /^(hand|foot)-(proximal|middle|distal)-phalanx-(\d)$/.exec(part)
  if (phalanx) {
    const [, limb, position, n] = phalanx
    const prefix = position[0].toUpperCase() + position.slice(1)
    return [`${prefix}_phalanx_of_${ordinals[n - 1].toLowerCase()}_finger_of_${limb}${suffix}`]
  }
  const stem = part[0].toUpperCase() + part.slice(1).replaceAll("-", "_")
  return [`${stem}${boneSuffix.has(part) ? "_bone" : ""}${suffix}`]
}

function meshGeometry(node) {
  const geometry = node.geometry.clone()
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== "position") geometry.deleteAttribute(name)
  }
  geometry.applyMatrix4(node.matrixWorld).scale(.01, .01, .01)
  const indexed = mergeVertices(geometry, .00001)
  geometry.dispose()
  // A reflected source object needs its winding reversed after baking its world transform.
  if (node.matrixWorld.determinant() < 0) {
    const indices = indexed.index.array
    for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
  }
  indexed.computeVertexNormals()
  return indexed
}

const [, , input] = process.argv
if (!input) throw new Error("Usage: node frontend/scripts/prepare-skeleton.mjs SkeletalSystem100.fbx")
const bytes = await readFile(input)
if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw new Error("Unexpected Z-Anatomy source checksum")
const source = new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "")
source.updateMatrixWorld(true)

const meshes = new Map()
source.traverse((node) => {
  if (!node.isMesh) return
  const previous = meshes.get(node.name)
  if (!previous || previous.geometry.attributes.position.count < node.geometry.attributes.position.count) {
    meshes.set(node.name, node)
  }
})
const expected = [...catalog].map((id) => ({ id, parts: namesFor(id) }))
const missing = expected.flatMap(({ id, parts }) => parts.filter((name) => !meshes.has(name)).map((name) => `${id}: ${name}`))
if (missing.length) throw new Error(`Missing anatomy meshes:\n${missing.join("\n")}`)
if (expected.length !== 206) throw new Error("Expected 206 bone definitions")

const skeleton = new Group()
skeleton.name = "Adult human skeleton"
skeleton.userData = { source: "Z-Anatomy, Gauthier Kervyn, Lluís Vinent Juanico and contributors", revision,
  license: "https://creativecommons.org/licenses/by-sa/4.0/" }
const material = new MeshStandardMaterial({ color: 0xa9c4d9 })
for (const { id, parts } of expected) {
  const geometries = parts.map((name) => meshGeometry(meshes.get(name)))
  const geometry = geometries.length > 1 ? mergeGeometries(geometries) : geometries[0]
  const bone = new Mesh(geometry, material)
  bone.name = id
  bone.userData = { boneId: id }
  skeleton.add(bone)
}
skeleton.position.y = -new Box3().setFromObject(skeleton).min.y

// GLTFExporter uses FileReader in the browser. Node supplies Blob.arrayBuffer instead.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend?.()
  }
}
const asset = await new GLTFExporter().parseAsync(skeleton, { binary: true })
await mkdir(new URL("../src/assets/", import.meta.url), { recursive: true })
await writeFile(output, new Uint8Array(asset))
console.log(`Wrote ${skeleton.children.length} bones (${(asset.byteLength / 2 ** 20).toFixed(2)} MiB).`)
