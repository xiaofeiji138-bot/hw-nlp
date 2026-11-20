import { useEffect, useRef, useState } from "react"

function isDarkTheme() {
  return document.documentElement.dataset.theme === "dark"
}

function isMotionStopped() {
  return (
    document.documentElement.dataset.motion === "paused"
    || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  )
}

// Deterministic pseudo-random generator so the trabecular bone field stays consistent across renders.
function mulberry32(seed) {
  let state = seed >>> 0
  return () => {
    state |= 0
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ANATOMY_LABELS = ["C7", "T4", "T12", "L4", "S1", "AP", "LAT", "DXA", "37°", "1:1"]

function buildTrabecularField(width, height) {
  const rand = mulberry32(20601)
  const nodes = []
  const count = width < 720 ? 34 : width < 1180 ? 58 : 82

  for (let index = 0; index < count; index++) {
    // Bias nodes toward the visual margins & diagonal corners so the center reading area stays serene.
    let nx = rand()
    let ny = rand()
    if (index % 4 !== 0) {
      const edgeBand = rand()
      if (edgeBand < 0.38) {
        nx = rand() * 0.23
      } else if (edgeBand < 0.76) {
        nx = 0.77 + rand() * 0.23
      } else {
        nx = 0.2 + rand() * 0.6
        ny = rand() < 0.5 ? rand() * 0.22 : 0.78 + rand() * 0.22
      }
    }

    const major = rand() < 0.22
    nodes.push({
      bx: nx * width,
      by: ny * height,
      x: nx * width,
      y: ny * height,
      ampX: 5 + rand() * 14,
      ampY: 5 + rand() * 14,
      freqX: 0.22 + rand() * 0.35,
      freqY: 0.18 + rand() * 0.32,
      phase: rand() * Math.PI * 2,
      radius: major ? 2.4 + rand() * 1.4 : 1.1 + rand() * 1.1,
      major,
      depth: 0.35 + rand() * 0.85,
      label: major && index % 3 === 0 ? ANATOMY_LABELS[index % ANATOMY_LABELS.length] : null,
    })
  }

  // Connect nearby nodes into organic Wolff's Law trabecular struts.
  const maxDist = Math.min(width, height) * (width < 720 ? 0.28 : 0.23)
  const edges = []
  for (let i = 0; i < nodes.length; i++) {
    let links = 0
    for (let j = i + 1; j < nodes.length && links < 3; j++) {
      const dx = nodes[j].bx - nodes[i].bx
      const dy = nodes[j].by - nodes[i].by
      const dist = Math.hypot(dx, dy)
      if (dist > 38 && dist < maxDist) {
        // Gentle curvature perpendicular to the strut mimics curved bone trabeculae.
        const curve = (rand() - 0.5) * 0.28
        edges.push({ a: i, b: j, baseDist: dist, curve })
        links++
      }
    }
  }

  // Long sweeping stress-trajectory arcs (inspired by femoral neck & spinal load lines).
  const trajectories = [
    { x0: -0.04, y0: 0.18, cx: 0.16, cy: 0.38, x1: 0.08, y1: 0.88, phase: 0.2 },
    { x0: -0.02, y0: 0.30, cx: 0.22, cy: 0.50, x1: 0.13, y1: 0.96, phase: 1.4 },
    { x0: 1.04, y0: 0.08, cx: 0.84, cy: 0.34, x1: 0.94, y1: 0.78, phase: 2.3 },
    { x0: 1.02, y0: 0.24, cx: 0.78, cy: 0.54, x1: 0.89, y1: 0.98, phase: 3.7 },
    { x0: 0.12, y0: -0.04, cx: 0.48, cy: 0.14, x1: 0.92, y1: 0.04, phase: 4.5 },
  ]

  return { nodes, edges, trajectories }
}

const GONIOMETER_TICKS = Array.from({ length: 37 }, (_, i) => i * 5) // 0° to 180° every 5°

export function AtlasBackground() {
  const backdropRef = useRef(null)
  const canvasRef = useRef(null)
  const [scrollPct, setScrollPct] = useState(0)

  useEffect(() => {
    const backdrop = backdropRef.current
    const canvas = canvasRef.current
    if (!backdrop || !canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let field = buildTrabecularField(width, height)
    let rafId = 0
    let stopped = isMotionStopped()
    let dark = isDarkTheme()
    let elapsed = 0
    let lastTimestamp = 0

    const pointer = {
      tx: width * 0.72,
      ty: height * 0.34,
      x: width * 0.72,
      y: height * 0.34,
      active: false,
      alpha: 0,
    }

    const ripples = []

    function syncSize() {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      field = buildTrabecularField(width, height)
      renderFrame(elapsed)
    }

    function updateScroll() {
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable))
      backdrop.style.setProperty("--scroll", ratio.toFixed(4))
      setScrollPct(Math.round(ratio * 100))
      if (stopped) renderFrame(elapsed)
    }

    function onPointerMove(event) {
      if (event.pointerType === "touch") return
      pointer.tx = event.clientX
      pointer.ty = event.clientY
      pointer.active = true
      if (!stopped) {
        backdrop.style.setProperty("--mx", `${event.clientX.toFixed(1)}px`)
        backdrop.style.setProperty("--my", `${event.clientY.toFixed(1)}px`)
        backdrop.style.setProperty("--mx-norm", ((event.clientX / Math.max(1, width)) - 0.5).toFixed(3))
        backdrop.style.setProperty("--my-norm", ((event.clientY / Math.max(1, height)) - 0.5).toFixed(3))
        backdrop.dataset.pointer = "on"
      }
    }

    function onPointerLeave() {
      pointer.active = false
      backdrop.dataset.pointer = "off"
    }

    function onPointerDown(event) {
      if (stopped || event.button !== 0) return
      ripples.push({
        x: event.clientX,
        y: event.clientY,
        born: elapsed,
        duration: 1.45,
        maxR: 135,
      })
      if (ripples.length > 5) ripples.shift()
    }

    function renderFrame(time) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const scrollShift = Math.min(window.scrollY || 0, 2400) * 0.055
      const rgbPrimary = dark ? "165, 209, 218" : "44, 110, 127"
      const rgbAccent = dark ? "250, 201, 145" : "133, 70, 23"
      const loupeRadius = dark ? 290 : 250

      // 1. Principal biomechanical stress-trajectory arcs (Wolff's Law curves)
      ctx.save()
      for (let idx = 0; idx < field.trajectories.length; idx++) {
        const arc = field.trajectories[idx]
        const wave = Math.sin(time * 0.25 + arc.phase) * 14
        const x0 = arc.x0 * width
        const y0 = arc.y0 * height - scrollShift * 0.4
        const cx = arc.cx * width + wave
        const cy = arc.cy * height - scrollShift * 0.65
        const x1 = arc.x1 * width
        const y1 = arc.y1 * height - scrollShift * 0.5

        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.quadraticCurveTo(cx, cy, x1, y1)
        ctx.strokeStyle = `rgba(${rgbPrimary}, ${dark ? 0.085 : 0.075})`
        ctx.lineWidth = 1
        ctx.setLineDash(idx % 2 === 0 ? [5, 7] : [])
        ctx.stroke()
      }
      ctx.setLineDash([])
      ctx.restore()

      // 2. Update trabecular node positions with gentle breathing oscillation & parallax
      const nodes = field.nodes
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]
        const ox = Math.sin(time * n.freqX + n.phase) * n.ampX
        const oy = Math.cos(time * n.freqY + n.phase * 1.3) * n.ampY
        n.x = n.bx + ox
        n.y = ((n.by + oy - scrollShift * n.depth) % (height + 80) + (height + 80)) % (height + 80) - 40
      }

      // 3. Draw curved trabecular bone struts
      for (let i = 0; i < field.edges.length; i++) {
        const edge = field.edges[i]
        const a = nodes[edge.a]
        const b = nodes[edge.b]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dist = Math.hypot(dx, dy)
        if (dist > edge.baseDist * 1.65) continue

        const mx = (a.x + b.x) * 0.5 - dy * edge.curve
        const my = (a.y + b.y) * 0.5 + dx * edge.curve

        let boost = 0
        if (pointer.alpha > 0.01) {
          const pd = Math.hypot(mx - pointer.x, my - pointer.y)
          if (pd < loupeRadius) {
            boost = (1 - pd / loupeRadius) * pointer.alpha
          }
        }

        const baseAlpha = dark ? 0.08 : 0.075
        const alpha = baseAlpha + boost * (dark ? 0.34 : 0.25)

        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.quadraticCurveTo(mx, my, b.x, b.y)
        ctx.strokeStyle = `rgba(${rgbPrimary}, ${alpha.toFixed(3)})`
        ctx.lineWidth = 0.75 + boost * 0.9
        ctx.stroke()
      }

      // 4. Draw osteon / trabecular junction nodes & micro-labels
      ctx.font = '600 9.5px ui-monospace, "SF Mono", Menlo, monospace'
      ctx.textBaseline = "middle"

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]
        let boost = 0
        if (pointer.alpha > 0.01) {
          const pd = Math.hypot(n.x - pointer.x, n.y - pointer.y)
          if (pd < loupeRadius) {
            boost = (1 - pd / loupeRadius) * pointer.alpha
          }
        }

        const nodeAlpha = (dark ? 0.19 : 0.17) + boost * (dark ? 0.56 : 0.42)
        ctx.fillStyle = `rgba(${rgbPrimary}, ${nodeAlpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.radius + boost * 1.1, 0, Math.PI * 2)
        ctx.fill()

        // Major nodes show concentric osteon rings & subtle registration ticks
        if (n.major || boost > 0.32) {
          const ringRadius = n.radius + 4.5 + boost * 4.5
          ctx.strokeStyle = `rgba(${rgbPrimary}, ${(nodeAlpha * 0.55).toFixed(3)})`
          ctx.lineWidth = 0.8
          ctx.beginPath()
          ctx.arc(n.x, n.y, ringRadius, 0, Math.PI * 2)
          ctx.stroke()
        }

        // Crosshair ticks and anatomical telemetry labels near active cursor loupe
        if (n.label && (boost > 0.12 || n.major)) {
          const labelAlpha = (dark ? 0.14 : 0.15) + boost * (dark ? 0.48 : 0.4)
          ctx.fillStyle = `rgba(${boost > 0.45 ? rgbAccent : rgbPrimary}, ${labelAlpha.toFixed(3)})`
          ctx.fillText(n.label, n.x + 11, n.y)
        }
      }

      // 5. Interactive fluoroscopic loupe reticle around cursor
      if (pointer.alpha > 0.02 && !stopped) {
        const a = pointer.alpha
        ctx.save()
        ctx.translate(pointer.x, pointer.y)

        // Outer measurement ring with subtle slow rotation
        ctx.save()
        ctx.rotate(time * 0.14)
        ctx.strokeStyle = `rgba(${rgbPrimary}, ${(a * (dark ? 0.24 : 0.16)).toFixed(3)})`
        ctx.lineWidth = 0.9
        ctx.setLineDash([4, 7])
        ctx.beginPath()
        ctx.arc(0, 0, 58, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()

        // Inner micro-arc + hairline crosshairs
        ctx.setLineDash([])
        ctx.strokeStyle = `rgba(${rgbPrimary}, ${(a * (dark ? 0.3 : 0.2)).toFixed(3)})`
        ctx.lineWidth = 0.85
        ctx.beginPath()
        ctx.arc(0, 0, 20, -0.45, 0.45)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(0, 0, 20, Math.PI - 0.45, Math.PI + 0.45)
        ctx.stroke()

        ctx.beginPath()
        ctx.moveTo(-13, 0)
        ctx.lineTo(-5, 0)
        ctx.moveTo(5, 0)
        ctx.lineTo(13, 0)
        ctx.moveTo(0, -13)
        ctx.lineTo(0, -5)
        ctx.moveTo(0, 5)
        ctx.lineTo(0, 13)
        ctx.stroke()

        // Only show mm readout in outer margin gutters so it never competes with sidebar or body text
        if (pointer.x < 80 || pointer.x > width - 110) {
          const mmX = (pointer.x * 0.2645).toFixed(0)
          const mmY = ((pointer.y + (window.scrollY || 0)) * 0.2645).toFixed(0)
          ctx.fillStyle = `rgba(${rgbPrimary}, ${(a * (dark ? 0.48 : 0.36)).toFixed(3)})`
          ctx.font = '500 9px ui-monospace, "SF Mono", Menlo, monospace'
          const alignRight = pointer.x > width - 110
          ctx.textAlign = alignRight ? "right" : "left"
          ctx.fillText(`X${mmX} Y${mmY}`, alignRight ? -18 : 18, -14)
          ctx.textAlign = "left"
        }
        ctx.restore()
      }

      // 6. Click calibration ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i]
        const progress = (time - r.born) / r.duration
        if (progress >= 1) {
          ripples.splice(i, 1)
          continue
        }
        const eased = 1 - Math.pow(1 - progress, 3)
        const radius = 10 + eased * r.maxR
        const fade = (1 - progress) * (dark ? 0.42 : 0.32)

        ctx.save()
        ctx.translate(r.x, r.y)
        ctx.strokeStyle = `rgba(${rgbPrimary}, ${fade.toFixed(3)})`
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.arc(0, 0, radius, 0, Math.PI * 2)
        ctx.stroke()

        ctx.strokeStyle = `rgba(${rgbAccent}, ${(fade * 0.65).toFixed(3)})`
        ctx.lineWidth = 0.8
        ctx.setLineDash([2, 6])
        ctx.beginPath()
        ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
    }

    function tick(timestamp) {
      if (stopped || document.hidden) {
        rafId = 0
        return
      }
      if (!lastTimestamp) lastTimestamp = timestamp
      const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000)
      lastTimestamp = timestamp
      elapsed += dt

      // Smoothly interpolate cursor & loupe visibility
      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 10)
      pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 10)
      const targetAlpha = pointer.active ? 1 : 0
      pointer.alpha += (targetAlpha - pointer.alpha) * Math.min(1, dt * 5)

      renderFrame(elapsed)
      rafId = window.requestAnimationFrame(tick)
    }

    function syncRuntimeState() {
      dark = isDarkTheme()
      const nextStopped = isMotionStopped()
      stopped = nextStopped
      if (stopped) {
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
        pointer.alpha = 0
        backdrop.dataset.pointer = "off"
        renderFrame(elapsed)
      } else if (!rafId && !document.hidden) {
        lastTimestamp = 0
        rafId = window.requestAnimationFrame(tick)
      } else {
        renderFrame(elapsed)
      }
    }

    function onVisibilityChange() {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
      } else {
        syncRuntimeState()
      }
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
    const observer = new MutationObserver(syncRuntimeState)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-motion"],
    })

    syncSize()
    updateScroll()
    syncRuntimeState()

    window.addEventListener("resize", syncSize, { passive: true })
    window.addEventListener("scroll", updateScroll, { passive: true })
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    window.addEventListener("pointerleave", onPointerLeave, { passive: true })
    window.addEventListener("pointerdown", onPointerDown, { passive: true })
    document.addEventListener("visibilitychange", onVisibilityChange)
    mediaQuery.addEventListener?.("change", syncRuntimeState)

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      observer.disconnect()
      window.removeEventListener("resize", syncSize)
      window.removeEventListener("scroll", updateScroll)
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerleave", onPointerLeave)
      window.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      mediaQuery.removeEventListener?.("change", syncRuntimeState)
    }
  }, [])

  return (
    <div className="atlas-backdrop" aria-hidden="true" ref={backdropRef} data-pointer="off">
      <div className="backdrop-atmosphere" />
      <div className="backdrop-grid" />
      <div className="backdrop-beam" />
      <div className="backdrop-scanline" />

      <canvas className="backdrop-canvas" ref={canvasRef} />

      {/* Left & Right Radiographic Calibration Rails */}
      <div className="backdrop-rail backdrop-rail-left">
        <span className="rail-tag">AP · 1:1</span>
        <span className="rail-ruler" />
        <span className="rail-tag">ORTHO</span>
      </div>
      <div className="backdrop-rail backdrop-rail-right">
        <span className="rail-tag rail-tag-flat">L</span>
        <span className="rail-ruler">
          <span className="rail-vernier" />
        </span>
        <span className="rail-tag rail-tag-flat">{String(scrollPct).padStart(2, "0")}%</span>
      </div>

      {/* Upper-Left Orthopedic Joint Goniometer Arc */}
      <svg className="backdrop-goniometer" viewBox="0 0 420 420" fill="none">
        <g stroke="currentColor" strokeLinecap="round">
          <circle cx="40" cy="40" r="320" strokeWidth="1" strokeDasharray="3 8" opacity=".45" />
          <circle cx="40" cy="40" r="264" strokeWidth="1.1" opacity=".6" />
          <circle cx="40" cy="40" r="244" strokeWidth=".8" opacity=".4" />
          <circle cx="40" cy="40" r="146" strokeWidth=".8" strokeDasharray="6 6" opacity=".35" />
          <g className="goniometer-ticks" opacity=".62">
            {GONIOMETER_TICKS.filter((deg) => deg <= 90).map((deg) => {
              const rad = (deg * Math.PI) / 180
              const major = deg % 15 === 0
              const inner = major ? 242 : 253
              const outer = 264
              return (
                <line
                  key={deg}
                  x1={40 + Math.cos(rad) * inner}
                  y1={40 + Math.sin(rad) * inner}
                  x2={40 + Math.cos(rad) * outer}
                  y2={40 + Math.sin(rad) * outer}
                  strokeWidth={major ? "1.2" : ".75"}
                />
              )
            })}
          </g>
          <g className="goniometer-arm">
            <line x1="40" y1="40" x2="310" y2="180" strokeWidth="1.1" strokeDasharray="8 5 2 5" opacity=".7" />
            <circle cx="272" cy="160" r="4.5" strokeWidth="1.2" />
            <circle cx="272" cy="160" r="12" strokeWidth=".7" opacity=".5" />
          </g>
        </g>
        <g fill="currentColor" fontSize="10" fontFamily='ui-monospace, "SF Mono", Menlo, monospace' opacity=".58">
          <text x="314" y="46">0°</text>
          <text x="242" y="246">45°</text>
          <text x="46" y="324">90°</text>
        </g>
      </svg>

      {/* Top-Right Cortical Osteon / Haversian System Micro-Ring */}
      <svg className="backdrop-osteon" viewBox="0 0 360 360" fill="none">
        <g stroke="currentColor" transform="translate(215 145)">
          <circle r="118" strokeWidth=".8" strokeDasharray="2 7" opacity=".4" className="osteon-orbit" />
          <circle r="92" strokeWidth="1" opacity=".48" />
          <circle r="70" strokeWidth=".85" strokeDasharray="10 6" opacity=".42" />
          <circle r="49" strokeWidth=".9" opacity=".55" />
          <circle r="29" strokeWidth="1.1" opacity=".68" />
          <circle r="12" strokeWidth="1.2" opacity=".82" />
          <path d="M-132 0H-36M36 0H132M0 -132V-36M0 36V132" strokeWidth=".75" strokeDasharray="3 5" opacity=".45" />
          <path d="M-76 -76L-32 -32M32 32L76 76M76 -76L32 -32M-32 32L-76 76" strokeWidth=".65" opacity=".35" />
        </g>
      </svg>

      {/* Primary Lower-Right Spinal & Radiographic Drafting Plate (keeps .atlas-background contract) */}
      <div className="atlas-background">
        <svg className="background-matrix" viewBox="0 0 380 590" fill="none">
          <defs>
            <pattern id="background-dots" width="19" height="19" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.05" fill="currentColor" />
            </pattern>
          </defs>
          <rect x="96" y="36" width="274" height="528" fill="url(#background-dots)" opacity=".6" />
          <g stroke="currentColor" strokeWidth="1">
            <path d="M96 36h22M96 36v22M370 564h-22M370 564v-22" />
            <path d="M84 292h26M250 186v-24M250 398v24" />
            <circle cx="250" cy="292" r="116" strokeDasharray="2 9" opacity=".65" />
          </g>
        </svg>
        <svg viewBox="0 0 380 590" fill="none">
          <g stroke="currentColor" strokeWidth="1.05">
            <path d="M238 9c-49 45-77 100-74 157 4 63 55 80 55 125s-57 74-53 144c4 53 33 101 75 145" />
            <path d="M278 9c-43 66-60 110-48 161 10 42 52 66 52 120 0 55-44 79-47 134-4 47 16 100 49 154" />
            <path d="M317 15c-34 64-42 109-31 152 12 44 47 71 46 123s-37 92-39 135c-3 50 9 92 36 137" />
            <path d="M116 158h236M116 431h236M72 292h288M289 58v468" strokeDasharray="3 7" opacity=".75" />
            <circle cx="250" cy="292" r="79" />
            <circle cx="250" cy="292" r="95" strokeDasharray="6 4" opacity=".75" />
            <circle cx="250" cy="292" r="14" />
            <circle cx="250" cy="292" r="3.5" fill="currentColor" />
          </g>
        </svg>
      </div>
    </div>
  )
}
