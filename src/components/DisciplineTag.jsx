import { disciplines } from '../data/cv.js'

/**
 * A discipline label. The coloured dot is reinforcement only — the text label
 * always ships with it, so the colour never has to carry the meaning alone.
 * (Light-mode tourism sits below 3:1 against the surface by design.)
 *
 * Some work sits in two areas at once. Passing `id2` names both, joined by a
 * slash, and splits the dot diagonally between the two colours. The text still
 * carries it: the split dot adds nothing a reader has to decode.
 */
export default function DisciplineTag({ id, id2, className = '' }) {
  const d = disciplines[id]
  if (!d) return null
  const d2 = id2 && id2 !== id ? disciplines[id2] : null
  return (
    <span
      className={`tag-disc ${className}`}
      data-discipline={id}
      data-discipline-2={d2 ? id2 : undefined}
    >
      {d2 ? `${d.label} / ${d2.label}` : d.label}
    </span>
  )
}
