// Works around https://github.com/spicetify/cli/issues/4095 until https://github.com/spicetify/cli/pull/4096 ships.
//
// The Spicetify wrapper waits for a deferred webpack callback (`require.O(null, [], cb, 1)`). The runtime only runs
// deferred callbacks when a chunk loads, so if every chunk loaded before the wrapper registered its callback, the
// wrapper stalls at "Waiting for required webpack modules to load" and Marketplace never loads any extension.
//
// Once the client has rendered and the wrapper is still not done, this pushes an empty chunk whose runtime calls
// `require.O()` with no arguments, which is the runtime's own flush. When the wrapper finishes by itself, it does nothing.
(function wrapperStallFix() {
  const POLL_MS = 100;
  const GIVE_UP_MS = 60_000;
  const startedAt = performance.now();
  const state = { flushes: 0, mainViewAt: null, readyAt: null, gaveUp: false };
  window.__wrapperStallFix = state;

  const wrapperReady = () => typeof window.Spicetify?.showNotification === "function";
  const chunkQueue = () => window.rspackChunk || window.rspackChunkclient_web || window.webpackChunkclient_web;

  const tick = () => {
    if (wrapperReady()) {
      state.readyAt = Math.round(performance.now());
      if (state.flushes > 0) console.log(`[wrapperStallFix] Wrapper finished after ${state.flushes} flush(es)`);
      return;
    }
    if (performance.now() - startedAt > GIVE_UP_MS) {
      state.gaveUp = true;
      console.warn("[wrapperStallFix] Wrapper still not ready after 60 s; giving up");
      return;
    }
    const queue = chunkQueue();
    if (queue && document.querySelector(".main-view-container")) {
      state.mainViewAt ??= Math.round(performance.now());
      try {
        queue.push([[Symbol("wrapperStallFix")], {}, (require) => require.O()]);
        state.flushes++;
      } catch (error) {
        console.warn("[wrapperStallFix] Flush failed", error);
      }
    }
    setTimeout(tick, POLL_MS);
  };

  tick();
})();
