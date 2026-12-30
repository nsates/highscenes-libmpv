# highscenes-libmpv

Curated LGPL `libmpv-2.dll` releases for HighScenes.

Each build is published as its own versioned release (`YYYY-MM-DD-<git-sha>`) while previous versions are kept.

## How a build is released

1. Every Monday, the newest upstream build is published as a **pre-release**, for testing.
2. Once it is 7 days old, a daily check makes it the **latest** release. The `/releases/latest/download` URL always points to that one.
3. A build with a problem is **held**: its title starts with `HELD:` and it is never made the latest.

To hold a build, or to release one without the wait, run the *Release or hold a libmpv build* workflow from the Actions tab with the build's tag. `dry_run` shows what would happen without changing anything.
