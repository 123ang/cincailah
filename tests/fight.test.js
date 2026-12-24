require('sucrase/register/ts');

const assert = require('node:assert/strict');
const { existsSync, readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const { isVoteOpen, picksSinceLastFight, shuffle } = require('../lib/vote-resolution.ts');
const { hasLeftFight, leaveFight, leftFightCookie, rejoinFight } = require('../lib/fight-exit.ts');
const { STALL_COLOURS, SPRITES, castFighters, timeOfDay } = require('../components/arena/cast.ts');
const live = require('../lib/fight-live.ts');
const { sameSitePath } = require('../lib/security.ts');

const root = join(__dirname, '..');
const read = (file) => readFileSync(join(root, file), 'utf8');

const at = (minute) => new Date(Date.UTC(2026, 11, 24, 4, minute));
const pick = (chosenRestaurantId, minute) => ({
  modeUsed: 'you_pick',
  chosenRestaurantId,
  constraintsUsed: {},
  createdAt: at(minute),
});
const fight = (chosenRestaurantId, minute, endMinute) => ({
  modeUsed: 'we_fight',
  chosenRestaurantId,
  constraintsUsed: { expiresAt: at(endMinute).toISOString() },
  createdAt: at(minute),
});

test('a finalised fight puts every shop back, including its own winner', () => {
  assert.deepEqual(picksSinceLastFight([fight('A', 10, 25), pick('B', 5), pick('C', 1)]), []);
  assert.deepEqual(picksSinceLastFight([pick('D', 30), fight('A', 10, 25), pick('B', 5)]), ['D']);
});

test('it also puts back what the owner picked while the fight was on', () => {
  assert.deepEqual(picksSinceLastFight([pick('B', 15), fight('A', 10, 25)]), []);
});

test('a fight without a result does not reset the shops', () => {
  assert.deepEqual(picksSinceLastFight([fight(null, 10, 25), pick('B', 5), pick('C', 1)]), ['B', 'C']);
});

test('a running fight is not shown as one without a result', () => {
  const running = { ...fight(null, 10, 25), chosenRestaurant: null };
  assert.equal(isVoteOpen(running, at(20).getTime()), true);
  assert.equal(isVoteOpen(running, at(26).getTime()), false);
  assert.equal(isVoteOpen({ ...running, chosenRestaurant: { id: 'A' } }, at(20).getTime()), false);
  assert.equal(isVoteOpen({ ...pick('A', 10), chosenRestaurant: null }, at(20).getTime()), false);
});

test('Exit lets one person out of one fight until they go back in', () => {
  const jar = new Map();
  globalThis.document = {
    get cookie() {
      return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
    },
    set cookie(text) {
      const [pair, ...rest] = text.split('; ');
      const [name, value] = pair.split('=');
      assert.ok(rest.includes('path=/'), 'every page has to see it');
      if (rest.includes('max-age=0')) jar.delete(name);
      else jar.set(name, value);
    },
  };
  try {
    leaveFight('fight-1');
    assert.equal(hasLeftFight('fight-1'), true);
    assert.equal(hasLeftFight('fight-2'), false, 'the next fight pulls them in again');
    assert.ok(jar.has(leftFightCookie('fight-1')), 'the server looks for the same name');
    rejoinFight('fight-1');
    assert.equal(hasLeftFight('fight-1'), false);
  } finally {
    delete globalThis.document;
  }
});

test('the server only lets people wander during a fight if they tapped Exit', () => {
  assert.match(
    read('lib/group-page.ts'),
    /if \(live && live\.id !== fightId && !\(await cookies\(\)\)\.has\(leftFightCookie\(live\.id\)\)\)/,
  );
  // Vote is the way back in, never the start of a second fight.
  assert.match(read('app/group/[groupId]/vote/page.tsx'), /if \(liveFightId\) redirect\(/);
});

test('fights draw from all shops; only You Pick applies the no-repeat rule', () => {
  assert.match(read('lib/decision-service.ts'), /mode === 'you_pick' && !allowRepeatPicks/);
  assert.match(read('app/api/vote/start/route.ts'), /mode: 'we_fight'/);
  assert.match(read('app/api/decide/route.ts'), /mode: 'you_pick'/);
});

test('shuffle keeps every item and gives each the same chance to come first', () => {
  const first = { a: 0, b: 0, c: 0 };
  for (let i = 0; i < 6000; i += 1) {
    const result = shuffle(['a', 'b', 'c']);
    assert.deepEqual([...result].sort(), ['a', 'b', 'c']);
    first[result[0]] += 1;
  }
  for (const count of Object.values(first)) assert.ok(count > 1800 && count < 2200, JSON.stringify(first));
});

test('every page inside a group goes through the entrance that holds people at a live fight', () => {
  const base = 'app/group/[groupId]';
  const pages = readdirSync(join(root, base), { recursive: true }).filter((file) => file.endsWith('page.tsx'));
  assert.ok(pages.length >= 10);
  for (const page of pages) {
    const source = read(join(base, page));
    assert.match(source, /await openGroupPage\(groupId/, page);
    // redirect() throws, so a try block around it would swallow the lock
    const before = source.slice(0, source.indexOf('await openGroupPage('));
    assert.doesNotMatch(before.slice(before.indexOf('export default')), /\btry\b/, page);
  }
});

test('everyone in the group sees the same line-up, each shop with its own food', () => {
  const shops = [
    { id: '5', name: 'Nasi Kandar Pelita', tags: ['Mamak'] },
    { id: '4', name: 'Kedai Makan Ah Seng', tags: ['Chinese'] },
    { id: '3', name: 'Sushi Mentai', tags: ['Japanese'] },
    { id: '2', name: 'Warung Kak Som', tags: ['Mamak'] },
    { id: '1', name: 'Somewhere', tags: [] },
  ];
  const cast = castFighters(shops);
  assert.equal(cast['5'], 'nasi');
  assert.equal(cast['3'], 'sushi');
  assert.equal(new Set(Object.values(cast)).size, shops.length);
  assert.deepEqual(castFighters([...shops].reverse()), cast);
  assert.ok(STALL_COLOURS.length >= 5);
});

test('the stage follows Malaysian time', () => {
  assert.equal(timeOfDay(new Date('2026-12-23T00:30:00Z')), 'morning'); // 8.30 am
  assert.equal(timeOfDay(new Date('2026-12-23T04:30:00Z')), 'day'); // 12.30 pm
  assert.equal(timeOfDay(new Date('2026-12-23T12:00:00Z')), 'night'); // 8 pm
});

test('people drop off the "here" list shortly after they leave', () => {
  const start = 1_000_000;
  live.joinFight('f1', 'ali', start);
  assert.deepEqual(live.joinFight('f1', 'mei', start + 3_000).here.sort(), ['ali', 'mei']);
  assert.deepEqual(live.joinFight('f1', 'mei', start + 12_000).here, ['mei']);
  assert.deepEqual(live.whoIsOnline(['ali', 'mei', 'raj'], start + 12_000), ['mei']);
});

test('emoji reach the others once, expire, and cannot be spammed', () => {
  const start = 5_000_000;
  const sent = Array.from({ length: 12 }, () => live.throwEmoji('f2', 'ali', '🔥', start));
  assert.equal(sent.filter(Boolean).length, 10);
  assert.ok(live.throwEmoji('f2', 'mei', '😂', start), 'one person hitting the limit does not block another');
  const { reactions } = live.joinFight('f2', 'raj', start + 1_000);
  assert.equal(reactions.length, 11);
  assert.equal(new Set(reactions.map((reaction) => reaction.id)).size, 11);
  assert.deepEqual(live.joinFight('f2', 'raj', start + 7_000).reactions, []);
});

test('live vote data is never served from the offline cache', () => {
  assert.match(read('public/sw.js'), /pathname\.startsWith\('\/api\/'\)\) return false/);
});

test('every sound and food the arena uses is really there', () => {
  const sounds = [...read('lib/sound.ts').matchAll(/'(\/sounds\/[^']+)'/g)].map((match) => match[1]);
  assert.ok(sounds.length >= 10);
  for (const file of [...sounds, ...SPRITES.map((name) => `/arena/${name}.webp`), '/fonts/bungee-latin.woff2']) {
    assert.ok(existsSync(join(root, 'public', file)), file);
  }
});

test('sound goes through Web Audio, which iPhones allow after the first tap', () => {
  for (const file of ['components/RouletteSpinner.tsx', 'components/SoloPage.tsx', 'components/VotePageClient.tsx']) {
    assert.doesNotMatch(read(file), /new Audio\(/, file);
    assert.match(read(file), /playSound\('winner'/, file);
  }
});

test('logging in only ever leads to a page on this site', () => {
  assert.equal(sameSitePath('/group/abc/vote/def?x=1'), '/group/abc/vote/def?x=1');
  for (const bad of ['//evil.com', '/\\evil.com', '/\t/evil.com', '/\n/evil.com', 'https://evil.com', 'javascript:alert(1)', '//', '', undefined, ['/a', '/b']]) {
    assert.equal(sameSitePath(bad), '', String(bad));
  }
});
