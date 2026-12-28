"""Wasooli must allocate each received amount and discount to its own balance."""
import datetime,http.cookiejar,json,sqlite3,urllib.error,urllib.parse,urllib.request,uuid
from zoneinfo import ZoneInfo
from integration import main
from wasooli_fixtures import historic_open_collection

def check(base,database,password):
 class Client:
  def __init__(self):self.op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()));self.token='';self.token=self.call('session')['csrf']
  def call(self,action,data=None,params=None,status=200):
   req=urllib.request.Request(base+urllib.parse.urlencode({'action':action,**(params or {})}),data=json.dumps(data).encode() if data is not None else None,headers={'Content-Type':'application/json','X-CSRF-Token':self.token})
   try:
    with self.op.open(req) as response:
     result=json.load(response);assert response.status==status,(action,result);return result
   except urllib.error.HTTPError as error:
    result=json.load(error);assert error.code==status,(action,error.code,result,status);return result
 admin=Client();admin.call('login',{'username':'integration-review','password':password});look=admin.call('lookups');station=next(x['id'] for x in look['stations'] if x['status']=='A');cash=look['cash_accounts'][0]['id'];today=datetime.datetime.now(ZoneInfo('Asia/Karachi')).date().isoformat()
 owner=admin.call('save_user',{'username':'discount-munshi','full_name':'Discount test','role':'operations','active':1,'permissions':['deliveries.create'],'password':'Discount-only-test-2026'},status=201)['id'];ops=Client();ops.call('login',{'username':'discount-munshi','password':'Discount-only-test-2026'})
 customer=admin.call('save_customer',{'name':'Discount wasooli test','group_code':'116'})['id']
 shipment=admin.call('save_shipment',{'kind':'incoming','dated':today,'station_id':station,'truck':'DISCOUNT','items':[{'account_id':customer,'bilty':'DISCOUNT-1','qty':1,'bilty_amount':'1000','godown':'100','loading':'50'}]},status=201)
 item=admin.call('shipment',params={'id':shipment['id']})['items'][0]['id']
 delivery=admin.call('save_unified_delivery',{'request_key':str(uuid.uuid4()),'dated':today,'receiver':'Test','items':[{'id':item,'discount':'0','loading':'50','suzuki':'80','bilty_received':'0','service_received':'0'}]},status=201)['id']
 details=ops.call('wasooli_customer',params={'account_id':customer});pay={'request_key':str(uuid.uuid4()),'account_id':customer,'operator_id':owner,'period_token':details['operators'][0]['period_token'],'balance_version':details['balance_version'],'delivery_received':'600','delivery_discount':'100','loading_received':'20','loading_discount':'10','suzuki_received':'30','suzuki_discount':'20','dated':today,'cash_account_id':cash}
 before=admin.call('ledger',params={'account_id':cash})['closing']
 pending=ops.call('wasooli_collect',pay,status=201);assert pending['pending'] and pending['amount']==65000;assert ops.call('wasooli_collect',pay,status=201)['replayed']
 duplicate=ops.call('wasooli_collect',{**pay,'request_key':str(uuid.uuid4())},status=201);assert duplicate['id']==pending['id'] and duplicate['replayed']
 ops.call('wasooli_collect',{**pay,'request_key':str(uuid.uuid4()),'delivery_received':'500'},status=409)
 admin.call('wasooli_collect',{**pay,'request_key':str(uuid.uuid4())},status=409)
 assert ops.call('wasooli_selected',{'ids':[customer]})['rows'][0]['pending_collections']==1
 assert 'revision' in ops.call('workspace_changes',params={'scope':'wasooli'})
 # Older clients created multiple pending copies with different request keys.
 with sqlite3.connect(database) as dupdb:
  legacy_ids=[]
  for i in range(2):
   repeated={**pay,'request_key':str(uuid.uuid4())}
   legacy_ids.append(dupdb.execute("INSERT INTO munshi_submissions(kind,submitted_by,submitted_name,request_key,request_hash,payload,amount) VALUES('wasooli',?,?,?,?,?,?)",(owner,'discount-munshi',repeated['request_key'],'legacy-pending',json.dumps(repeated),65000)).lastrowid)
 copies=[row for row in admin.call('munshi_pending',params={'kind':'wasooli'})['rows'] if row['id'] in legacy_ids and row['kind']=='wasooli']
 assert len(copies)==2 and all(row['duplicate_of']==pending['id'] and row['duplicate_status']=='pending' for row in copies)
 admin.call('approve_munshi_submission',{'id':copies[0]['id'],'version':copies[0]['version']},status=409)
 assert admin.call('discard_duplicate_wasooli',{'entries':[{'id':row['id'],'version':row['version']} for row in copies]})['discarded']==2
 assert admin.call('ledger',params={'account_id':cash})['closing']==before


 assert ops.call('daily_expense')['totals']['received']==0
 assert ops.call('wasooli_customer',params={'account_id':customer})['summary']['outstanding']==123000
 assert admin.call('ledger',params={'account_id':cash})['closing']==before
 assert not any(row['kind']=='wasooli' for row in admin.call('approvals')['rows'])
 ops.call('approve_munshi_submission',{'id':pending['id']},status=403)
 ops.call('approvals',status=403)
 review=admin.call('munshi_submission',params={'id':pending['id']})
 assert review['payload']['delivery_received']=='600'
 approval={'id':pending['id'],'balance_version':details['balance_version'],'delivery_received':'550'}
 admin.call('update_munshi_submission',{**approval,'version':review['version'],'loading_discount':'999'},status=422)
 assert ops.call('daily_expense')['totals']['received']==0
 assert admin.call('ledger',params={'account_id':cash})['closing']==before
 update=admin.call('update_munshi_submission',{**approval,'version':review['version']})
 assert update['pending'] and update['amount']==60000
 assert admin.call('ledger',params={'account_id':cash})['closing']==before
 assert ops.call('daily_expense')['totals']['received']==0
 admin.call('update_munshi_submission',{**approval,'version':review['version']},status=409)
 updated=admin.call('munshi_submission',params={'id':pending['id']})
 approval={'id':pending['id'],'version':updated['version']}
 admin.call('approve_munshi_submission',approval,status=409);result=historic_open_collection(database,pending);assert result['amount']==60000 and result['discount']==13000 and result['credit']==0
 assert ops.call('wasooli_collect',pay,status=201)['replayed']
 assert admin.call('ledger',params={'account_id':cash})['closing']==before+60000
 # A duplicate created by older clients references the approved collection.
 with sqlite3.connect(database) as dupdb:
  stored=json.loads(dupdb.execute('SELECT payload FROM munshi_submissions WHERE id=?',(pending['id'],)).fetchone()[0])
  stored['request_key']=str(uuid.uuid4())
  duplicate_id=dupdb.execute("INSERT INTO munshi_submissions(kind,submitted_by,submitted_name,request_key,request_hash,payload,amount) VALUES('wasooli',?,?,?,?,?,?)",(owner,'discount-munshi',stored['request_key'],'legacy-duplicate',json.dumps(stored),60000)).lastrowid
 duplicate=next(row for row in admin.call('munshi_pending',params={'kind':'wasooli'})['rows'] if row['id']==duplicate_id and row['kind']=='wasooli')
 assert duplicate['duplicate_of']==pending['id']
 ops.call('discard_duplicate_wasooli',{'entries':[{'id':duplicate_id,'version':duplicate['version']}]},status=403)
 admin.call('approve_munshi_submission',{'id':duplicate_id,'version':duplicate['version']},status=409)
 assert admin.call('discard_duplicate_wasooli',{'entries':[{'id':duplicate_id,'version':duplicate['version']}]})['discarded']==1
 assert admin.call('ledger',params={'account_id':cash})['closing']==before+60000

 assert not admin.call('munshi_pending',params={'kind':'wasooli'})['rows']
 after=ops.call('wasooli_customer',params={'account_id':customer});assert after['summary']['bilty_balance']==45000 and after['summary']['loading_balance']==2000 and after['summary']['suzuki_balance']==3000;assert sum(x['amount'] for x in after['discount_history'])==13000
 assert ops.call('daily_expense')['totals']['received']==60000
 ledger=ops.call('daily_expense')
 expense={'request_key':str(uuid.uuid4()),'operator_id':owner,'period_token':ledger['period_token'],'title':'Tea','amount':'25','dated':today,'cash_account_id':cash,'expense_account_id':'5-501-OPS'}
 # Seed a submission from the former expense queue to exercise compatibility.
 def legacy_expense(payload, amount):
  with sqlite3.connect(database) as db:
   return db.execute("INSERT INTO munshi_submissions(kind,submitted_by,submitted_name,request_key,request_hash,payload,amount) VALUES('expense',?,?,?,?,?,?)",(owner,'discount-munshi',payload['request_key'],'legacy-test',json.dumps(payload),amount)).lastrowid
 pending_expense={'id':legacy_expense(expense,2500),'pending':True}
 assert pending_expense['pending'] and ops.call('daily_expense')['totals']['expenses']==0
 admin.call('clear_operator_receivable',{'request_key':str(uuid.uuid4()),'period_id':ledger['period']['id'],'version':ledger['version']},status=409)
 expense_review=admin.call('munshi_submission',params={'id':pending_expense['id']})
 admin.call('update_munshi_submission',{'id':pending_expense['id'],'version':expense_review['version'],'amount':'30'})
 assert ops.call('daily_expense')['totals']['expenses']==0
 admin.call('approve_munshi_submission',{'id':pending_expense['id']},status=201)
 assert ops.call('daily_expense')['totals']['expenses']==3000
 assert admin.call('ledger',params={'account_id':cash})['closing']==before+57000
 current=ops.call('wasooli_customer',params={'account_id':customer})
 credit_pay={**pay,'request_key':str(uuid.uuid4()),'balance_version':current['balance_version'],'period_token':current['operators'][0]['period_token'],'delivery_received':'400','delivery_discount':'0','loading_received':'0','loading_discount':'0','suzuki_received':'0','suzuki_discount':'0'}
 credit_submission=ops.call('wasooli_collect',credit_pay,status=201)
 credit_approval={'id':credit_submission['id'],'balance_version':current['balance_version'],'delivery_received':'600'}
 credit_approval['version']=admin.call('munshi_submission',params={'id':credit_submission['id']})['version']
 admin.call('update_munshi_submission',credit_approval,status=422)
 assert admin.call('ledger',params={'account_id':cash})['closing']==before+57000
 admin.call('update_munshi_submission',{**credit_approval,'confirm_credit':True})
 assert admin.call('munshi_settlement_preview')['received']==117000
 assert ops.call('wasooli_customer',params={'account_id':customer})['summary']['advance_credit']==0
 assert admin.call('ledger',params={'account_id':cash})['closing']==before+57000
 # Pending expense correction and cash receipt are settled together without a second cash-book receipt.
 ledger=ops.call('daily_expense')
 expense={**expense,'request_key':str(uuid.uuid4()),'period_token':ledger['period_token'],'amount':'20'}
 pending_expense={'id':legacy_expense(expense,2000)}
 preview=admin.call('munshi_settlement_preview')
 assert preview['received']==115000 and preview['payable']==0
 request={'request_key':str(uuid.uuid4()),'version':preview['version']}
 review=admin.call('munshi_submission',params={'id':pending_expense['id']})
 admin.call('update_munshi_submission',{'id':pending_expense['id'],'version':review['version'],'amount':'25'})
 admin.call('receive_munshi_cash',request,status=409)
 assert admin.call('ledger',params={'account_id':cash})['closing']==before+57000
 preview=admin.call('munshi_settlement_preview')
 request={'request_key':str(uuid.uuid4()),'version':preview['version']}
 settled=admin.call('receive_munshi_cash',request,status=201)
 assert ops.call('wasooli_customer',params={'account_id':customer})['summary']['advance_credit']==15000
 admin.call('update_munshi_submission',{**credit_approval,'confirm_credit':True},status=409)
 assert settled['received']==114500 and admin.call('receive_munshi_cash',request,status=201)['replayed']
 assert ops.call('daily_expense')['totals']['balance']==0
 assert admin.call('ledger',params={'account_id':cash})['closing']==before+114500

 db=sqlite3.connect(database);assert db.execute('SELECT COUNT(*) FROM wasooli_discounts').fetchone()[0]>=1;assert not db.execute('SELECT voucher_id FROM voucher_lines GROUP BY voucher_id HAVING SUM(debit)<>SUM(credit)').fetchall()
 assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok';db.close();print('Wasooli discount reduces eligible bilty debt, records journal once and leaves cash collection separate.')
if __name__=='__main__':main(check)
