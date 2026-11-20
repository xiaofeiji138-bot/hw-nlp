// Original X-ray style outlines of the 206 bones of a typical adult skeleton.
// Every plate uses its own viewBox. "Right" and "left" always mean the body's own sides,
// so in anterior views the body's right side is drawn on the viewer's left.

const meta = new Map()

function define(id, name, en, description) {
  meta.set(id, { id, name, en, description })
}

const sides = [
  { key: "right", zh: "右", en: "Right" },
  { key: "left", zh: "左", en: "Left" },
]

function paired(key, name, en, describe) {
  for (const side of sides) define(`${side.key}-${key}`, `${side.zh}${name}`, `${side.en} ${en}`, describe(side.zh))
}

const ordinals = ["first", "second", "third", "fourth", "fifth"]

// Skull: 8 cranial and 14 facial bones.
define("frontal", "额骨", "Frontal bone", "构成前额和眼眶上壁，向后在冠状缝处与左右顶骨相接，内部常含额窦。")
define("occipital", "枕骨", "Occipital bone", "位于颅后下部，中央的枕骨大孔供延髓通过，两侧枕髁与寰椎构成寰枕关节。")
define("sphenoid", "蝶骨", "Sphenoid bone", "横跨颅底中部，形如展翅，与多数颅骨相接，参与构成眶壁和颅中窝，中央的蝶鞍容纳垂体。")
define("ethmoid", "筛骨", "Ethmoid bone", "位于两眶之间和鼻腔顶部，筛板有嗅神经穿过，并构成上、中鼻甲和鼻中隔上部。")
paired("parietal", "顶骨", "parietal bone", (side) => `构成颅顶${side}侧的大部分，与对侧顶骨在矢状缝相接，前接额骨，后接枕骨。`)
paired("temporal", "颞骨", "temporal bone", (side) => `位于颅${side}侧下部，内含中耳和内耳结构，耳后有乳突，并与下颌骨构成颞下颌关节。`)
define("mandible", "下颌骨", "Mandible", "面部唯一能活动的颅骨，承载下牙列，经髁突与颞骨构成颞下颌关节，参与咀嚼和说话。")
define("vomer", "犁骨", "Vomer", "位于鼻腔正中，构成鼻中隔的后下部，上接蝶骨和筛骨。")
paired("maxilla", "上颌骨", "maxilla", (side) => `构成${side}侧上颌和面中部，承载上牙列，参与构成眶底、鼻腔外侧壁和硬腭前部，内含上颌窦。`)
paired("zygomatic", "颧骨", "zygomatic bone", (side) => `形成${side}侧颊部隆起和眶外下缘，向后与颞骨颧突共同构成颧弓。`)
paired("nasal", "鼻骨", "nasal bone", () => "位于鼻梁上部，与对侧鼻骨并列，构成鼻背的骨性支架。")
paired("lacrimal", "泪骨", "lacrimal bone", () => "颅面最小的骨之一，位于眶内侧壁前部，参与构成容纳泪囊的泪囊窝。")
paired("palatine", "腭骨", "palatine bone", () => "位于上颌骨后方，水平板构成硬腭后部，垂直板参与构成鼻腔外侧壁。")
paired("inferior-nasal-concha", "下鼻甲", "inferior nasal concha", () => "附着于鼻腔外侧壁下部的卷曲薄骨，扩大鼻腔黏膜面积，帮助温暖和湿润吸入的空气。")

// Auditory ossicles and hyoid.
paired("malleus", "锤骨", "malleus", (side) => `${side}耳听小骨链最外侧的一块，锤骨柄附着于鼓膜内面，把鼓膜振动传给砧骨。`)
paired("incus", "砧骨", "incus", (side) => `${side}耳听小骨链中间的一块，形似砧台，连接锤骨和镫骨，传递声音振动。`)
paired("stapes", "镫骨", "stapes", (side) => `人体最小的骨，位于${side}耳听小骨链最内侧，底板嵌于前庭窗，把振动传入内耳。`)
define("hyoid", "舌骨", "Hyoid bone", "位于颈前部、下颌骨下方，不与其他骨直接构成关节，由肌肉和韧带悬吊，支撑舌根并参与吞咽。")

// Vertebral column.
for (let n = 1; n <= 7; n++) {
  const special = {
    1: ["第 1 颈椎（寰椎）", "Atlas (C1)", "第 1 颈椎，没有椎体，呈环形，上方承托枕骨髁，参与点头动作。"],
    2: ["第 2 颈椎（枢椎）", "Axis (C2)", "第 2 颈椎，椎体向上伸出齿突，寰椎围绕齿突旋转，完成大部分转头动作。"],
    7: ["第 7 颈椎（隆椎）", "Vertebra prominens (C7)", "第 7 颈椎，棘突长而突出，低头时在颈后容易摸到，常作为计数椎骨的体表标志。"],
  }[n]
  if (special) define(`c${n}`, ...special)
  else define(`c${n}`, `第 ${n} 颈椎`, `C${n} vertebra`, `第 ${n} 颈椎，椎体小，横突上的横突孔供椎动脉通过，参与颈部屈伸、侧屈和旋转。`)
}
for (let n = 1; n <= 12; n++) {
  const ribs = n === 1 ? "上接第 7 颈椎，与第 1 肋相连"
    : n <= 9 ? "两侧借上下肋凹与相邻肋骨头相连"
      : n === 12 ? "与第 12 肋相连，下接第 1 腰椎，处在胸腰段过渡处"
        : `两侧与第 ${n} 肋相连`
  define(`t${n}`, `第 ${n} 胸椎`, `T${n} vertebra`, `第 ${n} 胸椎，${ribs}，参与构成胸廓后壁，并保护其后方的脊髓。`)
}
for (let n = 1; n <= 5; n++) {
  const link = n === 5 ? "下接骶骨，构成腰骶连接" : `位于第 ${n === 1 ? "12 胸椎" : `${n - 1} 腰椎`}下方`
  define(`l${n}`, `第 ${n} 腰椎`, `L${n} vertebra`, `第 ${n} 腰椎，椎体宽大厚实，${link}，承受上半身大部分重量，参与腰部屈伸。`)
}
define("sacrum", "骶骨", "Sacrum", "由 5 节骶椎在成年后融合而成，呈倒三角形，两侧与髋骨构成骶髂关节，构成骨盆后壁。")
define("coccyx", "尾骨", "Coccyx", "位于脊柱最下端，由 3 至 5 节退化尾椎融合而成，为部分盆底肌和韧带提供附着。")

// Thoracic cage.
define("sternum", "胸骨", "Sternum", "位于胸前正中，由胸骨柄、胸骨体和剑突组成，与两侧锁骨及上方 7 对肋软骨相连。")
for (let n = 1; n <= 12; n++) {
  paired(`rib-${n}`, `第 ${n} 肋`, `rib ${n}`, (side) => {
    if (n === 1) return `${side}侧最短、最弯的肋骨，位于锁骨后下方，后接第 1 胸椎，前端经肋软骨连于胸骨柄。`
    if (n <= 7) return `${side}侧第 ${n} 肋，属于真肋，后端连接胸椎，前端经肋软骨直接连于胸骨。`
    if (n <= 10) return `${side}侧第 ${n} 肋，属于假肋，前端肋软骨连于上一肋软骨，间接与胸骨相连。`
    return `${side}侧第 ${n} 肋，属于浮肋，前端游离于腹壁肌肉之间，不与胸骨相连。`
  })
}

// Upper limbs.
paired("clavicle", "锁骨", "clavicle", () => "呈 S 形横于胸廓前上方，内侧连接胸骨，外侧连接肩胛骨肩峰，是上肢与躯干之间唯一的骨性连接。")
paired("scapula", "肩胛骨", "scapula", () => "贴于背部外上方的三角形扁骨，关节盂与肱骨头构成肩关节，肩峰和喙突供肌肉与韧带附着。")
paired("humerus", "肱骨", "humerus", () => "上臂唯一的长骨，上端肱骨头与肩胛骨构成肩关节，下端与桡骨、尺骨构成肘关节。")
paired("radius", "桡骨", "radius", () => "位于前臂外侧（拇指侧），上端参与肘关节，下端宽大并与腕骨构成桡腕关节，可绕尺骨旋转完成旋前和旋后。")
paired("ulna", "尺骨", "ulna", () => "位于前臂内侧（小指侧），上端鹰嘴构成肘尖，与肱骨滑车构成肘关节的主要部分。")

const carpals = [
  ["scaphoid", "手舟骨", "scaphoid", "近排腕骨中最靠拇指侧的一块，跨连近、远两排腕骨，近端与桡骨相关节。"],
  ["lunate", "月骨", "lunate", "位于近排腕骨中央，呈半月形，近端与桡骨相关节，远端与头状骨相接。"],
  ["triquetrum", "三角骨", "triquetrum", "位于近排腕骨小指侧，呈锥形，掌面与豌豆骨相关节。"],
  ["pisiform", "豌豆骨", "pisiform", "最小的腕骨之一，位于三角骨掌面，是尺侧腕屈肌腱内的籽骨。"],
  ["trapezium", "大多角骨", "trapezium", "远排腕骨中最靠拇指侧的一块，与第 1 掌骨构成鞍状关节，使拇指能够对掌。"],
  ["trapezoid", "小多角骨", "trapezoid", "位于大多角骨与头状骨之间，体积较小，远端与第 2 掌骨底相连。"],
  ["capitate", "头状骨", "capitate", "最大的腕骨，位于远排中央，近端头部嵌入月骨与手舟骨之间，远端主要连接第 3 掌骨。"],
  ["hamate", "钩骨", "hamate", "远排腕骨中最靠小指侧的一块，掌面有钩骨钩，远端连接第 4、5 掌骨。"],
]
for (const [key, name, en, description] of carpals) paired(key, name, en, () => description)

const fingers = [
  ["拇指", "thumb", "大多角骨"],
  ["示指", "index finger", "小多角骨"],
  ["中指", "middle finger", "头状骨"],
  ["环指", "ring finger", "钩骨"],
  ["小指", "little finger", "钩骨"],
]
fingers.forEach(([finger, en, carpal], index) => {
  const n = index + 1
  paired(`metacarpal-${n}`, `第 ${n} 掌骨`, `${ordinals[index]} metacarpal`, () => n === 1
    ? "拇指的掌骨，短而粗，近端与大多角骨构成鞍状关节，活动度在掌骨中最大，远端连接拇指近节指骨。"
    : `构成手掌骨架的第 ${n} 根掌骨，近端连接${carpal}，远端掌骨头与${finger}近节指骨构成掌指关节。`)
  paired(`hand-proximal-phalanx-${n}`, `手${finger}近节指骨`, `${en} proximal phalanx`, () =>
    `${finger}根部的指骨，近端与第 ${n} 掌骨构成掌指关节，远端连接${n === 1 ? "远节" : "中节"}指骨。`)
  if (n > 1) paired(`hand-middle-phalanx-${n}`, `手${finger}中节指骨`, `${en} middle phalanx`, () =>
    `${finger}中间一节指骨，位于近节与远节指骨之间，参与手指的屈伸。`)
  paired(`hand-distal-phalanx-${n}`, `手${finger}远节指骨`, `${en} distal phalanx`, () =>
    `${finger}指尖的指骨，末端膨大的甲粗隆支撑指甲和指腹。`)
})

// Lower limbs.
paired("hip-bone", "髋骨", "hip bone", () => "由髂骨、坐骨和耻骨在成年后融合而成，髋臼与股骨头构成髋关节，后接骶骨，前方在耻骨联合处与对侧相接。")
paired("femur", "股骨", "femur", () => "人体最长、最强壮的骨，上端股骨头与髋臼构成髋关节，下端股骨髁参与构成膝关节。")
paired("patella", "髌骨", "patella", () => "人体最大的籽骨，位于股四头肌腱内、膝关节前方，增大伸膝时的力臂并保护关节前面。")
paired("tibia", "胫骨", "tibia", () => "小腿内侧的主要承重骨，上端胫骨平台参与膝关节，下端内踝参与构成踝关节。")
paired("fibula", "腓骨", "fibula", () => "位于小腿外侧，细长，主要供肌肉附着并稳定踝关节，下端形成外踝。")

const tarsals = [
  ["talus", "距骨", "talus", "位于踝关节中，上方与胫骨、腓骨相关节，把小腿承受的重量传给足部，表面没有肌肉附着。"],
  ["calcaneus", "跟骨", "calcaneus", "最大的跗骨，构成足跟，后方有跟腱附着，站立时承受体重。"],
  ["navicular", "足舟骨", "navicular", "位于距骨头前方的足内侧，连接距骨和三块楔骨，是足内侧纵弓的重要组成部分。"],
  ["cuboid", "骰骨", "cuboid", "位于足外侧，后接跟骨，前接第 4、5 跖骨，参与构成足外侧纵弓。"],
  ["medial-cuneiform", "内侧楔骨", "medial cuneiform", "三块楔骨中最大的一块，位于足舟骨前方内侧，远端连接第 1 跖骨。"],
  ["intermediate-cuneiform", "中间楔骨", "intermediate cuneiform", "三块楔骨中最小的一块，夹在内侧与外侧楔骨之间，远端连接第 2 跖骨。"],
  ["lateral-cuneiform", "外侧楔骨", "lateral cuneiform", "位于中间楔骨与骰骨之间，远端主要连接第 3 跖骨，参与构成足横弓。"],
]
for (const [key, name, en, description] of tarsals) paired(key, name, en, () => description)

const toes = [
  ["拇趾", "great toe", "内侧楔骨"],
  ["第 2 趾", "second toe", "中间楔骨"],
  ["第 3 趾", "third toe", "外侧楔骨"],
  ["第 4 趾", "fourth toe", "骰骨"],
  ["小趾", "little toe", "骰骨"],
]
toes.forEach(([toe, en, tarsal], index) => {
  const n = index + 1
  paired(`metatarsal-${n}`, `第 ${n} 跖骨`, `${ordinals[index]} metatarsal`, () => n === 1
    ? "最短、最粗的跖骨，近端连接内侧楔骨，远端跖骨头是前足主要的负重点之一，连接拇趾近节趾骨。"
    : n === 5
      ? "足外侧缘的跖骨，近端连接骰骨，底部外侧有明显的第 5 跖骨粗隆，远端连接小趾近节趾骨。"
      : `第 ${n} 根跖骨，近端连接${tarsal}，远端连接${toe}近节趾骨，与其他跖骨共同构成前足和足弓。`)
  paired(`foot-proximal-phalanx-${n}`, `足${toe}近节趾骨`, `${en} proximal phalanx`, () =>
    `${toe}根部的趾骨，近端与第 ${n} 跖骨构成跖趾关节，远端连接${n === 1 ? "远节" : "中节"}趾骨。`)
  if (n > 1) paired(`foot-middle-phalanx-${n}`, `足${toe}中节趾骨`, `${en} middle phalanx`, () =>
    `${toe}中间一节短小的趾骨，位于近节与远节趾骨之间。`)
  paired(`foot-distal-phalanx-${n}`, `足${toe}远节趾骨`, `${en} distal phalanx`, () =>
    `${toe}末端的趾骨，支撑趾甲和趾腹，行走时帮助足趾抓地。`)
})

// Geometry helpers. Shapes are point loops that get smoothed into closed cubic paths.

const round = (value) => Math.round(value * 10) / 10
const format = ([x, y]) => `${round(x)} ${round(y)}`

function signedArea(points) {
  let sum = 0
  points.forEach(([x, y], index) => {
    const [nextX, nextY] = points[(index + 1) % points.length]
    sum += x * nextY - nextX * y
  })
  return sum / 2
}

function smoothLoop(points) {
  const count = points.length
  let d = `M${format(points[0])}`
  for (let index = 0; index < count; index++) {
    const before = points[(index - 1 + count) % count]
    const current = points[index]
    const next = points[(index + 1) % count]
    const after = points[(index + 2) % count]
    const first = [current[0] + (next[0] - before[0]) / 6, current[1] + (next[1] - before[1]) / 6]
    const second = [next[0] - (after[0] - current[0]) / 6, next[1] - (after[1] - current[1]) / 6]
    d += `C${format(first)} ${format(second)} ${format(next)}`
  }
  return `${d}Z`
}

// Holes wind against their outline so nonzero fill leaves them open.
const wind = (points, clockwise) => (signedArea(points) > 0) === clockwise ? points : [...points].reverse()
const shape = (outer, holes = []) => ({ outer, holes })
const toPath = ({ outer, holes }) => ({ d: [smoothLoop(wind(outer, true)), ...holes.map((hole) => smoothLoop(wind(hole, false)))].join("") })
const mapShape = (item, transform) => ({ outer: item.outer.map(transform), holes: item.holes.map((hole) => hole.map(transform)) })

const part = (id, ...shapes) => ({ id, shapes: shapes.map((item) => Array.isArray(item) ? shape(item) : item) })
const mapPart = (item, transform, id = item.id) => ({ id, shapes: item.shapes.map((entry) => mapShape(entry, transform)) })
const mirror = ([x, y]) => [480 - x, y]
const mirrorPart = (item) => mapPart(item, mirror, item.id.replace(/^right-/, "left-"))
const bothSides = (items) => [...items, ...items.map(mirrorPart)]

function affine({ from = [0, 0], to = [0, 0], sx = 1, sy = sx, rotate = 0 }) {
  const cos = Math.cos(rotate * Math.PI / 180)
  const sin = Math.sin(rotate * Math.PI / 180)
  return ([x, y]) => {
    const dx = (x - from[0]) * sx
    const dy = (y - from[1]) * sy
    return [to[0] + dx * cos - dy * sin, to[1] + dx * sin + dy * cos]
  }
}

// A symmetric outline from its right half, which runs from the top midline point to the bottom one.
const sym = (half) => [...half, ...half.slice(1, -1).reverse().map(mirror)]

function oval(cx, cy, rx, ry, rotate = 0, count = 12) {
  const cos = Math.cos(rotate * Math.PI / 180)
  const sin = Math.sin(rotate * Math.PI / 180)
  return Array.from({ length: count }, (_, index) => {
    const angle = index / count * Math.PI * 2
    const x = Math.cos(angle) * rx
    const y = Math.sin(angle) * ry
    return [cx + x * cos - y * sin, cy + x * sin + y * cos]
  })
}

// Template x is in units of bone length and points toward the bone's lateral side on the body's right.
function along(start, end) {
  const dx = end[0] - start[0]
  const dy = end[1] - start[1]
  return (template) => template.map(([x, y]) => [start[0] + y * dx - x * dy, start[1] + y * dy + x * dx])
}

function sampleSpline(points, steps) {
  const at = (index) => points[Math.max(0, Math.min(points.length - 1, index))]
  const result = []
  for (let index = 0; index < points.length - 1; index++) {
    const [p0, p1, p2, p3] = [at(index - 1), at(index), at(index + 1), at(index + 2)]
    for (let step = 0; step < steps; step++) {
      const t = step / steps
      result.push([0, 1].map((axis) => 0.5 * (2 * p1[axis] + (p2[axis] - p0[axis]) * t
        + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t * t
        + (3 * p1[axis] - p0[axis] - 3 * p2[axis] + p3[axis]) * t * t * t)))
    }
  }
  result.push(points.at(-1))
  return result
}

function interpolate(values, t) {
  const position = t * (values.length - 1)
  const index = Math.min(values.length - 2, Math.floor(position))
  return values[index] + (values[index + 1] - values[index]) * (position - index)
}

// A strip of varying width around a smooth centre line, used for ribs, clavicles and the scapular spine.
function band(centre, widths, steps = 4) {
  const line = sampleSpline(centre, steps)
  const left = []
  const right = []
  line.forEach(([x, y], index) => {
    const [ax, ay] = line[Math.max(0, index - 1)]
    const [bx, by] = line[Math.min(line.length - 1, index + 1)]
    const length = Math.hypot(bx - ax, by - ay) || 1
    const half = interpolate(widths, index / (line.length - 1)) / 2
    const nx = -(by - ay) / length * half
    const ny = (bx - ax) / length * half
    left.push([x + nx, y + ny])
    right.push([x - nx, y - ny])
  })
  return [...left, ...right.reverse()]
}

// Metacarpals, metatarsals and phalanges: flared base, slim shaft, rounded head or flattened tuft.
function tube(start, end, base, shaft, head, tuft = false) {
  const length = Math.hypot(end[0] - start[0], end[1] - start[1])
  const profile = [
    [0.03, base * 0.46], [0.12, base * 0.5], [0.3, shaft * 0.5], [0.55, shaft * 0.44], [0.76, shaft * 0.5],
    ...(tuft ? [[0.9, head * 0.48], [0.98, head * 0.44]] : [[0.88, head * 0.5], [0.96, head * 0.4]]),
  ].map(([t, width]) => [width / length, t])
  return along(start, end)([[0, 0.05], ...profile, [0, 1], ...profile.map(([x, y]) => [-x, y]).reverse()])
}

const lineThrough = (points) => ({ d: `M${points.map(format).join("L")}` })
const loopGuide = (points, transform = (p) => p) => ({ d: smoothLoop(points.map(transform)) })

// Body plate, 480 × 820, standing anterior view. Body coordinates: 1 cm ≈ 4.5 units.

const spineLevels = [
  ...Array.from({ length: 7 }, (_, index) => ({
    id: `c${index + 1}`, y: 96 + (index + 0.5) * 7.7, width: index === 0 ? 22 : 11.5 + index * 0.5,
    height: 5.6, reach: index === 0 ? 3 : 4.5, lift: 0,
  })),
  ...Array.from({ length: 12 }, (_, index) => ({
    id: `t${index + 1}`, y: 150 + (index + 0.5) * 10.6, width: 14.5 + index * 0.55,
    height: 8.4, reach: 7 - index * 0.25, lift: 1.6,
  })),
  ...Array.from({ length: 5 }, (_, index) => ({
    id: `l${index + 1}`, y: 277 + (index + 0.5) * 16.4, width: 22 + index * 0.8,
    height: 13, reach: [7, 9, 11, 10, 8][index], lift: 0,
  })),
]
const level = (id) => spineLevels.find((item) => item.id === id)

function vertebra({ id, y, width, height, reach, lift }) {
  const w = width / 2
  const h = height / 2
  const outline = sym([
    [240, y - h - 0.5], [240 + w, y - h], [240 + w * 0.9, y - h * 0.3],
    [240 + w + reach, y - h * 0.3 - lift], [240 + w + reach, y + h * 0.15 - lift], [240 + w * 0.9, y + h * 0.35],
    [240 + w, y + h], [240, y + h + 0.5],
  ])
  if (id !== "c2") return part(id, outline)
  return part(id, outline, [[238, y - h], [237.8, y - h - 3.6], [240, y - h - 5.4], [242.2, y - h - 3.6], [242, y - h]])
}

function vertebraGuides({ id, y, width, height }) {
  if (id.startsWith("c")) return []
  const w = width / 2
  const h = height / 2
  return [
    oval(240 - w * 0.5, y - h * 0.15, w * 0.16, h * 0.28, 0, 8),
    oval(240 + w * 0.5, y - h * 0.15, w * 0.16, h * 0.28, 0, 8),
    oval(240, y + h * 0.12, w * 0.08, h * 0.32, 0, 8),
  ]
}

const sacrum = part("sacrum", [
  [216, 362], [228, 359], [240, 361], [252, 359], [264, 362], [262, 374], [256, 390],
  [250, 402], [244, 410], [240, 412], [236, 410], [230, 402], [224, 390], [218, 374],
])
const coccyx = part("coccyx", [[235.5, 414], [240, 413], [244.5, 414], [243.5, 420], [241, 426.5], [239, 426.5], [236.5, 420]])
const sacralForamina = [372, 382, 391, 400].flatMap((y, index) => {
  const offset = 10 - index * 1.4
  return [oval(240 - offset, y, 2.1, 1.7, 0, 8), oval(240 + offset, y, 2.1, 1.7, 0, 8)]
})

const ribReach = [32, 44, 52, 58, 62, 65, 67, 67, 65, 61, 52, 42]

function rib(n) {
  const { y, width, reach: process } = level(`t${n}`)
  const start = 240 - width / 2 - process + 1.5
  const lateral = 240 - ribReach[n - 1]
  const toward = (fraction) => start + (lateral - start) * fraction
  if (n > 10) {
    return part(`right-rib-${n}`, band([[start, y], [toward(0.45), y + 2], [toward(0.8), y + 9], [lateral, y + 22]], [3, 3.6, 3.8, 3]))
  }
  const side = y + 9 + n * 0.5
  const end = y + 14 + n * 2.6
  const front = 240 - (16 + n * 2.2 + Math.max(0, n - 7) * 4)
  return part(`right-rib-${n}`, band(
    [[start, y], [toward(0.4), y + 0.5], [toward(0.82), y + (side - y) * 0.45], [lateral, side],
      [lateral + (front - lateral) * 0.25, side + (end - side) * 0.45], [front, end]],
    n === 1 ? [3.6, 5, 5.6, 5.6, 5.4, 5] : [3.2, 3.8, 4.2, 4.6, 5, 5.2],
  ))
}

const sternum = part("sternum", sym([
  [240, 153], [233, 152], [226.5, 150], [222.5, 155], [223.5, 167], [228.5, 177], [226, 184],
  [225, 205], [227, 221], [232, 228], [236, 234], [238, 242], [240, 244],
]))
const clavicle = part("right-clavicle", band([[227, 155], [214, 153.5], [200, 156], [186, 154.5], [174, 151.5], [165, 150.5]], [6.5, 5, 4.2, 4.2, 5, 6]))
const scapula = part("right-scapula",
  [[205, 156], [190, 160], [178, 160], [172, 164], [169, 172], [170, 182], [176, 191], [186, 208], [195, 226], [201, 231], [206, 222], [208, 200], [208, 176]],
  band([[207, 171], [192, 165], [174, 157], [164, 153], [157, 152.5]], [4, 5, 5.5, 6.5, 6]),
  [[184, 166], [178, 162], [170, 166], [165, 171], [168, 173.5], [176, 170.5]],
)

const humerusTemplate = [
  [0.05, 0.02], [0.075, 0.05], [0.072, 0.1], [0.045, 0.16], [0.032, 0.3], [0.03, 0.55], [0.036, 0.72], [0.055, 0.84],
  [0.09, 0.9], [0.1, 0.935], [0.078, 0.962], [0.058, 0.99], [0.02, 1.0], [-0.01, 0.985], [-0.04, 1.0], [-0.078, 0.99],
  [-0.092, 0.965], [-0.13, 0.935], [-0.118, 0.905], [-0.068, 0.85], [-0.04, 0.72], [-0.032, 0.5], [-0.032, 0.25],
  [-0.042, 0.15], [-0.068, 0.115], [-0.1, 0.09], [-0.112, 0.05], [-0.095, 0.012], [-0.06, -0.008], [-0.015, -0.012],
]
const radiusTemplate = [
  [-0.045, 0.0], [0.0, -0.01], [0.045, 0.0], [0.05, 0.035], [0.034, 0.07], [0.03, 0.12], [0.036, 0.3], [0.042, 0.55],
  [0.055, 0.78], [0.075, 0.92], [0.095, 0.985], [0.07, 1.0], [0.0, 0.99], [-0.06, 0.98], [-0.068, 0.94], [-0.055, 0.86],
  [-0.032, 0.7], [-0.024, 0.4], [-0.028, 0.2], [-0.055, 0.16], [-0.046, 0.11], [-0.032, 0.07], [-0.05, 0.035],
]
const ulnaTemplate = [
  [-0.06, -0.02], [0.0, -0.035], [0.05, 0.0], [0.068, 0.05], [0.04, 0.1], [0.032, 0.2], [0.027, 0.45], [0.025, 0.7],
  [0.032, 0.88], [0.042, 0.95], [0.03, 0.99], [-0.01, 1.0], [-0.036, 0.99], [-0.042, 1.03], [-0.058, 1.0],
  [-0.052, 0.95], [-0.032, 0.85], [-0.027, 0.6], [-0.032, 0.3], [-0.045, 0.15], [-0.065, 0.06],
]
const femurTemplate = [
  [0.035, -0.005], [0.06, 0.015], [0.072, 0.06], [0.064, 0.11], [0.048, 0.17], [0.036, 0.3], [0.033, 0.5], [0.036, 0.7],
  [0.05, 0.82], [0.08, 0.9], [0.1, 0.945], [0.095, 0.985], [0.06, 1.0], [0.025, 0.99], [0.0, 0.968], [-0.025, 0.99],
  [-0.062, 1.004], [-0.097, 0.99], [-0.104, 0.945], [-0.085, 0.885], [-0.05, 0.8], [-0.036, 0.65], [-0.033, 0.45],
  [-0.035, 0.28], [-0.042, 0.225], [-0.07, 0.2], [-0.066, 0.17], [-0.055, 0.15], [-0.075, 0.12], [-0.095, 0.1],
  [-0.125, 0.097], [-0.163, 0.08], [-0.175, 0.045], [-0.163, 0.01], [-0.125, -0.007], [-0.09, 0.003], [-0.065, 0.022],
  [-0.035, 0.03], [0.0, 0.02],
]
const tibiaTemplate = [
  [-0.02, -0.004], [-0.01, -0.024], [0.0, -0.01], [0.012, -0.024], [0.022, -0.004], [0.04, 0.0], [0.098, 0.006],
  [0.11, 0.03], [0.095, 0.07], [0.06, 0.12], [0.036, 0.2], [0.028, 0.45], [0.03, 0.7], [0.038, 0.88], [0.052, 0.95],
  [0.048, 0.99], [0.02, 1.0], [-0.03, 0.995], [-0.055, 1.035], [-0.07, 1.02], [-0.07, 0.95], [-0.05, 0.86],
  [-0.034, 0.6], [-0.038, 0.3], [-0.055, 0.18], [-0.095, 0.09], [-0.11, 0.04], [-0.098, 0.006], [-0.04, 0.0],
]
const fibulaTemplate = [
  [-0.02, 0.0], [0.015, -0.012], [0.04, 0.01], [0.035, 0.05], [0.016, 0.09], [0.012, 0.5], [0.016, 0.85], [0.03, 0.93],
  [0.036, 1.0], [0.022, 1.045], [0.0, 1.035], [-0.018, 0.97], [-0.014, 0.88], [-0.011, 0.5], [-0.013, 0.1], [-0.028, 0.05],
]

const humerusPlace = along([156, 159], [132, 306])
const humerus = part("right-humerus", shape(humerusPlace(humerusTemplate), [humerusPlace(oval(-0.012, 0.912, 0.032, 0.024, 0, 8))]))
const ulna = part("right-ulna", along([141, 298], [128, 421])(ulnaTemplate))
const radius = part("right-radius", along([127, 311], [112, 421])(radiusTemplate))

const hipBone = part("right-hip-bone", shape([
  [218, 340], [207, 330], [194, 327], [181, 332], [172, 342], [168, 354], [172, 362], [174, 370], [181, 376],
  [188, 380], [190, 392], [191, 404], [195, 416], [202, 424], [212, 424], [222, 418], [232, 414], [238.5, 412],
  [239.5, 404], [238.5, 396], [229, 394], [219, 393], [213, 384], [216, 372], [221, 360], [221, 350],
], [oval(216, 405, 8, 6, -20, 10)]))
const femur = part("right-femur", along([174, 386], [213, 582])(femurTemplate))
const patella = part("right-patella", [[213, 553], [221.5, 556], [225, 566], [220, 576], [213, 581], [206, 576], [201, 566], [204.5, 556]])
const tibia = part("right-tibia", along([213, 586], [218, 770])(tibiaTemplate))
const fibula = part("right-fibula", along([194, 595], [199, 776])(fibulaTemplate))

// Skull, anterior view. Design units are widened by 10% for the skull-front plate.

const skullDesign = {
  sphenoid: [
    [[121, 218], [130, 240], [140, 262], [134, 282], [122, 280], [118, 262], [123, 238]],
    [[158, 276], [173, 268], [189, 270], [193, 284], [184, 300], [168, 308], [156, 298]],
  ],
  ethmoid: [
    [[204, 270], [220, 272], [223, 300], [216, 314], [205, 310], [199, 290]],
  ],
  ethmoidCentre: sym([[240, 326], [236, 332], [234, 344], [222, 348], [216, 360], [220, 376], [232, 378], [236, 384], [240, 386]]),
  vomer: sym([[240, 384], [235, 388], [233, 404], [235, 418], [240, 422]]),
  concha: [[211, 380], [225, 377], [232, 391], [228, 407], [214, 410], [207, 396]],
  frontal: sym([
    [240, 34], [196, 40], [156, 58], [128, 88], [114, 124], [112, 170], [118, 212], [130, 240], [142, 262],
    [150, 256], [166, 247], [188, 244], [208, 250], [224, 262], [240, 264],
  ]),
  parietal: [[156, 54], [134, 68], [112, 98], [99, 140], [95, 184], [98, 206], [108, 204], [112, 170], [114, 124], [128, 88]],
  temporal: [[98, 206], [108, 204], [118, 214], [122, 236], [118, 262], [112, 290], [116, 318], [122, 350], [114, 366], [104, 352], [96, 318], [92, 290], [92, 250], [94, 224]],
  zygomatic: [[146, 264], [151, 278], [148, 300], [154, 322], [168, 336], [178, 351], [170, 378], [156, 384], [140, 372], [120, 334], [104, 314], [104, 302], [124, 302], [133, 282], [139, 264]],
  maxilla: [[224, 320], [216, 335], [207, 356], [204, 388], [210, 412], [226, 422], [238, 425], [238, 476], [214, 479], [184, 471], [162, 455], [154, 432], [158, 404], [170, 378], [178, 352], [196, 341], [214, 337]],
  lacrimal: [[210, 318], [221, 306], [227, 318], [225, 334], [213, 332]],
  nasal: [[240, 264], [232, 266], [227, 290], [222, 318], [230, 327], [240, 323]],
  mandible: sym([
    [240, 488], [210, 488], [182, 482], [162, 472], [150, 448], [147, 420], [149, 392], [141, 402], [134, 376],
    [125, 378], [122, 410], [126, 458], [134, 504], [152, 534], [190, 562], [240, 574],
  ]),
}

function skullParts(transform) {
  const pair = (key, points) => [part(`right-${key}`, points), mirrorPart(part(`right-${key}`, points))]
  const items = [
    part("sphenoid", ...skullDesign.sphenoid, ...skullDesign.sphenoid.map((points) => points.map(mirror))),
    part("ethmoid", skullDesign.ethmoidCentre, ...skullDesign.ethmoid, ...skullDesign.ethmoid.map((points) => points.map(mirror))),
    part("vomer", skullDesign.vomer),
    ...pair("inferior-nasal-concha", skullDesign.concha),
    ...pair("parietal", skullDesign.parietal),
    ...pair("temporal", skullDesign.temporal),
    part("frontal", skullDesign.frontal),
    ...pair("zygomatic", skullDesign.zygomatic),
    ...pair("maxilla", skullDesign.maxilla),
    ...pair("lacrimal", skullDesign.lacrimal),
    ...pair("nasal", skullDesign.nasal),
    part("mandible", skullDesign.mandible),
  ]
  return items.map((item) => mapPart(item, transform))
}

function teeth(transform) {
  const widths = [13, 10, 9, 7, 6, 5, 4, 4]
  const loops = []
  for (const sign of [-1, 1]) {
    let x = 240
    for (const width of widths) {
      const inner = x + sign * 0.8
      const outer = x + sign * (width - 0.8)
      const left = Math.min(inner, outer)
      const right = Math.max(inner, outer)
      loops.push([[left, 476], [right, 476], [right, 486], [(left + right) / 2, 487.5], [left, 486]])
      loops.push([[left, 489.5], [(left + right) / 2, 488.5], [right, 489.5], [right, 499], [left, 499]])
      x += sign * width
    }
  }
  return loops.map((points) => loopGuide(points, transform))
}

const skullFrontTransform = ([x, y]) => [240 + (x - 240) * 1.1, y - 10]
const bodySkullTransform = ([x, y]) => [240 + (x - 240) * 0.209, 14 + (y - 32) * 0.19]

// Skull, inferior view.

const skullBaseParts = [
  part("right-maxilla", [[240, 58], [206, 62], [176, 78], [156, 108], [146, 150], [148, 190], [156, 222], [172, 224], [190, 214], [212, 188], [240, 184]]),
  part("right-palatine", [[240, 188], [212, 190], [193, 214], [188, 232], [202, 240], [222, 236], [240, 240]]),
  part("right-zygomatic", [[154, 118], [140, 122], [124, 150], [110, 190], [100, 232], [110, 240], [122, 208], [140, 170], [156, 150], [158, 132]]),
  part("right-temporal", [
    [110, 240], [102, 262], [108, 296], [120, 322], [146, 334], [176, 342], [204, 350], [216, 358], [204, 368],
    [170, 374], [140, 386], [124, 404], [108, 404], [94, 384], [88, 340], [90, 290], [98, 250],
  ]),
]
const skullBase = [
  ...bothSides(skullBaseParts),
  part("vomer", [[240, 244], [232, 248], [234, 268], [238, 292], [242, 292], [246, 268], [248, 248]]),
  part("sphenoid", shape(sym([
    [240, 296], [226, 294], [214, 264], [206, 240], [196, 242], [192, 270], [176, 282], [150, 280], [126, 290],
    [120, 312], [140, 326], [170, 330], [200, 338], [222, 346], [240, 350],
  ]), [oval(172, 312, 5, 8, 20, 8), oval(308, 312, 5, 8, -20, 8)])),
  part("occipital", shape(sym([
    [240, 352], [226, 356], [216, 364], [204, 374], [172, 386], [142, 394], [126, 412], [114, 450], [126, 500],
    [160, 540], [200, 556], [240, 560],
  ]), [oval(240, 440, 28, 36, 0, 14)])),
]

// Auditory ossicles and hyoid.

const ossicles = [
  part("right-malleus", [[86, 90], [104, 82], [120, 94], [122, 120], [114, 140], [120, 150], [110, 156], [112, 200], [116, 232], [110, 241], [102, 232], [98, 200], [96, 150], [88, 134], [80, 112]]),
  part("right-incus", [[140, 96], [164, 90], [186, 100], [206, 104], [207, 113], [186, 120], [176, 132], [170, 180], [174, 204], [185, 210], [181, 222], [166, 216], [160, 184], [156, 140], [140, 130], [134, 112]]),
  part("right-stapes", shape(
    [[180, 228], [188, 232], [190, 244], [206, 290], [213, 316], [206, 325], [156, 325], [149, 316], [156, 290], [172, 244], [174, 232]],
    [[[181, 258], [195, 302], [168, 302]].flatMap((p, index, list) => [p, list[(index + 1) % 3].map((value, axis) => (value + p[axis]) / 2)])],
  )),
]
const hyoid = part("hyoid", sym([[240, 400], [214, 402], [190, 396], [160, 380], [140, 372], [134, 381], [158, 397], [186, 414], [214, 424], [240, 427]]))

// Right hand, palmar view with the fingers up. The thumb sits on the viewer's left.

function rightHand() {
  const carpalParts = [
    part("right-scaphoid", [[152, 500], [150, 484], [166, 464], [186, 448], [200, 452], [202, 466], [190, 482], [176, 498], [164, 508]]),
    part("right-lunate", [[206, 468], [228, 462], [248, 468], [250, 488], [240, 506], [222, 508], [208, 498], [214, 484]]),
    part("right-triquetrum", [[258, 462], [282, 456], [300, 468], [298, 488], [280, 500], [262, 494], [256, 478]]),
    part("right-pisiform", oval(314, 508, 13, 12, 0, 10)),
    part("right-trapezium", [[140, 412], [152, 398], [172, 396], [186, 408], [184, 430], [170, 444], [150, 442], [140, 428]]),
    part("right-trapezoid", [[190, 394], [208, 390], [216, 404], [214, 428], [200, 436], [190, 428]]),
    part("right-capitate", [[224, 394], [240, 386], [254, 394], [256, 420], [252, 446], [240, 456], [226, 448], [220, 420]]),
    part("right-hamate", [[260, 398], [280, 392], [298, 402], [302, 424], [294, 442], [276, 446], [262, 438], [258, 418]]),
  ]
  const rays = [
    { meta: [[158, 388], [112, 300], 22, 13, 18], bones: [[[108, 290], [86, 226], 18, 11, 15], [[83, 218], [68, 170], 15, 9, 13, true]] },
    { meta: [[200, 382], [188, 240], 22, 12, 20], bones: [[[186, 230], [178, 160], 18, 11, 15], [[177, 152], [173, 110], 15, 9, 12], [[172, 102], [170, 72], 12, 7, 10, true]] },
    { meta: [[239, 378], [238, 232], 22, 12, 20], bones: [[[238, 222], [238, 144], 18, 11, 15], [[238, 136], [238, 90], 15, 9, 12], [[238, 82], [238, 50], 12, 7, 10, true]] },
    { meta: [[278, 384], [286, 248], 19, 11, 18], bones: [[[287, 238], [296, 166], 17, 10, 14], [[297, 158], [303, 114], 14, 8.5, 11.5], [[304, 106], [308, 76], 11.5, 7, 9.5, true]] },
    { meta: [[306, 400], [328, 272], 20, 11, 17], bones: [[[330, 262], [346, 204], 16, 9.5, 13], [[347, 196], [356, 160], 13, 8, 10.5], [[357, 152], [363, 126], 10.5, 6.5, 9, true]] },
  ]
  const rayParts = rays.flatMap(({ meta: metacarpal, bones }, index) => {
    const n = index + 1
    const names = bones.length === 2 ? ["proximal", "distal"] : ["proximal", "middle", "distal"]
    return [
      part(`right-metacarpal-${n}`, tube(...metacarpal)),
      ...bones.map((args, segment) => part(`right-hand-${names[segment]}-phalanx-${n}`, tube(...args))),
    ]
  })
  return [...carpalParts, ...rayParts]
}

const handFit = affine({ from: [218, 285], to: [240, 270], sx: 1.08 })
const handGuides = [loopGuide(oval(286, 424, 6, 8, 0, 8), handFit)]

// Right foot, dorsal view with the toes up. The great toe sits on the viewer's left.

function rightFoot() {
  const tarsalParts = [
    part("right-calcaneus", [[214, 640], [222, 664], [246, 674], [272, 668], [290, 646], [298, 610], [302, 568], [306, 526], [306, 494], [292, 482], [274, 486], [262, 506], [250, 526], [226, 540], [208, 556], [204, 590], [206, 618]]),
    part("right-talus", [[214, 598], [232, 608], [258, 606], [274, 590], [278, 560], [272, 530], [258, 510], [242, 496], [232, 484], [218, 476], [200, 475], [188, 484], [192, 502], [204, 516], [210, 540], [208, 572]]),
    part("right-navicular", [[168, 458], [176, 442], [198, 434], [222, 436], [236, 448], [230, 460], [208, 463], [186, 467]]),
    part("right-cuboid", [[262, 470], [266, 440], [282, 406], [300, 405], [314, 430], [312, 462], [296, 476], [276, 478]]),
    part("right-medial-cuneiform", [[160, 430], [162, 404], [172, 388], [188, 390], [193, 410], [188, 429]]),
    part("right-intermediate-cuneiform", [[198, 424], [198, 398], [206, 392], [218, 396], [220, 414], [214, 426]]),
    part("right-lateral-cuneiform", [[226, 428], [226, 402], [236, 392], [252, 394], [258, 410], [252, 428]]),
  ]
  const rays = [
    { meta: [[176, 382], [162, 262], 34, 18, 30], bones: [[[160, 254], [152, 190], 28, 18, 24], [[151, 182], [146, 136], 24, 16, 20, true]] },
    { meta: [[208, 386], [202, 246], 20, 11, 18], bones: [[[201, 238], [198, 192], 16, 9, 13], [[197, 184], [196, 164], 12, 9, 11], [[196, 156], [195, 138], 11, 7, 10, true]] },
    { meta: [[240, 388], [240, 254], 20, 11, 18], bones: [[[240, 246], [241, 202], 16, 9, 13], [[241, 194], [242, 174], 12, 9, 11], [[242, 166], [243, 150], 11, 7, 10, true]] },
    { meta: [[282, 396], [284, 268], 20, 11, 17], bones: [[[284, 260], [288, 222], 15, 8.5, 12.5], [[289, 214], [291, 196], 11.5, 8.5, 10.5], [[291, 188], [293, 174], 10.5, 7, 9.5, true]] },
    { meta: [[312, 404], [320, 284], 26, 11, 16], bones: [[[321, 276], [328, 246], 14, 8, 12], [[329, 238], [332, 224], 11, 8, 10], [[332, 216], [334, 204], 10, 6.5, 9, true]] },
  ]
  const rayParts = rays.flatMap(({ meta: metatarsal, bones }, index) => {
    const n = index + 1
    const names = bones.length === 2 ? ["proximal", "distal"] : ["proximal", "middle", "distal"]
    return [
      part(`right-metatarsal-${n}`, tube(...metatarsal)),
      ...bones.map((args, segment) => part(`right-foot-${names[segment]}-phalanx-${n}`, tube(...args))),
    ]
  })
  return [...tarsalParts, ...rayParts]
}

const footFit = affine({ from: [237, 401], to: [240, 350], sx: 1.22 })
const footGuides = [loopGuide(oval(244, 560, 18, 26, 0, 10), footFit)]

// Plate assembly.

function plate(id, label, viewBox, parts, guides = []) {
  const seen = new Set()
  const bones = parts.map(({ id: boneId, shapes }) => {
    if (seen.has(boneId)) throw new Error(`Duplicate bone ${boneId} in ${id}`)
    if (!meta.has(boneId)) throw new Error(`Missing description for ${boneId}`)
    seen.add(boneId)
    return { ...meta.get(boneId), paths: shapes.map(toPath) }
  })
  return { id, label, viewBox, bones, guides }
}

const handDesign = rightHand()
const footDesign = rightFoot()
const handPlateRight = handDesign.map((item) => mapPart(item, handFit))
const footPlateRight = footDesign.map((item) => mapPart(item, footFit))
const handInBody = affine({ from: [232, 508], to: [120, 428], sx: 0.185, sy: -0.185, rotate: 7 })
const footInBody = affine({ from: [238, 540], to: [219, 783], sx: -0.27, sy: -0.085 })

const vertebrae = spineLevels.map(vertebra)
const ribs = Array.from({ length: 12 }, (_, index) => rib(index + 1))
const spineGuides = [...spineLevels.flatMap(vertebraGuides), ...sacralForamina]

const bodyParts = [
  ...bothSides([scapula]),
  ...vertebrae.filter(({ id }) => id.startsWith("c")),
  ...skullParts(bodySkullTransform),
  mapPart(hyoid, affine({ from: [240, 400], to: [240, 124], sx: 0.087 })),
  ...vertebrae.filter(({ id }) => !id.startsWith("c")),
  ...bothSides(ribs),
  sternum,
  ...bothSides([clavicle, humerus, ulna, radius]),
  ...bothSides(handDesign.map((item) => mapPart(item, handInBody))),
  ...bothSides([hipBone]),
  sacrum,
  coccyx,
  ...bothSides([femur, patella, tibia, fibula]),
  ...bothSides(footDesign.map((item) => mapPart(item, footInBody))),
]

const spineTransform = affine({ from: [240, 96], to: [240, 16], sx: 2.38 })
const thoraxTransform = affine({ from: [240, 142], to: [240, 12], sx: 2.55 })
const thoracic = vertebrae.filter(({ id }) => id.startsWith("t"))

export const skeletonPlates = [
  plate("body", "全身", [0, 0, 480, 820], bodyParts, [
    ...spineGuides.map((points) => loopGuide(points)),
    ...teeth(bodySkullTransform),
  ]),
  plate("skull-front", "头颅正面", [0, 0, 480, 580], skullParts(skullFrontTransform), [
    ...teeth(skullFrontTransform),
    loopGuide([[176, 282], [190, 276], [187, 285], [174, 292]], skullFrontTransform),
    loopGuide([[304, 282], [290, 276], [293, 285], [306, 292]], skullFrontTransform),
  ]),
  plate("skull-base", "颅底下面观", [0, 0, 480, 600], skullBase, [
    loopGuide(oval(240, 302, 156, 262, 0, 24)),
    loopGuide(oval(206, 446, 7, 15, 12, 8)),
    loopGuide(oval(274, 446, 7, 15, -12, 8)),
  ]),
  plate("ear-hyoid", "听小骨与舌骨", [0, 0, 480, 460], [...bothSides(ossicles), hyoid], [
    lineThrough([[60, 40], [60, 340]]),
    lineThrough([[420, 40], [420, 340]]),
  ]),
  plate("spine", "脊柱正位", [0, 0, 480, 820],
    [...vertebrae, sacrum, coccyx].map((item) => mapPart(item, spineTransform)),
    spineGuides.map((points) => loopGuide(points, spineTransform))),
  plate("thorax", "胸廓正位", [0, 0, 480, 410],
    [...bothSides([scapula]), ...thoracic, ...bothSides(ribs), sternum, ...bothSides([clavicle])].map((item) => mapPart(item, thoraxTransform)),
    thoracic.flatMap((item) => vertebraGuides(level(item.id))).map((points) => loopGuide(points, thoraxTransform))),
  plate("hand-right", "右手掌面", [0, 0, 480, 540], handPlateRight, handGuides),
  plate("hand-left", "左手掌面", [0, 0, 480, 540], handPlateRight.map(mirrorPart),
    handGuides.map(({ d }) => ({ d, transform: "matrix(-1 0 0 1 480 0)" }))),
  plate("foot-right", "右足背面", [0, 0, 480, 700], footPlateRight, footGuides),
  plate("foot-left", "左足背面", [0, 0, 480, 700], footPlateRight.map(mirrorPart),
    footGuides.map(({ d }) => ({ d, transform: "matrix(-1 0 0 1 480 0)" }))),
]
