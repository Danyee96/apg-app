"""Profit report reconciles its sources on a disposable database."""
import http.cookiejar,json,sqlite3,urllib.error,urllib.parse,urllib.request
from integration import main

def check(base,database,password):
 class Client:
  def __init__(self):
   self.op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()));self.token='';self.token=self.call('session')['csrf']
  def call(self,action,data=None,params=None,status=200):
   req=urllib.request.Request(base+urllib.parse.urlencode({'action':action,**(params or {})}),data=json.dumps(data).encode() if data is not None else None,headers={'Content-Type':'application/json','X-CSRF-Token':self.token})
   try:
    with self.op.open(req) as r:result=json.load(r);assert r.status==status;return result
   except urllib.error.HTTPError as e:
    result=json.load(e);assert e.code==status,(e.code,result,status);return result
 admin=Client();admin.call('login',{'username':'integration-review','password':password})
 params={'report':'profit','from':'2041-02-01','to':'2041-02-28'};db=sqlite3.connect(database)
 accounts={g:db.execute('SELECT id FROM accounts WHERE group_code=? ORDER BY id LIMIT 1',(g,)).fetchone()[0] for g in ['301','304','401','501','503','505']}
 cash=db.execute("SELECT id FROM accounts WHERE id LIKE '1-101-%' LIMIT 1").fetchone()[0]
 db.execute("INSERT INTO shipments(kind,reference,dated,truck_amount,labour_bonus,munshi_bonus) VALUES('incoming','TEST-PNL','2041-02-10',20000,3000,2000)");shipment=db.execute('SELECT last_insert_rowid()').fetchone()[0]
 db.executemany('INSERT INTO items(shipment_id,bilty,bilty_amount,godown,advance,qty) VALUES(?,?,?,?,?,?)',[(shipment,'A',100000,10000,5000,1),(shipment,'B',50000,5000,0,1)])
 db.execute("INSERT INTO shipments(kind,reference,dated,commission) VALUES('booking','TEST-PNL-B','2041-02-11',12000)");booking=db.execute('SELECT last_insert_rowid()').fetchone()[0]
 db.execute("INSERT INTO items(shipment_id,bilty,bilty_amount) VALUES(?,'B',30000)",(booking,))
 db.execute("INSERT INTO deliveries(reference,dated,receiver) VALUES('PNL-DELIVERY','2041-02-10','Test')");delivery=db.execute('SELECT last_insert_rowid()').fetchone()[0]
 item=db.execute('SELECT id FROM items WHERE shipment_id=? ORDER BY id LIMIT 1',(shipment,)).fetchone()[0];customer=db.execute('SELECT id FROM accounts WHERE customer=1 LIMIT 1').fetchone()[0]
 db.execute('INSERT INTO delivery_items(delivery_id,item_id,discount) VALUES(?,?,1600)',(delivery,item));line=db.execute('SELECT last_insert_rowid()').fetchone()[0]
 db.execute("INSERT INTO delivery_cash_lines(delivery_item_id,delivery_id,account_id,bilty,bilty_due,service_due) VALUES(?,?,?,'A',0,10000)",(line,delivery,customer))
 db.execute("INSERT INTO delivery_cash_receipts(delivery_id,request_key,dated,created_by,request_hash) VALUES(?,'PNL-RECEIPT','2041-02-15','fixture','fixture')",(delivery,));receipt=db.execute('SELECT last_insert_rowid()').fetchone()[0]
 db.execute('INSERT INTO delivery_cash_receipt_lines(receipt_id,delivery_item_id,bilty_received,service_received,loading_received,suzuki_received) VALUES(?,?,0,9000,2500,6500)',(receipt,line))
 actor=db.execute('SELECT id FROM users LIMIT 1').fetchone()[0]
 db.execute("INSERT INTO wasooli_collections(request_key,request_hash,account_id,operator_id,actor_id,dated,amount,cash_account_id) VALUES('PNL-WASOOLI','fixture',?,?,?,'2041-03-02',100,?)",(customer,actor,actor,cash));collection=db.execute('SELECT last_insert_rowid()').fetchone()[0]
 db.execute('INSERT INTO wasooli_discounts(collection_id,delivery_item_id,amount) VALUES(?,?,600)',(collection,line))
 db.execute("INSERT INTO historical_ledger(source_rowid,account_id,dated,debit,credit) VALUES((SELECT COALESCE(MAX(source_rowid),0)+1 FROM historical_ledger),?,'2041-02-10',0,8000)",(accounts['301'],))
 db.execute("INSERT INTO shipments(kind,reference,dated) VALUES('incoming','OPENING-TEST','2041-02-11')");opening=db.execute('SELECT last_insert_rowid()').fetchone()[0];db.execute("INSERT INTO items(shipment_id,bilty,bilty_amount) VALUES(?,'O',999999)",(opening,))
 for n,(account,debit,credit) in enumerate([(accounts['301'],0,7000),(accounts['304'],0,1100),(accounts['401'],1800,0),(accounts['501'],2400,0),(accounts['503'],1300,0),(accounts['505'],900,0)]):
  db.execute("INSERT INTO vouchers(reference,kind,dated,memo) VALUES(?,'JV','2041-02-12','profit fixture')",('PNL-TEST-'+str(n),));voucher=db.execute('SELECT last_insert_rowid()').fetchone()[0]
  db.execute('INSERT INTO voucher_lines(voucher_id,account_id,debit,credit) VALUES(?,?,?,?)',(voucher,account,debit,credit));db.execute('INSERT INTO voucher_lines(voucher_id,account_id,debit,credit) VALUES(?,?,?,?)',(voucher,cash,credit,debit))
 db.commit();db.close()
 d=admin.call('financial_report',params=params);assert d['shah_g']==200;assert d['income']=={'truck':20000,'godown':15000,'labour_bonus_addback':0,'booking_commission':12000,'booking_bilty':30000},d['income']
 ex={x['id']:int(x['amount']) for x in d['expenses']};inc={x['id']:x for x in d['income_accounts']}
 for g,value in [('401',1800),('501',2400),('503',1300),('505',900)]:assert ex[accounts[g]]==value,(g,ex[accounts[g]])
 assert int(inc[accounts['301']]['posted'])==7000 and int(inc[accounts['301']]['original'])==8000 and int(inc[accounts['304']]['posted'])==1100
 assert d['historical_income_count']==1 and d['historical_shipment_count']==0
 assert int(d['loading_received'])==2500 and int(d['suzuki_received'])==6500 and int(d['delivery_discount_current'])==1000 and int(d['wasooli_discount'])==0
 assert len(ex)==sqlite3.connect(database).execute("SELECT count(*) FROM accounts WHERE id LIKE '4-%' OR id LIKE '5-%'").fetchone()[0]
 empty=admin.call('financial_report',params={**params,'from':'2041-03-01','to':'2041-03-31'});assert empty['historical_income_count']==0 and empty['historical_shipment_count']==0;assert all(int(x)==0 for x in empty['income'].values());assert all(int(x['amount'])==0 for x in empty['expenses']);assert int(empty['delivery_discount_current'])==0 and int(empty['wasooli_discount'])==600
 admin.call('financial_report',params={**params,'from':'2041-03-01'},status=422)
 anonymous=Client();anonymous.call('financial_report',params=params,status=401)
 print('PASS: income, all cost and expense accounts, date boundaries, opening exclusion, Suzuki separation and report access')
if __name__=='__main__':main(check)
