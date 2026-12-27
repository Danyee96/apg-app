import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
try{
 const page=await browser.newPage({viewport:{width:1300,height:950}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.APG_TEST_URL);await page.locator('#f-username').fill('integration-review');await page.locator('#f-password').fill(process.env.APG_TEST_PASSWORD);await page.locator('#auth-form [type=submit]').click();await page.locator('#nav-daily [data-view="daily-wasooli"]').waitFor({state:'attached'});
 const fixture=await page.evaluate(async()=>{const operator=(await api('save_user',{username:'browser-wasooli',full_name:'Wasooli browser munshi',role:'operations',active:1,permissions:['deliveries.create','booking.view','booking.create'],password:'Wasooli-browser-2026'})).id;const customer=(await api('save_customer',{name:'Browser Wasooli customer',group_code:'116',area:'Browser route',mobile:'03001112222'})).id;const station=lookups.stations.find(x=>x.status==='A').id;const s=await api('save_shipment',{kind:'incoming',dated:today(),station_id:station,truck:'WAS-UI',items:[{account_id:customer,bilty:'WAS-UI-1',qty:1,bilty_amount:'500',godown:'50'}]});const item=(await api('shipment',null,{id:s.id})).items[0].id;await api('save_unified_delivery',{request_key:crypto.randomUUID(),dated:today(),received_date:today(),receiver:'Route test',items:[{id:item,discount:'0',loading:'0',suzuki:'0',bilty_received:'0',service_received:'0'}]});return {operator,customer};});
 const ops=await browser.newPage({viewport:{width:390,height:844}});ops.on('pageerror',e=>errors.push(e.message));
 await ops.goto(process.env.APG_TEST_URL);await ops.locator('#f-username').fill('browser-wasooli');await ops.locator('#f-password').fill('Wasooli-browser-2026');await ops.locator('#auth-form [type=submit]').click();await ops.locator('#nav-daily [data-view="daily-wasooli"]').waitFor({state:'attached'});
 await ops.evaluate(()=>navigate('daily-wasooli'));await ops.locator('#list-search').fill('Browser Wasooli');await ops.waitForFunction(()=>listData?.total===1);
 await ops.locator('input[data-wasooli-select]').check();await ops.locator('.wasooli-customer').waitFor();
 await ops.locator('[data-action="wasooli-receive"]').click();await ops.locator('#wasooli-form [name="delivery_received"]').fill('200');await ops.locator('#wasooli-form [type=submit]').click();await ops.waitForFunction(()=>!document.querySelector('#modal').open);
 assert.equal(await ops.locator('.approval-table').count(),0);await ops.getByRole('button',{name:'Awaiting approval',exact:true}).waitFor();assert.equal(await ops.getByRole('button',{name:'Awaiting approval',exact:true}).isDisabled(),true);assert.equal(await ops.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.equal(await ops.evaluate(async id=>(await api('wasooli_customer',null,{account_id:id})).summary.outstanding,fixture.customer),55000);
 assert.equal(await ops.locator('nav [data-view="approvals"]').count(),0);
 const approve=async(group)=>{page.once('dialog',dialog=>dialog.accept());await page.locator('[data-approval-group="'+group+'"]').getByRole('button',{name:'Approve all'}).click();await page.getByText('No entries awaiting approval.',{exact:true}).waitFor();};

 // Reproduce three copies from the older deployment, while keeping the original pending.
 execFileSync('python3',['-c','import sqlite3,json,uuid,sys; db=sqlite3.connect(sys.argv[1]); row=db.execute("SELECT submitted_by,submitted_name,payload,amount FROM munshi_submissions WHERE kind=? AND status=?",("wasooli","pending")).fetchone(); p=json.loads(row[2]); p["request_key"]=str(uuid.uuid4()); db.execute("INSERT INTO munshi_submissions(kind,submitted_by,submitted_name,request_key,request_hash,payload,amount) VALUES(?,?,?,?,?,?,?)",("wasooli",row[0],row[1],p["request_key"],"old-copy",json.dumps(p),row[3])); db.commit()',process.env.APG_TEST_DATABASE]);
 await page.locator('nav [data-view="approvals"]').click();await page.getByText('Browser Wasooli customer',{exact:true}).waitFor();
 const group=page.locator('[data-approval-group="wasooli"]');assert.equal(await group.locator('tbody tr').count(),1);
 await group.getByRole('button',{name:'View duplicates',exact:true}).click();assert.equal(await group.locator('tbody tr').count(),2);
 page.once('dialog',dialog=>dialog.accept());await group.getByRole('button',{name:'Discard duplicates (1)'}).click();await group.locator('[data-approval-discard-duplicates]').waitFor({state:'detached'});
 // A saved balance version can become stale before approval. Keep the payment
 // pending and reopen it directly from the failure results.
 execFileSync('python3',['-c','import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); db.execute("UPDATE munshi_submissions SET payload=json_set(payload,?,?) WHERE kind=? AND status=?",("$.balance_version","stale-fixture","wasooli","pending")); db.commit()',process.env.APG_TEST_DATABASE]);
 await page.reload();await group.getByRole('button',{name:'Approve all'}).waitFor();
 page.once('dialog',dialog=>dialog.accept());await group.getByRole('button',{name:'Approve all'}).click();
 const results=page.locator('#modal');
 await results.getByText(/Customer balances changed/).waitFor();
 await results.getByRole('button',{name:'Review entry'}).click();
 await results.getByText(/The customer balance changed after submission/).waitFor();
 await page.locator('#wasooli-form').waitFor();assert.equal(await page.locator('#wasooli-form [name="delivery_received"]').inputValue(),'200');
 await page.locator('#wasooli-form [name="delivery_received"]').fill('250');await page.locator('#wasooli-form [type=submit]').click();await page.waitForFunction(()=>!document.querySelector('#modal').open);assert.equal(await page.evaluate(async id=>(await api('wasooli_customer',null,{account_id:id})).summary.outstanding,fixture.customer),55000);await approve('wasooli');
 assert.equal(await page.evaluate(async id=>(await api('daily_expense',null,{operator_id:id})).totals.received,fixture.operator),25000);
 assert.equal(await page.evaluate(async id=>(await api('wasooli_customer',null,{account_id:id})).summary.outstanding,fixture.customer),30000);
 await ops.bringToFront();await ops.evaluate(async()=>{document.activeElement?.blur();await refreshSharedWorkspace();});await ops.getByRole('button',{name:'Receive cash',exact:true}).waitFor();
 assert.match(await ops.locator('.wasooli-customer .wasooli-due > strong').innerText(),/Rs 300/);
 assert.equal(await ops.locator('input[data-wasooli-select]').isChecked(),true);
 await page.evaluate(()=>refreshSharedWorkspace());
 await ops.getByRole('button',{name:'Receive cash',exact:true}).click();await ops.locator('#wasooli-form [name="delivery_received"]').fill('300');await ops.locator('#wasooli-form [type=submit]').click();await ops.getByRole('button',{name:'Awaiting approval',exact:true}).waitFor();
 await page.evaluate(()=>refreshSharedWorkspace());
 const refresh=page.getByRole('button',{name:'Refresh now',exact:true});
 await refresh.waitFor();
 assert.equal(await group.locator('tbody tr').count(),0);
 await refresh.click();
 await page.getByText('Browser Wasooli customer',{exact:true}).waitFor();
 assert.equal(await refresh.count(),0);
 await approve('wasooli');
 await ops.bringToFront();await ops.evaluate(async()=>{document.activeElement?.blur();await refreshSharedWorkspace();});
 await ops.locator('.wasooli-customer').waitFor({state:'detached'});assert.equal(await ops.locator('#wasooli-selection-count').innerText(),'0 selected');


 await page.reload();await page.getByText('No entries awaiting approval.',{exact:true}).waitFor();
 await ops.evaluate(()=>navigate('daily-expense'));await ops.locator('[data-action="daily-expense-new"]').click();
 await ops.locator('#daily-expense-form [name="title"]').fill('Browser expense');await ops.locator('#daily-expense-form [name="amount"]').fill('50');await ops.locator('#daily-expense-form [type=submit]').click();await ops.getByText('Browser expense',{exact:true}).waitFor();
 await page.reload();await page.getByText('No entries awaiting approval.',{exact:true}).waitFor();
 assert.equal(await page.locator('[data-approval-group]').count(),2);
 await page.evaluate(()=>navigate('daily-expense'));await page.locator('[data-action="daily-clear"]').first().click();await page.locator('#daily-clear-form [type=submit]').click();
 await page.waitForFunction(()=>!document.querySelector('#modal').open);
 assert.equal(await page.evaluate(async id=>(await api('daily_expense',null,{operator_id:id})).totals.balance,fixture.operator),0);
 await page.evaluate(()=>navigate('approvals'));
 const arrival=await page.evaluate(async account=>{const date=today(),station=lookups.stations.find(x=>x.status==='A').id;const shipment=await api('save_shipment',{kind:'incoming',dated:date,station_id:station,truck:'LEGACY-QUEUE',items:[{account_id:account,bilty:'LEGACY-QUEUE-1',qty:1,bilty_amount:'500'}]});return {id:(await api('shipment',null,{id:shipment.id})).items[0].id,date};},fixture.customer);
 const oldPayload={dated:arrival.date,receiver:'Original proposed receiver',items:[{id:arrival.id,loading:'50',suzuki:'0',discount:'0',bilty_received:'0',service_received:'0'}]};
 const legacyId=Number(execFileSync('python3',['-c','import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); row=db.execute("INSERT INTO delivery_submissions(submitted_by,submitted_name,payload) VALUES(?,?,?)",(int(sys.argv[2]),"browser-wasooli",sys.argv[3])); sid=row.lastrowid; db.execute("INSERT INTO delivery_submission_items(item_id,submission_id) VALUES(?,?)",(int(sys.argv[4]),sid)); db.commit(); print(sid)',process.env.APG_TEST_DATABASE,String(fixture.operator),JSON.stringify(oldPayload),String(arrival.id)],{encoding:'utf8'}).trim());
 await page.reload();await page.getByText('Original proposed receiver',{exact:true}).waitFor();
 await page.locator('[data-action="review-pending-delivery"][data-id="'+legacyId+'"]').click();await page.locator('#pending-delivery-review-form [name="receiver"]').fill('Corrected receiver');await page.locator('#pending-delivery-review-form [type=submit]').click();await page.getByText('Corrected receiver',{exact:true}).waitFor();await approve('bookings');
 assert.equal(await page.evaluate(async()=> (await api('approvals')).rows.length),0);
 const bookingPending=await ops.evaluate(async()=>{const workspace=await api('booking_workspace');return api('booking_goods_save',{request_key:crypto.randomUUID(),dated:today(),station_id:workspace.stations.find(s=>s.status==='A').id,bilty:'BROWSER-APPROVAL-BK',sender:'Demo sender',receiver:'Demo receiver',detail:'Boxes',qty:'2',expense:'100',freight:'500',labour:'20',godown:'30',advance:'0',cash_account_id:workspace.cash_accounts[0].id});});
 assert.equal(bookingPending.pending,true);
 await ops.evaluate(()=>navigate('booking'));assert.equal(await ops.locator('.approval-table').count(),0);
 await page.reload();const bookingGroup=page.locator('[data-approval-group="bookings"]');await bookingGroup.getByText('BROWSER-APPROVAL-BK · Demo receiver',{exact:true}).waitFor();
 await bookingGroup.getByRole('button',{name:'More details',exact:true}).click();await page.locator('#munshi-approval-form [name="freight"]').fill('750');await page.locator('#munshi-approval-form [type=submit]').click();await page.waitForFunction(()=>!document.querySelector('#modal').open);const before=await page.evaluate(()=>api('booking_workspace',null,{search:'BROWSER-APPROVAL-BK'}));assert.equal(before.total,0);await approve('bookings');
 const bookings=await page.evaluate(()=>api('booking_workspace',null,{search:'BROWSER-APPROVAL-BK'}));assert.equal(bookings.rows[0].freight,75000);
 assert.deepEqual(errors,[]);console.log('PASS: mobile Munshi submission, central admin approval, edited collections and expenses, legacy delivery review and ledger reconciliation');
}finally{await browser.close();}
