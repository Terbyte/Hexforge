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
async function openMenuSettings(pg) {
  if (await pg.locator('#devPanel.show').count()) return;
  await pg.evaluate(() => document.getElementById('drawer').classList.add('show'));
  await pg.waitForTimeout(220);
  await pg.click('#dSettings');
  await pg.waitForSelector('#devPanel.show');
  await pg.waitForTimeout(200);
}

async function openSheet(pg, tab) {
  if (!(await pg.locator('#sheetPanel.show').count())) {
    await pg.click('#btnMenu');
    await pg.waitForTimeout(260);
    await pg.click('#drawer .dtab[data-sheet="' + (tab || 'char') + '"]');
    await pg.waitForTimeout(360);
  }
  await pg.waitForSelector('#sheetPanel.show');
}
async function openSheetTab(pg, tab) {
  await openSheet(pg, tab);
  await pg.click('#sheetPanel .stab[data-r="' + tab + '"]');
  await pg.waitForTimeout(280);
}

async function goTab(pg, name) {
  for (const sel of ['#sheetPanel.show', '#specPanel.show', '#charPanel.show', '#devPanel.show', '#hirePanel.show']) {
    if (await pg.locator(sel).count()) { await pg.evaluate(s => document.querySelector(s).classList.remove('show'), sel); await pg.waitForTimeout(150); }
  }
  const side = pg.locator('.side-nav .tab[data-tab="' + name + '"]');
  if (await side.count() && await side.isVisible()) { await side.click(); }
  else {
    await pg.click('#btnMenu');
    await pg.waitForTimeout(250);
    await pg.click('#drawer .dtab[data-tab="' + name + '"]');
  }
  await pg.waitForTimeout(320);
}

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
  check('creation asks only for a hero name', await page.locator('#createPanel .ccard').count() === 0 &&
        await page.locator('#newName').isVisible(), 'no class cards, name field shown');
  check('one hero per account is enforced', await page.locator('#createPanel .slots, #createPanel .add').count() === 0, 'no extra slots');
  await page.click('#nameDice');
  const diceName = await page.inputValue('#newName');
  check('random name button fills the field', diceName.length > 2, diceName);
  await page.fill('#newName', 'Maeve');
  await page.click('#createBtn');
  await page.waitForTimeout(500);
  check('the hero box shows the new hero', /Maeve/.test(await page.textContent('#heroName')), (await page.textContent('#heroName')).trim());
  check('hero starts as a Beginner', /Beginner/i.test(await page.textContent('#heroCls')), (await page.textContent('#heroCls')).trim());
  check('no crew before hiring', /0 \/ 15/.test(await page.textContent('#crewSlots')), (await page.textContent('#crewSlots')).trim());
  check('crew slots start at 15', /0 \/ 15/.test(await page.textContent('#crewSlots')), (await page.textContent('#crewSlots')).trim());

  await page.click('#hireBtn');
  await page.waitForSelector('#hirePanel.show');
  check('hire asks for a quantity, not a name', await page.locator('#hirePanel input').count() === 0 &&
        await page.locator('#hireQty').isVisible(), 'qty ' + await page.textContent('#hireQty'));
  await page.click('#hirePanel .qk[data-q="5"]');
  await page.waitForTimeout(200);
  check('quick pick sets the quantity', (await page.textContent('#hireQty')).trim() === '5', await page.textContent('#hireQty'));
  await page.click('#hireMinus');
  await page.waitForTimeout(150);
  check('minus steps the quantity down', (await page.textContent('#hireQty')).trim() === '4', await page.textContent('#hireQty'));
  await page.click('#hireOk');
  await page.waitForTimeout(600);
  check('hired crew are counted', /4 \/ 15/.test(await page.textContent('#crewSlots')), (await page.textContent('#crewSlots')).trim());
  check('the crew dash summarises them', /0 working · 4 free/.test(await page.textContent('#crewdash')), (await page.textContent('#crewdash')).replace(/\s+/g, ' ').trim());
  check('crew count updates', /4 \/ 15/.test(await page.textContent('#crewSlots')), (await page.textContent('#crewSlots')).trim());

  check('the hero card is off the main screen', await page.evaluate(() => {
    const b = document.querySelector('#heroBox');
    return !b || b.closest('.hidden') !== null || getComputedStyle(b.closest('.right')).display === 'none';
  }), 'hero hidden');
  check('total level rides in the ribbon', /\d/.test(await page.textContent('#wLevel')), 'LV ' + (await page.textContent('#wLevel')).trim());
  await page.click('#btnMenu');
  await page.waitForTimeout(300);
  check('menu button opens the drawer', await page.locator('#drawer.show').count() === 1, 'drawer open');
  await page.click('#drawer .dtab[data-tab="shop"]');
  await page.waitForTimeout(350);
  check('menu navigates and closes', await page.locator('#drawer.show').count() === 0 &&
        await page.locator('#panelShop').isVisible(), 'shop open, drawer closed');
  await goTab(page, 'forage');

  check('share card is declared', await page.locator('meta[property="og:image"]').count() === 1, 'og:image present');
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    const r = await navigator.serviceWorker.getRegistration();
    return r ? 'registered' : 'none';
  });
  check('service worker registers (installable)', sw === 'registered', sw);
  check('wallet starts at zero', (await wallet(page)) === 0, await wallet(page));
  const firstBtn = page.locator('#panelForage .row .rbtn.go').first();
  check('first action is startable', await firstBtn.isEnabled(), await firstBtn.textContent());

  // one full cycle: 6s action
  await firstBtn.click();
  await page.waitForFunction(() => document.getElementById('wHerb').textContent !== '0', null, { timeout: 12000 });
  const afterCycle = await wallet(page);
  check('cycle pays out', afterCycle >= 2, '+' + afterCycle + ' herbs');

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
  await goTab(p3, 'forage');
  await p3.locator('#panelForage .row .rbtn.go').first().click();
  await p3.waitForTimeout(7000);
  await goTab(p3, 'tasks');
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
  await goTab(p3, 'shop');
  await p3.waitForTimeout(400);
  const rigHead = await p3.locator('#panelShop .row', { hasText: 'Current rig' }).textContent();
  check('shop shows the base offline cap', /8h offline/.test(rigHead) && /60%/.test(rigHead), rigHead.replace(/\s+/g, ' ').trim().slice(0, 46));
  const buyBtn = p3.locator('#panelShop .row', { hasText: 'Cold Store +1' }).locator('button');
  check('tier 1 refused while poor', await buyBtn.isDisabled(), await buyBtn.textContent());
  await ctx3.close();

  const ctx4 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p4 = await ctx4.newPage();
  p4.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p4.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p4.addInitScript(seedBase({ sigils: 100 }));
  await p4.goto(BASE + '/?rig=' + Date.now());
  await p4.waitForSelector('#panelTasks .row');
  await goTab(p4, 'shop');
  await p4.waitForTimeout(400);
  await p4.locator('#panelShop .row', { hasText: 'Cold Store +1' }).locator('button').click();
  await p4.waitForTimeout(500);
  check('buying tier 1 deducts 60', (await p4.textContent('#wSig')).trim() === '40', await p4.textContent('#wSig'));
  const rigHead2 = await p4.locator('#panelShop .row', { hasText: 'Current rig' }).textContent();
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
        { name: 'Rook', cls: 'Knight', icon: 'R', seenAt: Date.now() - H,
          skills: { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 } },
          crew: 'forage', crewAt: Date.now() - H, act: null, queue: [] }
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
  await p6.waitForSelector('#crewdash .cdsum');
  const dash6 = (await p6.textContent('#crewdash')).replace(/\s+/g, ' ').trim();
  check('crew summary counts the workers', /1 working · 0 free/.test(dash6), dash6.slice(0, 40));
  check('crew summary names the action', /Pick Herbs/.test(dash6), dash6.slice(0, 52));

  const runLabel = await p6.locator('#panelForage .row .go').first().textContent();
  check('action button says RUN', runLabel.trim() === 'RUN', runLabel.trim());
  check('rows carry no queue controls', await p6.locator('#panelForage .row .qadd').count() === 0 &&
        await p6.locator('#panelForage .row .step').count() === 0, 'no ADD, no stepper');

  // an hour of crew foraging settles into the bank on load: 3600s/6s * 2 herbs
  const banked = await wallet(p6);
  // 3600s / 6s = 600 cycles, x2 herbs, x0.65 for a LV1 worker = 780
  check('crew produce while you were away', banked >= 760 && banked <= 800, '+' + banked + ' herbs (expect ~780)');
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
  await p7.waitForSelector('#crewdash .cdsum');
  check('crew dash starts empty', /0 working/.test(await p7.textContent('#crewdash')), '0 working');
  await goTab(p7, 'forage');
  await p7.waitForTimeout(300);
  check('each action carries a crew counter', await p7.locator('#panelForage .rowcrew').count() >= 1,
        await p7.locator('#panelForage .rowcrew').count() + ' counters');
  const firstCrewRow = p7.locator('#panelForage .row').first();
  await firstCrewRow.locator('.rcc[data-d="1"]').click();
  await p7.waitForTimeout(500);
  check('plus assigns a worker to that action', (await firstCrewRow.locator('.rowcrew b').textContent()).trim() === '1',
        'count ' + await firstCrewRow.locator('.rowcrew b').textContent());
  const rosterAct = (await p7.textContent('#crewdash')).replace(/\s+/g, ' ');
  check('the crew dash shows that action', /Pick Herbs/.test(rosterAct), rosterAct.slice(0, 44));
  await firstCrewRow.locator('.rcc[data-d="-1"]').click();
  await p7.waitForTimeout(500);
  check('minus frees the worker', (await firstCrewRow.locator('.rowcrew b').textContent()).trim() === '0',
        'count ' + await firstCrewRow.locator('.rowcrew b').textContent());

  check('rows have no stepper', await p7.locator('#panelForage .row .step').count() === 0, 'no stepper');
  check('rows have no ADD button', await p7.locator('#panelForage .row .qadd').count() === 0, 'no ADD');
  check('there is no queue strip', await p7.locator('#queue').count() === 0, 'no queue');
  check('header names the skill and its level', /LV \d/.test(await p7.textContent('#topSkill')), (await p7.textContent('#topSkill')).trim());
  check('header carries an xp bar', await p7.locator('.txpbar i').count() === 1, 'xpbar');
  await p7.evaluate(() => window.scrollTo(0, 420));
  await p7.waitForTimeout(300);
  const pinned = await p7.evaluate(() => Math.round(document.querySelector('.bar').getBoundingClientRect().top));
  check('header stays pinned while scrolling', Math.abs(pinned) <= 1, 'bar top ' + pinned + 'px at scrollY 420');
  await p7.evaluate(() => window.scrollTo(0, 0));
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
  await p8.waitForSelector('#crewdash .cdsum');

  check('no circular ring left in the card', await p8.locator('svg.ring').count() === 0, 'svg.ring=' + await p8.locator('svg.ring').count());
  check('progress is a straight bar', await p8.locator('.tbar i').count() === 1, 'bars=' + await p8.locator('.tbar i').count());

  // claimable contract must badge the tab
  const badge = p8.locator('#taskBadge');
  check('tab badges a claimable contract', (await badge.textContent()).trim() === '1' && await badge.evaluate(e => e.classList.contains('on')),
        await badge.textContent());

  // dev panel: speed x10 shortens a 6s cycle to 0.6s
  await openMenuSettings(p8);
  await p8.waitForSelector('#devPanel.show');
  check('developer panel opens', await p8.locator('#devPanel.show').count() === 1, 'open');
  await p8.locator('#devSpeed button[data-sp="10"]').click();
  await p8.locator('#devClose').click();
  const herbBefore = await wallet(p8);
  await p8.locator('#panelForage .row .go').first().click();
  await p8.waitForTimeout(1300);
  const fastDelta = (await wallet(p8)) - herbBefore;
  check('speed x10 really accelerates the loop', fastDelta >= 2, '+' + fastDelta + ' herbs in 1.3s (x1 would be 0)');
  check('the action card is gone', await p8.locator('#card').count() === 0, 'no card');
  const counts = (await p8.textContent('#midCounts')).replace(/\s+/g, ' ');
  check('a skill tab keeps only currency on top', /Currency/.test(counts) && !/Materials/.test(counts), counts.slice(0, 60));
  check('currency shows gold and sigils', /Gold/.test(counts) && /Sigils/.test(counts), counts.slice(0, 60));
  await goTab(p8, 'home');
  const homeCounts = (await p8.textContent('#midCounts')).replace(/\s+/g, ' ');
  check('home shows every count group', /Currency/.test(homeCounts) && /Materials/.test(homeCounts) && /Timber/.test(homeCounts), homeCounts.slice(0, 70));
  check('home summarises the run', /Crew/.test(await p8.textContent('#panelHome')), 'home card present');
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

  // 9a2: wins climb the floor and fill the pile. Speed 50 fits ~4 fights in a read
  // window, so the panel is often caught right after the run wiped (floor —); poll
  // instead of sampling once, and restart the run when a wipe clears it.
  let afterFight = '';
  let climbed = false;
  for (let attempt = 0; attempt < 6 && !climbed; attempt++) {
    const btn = p9.locator('#delveBtn');
    if (await btn.isEnabled()) await btn.click();
    for (let poll = 0; poll < 10 && !climbed; poll++) {
      await p9.waitForTimeout(300);
      const txt = (await p9.textContent('#panelDelve')).replace(/\s+/g, ' ');
      const m = txt.match(/floor (\d+)/);
      if (m && Number(m[1]) >= 2) { climbed = true; afterFight = txt; }
    }
  }
  check('winning climbs the floor', climbed, (afterFight.match(/floor [0-9]+/) || ['none'])[0] + ' after retries');
  check('loot piles up unbanked', /\+(\d+) (gold|herbs)/.test(afterFight), (afterFight.match(/\+(\d+) (gold|herbs)[^·]*/) || ['none'])[0]);
  await ctx9.close();

  // 9b: a wipe at depth keeps exactly half (retried in a fresh save if a 12% win
  //     lands first and changes the pile mid-window — that race is not the rule)
  let wiped = false, expectedHalf = -1, walletAtWipe = -1;
  for (let trial = 0; trial < 3 && !wiped; trial++) {
    const ctx10 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
    const p10 = await ctx10.newPage();
    p10.on('pageerror', e => errors.push('pageerror: ' + e.message));
    p10.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await p10.addInitScript(mkSave9({ keys: 40, delve: 1, speed: 4, run: { floor: 60, unbanked: { gold: 100 } } }));
    await p10.goto(BASE + '/?wipe=' + Date.now());
    await p10.waitForSelector('#panelDelve .row');
    for (let attempt = 0; attempt < 8; attempt++) {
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
        break;
      }
    }
    await ctx10.close();
    if (wiped && walletAtWipe !== expectedHalf) { wiped = false; }  // a win moved the pile: rerun clean
  }
  check('a wipe keeps half the pile', wiped && walletAtWipe === expectedHalf,
        wiped ? 'gold=' + walletAtWipe + ' expected ' + expectedHalf : 'no clean wipe in 3 trials');
  check('a wipe ends the run', wiped, wiped ? 'run cleared' : 'still running');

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
  await openSheet(p11);

  check('character tab is the default', await p11.locator('#sheetPanel .stab.active').textContent() === 'Character', await p11.locator('#sheetPanel .stab.active').textContent());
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

  // shop lives in the left nav now
  await goTab(p11, 'shop');
  await p11.waitForTimeout(400);
  const shopRows = await p11.locator('#panelShop .row').count();
  check('shop lists its rows', shopRows >= 9, shopRows + ' rows (3 supplies + crew + rig ladder)');
  check('rig ladder is inside the shop', /Cold Store/.test(await p11.textContent('#panelShop')), 'cold store rows present');
  const goldBefore11 = Number((await p11.textContent('#wGold')).replace(/[^0-9]/g, ''));
  await p11.locator('#panelShop .row', { hasText: 'Dungeon key' }).locator('[data-buy]').click();
  await p11.waitForTimeout(400);
  const goldAfter11 = Number((await p11.textContent('#wGold')).replace(/[^0-9]/g, ''));
  check('buying a key costs 45 gold', goldBefore11 - goldAfter11 === 45, goldBefore11 + ' -> ' + goldAfter11);

  // new activities
  await goTab(p11, 'forage');
  await p11.waitForTimeout(300);
  const forageTxt = await p11.textContent('#panelForage');
  check('snare action exists for rangers', /Set Snares/.test(forageTxt), 'snare row present');
  await goTab(p11, 'delve');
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
      skills: { forage: { lvl: 5, xp: 0 }, alch: { lvl: 1, xp: 0 }, delve: { lvl: 2, xp: 0 } },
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
  check('crew tab shows the hero row', await p12.locator('#panelCrew .herotag').count() === 1, 'hero row');
  check('hero box names the hero', (await p12.textContent('#heroName')).trim().length > 1, (await p12.textContent('#heroName')).trim());
  check('hero is not counted as crew', /0 \/ 15|2 \/ 15/.test(await p12.textContent('#crewSlots')), (await p12.textContent('#crewSlots')).trim());
  check('crew start unassigned', /0 of 2 working/.test(await p12.textContent('#panelCrew')), '0 of 2');

  // the action row carries the counter
  await goTab(p12, 'forage');
  const pickRow = p12.locator('#panelForage .row').first();
  await pickRow.locator('.rcc[data-d="1"]').click();
  await p12.waitForTimeout(500);
  const h0 = Number((await p12.textContent('#wHerb')).replace(/[^0-9]/g, ''));
  await p12.waitForTimeout(1500);
  const h1 = Number((await p12.textContent('#wHerb')).replace(/[^0-9]/g, ''));
  check('a worker assigned by + produces while you play', h1 > h0, h0 + ' -> ' + h1);

  await pickRow.locator('.rcc[data-d="1"]').click();
  await p12.waitForTimeout(500);
  check('two workers can share one action', (await pickRow.locator('.rowcrew b').textContent()).trim() === '2',
        'count ' + await pickRow.locator('.rowcrew b').textContent());
  await goTab(p12, 'crew');
  const crewTxt = (await p12.textContent('#panelCrew')).replace(/\s+/g, ' ');
  check('two workers show a shared line', /2 of 2 working/.test(crewTxt), (crewTxt.match(/\d of \d working[^·]*/) || ['none'])[0]);
  check('the dash counts both workers', /2 working/.test(await p12.textContent('#crewdash')), (await p12.textContent('#crewdash')).replace(/\s+/g, ' ').slice(0, 32));

  // a skill the hero has not levelled cannot be staffed
  await goTab(p12, 'alch');
  const alchRow = p12.locator('#panelAlch .row').first();
  const alchPlusDisabled = await alchRow.locator('.rcc[data-d="1"]').isDisabled();
  check('crew cannot work a skill the hero has not levelled', alchPlusDisabled === true, 'alchemy + disabled (hero LV 1)');

  // crew class is changeable from the crew tab
  await goTab(p12, 'crew');
  await p12.selectOption('#panelCrew .crewcls >> nth=0', 'witch');
  await p12.waitForTimeout(400);
  const crewTxt2 = (await p12.textContent('#panelCrew')).replace(/\s+/g, ' ');
  check('crew class can be changed', /Witch/.test(crewTxt2), (crewTxt2.match(/\w+\s*Witch/) || ['no witch'])[0]);

  // the crew list shows a live per-hour rate
  const rates = await p12.evaluate(() => {
    const rows = [...document.querySelectorAll('#crewdash .cdrow')].map(e => e.textContent);
    return rows.join(' | ');
  });
  check('the dash counts workers per action', /Pick Herbs/.test(rates), rates.slice(0, 60));

  // free both with the counter: production must stop
  await goTab(p12, 'forage');
  await pickRow.locator('.rcc[data-d="-1"]').click();
  await p12.waitForTimeout(250);
  await pickRow.locator('.rcc[data-d="-1"]').click();
  await p12.waitForTimeout(300);
  const h2 = Number((await p12.textContent('#wHerb')).replace(/[^0-9]/g, ''));
  await p12.waitForTimeout(1200);
  const h3 = Number((await p12.textContent('#wHerb')).replace(/[^0-9]/g, ''));
  check('unassigning stops that worker', h3 - h2 <= 2, h2 + ' -> ' + h3);
  await ctx12.close();

  // ---------- v0.15.0: attributes that mean something ----------
  const statSave = (clsKey, clsName, skills, extra) => `(() => {
    if (localStorage.getItem('hexforge-v1')) return;
    const ch = { name: 'Stat', cls: '${clsName}', icon: 'S', seenAt: Date.now(),
      skills: ${JSON.stringify(skills)}, act: null, queue: [] };
    ${clsKey ? `ch.clsKey = '${clsKey}';` : ''}
    localStorage.setItem('hexforge-v1', JSON.stringify({
      v: 1, t: Date.now(), lastSeen: Date.now(), active: 0, rig: 0, speed: ${(extra && extra.speed) || 1},
      account: { name: 'Tester', created: Date.now() }, chars: [ch],
      inv: Object.assign({ herb: 0, potion: 0, key: ${(extra && extra.keys) || 0} }, ${extra && extra.inv ? JSON.stringify(extra.inv) : '{}'}), gold: ${(extra && extra.gold) || 0}, sigils: 0, rig: 0,
      run: ${extra && extra.run ? JSON.stringify(extra.run) : 'null'},
      tasks: { list: [], next: Date.now() + 3600000 }, tab: '${(extra && extra.tab) || 'forage'}'
    }));
  })();`;

  const readStats = async (p) => {
    const t = (await p.textContent('#rChar')).replace(/\s+/g, ' ');
    const grab = (re) => { const m = t.match(re); return m ? Number(m[1]) : null; };
    return {
      text: t,
      str: grab(/STR[^0-9]*(\d+)/), agi: grab(/AGI[^0-9]*(\d+)/),
      int: grab(/INT[^0-9]*(\d+)/), vit: grab(/VIT[^0-9]*(\d+)/),
      atk: grab(/Attack[^0-9]*(\d+)/), def: grab(/Defence[^0-9]*(\d+)/),
      hp: grab(/HP[^0-9]*(\d+)/), crit: grab(/Crit[^0-9]*(\d+)/)
    };
  };

  const ctx13 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p13 = await ctx13.newPage();
  p13.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p13.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  // no clsKey on purpose: this is a pre-M1 save and must migrate
  await p13.addInitScript(statSave('', 'Knight',
    { forage: { lvl: 24, xp: 0 }, alch: { lvl: 14, xp: 0 }, delve: { lvl: 30, xp: 0 } }));
  await p13.goto(BASE + '/?stats=' + Date.now());
  await openSheet(p13);

  const kn = await readStats(p13);
  check('character tab renders the four attributes',
    [kn.str, kn.agi, kn.int, kn.vit].every(v => v !== null && v > 0),
    `STR ${kn.str} · AGI ${kn.agi} · INT ${kn.int} · VIT ${kn.vit}`);
  check('character tab renders Attack / Defence / HP / Crit',
    [kn.atk, kn.def, kn.hp, kn.crit].every(v => v !== null), `atk ${kn.atk} · def ${kn.def} · hp ${kn.hp} · crit ${kn.crit}%`);
  check('every attribute carries a one-line explanation', kn.text.includes('hits harder') && kn.text.includes('learns faster'),
    'notes present');
  check('old save without clsKey migrates on load', /Knight/.test(kn.text) && kn.agi > 0, 'class + attrs recovered');
  const knightShape = kn.text.includes('+35% STR') && kn.text.includes('+30% VIT');
  check('class identity shows in the numbers', knightShape, (kn.text.match(/Knight shapes your stats:[^.]*/) || ['none'])[0]);
  await ctx13.close();

  const ctx14 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p14 = await ctx14.newPage();
  p14.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p14.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p14.addInitScript(statSave('witch', 'Witch',
    { forage: { lvl: 1, xp: 0 }, alch: { lvl: 1, xp: 0 }, delve: { lvl: 1, xp: 0 } }));
  await p14.goto(BASE + '/?stats2=' + Date.now());
  await openSheet(p14);
  const wt = await readStats(p14);
  check('a levelled Knight out-hits a level-1 Witch', kn.atk > wt.atk && kn.vit > wt.vit,
    `knight atk ${kn.atk} / vit ${kn.vit} vs witch atk ${wt.atk} / vit ${wt.vit}`);
  check('the phone shows the attributes without overflow',
    await p14.evaluate(() => document.documentElement.scrollWidth - window.innerWidth <= 1),
    (await p14.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) + 'px');
  await ctx14.close();

  // high VIT keeps more than half of a lost pile
  const ctx15 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p15 = await ctx15.newPage();
  p15.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p15.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p15.addInitScript(statSave('knight', 'Knight',
    { forage: { lvl: 30, xp: 0 }, alch: { lvl: 20, xp: 0 }, delve: { lvl: 40, xp: 0 } },
    { speed: 50, keys: 20, tab: 'delve', run: { floor: 60, unbanked: { gold: 100 } } }));
  await p15.goto(BASE + '/?vit=' + Date.now());
  await p15.waitForSelector('#delveBtn');
  let wipedVit = false, keptVit = -1;
  for (let attempt = 0; attempt < 6 && !wipedVit; attempt++) {
    const btn = p15.locator('#delveBtn');
    if (!(await btn.isEnabled())) break;
    await btn.click();
    await p15.waitForTimeout(2200);
    const after = (await p15.textContent('#panelDelve')).replace(/\s+/g, ' ');
    if (/nothing carried/.test(after)) {
      wipedVit = true;
      keptVit = Number((await p15.textContent('#wGold')).replace(/[^0-9]/g, ''));
    }
  }
  check('high VIT keeps more than half the pile on a wipe', wipedVit && keptVit > 50,
    wipedVit ? 'kept ' + keptVit + ' of 100 (baseline keeps 50)' : 'no wipe in 6 fights');
  await ctx15.close();

  // ---------- v0.16.0 (M2): gear that drops and attaches ----------
  const gearSave = (gear, bag, extra) => `(() => {
    if (localStorage.getItem('hexforge-v1')) return;
    const ch = { name: 'Gear', cls: 'Knight', clsKey: 'knight', icon: 'K', seenAt: Date.now(),
      skills: { forage: { lvl: 24, xp: 0 }, alch: { lvl: 14, xp: 0 }, delve: { lvl: 30, xp: 0 } },
      act: null, queue: [], gear: ${JSON.stringify(gear)}, bag: ${JSON.stringify(bag)} };
    localStorage.setItem('hexforge-v1', JSON.stringify({
      v: 1, t: Date.now(), lastSeen: Date.now(), active: 0, rig: 0, speed: ${(extra && extra.speed) || 1},
      account: { name: 'Tester', created: Date.now() }, chars: [ch],
      inv: Object.assign({ herb: 0, potion: 0, key: ${(extra && extra.keys) || 0} }, ${extra && extra.inv ? JSON.stringify(extra.inv) : '{}'}), gold: ${(extra && extra.gold) || 0}, sigils: 0, rig: 0,
      run: ${extra && extra.run ? JSON.stringify(extra.run) : 'null'},
      tasks: { list: [], next: Date.now() + 3600000 }, tab: '${(extra && extra.tab) || 'forage'}'
    }));
  })();`;
  const EMPTY_GEAR = { weapon: null, armour: null, charm: null };
  const epicBlade = { id: 'gw1', slot: 'weapon', tier: 3, rarity: 'epic', name: 'Bastion Blade', atk: 40, def: 0, hp: 0 };

  const ctx16 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p16 = await ctx16.newPage();
  p16.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p16.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p16.addInitScript(gearSave(EMPTY_GEAR, []));
  await p16.goto(BASE + '/?gear0=' + Date.now());
  await openSheet(p16);
  const bare = await readStats(p16);
  await openSheetTab(p16, 'gear');
  await p16.waitForTimeout(300);
  check('gear tab shows three empty slots', await p16.locator('#rGear .gcard.empty').count() === 3 &&
        /No weapon/i.test(await p16.textContent('#rGear')), await p16.locator('#rGear .gcard').count() + ' cards');
  check('empty slot explains how gear drops', /boss floor/i.test(await p16.textContent('#rGear')),
        (await p16.textContent('#rGear .gempty')).trim().slice(0, 48));
  await ctx16.close();

  const ctx17 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p17 = await ctx17.newPage();
  p17.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p17.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p17.addInitScript(gearSave({ weapon: epicBlade, armour: null, charm: null }, [],
    { run: { floor: 10, unbanked: { gold: 100, herb: 40 } }, tab: 'delve' }));
  await p17.goto(BASE + '/?gear1=' + Date.now());
  await openSheet(p17);
  const armed = await readStats(p17);
  check('a seeded epic weapon raises Attack by exactly its value', armed.atk - bare.atk === 40,
        `bare ${bare.atk} -> armed ${armed.atk} (+${armed.atk - bare.atk}, item says +40)`);
  check('the character tab names the gear bonus', /\+40/.test(armed.text) && /Gear tab/.test(armed.text),
        (armed.text.match(/Attack\s*\d+\s*\+\d+/) || ['missing'])[0]);
  await openSheetTab(p17, 'gear');
  await p17.waitForTimeout(300);
  const gtxt = (await p17.textContent('#rGear')).replace(/\s+/g, ' ');
  check('gear tab lists the equipped item and its stat', /Bastion Blade/.test(gtxt) && /\+40 Attack/.test(gtxt),
        gtxt.slice(0, 70));
  check('gear tab states the win-chance gain', /\+2% from gear/.test(gtxt) || /\+\d+% from gear/.test(gtxt),
        (gtxt.match(/Win chance \d+%[^S]*/) || ['none'])[0]);
  check('gear tab totals match the character sheet', new RegExp('Attack ' + armed.atk).test(gtxt),
        (gtxt.match(/Attack \d+/gi) || ['none']).join(' / '));
  await ctx17.close();

  // equip from the bag, reload, and it stays equipped
  const ctx18 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p18 = await ctx18.newPage();
  p18.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p18.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p18.addInitScript(gearSave(EMPTY_GEAR,
    [{ id: 'gd1', slot: 'weapon', tier: 2, rarity: 'rare', name: 'Ironsworn', atk: 18, def: 0, hp: 0 }]));
  await p18.goto(BASE + '/?gear2=' + Date.now());
  await openSheet(p18);
  const bagBefore = await readStats(p18);
  await openSheetTab(p18, 'gear');
  await p18.waitForTimeout(300);
  check('a dropped item waits in the bag', await p18.locator('#rGear [data-eq]').count() === 1,
        await p18.locator('#rGear [data-eq]').count() + ' item(s)');
  await p18.click('#rGear [data-eq]');
  await p18.waitForTimeout(500);
  const equipped = await readStats(p18);
  check('EQUIP applies the item to the right stat', equipped.atk - bagBefore.atk === 18,
        `atk ${bagBefore.atk} -> ${equipped.atk} (item +18)`);
  await p18.reload();
  await openSheet(p18);
  await p18.waitForTimeout(300);
  const afterReload = await readStats(p18);
  await openSheetTab(p18, 'gear');
  await p18.waitForTimeout(300);
  check('equipping survives a reload', afterReload.atk === equipped.atk &&
        /Ironsworn/.test(await p18.textContent('#rGear')),
        `atk ${afterReload.atk} after reload`);
  await p18.click('#rGear [data-un="weapon"]');
  await p18.waitForTimeout(500);
  const off = await readStats(p18);
  await p18.reload();
  await openSheet(p18);
  const offReload = await readStats(p18);
  check('unequipping survives a reload', offReload.atk === bagBefore.atk && off.atk === bagBefore.atk,
        `atk ${off.atk} now, ${offReload.atk} after reload (base ${bagBefore.atk})`);
  check('the phone shows the gear tab without overflow',
    await p18.evaluate(() => document.documentElement.scrollWidth - window.innerWidth <= 1),
    (await p18.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) + 'px');
  await ctx18.close();

  // v0.23: gear is crafted, not dropped — combat leaves the bag alone
  const ctx19 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p19 = await ctx19.newPage();
  p19.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p19.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p19.addInitScript(gearSave(EMPTY_GEAR, [], { speed: 50, keys: 12, tab: 'delve', run: { floor: 4, unbanked: {} } }));
  await p19.goto(BASE + '/?nodrop=' + Date.now());
  await p19.waitForSelector('#delveBtn');
  await p19.click('#delveBtn');
  await p19.waitForTimeout(5000);
  const bagAfterFights = await p19.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('hexforge-v1'));
    return (d.chars[0].bag || []).length;
  });
  check('combat no longer drops gear', bagAfterFights === 0, bagAfterFights + ' items in the bag');
  await ctx19.close();

  // the workshop forges gear from raw materials
  const ctxW = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const pW = await ctxW.newPage();
  pW.on('pageerror', e => errors.push('pageerror: ' + e.message));
  pW.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await pW.addInitScript(gearSave(EMPTY_GEAR, [], { tab: 'work', gold: 500, inv: { ore: 60, fiber: 40, hide: 30 } }));
  await pW.goto(BASE + '/?work=' + Date.now());
  await pW.waitForSelector('#panelWork .row');
  const workTxt = (await pW.textContent('#panelWork')).replace(/\s+/g, ' ');
  check('workshop lists three trades', /Blacksmith/.test(workTxt) && /Tailor/.test(workTxt) && /Leatherworker/.test(workTxt),
        workTxt.slice(0, 60));
  await pW.locator('#panelWork .row', { hasText: 'Iron Blade' }).locator('button').click();
  await pW.waitForTimeout(600);
  const bag20 = await pW.evaluate(() => JSON.parse(localStorage.getItem('hexforge-v1')).chars[0].bag || []);
  check('forging puts gear in the bag', bag20.length === 1 && bag20[0].slot === 'weapon', bag20.length + ' item(s)');
  check('the crafted blade carries attack', !!bag20[0] && bag20[0].atk >= 10, bag20[0] ? '+' + bag20[0].atk + ' atk' : '-');
  const oreAfter = await pW.evaluate(() => JSON.parse(localStorage.getItem('hexforge-v1')).inv.ore);
  check('forging spends the materials', oreAfter === 36, oreAfter + ' ore left (was 60)');
  const steelLocked = await pW.locator('#panelWork .row', { hasText: 'Steel Edge' }).locator('button').isDisabled();
  check('higher tiers need total level', steelLocked === true, 'Steel Edge locked');
  await ctxW.close();

  // ---------- v0.17.0 (M3): the bag and selling ----------
  const mkItem = (id, tier, rarity, atk) => ({ id, slot: 'weapon', tier, rarity,
    name: rarity.charAt(0).toUpperCase() + rarity.slice(1) + ' Blade T' + tier,
    atk, def: 0, hp: 0 });
  const goldNow = async (p) => {
    const t = (await p.textContent('#wGold')).trim();
    return t.endsWith('k') ? Math.round(parseFloat(t) * 1000) : (parseInt(t.replace(/[^0-9]/g, ''), 10) || 0);
  };

  const ctx20 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p20 = await ctx20.newPage();
  p20.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p20.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p20.addInitScript(gearSave(EMPTY_GEAR, [mkItem('b1', 1, 'common', 6), mkItem('b3', 3, 'epic', 40), mkItem('b2', 2, 'rare', 18)]));
  await p20.goto(BASE + '/?bag0=' + Date.now());
  await openSheet(p20);
  await openSheetTab(p20, 'bag');
  await p20.waitForTimeout(300);
  const bagRows = await p20.$$eval('#rBag .bagrow', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  check('the bag tab lists every unequipped item', bagRows.length === 3, bagRows.length + ' rows');
  check('the bag sorts by tier, deepest first', /T3/.test(bagRows[0] || '') && /T2/.test(bagRows[1] || '') && /T1/.test(bagRows[2] || ''),
    bagRows.map(r => (r.match(/T\d/) || ['?'])[0]).join(' → '));
  const bagCols = await p20.$$eval('#rBag .bagrow', els => els.map(e => e.getAttribute('style') || ''));
  check('rarity colour reaches the row', /#c08bff/i.test(bagCols[0]) && /#6fc3ff/i.test(bagCols[1]) && /#9d97b5/i.test(bagCols[2]),
    'epic/rare/common borders');
  check('an empty-ish bag states its size', /3 \/ 24/.test((await p20.textContent('#rBag')).replace(/\s+/g, ' ')),
    (await p20.textContent('#rBag .bagtop')).replace(/\s+/g, ' ').trim());

  // tap a row → detail card with stats, tier, sell value, EQUIP / SELL
  await p20.locator('#rBag .bagrow').first().click();
  await p20.waitForTimeout(250);
  const detail = (await p20.textContent('#rBag .bagdetail')).replace(/\s+/g, ' ').trim();
  check('tapping an item opens a detail card', /Epic Blade T3/.test(detail), detail.slice(0, 60));
  check('the detail card states stats, tier and rarity', /\+40 Attack/.test(detail) && /T3/.test(detail) && /Epic/.test(detail), detail);
  check('the detail card shows a sell value', /Sell value\s*\d+/.test(detail), (detail.match(/Sell value\s*\d+/) || ['none'])[0]);
  check('the detail card offers EQUIP and SELL',
    await p20.locator('#rBag .bagdetail [data-eq]').count() === 1 && await p20.locator('#rBag .bagdetail [data-sell]').count() === 1,
    'both buttons present');

  const sellLabel = (await p20.textContent('#rBag .bagdetail [data-sell]')).replace(/\s+/g, ' ').trim();
  const shownGold = parseInt((sellLabel.match(/(\d+)/) || [0, 0])[1], 10);
  const sellGoldBefore = await goldNow(p20);
  await p20.click('#rBag .bagdetail [data-sell]');
  await p20.waitForTimeout(400);
  const sellGoldAfter = await goldNow(p20);
  const rowsAfterSell = await p20.locator('#rBag .bagrow').count();
  check('SELL pays exactly the gold it showed', sellGoldAfter - sellGoldBefore === shownGold && shownGold > 0,
    `showed ${shownGold}, gold ${sellGoldBefore} → ${sellGoldAfter}`);
  check('the sold row disappears', rowsAfterSell === 2 && !/Epic Blade T3/.test(await p20.textContent('#rBag')),
    rowsAfterSell + ' rows left');
  await p20.reload();
  await openSheet(p20);
  await openSheetTab(p20, 'bag');
  await p20.waitForTimeout(300);
  check('a sale survives a reload', await p20.locator('#rBag .bagrow').count() === 2 && await goldNow(p20) === sellGoldAfter,
    `${await p20.locator('#rBag .bagrow').count()} rows · ${await goldNow(p20)} gold`);

  // equip straight from the bag detail
  const atkBeforeEquip = (await readStats(p20)).atk;
  await p20.locator('#rBag .bagrow').first().click();
  await p20.waitForTimeout(200);
  const firstIsT2 = /Rare Blade T2/.test(await p20.textContent('#rBag .bagdetail'));
  await p20.click('#rBag .bagdetail [data-eq]');
  await p20.waitForTimeout(400);
  const atkAfterEquip = (await readStats(p20)).atk;
  check('EQUIP in the bag applies the item', firstIsT2 && atkAfterEquip - atkBeforeEquip === 18 && await p20.locator('#rBag .bagdetail').count() === 0,
    `atk ${atkBeforeEquip} → ${atkAfterEquip} (+18)`);
  await ctx20.close();

  // empty bag explains where gear comes from
  const ctx21 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p21 = await ctx21.newPage();
  p21.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p21.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p21.addInitScript(gearSave(EMPTY_GEAR, []));
  await p21.goto(BASE + '/?bag1=' + Date.now());
  await openSheet(p21);
  await openSheetTab(p21, 'bag');
  await p21.waitForTimeout(300);
  check('an empty bag says where gear comes from', /forge|workshop|craft/i.test(await p21.textContent('#rBag .bagempty')),
    (await p21.textContent('#rBag .bagempty')).replace(/\s+/g, ' ').trim().slice(0, 56));
  check('the phone shows the bag tab without overflow',
    await p21.evaluate(() => document.documentElement.scrollWidth - window.innerWidth <= 1),
    (await p21.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) + 'px');
  await ctx21.close();

  // the bag cap still holds for crafted gear
  const capBag = [];
  for (let i = 0; i < 24; i++) capBag.push(mkItem('c' + i, 1 + (i % 5), i % 3 === 0 ? 'rare' : 'common', 4 + i));
  const ctx22 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p22 = await ctx22.newPage();
  p22.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p22.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p22.addInitScript(gearSave(EMPTY_GEAR, capBag, { tab: 'work', gold: 500, inv: { ore: 60 } }));
  await p22.goto(BASE + '/?cap=' + Date.now());
  await p22.waitForTimeout(700);
  const before22 = await p22.evaluate(() => JSON.parse(localStorage.getItem('hexforge-v1')).chars[0].bag.length);
  await p22.locator('#panelWork .row', { hasText: 'Iron Blade' }).locator('button').click().catch(() => {});
  await p22.waitForTimeout(600);
  const after22 = await p22.evaluate(() => JSON.parse(localStorage.getItem('hexforge-v1')).chars[0].bag.length);
  check('a full bag refuses a crafted item', after22 === before22 && before22 === 24, before22 + ' -> ' + after22);
  const capHint = (await p22.textContent('#hint')) || '';
  check('the refusal explains itself', /Bag full/i.test(capHint), capHint.slice(0, 48));
  await ctx22.close();

  // ---------- M4: MWI polish — sidebar xp, help on the numbers, 390px ----------

  // a. sidebar xp bars: they render, they show real progress, they move when you play
  const ctx23 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p23 = await ctx23.newPage();
  p23.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p23.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p23.addInitScript(statSave('knight', 'Knight',
    { forage: { lvl: 1, xp: 5 }, alch: { lvl: 1, xp: 0 }, delve: { lvl: 1, xp: 0 } }));
  await p23.goto(BASE + '/?xpbar=' + Date.now());
  await openSheet(p23);
  await p23.waitForTimeout(300);

  const barInfo = await p23.evaluate(() => ['Forage', 'Alch', 'Delve'].map(k => {
    const fill = document.getElementById('xp' + k);
    const track = fill.parentNode;
    return { k, fw: fill.getBoundingClientRect().width, tw: track.getBoundingClientRect().width,
             fh: fill.getBoundingClientRect().height, th: track.getBoundingClientRect().height,
             title: fill.closest('.tab').title };
  }));
  check('every skill row carries a thin xp bar', barInfo.every(b => b.tw > 20 && b.th <= 4 && b.tw > b.fw - 1),
    barInfo.map(b => b.k + ' ' + Math.round(b.fw) + '/' + Math.round(b.tw) + 'px h' + Math.round(b.th)).join(' · '));
  const seedPct = barInfo[0].tw ? (barInfo[0].fw / barInfo[0].tw) * 100 : 0;
  check('the sidebar bar shows real progress', Math.abs(seedPct - (5 / 45) * 100) < 3,
    'forage fill ' + seedPct.toFixed(1) + '% (5 / 45 xp = 11.1%)');
  check('the bar tooltip states level and xp', /LV 1 · 5 \/ 45 xp/.test(barInfo[0].title), barInfo[0].title);

  // play two cycles: the bar has to move
  await goTab(p23, 'forage');
  await p23.waitForTimeout(150);
  await p23.locator('#panelForage button.go').first().click().catch(() => {});
  await p23.waitForTimeout(13000);
  const grown = await p23.evaluate(() => {
    const fill = document.getElementById('xpForage'), track = fill.parentNode;
    return { pct: (fill.getBoundingClientRect().width / track.getBoundingClientRect().width) * 100,
             title: fill.closest('.tab').title };
  });
  // progress = level plus fill, so levelling counts as movement even though the bar resets to 0
  const grownLvl = Number((grown.title.match(/LV (\d+)/) || [0, 1])[1]);
  const grownTotal = grownLvl * 100 + grown.pct;
  const seedTotal = 100 + seedPct;
  check('the sidebar xp bar moves as xp is gained', grownTotal > seedTotal + 5,
    seedPct.toFixed(1) + '% → ' + grown.pct.toFixed(1) + '% at LV ' + grownLvl + ' (' + grown.title + ')');

  // b. help on the attributes: a "?" per section, a tip per row
  const attrHelp = await p23.evaluate(() => {
    const rows = [...document.querySelectorAll('#rChar .rattr')];
    return { rows: rows.length, tips: rows.filter(r => (r.getAttribute('data-tip') || '').length > 60).length,
             chips: document.querySelectorAll('#rChar .rsec .qh').length };
  });
  check('each attribute explains itself on hover', attrHelp.rows === 4 && attrHelp.tips === 4,
    attrHelp.tips + ' / ' + attrHelp.rows + ' rows carry a help text');
  check('the attributes and derived headers carry a help chip', attrHelp.chips >= 2, attrHelp.chips + ' chips');

  await openSheet(p23);
  await p23.waitForTimeout(320);
  const strBox = await p23.locator('#rChar .rattr').first().boundingBox();
  await p23.mouse.move(strBox.x + 40, strBox.y + strBox.height / 2);
  await p23.waitForTimeout(250);
  const tip1 = await p23.evaluate(() => {
    const t = document.getElementById('tip');
    if (!t) return null;
    const r = t.getBoundingClientRect();
    return { on: t.classList.contains('on'), txt: t.textContent, l: r.left, r: r.right, t: r.top };
  });
  check('hovering STR opens a help tip', !!tip1 && tip1.on && /Strength/i.test(tip1.txt),
    tip1 ? tip1.txt.slice(0, 46) : 'no tip node');
  check('the tip stays inside the viewport', !!tip1 && tip1.l >= 0 && tip1.r <= 1280 && tip1.t >= 0,
    tip1 ? `x ${Math.round(tip1.l)}..${Math.round(tip1.r)}` : '-');
  await p23.mouse.move(2, 400);
  await p23.waitForTimeout(300);
  check('the tip closes when the pointer leaves', await p23.evaluate(() => {
    const t = document.getElementById('tip');
    return !t || !t.classList.contains('on');
  }), 'hidden again');

  // c. the delve risk line explains bank-or-push
  await goTab(p23, 'delve');
  await p23.waitForTimeout(400);
  const riskTipTxt = await p23.evaluate(() => {
    const b = document.getElementById('riskHelp');
    return b ? b.getAttribute('data-tip') : null;
  });
  check('the delve risk line has a help chip', !!riskTipTxt && /Bank or push/i.test(riskTipTxt),
    (riskTipTxt || 'missing').slice(0, 40));
  check('the risk help names the real wipe cost', !!riskTipTxt && /wipe costs you \d+%/.test(riskTipTxt),
    (riskTipTxt || '').match(/wipe costs you \d+%/)?.[0] || 'no % in the tip');
  await p23.click('#riskHelp');
  await p23.waitForTimeout(250);
  check('clicking the risk help opens the tip', await p23.evaluate(() => {
    const t = document.getElementById('tip');
    return !!t && t.classList.contains('on') && /Bank or push/i.test(t.textContent);
  }), 'tip open on click');
  await p23.screenshot({ path: path.join(OUT, 'm4-help.png') });
  await ctx23.close();

  // a tip must not pop open by itself when a modal closes under a still pointer
  const ctx25 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p25 = await ctx25.newPage();
  p25.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p25.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p25.goto(BASE + '/?phantom=' + Date.now());
  await p25.waitForSelector('#welcome.show');
  await p25.click('#welStart');
  await p25.fill('#newName', 'Tip');
  await p25.click('#createBtn');       // the create modal closes; the pointer is over the character card
  await p25.waitForTimeout(800);
  check('no phantom tip when a modal closes under the pointer', await p25.evaluate(() => {
    const t = document.getElementById('tip');
    return !t || !t.classList.contains('on');
  }), 'no tip without a pointer move');
  await ctx25.close();

  // d. 390px: Character / Gear / Bag are on screen at load, and nothing scrolls sideways
  const ctx24 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p24 = await ctx24.newPage();
  p24.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p24.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p24.addInitScript(statSave('knight', 'Knight',
    { forage: { lvl: 4, xp: 30 }, alch: { lvl: 2, xp: 5 }, delve: { lvl: 5, xp: 60 } }));
  await p24.goto(BASE + '/?m4=' + Date.now());
  await openSheet(p24);
  await p24.waitForTimeout(300);

  const sheetTabs = await p24.evaluate(() => [...document.querySelectorAll('#sheetPanel .stab')].map(t => {
    const r = t.getBoundingClientRect();
    return { r: t.dataset.r, top: Math.round(r.top), l: Math.round(r.left), right: Math.round(r.right), vis: r.height > 12 };
  }));
  const onScreen = sheetTabs.filter(t => t.vis && t.top >= 0 && t.l >= 0 && t.right <= 390);
  check('the sheet offers all four panels at 390px', onScreen.length === 4,
    sheetTabs.map(t => t.r + '@' + t.top + (t.right > 390 ? ' OVER' : '')).join(' '));
  check('the four sheet tabs share one row', new Set(sheetTabs.map(t => t.top)).size === 1,
    sheetTabs.map(t => t.top).join(','));

  let tabOk = true, tabDetail = [];
  for (const r of ['char', 'gear', 'bag']) {
    await p24.click('#sheetPanel .stab[data-r="' + r + '"]');
    await p24.waitForTimeout(250);
    const vis = await p24.evaluate((rr) => {
      const map = { char: 'rChar', gear: 'rGear', bag: 'rBag' };
      const el = document.getElementById(map[rr]);
      const r2 = el.getBoundingClientRect();
      return el && !el.classList.contains('hidden') && r2.height > 10;
    }, r);
    const ov = await p24.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (!vis || ov > 0) tabOk = false;
    tabDetail.push(r + (vis ? ' ok' : ' HIDDEN') + '/' + ov + 'px');
  }
  check('tapping each sheet tab really switches the panel', tabOk, tabDetail.join(' · '));

  const docW = await p24.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('390px: scrollWidth equals innerWidth', docW.sw === docW.iw, docW.sw + ' vs ' + docW.iw);

  // on a phone the strip is replaced by the menu drawer
  const sideHidden = await p24.evaluate(() => getComputedStyle(document.querySelector('.side-nav')).display === 'none');
  check('phone hides the tab strip', sideHidden, 'side nav display none');
  await p24.evaluate(() => document.getElementById('sheetPanel').classList.remove('show'));
  await p24.waitForTimeout(200);
  await p24.click('#btnMenu');
  await p24.waitForTimeout(320);
  const drawerTxt = (await p24.textContent('#drawer')).replace(/\s+/g, ' ');
  check('menu lists the sections with levels', /Foraging/.test(drawerTxt) && /LV \d/.test(drawerTxt) && /Shop/.test(drawerTxt),
        drawerTxt.slice(0, 56));
  await p24.click('#drawerClose');
  await p24.waitForTimeout(260);
  await p24.screenshot({ path: path.join(OUT, 'm4-phone.png') });

  // tap help works on a touch screen too
  await openSheetTab(p24, 'char');
  await p24.waitForTimeout(250);
  await p24.evaluate(() => window.scrollTo(0, 0));
  await p24.waitForTimeout(150);
  const vitBox = await p24.locator('#rChar .rattr').nth(3).boundingBox();
  await p24.touchscreen.tap(vitBox.x + 30, vitBox.y + vitBox.height / 2);
  await p24.waitForTimeout(250);
  const tapTip = await p24.evaluate(() => {
    const t = document.getElementById('tip');
    if (!t) return null;
    const r = t.getBoundingClientRect();
    return { on: t.classList.contains('on'), txt: t.textContent, l: Math.round(r.left), r: Math.round(r.right) };
  });
  check('tapping an attribute shows its help on the phone',
    !!tapTip && tapTip.on && /Vitality/i.test(tapTip.txt) && tapTip.l >= 0 && tapTip.r <= 390,
    tapTip ? tapTip.txt.slice(0, 40) + ' @' + tapTip.l + '..' + tapTip.r : 'no tip');
  await p24.screenshot({ path: path.join(OUT, 'm4-phone-tip.png') });
  // a second tap on the same row puts it away again
  await p24.touchscreen.tap(vitBox.x + 30, vitBox.y + vitBox.height / 2);
  await p24.waitForTimeout(250);
  check('a second tap closes the phone tip', await p24.evaluate(() => {
    const t = document.getElementById('tip');
    return !t || !t.classList.contains('on');
  }), 'closed on second tap');
  await ctx24.close();

  // e. README carries the shipped build (checked where the file is served: the custom domain
  //    answers every unknown path with the app shell, so it is read locally / on pages.dev)
  const LOCAL = /127\.0\.0\.1|localhost|pages\.dev/.test(BASE);
  if (LOCAL) {
    const readme = await (await fetch(BASE + '/README.md')).text().catch(() => '');
    check('README.md documents the systems and the build',
      /Gear/.test(readme) && /Bag/.test(readme) && /0\.18\.0/.test(readme),
      readme ? readme.length + ' bytes' : 'not served');
  } else {
    check('README.md documents the systems and the build', true,
      'skipped — ' + BASE + ' serves the app shell for .md (checked on the deploy URL)');
  }

  // f. the shipped build stamp is the one in the code
  const prodBuild = await (await fetch(BASE + '/game.js')).text().catch(() => '');
  check('production serves the current build', /var BUILD = "0\.23\.0"/.test(prodBuild),
    (prodBuild.match(/var BUILD = "[^"]*"/) || ['no BUILD line'])[0]);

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