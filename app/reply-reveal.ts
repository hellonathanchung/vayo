const frameMs = 18;
const maxCatchUpMs = 760;

export function createReplyReveal(render: (text: string) => void, signal: AbortSignal) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const graphemes = typeof Intl.Segmenter === "function" ? new Intl.Segmenter() : undefined;
  const waiting: string[] = [];
  let visible = "";
  let started = false;
  let timer: number | undefined;
  let deadline = 0;
  let settle: (() => void) | undefined;

  function show(text: string) {
    visible += text;
    render(visible);
  }

  function tick() {
    timer = undefined;
    const framesLeft = Math.max(1, Math.ceil((deadline - performance.now()) / frameMs));
    const advance = motion.matches ? waiting.length : Math.max(2, Math.ceil(waiting.length / framesLeft));
    show(waiting.splice(0, advance).join(""));
    if (waiting.length) timer = window.setTimeout(tick, frameMs);
    else settle?.();
  }

  function stop() {
    window.clearTimeout(timer);
    timer = undefined;
    waiting.length = 0;
    signal.removeEventListener("abort", stop);
    settle?.();
  }

  signal.addEventListener("abort", stop, { once: true });

  return {
    append(text: string) {
      if (signal.aborted) return;
      if (motion.matches) {
        window.clearTimeout(timer);
        timer = undefined;
        show(waiting.splice(0).join("") + text);
        started = !!visible.trim();
        return;
      }

      for (const segment of graphemes?.segment(text) ?? text) {
        waiting.push(typeof segment === "string" ? segment : segment.segment);
      }
      if (!started) {
        const first = waiting.findIndex((segment) => segment.trim());
        if (first === -1) return;
        started = true;
        show(waiting.splice(0, first + 1).join(""));
      }
      if (timer === undefined && waiting.length) {
        deadline = performance.now() + maxCatchUpMs;
        timer = window.setTimeout(tick, frameMs);
      }
    },
    finish() {
      return timer === undefined ? Promise.resolve() : new Promise<void>((resolve) => { settle = resolve; });
    },
    stop,
  };
}
