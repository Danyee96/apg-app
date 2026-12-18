"""New and edited shipment advances must not create cash vouchers."""
import datetime,http.cookiejar,json,sqlite3,urllib.parse,urllib.request
from zoneinfo import ZoneInfo
from integration import main

def check(base,database,password):
 op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()));token=''
 def call(action,data=None,**params):
  req=urllib.request.Request(base+urllib.parse.urlencode({'action':action,**params}),data=json.dumps(data).encode() if data is not None else None,headers={'Content-Type':'application/json','X-CSRF-Token':token})
  with op.open(req) as r:return json.load(r)
 token=call('session')['csrf'];call('login',{'username':'integration-review','password':password});look=call('lookups');station=next(s['id'] for s in look['stations'] if s['status']=='A');customer=next(a['id'] for a in look['accounts'] if a['customer'] and a['status']=='A');today=datetime.datetime.now(ZoneInfo('Asia/Karachi')).date().isoformat();cash='1-101-001'
 before=call('ledger',account_id=cash,source='new',**{'from':today,'to':today});data={'kind':'incoming','dated':today,'station_id':station,'truck':'ADVANCE-TEST','items':[{'account_id':customer,'bilty':'ADV-TEST','qty':1,'bilty_amount':'100','godown':'0','advance':'50','service_advance':'20'}]};created=call('save_shipment',data);shipment=call('shipment',id=created['id']);assert int(shipment['items'][0]['advance'])==5000 and int(shipment['items'][0]['service_advance'])==2000
 after=call('ledger',account_id=cash,source='new',**{'from':today,'to':today});assert (after['debit'],after['credit'],after['closing'])==(before['debit'],before['credit'],before['closing']);db=sqlite3.connect(database);assert not db.execute('SELECT 1 FROM vouchers WHERE memo LIKE ?',('%'+created['reference']+'%',)).fetchall();print('PASS: incoming advances stay on shipment and do not create cash vouchers')
main(check)
