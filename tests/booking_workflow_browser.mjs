import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH});
try {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.env.APG_TEST_URL);
  await page.locator('#f-username').fill('integration-review');
  await page.locator('#f-password').fill(process.env.APG_TEST_PASSWORD);
  await page.locator('#auth-form button[type=submit]').click();
  await page.locator('#nav-booking').waitFor({state:'attached'});
  await page.goto(process.env.APG_TEST_URL+'/?view=booking');
  const awaiting = page.getByRole('button',{name:/^Awaiting dispatch ·/});
  await awaiting.waitFor();
  assert.equal(await awaiting.getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'New booking',exact:true}).click();
  const booking = page.locator('#booking-add-form');
  await booking.waitFor();
  assert.deepEqual(await booking.locator('.booking-fields [name]').evaluateAll(fields=>fields.map(field=>field.name)),[
    'station_id','bilty','sender','sender_phone','receiver','receiver_phone','qty','detail',
    'freight','labour','godown','expense','advance','cash_account_id'
  ]);
  assert.equal(await booking.locator('input[name=dated]').getAttribute('type'),'hidden');
  assert.equal(await booking.getByLabel('Truck rent (Rs)').getAttribute('name'),'freight');
  for (const person of ['sender','receiver']) {
    const boxes = await Promise.all([person,person+'_phone'].map(name=>booking.locator(`input[name=${name}]`).boundingBox()));
    assert.equal(boxes[0].y,boxes[1].y);
  }
  const station = await booking.locator('select[name=station_id] option').nth(1).getAttribute('value');
  await booking.locator('select[name=station_id]').selectOption(station);
  for (const [name,value] of Object.entries({bilty:'BROWSER-BK-1', sender:'Test sender', receiver:'Test receiver', detail:'Boxes',freight:'1000',expense:'100',labour:'40',advance:'25'})) {
    await booking.locator(`input[name=${name}]`).fill(value);
  }
  await booking.getByLabel('Full booking total received in advance').check();
  assert.equal(await booking.locator('input[name=advance]').inputValue(),'1140');
  assert.match(await booking.locator('output').innerText(), /Rs 0$/);
  await booking.getByLabel('Full booking total received in advance').uncheck();
  await booking.locator('input[name=advance]').fill('25');
  await booking.getByRole('button',{name:'Save booking'}).click();
  await page.getByText('Bilty BROWSER-BK-1',{exact:true}).waitFor();
  const bookedRow = page.locator('.booking-record').filter({hasText:'Bilty BROWSER-BK-1'});
  assert.equal(await bookedRow.getByText('Rs 1,140',{exact:true}).innerText(),'Rs 1,140');
  const summary = page.locator('.booking-overview .booking-highlights');
  assert.deepEqual(await summary.nth(0).locator('span').allTextContents(),[
    'Rent','Labour charges','Godown charges','Bilty kharcha','Bilties / quantity'
  ]);
  assert.deepEqual(await summary.nth(0).locator('strong').allTextContents(),[
    'Rs 1,000','Rs 40','Rs 0','Rs 100','1 / 1'
  ]);
  assert.deepEqual(await summary.nth(1).locator('span').allTextContents(),[
    'All total','Safi kiraya','Driver total','Advance','Due from driver'
  ]);
  assert.deepEqual(await summary.nth(1).locator('strong').allTextContents(),[
    'Rs 1,140','Rs 850','Rs 875','Rs 25','Rs 265'
  ]);
  await page.locator('#main').getByRole('button',{name:'Outstanding Payment',exact:true}).click();
  await page.getByRole('button',{name:'Add vehicle',exact:true}).click();
  const dispatch = page.locator('#booking-dispatch-form');
  await dispatch.locator('select[name=station_id]').selectOption(station);
  await dispatch.locator('input[name=truck]').fill('TR-TEST');
  await dispatch.locator('input[name=driver]').fill('Driver Test');
  await dispatch.getByLabel('Select all in station').check();
  assert.equal(await dispatch.getByLabel('Bilty BROWSER-BK-1').isChecked(),true);
  await dispatch.getByRole('button',{name:'Review settlement'}).click();
  await dispatch.getByText('Amount due from driver',{exact:true}).waitFor();
  assert.match(await dispatch.locator('#booking-review').innerText(), /265/);
  await dispatch.locator('input[name=cash_received]').fill('125');
  assert.match(await dispatch.locator('#booking-receivable-preview').innerText(), /Rs 140/);
  await dispatch.getByRole('button',{name:'Confirm and settle'}).click();
  await page.getByText('TR-TEST',{exact:true}).waitFor();
  await page.reload();
  await page.getByText('TR-TEST',{exact:true}).waitFor();
  await page.locator('#main').getByRole('button',{name:'Booking Ledger',exact:true}).click();
  await page.locator('#main').getByRole('button',{name:'Receive cash',exact:true}).click();
  const receipt=page.locator('#booking-receive-form');
  await receipt.locator('input[name=amount]').fill('140');
  await receipt.getByRole('button',{name:'Save payment'}).click();
  await page.locator('#main').getByText('Outstanding Rs 0',{exact:true}).waitFor();
  await page.goto(process.env.APG_TEST_URL+'/?view=daily-labour-expense');
  const labour = page.locator('.labour-components').getByText('Booking labour',{exact:true});
  await labour.waitFor();
  assert.match(await labour.locator('..').innerText(),/Rs 40/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log('PASS: mobile booking, vehicle selection, settlement and reload');
} finally {
  await browser.close();
}
