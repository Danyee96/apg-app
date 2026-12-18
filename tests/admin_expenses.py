"""Admin expenses post once and never change munshi custody."""
import datetime,http.cookiejar,json,sqlite3,urllib.error,urllib.parse,urllib.request,uuid
from zoneinfo import ZoneInfo
from integration import main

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
 admin=Client();admin.call('login',{'username':'integration-review','password':password})
 admin.call('save_user',{'username':'admin-expense-ops','full_name':'Expense operator','role':'operations','active':1,'permissions':['deliveries.create'],'password':'Admin-expense-only-2026'},status=201);ops=Client();ops.call('login',{'username':'admin-expense-ops','password':'Admin-expense-only-2026'})
 data=admin.call('admin_expenses');cash=data['cash_accounts'][0]['id'];expense=data['expense_accounts'][0]['id'];today=datetime.datetime.now(ZoneInfo('Asia/Karachi')).date().isoformat()
 ops.call('admin_expenses',status=403);before=ops.call('daily_expense')['totals'];cash_before=admin.call('ledger',params={'account_id':cash})['closing'];expense_before=admin.call('ledger',params={'account_id':expense})['closing']
 deposit={'request_key':str(uuid.uuid4()),'cash_account_id':cash,'amount':'125.50','lender':'Test lender','notes':'Loan fixture'}
 ops.call('save_cashbook_deposit',deposit,status=403);admin.call('save_cashbook_deposit',{**deposit,'amount':'0'},status=422)
 saved_deposit=admin.call('save_cashbook_deposit',deposit,status=201);assert admin.call('save_cashbook_deposit',deposit,status=201)['replayed'];admin.call('save_cashbook_deposit',{**deposit,'amount':'126'},status=409)
 assert admin.call('ledger',params={'account_id':cash})['closing']==cash_before+12550
 assert ops.call('daily_expense')['totals']==before
 ops.call('loan_report',status=403);loan=next(x for x in admin.call('loan_report')['loans'] if x['lender']=='Test lender');assert loan['outstanding']==12550
 repayment={'request_key':str(uuid.uuid4()),'loan_id':loan['id'],'cash_account_id':cash,'amount':'25.50','notes':'Partial return'}
 ops.call('save_loan_repayment',repayment,status=403);admin.call('save_loan_repayment',{**repayment,'amount':'126'},status=422);admin.call('save_loan_repayment',repayment,status=201);assert admin.call('save_loan_repayment',repayment,status=201)['replayed']
 loan=next(x for x in admin.call('loan_report')['loans'] if x['id']==loan['id']);assert loan['outstanding']==10000 and loan['repaid']==2550
 assert admin.call('ledger',params={'account_id':cash})['closing']==cash_before+10000
 cash_before+=10000
 entry={'request_key':str(uuid.uuid4()),'dated':today,'title':'Admin expense fixture','notes':'Office','amount':'125.50','cash_account_id':cash,'expense_account_id':expense}
 ops.call('save_admin_expense',entry,status=403);saved=admin.call('save_admin_expense',entry,status=201);assert admin.call('save_admin_expense',entry,status=201)['replayed'];admin.call('save_admin_expense',{**entry,'amount':'126'},status=409)
 assert ops.call('daily_expense')['totals']==before
 assert admin.call('ledger',params={'account_id':cash})['closing']==cash_before-12550
 assert admin.call('ledger',params={'account_id':expense})['closing']==expense_before+12550
 filtered=admin.call('admin_expenses',params={'search':'Admin expense fixture','from':today,'to':today});assert filtered['amount']==12550 and filtered['rows'][0]['id']==saved['id'] and filtered['rows'][0]['cash_account_id']==cash
 automatic={**entry,'request_key':str(uuid.uuid4()),'title':'Automatic expense date'};del automatic['dated'];auto_saved=admin.call('save_admin_expense',automatic,status=201);auto_row=admin.call('admin_expenses',params={'search':'Automatic expense date'})['rows'][0];assert auto_row['id']==auto_saved['id'] and auto_row['dated']==today and auto_row['created_at']
 category=next(a['group_code'] for a in data['expense_accounts'] if a['id']==expense);category_report=admin.call('admin_expenses',params={'category':category,'search':'Admin expense fixture'});assert category_report['amount']==12550 and category_report['category_totals'][0]['group_code']==category and category_report['category_totals'][0]['amount']==12550
 assert admin.call('admin_expenses',params={'category':'nonexistent','search':'Admin expense fixture'})['total']==0
 accounts=data['cash_accounts'];assert len(accounts)>=2,'Transfer test needs two cash accounts'
 source,destination=accounts[0]['id'],accounts[1]['id'];source_before=admin.call('ledger',params={'account_id':source})['closing'];destination_before=admin.call('ledger',params={'account_id':destination})['closing']
 transfer={'request_key':str(uuid.uuid4()),'cash_account_id':source,'destination_account_id':destination,'amount':'40','notes':'Test transfer'}
 ops.call('save_account_transfer',transfer,status=403);admin.call('save_account_transfer',{**transfer,'destination_account_id':source},status=422);admin.call('save_account_transfer',transfer,status=201);assert admin.call('save_account_transfer',transfer,status=201)['replayed'];admin.call('save_account_transfer',{**transfer,'amount':'41'},status=409)
 assert admin.call('ledger',params={'account_id':source})['closing']==source_before-4000
 assert admin.call('ledger',params={'account_id':destination})['closing']==destination_before+4000
 assert admin.call('admin_expenses',params={'search':'Test transfer'})['total']==0
 for account in ['5-PROFIT-GOD','5-PROFIT-SUZ']:
  assert any(a['id']==account for a in admin.call('admin_expenses')['expense_accounts'])
  prior=admin.call('ledger',params={'account_id':cash})['closing'];withdrawal={**entry,'request_key':str(uuid.uuid4()),'title':'Profit withdrawal','expense_account_id':account,'amount':'10'};admin.call('save_admin_expense',withdrawal,status=201);assert admin.call('ledger',params={'account_id':cash})['closing']==prior-1000
 report=admin.call('financial_report',params={'report':'profit','from':today,'to':today});assert all(any(a['id']==account and int(a['amount'])==1000 for a in report['expenses']) for account in ['5-PROFIT-GOD','5-PROFIT-SUZ'])
 db=sqlite3.connect(database);assert db.execute('SELECT COUNT(*) FROM admin_expenses WHERE request_key=?',(entry['request_key'],)).fetchone()[0]==1;assert not db.execute('SELECT voucher_id FROM voucher_lines GROUP BY voucher_id HAVING SUM(debit)<>SUM(credit)').fetchall();assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok';db.close();print('Admin expense posts once to selected accounts without changing munshi custody.')
if __name__=='__main__':main(check)
