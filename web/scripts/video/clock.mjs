// The page's virtual clock, for filming the game frame by frame on a machine that draws 3D in software (a few
// images a second): the page never sees real time once filming starts. Installed by Playwright before any of the
// page's own scripts (page.addInitScript(installClock, { epoch })), it replaces performance.now, Date,
// requestAnimationFrame, setTimeout and setInterval, and steers the CSS / Web animations.
//
// Two modes:
//   - live (from the page's load until freeze()): time follows the real clock, so the page loads, fetches and
//     mounts normally; its timers and frames are run by a small pump on the real clock.
//   - frozen (after freeze()): time only moves when the film asks, window.__vclock.step(ms): the timers due
//     run, then one animation frame (React Three Fiber's loop, every useFrame) with the new time, and the CSS
//     animations are set to it. Each step is one image of the film (1000/30 ms at 30 fps, times the shot's speed).
//
// Nothing here is in the game: it exists only in the page Playwright opens (scripts/video/capture.mjs).

/** Runs in the page (serialized by Playwright): no closure over this module. */
export function installClock({ epoch } = {}) {
  if (window.__vclock) return
  const realNow = performance.now.bind(performance)
  const realRaf = window.requestAnimationFrame.bind(window)
  const realSetTimeout = window.setTimeout.bind(window)
  const RealDate = Date
  const real0 = realNow()
  /** Virtual ms since the page's start; Date reads epoch + now. */
  let now = 0
  const dateBase = typeof epoch === 'number' ? epoch : RealDate.now()
  let frozen = false
  let mark = null

  // Animation frames: queued, run all at once on the next frame (real one when live, a step when frozen).
  let frames = new Map()
  let frameId = 0
  window.requestAnimationFrame = (cb) => {
    frames.set(++frameId, cb)
    return frameId
  }
  window.cancelAnimationFrame = (id) => void frames.delete(id)
  /** Called before each frame's callbacks (the film's lab sets the scene's time there). */
  const before = []
  const runFrames = () => {
    for (const f of before) {
      try {
        f(now)
      } catch (e) {
        console.error(e)
      }
    }
    const due = frames
    frames = new Map()
    for (const cb of due.values()) {
      try {
        cb(now)
      } catch (e) {
        console.error(e)
      }
    }
  }

  // Timers: one queue on the virtual time.
  const timers = new Map()
  let timerId = 1e6
  window.setTimeout = (fn, ms = 0, ...args) => {
    timers.set(++timerId, { at: now + Math.max(0, +ms || 0), fn, args })
    return timerId
  }
  window.setInterval = (fn, ms = 0, ...args) => {
    const every = Math.max(4, +ms || 0)
    timers.set(++timerId, { at: now + every, fn, args, every })
    return timerId
  }
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id)
  const runTimers = (until) => {
    for (let guard = 0; guard < 20000; guard++) {
      let next = null
      for (const [id, t] of timers) if (t.at <= until && (!next || t.at < next[1].at)) next = [id, t]
      if (!next) break
      const [id, t] = next
      now = Math.max(now, t.at)
      if (t.every) t.at += t.every
      else timers.delete(id)
      try {
        typeof t.fn === 'function' ? t.fn(...t.args) : (0, eval)(String(t.fn))
      } catch (e) {
        console.error(e)
      }
    }
    now = Math.max(now, until)
  }

  performance.now = () => now
  // timeOrigin + now() is the wall clock for some code (the game's shared clock, lib/worldClock.ts): the same as Date.
  try {
    Object.defineProperty(performance, 'timeOrigin', { get: () => dateBase, configurable: true })
  } catch {}
  function VDate(...a) {
    if (!(this instanceof VDate)) return new RealDate(dateBase + now).toString()
    return a.length ? new RealDate(...a) : new RealDate(dateBase + now)
  }
  VDate.prototype = RealDate.prototype
  VDate.now = () => dateBase + now
  VDate.parse = RealDate.parse
  VDate.UTC = RealDate.UTC
  window.Date = VDate

  // CSS transitions and animations (and element.animate): each set to the virtual time it has lived.
  const born = new WeakMap()
  const syncAnimations = () => {
    if (!document.getAnimations) return
    for (const a of document.getAnimations()) {
      if (!born.has(a)) {
        born.set(a, now - (Number(a.currentTime) || 0))
        try {
          a.pause()
        } catch {}
      }
      try {
        a.currentTime = now - born.get(a)
      } catch {}
    }
  }

  // Live: the pump on the real clock (the real rAF, and a real timeout for when the tab draws nothing).
  const pump = () => {
    if (frozen) return
    runTimers(realNow() - real0)
    runFrames()
    realRaf(pump)
  }
  realRaf(pump)
  const tick = () => {
    if (frozen) return
    runTimers(realNow() - real0)
    realSetTimeout(tick, 8)
  }
  realSetTimeout(tick, 8)

  window.__vclock = {
    /** Stop following the real clock: from now on only step() moves time. */
    freeze() {
      if (frozen) return
      runTimers(realNow() - real0)
      frozen = true
      syncAnimations()
    },
    /** Move on by ms: the timers due, one animation frame, the CSS animations. Returns the new time. */
    step(ms) {
      if (!frozen) this.freeze()
      runTimers(now + ms)
      runFrames()
      syncAnimations()
      return now
    },
    /** The shot starts here: shot() counts from now. */
    mark() {
      mark = now
    },
    /** fn(now) before every animation frame. */
    onFrame(fn) {
      before.push(fn)
    },
    /** Virtual ms since the page's start. */
    now: () => now,
    /** Seconds since mark() (0 before it: the warm-up). */
    shot: () => (mark == null ? 0 : (now - mark) / 1000),
    get frozen() {
      return frozen
    },
  }
}
