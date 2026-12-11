import { useCallback, useEffect, useRef, useState } from 'react'
import { driveFrames } from '../utils/frameLoop.js'

/**
 * The resilience categorisation, drawn as the journey in the research's own
 * Figure 1: Original State, down the preparedness arrow, into Adversity, and
 * then the fork. Backwards-thinking returns to the state it started from;
 * forwards-thinking carries on to a new one.
 *
 * A plane makes the trip. It is two-tone leaving the Original State, it breaks
 * on impact, and the two halves become two planes: the green one flies the
 * return arc and picks its burgundy back up on the way, ending exactly as it
 * started. The burgundy one flies on and deepens, ending somewhere it has not
 * been before.
 *
 * ON THE COLOURS. Green against burgundy cannot be made colourblind-safe:
 * normal vision separates them easily (delta-E 29) but deuteranopia collapses
 * them to delta-E 3, and no restepping fixes it, because it is the hue pair
 * itself. They are kept because they are the author's, and because nothing here
 * rests on telling them apart: the two planes are on separate paths, travelling
 * in opposite directions, under their own labels. The transformation is carried
 * a second way as well, by how completely each plane is filled, which survives
 * both colourblindness and greyscale printing.
 */

const VB = { w: 920, h: 480 }

const NODES = {
  origin: { x: 430, y: 116, r: 46, label: ['Original', 'State'] },
  adversity: { x: 430, y: 386, r: 46, label: ['Adversity'] },
  future: { x: 812, y: 386, r: 46, label: ['New', 'state'] },
}

/* The opening circuit. Flattened, because a circle wide enough to clear the
   node is taller than the frame, and because a turn seen from above reads as
   an ellipse anyway. It closes at its own lowest point, which is exactly where
   the descent begins, so the two join without a seam. */
const ORBIT = { rx: 96, ry: 66 }

/* The three journeys. Each is sampled with getPointAtLength, so the plane
   follows the drawn line exactly rather than a second copy of the maths. */
const PATHS = {
  orbit: [
    `M ${NODES.origin.x} ${NODES.origin.y + ORBIT.ry}`,
    `A ${ORBIT.rx} ${ORBIT.ry} 0 0 0 ${NODES.origin.x + ORBIT.rx} ${NODES.origin.y}`,
    `A ${ORBIT.rx} ${ORBIT.ry} 0 0 0 ${NODES.origin.x} ${NODES.origin.y - ORBIT.ry}`,
    `A ${ORBIT.rx} ${ORBIT.ry} 0 0 0 ${NODES.origin.x - ORBIT.rx} ${NODES.origin.y}`,
    `A ${ORBIT.rx} ${ORBIT.ry} 0 0 0 ${NODES.origin.x} ${NODES.origin.y + ORBIT.ry}`,
  ].join(' '),
  fall: `M ${NODES.origin.x} ${NODES.origin.y + ORBIT.ry} L ${NODES.adversity.x} ${NODES.adversity.y - NODES.adversity.r - 8}`,
  back: `M ${NODES.adversity.x - 36} ${NODES.adversity.y - 28} C 250 350, 132 338, 132 258 C 132 178, 268 124, ${NODES.origin.x - NODES.origin.r - 26} ${NODES.origin.y}`,
  forward: `M ${NODES.adversity.x + NODES.adversity.r + 6} ${NODES.adversity.y} L ${NODES.future.x - NODES.future.r - 20} ${NODES.future.y}`,
}

/* Aircraft seen from above, nose at +x, split along the centreline so each
   half carries its own colour. Written once for the upper half and mirrored,
   so the two can never drift out of register. */
const HALF = [
  [22, 0],
  [9, -2.6],
  [4, -3],
  [-6, -19],
  [-11.5, -19],
  [-9, -3.3],
  [-16, -3],
  [-19, -10.5],
  [-23.5, -10.5],
  [-21.5, -2.9],
  [-24, -1.6],
  [-24, 0],
]
const toPath = (pts) => 'M' + pts.map(([x, y]) => x + ' ' + y).join(' L') + ' Z'
const PLANE_TOP = toPath(HALF)
const PLANE_BOT = toPath(HALF.map(([x, y]) => [x, -y]))

/* The adversity shell, split longways. One jagged seam runs top to bottom and
   is shared by both halves, so they interlock until the impact and read as one
   broken thing afterwards. Sweep 0 wraps the left, sweep 1 the right. */
const SEAM = [
  [0, -46],
  [-7, -34],
  [5, -22],
  [-6, -10],
  [6, 2],
  [-5, 14],
  [7, 26],
  [-4, 36],
  [0, 46],
]
const seamPath = 'M' + SEAM.map(([x, y]) => x + ' ' + y).join(' L')
const SHELL_L = seamPath + ' A 46 46 0 0 0 0 -46 Z'
const SHELL_R = seamPath + ' A 46 46 0 0 1 0 -46 Z'

const T = {
  orbit: [0, 0.18], // one circuit of the Original State
  fall: [0.18, 0.3], // then the descent
  rattle: [0.3, 0.5], // the shell shakes itself apart, coping
  split: [0.5, 0.64], // it parts longways, all the way, and stays put
  drop: [0.64, 0.76], // only then do the halves fall off the frame
  branch: [0.76, 1], // and only then do the two planes leave
}
const RUN_MS = 9800

const DEFS = [
  {
    id: 'prep',
    term: 'Anticipation',
    where: 'the preparedness arrow',
    detail: 'Detecting critical developments inside the firm and in its environment.',
  },
  {
    id: 'adv',
    term: 'Coping',
    where: 'at the adversity',
    detail:
      'Accepting the adversity, then implementing solutions. Both paths get this far.',
  },
  {
    id: 'adapt',
    term: 'Adaptation',
    where: 'the forwards route only',
    detail: 'Reflection and learning, then change. Only one of the two paths goes here.',
  },
]

const BRANCHES = [
  {
    id: 'back',
    name: 'Backwards-thinking resilience',
    tone: 'back',
    caption:
      'Emphasis is placed on bouncing back, on returning to a certain pre-existing state of equilibrium. The Latin resilio, from which resilience derives, means to jump back. Learning can still occur here; change is not implemented.',
  },
  {
    id: 'fwd',
    name: 'Forwards-thinking resilience',
    tone: 'fwd',
    caption:
      'Turning challenges into opportunities for growth and innovation, with the intent of creating a superior performance than was previously being experienced. It carries its own risk: innovations can cause their own disruptions, and Duchek reports that two out of three change initiatives fail.',
  },
]

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const span = ([a, b], t) => clamp01((t - a) / (b - a))
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a, b, t) => {
  const [x, y] = [hex(a), hex(b)]
  return (
    '#' +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * clamp01(t))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

/* THE ONE VISUAL THAT RUNS WHATEVER THE VISITOR HAS ASKED FOR.

   Everywhere else on the site, prefers-reduced-motion is honoured: the charts
   arrive drawn, the spheres hold still, the migration map opens paused. This
   one is a deliberate exception, chosen by the site's owner.

   The reason it is defensible is that the flight is not decoration here, it is
   the argument. The two definitions of resilience differ only in where they go
   after the adversity, so the plane going back where it came from and the
   plane carrying on to somewhere new is the whole point being made. A still
   frame of it shows two planes already parked and says nothing.

   It is also, as motion goes, about as mild as it gets: one small aircraft
   tracing a line over ten seconds, in a box, with no flashing, no parallax and
   no full-screen movement. */
export default function ResilienceFork() {
  const [runId, setRunId] = useState(0)
  const [focus, setFocus] = useState(null)

  const orbitRef = useRef(null)
  const fallRef = useRef(null)
  const backRef = useRef(null)
  const fwdRef = useRef(null)
  const planeRef = useRef(null)
  const greenRef = useRef(null)
  const burgRef = useRef(null)
  const crackRef = useRef(null)
  const eggRef = useRef(null)
  const shellLRef = useRef(null)
  const shellRRef = useRef(null)
  const advLabelRef = useRef(null)
  const copingRef = useRef(null)
  /* The theme watcher repaints the frame that is already on screen, so these
     three are how it reaches the running animation without restarting it. */
  const colorsRef = useRef(null)
  const readColorsRef = useRef(null)
  const frameRef = useRef(null)
  const lastTRef = useRef(0)

  useEffect(() => {
    const orbit = orbitRef.current
    const fall = fallRef.current
    const back = backRef.current
    const fwd = fwdRef.current
    if (!orbit || !fall || !back || !fwd) return undefined

    /* Read fresh rather than once: the tokens change with the theme, and the
       light burgundy sits at 1.3:1 on the dark surface. */
    const readColors = () => {
      const cs = window.getComputedStyle(fall.ownerSVGElement)
      const pick = (name, fallback) => cs.getPropertyValue(name).trim() || fallback
      colorsRef.current = {
        GREEN: pick('--rf-green', '#1b8f5f'),
        BURG: pick('--rf-burgundy', '#8c2740'),
        DEEP: pick('--rf-burgundy-deep', '#5e1526'),
        PALE: pick('--rf-pale', '#d3d8d4'),
        INK: pick('--ink', '#0b0b0b'),
      }
    }
    readColors()
    readColorsRef.current = readColors

    const L = {
      orbit: orbit.getTotalLength(),
      fall: fall.getTotalLength(),
      back: back.getTotalLength(),
      fwd: fwd.getTotalLength(),
    }

    /* Place a group on a path and turn it to face the direction of travel. */
    const put = (el, path, len, u, scale) => {
      const d = clamp01(u) * len
      const p = path.getPointAtLength(d)
      const q = path.getPointAtLength(Math.min(len, d + 1.5))
      const a = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI
      el.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${a}) scale(${scale})`)
    }

    const paint = (el, top, bottom) => {
      el.querySelector('.rf-plane-top').setAttribute('fill', top)
      el.querySelector('.rf-plane-bot').setAttribute('fill', bottom)
    }

    const frame = (t) => {
      lastTRef.current = t
      const { GREEN, BURG, DEEP, PALE, INK } = colorsRef.current
      const whole = planeRef.current
      const green = greenRef.current
      const burg = burgRef.current
      const crack = crackRef.current
      if (!whole || !green || !burg) return

      const egg = eggRef.current
      const shellL = shellLRef.current
      const shellR = shellRRef.current
      const label = advLabelRef.current
      const coping = copingRef.current

      const flying = t < T.rattle[0]
      const branching = t >= T.branch[0]
      whole.style.opacity = flying ? '1' : '0'
      /* The halves exist from the moment of impact. They are behind the shell
         in paint order, so they are simply hidden by it until it opens. */
      green.style.opacity = flying ? '0' : '1'
      burg.style.opacity = flying ? '0' : '1'

      if (flying) {
        /* A steady circuit, then an eased descent. Easing the circuit too would
           make the plane hesitate at the top of the turn. */
        const onOrbit = t < T.fall[0]
        const track = onOrbit ? orbit : fall
        const len = onOrbit ? L.orbit : L.fall
        const u = onOrbit ? span(T.orbit, t) : ease(span(T.fall, t))
        put(whole, track, len, u, 0.86)
        paint(whole, GREEN, BURG)
        if (crack) crack.style.opacity = '0'
        egg?.removeAttribute('transform')
        shellL?.removeAttribute('transform')
        shellR?.removeAttribute('transform')
        if (label) {
          label.setAttribute('y', '5')
          label.setAttribute('fill', '#ffffff')
        }
        if (coping) coping.style.opacity = '0'
        return
      }

      if (t < T.split[0]) {
        /* Coping: the shell rattles harder and harder and turns a full circle,
           finishing upright so the split starts from a still egg. */
        const r = span(T.rattle, t)
        const amp = 2 + 5 * r
        const jx = Math.sin(r * 46) * amp
        const jy = Math.cos(r * 37) * amp * 0.7
        egg?.setAttribute(
          'transform',
          `translate(${jx.toFixed(2)} ${jy.toFixed(2)}) rotate(${(r * r * 360).toFixed(1)})`,
        )
        shellL?.removeAttribute('transform')
        shellR?.removeAttribute('transform')
        if (crack) crack.style.opacity = '0'
        if (label) {
          label.setAttribute('y', '10')
          label.setAttribute('fill', '#ffffff')
        }
        if (coping) {
          coping.style.opacity = '1'
          coping.setAttribute('fill', '#ffffff')
        }
      } else {
        egg?.removeAttribute('transform')
        const sp = ease(span(T.split, t))
        const dp = t >= T.drop[0] ? ease(span(T.drop, t)) : 0

        /* Part first, all the way, and only then fall. Separating and dropping
           at once read as one motion and you never saw it come apart. */
        const dx = 78 * sp + 26 * dp
        const dy = -4 * sp + 400 * dp
        const rot = 12 * sp + 52 * dp
        shellL?.setAttribute(
          'transform',
          `translate(${(-dx).toFixed(1)} ${dy.toFixed(1)}) rotate(${(-rot).toFixed(1)})`,
        )
        shellR?.setAttribute(
          'transform',
          `translate(${dx.toFixed(1)} ${dy.toFixed(1)}) rotate(${rot.toFixed(1)})`,
        )

        if (crack) {
          crack.style.opacity = String(Math.max(0, 1 - dp * 1.4))
          crack.setAttribute('transform', `translate(0 ${(300 * dp).toFixed(1)})`)
        }
        const ink = sp > 0.45 ? INK : '#ffffff'
        if (label) {
          label.setAttribute('y', '10')
          label.setAttribute('fill', ink)
        }
        if (coping) {
          coping.style.opacity = '1'
          coping.setAttribute('fill', ink)
        }
      }

      if (t < T.branch[0]) {
        const emerge = ease(span(T.split, t))
        const seat = (el, path) => {
          const head = path.getPointAtLength(0)
          const next = path.getPointAtLength(1.5)
          const a = (Math.atan2(next.y - head.y, next.x - head.x) * 180) / Math.PI
          const x = NODES.adversity.x + (head.x - NODES.adversity.x) * emerge
          const y = NODES.adversity.y + (head.y - NODES.adversity.y) * emerge
          el.setAttribute(
            'transform',
            `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)}) scale(0.62)`,
          )
        }
        seat(green, back)
        seat(burg, fwd)
        paint(green, GREEN, PALE)
        paint(burg, PALE, BURG)
        return
      }

      const b = ease(span(T.branch, t))

      /* The green half flies the return arc and picks its burgundy back up,
         arriving exactly as it left. Fill completeness carries the same story
         for anyone who cannot separate the two hues. */
      put(green, back, L.back, b, 0.62 + 0.24 * b)
      paint(green, GREEN, mix(PALE, BURG, b))

      /* The burgundy half flies on and deepens. */
      put(burg, fwd, L.fwd, b, 0.62 + 0.36 * b)
      paint(burg, mix(PALE, BURG, Math.min(1, b * 1.6)), mix(BURG, DEEP, b))
    }

    frameRef.current = frame

    let settled = false
    const t0 = performance.now()
    const finish = () => {
      if (settled) return
      settled = true
      frame(1)
    }
    frame(0)
    /* A timer takes the loop over when the browser is not serving animation
       frames, so the plane still flies rather than arriving already landed. */
    const stop = driveFrames((now) => {
      const t = Math.min(1, (now - t0) / RUN_MS)
      frame(t)
      if (t < 1) return true
      finish()
      return false
    })
    /* And if neither is running, the plane still leaves. */
    const failsafe = setTimeout(finish, RUN_MS + 500)
    return () => {
      stop()
      clearTimeout(failsafe)
    }
  }, [runId])

  useEffect(() => {
    const repaint = () => {
      readColorsRef.current?.()
      frameRef.current?.(lastTRef.current)
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', repaint)
    const mo = new MutationObserver(repaint)
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    return () => {
      mq.removeEventListener('change', repaint)
      mo.disconnect()
    }
  }, [])

  const replay = useCallback(() => setRunId((n) => n + 1), [])
  const dim = (id) => (focus && focus !== id ? 'true' : undefined)

  return (
    <figure className="rfork">
      <figcaption className="rfork-head">
        <h3 className="rfork-title">Where the two definitions diverge</h3>
        <p className="rfork-sub">
          Both readings need an adversity and both prepare for it. What separates them is
          where they go afterwards.
        </p>
      </figcaption>

      <div className="rfork-plot">
        <svg
          viewBox={`0 0 ${VB.w} ${VB.h}`}
          role="img"
          aria-label="A plane leaves the Original State and strikes the Adversity. The adversity rattles and turns while the organisation copes, then splits longways and falls away. Only then do the two halves of the plane leave: one back to the Original State, the other on to a New state"
        >
          <defs>
            <marker
              id="rfArrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 z" className="rf-arrowhead" />
            </marker>
          </defs>

          <path ref={orbitRef} d={PATHS.orbit} fill="none" stroke="none" aria-hidden="true" />
          <path
            ref={fallRef}
            className="rf-route rf-route--fall"
            d={PATHS.fall}
            markerEnd="url(#rfArrow)"
          />
          <g data-tone="back" data-dim={dim('back')}>
            <path ref={backRef} className="rf-route rf-route--branch" d={PATHS.back} />
          </g>
          <g data-tone="fwd" data-dim={dim('fwd')}>
            <path ref={fwdRef} className="rf-route rf-route--branch" d={PATHS.forward} />
          </g>

          {/* Nodes are deliberately neutral: the green and the burgundy belong
              to the plane, and a coloured node would compete with it. */}
          {Object.entries(NODES)
            .filter(([k]) => k !== 'adversity')
            .map(([k, n]) => (
              <g className="rf-node" key={k}>
                <circle cx={n.x} cy={n.y} r={n.r} />
                {n.label.map((line, i) => (
                  <text
                    key={line}
                    x={n.x}
                    y={n.y + (i - (n.label.length - 1) / 2) * 19 + 5}
                    textAnchor="middle"
                  >
                    {line}
                  </text>
                ))}
              </g>
            ))}

          {/* Painted before the shell, so the shell hides them. The halves are
              already there through the impact; the split is what reveals them. */}
          <g ref={planeRef} className="rf-plane">
            <path className="rf-plane-top" d={PLANE_TOP} />
            <path className="rf-plane-bot" d={PLANE_BOT} />
          </g>
          <g
            ref={greenRef}
            className="rf-plane"
            data-dim={dim('back')}
            style={{ opacity: 0 }}
          >
            <path className="rf-plane-top" d={PLANE_TOP} />
            <path className="rf-plane-bot" d={PLANE_BOT} />
          </g>
          <g
            ref={burgRef}
            className="rf-plane"
            data-dim={dim('fwd')}
            style={{ opacity: 0 }}
          >
            <path className="rf-plane-top" d={PLANE_TOP} />
            <path className="rf-plane-bot" d={PLANE_BOT} />
          </g>

          {/* The adversity is two interlocking shells sharing one jagged seam.
              On impact they part and the word sits in the opening. */}
          <g
            className="rf-node rf-node--shell"
            transform={`translate(${NODES.adversity.x} ${NODES.adversity.y})`}
          >
            {/* The shell rattles and turns inside this group; the label sits
                outside it, so the word stays upright and readable. */}
            <g ref={eggRef}>
              <g ref={shellLRef}>
                <path d={SHELL_L} />
              </g>
              <g ref={shellRRef}>
                <path d={SHELL_R} />
              </g>
            </g>
            <text
              ref={copingRef}
              className="rf-coping"
              x="0"
              y="-8"
              textAnchor="middle"
              fill="#ffffff"
              style={{ opacity: 0 }}
            >
              Coping with
            </text>
            <text ref={advLabelRef} x="0" y="5" textAnchor="middle" fill="#ffffff">
              Adversity
            </text>
          </g>

          {/* Shards thrown off by the impact. The break itself is the seam. */}
          <g ref={crackRef} className="rf-crack" style={{ opacity: 0 }}>
            <circle cx={NODES.adversity.x - 62} cy={NODES.adversity.y - 44} r="3" />
            <circle cx={NODES.adversity.x + 44} cy={NODES.adversity.y - 52} r="2.5" />
            <circle cx={NODES.adversity.x - 10} cy={NODES.adversity.y - 74} r="2" />
            <circle cx={NODES.adversity.x + 20} cy={NODES.adversity.y - 70} r="1.8" />
          </g>

          <g className="rf-routelabel">
            <text x={NODES.origin.x + 14} y={(NODES.origin.y + NODES.adversity.y) / 2}>
              Preparedness
            </text>
          </g>
          <g className="rf-routelabel" data-tone="fwd" data-dim={dim('fwd')}>
            <text x={600} y={NODES.adversity.y - 20} textAnchor="middle">
              Forwards-thinking resilience
            </text>
            <text x={600} y={NODES.adversity.y + 32} textAnchor="middle">
              Adaptation and innovation
            </text>
          </g>
          <g className="rf-routelabel" data-tone="back" data-dim={dim('back')}>
            <text x={276} y={246} textAnchor="middle">
              Return to original state
            </text>
            <text x={276} y={266} textAnchor="middle">
              Backwards-thinking resilience
            </text>
          </g>
        </svg>
      </div>

      <div className="rfork-defs">
        {DEFS.map((d) => (
          <div className="rfork-def" key={d.id}>
            <p className="rfork-term">
              {d.term}
              <span className="rfork-where">{d.where}</span>
            </p>
            <p className="rfork-detail">{d.detail}</p>
          </div>
        ))}
      </div>

      <div className="rfork-controls">
        <div className="rfork-picks" role="group" aria-label="Focus a path">
          {BRANCHES.map((b) => (
            <button
              key={b.id}
              type="button"
              className="rfork-pick"
              data-tone={b.tone}
              aria-pressed={focus === b.id}
              onClick={() => setFocus(focus === b.id ? null : b.id)}
            >
              <span className="rfork-swatch" data-tone={b.tone} />
              {b.name}
            </button>
          ))}
        </div>
        <button type="button" className="rfork-replay" onClick={replay}>
          Replay
        </button>
      </div>

      {BRANCHES.filter((b) => !focus || focus === b.id).map((b) => (
        <p className="rfork-caption" key={b.id} data-tone={b.tone}>
          <b>{b.name}</b>
          {b.caption}
        </p>
      ))}

      <p className="rfork-foot">
        After the categorisation in Weking, P&eacute;rez and Schaffer (2021), with the
        stages from Duchek (2019). A diagram of the argument, not measured data.
      </p>
    </figure>
  )
}
