import { lazy, memo, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react"
import modelNotice from "./assets/skeleton-license.txt?url&no-inline"
import { skeletonPlates } from "./skeleton-data"
import "./skeleton-atlas.css"

const SkeletonThree = lazy(() => import("./skeleton-three"))
const plates = new Map(skeletonPlates.map((plate) => [plate.id, plate]))
const catalog = new Map()
for (const plate of skeletonPlates) {
  for (const bone of plate.bones) {
    // Prefer a close-up when a bone is available in more than one view.
    if (!catalog.has(bone.id) || catalog.get(bone.id).plate === "body") {
      catalog.set(bone.id, { ...bone, plate: plate.id })
    }
  }
}
const index = new Map(skeletonPlates.map((plate) => [plate.id, []]))
for (const bone of catalog.values()) index.get(bone.plate).push(bone)

const MAX_ZOOM = 8
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const initialView = (plate) => ({ x: plate.viewBox[0], y: plate.viewBox[1], zoom: 1 })

function constrain(plate, view) {
  const [x, y, width, height] = plate.viewBox
  const w = width / view.zoom
  const h = height / view.zoom
  return {
    ...view,
    x: clamp(view.x, x - w * .3, x + width - w * .7),
    y: clamp(view.y, y - h * .3, y + height - h * .7),
  }
}

function localPoint(rect, width, height, point) {
  // Match the SVG's centered "meet" scaling, including any letterboxed space.
  const factor = Math.min(rect.width / width, rect.height / height)
  return {
    x: width / 2 + (point.x - rect.left - rect.width / 2) / factor,
    y: height / 2 + (point.y - rect.top - rect.height / 2) / factor,
  }
}

function gesture(points) {
  const [first, second] = points.values()
  if (!second) return { center: first, distance: 0 }
  return {
    center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    distance: Math.hypot(first.x - second.x, first.y - second.y),
  }
}

function boneAt(target) {
  return target.closest("[data-bone-id]")?.dataset.boneId ?? ""
}

export const SkeletonAtlas = memo(function SkeletonAtlas() {
  const [mode, setMode] = useState("2d")
  const [plateId, setPlateId] = useState(skeletonPlates[0].id)
  const plate = plates.get(plateId)
  const [view, setView] = useState(() => initialView(plate))
  const [hovered, setHovered] = useState("")
  const [selected, setSelected] = useState("")
  const [locate, setLocate] = useState(null)
  const [dragging, setDragging] = useState(false)
  const svg = useRef(null)
  const interaction = useRef({ points: new Map(), start: null, picked: "", moved: false })
  const active = catalog.get(hovered || selected)
  const [, , baseWidth, baseHeight] = plate.viewBox

  function moveView(from, to, factor) {
    const rect = svg.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    setView((current) => {
      const zoom = clamp(current.zoom * factor, 1, MAX_ZOOM)
      const source = localPoint(rect, baseWidth / current.zoom, baseHeight / current.zoom, from)
      const destination = localPoint(rect, baseWidth / zoom, baseHeight / zoom, to)
      return constrain(plate, { x: current.x + source.x - destination.x,
        y: current.y + source.y - destination.y, zoom })
    })
  }

  function centeredZoom(factor) {
    const rect = svg.current.getBoundingClientRect()
    const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    moveView(center, center, factor)
  }

  useEffect(() => {
    const element = svg.current
    if (!element) return
    function wheel(event) {
      event.preventDefault()
      const point = { x: event.clientX, y: event.clientY }
      const delta = event.deltaY * (event.deltaMode === 0 ? 1 : 16)
      moveView(point, point, Math.exp(-clamp(delta, -180, 180) * .003))
    }
    element.addEventListener("wheel", wheel, { passive: false })
    return () => element.removeEventListener("wheel", wheel)
  }, [mode, plate])

  useLayoutEffect(() => {
    if (!locate || mode !== "2d") return
    const element = svg.current
    const node = element.querySelector(`[data-bone-id="${CSS.escape(locate.id)}"]`)
    if (!node) return
    const box = node.getBBox()
    const svgMatrix = element.getScreenCTM()
    const nodeMatrix = node.getScreenCTM()
    if (!svgMatrix || !nodeMatrix) return
    const matrix = svgMatrix.inverse().multiply(nodeMatrix)
    const center = new DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(matrix)
    const zoom = plate.id === "body" ? 2 : 1.2
    setView(constrain(plate, { x: center.x - baseWidth / zoom / 2, y: center.y - baseHeight / zoom / 2, zoom }))
  }, [locate, mode, plate])

  function showMode(next) {
    if (next === mode) return
    interaction.current.points.clear()
    setDragging(false)
    setMode(next)
    setHovered("")
    setSelected("")
    setLocate(null)
  }

  function changePlate(id) {
    setPlateId(id)
    setHovered("")
    setSelected("")
    setLocate(null)
    setView(initialView(plates.get(id)))
  }

  function chooseBone(id) {
    setHovered("")
    setSelected(id)
    if (!id) {
      setLocate(null)
      return
    }
    const bone = catalog.get(id)
    if (mode === "2d" && bone.plate !== plate.id) {
      setPlateId(bone.plate)
      setView(initialView(plates.get(bone.plate)))
    }
    setLocate({ id })
  }

  function onPointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return
    const drag = interaction.current
    if (drag.points.size >= 2) return
    const point = { x: event.clientX, y: event.clientY }
    drag.points.set(event.pointerId, point)
    event.currentTarget.setPointerCapture(event.pointerId)
    if (drag.points.size === 1) {
      drag.start = point
      drag.picked = boneAt(event.target)
      drag.moved = false
    } else {
      drag.moved = true
      setHovered("")
      setDragging(true)
    }
  }

  function onPointerMove(event) {
    const drag = interaction.current
    if (!drag.points.has(event.pointerId)) {
      if (!drag.points.size && event.pointerType !== "touch") setHovered(boneAt(event.target))
      return
    }
    const point = { x: event.clientX, y: event.clientY }
    if (!drag.moved && Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < 4) return
    drag.moved = true
    setHovered("")
    setDragging(true)
    const before = gesture(drag.points)
    drag.points.set(event.pointerId, point)
    const after = gesture(drag.points)
    moveView(before.center, after.center, before.distance > 1 ? after.distance / before.distance : 1)
  }

  function endPointer(event) {
    const drag = interaction.current
    if (!drag.points.delete(event.pointerId)) return
    if (!drag.points.size) {
      if (!drag.moved && event.type === "pointerup") setSelected(drag.picked)
      setDragging(false)
    }
  }

  function onKeyDown(event) {
    const deltas = { ArrowLeft: [-32, 0], ArrowRight: [32, 0], ArrowUp: [0, -32], ArrowDown: [0, 32] }
    if (Object.hasOwn(deltas, event.key)) {
      const [x, y] = deltas[event.key]
      const rect = svg.current.getBoundingClientRect()
      const point = { x: rect.left, y: rect.top }
      moveView(point, { x: point.x + x, y: point.y + y }, 1)
    } else if (event.key === "+" || event.key === "=") centeredZoom(1.3)
    else if (event.key === "-") centeredZoom(1 / 1.3)
    else if (event.key === "0") setView(initialView(plate))
    else return
    event.preventDefault()
  }

  return (
    <section className="skeleton-atlas" id="skeleton-atlas" aria-labelledby="skeleton-title">
      <header className="skeleton-heading">
        <div>
          <h2 id="skeleton-title">人体骨骼图谱</h2>
          <p id="skeleton-instructions">
            {mode === "3d"
              ? "拖动旋转，右键拖动平移。滚轮或双指缩放，悬停或点按骨骼查看详情。"
              : "滚轮或双指缩放，拖动平移。悬停或点按骨骼查看详情。"}
            <span className="sr-only">聚焦图版后可用方向键{mode === "3d" ? "旋转" : "平移"}、加号和减号缩放、零键重置。</span>
          </p>
        </div>
        <div className="skeleton-controls">
          <div className="skeleton-modes" role="group" aria-label="图谱模式">
            <button type="button" aria-pressed={mode === "2d"} onClick={() => showMode("2d")}>二维图版</button>
            <button type="button" aria-pressed={mode === "3d"} onClick={() => showMode("3d")}>3D 骨架</button>
          </div>
          {mode === "2d" && <>
            <label>图版 <select value={plate.id} onChange={(event) => changePlate(event.target.value)}>
              {skeletonPlates.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
            </select></label>
            <div className="skeleton-zoom" role="group" aria-label="缩放控制">
              <button type="button" aria-label="缩小" disabled={view.zoom <= 1} onClick={() => centeredZoom(1 / 1.3)}>−</button>
              <output aria-label="缩放比例">{Math.round(view.zoom * 100)}%</output>
              <button type="button" aria-label="放大" disabled={view.zoom >= MAX_ZOOM} onClick={() => centeredZoom(1.3)}>+</button>
              <button type="button" onClick={() => setView(initialView(plate))}>重置</button>
            </div>
          </>}
        </div>
      </header>
      <div className="skeleton-workspace">
        <div className="skeleton-film">
          {mode === "3d" ? (
            <Suspense fallback={<div className="skeleton-image skeleton-three-loading" role="status">正在加载三维骨架…</div>}>
              <SkeletonThree activeId={active?.id} selectedId={selected} locate={locate}
                onHover={setHovered} onSelect={setSelected} onUse2D={() => showMode("2d")} />
            </Suspense>
          ) : (
          <svg ref={svg} className={dragging ? "skeleton-image is-dragging" : "skeleton-image"}
            role="img" aria-label={`${plate.label}骨骼 X 光风格示意图`} aria-describedby="skeleton-instructions"
            tabIndex={0} viewBox={`${view.x} ${view.y} ${baseWidth / view.zoom} ${baseHeight / view.zoom}`}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endPointer}
            onPointerCancel={endPointer} onLostPointerCapture={endPointer}
            onPointerLeave={() => setHovered("")} onKeyDown={onKeyDown}>
            <defs>
              <linearGradient id="skeleton-bone-density" x1="0" y1="0" x2="1" y2=".75">
                <stop offset="0" stopColor="#aecfdd" stopOpacity=".49" />
                <stop offset=".52" stopColor="#7fa6be" stopOpacity=".23" />
                <stop offset="1" stopColor="#c8e4ed" stopOpacity=".39" />
              </linearGradient>
            </defs>
            {plate.bones.map((bone) => (
              <g key={bone.id} data-bone-id={bone.id} data-highlighted={active?.id === bone.id}
                transform={bone.transform} className="skeleton-bone">
                {bone.paths.map((path, i) => (
                  <path key={i} d={path.d} transform={path.transform} vectorEffect="non-scaling-stroke" fillRule="evenodd" />
                ))}
              </g>
            ))}
            <g className="skeleton-guides" aria-hidden="true">
              {plate.guides?.map((path, i) => (
                <path key={i} d={path.d} transform={path.transform} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          </svg>
          )}
        </div>
        <div className="skeleton-details">
          <label className="skeleton-lookup">按名称定位 <select value={selected} onChange={(event) => chooseBone(event.target.value)}>
            <option value="">选择骨骼</option>
            {skeletonPlates.filter((item) => index.get(item.id).length > 0).map((item) => (
              <optgroup label={item.label} key={item.id}>
                {index.get(item.id).map((bone) => <option value={bone.id} key={bone.id}>{bone.name}</option>)}
              </optgroup>
            ))}
          </select></label>
          <div className="skeleton-description" aria-live={hovered ? "off" : "polite"}>
            {active ? <>
              <h3>{active.name}</h3>
              {active.en && <p className="skeleton-en">{active.en}</p>}
              <p>{active.description}</p>
            </> : <p>点击图版中的骨骼可固定简介。</p>}
          </div>
          <a className="skeleton-reference" href="https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system"
            target="_blank" rel="noreferrer">解剖参考 · OpenStax</a>
          {mode === "3d" && <a className="skeleton-reference" href={modelNotice}
            target="_blank" rel="noreferrer">3D 模型来源与许可</a>}
        </div>
      </div>
    </section>
  )
})
