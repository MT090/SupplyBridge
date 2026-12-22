
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const directory = mkdtempSync(join(tmpdir(), 'supplybridge-browser-'));
const evidence = resolve('evidence');
mkdirSync(evidence, { recursive: true });
const env = { ...process.env, SUPPLYBRIDGE_DB_PATH: join(directory, 'verify.sqlite') };
const serverSocket = createServer();
serverSocket.listen(0, '127.0.0.1');
await once(serverSocket, 'listening');
const { port } = serverSocket.address();
await new Promise(resolveClose => serverSocket.close(resolveClose));
const url = `http://127.0.0.1:${port}`;
let browser;
let server;

async function stop() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  const closed = once(server, 'exit');
  server.kill();
  await closed;
}

async function start() {
  let log = '';
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
    env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', data => { log += data; });
  server.stderr.on('data', data => { log += data; });
  for (let attempts = 0; attempts < 100 && server.exitCode === null; attempts++) {
    try {
      if ((await fetch(`${url}/api/organizations`, { signal: AbortSignal.timeout(1500) })).ok) return;
    } catch { /* Wait for the production server to listen. */ }
    await delay(120);
  }
  throw new Error(`Production server did not start:\n${log}`);
}

async function api(method, endpoint, expected, body) {
  const result = await fetch(url + endpoint, { method, headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const payload = await result.json();
  assert.equal(result.status, expected, JSON.stringify(payload));
  return payload.data ?? payload.error;
}

async function waitForImages(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => {
      image.loading = 'eager';
      return image.decode();
    }));
  });
}

async function screenshot(page, name) {
  await waitForImages(page);
  await page.screenshot({ path: join(evidence, name), fullPage: true, animations: 'disabled' });
}

try {
  const seed = () => spawnSync(process.execPath, ['--import', 'tsx', 'scripts/seed.ts'], { env, encoding: 'utf8', windowsHide: true });
  const first = seed();
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /6 organizations and 8 listings/);
  const second = seed();
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /0 organizations and 0 listings/);

  await start();
  const windowsBrowser = [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ].find(existsSync);
  browser = await chromium.launch({
    executablePath: process.env.SUPPLYBRIDGE_BROWSER_PATH || windowsBrowser,
    headless: true,
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1040 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.setDefaultTimeout(10000);
  const overview = await page.goto(url);
  assert.equal(overview.status(), 200, await page.locator('body').innerText());
  await page.getByRole('heading', { name: 'Workspace overview' }).waitFor();
  assert.equal(await page.getByText('At current listing prices').count(), 1);
  await page.getByText('ETB 2,249,967.50', { exact: true }).waitFor();
  await screenshot(page, 'dashboard.png');

  await page.getByRole('link', { name: 'Explore marketplace' }).click();
  await page.getByRole('heading', { name: 'Marketplace', exact: true }).waitFor();
  await screenshot(page, 'marketplace.png');
  await page.getByRole('searchbox', { name: 'Search marketplace' }).or(page.getByRole('textbox', { name: 'Search marketplace' })).fill('aluminum');
  await page.getByText('1 listing', { exact: true }).waitFor();
  assert.equal(await page.getByRole('heading', { name: '5052 aluminum sheet stock' }).count(), 1);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('button', { name: 'Metals', exact: true }).click();
  await page.getByText('1 listing', { exact: true }).waitFor();
  await page.getByLabel('Condition', { exact: true }).selectOption('Good');
  await page.getByRole('heading', { name: 'No listings found' }).waitFor();
  await page.getByRole('button', { name: 'All materials' }).click();
  await page.getByRole('heading', { name: 'Stackable warehouse totes' }).waitFor();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Sort by').selectOption('price-asc');
  await page.getByText('6 listings', { exact: true }).waitFor();
  assert.match(await page.locator('.listing-card').first().innerText(), /Corrugated shipping cartons/);
  await page.getByRole('button', { name: 'Find compatible stock' }).click();
  let drawer = page.getByRole('dialog');
  await drawer.getByLabel('Buyer organization').selectOption('northwood');
  await drawer.getByLabel('Material', { exact: true }).fill('Corrugated cardboard');
  await drawer.getByLabel('Required quantity').fill('120');
  await drawer.getByLabel('Max unit price (ETB, optional)').fill('180.00');
  await drawer.getByRole('button', { name: 'Check compatibility' }).click();
  await drawer.getByRole('heading', { name: '1 compatible lot' }).waitFor();
  await screenshot(page, 'compatibility.png');
  await drawer.getByRole('button', { name: /Corrugated shipping cartons/ }).click();
  await drawer.getByRole('heading', { name: 'Listing details' }).waitFor();
  await page.keyboard.press('Escape');
  await drawer.waitFor({ state: 'hidden' });

  await page.getByRole('link', { name: 'Organizations', exact: true }).click();
  await page.getByRole('button', { name: 'Add organization' }).click();
  drawer = page.getByRole('dialog');
  await drawer.getByLabel('Organization name').fill('Verification Components');
  await drawer.getByLabel('Location').fill('Everett, WA');
  await drawer.getByLabel('Contact email').fill('inventory@verification.example');
  await drawer.getByRole('button', { name: 'Create organization' }).click();
  await page.getByRole('button', { name: /Verification Components/ }).waitFor();
  const organizations = await api('GET', '/api/organizations', 200);
  const org = organizations.find(item => item.name === 'Verification Components');
  assert.ok(org);
  assert.equal((await api('POST', '/api/organizations', 400, {})).code, 'VALIDATION');

  await page.getByRole('link', { name: 'Inventory', exact: true }).click();
  await page.getByRole('button', { name: 'Add inventory' }).click();
  drawer = page.getByRole('dialog');
  await drawer.getByLabel('Owning organization').selectOption(org.id);
  await drawer.getByLabel('Listing title').fill('Verification test cartons');
  await drawer.getByLabel('Material', { exact: true }).fill('Corrugated cardboard');
  await drawer.getByLabel('Quantity', { exact: true }).fill('130');
  await drawer.getByLabel('Unit price (ETB)').fill('275.50');
  await drawer.getByLabel('Description').fill('A lot created by production browser verification.');
  await drawer.getByRole('button', { name: 'Create listing' }).click();
  const row = page.getByRole('row', { name: /Verification test cartons/ });
  await row.getByText('Draft', { exact: true }).waitFor();
  const inventory = await api('GET', '/api/inventory', 200);
  const listing = inventory.find(item => item.title === 'Verification test cartons');
  assert.ok(listing);
  assert.deepEqual(await api('GET', '/api/marketplace?q=Verification', 200), []);
  await row.getByRole('button', { name: /^Verification test cartons/ }).click();
  await drawer.getByRole('button', { name: 'Edit listing' }).click();
  await drawer.getByLabel('Status', { exact: true }).selectOption('available');
  await drawer.getByLabel('Quantity', { exact: true }).fill('145');
  await drawer.getByRole('button', { name: 'Save changes' }).click();
  await row.getByText('Available', { exact: true }).waitFor();
  assert.equal((await api('GET', '/api/marketplace?q=Verification', 200))[0].quantity, 145);
  assert.equal((await api('PATCH', `/api/organizations/${org.id}`, 409, { archived: true })).code, 'CONFLICT');

  await stop();
  await start();
  const persisted = await api('GET', `/api/inventory/${listing.id}`, 200);
  assert.deepEqual([persisted.quantity, persisted.status, persisted.unitPriceMinor], [145, 'available', 27550]);
  assert.equal((await api('GET', `/api/organizations/${org.id}`, 200)).email, 'inventory@verification.example');

  await page.reload();
  await row.getByRole('button', { name: /^Verification test cartons/ }).click();
  await drawer.getByRole('button', { name: 'Archive', exact: true }).click();
  await drawer.getByRole('button', { name: 'Archive listing', exact: true }).click();
  await row.getByText('Archived', { exact: true }).waitFor();
  assert.deepEqual(await api('GET', '/api/marketplace?q=Verification', 200), []);
  await page.getByRole('link', { name: 'Organizations', exact: true }).click();
  await page.getByRole('button', { name: /Verification Components/ }).click();
  await drawer.getByLabel('Contact email').fill('updated@verification.example');
  await drawer.getByRole('button', { name: 'Save changes' }).click();
  await drawer.waitFor({ state: 'hidden' });
  assert.equal((await api('GET', `/api/organizations/${org.id}`, 200)).email, 'updated@verification.example');
  await page.getByRole('button', { name: /Verification Components/ }).click();
  await drawer.getByRole('button', { name: 'Archive', exact: true }).click();
  await drawer.getByRole('button', { name: 'Archive organization', exact: true }).click();
  await page.getByRole('button', { name: /Verification Components.*Archived/ }).waitFor();
  await page.getByRole('button', { name: /Verification Components/ }).click();
  await drawer.getByRole('button', { name: 'Restore organization' }).click();
  await drawer.waitFor({ state: 'hidden' });
  assert.equal((await api('GET', `/api/organizations/${org.id}`, 200)).archived, false);
  assert.deepEqual(pageErrors, []);

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await mobile.goto(`${url}/marketplace`);
  await mobile.getByRole('heading', { name: 'Marketplace', exact: true }).waitFor();
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await screenshot(mobile, 'marketplace-mobile.png');
  await mobile.getByRole('link', { name: 'Overview', exact: true }).click();
  await mobile.getByRole('heading', { name: 'Workspace overview' }).waitFor();
  await mobile.getByRole('button', { name: 'New listing' }).click();
  await mobile.getByRole('dialog').getByLabel('Listing title').waitFor();
  await mobile.getByRole('button', { name: 'Close dialog' }).click();
  assert.equal(await mobile.getByRole('dialog').count(), 0);

  console.log('PASS: idempotent seed, production browser workflows, API validation, persisted writes after server restart, mobile navigation, and four screenshots.');
} finally {
  await browser?.close();
  await stop();
  rmSync(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
}
