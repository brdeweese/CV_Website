import { useMemo } from 'react'
import { disciplines, education, experience } from '../data/cv.js'
import { formatPeriod, formatYears, periodPoints } from '../utils/period.js'

/**
 * Career timeline — a span chart of roles over real calendar years.
 *
 * Form choice: the data's job is duration and overlap over time, which is a
 * span/Gantt form, not a magnitude comparison. Nothing here is estimated; every
 * bar is drawn straight from the start/end years in cv.js.
 *
 * Degrees sit on the same axis as the roles, because the gaps between jobs are
 * mostly study and a chart of roles alone implies they were empty. A degree is
 * drawn outlined rather than filled so the two never read as the same thing,
 * and its row says "MSc ..." in full, so the distinction does not rest on the
 * outline alone. Only an entry that HAS a start appears, so an undated one is
 * left out rather than drawn at a guessed position, as is one marked
 * hideFromTimeline.
 *
 * Accessibility: the same information appears immediately below as a text list
 * with explicit date ranges, which serves as the table view. Each bar also
 * carries a <title> for hover and screen readers, and every colour is paired
 * with a written label in the legend.
 */

const VB_W = 900
const LABEL_W = 236
const PLOT_X = LABEL_W + 26
const PLOT_W = VB_W - PLOT_X - 16
const PLOT_RIGHT = PLOT_X + PLOT_W
/* Rough width of a character in the small label face, used only to decide
   which side of the bar its date sits on. It does not have to be exact: being
   a few pixels out flips the label early, which is harmless, where being
   clipped at the edge of the chart is not. */
const LABEL_CH = 7
const HEADER_H = 34
const ROW_H = 56
const PAD_B = 16
const BAR_H = 18

export default function CareerTimeline() {
  const { rows, minYear, maxYear, ticks, nowPos, height } = useMemo(() => {
    const now = new Date()
    const nowYear = now.getFullYear() + now.getMonth() / 12

    const items = [
      ...experience,
      ...education
        .filter((d) => d.start != null && !d.hideFromTimeline)
        .map((d) => ({ ...d, role: d.degree, study: true })),
    ].sort((a, b) => periodPoints(b, nowYear).start - periodPoints(a, nowYear).start)

    const points = items.map((e) => periodPoints(e, nowYear))
    const starts = points.map((p) => p.start)
    const ends = points.map((p) => p.end)

    const min = Math.floor(Math.min(...starts))
    // Headroom past the newest bar, but not so much that an extra, empty
    // calendar year appears on the axis.
    const max = Math.max(...ends, nowYear) + 0.3

    const scale = (year) => PLOT_X + ((year - min) / (max - min)) * PLOT_W

    const built = items.map((e, i) => {
      const x1 = scale(points[i].start)
      const x2 = scale(points[i].end)
      return {
        ...e,
        rowTop: HEADER_H + i * ROW_H,
        x: x1,
        // Floor the width so a role lasting a single month stays visible.
        width: Math.max(x2 - x1, 6),
        /* Years on the chart, the full dates in the hover title and in the
           prose list below. */
        rangeLabel: formatYears(e),
        exact: formatPeriod(e),
        /* The newest role starts at the right-hand end of the chart, so its
           date would otherwise run off the edge. Labels that would overflow
           are hung from the right instead, ending where the plot ends. */
        labelFromRight: x1 + formatYears(e).length * LABEL_CH > PLOT_RIGHT,
      }
    })

    const tickList = []
    for (let y = min; y <= Math.floor(max); y += 1) {
      tickList.push({ year: y, x: scale(y) })
    }

    return {
      rows: built,
      minYear: min,
      maxYear: max,
      ticks: tickList,
      nowPos: scale(nowYear),
      height: HEADER_H + items.length * ROW_H + PAD_B,
    }
  }, [])

  /* A role can sit in two areas. Each distinct pair needs one stripe
     pattern, not one per row. */
  const slashPairs = useMemo(
    () =>
      [
        ...new Set(
          rows
            .filter((r) => r.discipline2)
            .map((r) => `${r.discipline}|${r.discipline2}`)
        ),
      ].map((k) => k.split('|')),
    [rows]
  )

  return (
    <figure className="tl reveal">
      <div className="tl-head">
        <figcaption className="tl-title">Roles and study over time</figcaption>
        <div className="tl-legend">
          {Object.values(disciplines).map((d) => (
            <span key={d.id} className="tag-disc" data-discipline={d.id}>
              {d.label}
            </span>
          ))}
          <span className="tag-disc tag-disc--study">Degree (outlined)</span>
        </div>
      </div>

      <div className="tl-scroll">
        <svg
          className="tl-svg"
          viewBox={`0 0 ${VB_W} ${height}`}
          role="img"
          aria-label={`Timeline of ${rows.length} roles and degrees from ${minYear} to the present. The same dates are listed as text below.`}
        >
          {/* Year gridlines and ticks */}
          {ticks.map((t) => (
            <g key={t.year}>
              <line
                className="tl-grid"
                x1={t.x}
                y1={HEADER_H - 12}
                x2={t.x}
                y2={height - PAD_B}
              />
              <text className="tl-tick" x={t.x} y={HEADER_H - 20} textAnchor="middle">
                {t.year}
              </text>
            </g>
          ))}

          {/* "Now" marker */}
          <line
            className="tl-axis"
            x1={nowPos}
            y1={HEADER_H - 12}
            x2={nowPos}
            y2={height - PAD_B}
            strokeDasharray="3 3"
          />

          {/* A role in two areas is slashed between both colours. The tag
              beside the entry names both in words, so the stripes are
              reinforcement and never the only signal. */}
          <defs>
            {slashPairs.map(([a, b]) => (
              <pattern
                key={`${a}-${b}`}
                id={`tl-slash-${a}-${b}`}
                width="9"
                height="9"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-45)"
              >
                <rect width="9" height="9" fill={`var(--${a})`} />
                <rect width="4.5" height="9" fill={`var(--${b})`} />
              </pattern>
            ))}
          </defs>

          {/* Baseline under the plot */}
          <line
            className="tl-axis"
            x1={PLOT_X}
            y1={height - PAD_B}
            x2={PLOT_X + PLOT_W}
            y2={height - PAD_B}
          />

          {rows.map((r) => (
            <g
              className="tl-row"
              key={r.id}
              data-discipline={r.discipline}
              data-discipline-2={r.discipline2}
            >
              {/* Full-width transparent hit target, larger than the bar itself */}
              <rect x="0" y={r.rowTop} width={VB_W} height={ROW_H} fill="transparent" />

              <text className="tl-label" x="0" y={r.rowTop + 26}>
                {r.role}
              </text>
              <text className="tl-sub" x="0" y={r.rowTop + 42}>
                {(r.timelineOrg || r.org).toUpperCase()}
              </text>

              {/* Direct label above the bar — no reliance on colour alone */}
              <text
                className="tl-sub"
                x={r.labelFromRight ? PLOT_RIGHT : r.x}
                textAnchor={r.labelFromRight ? 'end' : undefined}
                y={r.rowTop + 18}
              >
                {r.rangeLabel}
              </text>

              <rect
                className={`tl-bar${r.study ? ' tl-bar--study' : ''}`}
                x={r.x}
                y={r.rowTop + 24}
                width={r.width}
                height={BAR_H}
                rx="4"
                fill={
                  r.discipline2
                    ? `url(#tl-slash-${r.discipline}-${r.discipline2})`
                    : 'var(--accent)'
                }
              >
                <title>{`${r.role}, ${r.org} — ${r.exact}`}</title>
              </rect>
            </g>
          ))}
        </svg>
      </div>
    </figure>
  )
}
