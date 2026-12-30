import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decide } from './promote.mjs';

const NOW = Date.parse('2027-01-20T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const build = (tagName, daysOld, fields = {}) => ({
  tagName,
  name: `Build ${tagName}`,
  isDraft: false,
  isPrerelease: true,
  isLatest: false,
  publishedAt: new Date(NOW - daysOld * DAY).toISOString(),
  ...fields
});
const released = { isPrerelease: false };
const latest = { isPrerelease: false, isLatest: true };
const A = '2027-01-01-aaaaaaa';
const B = '2027-01-08-bbbbbbb';
const C = '2027-01-15-ccccccc';
const goLive = (tag) => ['release', 'edit', tag, '--prerelease=false', '--latest'];
const check = (...builds) => decide('check', '', builds, NOW).commands;

test('a build is released at seven days, not before', () => {
  assert.deepEqual(check(build(A, 20, latest), build(B, 6.99)), []);
  assert.deepEqual(check(build(A, 20, latest), build(B, 7)), [goLive(B)]);
});

test('the newest build that is due wins, whatever the order', () => {
  const builds = [build(B, 8), build(C, 3), build(A, 15), build('2026-12-25-ddddddd', 30, latest)];
  assert.deepEqual(check(...builds), [goLive(B)]);
  assert.deepEqual(check(...builds.reverse()), [goLive(B)]);
});

test('held, draft, older and unrelated releases are never released', () => {
  assert.deepEqual(check(build(A, 20, latest), build(B, 9, { name: 'HELD: Build' })), []);
  assert.deepEqual(check(build(A, 20, latest), build(B, 9, { isDraft: true })), []);
  assert.deepEqual(check(build(A, 20), build(B, 9, latest)), []);
  assert.deepEqual(check(build(A, 20, latest), build('something-else', 9)), []);
});

test('a held build lets an older one that is due through', () => {
  const held = build(C, 8, { name: 'HELD: Build' });
  assert.deepEqual(check(build(A, 20, latest), build(B, 12), held), [goLive(B)]);
});

test('release-now skips the wait but not a hold, and never goes back', () => {
  const now = (tag, ...builds) => decide('release-now', tag, builds, NOW).commands;
  assert.deepEqual(now(B, build(A, 20, latest), build(B, 0)), [goLive(B)]);
  assert.deepEqual(now(A, build(A, 20, latest)), []);
  assert.throws(() => now(B, build(A, 20, latest), build(B, 0, { name: 'HELD: x' })), /Unhold/);
  assert.throws(() => now(A, build(A, 20), build(B, 9, latest)), /older/);
});

test('holding a waiting build only marks it', () => {
  assert.deepEqual(decide('hold', B, [build(A, 20, latest), build(B, 2)], NOW).commands, [
    ['release', 'edit', B, '--prerelease', '--title', `HELD: Build ${B}`]
  ]);
});

test('holding the latest first points latest at the newest other released build', () => {
  const builds = [build('2026-12-25-ddddddd', 30, released), build(A, 20, released), build(B, 9, latest), build(C, 2)];
  assert.deepEqual(decide('hold', B, builds, NOW).commands, [
    goLive(A),
    ['release', 'edit', B, '--prerelease', '--title', `HELD: Build ${B}`]
  ]);
  assert.throws(() => decide('hold', B, [build(B, 9, latest), build(C, 2)], NOW), /only released/);
});

test('unhold gives the title back', () => {
  const held = build(B, 9, { name: `HELD: Build ${B}` });
  assert.deepEqual(decide('unhold', B, [held], NOW).commands, [
    ['release', 'edit', B, '--title', `Build ${B}`]
  ]);
  assert.deepEqual(decide('unhold', A, [build(A, 9)], NOW).commands, []);
});

test('a bad tag or action is refused', () => {
  for (const tag of ['', '--latest', 'v1', '2027-01-08-bbbbbbb; ls']) {
    assert.throws(() => decide('hold', tag, [], NOW), /not the tag/);
  }
  assert.throws(() => decide('hold', B, [], NOW), /no release/);
  assert.throws(() => decide('explode', B, [build(B, 1)], NOW), /Unknown action/);
});
