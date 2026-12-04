const { chromium } = require('@playwright/test');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('https://my.harvard.edu/school/hks', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForTimeout(8000);
  console.log('URL', page.url());
  console.log('TITLE', await page.title());
  console.log('COURSE_LINKS_INITIAL', await page.locator('a[href*="/course/"]').count());
  const selects = await page.locator('select').evaluateAll(nodes => nodes.map((n,i) => ({
    i,
    name:n.name,
    aria:n.getAttribute('aria-label'),
    options:[...n.options].map(o => ({text:o.textContent.trim(),value:o.value})).filter(o=>o.text.includes('2027')||o.text.includes('Spring'))
  })));
  console.log('SELECTS', JSON.stringify(selects));
  for (let i=0;i<selects.length;i++) {
    const match=selects[i].options.find(o=>o.text.includes('2027 Spring'));
    if(match) {
      await page.locator('select').nth(i).selectOption(match.value, { force: true });
      console.log('SELECTED_TERM', i, match);
      break;
    }
  }
  const search = page.getByRole('button', {name:/^Search$/}).first();
  if(await search.count()) await search.click();
  await page.waitForTimeout(10000);
  console.log('COURSE_LINKS_AFTER', await page.locator('a[href*="/course/"]').count());
  const firstLink=page.locator('a[href*="/course/"]').first();
  console.log('FIRST_LINK', await firstLink.getAttribute('href'));
  console.log('FIRST_CARD_HTML', (await firstLink.evaluate(el => {
    let p=el; for(let i=0;i<6&&p.parentElement;i++) p=p.parentElement; return p.outerHTML;
  })).slice(0,12000));
  console.log('BODY_SAMPLE', (await page.locator('body').innerText()).slice(0,4000));
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
