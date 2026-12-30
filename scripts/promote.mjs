#!/usr/bin/env node
/**
 * Decides which libmpv build everyone gets.
 *
 * A build is published as a pre-release, which GitHub never serves as "latest".
 * After WAIT_DAYS it is released: the pre-release flag is cleared and it is
 * marked latest. A build whose title starts with HELD is never released.
 *
 *   node scripts/promote.mjs <check|release-now|hold|unhold> [tag]
 *
 * Needs GH_REPO, and GH_TOKEN or a signed-in `gh`. DRY_RUN=true only prints.
 * Tests: node --test scripts/
 */

import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const WAIT_DAYS = 7;
/** Apps read this prefix too. Do not change it. */
export const HELD = 'HELD: ';
const TAG = /^\d{4}-\d{2}-\d{2}-[0-9a-f]+$/;
const DAY = 24 * 60 * 60 * 1000;

const time = (release) => Date.parse(release.publishedAt);
const isHeld = (release) => /^held\b/i.test(release.name.trim());
const newestOf = (releases) => [...releases].sort((a, b) => time(b) - time(a))[0];

/** Every release has the same commit date, so GitHub cannot tell which one is
 * the latest by itself: it is always named. */
const release = (tag) => ['release', 'edit', tag, '--prerelease=false', '--latest'];

/**
 * What to do, as `gh` calls in order, and a sentence saying why. Throws when
 * the request makes no sense.
 */
export function decide(action, tag, all, now) {
  const builds = all.filter((r) => !r.isDraft && TAG.test(r.tagName));
  const latest = builds.find((r) => r.isLatest);
  const newer = (r) => !latest || time(r) > time(latest);

  if (action === 'check') {
    const due = newestOf(
      builds.filter(
        (r) => r.isPrerelease && !isHeld(r) && newer(r) && now - time(r) >= WAIT_DAYS * DAY
      )
    );
    return due
      ? { note: `Releasing ${due.tagName}: it is ${WAIT_DAYS} days old.`, commands: [release(due.tagName)] }
      : { note: `Nothing to release. Latest stays ${latest?.tagName ?? 'unset'}.`, commands: [] };
  }

  if (!TAG.test(tag ?? '')) throw new Error(`"${tag ?? ''}" is not the tag of a build.`);
  const build = builds.find((r) => r.tagName === tag);
  if (!build) throw new Error(`There is no release ${tag}.`);

  switch (action) {
    case 'release-now':
      if (isHeld(build)) throw new Error(`${tag} is held. Unhold it first.`);
      if (build.isLatest) return { note: `${tag} is already the latest.`, commands: [] };
      if (!newer(build)) {
        throw new Error(`${tag} is older than the latest, ${latest.tagName}. Hold that one instead.`);
      }
      return { note: `Releasing ${tag} now.`, commands: [release(tag)] };

    case 'hold': {
      const commands = [];
      let note = `Holding ${tag}.`;
      if (build.isLatest) {
        const fallback = newestOf(
          builds.filter((r) => r !== build && !r.isPrerelease && !isHeld(r))
        );
        if (!fallback) throw new Error(`${tag} is the only released build, so nothing can replace it.`);
        // First, so that "latest" always names a build.
        commands.push(release(fallback.tagName));
        note += ` Latest goes back to ${fallback.tagName}.`;
      }
      const title = isHeld(build) ? build.name : HELD + build.name;
      commands.push(['release', 'edit', tag, '--prerelease', '--title', title]);
      return { note, commands };
    }

    case 'unhold':
      if (!isHeld(build)) return { note: `${tag} is not held.`, commands: [] };
      return {
        note: `${tag} is no longer held. The daily check releases it once it is ${WAIT_DAYS} days old.`,
        commands: [
          ['release', 'edit', tag, '--title', build.name.trim().replace(/^held\b[:\s]*/i, '') || tag]
        ]
      };

    default:
      throw new Error(`Unknown action "${action}".`);
  }
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
}

function main([action = 'check', tag = '']) {
  const releases = JSON.parse(
    gh(['release', 'list', '--limit', '100', '--json', 'tagName,name,isDraft,isPrerelease,isLatest,publishedAt'])
  );
  const { note, commands } = decide(action, tag.trim(), releases, Date.now());
  console.log(note);
  const dry = process.env.DRY_RUN === 'true';
  for (const command of commands) {
    console.log(`${dry ? 'Would run' : 'Running'}: gh ${command.join(' ')}`);
    if (!dry) gh(command);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
