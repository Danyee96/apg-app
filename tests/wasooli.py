"""Daily Wasooli allocation, custody and permissions against a disposable database."""
import json,urllib.request,urllib.parse,urllib.error,http.cookiejar,sqlite3,uuid,datetime
from zoneinfo import ZoneInfo
from integration import main
from wasooli_fixtures import historic_open_collection, receive

def check(base,database,password):
 class Client:
  def __init__(self):self.op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()));self.token='';self.token=self.call('session')['csrf']
  def call(self,action,data=None,params=None,status=200):
   req=urllib.request.Request(base+urllib.parse.urlencode({'action':action,**(params or {})}),data=json.dumps(data).encode() if data is not None else None,headers={'Content-Type':'application/json','X-CSRF-Token':self.token})
   try:
    with self.op.open(req) as r:value=json.load(r);assert r.status==status,(action,value);return value
   except urllib.error.HTTPError as e:
    value=json.load(e);assert e.code==status,(action,e.code,value);return value
 admin=Client();admin.call('login',{'username':'integration-review','password':password});look=admin.call('lookups');station=next(x['id'] for x in look['stations'] if x['status']=='A');cash=look['cash_accounts'][0]['id'];today=datetime.datetime.now(ZoneInfo('Asia/Karachi')).date().isoformat()
 munshi=admin.call('save_user',{'username':'wasooli-ops','full_name':'Wasooli Munshi','role':'operations','active':1,'permissions':['deliveries.create'],'password':'Wasooli-operator-2026'},status=201)['id'];ops=Client();ops.call('login',{'username':'wasooli-ops','password':'Wasooli-operator-2026'})
 admin.call('save_user',{'username':'wasooli-viewer','full_name':'Wasooli Viewer','role':'viewer','active':1,'permissions':[],'password':'Wasooli-viewer-2026'},status=201);viewer=Client();viewer.call('login',{'username':'wasooli-viewer','password':'Wasooli-viewer-2026'});viewer.call('wasooli_customers',status=403)
 customer=admin.call('save_customer',{'name':'Wasooli route customer','group_code':'116','area':'Test Market','mobile':'03001234567'})['id']
 empty=ops.call('wasooli_customers',params={'search':'Wasooli route customer'});assert empty['total']==0 and not empty['rows']
 def delivery(label,amount):
  s=admin.call('save_shipment',{'kind':'incoming','dated':today,'station_id':station,'truck':'WASOOLI','items':[{'account_id':customer,'bilty':label,'qty':1,'bilty_amount':str(amount),'godown':'0'}]},status=201);item=admin.call('shipment',params={'id':s['id']})['items'][0]['id'];return admin.call('save_unified_delivery',{'request_key':str(uuid.uuid4()),'dated':today,'received_date':today,'receiver':'Wasooli test','items':[{'id':item,'discount':'0','loading':'0','suzuki':'0','bilty_received':'0','service_received':'0'}]},status=201)['id']
 old=delivery('WAS-OLD',500);new=delivery('WAS-NEW',300)
 admin.call('save_shipment',{'kind':'incoming','dated':today,'station_id':station,'truck':'WASOOLI','items':[{'account_id':customer,'bilty':'WAS-PENDING','qty':1,'bilty_amount':'400','godown':'100','advance':'50'}]},status=201)
 pending=ops.call('wasooli_customers',params={'search':'Wasooli route customer'})['rows'][0];assert pending['incoming_balance']==45000 and pending['outstanding']==80000
 assert ops.call('wasooli_customer',params={'account_id':customer})['summary']['incoming_balance']==45000
 legacy=sqlite3.connect(database);legacy.row_factory=sqlite3.Row;sample=legacy.execute("SELECT d.id,i.account_id FROM deliveries d JOIN delivery_items di ON di.delivery_id=d.id JOIN items i ON i.id=di.item_id WHERE d.cash_workflow=0 AND di.bilty_received>0 AND EXISTS(SELECT 1 FROM accounts a WHERE a.id=i.account_id AND a.customer=1) LIMIT 1").fetchone();legacy.close()
 if sample:
  old_details=ops.call('wasooli_customer',params={'account_id':sample['account_id']});assert old_details['history'] and any(row['amount']>0 for row in old_details['history'])
 for q in ['Wasooli route','03001234567',customer,'Test Market']:
  rows=ops.call('wasooli_customers',params={'search':q,'area':'Test Market'})['rows'];assert len(rows)==1 and rows[0]['id']==customer and rows[0]['outstanding']==80000
 details=ops.call('wasooli_customer',params={'account_id':customer});assert details['summary']['outstanding']==80000 and len(details['debts'])==2
 pay={'request_key':str(uuid.uuid4()),'account_id':customer,'operator_id':munshi,'period_token':details['operators'][0]['period_token'],'balance_version':details['balance_version'],'amount':'650','dated':today,'cash_account_id':cash,'notes':'Market visit'}
 submission=ops.call('wasooli_collect',pay,status=201);got=historic_open_collection(database,submission);assert got['amount']==65000 and got['credit']==0;assert ops.call('wasooli_collect',pay,status=201)['replayed']
 d=ops.call('wasooli_customer',params={'account_id':customer});assert d['summary']['outstanding']==15000 and sum(x['amount'] for x in d['history'])==65000
 assert admin.call('unified_delivery',params={'id':old})['lines'][0]['bilty_balance']==0 and admin.call('unified_delivery',params={'id':new})['lines'][0]['bilty_balance']==15000
 ledger=ops.call('daily_expense');assert ledger['totals']['received']==65000 and ledger['total']==1 and ledger['rows'][0]['amount']==65000
 entry=ops.call('daily_expense_entry',params={'id':ledger['rows'][0]['id']});assert entry['wasooli']['account_id']==customer and sum(x['amount'] for x in entry['allocations'])==65000
 stale={**pay,'request_key':str(uuid.uuid4())};ops.call('wasooli_collect',stale,status=409);assert ops.call('daily_expense')['totals']['received']==65000
 history=admin.call('wasooli_customer',params={'account_id':customer})['history'];payment=next(row for row in history if row['wasooli_collection_id']==got['id']);assert payment['can_correct'] and payment['amount']==65000
 correction={'id':got['id'],'request_key':str(uuid.uuid4()),'amount':'850','reason':'Correcting the Wasooli amount'}
 cash_before=admin.call('ledger',params={'account_id':cash})['closing'];customer_before=admin.call('ledger',params={'account_id':customer})['closing']
 ops.call('edit_wasooli_collection',correction,status=403);admin.call('edit_wasooli_collection',correction,status=201);assert admin.call('edit_wasooli_collection',correction,status=201)['replayed']
 ledger=admin.call('daily_expense',params={'operator_id':munshi});assert ledger['totals']['received']==85000 and ledger['totals']['balance']==85000
 corrected=admin.call('wasooli_customer',params={'account_id':customer});payment=next(row for row in corrected['history'] if row['wasooli_collection_id']==got['id']);assert payment['amount']==85000 and corrected['summary']['outstanding']==0 and corrected['summary']['credit']==5000
 assert admin.call('ledger',params={'account_id':cash})['closing']==cash_before+20000 and admin.call('ledger',params={'account_id':customer})['closing']==customer_before-20000
 correction_down={**correction,'request_key':str(uuid.uuid4()),'amount':'600','reason':'Reducing the Wasooli amount'}
 admin.call('edit_wasooli_collection',correction_down,status=201);ledger=admin.call('daily_expense',params={'operator_id':munshi});assert ledger['totals']['received']==60000
 corrected=admin.call('wasooli_customer',params={'account_id':customer});payment=next(row for row in corrected['history'] if row['wasooli_collection_id']==got['id']);assert payment['amount']==60000 and corrected['summary']['outstanding']==20000
 assert admin.call('ledger',params={'account_id':cash})['closing']==cash_before-5000 and admin.call('ledger',params={'account_id':customer})['closing']==customer_before+5000
 db=sqlite3.connect(database);assert db.execute('SELECT COUNT(*) FROM wasooli_collection_edits WHERE collection_id=?',(got['id'],)).fetchone()[0]==2;assert not db.execute('SELECT voucher_id FROM voucher_lines GROUP BY voucher_id HAVING SUM(debit)<>SUM(credit)').fetchall();db.close()
 details=admin.call('wasooli_customer',params={'account_id':customer});owner=next(x for x in details['operators'] if x['id']==munshi);pay2={**pay,'request_key':str(uuid.uuid4()),'amount':'200','balance_version':details['balance_version'],'period_token':owner['period_token']};result=admin.call('wasooli_collect',pay2,status=201);assert result['credit']==0 and result['operator_entry_id'] is None
 after=ops.call('wasooli_customer',params={'account_id':customer});assert after['summary']['outstanding']==0 and after['summary']['credit']==0;assert ops.call('daily_expense')['totals']['received']==60000
 assert not next(row for row in admin.call('wasooli_customer',params={'account_id':customer})['history'] if row['wasooli_collection_id']==got['id'])['can_correct']
 admin.call('edit_wasooli_collection',{**correction,'request_key':str(uuid.uuid4()),'amount':'610','reason':'Attempt after a later customer payment'},status=409)
 settled=ops.call('wasooli_customers',params={'search':'Wasooli route customer'});assert settled['total']==0 and not settled['rows']
 period=ops.call('daily_expense');clear={'request_key':str(uuid.uuid4()),'period_id':period['period']['id'],'version':period['version']};admin.call('clear_operator_receivable',clear,status=201)
 stale_period={**pay2,'request_key':str(uuid.uuid4()),'amount':'10','balance_version':after['balance_version']};ops.call('wasooli_collect',stale_period,status=409);assert ops.call('daily_expense')['totals']['received']==0
 closed=admin.call('daily_expense',params={'operator_id':munshi,'period_id':period['period']['id']});assert closed['totals']['received']==60000 and closed['period']['settlement_amount']==60000
 # A Wasooli payment split across deliveries can be corrected on one bilty.
 customer=admin.call('save_customer',{'name':'Wasooli correction customer','group_code':'116','area':'Test Market','mobile':'03001234567'})['id']
 correction_old=delivery('WAS-CORRECT-OLD',500);correction_new=delivery('WAS-CORRECT-NEW',300)
 details=ops.call('wasooli_customer',params={'account_id':customer});payment={'request_key':str(uuid.uuid4()),'account_id':customer,'operator_id':munshi,'period_token':details['operators'][0]['period_token'],'balance_version':details['balance_version'],'amount':'650','dated':today,'cash_account_id':cash}
 submission=ops.call('wasooli_collect',payment,status=201);collected=historic_open_collection(database,submission);doc=admin.call('unified_delivery',params={'id':correction_old});line=doc['lines'][0]
 change={'id':correction_old,'version':doc['version'],'request_key':str(uuid.uuid4()),'dated':doc['header']['dated'],'received_date':today,'receiver':doc['header']['receiver'],'mobile':doc['header']['mobile'],'cnic':doc['header']['cnic'],'remarks':doc['header']['remarks'],'cash_account_id':cash,'items':[{'id':line['delivery_item_id'],'discount':'0','loading':'0','suzuki':'0','bilty_received':'0','bilty_correction':True,'bilty_correction_previous':'500','bilty_correction_amount':'300'}]}
 admin.call('save_unified_delivery',change,status=201)
 details=ops.call('wasooli_customer',params={'account_id':customer});assert details['summary']['outstanding']==35000
 assert sum(x['amount'] for x in details['history'])==45000
 ledger=ops.call('daily_expense');assert ledger['totals']['balance']==45000
 entry=ops.call('daily_expense_entry',params={'id':collected['operator_entry_id']});assert sum(x['amount'] for x in entry['allocations'])==45000
 assert admin.call('unified_delivery',params={'id':correction_new})['lines'][0]['bilty_received']==15000
 db=sqlite3.connect(database);assert not db.execute('SELECT voucher_id FROM voucher_lines GROUP BY voucher_id HAVING SUM(debit)<>SUM(credit)').fetchall();assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok' and not db.execute('PRAGMA foreign_key_check').fetchall();db.close()
 # A later receipt for another customer on the same truck must not invalidate
 # a pending collection. A later receipt for the same bilty must still block it.
 yesterday=(datetime.date.fromisoformat(today)-datetime.timedelta(days=1)).isoformat()
 other=admin.call('save_customer',{'name':'Wasooli other customer','group_code':'116'})['id']
 shipment=admin.call('save_shipment',{'kind':'incoming','dated':yesterday,'station_id':station,'truck':'SHARED-WAS','items':[
  {'account_id':account,'bilty':label,'qty':1,'bilty_amount':'500','godown':'0'} for account,label in [(customer,'WAS-A'),(other,'WAS-B')]]},status=201)
 items=admin.call('shipment',params={'id':shipment['id']})['items']
 shared=admin.call('save_unified_delivery',{'request_key':str(uuid.uuid4()),'dated':yesterday,'received_date':yesterday,'receiver':'Shared truck','items':[
  {'id':item['id'],'discount':'0','loading':'0','suzuki':'0','bilty_received':'0','service_received':'0'} for item in items]},status=201)['id']
 def payment_for(account,day):
  current=admin.call('wasooli_customer',params={'account_id':account})
  return {'account_id':account,'dated':day,'amount':'100','cash_account_id':cash,'request_key':str(uuid.uuid4()),'balance_version':current['balance_version']}
 pending=ops.call('wasooli_collect',{**payment_for(customer,yesterday),'operator_id':munshi,'period_token':details['operators'][0]['period_token']},status=201)
 admin.call('wasooli_collect',payment_for(other,today),status=201)
 receive(admin,munshi,pending)
 invoice=admin.call('unified_delivery',params={'id':shared})
 assert sorted(r['dated'] for r in invoice['receipts'])==[yesterday,today]
 assert all(line['bilty_balance']==40000 for line in invoice['lines'])
 error=admin.call('wasooli_collect',payment_for(other,yesterday),status=422)
 assert 'Bilty WAS-B' in error['error'] and today in error['error']
 assert admin.call('wasooli_customer',params={'account_id':other})['summary']['outstanding']==40000
 # If the second payment is stale, neither customer or voucher can post.
 token=ops.call('daily_expense')['period_token']
 def stage(account):
  return ops.call('wasooli_collect',{**payment_for(account,today),'operator_id':munshi,'period_token':token},status=201)
 first=stage(customer);second=stage(other)
 before_cash=admin.call('ledger',params={'account_id':cash})['closing']
 with sqlite3.connect(database) as db:
  db.execute("UPDATE munshi_submissions SET payload=json_set(payload,'$.balance_version','stale') WHERE id=?",(second['id'],))
 error=receive(admin,munshi,first,status=409)
 assert str(second['id']) in error['error'] and 'Customer balances changed' in error['error']
 assert admin.call('ledger',params={'account_id':cash})['closing']==before_cash
 assert all(line['bilty_balance']==40000 for line in admin.call('unified_delivery',params={'id':shared})['lines'])
 pending_rows=admin.call('munshi_pending',params={'kind':'wasooli'})['rows']
 assert {r['id'] for r in pending_rows}=={first['id'],second['id']}
 current=admin.call('munshi_submission',params={'id':second['id']})
 admin.call('update_munshi_submission',{'id':second['id'],'version':current['version'],'balance_version':payment_for(other,today)['balance_version']})
 assert receive(admin,munshi,first)['received']==20000
 assert admin.call('ledger',params={'account_id':cash})['closing']==before_cash+20000
 assert all(line['bilty_balance']==30000 for line in admin.call('unified_delivery',params={'id':shared})['lines'])
 print('PASS: wasooli route filters, oldest-first payments, one custody entry, history, credit, permissions and idempotent rollback')
if __name__=='__main__':main(check)
