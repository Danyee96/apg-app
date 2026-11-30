"""Compare the cash-book sources with the recovered backup and new vouchers."""
import datetime,http.cookiejar,json,sqlite3,urllib.parse,urllib.request
from zoneinfo import ZoneInfo
from integration import main

def check(base,database,password):
 jar=http.cookiejar.CookieJar();op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
 def api(action,params=None,data=None,token=None):
  url=base+urllib.parse.urlencode(dict(action=action,**(params or {})))
  headers={'Content-Type':'application/json'}
  if token:headers['X-CSRF-Token']=token
  with op.open(urllib.request.Request(url,data=json.dumps(data).encode() if data is not None else None,headers=headers)) as r:return json.load(r)
 session=api('session');api('login',data={'username':'integration-review','password':password},token=session['csrf'])
 customer=api('save_customer',data={'name':'Cash Book Source Test','group_code':'116'},token=session['csrf'])['id']
 today=datetime.datetime.now(ZoneInfo('Asia/Karachi')).date().isoformat()
 api('save_voucher',data={'kind':'RV','dated':today,'memo':'Source test receipt','lines':[{'account_id':'1-101-001','debit':'12.34'},{'account_id':customer,'credit':'12.34'}]},token=session['csrf'])
 params={'account_id':'1-101-001','from':'2017-10-28','to':today}
 original=api('ledger',dict(params,source='original'));new=api('ledger',dict(params,source='new'));combined=api('ledger',params)
 db=sqlite3.connect(database)
 raw=db.execute("SELECT count(*),CAST(round(sum(coalesce(VDDR,0))*100) AS INTEGER),CAST(round(sum(coalesce(VDCR,0))*100) AS INTEGER) FROM legacy_VRD WHERE VDLCODE='1' AND VDMCODE='101' AND VDWCODE='001' AND VDDATE>=? AND VDDATE<?",('2017-10-28',(datetime.date.fromisoformat(today)+datetime.timedelta(days=1)).isoformat())).fetchone()
 assert (original['total'],original['debit'],original['credit'])==raw,((original['total'],original['debit'],original['credit']),raw)
 assert original['backup_date']=='2026-10-31' and original['source']=='original'
 assert new['source']=='new' and new['total']>=1
 assert new['rows'][0]['memo']=='Source test receipt' and new['rows'][0]['balance']==new['closing']
 assert combined['total']==original['total']+new['total']
 assert combined['debit']==original['debit']+new['debit'] and combined['credit']==original['credit']+new['credit']
 assert all(row['source']=='Original' for row in original['rows']) and all(row['source']=='New app' for row in new['rows'])
 historic=api('cash_book_entry',{'source':'Original','account_id':'1-101-001','row_id':original['rows'][0]['row_id']})
 assert historic['source']=='Original' and historic['entry']['reference']==original['rows'][0]['reference']
 print('PASS: original backup matches raw legacy transactions; new vouchers stay separate')
 db.close()

if __name__=='__main__':main(check)
