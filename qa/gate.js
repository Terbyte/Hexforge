/**
 * HEXFORGE QA gate — proves the game works by playing it, then writes a review packet.
 *
 *   node qa/gate.js                     # against http://127.0.0.1:5230
 *   BASE=https://hexforge.luministudio.my node qa/gate.js
 *
 * Exits 0 only if every check passes. Writes qa/report.json + qa/REVIEW.md + shots/*.png.
 * No dependencies except playwright.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://127.0.0.1:5230';
const OUT = path.join(__dirname, 'shots');
const checks = [];
const errors = [];
let pass = true;

function check(name, ok, detail) {
  checks.push({ name, ok: !!ok, detail: String(detail) });
  if (!ok) pass = false;
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + '  ' + detail);
}

async function wallet(page) {
  const txt = await page.textContent('#wHerb');
  if (txt.endsWith('k')) return Math.round(parseFloat(txt) * 1000);
  return parseInt(txt.replace(/[^0-9]/g, ''), 10) || 0;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  // ---------- desktop: first run, core loop ----------
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(BASE + '/?qa=' + Date.now());
  await page.waitForSelector('#welcome.show');

  check('shell loads', (await page.title()).includes('HEXFORGE'), await page.title());
  check('first run shows onboarding', await page.locator('#welcome.show').count() === 1, 'welcome visible');
  check('onboarding states the goal', /first boss/i.test(await page.textContent('.goal')), (await page.textContent('.goal')).trim().slice(0, 48));
  await page.click('#welStart');
  check('onboarding dismisses', await page.locator('#welcome.show').count() === 0, 'closed');
  check('account starts with no character', await page.locator('#createPanel.show').count() === 1, 'create panel shown');
  check('class tree offered (beginner + 4)', await page.locator('#classGrid .ccard').count() === 5, await page.locator('#classGrid .ccard').count());
  check('beginner is selected by default', await page.locator('.ccard[data-cls="beginner"].on').count() === 1, 'beginner on');
  check('tier 1 locked at creation', await page.locator('.ccard[data-cls="witch"]').isDisabled(), 'witch disabled');
  await page.click('#nameDice');
  const diceName = await page.inputValue('#newName');
  check('random name button fills the field', diceName.length > 2, diceName);
  await page.fill('#newName', 'Maeve');
  await page.click('#createBtn');
  await page.waitForTimeout(500);
  check('creating a character fills the roster', await page.locator('.rost:not(.add)').count() === 1, await page.locator('.rost:not(.add)').count());
  check('the created class is applied', /Beginner/i.test(await page.textContent('.rost.on')), (await page.textContent('.rost.on')).replace(/\s+/g, ' ').trim());
  check('a second slot is offered', await page.locator('.rost.add').count() === 1, 'add tile present');

  await page.click('.rost.add');
  await page.waitForTimeout(300);
  await page.fill('#newName', 'Rook');
  await page.click('#createBtn');
  await page.waitForTimeout(400);
  check('second character can be created', await page.locator('.rost:not(.add)').count() === 2, await page.locator('.rost:not(.add)').count());
  check('slots remain while under the cap', await page.locator('.rost.add').count() === 1, 'add tile present (4 slots)');
  await page.locator('.rost').nth(0).click();   // back to Maeve for the loop tests
  await page.waitForTimeout(300);
  check('share card is declared', await page.locator('meta[property="og:image"]').count() === 1, 'og:image present');
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    const r = await navigator.serviceWorker.getRegistration();
    return r ? 'registered' : 'none';
  });
  check('service worker registers (installable)', sw === 'registered', sw);
  check('roster holds the created characters', await page.locator('.rost:not(.add)').count() === 2, await page.locator('.rost:not(.add)').count());
  check('wallet starts at zero', (await wallet(page)) === 0, await wallet(page));
  const firstBtn = page.locator('#panelForage .row .rbtn.go').first();
  check('first action is startable', await firstBtn.isEnabled(), await firstBtn.textContent());

  // one full cycle: 6s action
  await firstBtn.click();
  await page.waitForFunction(() => document.getElementById('wHerb').textContent !== '0', null, { timeout: 12000 });
  const afterCycle = await wallet(page);
  check('cycle pays out', afterCycle >= 2, '+' + afterCycle + ' herbs');

  // character switch must not cross-credit
  await page.locator('.rost').nth(1).click();
  const rookAct = await page.textContent('#actName');
  check('switched character is idle', /No action|Idle/.test(rookAct), rookAct.trim());
  // switching is free now: you can hop straight back
  await page.locator('.rost').nth(0).click();
  await page.waitForTimeout(300);
  const backName = await page.textContent('.rost.on b');
  check('switching back is instant (no lock)', /Maeve/.test(backName), 'active after tap: ' + backName.trim());

  // layout: no horizontal overflow
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('no horizontal overflow', overflow <= 1, overflow + 'px');
  await page.screenshot({ path: path.join(OUT, 'desktop.png'), fullPage: false });
  await ctx.close();

  // ---------- offline claim: fresh context, seeded 11h away ----------
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p2.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p2.addInitScript(() => {
    if (localStorage.getItem('hexforge-v1')) return;
    const H = 3600 * 1000;
    localStorage.setItem('hexforge-v1', JSON.stringify({
      v: 1, t: Date.now(), lastSeen: Date.now() - 11 * H, active: 0,
      chars: [
        { name: 'Maeve', cls: 'Witch', icon: 'W', skills: { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 } },
          act: { id: 'pick', started: Date.now() - 11 * H, repeat: true }, queue: [] },
        { name: 'Rook', cls: 'Knight', icon: 'R', skills: { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 } }, act: null, queue: [] }
      ],
      inv: { herb: 0, potion: 0 }, gold: 0, sigils: 0, tab: 'forage'
    }));
  });
  await p2.goto(BASE + '/?off=' + Date.now());
  await p2.waitForSelector('#offline.show', { timeout: 8000 }).catch(() => {});

  const shown = await p2.locator('#offline.show').count();
  check('offline modal appears', shown === 1, 'shown=' + shown);
  const sub = (await p2.textContent('#offSub')).trim();
  check('cap is stated', sub.includes('cap 8h') && sub.includes('60%'), sub);
  const gained = await p2.evaluate(() => {
    const b = document.querySelector('#offList li b');
    return b ? b.textContent.replace(/[^0-9]/g, '') : '';
  });
  // 8h / 6s = 4800 cycles, x60% = 2880 cycles, x2 herbs = 5760
  check('offline reward matches the formula', Number(gained) === 5760, '+' + gained + ' (expect 5760)');

  const before = await wallet(p2);
  await p2.click('#offClaim');
  await p2.waitForTimeout(400);
  const after = await wallet(p2);
  check('claim credits exactly what it showed', after - before === Number(gained), `${before} -> ${after} (delta ${after - before})`);
  check('modal closes on claim', await p2.locator('#offline.show').count() === 0, 'closed');
  await p2.screenshot({ path: path.join(OUT, 'mobile.png'), fullPage: false });
  await ctx2.close();

  // ---------- tasks & rig (v0.2) ----------
  const seedBase = (extra) => `(() => {
    if (localStorage.getItem('hexforge-v1')) return;
    const H = 3600 * 1000;
    const mk = (i, kind, need, reward) => ({ id: 't' + i, kind,
      label: kind === 'gather' ? 'Harvest herbs' : kind === 'brew' ? 'Brew potions' : 'Complete actions',
      need, prog: 0, reward });
    const base = {
      v: 1, t: Date.now(), lastSeen: Date.now() - ${extra.awayH || 0} * H, active: 0, rig: ${extra.rig || 0},
      chars: [
        { name: 'Maeve', cls: 'Witch', icon: 'W', skills: { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 } },
          act: ${extra.act ? JSON.stringify({ id: 'pick', started: Date.now() - (extra.awayH || 0) * 3600 * 1000, repeat: true }) : 'null'}, queue: [] },
        { name: 'Rook', cls: 'Knight', icon: 'R', skills: { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 } }, act: null, queue: [] }
      ],
      inv: { herb: 0, potion: 0 }, gold: 0, sigils: ${extra.sigils || 0},
      tasks: { list: [mk(1,'gather',2,7), mk(2,'brew',3,8), mk(3,'actions',10,5), mk(4,'gather',20,9), mk(5,'actions',30,6)],
               next: Date.now() + H },
      tab: 'tasks'
    };
    localStorage.setItem('hexforge-v1', JSON.stringify(base));
  })();`;

  // 3. task board: progress moves, claim pays exactly
  const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p3 = await ctx3.newPage();
  p3.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p3.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p3.addInitScript(seedBase({}));
  await p3.goto(BASE + '/?tasks=' + Date.now());
  await p3.waitForSelector('#panelTasks .row');
  check('task board has 5 contracts', await p3.locator('#panelTasks .row').count() === 5, await p3.locator('#panelTasks .row').count());
  const rowText = await p3.locator('#panelTasks .row').first().textContent();
  check('contract states its reward', /pays 7/.test(rowText), rowText.replace(/\s+/g, ' ').trim().slice(0, 48));

  // one gather cycle = +2 herbs, the seeded gather contract needs 2
  await p3.click('.tab[data-tab="forage"]');
  await p3.locator('#panelForage .row .rbtn.go').first().click();
  await p3.waitForTimeout(7000);
  await p3.click('.tab[data-tab="tasks"]');
  const progText = await p3.locator('#panelTasks .row').first().textContent();
  check('contract progress tracks the action', /2 \/ 2/.test(progText), progText.replace(/\s+/g, ' ').trim().slice(0, 40));
  const claimBtn = p3.locator('#panelTasks .row button').first();
  check('claim enables at target', await claimBtn.isEnabled(), await claimBtn.textContent());
  await claimBtn.click();
  await p3.waitForTimeout(500);
  const sig = await p3.textContent('#wSig');
  check('claim pays exactly the reward', sig.trim() === '7', sig + ' sigils');
  check('claim swaps in a fresh contract', await p3.locator('#panelTasks .row').count() === 5, await p3.locator('#panelTasks .row').count());

  // 4. rig: current state, refusal, purchase
  await p3.click('.tab[data-tab="rig"]');
  const rigHead = await p3.locator('#panelRig .row').first().textContent();
  check('rig shows the base cap', /8h offline/.test(rigHead) && /60%/.test(rigHead), rigHead.replace(/\s+/g, ' ').trim().slice(0, 46));
  const buyBtn = p3.locator('#panelRig .row').nth(1).locator('button');
  check('tier 1 refused while poor', await buyBtn.isDisabled(), await buyBtn.textContent());
  await ctx3.close();

  const ctx4 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p4 = await ctx4.newPage();
  p4.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p4.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p4.addInitScript(seedBase({ sigils: 100 }));
  await p4.goto(BASE + '/?rig=' + Date.now());
  await p4.waitForSelector('#panelTasks .row');
  await p4.click('.tab[data-tab="rig"]');
  await p4.locator('#panelRig .row').nth(1).locator('button').click();
  await p4.waitForTimeout(500);
  check('buying tier 1 deducts 60', (await p4.textContent('#wSig')).trim() === '40', await p4.textContent('#wSig'));
  const rigHead2 = await p4.locator('#panelRig .row').first().textContent();
  check('rig updates to 10h / 70%', /10h offline/.test(rigHead2) && /70%/.test(rigHead2), rigHead2.replace(/\s+/g, ' ').trim().slice(0, 46));
  await ctx4.close();

  // 5. the upgraded tier actually changes the offline claim
  const ctx5 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p5 = await ctx5.newPage();
  p5.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p5.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p5.addInitScript(seedBase({ awayH: 11, rig: 1, act: true }));
  await p5.goto(BASE + '/?rigoff=' + Date.now());
  await p5.waitForSelector('#offline.show', { timeout: 8000 }).catch(() => {});
  const sub5 = await p5.textContent('#offSub');
  check('upgraded cap is used by the claim', /cap 10h/.test(sub5) && /70%/.test(sub5), sub5.trim());
  const gain5 = await p5.evaluate(() => {
    const b = document.querySelector('#offList li b');
    return b ? Number(b.textContent.replace(/[^0-9]/g, '')) : 0;
  });
  // 10h / 6s = 6000 cycles, x70% = 4200, x2 herbs = 8400
  check('upgraded efficiency pays out', gain5 === 8400, '+' + gain5 + ' (expect 8400)');
  await ctx5.close();

  // ---------- v0.2.3: roster activity + per-character offline ----------
  const ctx6 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p6 = await ctx6.newPage();
  p6.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p6.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p6.addInitScript(() => {
    if (localStorage.getItem('hexforge-v1')) return;
    const H = 3600 * 1000;
    localStorage.setItem('hexforge-v1', JSON.stringify({
      v: 1, t: Date.now(), lastSeen: Date.now(), active: 0, rig: 0,
      chars: [
        { name: 'Maeve', cls: 'Witch', icon: 'W', seenAt: Date.now(),
          skills: { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 } },
          act: { id: 'pick', started: Date.now(), repeat: true }, queue: [] },
        { name: 'Rook', cls: 'Knight', icon: 'R', seenAt: Date.now() - 3 * H,
          skills: { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 } },
          act: { id: 'pick', started: Date.now() - 3 * H, repeat: true }, queue: [] }
      ],
      inv: { herb: 0, potion: 0 }, gold: 0, sigils: 0, rig: 0,
      tasks: { list: [
        { id: 'x1', kind: 'gather', label: 'Harvest herbs', need: 40, prog: 0, reward: 6 },
        { id: 'x2', kind: 'brew', label: 'Brew potions', need: 4, prog: 0, reward: 6 },
        { id: 'x3', kind: 'actions', label: 'Complete actions', need: 60, prog: 0, reward: 6 },
        { id: 'x4', kind: 'gather', label: 'Harvest herbs', need: 90, prog: 0, reward: 6 },
        { id: 'x5', kind: 'actions', label: 'Complete actions', need: 120, prog: 0, reward: 6 }
      ], next: Date.now() + H },
      tab: 'forage'
    }));
  });
  await p6.goto(BASE + '/?roster=' + Date.now());
  await p6.waitForSelector('.rost');
  const acts = await p6.$$eval('.rost .rst-act', els => els.map(e => e.textContent.trim()));
  check('roster shows each activity', acts.length === 2 && /Foraging/.test(acts[0]) && /Foraging/.test(acts[1]), acts.join(' | '));
  check('parked character shows its away time', /h/.test(acts[1]), acts[1]);

  const runLabel = await p6.locator('#panelForage .row .go').first().textContent();
  const addLabel = await p6.locator('#panelForage .row .qadd').first().textContent();
  check('action buttons say RUN and ADD', runLabel.trim() === 'RUN' && addLabel.trim() === 'ADD', runLabel.trim() + ' / ' + addLabel.trim());

  // switching to the parked character must report what it earned
  await p6.locator('.rost').nth(1).click();
  await p6.waitForSelector('#offline.show', { timeout: 6000 }).catch(() => {});
  check('switching to a parked character reports its time', await p6.locator('#offline.show').count() === 1, 'modal=' + await p6.locator('#offline.show').count());
  const t6 = await p6.textContent('#offTitle');
  check('report names that character', /Rook/.test(t6), t6.trim());
  const gain6 = await p6.evaluate(() => {
    const b = document.querySelector('#offList li b');
    return b ? Number(b.textContent.replace(/[^0-9]/g, '')) : 0;
  });
  // 3h / 6s = 1800 cycles, x60% = 1080, x2 herbs = 2160
  check('parked gains match the formula', gain6 === 2160, '+' + gain6 + ' (expect 2160)');
  await p6.click('#offClaim');
  await p6.waitForTimeout(400);
  check('parked claim credits the bank', (await wallet(p6)) === 2160, await wallet(p6));
  await ctx6.close();

  // ---------- v0.3.0: 1-minute lock + quantity queue ----------
  const ctx7 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p7 = await ctx7.newPage();
  p7.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p7.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p7.addInitScript(() => {
    if (localStorage.getItem('hexforge-v1')) return;
    localStorage.setItem('hexforge-v1', JSON.stringify({
      v: 1, t: Date.now(), lastSeen: Date.now(), active: 0, rig: 0,
      chars: [
        { name: 'Maeve', cls: 'Witch', icon: 'W', seenAt: Date.now(), skills: { forage: { lvl: 5, xp: 0 }, alch: { lvl: 1, xp: 0 } }, act: null, queue: [] },
        { name: 'Rook', cls: 'Knight', icon: 'R', seenAt: Date.now() - 20000, skills: { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 } },
          act: { id: 'pick', started: Date.now() - 20000, left: null }, queue: [] }
      ],
      inv: { herb: 0, potion: 0 }, gold: 0, sigils: 0, rig: 0,
      tasks: { list: [
        { id: 'y1', kind: 'gather', label: 'Harvest herbs', need: 50, prog: 0, reward: 6 },
        { id: 'y2', kind: 'brew', label: 'Brew potions', need: 5, prog: 0, reward: 6 },
        { id: 'y3', kind: 'actions', label: 'Complete actions', need: 70, prog: 0, reward: 6 },
        { id: 'y4', kind: 'gather', label: 'Harvest herbs', need: 90, prog: 0, reward: 6 },
        { id: 'y5', kind: 'actions', label: 'Complete actions', need: 110, prog: 0, reward: 6 }
      ], next: Date.now() + 3600000 },
      tab: 'forage'
    }));
  });
  await p7.goto(BASE + '/?lock=' + Date.now());
  await p7.waitForSelector('.rost');
  const acts7 = await p7.$$eval('.rost .rst-act', els => els.map(e => e.textContent.trim()));
  check('parked characters show their last action', /Foraging/.test(acts7[1]), acts7[1]);
  await p7.locator('.rost').nth(1).click();
  await p7.waitForTimeout(400);
  const nowActive = await p7.textContent('.rost.on b');
  check('any character can be taken over instantly', /Rook/.test(nowActive), nowActive.trim());
  await p7.locator('.rost').nth(1).click();
  await p7.waitForTimeout(400);
  check('tapping the active character opens its sheet', await p7.locator('#charPanel.show').count() === 1, 'sheet shown');
  const sheet = (await p7.textContent('#charBody')).replace(/\s+/g, ' ');
  check('sheet shows character stats', /Rook/.test(sheet) && /Total level/.test(sheet) && /Foraging/.test(sheet), sheet.slice(0, 70));
  await p7.click('#charClose');
  await p7.waitForTimeout(300);

  // quantity: + twice -> 3, ADD -> queue shows x3
  const plus = p7.locator('#panelForage .row').first().locator('.step[data-step="1"]');
  await plus.click(); await plus.click();
  check('stepper reaches 3', (await p7.locator('#panelForage .row').first().locator('.qty').textContent()).trim() === '3',
        await p7.locator('#panelForage .row').first().locator('.qty').textContent());
  await p7.locator('#panelForage .row').first().locator('.qadd').click();
  await p7.waitForTimeout(400);
  const qtext = (await p7.textContent('#queue')).replace(/\s+/g, ' ').trim();
  check('queue stores the quantity', /3 left/.test(qtext) || /×3/.test(qtext), qtext.slice(0, 60));
  const queued = await p7.$$eval('#queue .qitem', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  check('queue shows what is running now', queued.length >= 1 && /now/.test(queued[0]), queued[0] || '');
  await ctx7.close();

  // ---------- v0.4.0: linear bar, stats, badge, dev panel, queue delete ----------
  const ctx8 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p8 = await ctx8.newPage();
  p8.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p8.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p8.addInitScript(() => {
    if (localStorage.getItem('hexforge-v1')) return;
    localStorage.setItem('hexforge-v1', JSON.stringify({
      v: 1, t: Date.now(), lastSeen: Date.now(), active: 0, rig: 0, speed: 1,
      chars: [
        { name: 'Maeve', cls: 'Witch', icon: 'W', seenAt: Date.now(), skills: { forage: { lvl: 9, xp: 5 }, alch: { lvl: 4, xp: 0 } }, act: null, queue: [] },
        { name: 'Rook', cls: 'Knight', icon: 'R', seenAt: Date.now(), skills: { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 } }, act: null, queue: [] }
      ],
      inv: { herb: 40, potion: 0 }, gold: 0, sigils: 0, rig: 0,
      tasks: { list: [
        { id: 'c1', kind: 'gather', label: 'Harvest herbs', need: 20, prog: 20, reward: 7 },
        { id: 'c2', kind: 'brew', label: 'Brew potions', need: 5, prog: 1, reward: 6 },
        { id: 'c3', kind: 'actions', label: 'Complete actions', need: 70, prog: 0, reward: 6 },
        { id: 'c4', kind: 'gather', label: 'Harvest herbs', need: 90, prog: 0, reward: 6 },
        { id: 'c5', kind: 'actions', label: 'Complete actions', need: 110, prog: 0, reward: 6 }
      ], next: Date.now() + 3600000 },
      tab: 'forage'
    }));
  });
  await p8.goto(BASE + '/?v4=' + Date.now());
  await p8.waitForSelector('.rost');

  check('no circular ring left in the card', await p8.locator('svg.ring').count() === 0, 'svg.ring=' + await p8.locator('svg.ring').count());
  check('progress is a straight bar', await p8.locator('.prog i').count() === 1, 'bars=' + await p8.locator('.prog i').count());

  // claimable contract must badge the tab
  const badge = p8.locator('#taskBadge');
  check('tab badges a claimable contract', (await badge.textContent()).trim() === '1' && await badge.evaluate(e => e.classList.contains('on')),
        await badge.textContent());

  // dev panel: speed x10 shortens a 6s cycle to 0.6s
  await p8.click('#btnReset');
  await p8.waitForSelector('#devPanel.show');
  check('developer panel opens', await p8.locator('#devPanel.show').count() === 1, 'open');
  await p8.locator('#devSpeed button[data-sp="10"]').click();
  await p8.locator('#devClose').click();
  const herbBefore = await wallet(p8);
  await p8.locator('#panelForage .row .go').first().click();
  await p8.waitForTimeout(1300);
  const fastDelta = (await wallet(p8)) - herbBefore;
  check('speed x10 really accelerates the loop', fastDelta >= 2, '+' + fastDelta + ' herbs in 1.3s (x1 would be 0)');
  const statCount = await p8.locator('#actStats .stat').count().catch(() => 0);
  check('card is minimal (no stat grid)', statCount === 0, statCount + ' stats');
  const cardVisible = await p8.locator('#card').isVisible();
  check('action card is visible after creating a character', cardVisible, 'visible=' + cardVisible);

  // queue: two entries, tap the second to delete it
  await p8.locator('.tab[data-tab="alch"]') && null;
  await p8.click('.tab[data-tab="forage"]');
  await p8.locator('#panelForage .row').nth(1).locator('.qadd').click();
  await p8.locator('#panelForage .row').nth(2).locator('.qadd').click();
  await p8.waitForTimeout(300);
  const before8 = await p8.locator('#queue [data-i]').count();
  await p8.locator('#queue [data-i]').first().click();
  await p8.waitForTimeout(300);
  const after8 = await p8.locator('#queue [data-i]').count();
  check('tapping a queued action deletes it', after8 === before8 - 1, before8 + ' -> ' + after8);
  await ctx8.close();

  // ---------- v0.5.0: Wispwood dungeon ----------
  const mkSave9 = (over) => `(() => {
    if (localStorage.getItem('hexforge-v1')) return;
    const base = {
      v: 1, t: Date.now(), lastSeen: Date.now(), active: 0, rig: 0, speed: ${over.speed || 50},
      chars: [
        { name: 'Maeve', cls: 'Witch', icon: 'W', seenAt: Date.now(),
          skills: { forage: { lvl: 6, xp: 0 }, alch: { lvl: 3, xp: 0 }, delve: { lvl: ${over.delve || 12}, xp: 0 } },
          act: null, queue: [] },
        { name: 'Rook', cls: 'Knight', icon: 'R', seenAt: Date.now(),
          skills: { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 }, delve: { lvl: 1, xp: 0 } }, act: null, queue: [] }
      ],
      inv: { herb: 0, potion: 0, key: ${over.keys || 0} }, gold: 0, keys: 0, sigils: 0, rig: 0,
      run: ${over.run === undefined ? 'null' : JSON.stringify(over.run)},
      tasks: { list: [
        { id: 'd1', kind: 'gather', label: 'Harvest herbs', need: 40, prog: 0, reward: 7 },
        { id: 'd2', kind: 'actions', label: 'Complete actions', need: 60, prog: 0, reward: 6 },
        { id: 'd3', kind: 'gather', label: 'Harvest herbs', need: 90, prog: 0, reward: 6 },
        { id: 'd4', kind: 'actions', label: 'Complete actions', need: 120, prog: 0, reward: 6 },
        { id: 'd5', kind: 'gather', label: 'Harvest herbs', need: 150, prog: 0, reward: 6 }
      ], next: Date.now() + 3600000 },
      tab: 'delve'
    };
    localStorage.setItem('hexforge-v1', JSON.stringify(base));
  })();`;

  // 9a: BANK moves a carried pile into the wallet and closes the run
  const ctx9 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p9 = await ctx9.newPage();
  p9.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p9.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p9.addInitScript(mkSave9({ keys: 6, delve: 25, run: { floor: 4, unbanked: { gold: 100, herb: 20 } } }));
  await p9.goto(BASE + '/?dungeon=' + Date.now());
  await p9.waitForSelector('#panelDelve .row');
  const delveTxt = (await p9.textContent('#panelDelve')).replace(/\s+/g, ' ');
  check('delve tab shows keys, floor and win chance', /floor 4/.test(delveTxt) && /\d+% · pw/.test(delveTxt) && /🔑/.test(delveTxt), delveTxt.slice(0, 60));
  check('carried loot is shown before banking', /\+100 gold/.test(delveTxt), (delveTxt.match(/\+100 gold[^·]*/) || ['none'])[0]);

  await p9.click('#bankBtn');
  await p9.waitForTimeout(500);
  const goldAfter = await p9.evaluate(() => Number((document.getElementById('wGold').textContent || '0').replace(/[^0-9]/g, '')));
  check('BANK moves the pile into the wallet', goldAfter === 100, 'gold=' + goldAfter);
  check('BANK ends the run', /nothing carried/.test(await p9.textContent('#panelDelve')), 'run cleared');

  // 9a2: wins climb the floor and fill the pile (a wipe ends the attempt, so retry)
  let afterFight = '';
  let climbed = false;
  for (let attempt = 0; attempt < 4 && !climbed; attempt++) {
    const btn = p9.locator('#delveBtn');
    if (await btn.isEnabled()) await btn.click();
    await p9.waitForTimeout(1600);
    afterFight = (await p9.textContent('#panelDelve')).replace(/\s+/g, ' ');
    climbed = /floor ([2-9]|[1-9][0-9])/.test(afterFight);
  }
  check('winning climbs the floor', climbed, (afterFight.match(/floor [0-9]+/) || ['none'])[0] + ' after retries');
  check('loot piles up unbanked', /\+\d+ (gold|herbs)/.test(afterFight), (afterFight.match(/\+\d+ (gold|herbs)[^·]*/) || ['none'])[0]);
  await ctx9.close();

  // 9b: a wipe at depth keeps exactly half
  const ctx10 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p10 = await ctx10.newPage();
  p10.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p10.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p10.addInitScript(mkSave9({ keys: 40, delve: 1, speed: 4, run: { floor: 60, unbanked: { gold: 100 } } }));
  await p10.goto(BASE + '/?wipe=' + Date.now());
  await p10.waitForSelector('#panelDelve .row');

  let wiped = false, expectedHalf = -1, walletAtWipe = -1;
  for (let attempt = 0; attempt < 8 && !wiped; attempt++) {
    const txt = (await p10.textContent('#panelDelve')).replace(/\s+/g, ' ');
    const m = txt.match(/\+(\d+) gold/);
    if (!m) break;                       // run already cleared by an earlier loss
    const pile = Number(m[1]);
    const btn = p10.locator('#delveBtn');
    if (!(await btn.isEnabled())) break;
    await btn.click();
    await p10.waitForTimeout(5200);   // 18s / speed 4 = one fight per window
    const after = (await p10.textContent('#panelDelve')).replace(/\s+/g, ' ');
    if (/nothing carried/.test(after)) {
      wiped = true;
      expectedHalf = Math.floor(pile / 2);
      walletAtWipe = Number((await p10.textContent('#wGold')).replace(/[^0-9]/g, ''));
    }
  }
  check('a wipe keeps half the pile', wiped && walletAtWipe === expectedHalf,
        wiped ? 'gold=' + walletAtWipe + ' expected ' + expectedHalf : 'no wipe in 8 fights');
  check('a wipe ends the run', wiped, wiped ? 'run cleared' : 'still running');
  await ctx10.close();

  // ---------- v0.9.0: class tree, character tab, shop, new activities ----------
  const ctx11 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p11 = await ctx11.newPage();
  p11.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p11.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p11.addInitScript(() => {
    if (localStorage.getItem('hexforge-v1')) return;
    localStorage.setItem('hexforge-v1', JSON.stringify({
      v: 1, t: Date.now(), lastSeen: Date.now(), active: 0, rig: 0, speed: 1,
      account: { name: 'Tester', created: Date.now() },
      chars: [{ name: 'Maeve', cls: 'Beginner', clsKey: 'beginner', icon: '🧭', seenAt: Date.now(),
                skills: { forage: { lvl: 4, xp: 0 }, alch: { lvl: 3, xp: 0 }, delve: { lvl: 3, xp: 0 } },
                act: null, queue: [] }],
      inv: { herb: 0, potion: 0, key: 2 }, gold: 200, sigils: 0, rig: 0, run: null,
      tasks: { list: [], next: Date.now() + 3600000 }, tab: 'forage'
    }));
  });
  await p11.goto(BASE + '/?v9=' + Date.now());
  await p11.waitForSelector('#rChar');

  check('character tab is the default', await p11.locator('.rtab.active').textContent() === 'Character', await p11.locator('.rtab.active').textContent());
  const charTxt = (await p11.textContent('#rChar')).replace(/\s+/g, ' ');
  check('character tab shows name and class', /Maeve/.test(charTxt) && /Beginner/.test(charTxt), charTxt.slice(0, 60));
  check('character tab shows currency', /Gold/.test(charTxt) && /200/.test(charTxt), 'gold shown');

  // total level 10 → choose a path
  check('specialise prompt appears at level 10', await p11.locator('#specBtn').count() === 1, 'button present');
  await p11.click('#specBtn');
  await p11.waitForSelector('#specPanel.show');
  check('four tier-1 paths offered', await p11.locator('#specGrid .ccard').count() === 4, await p11.locator('#specGrid .ccard').count());
  await p11.click('#specGrid .ccard[data-cls="witch"]');
  await p11.waitForTimeout(400);
  const afterSpec = (await p11.textContent('#rChar')).replace(/\s+/g, ' ');
  check('choosing a path changes the class', /Witch/.test(afterSpec), afterSpec.slice(0, 40));

  // shop
  await p11.click('.rtab[data-r="shop"]');
  await p11.waitForTimeout(300);
  check('shop lists three items', await p11.locator('#rShop .shopitem').count() === 3, await p11.locator('#rShop .shopitem').count());
  const goldBefore11 = Number((await p11.textContent('#wGold')).replace(/[^0-9]/g, ''));
  await p11.locator('#rShop .buybtn').first().click();
  await p11.waitForTimeout(400);
  const goldAfter11 = Number((await p11.textContent('#wGold')).replace(/[^0-9]/g, ''));
  check('buying a key costs 45 gold', goldBefore11 - goldAfter11 === 45, goldBefore11 + ' -> ' + goldAfter11);

  // new activities
  await p11.click('.tab[data-tab="forage"]');
  await p11.waitForTimeout(300);
  const forageTxt = await p11.textContent('#panelForage');
  check('snare action exists for rangers', /Set Snares/.test(forageTxt), 'snare row present');
  await p11.click('.tab[data-tab="delve"]');
  await p11.waitForTimeout(400);
  check('patrol action exists for knights', /Patrol Road/.test(await p11.textContent('#panelDelve')), 'patrol row present');
  await ctx11.close();

  // ---------- v0.10.0: crew ----------
  const ctx12 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p12 = await ctx12.newPage();
  p12.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p12.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p12.addInitScript(() => {
    if (localStorage.getItem('hexforge-v1')) return;
    const mk = (n, cls) => ({ name: n, cls: cls, clsKey: 'beginner', icon: '🧭', seenAt: Date.now(),
      skills: { forage: { lvl: 5, xp: 0 }, alch: { lvl: 2, xp: 0 }, delve: { lvl: 2, xp: 0 } },
      act: null, crew: null, crewBuf: {}, crewAt: Date.now(), queue: [] });
    localStorage.setItem('hexforge-v1', JSON.stringify({
      v: 1, t: Date.now(), lastSeen: Date.now(), active: 0, rig: 0, speed: 50,
      account: { name: 'Tester', created: Date.now() },
      chars: [mk('Maeve', 'Beginner'), mk('Rook', 'Beginner'), mk('Wren', 'Beginner')],
      inv: { herb: 0, potion: 0, key: 0 }, gold: 0, sigils: 0, rig: 0, run: null,
      tasks: { list: [], next: Date.now() + 3600000 }, tab: 'crew'
    }));
  });
  await p12.goto(BASE + '/?crew=' + Date.now());
  await p12.waitForSelector('#panelCrew .row');
  check('crew tab lists idle characters', await p12.locator('#panelCrew .crewsel').count() === 2, await p12.locator('#panelCrew .crewsel').count());
  check('crew tab shows the hero row', await p12.locator('#panelCrew .herotag').count() === 1, 'hero row');
  check('roster marks the hero', await p12.locator('.rost.on .rtag').first().textContent() === 'HERO', 'HERO tag');

  // assign both to the same task
  await p12.selectOption('#panelCrew .crewsel >> nth=0', 'forage');
  await p12.waitForTimeout(400);
  const h0 = Number((await p12.textContent('#wHerb')).replace(/[^0-9]/g, ''));
  await p12.waitForTimeout(1500);
  const h1 = Number((await p12.textContent('#wHerb')).replace(/[^0-9]/g, ''));
  check('an assigned character produces while you play', h1 > h0, h0 + ' -> ' + h1);

  await p12.selectOption('#panelCrew .crewsel >> nth=1', 'forage');
  await p12.waitForTimeout(400);
  const crewTxt = (await p12.textContent('#panelCrew')).replace(/\s+/g, ' ');
  check('two workers show a shared task line', /2 of 2 working/.test(crewTxt), (crewTxt.match(/\d of \d working[^·]*/) || ['none'])[0]);
  check('assigned characters are tagged CREW', await p12.locator('.rost .rtag.crew').count() === 2, await p12.locator('.rost .rtag.crew').count());
  const alchDisabled = await p12.evaluate(() => {
    const sel = document.querySelectorAll('#panelCrew .crewsel')[0];
    const opt = [...sel.options].find(o => o.value === 'alch');
    return opt ? opt.disabled : null;
  });
  check('crew cannot work a skill the hero has not levelled', alchDisabled === true, 'alchemy locked (hero LV 2)');

  // crew class is changeable
  await p12.selectOption('#panelCrew .crewcls >> nth=0', 'witch');
  await p12.waitForTimeout(400);
  const crewTxt2 = (await p12.textContent('#panelCrew')).replace(/\s+/g, ' ');
  check('crew class can be changed', /Witch/.test(crewTxt2), (crewTxt2.match(/\w+\s*Witch/) || ['no witch'])[0]);

  // second worker earns 70%
  const rates = await p12.evaluate(() => {
    const rows = [...document.querySelectorAll('#panelCrew .rmeta')].map(e => e.textContent);
    return rows.join(' | ');
  });
  check('per-hour rate is shown per worker', /hr/.test(rates), rates.slice(0, 80));

  // unassign both: production must stop
  await p12.selectOption('#panelCrew .crewsel >> nth=0', '');
  await p12.waitForTimeout(300);
  await p12.selectOption('#panelCrew .crewsel >> nth=1', '');
  await p12.waitForTimeout(300);
  const h2 = Number((await p12.textContent('#wHerb')).replace(/[^0-9]/g, ''));
  await p12.waitForTimeout(1200);
  const h3 = Number((await p12.textContent('#wHerb')).replace(/[^0-9]/g, ''));
  check('unassigning stops that worker', h3 - h2 <= 2, h2 + ' -> ' + h3);
  await ctx12.close();

  check('no console or page errors', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : 'none');
  await browser.close();

  // ---------- review packet ----------
  const report = { base: BASE, when: new Date().toISOString(), pass, checks, errors };
  fs.writeFileSync(path.join(__dirname, 'report.json'), JSON.stringify(report, null, 2));

  const lines = [
    '# HEXFORGE — QA review packet',
    '',
    `**${pass ? 'PASS' : 'FAIL'}** · ${checks.length - checks.filter(c => !c.ok).length}/${checks.length} checks · ${BASE}`,
    `run ${new Date().toISOString().replace('T', ' ').slice(0, 16)} UTC`,
    '',
    '## What was proven by playing it',
    ''
  ];
  checks.forEach(c => lines.push(`- ${c.ok ? '✅' : '❌'} **${c.name}** — ${c.detail}`));
  lines.push('', '## Look at these', '', '![desktop](shots/desktop.png)', '', '![mobile](shots/mobile.png)');
  if (errors.length) lines.push('', '## Errors', '', ...errors.map(e => '- `' + e + '`'));
  fs.writeFileSync(path.join(__dirname, 'REVIEW.md'), lines.join('\n'));

  console.log('\n' + (pass ? 'GATE PASSED' : 'GATE FAILED') + ' — packet at qa/REVIEW.md');
  process.exit(pass ? 0 : 1);
})().catch(e => {
  console.error('GATE CRASHED:', e.message);
  process.exit(2);
});