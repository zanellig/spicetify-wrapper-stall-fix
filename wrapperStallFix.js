// Works around https://github.com/spicetify/cli/issues/4095.
//
// The Spicetify wrapper waits for a deferred webpack callback (`require.O(null, [], cb, 1)`). The runtime only runs
// deferred callbacks when a chunk loads, so if the chunks Spotify loads at startup finished before the wrapper
// registered its callback, the wrapper stalls at "Waiting for required webpack modules to load" and Marketplace never
// loads any extension.
//
// The window `load` event waits for every chunk script inserted during startup, so after it the wrapper has nothing
// left to wait for. If the wrapper is still not done then, this pushes an empty chunk whose runtime calls
// `require.O()` with no arguments, which is the runtime's own flush. When the wrapper finished by itself, it does nothing.
(function wrapperStallFix() {
  const POLL_MS = 100;
  const GIVE_UP_MS = 10_000;
  const state = { loadAt: null, flushes: 0, readyAt: null, gaveUp: false };
  window.__wrapperStallFix = state;

  const wrapperReady = () => typeof window.Spicetify?.showNotification === "function";
  const chunkQueue = () => window.rspackChunk || window.rspackChunkclient_web || window.webpackChunkclient_web;

  const tick = () => {
    if (wrapperReady()) {
      state.readyAt = Math.round(performance.now());
      if (state.flushes > 0) console.log(`[wrapperStallFix] Wrapper finished after ${state.flushes} flush(es)`);
      return;
    }
    if (performance.now() - state.loadAt > GIVE_UP_MS) {
      state.gaveUp = true;
      console.warn("[wrapperStallFix] Wrapper still not ready 10 s after load; giving up");
      return;
    }
    try {
      chunkQueue()?.push([[Symbol("wrapperStallFix")], {}, (require) => require.O()]);
      state.flushes++;
    } catch (error) {
      console.warn("[wrapperStallFix] Flush failed", error);
    }
    setTimeout(tick, POLL_MS);
  };

  const start = () => {
    state.loadAt = Math.round(performance.now());
    tick();
  };

  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
})();
