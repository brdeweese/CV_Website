/**
 * Drives an animation, with a timer standing in whenever animation frames are
 * not arriving.
 *
 * Chrome declines to serve requestAnimationFrame to a window it has decided is
 * not worth painting often: a background tab, an occluded window, a page under
 * Energy Saver on battery. Measured on this site, a throttled tab was getting
 * one or two frames a second. Some embedded browsers never serve a frame at
 * all.
 *
 * Every visual here already carried a timeout that forced the closing frame, so
 * the worst case was never a blank chart. It was a chart that simply appeared,
 * fully drawn, having skipped its growth. This keeps the growth.
 *
 * WHY A WATCHDOG RATHER THAN A CHECK AT THE START. Frames can stop at any
 * moment, not only before the first one: the visitor switches tab, another
 * window covers this one, the battery drops and the browser starts saving
 * power. A loop that asked once whether frames were coming would stall for good
 * the moment they stopped, because the only thing scheduling the next frame is
 * the frame before it. So the check repeats for as long as the loop runs, and
 * the two drivers hand back and forth as the browser changes its mind.
 *
 * The timer is deliberately coarser than a display refresh. It stands in for a
 * browser that has chosen not to paint often, so asking it for sixty steps a
 * second would only burn work that is never shown.
 */

/** About thirty steps a second. */
const FALLBACK_MS = 33

/** How often to ask whether frames are still arriving. */
const CHECK_MS = 200

/**
 * Calls `step(now)` repeatedly until it returns false.
 *
 * `now` is a `performance.now()` reading whichever driver is running, so a
 * caller measuring elapsed time behaves the same either way. A caller counting
 * frames instead simply runs at the timer's pace while the timer has it.
 *
 * Returns a function that stops the loop. Calling it more than once is safe.
 */
export function driveFrames(step) {
  const hasRaf = typeof requestAnimationFrame === 'function'

  let raf = 0
  let timer = 0
  let watchdog = 0
  let framesSeen = 0
  let onTimer = false
  let stopped = false

  const stop = () => {
    if (stopped) return
    stopped = true
    if (hasRaf) cancelAnimationFrame(raf)
    window.clearInterval(timer)
    window.clearInterval(watchdog)
  }

  const run = (now) => {
    if (stopped) return false
    if (step(now) === false) {
      stop()
      return false
    }
    return true
  }

  /* Frames keep being requested even while the timer is driving, because a
     frame arriving is the only sign that the browser is painting again. */
  const tick = (now) => {
    framesSeen += 1
    if (stopped) return
    if (!onTimer && !run(now)) return
    raf = requestAnimationFrame(tick)
  }

  if (hasRaf) raf = requestAnimationFrame(tick)

  watchdog = window.setInterval(() => {
    if (stopped) return
    const seen = framesSeen
    framesSeen = 0

    if (!onTimer && seen === 0) {
      onTimer = true
      timer = window.setInterval(() => run(performance.now()), FALLBACK_MS)
    } else if (onTimer && seen > 0) {
      onTimer = false
      window.clearInterval(timer)
      timer = 0
    }
  }, CHECK_MS)

  return stop
}
