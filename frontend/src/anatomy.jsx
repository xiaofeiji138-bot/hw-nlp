import { useRef } from "react"

const spinePaths = [
  "M25 4c4 0 7 3 7 7l-3 7 6 4-1 7c-6 2-15 1-21-4l2-6 8-2-2-8Z",
  "M13 34c5 4 13 5 20 3l4 7-1 8c-9 4-18 2-26-4l-5-2 2-6 7 1Z",
  "M12 57c7 4 17 6 25 2l4 7-1 9c-10 5-19 4-29-1l-7-3 2-7 7 1Z",
  "M11 83c8 4 20 4 30 0l5 9-2 10c-10 7-23 7-34 2l-7-4 2-8 7 1Z",
  "M12 113c10 3 23 2 33-3l4 7-4 9-15 16-11-2-8-13-6-6Z",
]

function Spine({ className, drawing = false }) {
  return (
    <svg className={className} viewBox="0 0 52 148" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round">
        {spinePaths.map((path, index) => (
          <path key={path} d={path} pathLength={drawing ? 1 : undefined}
            className={drawing ? "bone-stroke" : undefined} style={{ "--stroke-order": index }} />
        ))}
      </g>
    </svg>
  )
}

export { AtlasBackground } from "./background"

export function AnatomyMark() {
  return <Spine className="nav-spine" />
}

export function BoneLoading({ message }) {
  return (
    <div className="loading-row flex items-center gap-4" role="status">
      <Spine className="loading-spine" drawing />
      <div className="loading-copy">
        <span>{message}</span>
        <span className="loading-track" aria-hidden="true"><i /></span>
      </div>
    </div>
  )
}

const rounded = (x, y, w, h, r = 9) =>
  `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} -${r} ${r}h-${w - 2 * r}q-${r} 0 -${r} -${r}v-${h - 2 * r}q0 -${r} ${r} -${r}Z`
const lamina = (y) => `M302 ${y + 14}L344 ${y + 24}L360 ${y + 42}L344 ${y + 60}L302 ${y + 56}Z`
const disc = (y) => `M166 ${y}C200 ${y - 6} 238 ${y - 6} 272 ${y}C238 ${y + 6} 200 ${y + 6} 166 ${y}Z`

// Coordinates share one 480 × 520 view box so every layer can be stacked and offset independently.
export const plates = [
  {
    id: "knee",
    title: "膝关节 · 冠状面",
    note: "负重区与关节间隙",
    target: [204, 279],
    orient: ["内侧", "外侧"],
    contour: [
      "M150 30C160 140 148 210 140 262C132 312 150 372 160 490",
      "M330 30C322 140 336 210 344 262C352 312 330 372 318 490",
    ],
    sections: ["M84 279H396", "M240 30V490"],
    bones: [
      "M206 30C209 104 207 150 200 184",
      "M274 30C271 104 273 150 282 184",
      "M200 184C178 206 170 238 184 258C198 276 224 274 240 262C256 274 284 276 298 258C312 238 304 206 282 184",
      "M226 258C232 244 248 244 254 258",
      "M180 288C204 281 278 281 302 288",
      "M180 288C176 304 186 318 200 326C208 350 210 420 208 490",
      "M302 288C306 304 296 318 282 326C274 350 272 420 274 490",
      "M228 286L235 276L241 285L246 277L252 286",
      "M300 330C310 322 324 330 321 344C318 354 312 358 312 370L313 490",
      "M298 348C301 380 300 430 300 490",
    ],
    details: [
      "M214 208A26 32 0 1 0 266 208A26 32 0 1 0 214 208",
      "M184 276C200 270 220 272 234 279",
      "M246 279C260 272 280 270 296 276",
      "M214 200C218 226 214 246 206 262",
      "M266 200C262 226 266 246 274 262",
    ],
    fill: "hatch",
    filled: [
      "M200 184C178 206 170 238 184 258C198 276 224 274 240 262C256 274 284 276 298 258C312 238 304 206 282 184Z",
      "M180 288C204 281 278 281 302 288C306 304 296 318 282 326H200C186 318 176 304 180 288Z",
    ],
    callouts: [
      { d: "M204 279L168 330H84", x: 84, y: 322, text: "内侧关节间隙" },
      { d: "M266 204L350 150H396", x: 396, y: 142, text: "股骨髁剖面", end: true },
    ],
    dims: ["M360 262V290M354 262H366M354 290H366"],
  },
  {
    id: "meniscus",
    title: "胫骨平台 · 轴位",
    note: "半月板在平片上不显影",
    target: [160, 268],
    orient: ["内侧", "外侧"],
    scan: true,
    contour: [
      "M84 132V110H108", "M372 110H396V132", "M396 388V410H372", "M108 410H84V388",
    ],
    sections: ["M148 268V432", "M332 268V432"],
    bones: [
      "M120 260C120 190 180 160 240 174C300 160 360 190 360 260C360 320 300 340 240 328C180 340 120 320 120 260Z",
      "M226 212C190 196 148 218 148 260C148 302 190 320 226 306",
      "M218 230C194 222 172 238 172 260C172 282 194 296 218 290",
      "M254 214C292 198 332 222 332 260C332 298 292 320 254 304",
      "M262 232C286 224 308 240 308 260C308 280 286 294 262 288",
      "M226 330C232 344 248 344 254 330",
      "M150 438C190 430 290 430 330 438",
      "M150 458C190 452 290 452 330 458",
    ],
    details: [
      "M233 236A7 7 0 1 0 247 236A7 7 0 1 0 233 236",
      "M233 290A7 7 0 1 0 247 290A7 7 0 1 0 233 290",
    ],
    fill: "hatch",
    filled: [
      "M226 212C190 196 148 218 148 260C148 302 190 320 226 306L218 290C194 296 172 282 172 260C172 238 194 222 218 230Z",
      "M254 214C292 198 332 222 332 260C332 298 292 320 254 304L262 288C286 294 308 280 308 260C308 240 286 224 262 232Z",
    ],
    callouts: [
      { d: "M160 268L118 96H84", x: 84, y: 88, text: "半月板 · 平片不显影" },
      { d: "M322 446L346 436H470", x: 470, y: 430, text: "平片可见关节间隙", end: true },
    ],
    dims: ["M150 470V478M330 470V478M150 474H330"],
  },
  {
    id: "density",
    title: "股骨近端 · DXA 测量区",
    note: "骨密度常测髋部与腰椎",
    target: [233, 199],
    orient: ["内侧", "外侧"],
    contour: [
      "M96 120C130 84 200 76 246 102C268 116 266 136 250 146",
      "M138 156C150 118 200 108 236 128",
    ],
    sections: ["M150 128H350V320H150Z"],
    bones: [
      "M146 186A44 44 0 1 0 234 186A44 44 0 1 0 146 186",
      "M222 156C248 164 270 180 292 190",
      "M292 190C308 168 336 172 340 198C342 222 328 238 320 252",
      "M320 252C314 320 312 400 314 490",
      "M212 224C238 232 254 246 266 264",
      "M266 264C254 280 260 298 274 294",
      "M274 294C270 370 268 430 270 490",
    ],
    details: [
      "M170 160C200 170 236 196 256 230",
      "M176 214C210 200 250 194 300 200",
      "M292 196C286 230 278 256 270 276",
    ],
    fill: "dots",
    filled: [
      "M146 186A44 44 0 1 0 234 186A44 44 0 1 0 146 186Z",
      "M222 156C248 164 270 180 292 190C308 168 336 172 340 198C342 222 328 238 320 252L266 264C254 246 238 232 212 224Z",
    ],
    callouts: [
      { d: "M240 222L214 368H96", x: 96, y: 360, text: "股骨颈测量区" },
      { d: "M332 196L380 150H404", x: 404, y: 142, text: "大转子", end: true },
    ],
    dims: ["M220 176L258 190L246 222L208 208Z", "M336 470H412M336 464V476M412 464V476"],
  },
  {
    id: "spine",
    title: "腰椎 · 矢状面",
    note: "椎间盘突出与神经根",
    target: [286, 255],
    orient: ["前", "后"],
    contour: ["M280 34V490", "M296 34V490"],
    sections: ["M84 253H396"],
    bones: [
      rounded(166, 60, 104, 80),
      rounded(164, 162, 108, 80),
      rounded(162, 264, 112, 80),
      "M160 366H276L262 470C240 490 196 490 176 470Z",
      lamina(60),
      lamina(162),
      lamina(264),
    ],
    details: [
      disc(151),
      disc(355),
      "M166 253C200 246 238 246 270 248C288 248 298 256 292 263C282 266 270 261 238 259C204 258 186 257 166 253Z",
      "M292 262C312 296 326 350 352 430",
    ],
    fill: "hatch",
    filled: [rounded(164, 162, 108, 80), rounded(162, 264, 112, 80)],
    callouts: [
      { d: "M292 255H364", x: 370, y: 259, text: "L4/5 椎间盘突出" },
      { d: "M340 400L384 432H404", x: 404, y: 452, text: "受压神经根", end: true },
    ],
    dims: ["M130 162V242M124 162H136M124 242H136", "M130 264V344M124 264H136M124 344H136"],
  },
]

const ticks = Array.from({ length: 13 }, (_, index) => index * 40)

function drawn(paths, offset, className = "draw") {
  return paths.map((d, index) => (
    <path key={`${offset}-${index}`} d={d} pathLength="1" className={className}
      style={{ "--i": offset + index }} />
  ))
}

export function AtlasBoard({ active }) {
  const board = useRef(null)
  const plate = plates.find((item) => item.id === active) ?? plates[0]
  const number = String(plates.indexOf(plate) + 1).padStart(2, "0")
  const [x, y] = plate.target
  const pieces = plate.bones.length + plate.details.length

  function follow(event) {
    const node = board.current
    if (event.pointerType !== "mouse" || document.documentElement.dataset.motion === "paused"
      || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const box = node.getBoundingClientRect()
    node.style.setProperty("--px", ((event.clientX - box.left) / box.width - .5).toFixed(3))
    node.style.setProperty("--py", ((event.clientY - box.top) / box.height - .5).toFixed(3))
  }

  function settle() {
    board.current.style.removeProperty("--px")
    board.current.style.removeProperty("--py")
  }

  return (
    <aside className="atlas-board" aria-label="引用说明" data-plate={plate.id} ref={board}
      onPointerMove={follow} onPointerLeave={settle}>
      <div className="plate-head">
        <span className="plate-index">图版 {number} / 0{plates.length}</span>
        <span className="plate-title">{plate.title}</span>
        <span className="plate-tag">示意 · 非诊断</span>
      </div>

      <div className="plate-stage" aria-hidden="true">
        <svg className="plate-layer plate-grid" viewBox="0 0 480 520" fill="none">
          <defs>
            <pattern id="plate-dots" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="8" cy="8" r=".9" fill="currentColor" />
            </pattern>
          </defs>
          <rect className="plate-dots" width="480" height="520" fill="url(#plate-dots)" />
          <path className="plate-gridlines" stroke="currentColor"
            d={ticks.map((tick) => `M${tick} 0V520M0 ${tick}H480`).join("")} />
          <g className="plate-focus" style={{ transform: `translate(${x}px, ${y}px)` }} stroke="currentColor">
            <path className="plate-axis" d="M-520 0H520M0 -540V540" strokeDasharray="2 6" />
            <g className="plate-rings">
              <circle r="62" />
              <circle r="92" strokeDasharray="3 5" />
              <circle className="plate-orbit" r="132" strokeDasharray="1 9" />
            </g>
          </g>
        </svg>

        <svg className="plate-layer plate-contour" viewBox="0 0 480 520" fill="none" key={`contour-${plate.id}`}>
          <g className="plate-sway" stroke="currentColor">
            {plate.contour.map((d) => <path key={d} d={d} className="plate-soft" />)}
            {plate.sections.map((d) => <path key={d} d={d} className="plate-section-line" />)}
          </g>
          <g className="plate-orient">
            <text x="92" y="508">{plate.orient[0]}</text>
            <text x="388" y="508" textAnchor="end">{plate.orient[1]}</text>
          </g>
        </svg>

        <svg className="plate-layer plate-figure" viewBox="0 0 480 520" fill="none" key={`figure-${plate.id}`}>
          <defs>
            <pattern id="plate-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <path d="M0 0V7" stroke="currentColor" strokeWidth="1" />
            </pattern>
            <pattern id="plate-stipple" width="6" height="6" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r=".8" fill="currentColor" />
              <circle cx="4.5" cy="4.5" r=".55" fill="currentColor" />
            </pattern>
          </defs>
          <g className="plate-fill">
            {plate.filled.map((d) => (
              <path key={d} d={d} fill={plate.fill === "dots" ? "url(#plate-stipple)" : "url(#plate-hatch)"} />
            ))}
          </g>
          <g className="plate-bones" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
            {drawn(plate.bones, 0)}
          </g>
          <g className="plate-details" stroke="currentColor" strokeLinecap="round">
            {drawn(plate.details, plate.bones.length)}
          </g>
        </svg>

        <svg className="plate-layer plate-marks" viewBox="0 0 480 520" fill="none" key={`marks-${plate.id}`}>
          {plate.scan && <path className="plate-scan" d="M84 0H396" stroke="currentColor" />}
          <g stroke="currentColor" strokeLinecap="round">
            {drawn(plate.dims, pieces, "draw plate-dimension")}
            {drawn(plate.callouts.map((item) => item.d), pieces + plate.dims.length, "draw plate-leader")}
          </g>
          {plate.callouts.map((item) => (
            <text key={item.text} className="plate-label" x={item.x} y={item.y}
              textAnchor={item.end ? "end" : "start"}>{item.text}</text>
          ))}
          <g className="plate-crosshair" style={{ transform: `translate(${x}px, ${y}px)` }} stroke="currentColor">
            <path d="M-22 0H-7M7 0H22M0 -22V-7M0 7V22" />
            <circle r="4" />
          </g>
        </svg>

        <span className="plate-corner top-left" /><span className="plate-corner top-right" />
        <span className="plate-corner bottom-left" /><span className="plate-corner bottom-right" />
      </div>

      <div className="plate-foot">
        <ol className="plate-legend" aria-label="示意图版">
          {plates.map((item, index) => (
            <li key={item.id} className={item.id === plate.id ? "is-current" : undefined}
              aria-current={item.id === plate.id ? "true" : undefined}>
              <span>0{index + 1}</span>{item.note}
            </li>
          ))}
        </ol>
        <div className="plate-caption">
          <h2>参考来源</h2>
          <p>提问后，正文脚注会指向对应的来源与证据摘录。</p>
        </div>
      </div>
    </aside>
  )
}
