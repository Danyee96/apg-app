"""Customer overpayments should become credit without a second cash receipt."""
import datetime, http.cookiejar, json, urllib.error, urllib.parse, urllib.request, uuid
from zoneinfo import ZoneInfo
from integration import main

def check(base, database, password):
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    token = ''
    def call(action, data=None, **params):
        request = urllib.request.Request(base + urllib.parse.urlencode({'action': action, **params}), data=json.dumps(data).encode() if data is not None else None, headers={'Content-Type': 'application/json', 'X-CSRF-Token': token})
        try:
            with opener.open(request) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            raise AssertionError((action, error.code, json.load(error))) from error
    token = call('session')['csrf']
    call('login', {'username': 'integration-review', 'password': password})
    look = call('lookups')
    station = next(row['id'] for row in look['stations'] if row['status'] == 'A')
    cash = look['cash_accounts'][0]['id']
    today = datetime.datetime.now(ZoneInfo('Asia/Karachi')).date().isoformat()
    customer = call('save_customer', {'name': 'New advance test', 'group_code': '116'})['id']
    def deliver(number, amount):
        shipment = call('save_shipment', {'kind': 'incoming', 'dated': today, 'station_id': station, 'truck': 'ADVANCE TEST', 'items': [{'account_id': customer, 'bilty': number, 'qty': 1, 'bilty_amount': str(amount)}]})
        item = call('shipment', id=shipment['id'])['items'][0]['id']
        return call('save_unified_delivery', {'request_key': str(uuid.uuid4()), 'dated': today, 'receiver': 'Test', 'items': [{'id': item, 'discount': '0', 'loading': '0', 'suzuki': '0', 'bilty_received': '0', 'service_received': '0'}]})['id']
    deliver('ADV-1', 75000)
    before = call('ledger', account_id=cash)['closing']
    details = call('wasooli_customer', account_id=customer)
    payment = {'request_key': str(uuid.uuid4()), 'account_id': customer, 'balance_version': details['balance_version'], 'confirm_credit': True, 'delivery_received': '100000', 'delivery_discount': '0', 'loading_received': '0', 'suzuki_received': '0', 'dated': today, 'cash_account_id': cash}
    saved = call('wasooli_collect', payment)
    assert call('wasooli_collect', payment)['replayed']
    assert call('ledger', account_id=cash)['closing'] == before + 10000000
    assert call('wasooli_customer', account_id=customer)['summary']['credit'] == 2500000
    statement = call('customer_goods_ledger', id=customer)
    assert statement['rows'][0]['credit']==2500000
    assert statement['statement']['closing']==-2500000
    deliver('ADV-2', 10000)
    statement = call('customer_goods_ledger', id=customer)['statement']
    assert statement['closing']==-1500000 and statement['available']==1500000
    credits = [row for row in statement['rows'] if row['credit']]
    assert len(credits)==1 and credits[0]['credit']==10000000 and credits[0]['advance']==2500000
    assert credits[0]['applied']==7500000 and credits[0]['remaining']==1500000

    summary = call('wasooli_customer', account_id=customer)['summary']
    assert summary['outstanding'] == 0 and summary['credit'] == 1500000, summary
    assert call('ledger', account_id=cash)['closing'] == before + 10000000
    details = call('wasooli_customer', account_id=customer)
    assert details['summary']['net_balance'] == -1500000
    assert details['advance_allocations'][0]['amount'] == 1000000
    page = call('wasooli_customers', search='New advance test')
    assert page['rows'][0]['advance_credit'] == 1500000
    correction = {'id': saved['id'], 'request_key': str(uuid.uuid4()), 'amount': '80000', 'reason': 'Correct cash count'}
    call('edit_wasooli_collection', correction)
    assert call('edit_wasooli_collection', correction)['replayed']
    corrected = call('wasooli_customer', account_id=customer)
    assert corrected['summary']['advance_credit'] == 0
    assert corrected['summary']['outstanding'] == 500000
    assert call('ledger', account_id=cash)['closing'] == before + 8000000
    assert call('customer_goods_ledger', id=customer)['statement']['closing']==500000
    print('PASS: new Wasooli advance is applied without a duplicate cash receipt')

if __name__ == '__main__':
    main(check)
