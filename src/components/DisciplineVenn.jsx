/**
 * The four areas the work sits across, drawn as overlapping sets.
 *
 * COLOUR NOTE: all four circles now carry discipline colours. The fourth slot
 * used ink because an earlier test found violet collapsing onto the dark-mode
 * blue at ΔE 1.9 for red-blind viewers. That holds for a BLUE-leaning violet
 * (#a97ae8 measures ΔE 2.9 against the dark blue under protanopia) but not for
 * the redder #7d5fa8 / #9d82c4 now in use, which measures ΔE 20.7 at its worst
 * across normal vision, protanopia, deuteranopia and tritanopia in both modes.
 * That is well clear of the palette's own limiting pair, economics against
 * tourism under tritanopia at ΔE 4.3, so the fourth hue is not the thing a
 * reader would struggle with first.
 *
 * Every circle is directly labelled regardless, so identity never depends on
 * colour.
 *
 * Illustrative, not quantitative: the circles are equal and evenly placed, so
 * no area encodes a magnitude. Every circle is directly labelled, so identity
 * never depends on colour.
 */

const R = 48

// The viewBox is wider than the circles need, so the longest label
// ("Tourism Industry") has room to sit outside them without clipping.
const CIRCLES = [
  { key: 'economics', cx: 158, cy: 82, tone: 'accent', discipline: 'economics' },
  { key: 'data', cx: 222, cy: 82, tone: 'accent', discipline: 'data' },
  { key: 'tourism', cx: 158, cy: 138, tone: 'accent', discipline: 'tourism' },
  { key: 'lecturing', cx: 222, cy: 138, tone: 'accent', discipline: 'teaching' },
]

export default function DisciplineVenn() {
  return (
    <svg
      className="venn"
      viewBox="0 0 380 240"
      role="img"
      aria-label="Four overlapping circles labelled Economics, Data Science, Tourism Industry Analysis, and Lecturing and Research, meeting in the middle."
    >
      {CIRCLES.map((c) => (
        <circle
          key={c.key}
          className="venn-circle"
          data-discipline={c.discipline}
          cx={c.cx}
          cy={c.cy}
          r={R}
        />
      ))}

      {/* Where all four meet */}
      <circle className="venn-core" cx="190" cy="110" r="4" />

      <text className="venn-label" x="144" y="26" textAnchor="end">
        Economics
      </text>
      <text className="venn-label" x="236" y="26" textAnchor="start">
        Data Science
      </text>

      <text className="venn-label" x="144" y="206" textAnchor="end">
        Tourism Industry
        <tspan x="144" dy="18">
          Analysis
        </tspan>
      </text>
      <text className="venn-label" x="236" y="206" textAnchor="start">
        Lecturing &amp;
        <tspan x="236" dy="18">
          Research
        </tspan>
      </text>
    </svg>
  )
}
