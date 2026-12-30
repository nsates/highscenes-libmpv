# highscenes-libmpv

Curated LGPL `libmpv-2.dll` releases for HighScenes.

Each build is published as its own versioned release (`YYYY-MM-DD-<git-sha>`) while previous versions are kept.

## How a build is released

1. Every Monday, the newest [mpv](https://github.com/mpv-player/mpv) is built with the [patches](#patches) and published as a **pre-release**, for testing.
2. Once it is 7 days old, a daily check makes it the **latest** release. The `/releases/latest/download` URL always points to that one.
3. A build with a problem is **held**: its title starts with `HELD:` and it is never made the latest.

To hold a build, or to release one without the wait, run the *Release or hold a libmpv build* workflow from the Actions tab with the build's tag. `dry_run` shows what would happen without changing anything.

## How a build is made

*Publish Curated libmpv-2.dll* compiles it on GitHub, with the recipe of [zhongfly/mpv-winbuild](https://github.com/zhongfly/mpv-winbuild) and [shinchiro/mpv-winbuild-cmake](https://github.com/shinchiro/mpv-winbuild-cmake) in its LGPL variant. A run that also has to build the compiler takes a bit over an hour; the compiler is then kept for the next runs.

To try a change without publishing anything, run the workflow from the Actions tab with `dry_run`. The archive is attached to the run as `libmpv`.

## Patches

The files in `patches/` are applied to mpv in the order of their names, which have to start with `mpv-`.

| Patch | What it adds |
| --- | --- |
| `mpv-0001-sub-image-top-pos.patch` | `--sub-image-top-pos`, which places the lines at the top of a Blu-ray or DVD subtitle (`--sub-pos` never moves those), and the `sub-images` property, which tells where the images are. |

When a patch no longer applies to the newest mpv, the workflow fails before it builds anything, and the latest release stays. To renew the patch:

```bash
git clone https://github.com/mpv-player/mpv && cd mpv
git am --3way ../patches/mpv-0001-sub-image-top-pos.patch   # solve the conflicts, then: git am --continue
git format-patch -1 --zero-commit --no-signature --stdout > ../patches/mpv-0001-sub-image-top-pos.patch
```

mpv and its patches here are licensed under the LGPL, version 2.1 or later.
