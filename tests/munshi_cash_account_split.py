import sys,json,uuid,datetime,urllib.request,urllib.parse,http.cookiejar,sqlite3
from zoneinfo import ZoneInfo
sys.path.insert(0,'tests')
from integration import main

def check(base,database,password):
 class Client:
  def __init__(self):self.op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()));self.token='';self.token=self.call('session')['csrf']
  def call(self,a,data=None,**params):
   req=urllib.request.Request(base+urllib.parse.urlencode({'action':a,**params}),data=json.dumps(data).encode() if data is not None else None,headers={'Content-Type':'application/json','X-CSRF-Token':self.token})
   with self.op.open(req) as r:return json.load(r)
 admin=Client();admin.call('login',{'username':'integration-review','password':password});uid=admin.call('save_user',{'username':'split-munshi','full_name':'Split Munshi','role':'operations','active':1,'permissions':['deliveries.create'],'password':'Split-munshi-2026'})['id'];ops=Client();ops.call('login',{'username':'split-munshi','password':'Split-munshi-2026'});accounts=admin.call('lookups')['cash_accounts'];cash=next(a['id'] for a in accounts if a['id'].startswith('1-101-'));bank=next(a['id'] for a in accounts if 'easypaisa' in a['name'].lower().replace(' ',''));date=datetime.datetime.now(ZoneInfo('Asia/Karachi')).date().isoformat()
 def entry(action,amount,account):
  d=ops.call('daily_expense');return ops.call(action,{'request_key':str(uuid.uuid4()),'period_token':d['period_token'],'dated':date,'amount':str(amount),'title':'Test','cash_account_id':account,'expense_account_id':'5-501-OPS'})
 entry('save_daily_cash_received',1000,cash);entry('save_daily_cash_received',500,bank);entry('save_daily_expense',200,cash);entry('save_daily_expense',50,bank)
 d=ops.call('daily_expense');assert d['totals']['balance']==80000 and d['totals']['cash_received']==100000 and d['totals']['digital_received']==50000 and d['totals']['digital_expenses']==5000 and d['totals']['digital_balance']==45000,d['totals'];assert d['rows'][0]['running_balance']==80000;ad=admin.call('daily_expense',operator_id=uid);assert ad['all_receivable']>=80000;result=admin.call('clear_operator_receivable',{'request_key':str(uuid.uuid4()),'period_id':ad['period']['id'],'version':ad['version']});assert result['amount']==80000;print('PASS: cash vs Easypaisa collections, expenses, balance, running total and clearance')
main(check)
