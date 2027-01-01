'use strict';
let showWasooliDuplicates=false;
let dailyOperator=0,dailyPeriod=0,dailyTab='ledger',dailyKind='',dailyHistoryPage=0,dailyData=null;
const dailyBalanceLabel=amount=>amount<0?'Company owes munshi':'Receivable from munshi';
let dailyLabourDate='';
let labourCalendarMonth='';
let labourClearanceData=null;
function labourCalendarHTML(selected,month){
 const [year,number]=month.split('-').map(Number),first=new Date(year,number-1,1,12),offset=(first.getDay()+6)%7,days=new Date(year,number,0,12).getDate();
 const locale=document.documentElement.lang==='ur'?'ur-PK':'en-GB',monthName=new Intl.DateTimeFormat(locale,{month:'long',year:'numeric'}).format(first);
 const weekdays=Array.from({length:7},(_,i)=>new Intl.DateTimeFormat(locale,{weekday:'short'}).format(new Date(2024,0,1+i,12)));
 const cells=Array.from({length:offset},()=>'<span class="labour-calendar-blank" aria-hidden="true"></span>');
 for(let day=1;day<=days;day++){const value=`${year}-${String(number).padStart(2,'0')}-${String(day).padStart(2,'0')}`,date=new Date(year,number-1,day,12),label=new Intl.DateTimeFormat(locale,{dateStyle:'full'}).format(date);cells.push(`<button type="button" class="labour-calendar-day ${value===selected?'is-selected':''} ${value===today()?'is-today':''}" data-action="daily-labour-select-date" data-date="${value}" aria-label="${esc(label)}" aria-pressed="${value===selected}">${day}</button>`);}
 return `<div class="labour-calendar-header"><button type="button" class="labour-month-arrow" data-action="daily-labour-month" data-offset="-1" aria-label="Previous month">‹</button><strong aria-live="polite">${esc(monthName)}</strong><button type="button" class="labour-month-arrow" data-action="daily-labour-month" data-offset="1" aria-label="Next month">›</button></div><div class="labour-calendar-weekdays" dir="ltr">${weekdays.map(day=>`<span>${esc(day)}</span>`).join('')}</div><div class="labour-calendar-grid" dir="ltr">${cells.join('')}</div><div class="labour-calendar-jump"><label for="daily-labour-date">Jump to date</label><input id="daily-labour-date" type="date" value="${esc(selected)}" aria-label="Labour expense date"></div>`;
}
async function dailyLabourExpensePage(){
 const date=dailyLabourDate||today(),d=await api('daily_labour_expense',null,{dated:date});
 labourClearanceData=isSuper()?await api('labour_clearance_summary'):null;
 const reset=labourClearanceData?.reset;
 const resetNote=reset?`<p class="note">Starting from ${fmtdate(reset.effective_from)}. Previous payable of ${cash(reset.prior_outstanding)} excluded; historical entries and payments are preserved.</p>`:'';
 const resetButton=labourClearanceData&&!reset&&labourClearanceData.before_today>0?btn('Start from today','daily-labour-reset',false,'calendar'):'';
 const clearance=labourClearanceData?`<section class="panel" style="padding:24px;margin-bottom:20px"><div class="panel-head"><div><h2>Labour payable</h2><p>Outstanding through today</p><strong>${cash(labourClearanceData.outstanding)}</strong></div><div class="buttons">${resetButton}${labourClearanceData.outstanding>0?btn('Clear expense','daily-labour-clear',true,'check'):''}</div></div>${resetNote}<h3>Cleared history</h3><div class="table-scroll"><table><thead><tr><th>Date</th><th>Paid from</th><th>Cleared by</th><th>Voucher</th><th class="number">Amount</th></tr></thead><tbody>${labourClearanceData.history.map((row,index)=>`<tr ${index>=4?'hidden data-labour-history-extra':''}><td>${fmtdate(row.dated)}</td><td>${esc(row.cash_account)}</td><td>${esc(row.full_name||row.username)}</td><td>${esc(row.voucher_reference)}</td><td class="number">${cash(row.amount)}</td></tr>`).join('')}</tbody></table></div>${labourClearanceData.history.length?'':empty('No labour payments recorded.')}${labourClearanceData.history.length>4?`<div style="margin-top:16px"><button type="button" class="btn" data-action="daily-labour-history-toggle" aria-expanded="false">Show all cleared history</button></div>`:''}</section>`:'';
 labourCalendarMonth=date.slice(0,7);
 const components=[['Loading received',d.loading,'Loading cash received'],['50% of Suzuki received',d.half_suzuki,'Half of '+cash(d.suzuki)+' Suzuki cash received'],['Labour bonus',d.labour_bonus,'From approved incoming goods'],['Booking labour',d.booking_labour||0,num(d.booking_trips||0)+' finalized booking vehicles'],['SHAH G',d.shah_g,num(d.quantity)+' items × Rs 1'],['Less labour advances',-d.advances_total,num(d.advances.length)+' advances paid']];
 const deliveryRows=d.deliveries.map(row=>`<tr><td><strong>${esc(row.reference)}</strong><small>${esc(row.receiver||'—')}</small></td><td class="number">${num(row.bilties)}</td><td class="number">${cash(row.loading)}</td><td class="number">${cash(row.suzuki)}</td></tr>`).join('');
 const advanceRows=d.advances.map(row=>`<tr><td><strong data-no-translate>${esc(row.labour_name)}</strong>${row.notes?`<small data-no-translate>${esc(row.notes)}</small>`:''}</td><td>${esc(row.full_name||row.username)}</td><td class="number daily-outgoing">${cash(row.amount)}</td></tr>`).join('');
 const incomingRows=d.incoming.map(row=>`<tr><td><strong>${esc(row.reference)}</strong><small>${esc(row.truck||'—')}</small></td><td class="number">${num(row.bilties)}</td><td class="number">${num(row.quantity)}</td><td class="number">${cash(Number(row.quantity)*100)}</td><td class="number">${cash(row.labour_bonus)}</td></tr>`).join('');
 return head('Labour expense','Review the amount payable to labour for a selected day.', '')+clearance+`<section class="panel labour-date-panel"><div class="labour-date-intro"><span class="labour-date-icon">${icon('calendar')}</span><div><strong>Viewing date</strong><small>Choose a day to see its labour calculation</small></div></div><div class="labour-date-controls"><details class="labour-calendar"><summary aria-label="Choose labour expense date"><span>${fmtdate(date)}</span>${icon('calendar')}</summary><div class="labour-calendar-popover" id="labour-calendar-popover">${labourCalendarHTML(date,labourCalendarMonth)}</div></details><button type="button" class="btn labour-today" data-action="daily-labour-today">Today</button></div></section><section class="labour-total"><div><span>${d.total<0?'Labour advances exceed this day’s payable':'Labour payable for date'} · ${fmtdate(date)}</span><strong>${cash(d.total)}</strong><small>Gross labour payable ${cash(d.gross)} · Advances paid ${cash(d.advances_total)}</small></div><span class="labour-total-icon">${icon('wallet')}</span></section><div class="labour-components">${components.map(([label,value,note])=>`<article class="panel"><span>${esc(label)}</span><strong>${cash(value)}</strong><small>${esc(note)}</small></article>`).join('')}</div><p class="note labour-note">SHAH G is Rs 1 per incoming item. Advances are recorded in the munshi ledger and deducted on their expense date. Changes to source entries update the total.</p><section class="panel labour-source-panel"><div class="panel-head"><div><h2>Delivery goods</h2><p>${num(d.deliveries.length)} deliveries on ${fmtdate(date)}</p></div></div><div class="table-scroll"><table><thead><tr><th>Delivery / receiver</th><th class="number">Bilties</th><th class="number">Loading received</th><th class="number">Suzuki received</th></tr></thead><tbody>${deliveryRows}</tbody></table></div>${d.deliveries.length?'':empty('No deliveries on this date.')}</section><section class="panel labour-source-panel"><div class="panel-head"><div><h2>Incoming goods</h2><p>${num(d.incoming.length)} approved entries on ${fmtdate(date)}</p></div></div><div class="table-scroll"><table><thead><tr><th>Incoming / truck</th><th class="number">Bilties</th><th class="number">Quantity</th><th class="number">SHAH G</th><th class="number">Labour bonus</th></tr></thead><tbody>${incomingRows}</tbody></table></div>${d.incoming.length?'':empty('No approved incoming goods on this date.')}</section><section class="panel labour-source-panel"><div class="panel-head"><div><h2>Labour advances</h2><p>${num(d.advances.length)} advances · ${cash(d.advances_total)}</p></div></div><div class="table-scroll"><table><thead><tr><th>Labour name</th><th>Munshi</th><th class="number">Advance paid</th></tr></thead><tbody>${advanceRows}</tbody></table></div>${d.advances.length?'':empty('No labour advances on this date.')}</section>`;
}
function labourClearanceForm(){
 const d=labourClearanceData;if(!d||d.outstanding<=0)return;
 const defaultCash=d.cash_accounts.find(row=>row.id.startsWith('1-101-'))?.id||d.cash_accounts[0]?.id||'';
 modal('Clear labour expense',`Amount payable ${cash(d.outstanding)}`,`<form id="labour-clearance-form"><div class="form-grid">${selectField('cash_account_id','Paid from',d.cash_accounts.map(row=>[row.id,row.name]),defaultCash,true)}</div><div id="daily-form-error" class="error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Clear expense</button></div></form>`);
 $('#labour-clearance-form').dailyContext={request_key:crypto.randomUUID(),version:d.version};
}
function labourPayableResetForm(){
 const d=labourClearanceData;if(!d||d.reset||d.before_today<=0)return;
 modal('Start labour payable from today',`Previous payable through yesterday: ${cash(d.before_today)}. Today’s calculated payable: ${cash(d.today_total)}. This excludes only the previous carry-forward. Historical entries and payment records are preserved. No payment or voucher will be created.`,`<form id="labour-payable-reset-form"><label class="check-row"><input type="checkbox" name="confirm" value="yes" required><span>I understand this is a non-cash balance reset.</span></label><div id="daily-form-error" class="error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Start from today</button></div></form>`);
 $('#labour-payable-reset-form').dailyContext={request_key:crypto.randomUUID(),version:d.version};
}
function pendingWasooliHTML(d){
 const entries=d.settlementPreview?.rows[0]?.wasooli;
 if(!entries?.length)return '';
 const duplicates=entries.filter(row=>row.duplicate_of);
 const payments=entries.filter(row=>!row.duplicate_of);
 const total=payments.reduce((sum,row)=>sum+Number(row.amount),0);
 return `<section class="panel approval-panel" id="pending-wasooli">
  <div class="approval-group-header"><div><h2>Wasooli · ${num(payments.length)}</h2><small>Pending · Receive cash posts these entries and locks them for editing.</small></div><strong>${cash(total)}</strong></div>
  ${duplicates.length?`<div class="note-box warning">Duplicate collections need review before settlement. <button class="btn" data-action="daily-toggle-copies">${showWasooliDuplicates?'Hide duplicates':'View duplicates'}</button> <button class="btn" data-action="daily-remove-copies">Discard duplicates (${num(duplicates.length)})</button></div>`:''}
  <div class="table-scroll"><table class="wasooli-pending-table"><thead><tr><th>Customer</th><th>Received date</th><th>Account</th><th>Amount</th><th>Actions</th></tr></thead><tbody>
  ${entries.filter(row=>!row.duplicate_of||showWasooliDuplicates).map(row=>`<tr><td><strong>${esc(row.title)}</strong><small> #${num(row.id)}</small>${row.duplicate_of?' · Duplicate of #'+num(row.duplicate_of):''}</td><td>${fmtdate(row.dated)}</td><td>${esc(d.cash_accounts.find(a=>a.id===row.account)?.name||row.account)}</td><td>${cash(row.amount)}</td><td><div class="buttons"><button class="btn" data-action="review-munshi-submission" data-id="${row.id}">Edit</button> <button class="btn" data-action="discard-munshi-submission" data-id="${row.id}">Discard</button></div></td></tr>`).join('')}
  </tbody></table></div></section>`;
}
function pendingBookingsHTML(d){
 const entries=d.settlementPreview?.rows[0]?.bookings;
 if(!entries?.length)return '';
 return `<section class="panel approval-panel" id="pending-bookings">
  <div class="approval-group-header"><div><h2>Bookings · ${num(entries.length)}</h2><small>Review these entries before receiving cash.</small></div></div>
  <div class="table-scroll"><table class="wasooli-pending-table"><thead><tr><th>Booking</th><th>Date</th><th>Account</th><th>Received</th><th>Paid out</th><th>Actions</th></tr></thead><tbody>
  ${entries.map(row=>`<tr><td><strong>${esc(row.title)}</strong>${row.kind==='booking_goods'&&row.paid?'<small>Bilty kharcha</small>':''}</td><td>${fmtdate(row.dated)}</td><td>${esc(d.cash_accounts.find(a=>a.id===row.account)?.name||row.account)}</td><td>${cash(row.received)}</td><td>${cash(row.paid)}</td><td><div class="buttons"><button class="btn" data-action="review-munshi-submission" data-id="${row.id}">Edit</button> <button class="btn" data-action="discard-munshi-submission" data-id="${row.id}" data-version="${esc(row.version)}">Discard</button></div></td></tr>`).join('')}
  </tbody></table></div></section>`;
}
async function dailyExpensePage(){
 if(dailyTab==='admin'&&isSuper())return adminExpensePage();
 const d=await api('daily_expense',null,params({operator_id:dailyOperator,period_id:dailyPeriod,kind:dailyKind,history_page:dailyHistoryPage}));dailyData=d;listData=d;state.page=d.page;
 if(d.operator)dailyOperator=Number(d.operator.id);
 const preview=isSuper()&&d.operator&&!d.period?.closed_at&&dailyTab==='ledger'?await api('munshi_settlement_preview',null,{operator_id:d.operator.id}):null;
 d.settlementPreview=preview?.rows[0]?.pending_count?preview:null;
 const name=d.operator?.full_name||d.operator?.username||'',closed=!!d.period?.closed_at,amount=Number(d.settlementPreview?.rows[0].balance??d.totals.balance),canClear=isSuper()&&!closed&&(d.settlementPreview||(d.period&&Number(d.totals.count)>0));
 const actions=btn('Refresh','daily-refresh',false,'refresh')+(canClear&&dailyTab==='ledger'?btn(amount>0||d.settlementPreview?.rows[0].wasooli.length?'Receive cash':'Clear balance','daily-clear',true,'check'):'');
 const heading=head('Munshi expense','Review collections and expenses before receiving cash.',actions);
 const selector=isSuper()&&d.operators.length>1?dailyExpenseSelector(d.operators):'';
 if(!d.operator)return heading+selector+`<section class="panel daily-empty">${empty('No munshis yet. Add a munshi in Users & permissions.')}</section>`;
 const periodText=closed?`<div class="daily-cleared-banner">${icon('check')}<div><strong>Cleared period</strong><span>${fmttime(d.period.closed_at)} · ${esc(d.period.cleared_by_name||'Super admin')}</span>${d.period.settlement_note?`<small>${esc(d.period.settlement_note)}</small>`:''}</div><button class="btn" data-action="daily-current">Current ledger</button></div>`:`<p class="note">This balance carries forward until super admin clears it.</p>`;
 const summary=`${selector}<section class="daily-ledger-hero"><div class="daily-ledger-person"><span class="daily-avatar">${esc(name.slice(0,2).toUpperCase())}</span><div><span>Munshi cash ledger</span><h2>${esc(name)}</h2></div><span class="tag">${closed?'Cleared period':'Current period'}</span></div><div class="daily-ledger-balance"><span>${closed?'Balance at clearance':dailyBalanceLabel(amount)}</span><strong class="${amount<0?'daily-negative':''}">${cash(Math.abs(amount))}</strong><small>${d.period?'Period opened: '+fmttime(d.period.opened_at):'A new period starts with the next entry.'}</small></div><div class="daily-ledger-totals"><div><span>Cash received</span><strong class="daily-incoming">${cash(d.totals.cash_received)}</strong></div><div><span>Cash expenses</span><strong class="daily-outgoing">${cash(d.totals.cash_expenses)}</strong></div><div><span>Account received</span><strong class="daily-incoming">${cash(d.totals.digital_received)}</strong></div><div><span>Account expenses</span><strong class="daily-outgoing">${cash(d.totals.digital_expenses)}</strong></div><div><span>Entries</span><strong>${num(d.totals.count)}</strong></div></div></section>${periodText}`;
 const tabs=`<div class="buttons daily-tabs"><button class="btn ${dailyTab==='ledger'?'primary':''}" data-action="daily-tab" data-value="ledger">${closed?'Period details':'Current ledger'}</button><button class="btn ${dailyTab==='history'?'primary':''}" data-action="daily-tab" data-value="history">Cleared history${d.history.total?' · '+num(d.history.total):''}</button></div>`;
 if(dailyTab==='history')return heading+summary+tabs+`<section class="panel daily-history">${d.history.rows.map(period=>`<article><div><strong>Period #${period.id}</strong><p>${fmttime(period.opened_at)} → ${fmttime(period.closed_at)}</p><small>Cleared by: ${esc(period.cleared_by_name||'Super admin')} · ${num(period.entries)} entries</small>${period.settlement_note?`<p>${esc(period.settlement_note)}</p>`:''}</div><div><strong>${cash(Math.abs(Number(period.settlement_amount)))}</strong><small>${Number(period.settlement_amount)<0?'Settled with munshi':'Received by admin'}</small><button class="btn" data-action="daily-period" data-id="${period.id}">View ledger</button></div></article>`).join('')||empty('No cleared periods yet.')}<div class="pagination"><span>${num(d.history.total)} cleared periods</span><div class="buttons"><button class="btn" data-action="daily-history-page" data-page="${Math.max(0,d.history.page-1)}" ${d.history.page===0?'disabled':''}>Previous</button><button class="btn" data-action="daily-history-page" data-page="${d.history.page+1}" ${(d.history.page+1)*15>=d.history.total?'disabled':''}>Next</button></div></div></section>`;
 const controls=searchBar('Search entries…',`<select class="filter" id="daily-kind" aria-label="Entry type">${[['','All entries'],['collection','You got · Cash received'],['expense','You gave · Expenses']].map(([key,label])=>`<option value="${key}" ${key===dailyKind?'selected':''}>${label}</option>`).join('')}</select>`,true);
 const rows=dailyLedgerRows(d.rows);
 const footer=!closed&&(isOperations()||isSuper())?`<div class="daily-ledger-actions">${isOperations()?`<button class="btn daily-gave" data-action="daily-expense-new">${icon('minus')}You gave<span>Add expense</span></button><button class="btn daily-got" data-action="daily-cash-new">${icon('plus')}You got<span>Other cash received</span></button>`:`<button class="btn daily-got" data-action="daily-clear" ${!canClear?'disabled':''}>${icon('download')}Receive cash<span>Receive from Munshi</span></button>`}</div>`:'';
 return heading+summary+tabs+pendingWasooliHTML(d)+pendingBookingsHTML(d)+`<section class="panel daily-ledger-panel">${controls}<p class="daily-filter-note">Balance covers the entire period. Date filters only change the entries shown.</p><div class="table-scroll"><table class="daily-ledger-table"><thead><tr><th>Entries</th><th>You gave</th><th>You got</th></tr></thead><tbody>${rows}</tbody></table></div>${!d.rows.length?empty('No entries in this selection. Delivery collections appear automatically.'):''}${pagination(d)}</section>${footer}`;
}
let adminExpensesData=null,adminExpenseCategory="";
function dailyExpenseSelector(operators){return `<label class="daily-operator-select"><span>Munshi</span><select id="daily-operator" class="filter" aria-label="Munshi">${operators.map(row=>`<option value="${row.id}" ${dailyTab!=='admin'&&Number(row.id)===dailyOperator?'selected':''}>${esc(row.full_name||row.username)}${Number(row.active)?'':' · Inactive'} · ${cash(row.balance)}</option>`).join('')}</select></label>`;}
async function adminExpensePage(){
 const d=await api('admin_expenses',null,params({category:adminExpenseCategory}));adminExpensesData=d;listData=d;state.page=d.page;
 const rows=d.rows.map(row=>`<tr><td><strong>${esc(row.title)}</strong>${row.notes?`<small>${esc(row.notes)}</small>`:''}</td><td>${fmtdate(row.dated)}</td><td>${esc(row.paid_from)}<small>${esc(row.cash_account_id)}</small></td><td>${esc(row.expense_account)}<small>${esc(row.group_name)} · ${esc(row.expense_account_id)}</small></td><td>${esc(row.full_name||row.username)}</td><td class="number daily-outgoing"><strong>${cash(row.amount)}</strong></td></tr>`).join('');
 return head('Admin expense','Track expenses paid by the super admin and the account used.',btn('Add admin expense','daily-admin-new',true,'plus'))+`<section class="panel" style="padding:24px;margin-bottom:20px"><span>Total expenses in selection</span><h2>${cash(d.amount)}</h2><small>${num(d.total)} entries</small><div class="admin-expense-categories">${d.category_totals.map(group=>`<div><span>${esc(group.group_name)}</span><strong>${cash(group.amount)}</strong><small>${num(group.entries)} entries</small></div>`).join('')}</div></section><section class="panel">${searchBar('Search expenses or accounts…',`<select class="filter" id="admin-expense-category-filter" aria-label="Expense category"><option value="">All categories</option>${[...new Map(d.expense_accounts.map(row=>[row.group_code,row.group_name])).entries()].map(([code,name])=>`<option value="${esc(code)}" ${code===adminExpenseCategory?'selected':''}>${esc(name)}</option>`).join('')}</select>`,true)}<div class="table-scroll"><table><thead><tr><th>Expense</th><th>Date</th><th>Paid from</th><th>Expense account</th><th>Recorded by</th><th class="number">Amount</th></tr></thead><tbody>${rows}</tbody></table></div>${d.rows.length?'':empty('No admin expenses in this selection.')}${pagination(d)}</section>`;
}
async function adminExpenseForm(){
 const d=adminExpensesData;if(!isSuper()||!d)return;
 const loans=(await api('loan_report')).loans.filter(row=>Number(row.outstanding)>0);
 const cashDefault=d.cash_accounts.find(row=>row.id.startsWith('1-101-'))?.id||d.cash_accounts[0]?.id||'';
 const transferDefault=d.cash_accounts.find(row=>/easy\s*paisa/i.test(row.name)&&row.id!==cashDefault)?.id||d.cash_accounts.find(row=>row.id!==cashDefault)?.id||'';
 modal('Add admin expense','Choose the account used to pay this expense.',`<form id="admin-expense-form"><div class="form-grid">${selectField('expense_account_id','Expense account',[['','Choose expense account'],['transfer','Account transfer'],['loan_repayment','Return loan'],...d.expense_accounts.map(row=>[row.id,`${row.name} · ${row.id}`])], '',true)}${field('expense_category_display','Account category','','text','readonly')}<div id="loan-selection" hidden>${selectField('loan_id','Loan to repay',[['','Choose loan'],...loans.map(row=>[row.id,`${row.lender} · ${cash(row.outstanding)} remaining`])],'')}</div>${field('title','Expense details','','text','required maxlength="150"',true)}${field('amount','Amount (Rs)','','number','required min="0.01" step="0.01" data-money="true"')}${field('notes','Notes','','text','maxlength="1000"',true)}${selectField('cash_account_id','Paid from',d.cash_accounts.map(row=>[row.id,row.name]),cashDefault,true)}<div id="transfer-destination" hidden>${selectField('destination_account_id','Transfer to',[['','Choose destination'],...d.cash_accounts.map(row=>[row.id,row.name])],transferDefault)}<button type="button" class="btn transfer-swap" id="transfer-swap" aria-label="Switch source and destination accounts" title="Switch accounts">⇄ <span>Switch accounts</span></button></div></div><div id="daily-form-error" class="error" hidden></div><div class="form-actions"><button class="btn primary" type="submit">Save expense</button>${btn('Cancel','close-modal')}</div></form>`);
 const form=$('#admin-expense-form');
 form.dailyContext={request_key:crypto.randomUUID()};
 form.elements.expense_category_display.tabIndex=-1;
 const account=form.elements.expense_account_id;
 account.focus();
 account.dispatchEvent(new Event('apg-open-dropdown',{bubbles:true}));
}
function dailyLedgerRows(rows){return rows.map(row=>`<tr class="daily-entry daily-${row.kind}" data-daily-entry="${row.id}"><td><button type="button" class="link" data-action="daily-entry" data-id="${row.id}">${esc(row.title)}</button><small>${row.kind==='collection'?row.title.startsWith('Daily Wasooli · ')?'Daily Wasooli':row.receipt_id?'Delivery collection':'Other cash received':'Expense'}</small><small>${fmtdate(row.dated)} · ${fmttime(row.created_at)}</small><small>By: ${esc(row.actor_name)} · ${esc(row.cash_account||row.cash_account_id)}</small>${Number(row.bilty_discount||0)+Number(row.loading_discount||0)+Number(row.suzuki_discount||0)>0?`<small class="daily-discount"><strong>Discount given: ${cash(Number(row.bilty_discount||0)+Number(row.loading_discount||0)+Number(row.suzuki_discount||0))}</strong></small>`:''}${Number(row.delivery_discount||0)>0?`<small class="daily-discount"><strong>Delivery discount: ${cash(row.delivery_discount)}</strong></small>`:''}${row.notes?`<p>${esc(row.notes)}</p>`:''}<span class="daily-running-balance">Cash balance after entry: ${cash(row.running_balance)}</span><div style="margin-top:10px"><button type="button" class="btn small" data-action="daily-entry" data-id="${row.id}">${icon('eye')}View details</button>${row.can_edit?` <button type="button" class="btn small" data-action="daily-expense-edit" data-id="${row.id}">Edit expense</button>`:''}${row.admin_refund?` <button type="button" class="btn small" data-action="daily-refund-remove" data-id="${row.id}">Remove from Munshi ledger</button>`:''}</div></td><td class="daily-outgoing">${row.kind==='expense'?cash(row.amount):'—'}</td><td class="daily-incoming">${row.kind==='collection'?cash(row.amount):'—'}</td></tr>`).join('');}
let dailyHistoryPopup=null;
async function dailyPeriodPopup(id,page=0){
 const owner=dailyHistoryPopup?.id===id?dailyHistoryPopup.owner:dailyOperator;
 const d=await api('daily_expense',null,{operator_id:owner,period_id:id,page});
 dailyHistoryPopup={id,owner,page:d.page};
 const period=d.period;
 const facts=deliveryFacts([['Cash received',cash(d.totals.received)],['Expenses',cash(d.totals.expenses)],['Balance at clearance',cash(Math.abs(Number(period.settlement_amount)))],['Cleared by',period.cleared_by_name||'Super admin'],['Period opened',fmttime(period.opened_at)],['Cleared at',fmttime(period.closed_at)]]);
 const pages=Math.ceil(d.total/d.page_size);
 const footer=`<button class="btn" data-action="daily-period-page" data-page="${d.page-1}" ${d.page===0?'disabled':''}>Previous</button><span>${num(d.page+1)} / ${num(Math.max(1,pages))}</span><button class="btn" data-action="daily-period-page" data-page="${d.page+1}" ${d.page+1>=pages?'disabled':''}>Next</button>${btn('Close','close-modal')}`;
 modal('Cleared period · #'+id,esc(d.operator.full_name||d.operator.username),`<section class="daily-period-ledger">${facts}${period.settlement_note?`<p class="note-box">${esc(period.settlement_note)}</p>`:''}<div class="table-scroll"><table class="daily-ledger-table"><thead><tr><th>Entries</th><th>You gave</th><th>You got</th></tr></thead><tbody>${dailyLedgerRows(d.rows)}</tbody></table></div></section>`,footer);
 $('#modal').classList.add('delivery-dialog');
}
function dailyExpenseForm(){
 const d=dailyData;if(!isOperations()||!d?.operator||d?.period?.closed_at)return;
 const recent=d.rows.find(row=>row.kind==='collection'),cashDefault=recent?.cash_account_id||d.cash_accounts.find(row=>row.id.startsWith('1-101-'))?.id||d.cash_accounts[0]?.id||'';
 modal('Add expense',(isSuper()?(d.operator.full_name||d.operator.username)+' · ':'')+'Record cash spent by the Munshi.',`<form id="daily-expense-form"><div class="form-grid">${selectField('expense_type','Expense type',[['other','Other expense'],['labour_advance','Labour advance']],'other')}<div class="field wide" id="daily-labour-name" hidden><label for="f-labour_name">Labour name</label><input id="f-labour_name" name="labour_name" type="text" maxlength="120" autocomplete="off"></div>${field('title','Expense details','','text','required maxlength="150"',true)}${field('amount','Amount (Rs)','','number','required min="0.01" step="0.01" data-money="true"')}${field('dated','Expense date',today(),'date','required max="'+today()+'"')}${selectField('cash_account_id','Paid from',d.cash_accounts.map(row=>[row.id,row.name]),cashDefault)}${selectField('expense_account_id','Expense account',d.expense_accounts.map(row=>[row.id,row.name]),'5-501-OPS')}${field('notes','Notes','','text','maxlength="1000"',true)}</div><div id="daily-form-error" class="error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Save expense</button></div></form>`);
 $('#daily-expense-form').dailyContext={request_key:crypto.randomUUID(),period_token:d.period_token,operator_id:d.operator.id};
}
async function dailyExpenseEditForm(id){
 if(!isSuper())return;const d=await api('daily_expense_entry',null,{id}),e=d.entry;if(!e.can_edit)return;
 const ledger=dailyData,cashOptions=ledger.cash_accounts.map(row=>[row.id,row.name]),expenseOptions=ledger.expense_accounts.map(row=>[row.id,row.name]);
 modal('Edit Munshi expense','The original entry remains in the audit trail. Balanced reversal and replacement vouchers will be posted.',`<form id="daily-expense-edit-form"><div class="form-grid">${field('title','Expense details',e.title,'text','required maxlength="150"',true)}${field('amount','Amount (Rs)',(Number(e.amount)/100).toFixed(2),'number','required min="0.01" step="0.01" data-money="true"')}${field('dated','Expense date',e.dated,'date','required max="'+today()+'"')}${selectField('cash_account_id','Paid from',cashOptions,e.cash_account_id,true)}${selectField('expense_account_id','Expense account',expenseOptions,e.expense_account_id,true)}${field('notes','Notes',e.notes||'','text','maxlength="1000"',true)}${field('reason','Correction reason','','text','required maxlength="1000"',true)}</div><div id="daily-form-error" class="error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Save correction</button></div></form>`);
 $('#daily-expense-edit-form').dailyContext={id:e.id,request_key:crypto.randomUUID()};
}
async function dailyRefundRemoveForm(id){
 if(!isSuper())return;const d=await api('daily_expense_entry',null,{id}),e=d.entry;if(!e.admin_refund||e.excluded)return;
 modal('Remove refund from Munshi ledger',`${e.title} · ${cash(e.amount)}. The refund voucher and Cash Book entry will remain unchanged.`, `<form id="daily-refund-remove-form"><div class="form-grid">${field('reason','Why should this not be charged to the Munshi?','','text','required maxlength="1000"',true)}</div><div id="daily-form-error" class="error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Remove from Munshi ledger</button></div></form>`);
 $('#daily-refund-remove-form').dailyContext={id:e.id,exclude:true,request_key:crypto.randomUUID()};
}
function dailyCashForm(){
 const d=dailyData;if(!(isOperations()||isSuper())||!d?.operator||d?.period?.closed_at)return;
 const cashDefault=d.cash_accounts.find(row=>row.id.startsWith('1-101-'))?.id||d.cash_accounts[0]?.id||'';
 modal('You got · Other cash received','Delivery collections appear automatically.',`<form id="daily-cash-form"><div class="form-grid">${field('title','Received from / details','','text','required maxlength="150"',true)}${field('amount','Amount (Rs)','','number','required min="0.01" step="0.01" data-money="true"')}${field('dated','Received date',today(),'date','required max="'+today()+'"')}${selectField('cash_account_id','Cash / bank account',d.cash_accounts.map(row=>[row.id,row.name]),cashDefault)}${field('notes','Notes','','text','maxlength="1000"',true)}</div><div id="daily-form-error" class="error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">Save cash received</button></div></form>`);
 $('#daily-cash-form').dailyContext={request_key:crypto.randomUUID(),period_token:d.period_token,operator_id:d.operator.id};
}
function dailyClearForm(){
 const d=dailyData;if(!isSuper()||dailyTab!=='ledger'||(!d.settlementPreview&&(!d.period||d.period.closed_at||!d.totals.count)))return;
 const balance=Number(d.settlementPreview?.rows[0].balance??d.totals.balance),name=d.operator.full_name||d.operator.username;
 modal(balance>0||d.settlementPreview?'Receive cash':'Clear balance',esc(name),`<form id="daily-clear-form"><div class="daily-clear-amount"><span>${balance<0?'Amount settled with munshi':'Amount received from munshi'}</span><strong>${cash(Math.abs(balance))}</strong></div><p class="note">${d.settlementPreview?.rows[0]?.wasooli?.length?'This posts all pending Wasooli for this Munshi and updates customer balances. ':''}${d.settlementPreview?.rows[0]?.bookings?.length?'This posts all pending bookings for this Munshi, including bilty kharcha. ':''}Confirm the cash has been settled and expenses reviewed. This closes the period and keeps every entry in history.</p><div class="form-grid">${field('notes','Clearance notes','','text','maxlength="1000"',true)}</div><div id="daily-form-error" class="error" hidden></div><div class="form-actions">${btn('Cancel','close-modal')}<button class="btn primary" type="submit">${balance<0?'Confirm payment':d.settlementPreview?'Confirm receipt':'Confirm clearance'}</button></div></form>`);
 $('#daily-clear-form').dailyContext={request_key:crypto.randomUUID(),...(d.settlementPreview?{operator_id:d.operator.id,version:d.settlementPreview.version}:{period_id:d.period.id,version:d.version})};
}
async function dailyEntryDetails(id){
 const backToHistory=!!$('#modal .daily-period-ledger');
 const d=await api('daily_expense_entry',null,{id}),e=d.entry;
 const discountTotal=Number(e.bilty_discount||0)+Number(e.loading_discount||0)+Number(e.suzuki_discount||0);
 const facts=deliveryFacts([['Entry type',d.wasooli?'Daily Wasooli':e.kind==='expense'?'Expense':e.receipt_id?'Delivery collection':'Other cash received'],['Amount',cash(e.amount)],['Entry date',fmtdate(e.dated)],['Recorded at',fmttime(e.created_at)],['Recorded by',e.actor_name],['Cash / bank account',e.cash_account],...(d.wasooli?[['Customer',d.wasooli.customer]]:[]),...(e.expense_account?[['Expense account',e.expense_account]]:[]),...(e.voucher_reference?[['Voucher',e.voucher_reference]]:[])]);
 const discountDetails=d.wasooli&&discountTotal?`<section class="wasooli-discount-highlight"><strong>Discount given · ${cash(discountTotal)}</strong>${deliveryFacts([['Bilty discount',cash(e.bilty_discount)],['Loading discount',cash(e.loading_discount)],['Suzuki discount',cash(e.suzuki_discount)]],'wasooli-discount-facts')}</section>`:'';
 const delivery=d.receipt?`<section class="panel" style="padding:16px;margin:16px 0"><h3>${esc(d.receipt.delivery_reference)}</h3>${deliveryFacts([['Receiver',d.receipt.receiver],['Mobile',d.receipt.mobile||'—'],['CNIC',d.receipt.cnic||'—'],['Received date',fmtdate(d.receipt.dated)]])}${d.allocations?.length>1?`<h3>Payment allocation</h3>${deliveryFacts(d.allocations.map(row=>[row.delivery_reference,cash(row.amount)]))}`:''}${d.receipt.delivery_remarks?`<p class="note">${esc(d.receipt.delivery_remarks)}</p>`:''}</section>`:'';
 const items=d.items.length?dailyDeliveryGrid(d.items,d.receipt?.dated):'';

 const actions=backToHistory?btn('Back to ledger','daily-period-back'):e.can_edit?`<button class="btn" data-action="daily-expense-edit" data-id="${e.id}">Edit expense</button>`:e.admin_refund&&!e.excluded?`<button class="btn" data-action="daily-refund-remove" data-id="${e.id}">Remove from Munshi ledger</button>`:'';
 modal(esc(e.title),'Entry details',facts+discountDetails+(e.notes?`<p class="note">${esc(e.notes)}</p>`:'')+(e.correction_reason?`<p class="note">Correction reason: ${esc(e.correction_reason)}</p>`:'')+(e.excluded?`<p class="note">Excluded from Munshi ledger; original Cash Book refund remains unchanged.</p>`:'')+(d.wasooli&&d.allocations.length?`<h3>Payment allocation</h3>${deliveryFacts(d.allocations.map(row=>[row.delivery_reference+' · Bilty '+row.bilty+(row.customer?' · '+row.customer:''),cash(row.amount)]))}`:'')+delivery+items,actions);
 if(d.items.length){$('#modal').classList.add('delivery-dialog');requestAnimationFrame(uAlignRows);}

}
// Match the delivery workspace's paired bilty/service grids without editable controls.
function dailyDeliveryGrid(rows,collectionDate=''){
 const biltyHeaders=['Station / bilty','Customer / Party to','Qty','Bilty amount','Godown charges','Total amount','Advance','Discount','Rec B Amt'];
 const serviceHeaders=['Loading AMT','Suzuki AMT','REC S AMT','Advance paid on incoming','Collection date'];
 const value=(row,key)=>Number(row[key]||0),sum=key=>rows.reduce((total,row)=>total+value(row,key),0);
 const cell=(label,content)=>`<td class="number" data-label="${esc(label)}">${content}</td>`;
 const bilty=rows.map(row=>`<tr data-u-bilty-row="${row.delivery_item_id}"><td data-label="Station / bilty"><b>${esc(row.bilty)}</b><small>${esc(row.delivery_reference||'')}</small><small>${esc(row.station||'—')}</small><small>${fmtdate(row.arrival_date)}</small></td><td data-label="Customer / Party to"><b>${esc(row.customer)}</b><small>Party to: ${esc(row.party_to||'—')}</small><small>${esc(row.detail||'—')}</small></td>${cell('Qty',num(row.qty))}${cell('Bilty amount',cash(row.bilty_amount))}${cell('Godown charges',cash(row.godown))}${cell('Total amount',cash(value(row,'bilty_amount')+value(row,'godown')))}${cell('Advance',cash(row.advance))}${cell('Discount',cash(row.discount))}${cell('Rec B Amt',`<strong>${cash(row.bilty_received)}</strong>`)}</tr>`).join('');
 const services=rows.map(row=>`<tr data-u-service-row="${row.delivery_item_id}"><td data-label="Loading AMT"><small class="u-mobile-bilty">${esc(row.bilty)}</small>${cash(row.loading_charge)}</td>${cell('Suzuki AMT',cash(row.suzuki_charge))}${cell('REC S AMT',`<strong>${cash(row.service_received)}</strong>`)}${cell('Advance paid on incoming',`${cash(row.service_advance)}${row.service_advance?`<small>${esc(row.arrival_reference||'')}</small>`:''}`)}${cell('Collection date',Number(row.service_received)>0&&collectionDate?fmtdate(collectionDate):'')}</tr>`).join('');
 const headings=labels=>`<thead><tr>${labels.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead>`;
 return `<div class="u-ledger-scroll daily-delivery-grid"><div class="u-two-grids"><section class="u-bilty-grid"><h2>Bilty / customer collections <small class="u-currency-note">Amounts in Rs</small></h2><div class="u-pane"><table>${headings(biltyHeaders)}<tbody>${bilty}</tbody><tfoot><tr><th colspan="2">Bilty totals</th>${cell('Qty',num(sum('qty')))}${[sum('bilty_amount'),sum('godown'),sum('bilty_amount')+sum('godown'),sum('advance'),sum('discount'),sum('bilty_received')].map(total=>`<td class="number">${cash(total)}</td>`).join('')}</tr></tfoot></table></div></section><section class="u-services-grid"><h2>Loading / Suzuki collections</h2><div class="u-pane"><table>${headings(serviceHeaders)}<tbody>${services}</tbody><tfoot><tr>${[sum('loading_charge'),sum('suzuki_charge'),sum('service_received'),sum('service_advance')].map(total=>`<td class="number">${cash(total)}</td>`).join('')}<td></td></tr></tfoot></table></div></section></div></div>`;
}
document.addEventListener('click',event=>{
 const target=event.target.closest('[data-action]');if(!target?.dataset.action.startsWith('daily-'))return;event.preventDefault();event.stopImmediatePropagation();
 (async()=>{switch(target.dataset.action){
  case'daily-toggle-copies':
   showWasooliDuplicates=!showWasooliDuplicates;
   $('#pending-wasooli').outerHTML=pendingWasooliHTML(dailyData);
   break;
  case'daily-remove-copies':{
   const copies=dailyData?.settlementPreview?.rows[0]?.wasooli.filter(row=>row.duplicate_of)||[];
   if(!copies.length||!confirm('Discard '+num(copies.length)+' duplicate submissions? The original collections will be kept.'))break;
   await api('discard_duplicate_wasooli',{entries:copies.map(({id,version})=>({id,version}))});
   showWasooliDuplicates=false;
   await render();toast('Duplicate submissions discarded.');break;
  }
  case'daily-refresh':await render();break;
  case'daily-labour-today':dailyLabourDate=today();await render();$('.labour-calendar summary')?.focus();break;
  case'daily-labour-history-toggle':{const expanded=target.getAttribute('aria-expanded')==='true';document.querySelectorAll('[data-labour-history-extra]').forEach(row=>row.hidden=expanded);target.setAttribute('aria-expanded',String(!expanded));target.textContent=APG.t(expanded?'Show all cleared history':'Show less');break;}
  case'daily-labour-clear':labourClearanceForm();break;
  case'daily-labour-reset':labourPayableResetForm();break;
  case'daily-labour-select-date':dailyLabourDate=target.dataset.date;await render();$('.labour-calendar summary')?.focus();break;
  case'daily-labour-month':{const [year,month]=labourCalendarMonth.split('-').map(Number),next=new Date(year,month-1+Number(target.dataset.offset),1,12);if(next.getFullYear()<100||next.getFullYear()>9999)break;labourCalendarMonth=`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}`;$('#labour-calendar-popover').innerHTML=labourCalendarHTML(dailyLabourDate||today(),labourCalendarMonth);$(`[data-action="daily-labour-month"][data-offset="${target.dataset.offset}"]`)?.focus();break;}
  case'daily-tab':dailyTab=target.dataset.value;state.page=0;state.search=state.from=state.to='';await render();break;
  case'daily-current':dailyPeriod=0;dailyTab='ledger';state.page=0;await render();break;
  case'daily-period':await dailyPeriodPopup(Number(target.dataset.id));break;
  case'daily-period-page':if(dailyHistoryPopup)await dailyPeriodPopup(dailyHistoryPopup.id,Number(target.dataset.page));break;
  case'daily-period-back':if(dailyHistoryPopup)await dailyPeriodPopup(dailyHistoryPopup.id,dailyHistoryPopup.page);break;
  case'daily-history-page':dailyHistoryPage=Number(target.dataset.page);await render();break;
  case'daily-expense-new':dailyExpenseForm();break;
  case'daily-admin-new':await adminExpenseForm();break;
  case'daily-cash-new':dailyCashForm();break;
  case'daily-clear':dailyClearForm();break;
  case'daily-entry':await dailyEntryDetails(Number(target.dataset.id));break;
  case'daily-expense-edit':await dailyExpenseEditForm(Number(target.dataset.id));break;
  case'daily-refund-remove':await dailyRefundRemoveForm(Number(target.dataset.id));break;
 }})().catch(error=>toast(error.message));
});
document.addEventListener('change',event=>{if(event.target.id==='daily-operator'){const value=event.target.value;if(value!=='admin')dailyOperator=Number(value);dailyPeriod=0;dailyTab=value==='admin'&&isSuper()?'admin':'ledger';dailyHistoryPage=0;dailyKind='';state.page=0;state.search=state.from=state.to='';const view=dailyTab==='admin'?'admin-expense':'daily-expense';if(state.view!==view)navigate(view);else render();}if(event.target.id==='daily-kind'){dailyKind=event.target.value;state.page=0;render();}});
document.addEventListener('submit',event=>{
 if(event.target.id==='labour-payable-reset-form'){event.preventDefault();event.stopImmediatePropagation();const form=event.target;if(form.dataset.busy)return;form.dataset.busy='1';const button=form.querySelector('[type="submit"]');button.disabled=true;(async()=>{try{await api('save_labour_payable_reset',{...Object.fromEntries(new FormData(form)),...form.dailyContext});modalSnapshot=null;closeModal();toast('Labour payable now starts from today.');await render();}catch(error){const box=$('#daily-form-error',form);box.textContent=error.message;box.hidden=false;}finally{delete form.dataset.busy;button.disabled=false;}})();return;}
 if(event.target.id==='labour-clearance-form'){event.preventDefault();event.stopImmediatePropagation();const form=event.target;if(form.dataset.busy)return;form.dataset.busy='1';const button=form.querySelector('[type="submit"]');button.disabled=true;(async()=>{try{await api('save_labour_clearance',{...Object.fromEntries(new FormData(form)),...form.dailyContext});closeModal();toast('Labour expense cleared.');await render();}catch(error){const box=$('#daily-form-error',form);box.textContent=error.message;box.hidden=false;}finally{delete form.dataset.busy;button.disabled=false;}})();return;}
 if(!['daily-expense-form','daily-cash-form','daily-clear-form','admin-expense-form','daily-expense-edit-form','daily-refund-remove-form'].includes(event.target.id))return;event.preventDefault();event.stopImmediatePropagation();
 const form=event.target;if(form.dataset.busy)return;form.dataset.busy='1';const button=form.querySelector('[type="submit"]');button.disabled=true;const box=$('#daily-form-error',form);box.hidden=true;
 (async()=>{try{const p={...Object.fromEntries(new FormData(form)),...form.dailyContext};const action=form.id==='admin-expense-form'?(p.expense_account_id==='transfer'?'save_account_transfer':p.expense_account_id==='loan_repayment'?'save_loan_repayment':'save_admin_expense'):form.id==='daily-expense-form'?'save_daily_expense':form.id==='daily-cash-form'?'save_daily_cash_received':form.id==='daily-expense-edit-form'||form.id==='daily-refund-remove-form'?'edit_daily_expense':(p.operator_id?'receive_munshi_cash':'clear_operator_receivable');const result=await api(action,p);modalSnapshot=null;closeModal();if(form.id==='daily-clear-form'){dailyPeriod=0;dailyTab='ledger';dailyKind='';state.page=0;}toast(result.pending?'Entry submitted for approval.':result.warning|| (form.id==='admin-expense-form'&&p.expense_account_id==='loan_repayment'?'Loan repayment recorded.':form.id==='admin-expense-form'&&p.expense_account_id==='transfer'?'Transfer recorded.':form.id==='admin-expense-form'||form.id==='daily-expense-form'?'Expense recorded.':form.id==='daily-expense-edit-form'?'Expense corrected.':form.id==='daily-refund-remove-form'?'Refund removed from Munshi ledger; Cash Book unchanged.':form.id==='daily-cash-form'?'Cash received recorded.':'Receivable cleared.'));await render();}catch(error){box.textContent=error.message;box.hidden=false;}finally{delete form.dataset.busy;button.disabled=false;}})();
});

document.addEventListener('change',event=>{if(event.target.id==='daily-labour-date'){dailyLabourDate=event.target.value||today();render();}});
document.addEventListener('click',event=>{const picker=$('.labour-calendar[open]');if(picker&&!picker.contains(event.target))picker.open=false;});
document.addEventListener('keydown',event=>{const picker=$('.labour-calendar[open]');if(event.key==='Escape'&&picker&&picker.contains(event.target)){event.preventDefault();picker.open=false;picker.querySelector('summary')?.focus();}});

document.addEventListener('change',event=>{if(event.target.name!=='expense_type'||event.target.form?.id!=='daily-expense-form')return;const form=event.target.form,advance=event.target.value==='labour_advance';form.querySelector('#daily-labour-name').hidden=!advance;form.elements.labour_name.required=advance;form.elements.title.required=!advance;form.elements.title.closest('.field').hidden=advance;if(advance)form.elements.labour_name.focus();});

function adminExpenseFocusNext(control){
 const form=control.form;
 const fields=[...form.querySelectorAll('input:not([type=hidden]),select,textarea,[type=submit]')].filter(field=>!field.disabled&&!field.readOnly&&!field.closest('[hidden]')&&field.getClientRects().length);
 const next=fields[fields.indexOf(control)+1];
 if(next){next.focus();if(next.matches('input'))next.select?.();}
}
document.addEventListener('keydown',event=>{
 if(event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&(event.code==='KeyA'||event.key.toLowerCase()==='a')&&state.view==='admin-expense'&&isSuper()&&!$('#modal').open&&!$('#print-preview').open){
  event.preventDefault();event.stopImmediatePropagation();
  if(!event.repeat)$('[data-action="daily-admin-new"]')?.click();
  return;
 }
 const field=event.target;
 if(event.key!=='Enter'||event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!field.matches('#admin-expense-form input:not([type=hidden]),#admin-expense-form select,#admin-expense-form textarea'))return;
 if(field.matches('select')&&(!field.value||field.dataset.dropdownOpen==='true'))return;
 if(field.readOnly)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(!event.repeat)adminExpenseFocusNext(field);
},true);
document.addEventListener('apg-dropdown-selected',event=>{
 if(event.target.matches('#admin-expense-form select')&&event.target.value)adminExpenseFocusNext(event.target);
});
document.addEventListener('change',event=>{
 if(event.target.id==='admin-expense-category-filter'){adminExpenseCategory=event.target.value;state.page=0;render();return;}
 if(event.target.name==='expense_account_id'&&event.target.form?.id==='admin-expense-form'){
  const form=event.target.form, transfer=event.target.value==='transfer', repayment=event.target.value==='loan_repayment';
  const account=adminExpensesData.expense_accounts.find(row=>row.id===event.target.value);
  form.elements.expense_category_display.value=transfer?'Account transfer':repayment?'Loan repayment':account?.group_name||'';
  form.querySelector('#loan-selection').hidden=!repayment;form.elements.loan_id.required=repayment;
  form.querySelector('#transfer-destination').hidden=!transfer;
  form.elements.destination_account_id.required=transfer;
  form.elements.title.required=!transfer&&!repayment;
  form.elements.title.closest('.field').hidden=transfer||repayment;
  form.querySelector('button[type=submit]').textContent=transfer?'Save transfer':repayment?'Return loan':'Save expense';
 }
});

document.addEventListener('click',event=>{const button=event.target.closest('#transfer-swap');if(!button)return;const form=button.closest('form'),source=form.elements.cash_account_id,destination=form.elements.destination_account_id;if(!source.value||!destination.value)return;const previous=source.value;source.value=destination.value;destination.value=previous;source.dispatchEvent(new Event('change',{bubbles:true}));destination.dispatchEvent(new Event('change',{bubbles:true}));});
