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

export function AtlasBackground() {
  return (
    <div className="atlas-background" aria-hidden="true">
      <svg viewBox="0 0 380 590" fill="none">
        <g stroke="currentColor" strokeWidth="1">
          <path d="M238 9c-49 45-77 100-74 157 4 63 55 80 55 125s-57 74-53 144c4 53 33 101 75 145" />
          <path d="M278 9c-43 66-60 110-48 161 10 42 52 66 52 120 0 55-44 79-47 134-4 47 16 100 49 154" />
          <path d="M317 15c-34 64-42 109-31 152 12 44 47 71 46 123s-37 92-39 135c-3 50 9 92 36 137" />
          <path d="M131 158h218M131 431h218M84 292h272M289 70v446" strokeDasharray="3 7" />
          <circle cx="250" cy="292" r="79" /><circle cx="250" cy="292" r="92" />
          <circle cx="250" cy="292" r="14" />
        </g>
      </svg>
    </div>
  )
}

export function AnatomyMark() {
  return <Spine className="nav-spine" />
}

export function BoneLoading({ message }) {
  return (
    <div className="loading-row flex items-center gap-4" role="status">
      <Spine className="loading-spine" drawing />
      <span>{message}</span>
    </div>
  )
}

export function AtlasPlate() {
  return (
    <svg className="atlas-plate" viewBox="0 0 190 219" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1" opacity=".45">
        <path d="M13 34h164M13 183h164M95 8v203M18 110h154" strokeDasharray="3 5" />
        <circle cx="95" cy="113" r="59" /><circle cx="95" cy="113" r="68" opacity=".42" />
      </g>
      <g stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M71 25c2 28 5 37-7 49-11 11-12 28-3 37 7 7 17 5 25-1 6-5 12-5 18-1 14 10 31 4 33-10 2-14-8-25-15-32-8-9-5-28-4-42" />
        <path d="M69 126c8-4 16-2 23 0 9 2 17-5 27-1 6 2 9 7 7 13-3 10-15 15-20 24-4 8-4 16-4 33M71 126c-9 1-12 8-7 15 6 8 11 16 11 25l-2 29" />
        <path d="M45 86c-10 8-13 28-3 38 6 6 14 3 16-5 3-10-4-33-13-33ZM133 142c8-5 18 2 16 10-2 9-10 22-10 43" />
      </g>
    </svg>
  )
}
