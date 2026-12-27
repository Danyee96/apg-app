'use strict';
let wasooliArea='',wasooliSort='name',wasooliDetails=null;
const wasooliSelected=new Map();
let wasooliPageRows=[];
async function wasooliPage(){
 const selectedIds=[...wasooliSelected.keys()];
 const [data,selection]=await Promise.all([api('wasooli_customers',null,params({area:wasooliArea,sort:wasooliSort})),selectedIds.length?api('wasooli_selected',{ids:selectedIds}):Promise.resolve({rows:[]})]);
 const fresh=new Map(selection.rows.map(row=>[row.id,row]));
 for(const id of selectedIds){
  if(!wasooliSelected.has(id))continue;
  const row=fresh.get(id);
  if(!row||(!row.outstanding&&!row.advance_credit&&!row.incoming_balance))wasooliSelected.delete(id);
  else wasooliSelected.set(id,row);
 }
 listData=data;state.page=data.page;wasooliPageRows=data.rows;for(const row of data.rows)if(wasooliSelected.has(row.id))wasooliSelected.set(row.id,row);const pageIds=new Set(data.rows.map(row=>row.id));const displayRows=state.search.trim()?[...data.rows,...[...wasooliSelected.values()].filter(row=>!pageIds.has(row.id))]:[...wasooliSelected.values(),...data.rows.filter(row=>!wasooliSelected.has(row.id))];
 const controls=searchBar('Search name, customer number, phone or area…',`<select class="filter" id="wasooli-area" aria-label="Filter by area"><option value="">All areas</option>${data.areas.map(row=>`<option value="${esc(row.area)}" ${row.area===wasooliArea?'selected':''}>${esc(row.area)}</option>`).join('')}</select><select class="filter" id="wasooli-sort" aria-label="Sort customers">${[['name','Sort by name'],['area','Sort by area'],['number','Sort by customer number']].map(([id,label])=>`<option value="${id}" ${wasooliSort===id?'selected':''}>${label}</option>`).join('')}</select>`);
 return head('Wasooli','Find customers on your route, review their bilties and receive cash.')+`<section class="panel wasooli-panel">${controls}<div class="wasooli-selection"><label><input type="checkbox" id="wasooli-select-page" ${data.rows.length&&data.rows.every(row=>wasooliSelected.has(row.id))?'checked':''} ${!data.rows.length?'disabled':''}> Select this page</label><span id="wasooli-selection-count">${wasooliSelected.size} selected</span><button type="button" class="btn" data-action="wasooli-print-selected" ${!wasooliSelected.size?'disabled':''}>${icon('print')}Print selected</button><button type="button" class="btn" data-action="wasooli-clear-selected" ${!wasooliSelected.size?'disabled':''}>Clear selection</button></div><p class="wasooli-intro">Total remaining includes delivered and undelivered goods. Only delivered balances can be collected here.</p><div class="wasooli-list">${displayRows.map(row=>`<article class="wasooli-customer ${wasooliSelected.has(row.id)?'wasooli-selected':''}"><div class="wasooli-identity"><label class="wasooli-select-customer"><input type="checkbox" data-wasooli-select="${esc(row.id)}" aria-label="Select ${esc(row.name)} for printing" ${wasooliSelected.has(row.id)?'checked':''}></label><span class="daily-avatar">${esc(row.name.slice(0,2).toUpperCase())}</span><div><strong>${esc(row.name)}</strong><small>${esc(row.id)} · ${esc(row.area||'Area not recorded')}</small><small>${esc(row.mobile||row.phone||'Phone not recorded')}${row.address?' · '+esc(row.address):''}</small></div></div><div class="wasooli-due"><span>Total remaining</span><strong>${cash(Number(row.outstanding||0)+Number(row.incoming_balance||0)-Number(row.advance_credit||0))}</strong><div class="wasooli-balance-breakdown"><div><span>Bilty + godown balance</span><b>${cash(row.bilty_balance)}</b></div><div><span>Loading balance</span><b>${cash(row.loading_balance)}</b></div><div><span>Suzuki balance</span><b>${cash(row.suzuki_balance)}</b></div><div><span>Delivered balance</span><b>${cash(row.outstanding)}</b></div><div><span>Undelivered goods balance</span><b>${cash(row.incoming_balance||0)}</b></div>${row.legacy_balance?`<div><span>Earlier service</span><b>${cash(row.legacy_balance)}</b></div>`:''}</div> ${row.pending_collections?`<small class="tag orange">${num(row.pending_collections)} awaiting approval</small>`:''}<small>${num(row.bilties)} unpaid bilties${row.credit?' · Credit '+cash(row.credit):''}</small></div><div class="buttons">${can("ledger.view")?`<button class="btn" data-action="customer-ledger" data-ledger-mode="detail" data-id="${esc(row.id)}">${icon("report")}View ledger</button>`:''}<button class="btn" data-action="wasooli-details" data-id="${esc(row.id)}">${icon('eye')}Details</button><button class="btn primary" data-action="wasooli-receive" data-id="${esc(row.id)}" ${row.pending_collections?'disabled':''}>${row.pending_collections?'Awaiting approval':Number(row.outstanding)>0?'Receive cash':'Receive advance'}</button></div></article>`).join('')||empty('No customers match these filters.')}</div>${pagination(data)}</section>`;
}
async function wasooliOpen(id,receive=false,page=0,review=null){
 const data=await api('wasooli_customer',null,{account_id:id,page});wasooliDetails=data;const customer=data.customer,summary=data.summary;
 if(data.pending_collection&&!review)receive=false;
 const balanceChanged=review&&review.payload.balance_version!==data.balance_version;
 const balanceNotice=balanceChanged?'<p class="note-box warning">The customer balance changed after submission. Check the current balances and confirm the amount and discounts before updating this entry.</p>':'';
 const pendingNotice=data.pending_collection&&!review?`<p class="note-box warning">Collection #${num(data.pending_collection.id)} · ${cash(data.pending_collection.amount)} · Awaiting approval. Receive another payment after this collection is resolved.</p>`:'';
 const advanceNotice=receive&&!review&&Number(summary.outstanding)===0?'<p class="note-box">The delivered balance is settled. Enter only a new advance received from the customer.</p>':'';
 const debts=data.debts.map(row=>`<tr><td>${esc(row.reference)}<small>${fmtdate(row.dated)}</small></td><td>${esc(row.bilty)}<small>${esc(row.party_to||'—')}</small></td><td class="number">${cash(row.bilty_balance)}</td><td class="number">${cash(row.loading_balance)}</td><td class="number">${cash(row.suzuki_balance)}</td><td class="number">${cash(row.legacy_balance)}</td><td class="number"><strong>${cash(row.balance)}</strong></td></tr>`).join('');
 const history=data.history.map(row=>`<tr><td>${row.date_known?fmtdate(row.dated):'Date not recorded'}</td><td>${esc(row.reference)}<small>${esc(row.bilties||'—')}</small></td><td>${esc(row.created_by)}</td><td class="number">${cash(row.amount)}${row.can_correct?`<button class="btn" data-action="wasooli-edit-collection" data-id="${row.wasooli_collection_id}">Edit amount</button>`:''}</td></tr>`).join('');
 const discounts=(data.discount_history||[]).map(row=>`<tr><td>${fmtdate(row.dated)}</td><td>${esc(row.reference)}<small>${esc(row.bilty)} · ${esc(row.category||'delivery')}</small></td><td>${esc(row.username)}</td><td class="number">${cash(row.amount)}</td></tr>`).join('');
 const operators=data.operators||[],selected=operators.length===1?String(operators[0].id):'',defaultCash=data.cash_accounts.find(row=>row.id.startsWith('1-101-'))?.id||data.cash_accounts[0]?.id||'';
 const legacyReview=review&&Object.hasOwn(review.payload,"amount")&&!["delivery_received","loading_received","suzuki_received"].some(key=>Object.hasOwn(review.payload,key));
 const form=receive?`<form id="wasooli-form"><div class="form-grid">${legacyReview?field('amount','Amount received (Rs)',review.payload.amount,'number','required min="0.01" step="0.01"')+field('discount','Discount (Rs)',review.payload.discount||"0",'number','min="0" step="0.01"'):`${field('delivery_received','Delivery balance received (Rs)','0','number','min="0" step="0.01" data-money="true"')}${field('delivery_discount','Delivery balance discount (Rs)','0','number','min="0" step="0.01" data-money="true"')}${field('loading_received','Loading balance received (Rs)','0','number','min="0" step="0.01" data-money="true"')}${field('loading_discount','Loading balance discount (Rs)','0','number','min="0" step="0.01" data-money="true"')}${field('suzuki_received','Suzuki balance received (Rs)','0','number','min="0" step="0.01" data-money="true"')}${field('suzuki_discount','Suzuki balance discount (Rs)','0','number','min="0" step="0.01" data-money="true"')}${summary.legacy_balance?field('legacy_received','Earlier combined service received (Rs)','0','number','min="0" step="0.01" data-money="true"'):''}`}${field('dated','Received date',today(),'date','required max="'+today()+'"')}${selectField('cash_account_id','Cash / bank account',data.cash_accounts.map(row=>[row.id,row.name]),defaultCash,true)}${isSuper()?'':`<input type="hidden" name="operator_id" value="${esc(selected)}">`}${field('notes','Notes','','text','maxlength="500"',true)}</div><p class="note">Each amount and discount applies to its own balance, starting with the oldest eligible bilty. Earlier combined service can be received separately. Enter at least some cash when saving.</p><div class="error" id="wasooli-form-error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit" ${!data.has_delivery||(!isSuper()&&!operators.length)?'disabled':''}>${review?'Update entry':isSuper()?'Save collection':'Submit for approval'}</button></div>${!data.has_delivery?'<p class="note">A delivered bilty is required before collecting against this customer.</p>':''}</form>`:'';
 modal(receive?(review?'Review pending Wasooli · ':Number(summary.outstanding)>0?'Receive cash · ':'Receive advance · ')+esc(customer.name):esc(customer.name),esc(customer.id)+' · '+esc(customer.area||'Area not recorded'),`<div class="wasooli-detail-summary"><div><span>Total remaining</span><strong>${cash(Number(summary.net_balance)+Number(summary.incoming_balance||0))}</strong></div><div><span>Delivery balance</span><strong>${cash(summary.outstanding)}</strong></div><div><span>Bilty + godown remaining</span><strong>${cash(summary.bilty_balance)}</strong></div><div><span>Loading remaining</span><strong>${cash(summary.loading_balance)}</strong></div><div><span>Suzuki remaining</span><strong>${cash(summary.suzuki_balance)}</strong></div>${summary.legacy_balance?`<div><span>Earlier combined service</span><strong>${cash(summary.legacy_balance)}</strong></div>`:''}<div><span>Undelivered goods balance</span><strong>${cash(summary.incoming_balance||0)}</strong></div><div><span>Customer credit</span><strong>${cash(summary.credit)}</strong></div><div><span>Unpaid bilties</span><strong>${num(summary.bilties)}</strong></div></div>${review?`<p class="note-box">Submitted by ${esc(review.submitted_name)} · ${cash(review.amount)} · Pending approval. Review the current customer balances before approving.</p>`:''}${balanceNotice}${pendingNotice}${advanceNotice}${form}${customerAdvanceHistory(data)}<h3>Unpaid bilties</h3><div class="table-scroll"><table><thead><tr><th>Delivery / date</th><th>Bilty / party to</th><th class="number">Bilty remaining</th><th class="number">Loading remaining</th><th class="number">Suzuki remaining</th><th class="number">Earlier service</th><th class="number">Total remaining</th></tr></thead><tbody>${debts}</tbody></table></div>${!data.debts.length?empty('No unpaid bilties.'):''}${data.debt_total>50?`<div class="pagination"><span>Page ${data.debt_page+1} of ${Math.ceil(data.debt_total/50)}</span><div class="buttons"><button class="btn" data-action="wasooli-page" data-id="${esc(id)}" data-page="${Math.max(0,data.debt_page-1)}" data-receive="${receive?1:0}" ${data.debt_page===0?'disabled':''}>Previous</button><button class="btn" data-action="wasooli-page" data-id="${esc(id)}" data-page="${data.debt_page+1}" data-receive="${receive?1:0}" ${(data.debt_page+1)*50>=data.debt_total?'disabled':''}>Next</button></div></div>`:''}<h3>Recent customer payments</h3><div class="table-scroll"><table><thead><tr><th>Date</th><th>Delivery / bilty</th><th>Recorded by</th><th class="number">Received</th></tr></thead><tbody>${history}</tbody></table></div>${!data.history.length?empty('No recorded customer payments.'):''}<h3>Wasooli discounts</h3><div class="table-scroll"><table><thead><tr><th>Date</th><th>Delivery / bilty</th><th>Recorded by</th><th class="number">Discount</th></tr></thead><tbody>${discounts}</tbody></table></div>${!discounts?empty('No wasooli discounts.'):''}`,!receive?`${can('ledger.view')?`<button class="btn" data-action="customer-ledger" data-ledger-mode="detail" data-id="${esc(id)}">${icon('report')}View ledger</button>`:''}<button class="btn primary" data-action="wasooli-receive" data-id="${esc(id)}" ${data.pending_collection?'disabled':''}>${data.pending_collection?'Awaiting approval':Number(summary.outstanding)>0?'Receive cash':'Receive advance'}</button>${btn('Close','close-modal')}`:'');
 if(receive){$('#wasooli-form').wasooliContext={request_key:crypto.randomUUID(),balance_version:data.balance_version,account_id:customer.id,operators,review};if(review){const controls=$('#wasooli-form').elements;for(const [name,value] of Object.entries(review.payload)){if(controls.namedItem(name))controls.namedItem(name).value=value;}}requestAnimationFrame(()=>$('#wasooli-form [name="delivery_received"]')?.focus());}
}
function wasooliEditCollectionForm(id){
 if(!isSuper())return;const row=wasooliDetails?.history.find(item=>Number(item.wasooli_collection_id)===id);if(!row?.can_correct)return;
 modal('Edit Wasooli payment','The correction will update the customer balance, Cash Book and Munshi ledger. The original payment remains in the audit history.',`<form id="wasooli-edit-form"><div class="form-grid">${field('amount','Correct amount (Rs)',(Number(row.amount)/100).toFixed(2),'number','required min="0.01" step="0.01" data-money="true"')}${field('reason','Correction reason','','text','required maxlength="1000"',true)}</div><div class="error" id="wasooli-edit-error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Save correction</button></div></form>`);
 $('#wasooli-edit-form').wasooliContext={id,account_id:wasooliDetails.customer.id,request_key:crypto.randomUUID()};
}
document.addEventListener('click',event=>{const target=event.target.closest('[data-action]');if(!target?.dataset.action.startsWith('wasooli-'))return;event.preventDefault();event.stopImmediatePropagation();(async()=>{if(target.dataset.action==='wasooli-clear-selected'){wasooliSelected.clear();await render();return;}if(target.dataset.action==='wasooli-print-selected'){if(!wasooliSelected.size)return;target.disabled=true;try{const entries=[];for(const id of wasooliSelected.keys()){const data=await api('wasooli_customer',null,{account_id:id});entries.push({...data.customer,...data.summary});}recordPrintContext={kind:'generic',data:{title:'Daily Wasooli · selected customers',content:slipText('Customers',entries.length)+entries.map((row,index)=>slipEntry((index+1)+'. '+row.name,slipText('Customer number',row.id)+slipText('Area',row.area||'—')+slipText('Phone',row.mobile||row.phone||'—')+slipMoney('Delivery balance',row.bilty_balance)+slipMoney('Loading balance',row.loading_balance)+slipMoney('Suzuki balance',row.suzuki_balance)+(row.legacy_balance?slipMoney('Earlier combined service',row.legacy_balance):'')+slipMoney('Undelivered goods balance',row.incoming_balance||0)+slipMoney('Total remaining',Number(row.outstanding||0)+Number(row.incoming_balance||0)-Number(row.advance_credit||0),true))).join('')}};openThermalPreview('dialog');}finally{target.disabled=false;}return;}if(target.dataset.action==='wasooli-details')await wasooliOpen(target.dataset.id);if(target.dataset.action==='wasooli-receive')await wasooliOpen(target.dataset.id,true);if(target.dataset.action==='wasooli-edit-collection')wasooliEditCollectionForm(Number(target.dataset.id));if(target.dataset.action==='wasooli-page'&&$('#wasooli-form')&&modalValues()!==modalSnapshot&&!confirm(APG.t('Leave this entry? Unsaved changes will be lost.')))return;if(target.dataset.action==='wasooli-page')await wasooliOpen(target.dataset.id,target.dataset.receive==='1',Number(target.dataset.page),$('#wasooli-form')?.wasooliContext?.review||null);})().catch(error=>toast(error.message));});
document.addEventListener('change',event=>{if(event.target.matches('[data-wasooli-select]')){const row=wasooliPageRows.find(item=>String(item.id)===event.target.dataset.wasooliSelect)||wasooliSelected.get(event.target.dataset.wasooliSelect);if(row){if(event.target.checked)wasooliSelected.set(row.id,row);else wasooliSelected.delete(row.id);render();}return;}if(event.target.id==='wasooli-select-page'){for(const row of wasooliPageRows){if(event.target.checked)wasooliSelected.set(row.id,row);else wasooliSelected.delete(row.id);}render();return;}if(event.target.id==='wasooli-area'){wasooliArea=event.target.value;state.page=0;render();}if(event.target.id==='wasooli-sort'){wasooliSort=event.target.value;state.page=0;render();}});
document.addEventListener('submit',event=>{if(!['wasooli-form','wasooli-edit-form'].includes(event.target.id))return;event.preventDefault();event.stopImmediatePropagation();const form=event.target;if(form.dataset.busy)return;const editing=form.id==='wasooli-edit-form';form.dataset.busy='1';const button=form.querySelector('[type=submit]');button.disabled=true;const error=$(`#${editing?'wasooli-edit-error':'wasooli-form-error'}`,form);error.hidden=true;(async()=>{try{const values=Object.fromEntries(new FormData(form)),ctx=form.wasooliContext;if(editing){await api('edit_wasooli_collection',{...values,...ctx});modalSnapshot=null;closeModal();toast('Wasooli payment corrected.');await wasooliOpen(ctx.account_id);return;}const owner=ctx.operators.find(row=>String(row.id)===values.operator_id);if(!isSuper()&&!owner)throw Error('Choose a munshi.');const send=confirm_credit=>api(ctx.review?'update_munshi_submission':'wasooli_collect',{...values,...(ctx.review?{id:ctx.review.id,version:ctx.review.version}:{}),account_id:ctx.account_id,request_key:ctx.request_key,balance_version:ctx.balance_version,period_token:owner?.period_token||'',confirm_credit});let result;try{result=await send(false);}catch(e){if(e.message!=='Confirm the excess customer credit before saving.'||!confirm(APG.t('Save the extra payment as customer advance?')))throw e;result=await send(true);}modalSnapshot=null;closeModal();toast(ctx.review?'Entry updated.':result.pending?(result.replayed?'This collection is already awaiting approval.':`Collection #${num(result.id)} submitted for approval.`):result.credit?'Collection saved; excess recorded as customer credit.':'Collection saved.');await render();}catch(e){error.textContent=e.message;error.hidden=false;}finally{delete form.dataset.busy;button.disabled=false;}})();});

function customerAdvanceHistory(data){
 if(!data.advances?.length)return '';
 return `<h3>Customer advances</h3><ul>${data.advances.map(row=>`<li>${fmtdate(row.dated)} · ${cash(row.amount)} received · ${cash(row.remaining)} available</li>`).join('')}${(data.advance_allocations||[]).map(row=>`<li>${fmtdate(row.dated)} · ${esc(row.reference)} · Bilty ${esc(row.bilty)} · ${cash(row.amount)} applied</li>`).join('')}</ul>`;
}

const approvalKinds={wasooli:'Wasooli',expense:'Munshi expense',cash:'Other cash received',incoming:'Incoming goods',delivery:'Delivery goods',delivery_cash:'Delivery cash',booking_goods:'New booking',booking_dispatch:'Booking delivery',booking_receipt:'Booking driver payment'};
const approvalActions={
 incoming:['review-incoming','discard-incoming'],
 delivery:['review-pending-delivery','discard-pending-delivery'],
 delivery_cash:['review-pending-cash','discard-pending-cash']
};
function approvalTable(rows){
 return `<div class="table-scroll"><table class="approval-table"><thead><tr><th>Type / entry</th><th>Submitted by</th><th>Date</th><th class="number">Amount</th><th></th></tr></thead><tbody>${rows.map(row=>{
  const [review,discard]=approvalActions[row.kind]||['review-munshi-submission','discard-munshi-submission'];
  return `<tr><td><strong>${row.kind==='wasooli'?esc(row.title||'Customer'):`<span>${esc(approvalKinds[row.kind]||row.kind)}</span> #${num(row.id)}`}</strong>${row.kind==='wasooli'?'':`<small>${esc(row.title||'')}</small>`}${row.duplicate_of?`<small class="tag orange">${row.duplicate_status==='approved'?'Already approved':'Duplicate of pending'} #${num(row.duplicate_of)}</small>`:''}</td><td>${esc(row.submitted_name)}<small>${esc(row.submitted_at)}</small></td><td>${row.dated?fmtdate(row.dated):'—'}</td><td class="number">${row.amount==null?'—':cash(row.amount)}</td><td><div class="buttons"><button class="btn primary" data-action="${review}" data-id="${row.id}">${icon('eye')}More details</button>${isSuper()?`<button class="btn" data-action="${discard}" data-id="${row.id}">Discard</button>`:''}</div></td></tr>`;
 }).join('')}</tbody></table></div>`;
}
const approvalGroups=[
 {id:'wasooli',label:'Wasooli',kinds:['wasooli'],limit:3},
 {id:'bookings',label:'Bookings',kinds:['booking_goods','booking_dispatch','booking_receipt','incoming','delivery','delivery_cash'],limit:3}
];
const expandedApprovalGroups=new Set();
let showApprovalDuplicates=false;
let approvalEntries=[];
function approvalGroupHTML(group){
 const rows=approvalEntries.filter(row=>group.kinds.includes(row.kind));
 const expanded=expandedApprovalGroups.has(group.id);
 const duplicates=rows.filter(row=>row.duplicate_of),eligible=rows.filter(row=>!row.duplicate_of);
 const total=eligible.reduce((sum,row)=>sum+Number(row.amount||0),0);
 const label=group.id==='wasooli'?'Total collection':'Submitted amount';
 return `<section class="panel approval-panel approval-group" data-approval-group="${group.id}">
  <div class="approval-group-header"><div><h2>${esc(group.label)}</h2><small>${num(eligible.length)} <span>awaiting approval</span></small></div><div class="approval-group-summary"><div><span>${esc(label)}</span><strong>${cash(total)}</strong></div></div><button type="button" class="btn primary" data-approval-all="${group.id}" ${eligible.length?'':'disabled'}>${icon('check')}Approve all</button>${duplicates.length?`<button type="button" class="btn" data-approval-discard-duplicates>Discard duplicates (${num(duplicates.length)})</button>`:''}</div>
  ${duplicates.length?`<div class="note-box warning"><p>${num(duplicates.length)} duplicate submissions repeat existing collections.</p><button type="button" class="btn" data-approval-show-duplicates aria-expanded="${showApprovalDuplicates}">${showApprovalDuplicates?'Hide duplicates':'View duplicates'}</button></div>`:''}
  ${eligible.length?approvalTable(expanded?eligible:eligible.slice(0,group.limit)):'<p class="approval-empty">No pending entries to approve.</p>'}
  ${duplicates.length&&showApprovalDuplicates?approvalTable(duplicates):''}
  ${eligible.length?`<div class="approval-group-footer"><button type="button" class="btn" data-approval-expand="${group.id}" aria-expanded="${expanded}">${expanded?'Show less':'View all'} (${num(eligible.length)}) ${icon('chevron')}</button></div>`:''}
 </section>`;
}
async function approvalsPage(){
 const data=await api('approvals');approvalEntries=data.rows;
 return head('Approvals','Review and correct pending Munshi entries before approving.','<span id="approval-refresh" role="status">'+btn('Refresh','refresh',false,'refresh')+'</span>')+
 (!approvalEntries.length?'<p class="note">No entries awaiting approval.</p>':'')+approvalGroups.map(approvalGroupHTML).join('');
}
function showApprovalChanges(rows){
 const slot=$('#approval-refresh');
 if(!slot)return;
 const key=row=>row.kind+':'+row.id;
 const previous=new Map(approvalEntries.map(row=>[key(row),row.version]));
 const added=rows.filter(row=>!row.duplicate_of&&!previous.has(key(row))).length;
 const changed=rows.length!==previous.size||rows.some(row=>previous.get(key(row))!==row.version);
 if(!changed)return;
 const label=added?num(added)+(added===1?' new entry':' new entries'):'Approvals changed';
 slot.innerHTML=esc(label)+' '+btn('Refresh now','refresh',true,'refresh');
}
async function approveQueuedRow(row){
 if(row.kind==='incoming'){
  const review=await api('incoming_submission',null,{id:row.id});
  if(review.version!==row.version)throw Error('This entry changed. Review it again.');
  return api('save_shipment',{...review.payload,pending_id:review.id,pending_version:review.version});
 }
 if(row.kind==='delivery'){
  const review=await api('delivery_submission',null,{id:row.id});
  if(review.version!==row.version)throw Error('This entry changed. Review it again.');
  const payload={...review.payload,pending_id:review.id,pending_version:review.version};
  const hasEmbeddedCash=payload.items.some(line=>Number(line.bilty_received||0)||Number(line.service_received||0));
  if(hasEmbeddedCash){
   const account=payload.walkin_cash?.cash_account_id||payload.cash_account_id;
   if(!account)throw Error('Choose the cash account in the delivery review.');
   payload.delivery_mode='walkin';
   payload.walkin_cash={request_key:payload.walkin_cash?.request_key||crypto.randomUUID(),cash_account_id:account,notes:payload.walkin_cash?.notes||payload.notes||'',items:payload.walkin_cash?.items||payload.items.map(line=>({id:line.id,bilty_received:line.bilty_received||'0',service_received:line.service_received||'0'}))};
   payload.items=payload.items.map(line=>({...line,bilty_received:'0',service_received:'0'}));
  }
  return api('save_delivery',payload);
 }
 if(row.kind==='delivery_cash'){
  const review=await api('cash_collection_submission',null,{id:row.id});
  if(review.version!==row.version)throw Error('This entry changed. Review it again.');
  return api('approve_cash_collection',{...review.payload,pending_id:review.id,pending_version:review.version,delivery_id:review.delivery_id});
 }
 return api('approve_munshi_submission',{id:row.id,version:row.version});
}
document.addEventListener('click',event=>{
 const expand=event.target.closest('[data-approval-expand]'),all=event.target.closest('[data-approval-all]'),discard=event.target.closest('[data-approval-discard-duplicates]'),showDuplicates=event.target.closest('[data-approval-show-duplicates]');
 if(!expand&&!all&&!discard&&!showDuplicates)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(showDuplicates){showApprovalDuplicates=!showApprovalDuplicates;showDuplicates.closest('[data-approval-group]').outerHTML=approvalGroupHTML(approvalGroups.find(group=>group.id==='wasooli'));return;}
 if(discard){
  const rows=approvalEntries.filter(row=>row.kind==='wasooli'&&row.duplicate_of);
  if(!confirm('Discard '+num(rows.length)+' duplicate submissions? The original collections will be kept.'))return;
  discard.disabled=true;api('discard_duplicate_wasooli',{entries:rows.map(({id,version})=>({id,version}))}).then(async()=>{await render();toast('Duplicate submissions discarded.');}).catch(error=>toast(error.message)).finally(()=>{discard.disabled=false;});return;
 }
 if(expand){
  const id=expand.dataset.approvalExpand;
  if(expandedApprovalGroups.has(id))expandedApprovalGroups.delete(id);else expandedApprovalGroups.add(id);
  const group=approvalGroups.find(g=>g.id===id);
  expand.closest('[data-approval-group]').outerHTML=approvalGroupHTML(group);
  document.querySelector('[data-approval-expand="'+id+'"]')?.focus();
  return;
 }
 if(all.disabled||!isSuper())return;
 const group=approvalGroups.find(g=>g.id===all.dataset.approvalAll),rows=approvalEntries.filter(row=>group.kinds.includes(row.kind)&&!row.duplicate_of);
 if(!rows.length||!confirm(APG.t('Approve every pending entry in this section, including entries beyond the preview?')+' '+group.label+' · '+num(rows.length)))return;
 all.disabled=true;all.textContent=APG.t('Approving…');
 (async()=>{
  let approved=0;const failures=[];
  for(const row of [...rows].reverse()){
   try{await approveQueuedRow(row);approved++;}
   catch(error){failures.push({row,message:error.message});}
  }
  await render();
  const unresolved=failures.filter(({row})=>approvalEntries.some(current=>current.kind===row.kind&&current.id===row.id));
  if(unresolved.length)modal('Approval results',approved+' approved · '+unresolved.length+' require review',`<ul>${unresolved.map(({row,message})=>{
   const label=row.kind==='wasooli'?row.title:approvalKinds[row.kind]+' #'+row.id;
   const review=row.kind==='wasooli'?`<button type="button" class="btn" data-action="review-munshi-submission" data-id="${esc(row.id)}">Review entry</button>`:'';
   return `<li>${esc(label)}: ${esc(message)} ${review}</li>`;
  }).join('')}</ul>`,btn('Close','close-modal'));
  else toast(failures.length?'Approval list updated.':'All entries approved.');
 })().catch(error=>toast(error.message)).finally(()=>{all.disabled=false;});
},true);
async function reviewMunshiSubmission(id){
 const row=await api('munshi_submission',null,{id});
 const p=row.payload;
 if(row.kind.startsWith('booking_')&&isSuper())return reviewBookingSubmission(row);
 if(row.kind==='wasooli'&&isSuper())return wasooliOpen(p.account_id,true,0,row);
 if(!isSuper()){
  const labels={delivery_received:'Delivery received',delivery_discount:'Delivery discount',loading_received:'Loading received',loading_discount:'Loading discount',suzuki_received:'Suzuki received',suzuki_discount:'Suzuki discount',legacy_received:'Earlier service received',amount:'Amount',discount:'Discount'};
  modal('Awaiting approval',approvalKinds[row.kind],detailCells([['Date',fmtdate(p.dated)],['Details',row.customer_name||p.title||p.account_id||p.bilty||p.truck||('BD-'+p.id)],['Cash / bank account',row.cash_accounts.find(a=>a.id===p.cash_account_id)?.name||p.cash_account_id],['Total amount',cash(row.amount)],...Object.entries(labels).filter(([key])=>Object.hasOwn(p,key)).map(([key,label])=>[label,cash(Math.round(Number(p[key]||0)*100))]),['Notes',p.notes||'—']]),btn('Close','close-modal'));
  return;
 }
 modal('Review '+approvalKinds[row.kind],row.submitted_name+' · '+cash(row.amount),`<form id="munshi-approval-form"><div class="form-grid">${row.kind==='expense'?selectField('expense_type','Expense type',[['other','Other expense'],['labour_advance','Labour advance']],p.expense_type||'other')+field('labour_name','Labour name',p.labour_name||'')+selectField('expense_account_id','Expense account',row.expense_accounts.map(a=>[a.id,a.name]),p.expense_account_id||'5-501-OPS',true):''}${field('title','Details',p.title||'','text','maxlength="150"',true)}${field('amount','Amount (Rs)',p.amount,'number','required min="0.01" step="0.01"')}${field('dated','Date',p.dated,'date','required max="'+today()+'"')}${selectField('cash_account_id','Cash / bank account',row.cash_accounts.map(a=>[a.id,a.name]),p.cash_account_id,true)}${field('notes','Notes',p.notes||'','text','maxlength="1000"',true)}</div><div class="error" id="form-error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Update entry</button></div></form>`);
 $('#munshi-approval-form').approvalId=row.id;$('#munshi-approval-form').approvalVersion=row.version;
}
async function reviewBookingSubmission(row){
 const p=row.payload,goods=row.kind==='booking_goods',dispatch=row.kind==='booking_dispatch';
 const moneyField=(name,label)=>field(name,label,p[name]??'0','number','min="0" step="0.01" inputmode="decimal"');
 const fields=goods?[
  field('bilty','Bilty number',p.bilty,'text','required'),
  selectField('station_id','Destination station',row.stations.map(s=>[s.id,s.name]),p.station_id,true),
  field('sender','Sender name',p.sender,'text','required'),field('sender_phone','Sender phone',p.sender_phone||''),
  field('receiver','Receiver name',p.receiver,'text','required'),field('receiver_phone','Receiver phone',p.receiver_phone||''),
  field('detail','Goods details',p.detail,'text','required',true),field('qty','Quantity',p.qty,'number','required min="1" step="1"'),
  moneyField('expense','Bilty kharcha (Rs)'),moneyField('freight','Bilty amount (Rs)'),moneyField('labour','Labour charges (Rs)'),moneyField('godown','Godown charges (Rs)'),moneyField('advance','Advance received (Rs)')
 ]:dispatch?[
  field('truck','Truck number',p.truck,'text','required'),field('driver','Driver name',p.driver,'text','required'),
  field('driver_mobile','Driver mobile',p.driver_mobile||''),field('driver_cnic','Driver CNIC',p.driver_cnic||''),
  field('challan','Challan number',p.challan||''),field('remarks','Remarks',p.remarks||''),moneyField('cash_received','Cash received for this trip (Rs)')
 ]:[moneyField('amount','Amount received (Rs)'),field('notes','Notes',p.notes||'')];
 const review=dispatch?await api('booking_review',p):null;
 modal('Review '+approvalKinds[row.kind],row.submitted_name+' · '+cash(row.amount),`<form id="munshi-approval-form">${dispatch?bookingSettlement(review.totals)+bookingSettlementMetrics([['Previous driver outstanding',review.previous.outstanding]]):row.dispatch?bookingSettlementMetrics([['Current driver outstanding',row.dispatch.outstanding]]):''}<div class="form-grid">${fields.join('')}${field('dated','Date',p.dated,'date','required max="'+today()+'"')}${selectField('cash_account_id','Cash / bank account',row.cash_accounts.map(a=>[a.id,a.name]),p.cash_account_id,true)}</div><div class="error" id="form-error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Update entry</button></div></form>`);
 const form=$('#munshi-approval-form');form.approvalId=row.id;form.approvalVersion=row.version;form.bookingApproval=row;
}
document.addEventListener('submit',event=>{
 const form=event.target;if(form.id!=='munshi-approval-form')return;
 event.preventDefault();event.stopImmediatePropagation();
 const button=form.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;
 (async()=>{try{
  const values=Object.fromEntries(new FormData(form));
  if(form.bookingApproval?.kind==='booking_dispatch'){const review=await api('booking_review',{...form.bookingApproval.payload,...values});values.review_version=review.version;}
  await api('update_munshi_submission',{...values,id:form.approvalId,version:form.approvalVersion});
  modalSnapshot=null;closeModal();toast('Entry updated.');await render();
 }catch(error){const box=$('#form-error',form);box.textContent=error.message;box.hidden=false;}finally{button.disabled=false;}})();
});
