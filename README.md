# spicetify-wrapper-stall-fix

A Spicetify extension that unblocks the wrapper when it stalls at `[spicetifyWrapper] Waiting for required webpack modules to load`.

When the wrapper stalls, Spotify looks normal but `Spicetify.showNotification`, `CosmosAsync` and `Player.origin` stay undefined. Marketplace then never starts, so none of your Marketplace extensions load. If you use an ad blocker extension such as AdBlockify, ads come back. Pressing `Ctrl+R` fixes it until the next launch.

Upstream issue: [spicetify/cli#4095](https://github.com/spicetify/cli/issues/4095). Upstream fix: [spicetify/cli#4096](https://github.com/spicetify/cli/pull/4096). Once a Spicetify release includes the fix, uninstall this extension.

## How it works

The wrapper waits for a deferred webpack callback (`require.O(null, [], cb, 1)`). The webpack runtime only runs deferred callbacks when a chunk loads. If every chunk loaded before the wrapper registered its callback, the callback never runs.

After `.main-view-container` renders, if the wrapper is still not done, the extension pushes an empty chunk whose runtime calls `require.O()` with no arguments, which is the runtime's own flush. When the wrapper finishes by itself, the flush finds nothing to run and the extension stops polling. It gives up after 60 seconds.

## Install

Install it with `spicetify config`, not from Marketplace. Marketplace only loads extensions after the wrapper has finished, so a Marketplace install would never run during a stall.

Windows (PowerShell):

```powershell
$dir = Join-Path (spicetify path userdata) "Extensions"
New-Item -ItemType Directory -Force $dir | Out-Null
Invoke-WebRequest https://raw.githubusercontent.com/zanellig/spicetify-wrapper-stall-fix/main/wrapperStallFix.js -OutFile (Join-Path $dir "wrapperStallFix.js")
spicetify config extensions wrapperStallFix.js
spicetify apply
```

Linux and macOS:

```sh
dir="$(spicetify path userdata)/Extensions"
mkdir -p "$dir"
curl -fsSL https://raw.githubusercontent.com/zanellig/spicetify-wrapper-stall-fix/main/wrapperStallFix.js -o "$dir/wrapperStallFix.js"
spicetify config extensions wrapperStallFix.js
spicetify apply
```

The file lives in Spicetify's user data folder, so it survives Spicetify upgrades. After a Spotify update, run `spicetify backup apply` as usual and the extension is injected again.

## Uninstall

```sh
spicetify config extensions wrapperStallFix.js-
spicetify apply
```

Then delete `wrapperStallFix.js` from `$(spicetify path userdata)/Extensions`.

## Testing

Windows 10, Spotify 1.3.13.2972, Spicetify 2.46.7, Marketplace 1.0.11, normal visible launches, checked over the DevTools protocol 20 seconds after each cold start:

- Without the extension: 2 of 6 cold starts stalled, with AdBlockify not loaded and audio ads enabled.
- With the extension: 12 of 12 cold starts finished, with AdBlockify loaded and audio ads disabled.
- In a stalled session, running the same flush by hand finished the wrapper and loaded every extension.

To check a session yourself, open DevTools and read `window.__wrapperStallFix`: `flushes` counts the flushes, and `mainViewAt` and `readyAt` are `performance.now()` timestamps in milliseconds.

## License

MIT
