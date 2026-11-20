import { useEffect, useRef, useState } from "react"
import {
  Box3, Color, DirectionalLight, HemisphereLight, MathUtils, MeshStandardMaterial,
  PerspectiveCamera, Raycaster, Scene, Spherical, Sphere, Vector2, Vector3, WebGLRenderer,
} from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import modelUrl from "./assets/adult-skeleton.glb?url"

const FRONT = new Vector3(0, 0, 1)

function disposeGeometries(root) {
  const geometries = new Set()
  root.traverse((node) => { if (node.isMesh) geometries.add(node.geometry) })
  for (const geometry of geometries) geometry.dispose()
}

export default function SkeletonThree({ activeId, selectedId, locate, onHover, onSelect, onUse2D }) {
  const mount = useRef(null)
  const sceneApi = useRef(null)
  const [status, setStatus] = useState("loading")
  const [isolated, setIsolated] = useState(false)

  useEffect(() => {
    const host = mount.current
    let renderer
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" })
    } catch {
      setStatus("unavailable")
      return
    }
    const canvas = renderer.domElement
    canvas.className = "skeleton-three-canvas"
    canvas.tabIndex = 0
    canvas.setAttribute("role", "img")
    canvas.setAttribute("aria-label", "可旋转的人体 3D 骨架")
    canvas.setAttribute("aria-describedby", "skeleton-instructions")
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    host.append(canvas)

    const scene = new Scene()
    const light = new DirectionalLight(0xdff4ff, 2.8)
    light.position.set(2, 3, 4)
    const rim = new DirectionalLight(0x8ec8ee, 1.7)
    rim.position.set(-3, 1, -4)
    scene.add(light, rim, new HemisphereLight(0xe8f6ff, 0x576676, 2.1))
    const camera = new PerspectiveCamera(38, 1, .0002, 25)
    camera.position.set(0, .85, 3)
    const controls = new OrbitControls(camera, canvas)
    controls.target.set(0, .85, 0)
    controls.minDistance = .002
    controls.maxDistance = 9

    const original = new MeshStandardMaterial({ color: new Color("#9fb9c9"), roughness: .69 })
    const highlight = new MeshStandardMaterial({ color: new Color("#acf1ff"), emissive: 0x246884, emissiveIntensity: .55, roughness: .55 })
    const bones = new Map()
    const targets = []
    let model
    let cancelled = false
    let contextAvailable = true
    let request = 0
    let pointer = null
    let currentHighlight = ""

    function render() {
      if (request || cancelled || !contextAvailable) return
      request = requestAnimationFrame(() => {
        request = 0
        if (contextAvailable) renderer.render(scene, camera)
      })
    }

    function focus(id = "", front = false) {
      const meshes = bones.get(id)
      if (!model || (id && !meshes)) return
      const box = new Box3()
      if (meshes) meshes.forEach((mesh) => box.expandByObject(mesh))
      else box.setFromObject(model)
      const sphere = box.getBoundingSphere(new Sphere())
      const vertical = MathUtils.degToRad(camera.fov / 2)
      const angle = Math.min(vertical, Math.atan(Math.tan(vertical) * camera.aspect))
      const range = Math.max(.003, sphere.radius) / Math.sin(angle) * (id ? 1.5 : 1.04)
      const direction = front ? FRONT : camera.position.clone().sub(controls.target).normalize()
      controls.target.copy(sphere.center)
      camera.position.copy(sphere.center).addScaledVector(direction, range)
      controls.update()
      render()
    }

    function zoom(factor) {
      const offset = camera.position.clone().sub(controls.target)
      const distance = MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance)
      camera.position.copy(controls.target).add(offset.setLength(distance))
      controls.update()
      render()
    }

    function resize() {
      if (!host.clientWidth || !host.clientHeight) return
      camera.aspect = host.clientWidth / host.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(host.clientWidth, host.clientHeight, false)
      render()
    }

    const ray = new Raycaster()
    function pick(event) {
      const rect = canvas.getBoundingClientRect()
      const x = (event.clientX - rect.left) / rect.width * 2 - 1
      const y = 1 - (event.clientY - rect.top) / rect.height * 2
      ray.setFromCamera(new Vector2(x, y), camera)
      return ray.intersectObjects(targets, false)
        .find((hit) => hit.object.visible)?.object.userData.boneId ?? ""
    }

    function down(event) {
      if (pointer) pointer.dragged = true
      else if (event.button === 0) pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false }
      onHover("")
    }

    function move(event) {
      if (pointer?.id === event.pointerId) {
        if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) >= 5) pointer.dragged = true
      } else if (!event.buttons && event.pointerType !== "touch") onHover(pick(event))
    }

    function up(event) {
      if (pointer?.id !== event.pointerId) return
      if (!pointer.dragged && event.type === "pointerup") onSelect(pick(event))
      pointer = null
    }

    function leave() { onHover("") }
    function contextLost(event) {
      event.preventDefault()
      contextAvailable = false
      onHover("")
      setStatus("unavailable")
    }

    function keys(event) {
      const deltas = { ArrowLeft: [-.18, 0], ArrowRight: [.18, 0], ArrowUp: [0, -.18], ArrowDown: [0, .18] }
      if (Object.hasOwn(deltas, event.key)) {
        const [theta, phi] = deltas[event.key]
        const offset = camera.position.clone().sub(controls.target)
        const orbit = new Spherical().setFromVector3(offset)
        orbit.theta += theta
        orbit.phi += phi
        camera.position.copy(controls.target).add(offset.setFromSpherical(orbit.makeSafe()))
        controls.update()
        render()
      } else if (event.key === "+" || event.key === "=") zoom(.79)
      else if (event.key === "-") zoom(1.27)
      else if (event.key === "0") focus("", true)
      else return
      event.preventDefault()
    }

    const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up,
      lostpointercapture: up, pointerleave: leave, wheel: leave, keydown: keys, webglcontextlost: contextLost }
    for (const [name, handler] of Object.entries(events)) canvas.addEventListener(name, handler)
    controls.addEventListener("change", render)
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()

    new GLTFLoader().loadAsync(modelUrl).then(({ scene: source }) => {
      const sourceMaterials = new Set()
      source.traverse((node) => {
        if (!node.isMesh) return
        for (const material of [node.material].flat()) sourceMaterials.add(material)
        if (!cancelled && contextAvailable) {
          node.material = original
          const id = node.userData.boneId
          if (id) {
            if (!bones.has(id)) bones.set(id, [])
            bones.get(id).push(node)
            targets.push(node)
          }
        }
      })
      for (const material of sourceMaterials) material.dispose()
      if (cancelled || !contextAvailable) {
        disposeGeometries(source)
        return
      }
      model = source
      scene.add(model)
      model.updateMatrixWorld(true)
      focus("", true)
      setStatus("ready")
    }).catch(() => { if (!cancelled) setStatus("failed") })

    sceneApi.current = {
      focus, zoom,
      highlight(id) {
        for (const mesh of bones.get(currentHighlight) ?? []) mesh.material = original
        for (const mesh of bones.get(id) ?? []) mesh.material = highlight
        currentHighlight = id
        render()
      },
      isolate(id) {
        for (const mesh of targets) mesh.visible = !id || mesh.userData.boneId === id
        render()
      },
    }

    return () => {
      cancelled = true
      sceneApi.current = null
      cancelAnimationFrame(request)
      observer.disconnect()
      for (const [name, handler] of Object.entries(events)) canvas.removeEventListener(name, handler)
      controls.dispose()
      if (model) disposeGeometries(model)
      original.dispose()
      highlight.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
  }, [onHover, onSelect])

  useEffect(() => { if (status === "ready") sceneApi.current.highlight(activeId) }, [activeId, status])
  useEffect(() => {
    if (!selectedId) setIsolated(false)
    if (status === "ready") sceneApi.current.isolate(isolated ? selectedId : "")
  }, [isolated, selectedId, status])
  useEffect(() => { if (locate && status === "ready") sceneApi.current.focus(locate.id) }, [locate, status])

  return (
    <div className="skeleton-three">
      <div ref={mount} className="skeleton-three-view skeleton-image" />
      {status === "ready" ? <div className="skeleton-three-controls" role="group" aria-label="三维查看控制">
        <button type="button" aria-label="放大" onClick={() => sceneApi.current.zoom(.79)}>+</button>
        <button type="button" aria-label="缩小" onClick={() => sceneApi.current.zoom(1.27)}>−</button>
        <button type="button" disabled={!selectedId} aria-pressed={isolated && !!selectedId} onClick={() => {
          if (!isolated) sceneApi.current.focus(selectedId)
          setIsolated(!isolated)
        }}>单看所选骨骼</button>
        <button type="button" onClick={() => { setIsolated(false); sceneApi.current.focus("", true) }}>重置视角</button>
      </div> : <div className="skeleton-three-status" role="status">
        {status === "loading" ? "正在加载三维骨架…" : <>
          <p>{status === "unavailable" ? "当前浏览器无法使用三维渲染。" : "三维骨架加载失败。"}</p>
          <button type="button" onClick={onUse2D}>返回二维图版</button>
        </>}
      </div>}
    </div>
  )
}
