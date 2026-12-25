<div align="center">

<img src="assets/minute-logo.png" width="120" alt="Minute logo" />

# Minute

**Collect your minutes.**

A quiet focus timer for Android. Pick a task, pick your minutes, and let the phone go silent.

[Download the latest APK](../../releases/latest)

</div>

## Screenshots

| Home dark | Home light | Reality check |
| --- | --- | --- |
| <img src="screenshots/01-home-dark.png" width="240" alt="Minute home in dark mode" /> | <img src="screenshots/02-home-light.png" width="240" alt="Minute home in light mode" /> | <img src="screenshots/06-reality-check.png" width="240" alt="Reality check when quitting early" /> |

| Music queue | History | Settings |
| --- | --- | --- |
| <img src="screenshots/07-music-queue.png" width="240" alt="Music import and queue" /> | <img src="screenshots/08-history.png" width="240" alt="Focus history by day" /> | <img src="screenshots/09-settings.png" width="240" alt="Minute settings" /> |

<img src="screenshots/03-running-landscape.png" alt="Running session in landscape with mini music player, minute dots and big timer" />

<img src="screenshots/05-aod-landscape.png" alt="Always on display style black screen with centred clock and minute dots" />

## Why Minute

Most timers make time feel longer. A progress bar crawling across the screen turns focus into waiting.

Minute collects minutes instead. Every finished minute fills a dot. The current minute breathes in muted orange. You watch minutes stack up, not drain away.

## Features

- **Real Do Not Disturb.** A session silences notifications and messages while calls, repeat callers, alarms and your music still come through. DND only ever turns on when you tap Start, and your previous setting is restored when the session ends or you quit.
- **Reality check.** Try to quit early and Minute shows the numbers plainly: planned, elapsed, remaining. Continuing is one big tap. Quitting anyway needs a deliberate hold.
- **Minute dots.** No progress bar. One dot per minute, collected as you go.
- **Always on display mode.** With keep screen awake on, the session runs normally for 10 seconds, then morphs to pure black with only the clock and dots, dead centre in portrait and landscape. Tap to bring controls back.
- **Landscape desk mode.** Big timer on the right, dots beside it, mini music player on the left. Rotate mid session without losing a second.
- **Music import and queue.** Import your own audio files, build a queue, shuffle, repeat, reorder. Built in offline ambient sounds included. Music keeps playing during DND and AOD.
- **Fluid motion.** Screens morph instead of cutting. The clock glides into AOD. Digits roll. Nothing pops.
- **Subtle haptics.** Only where it matters: timer setting, start, ticking off a task, holding to quit.
- **History by day.** Stacked day bands show where your minutes went.
- **Offline first.** No account, no ads, no cloud. Tasks, history and imported music stay on the phone.

## Download

Get `Minute-v1.0.7.apk` from the [latest release](../../releases/latest) and install it on Android. You may need to allow installs from your browser or file manager. On first session, Minute asks for Do Not Disturb access so it can silence notifications for you.

Requires Android 7.0 or newer.

## Build from source

The interface is React and TypeScript, wrapped in a small Java Android shell that handles DND, the foreground timer service, exact alarm completion, haptics and the file picker.

```bash
npm install
npm run build
```

Copy the build output into `android/app/src/main/assets/www`, then build the APK:

```bash
cd android
./build-apk.sh
```

You need JDK 17 and Android SDK build tools 34. The script signs with a local debug keystore it creates on first run. That keystore is never committed.

## Design

Swiss editorial minimalism. Milk white and near black, one muted orange accent used sparingly, huge tabular numbers, uppercase micro labels, hairlines. The current day ends with an orange period. That is the whole decoration budget.

## Roadmap

- Alarm, built into the same app
- More ambient sounds

## License

No license yet. All rights reserved for now.
