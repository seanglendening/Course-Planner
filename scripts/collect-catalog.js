const { chromium } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const SCHOOL_URL = 'https://my.harvard.edu/school/hks';
const TERM = '2027 Spring';
const OUTPUT = path.join(__dirname, '..', 'data', 'courses.json');

const clean = value => String(value || '').replace(/\s+/g, ' ').trim();

async function collectCards(page) {
  await page.goto(SCHOOL_URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForTimeout(5000);
  await page.locator('select[name="term"]').selectOption(TERM, { force: true });
  await page.getByRole('button', { name: /^Search$/ }).first().click();
  await page.waitForTimeout(5000);

  const found = clean(await page.locator('body').innerText()).match(/(\d+) Courses Found/i);
  const expected = found ? Number(found[1]) : 0;
  const stableUrl = new URL(page.url());
  stableUrl.searchParams.set('sort', 'subject_catalog');
  stableUrl.searchParams.set('page', '1');
  await page.goto(stableUrl.toString(), { waitUntil: 'domcontentloaded', timeout: 120000 });
  const courses = new Map();
  const visited = new Set();
  let number = 1;

  while (true) {
    const current = page.url();
    if (visited.has(current)) throw new Error(`Pagination loop detected at ${current}`);
    visited.add(current);
    await page.waitForSelector('.course-card', { timeout: 60000 });
    const records = await page.locator('.course-card').evaluateAll((cards, term) => cards.map(card => {
      const cleanText = value => String(value || '').replace(/\s+/g, ' ').trim();
      const link = card.querySelector('h2 a[href*="/course/"]');
      const href = link?.getAttribute('href') || '';
      const badge = card.querySelector('h2 .badge');
      const instructor = card.querySelector('a[href^="/instructor/"] .link-body');
      const description = card.querySelector('.course-description p');
      const selectedDays = [...card.querySelectorAll('[aria-label$=", selected"]')].map(el => el.getAttribute('aria-label').replace(', selected',''));
      const text = cleanText(card.innerText);
      const session = (text.match(/\b(Full Term|January|Spring 1|Spring 2|Academic Year|Dynamically Dated)\b/) || [,''])[1];
      const time = (text.match(/\b\d{1,2}:\d{2}(?:am|pm)\s*-\s*\d{1,2}:\d{2}(?:am|pm)\b/i) || [''])[0];
      const id = cleanText(badge?.textContent) || decodeURIComponent(href.split('/')[2] || '');
      return {
        id,
        title: cleanText(link?.textContent),
        school: 'HKS',
        credits: /\b\w+\s+\d+M(?:\s|$)/.test(id) ? 2 : 4,
        instructor: cleanText(instructor?.textContent) || 'See official listing',
        type: session || 'See official listing',
        description: cleanText(description?.textContent),
        days: selectedDays,
        time,
        url: new URL(href, location.origin).href,
        source: 'my.Harvard',
        term,
        note: 'Verify credits, eligibility, prerequisites, enrollment status, and location in the official listing.'
      };
    }), TERM);
    for (const record of records) if (record.url) courses.set(record.url, record);
    console.log('PAGE', number, 'UNIQUE', courses.size, 'URL', current);

    const next = page.getByText(/^Next$/).last();
    if (!await next.count()) break;
    if (await next.isDisabled().catch(() => false)) break;
    const before = page.url();
    await next.locator('..').click({ force: true });
    await page.waitForTimeout(1500);
    if (page.url() === before) break;
    number++;
  }

  if (expected && courses.size !== expected) {
    throw new Error(`Expected ${expected} HKS offerings but collected ${courses.size}`);
  }
  return [...courses.values()].sort((a,b) => a.id.localeCompare(b.id) || a.title.localeCompare(b.title));
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const courses = await collectCards(page);
    fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
    const payload = {
      schemaVersion: 1,
      term: TERM,
      generatedDate: new Date().toISOString().slice(0,10),
      sources: [{
        school: 'HKS',
        name: 'my.Harvard',
        url: SCHOOL_URL,
        recordCount: courses.length
      }],
      courses
    };
    fs.writeFileSync(OUTPUT, JSON.stringify(payload, null, 2) + '\n');
    console.log('COLLECTED', courses.length, 'courses');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
