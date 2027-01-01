"""Exercise booking, advance, dispatch and Cash Book through the HTTP API."""
import datetime
import http.cookiejar
import json
import os
import pathlib
import subprocess
import sys
import sqlite3
import urllib.error
import urllib.parse
import urllib.request
import uuid
from zoneinfo import ZoneInfo

from integration import main


def check(base, database, password):
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    token = ''

    def call(action, data=None, expected=200, **params):
        url = base + urllib.parse.urlencode({'action': action, **params})
        request = urllib.request.Request(url, data=None if data is None else json.dumps(data).encode(),
                                         headers={'Content-Type': 'application/json', 'X-CSRF-Token': token})
        try:
            with opener.open(request) as result:
                assert result.status == expected, action
                return json.load(result)
        except urllib.error.HTTPError as error:
            body = json.load(error)
            assert error.code == expected, (action, error.code, body)
            return body

    token = call('session')['csrf']
    call('login', {'username': 'integration-review', 'password': password})
    workspace = call('booking_workspace')
    active = [s['id'] for s in workspace['stations'] if s['status'] == 'A']
    station = active[0]
    dated = datetime.datetime.now(ZoneInfo('Asia/Karachi')).date().isoformat()
    cash = workspace['cash_accounts'][0]['id']

    def balance():
        return call('ledger', account_id=cash, to=dated)['closing']

    def booking_account_balance(account_id):
        with sqlite3.connect(database) as db:
            return db.execute(
                'SELECT COALESCE(SUM(debit-credit),0) FROM voucher_lines WHERE account_id=?',
                (account_id,),
            ).fetchone()[0]

    original_receivable = booking_account_balance('1-BKG-001')
    original_advance = booking_account_balance('2-204-BKG')
    def booking_reports():
        labour = call('daily_labour_expense', dated=dated)
        profit = call('financial_report', report='profit', to=dated, **{'from': dated})
        return labour, profit['booking_settlements']

    initial_labour, initial_profit = booking_reports()
    original = balance()
    payload = {'dated': dated, 'station_id': station, 'bilty': 'BK-HTTP-1', 'sender': 'Test sender',
               'receiver': 'Test receiver', 'qty': 5, 'detail': 'Boxes', 'expense': '100',
               'freight': '1000', 'labour': '40', 'godown': '60', 'advance': '25',
               'cash_account_id': cash, 'request_key': str(uuid.uuid4())}
    booking = call('booking_goods_save', payload)
    assert call('booking_goods_save', payload)['replayed']
    assert balance() == original - 7500
    assert booking_reports() == (initial_labour, initial_profit)
    cash_rows = call('ledger', account_id=cash, to=dated, **{'from': dated})['rows']
    movements = [row for row in cash_rows if f"BK-{booking['id']} · {payload['bilty']}" in row['memo']]
    assert sorted((row['kind'], row['debit'], row['credit']) for row in movements) == [
        ('PV', 0, 10000), ('RV', 2500, 0)
    ]
    for row in movements:
        detail = call('cash_book_entry', source='New app', account_id=cash, row_id=row['row_id'])['booking']
        assert detail['id'] == booking['id'] and detail['bilty'] == payload['bilty']
        assert detail['qty'] == 5 and detail['detail'] == 'Boxes'
        assert detail['expense'] == 10000 and detail['advance'] == 2500
    workspace = call('booking_workspace', search=payload['bilty'], station_id=station)
    assert [row['id'] for row in workspace['rows']] == [booking['id']]
    assert next(row for row in workspace['station_totals'] if row['id'] == station)['qty'] == 5
    dispatch = {'dated': dated, 'station_id': station, 'truck': 'TEST-1', 'driver': 'Test driver',
                'items': [booking['id']], 'cash_account_id': cash, 'request_key': str(uuid.uuid4())}
    if len(active) > 1:
        call('booking_review', {**dispatch, 'station_id': active[1]}, expected=409)
    review = call('booking_review', dispatch)
    assert review['totals']['freight_remaining'] == 97500
    assert review['totals']['commission'] == 15000
    assert review['totals']['driver_total'] == 85000
    assert review['totals']['driver_net'] == 32500
    dispatch['review_version'] = review['version']
    dispatch['cash_received'] = '125'
    saved = call('booking_dispatch_save', dispatch)
    assert call('booking_dispatch_save', dispatch)['replayed']
    call('booking_dispatch_save', {**dispatch, 'request_key': str(uuid.uuid4())}, expected=409)
    labour, profit = booking_reports()
    assert labour['booking_labour'] == initial_labour['booking_labour'] + 4000
    assert labour['booking_trips'] == initial_labour['booking_trips'] + 1
    assert labour['total'] == initial_labour['total'] + 4000
    assert profit == {key: initial_profit[key] + amount for key, amount in
                      {'commission': 15000, 'labour': 4000, 'godown': 6000}.items()}
    assert balance() == original + 5000
    assert not call('booking_pending', station_id=station, dated=dated)['rows']
    details = call('booking_dispatch_detail', id=saved['id'])
    assert details['rows'][0]['id'] == booking['id']
    assert details['totals'] == review['totals']
    assert details['header']['outstanding'] == 20000
    ledger = call('booking_ledger', search='Test driver', status='outstanding')
    assert ledger['summary']['outstanding'] == 20000
    receipt = {'id': saved['id'], 'dated': dated, 'cash_account_id': cash,
               'amount': '200.01', 'request_key': str(uuid.uuid4())}
    call('booking_driver_receive', receipt, expected=409)
    receipt['amount'] = '200'
    assert call('booking_driver_receive', receipt)['outstanding'] == 0
    assert call('booking_driver_receive', receipt)['replayed']
    assert balance() == original + 25000
    assert not call('booking_ledger', search='Test driver', status='outstanding')['rows']
    details = call('booking_dispatch_detail', id=saved['id'])
    assert [r['amount'] for r in details['receipts']] == [20000, 12500]
    assert booking_account_balance('1-BKG-001') == original_receivable
    assert booking_account_balance('2-204-BKG') == original_advance
    # The fixture resets users, so historical pending collections may reuse the new operator ID.
    with sqlite3.connect(database) as db:
        db.execute("DELETE FROM cash_collection_submissions WHERE status='pending'")
    operator_password = 'Test-booking-password-0987'
    operator = call('save_user', {'username': 'booking-munshi', 'full_name': 'Booking Munshi',
                                  'role': 'operations', 'permissions': ['booking.view', 'booking.create'],
                                  'active': 1, 'password': operator_password}, expected=201)['id']
    admin_opener, admin_token = opener, token
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    token = call('session')['csrf']
    call('login', {'username': 'booking-munshi', 'password': operator_password})
    discarded = call('booking_goods_save', {**payload, 'bilty': 'BK-DISCARD',
                                             'request_key': str(uuid.uuid4())})
    pending = call('booking_goods_save', {**payload, 'bilty': 'BK-HTTP-2', 'advance': '800',
                                          'request_key': str(uuid.uuid4())})
    assert pending['pending']
    operator_opener, operator_token = opener, token
    opener, token = admin_opener, admin_token
    def preview():
        return call('munshi_settlement_preview', operator_id=operator)

    def settle():
        request = {'operator_id': operator, 'version': preview()['version'],
                   'request_key': str(uuid.uuid4())}
        result = call('receive_munshi_cash', request, expected=201)
        assert call('receive_munshi_cash', request, expected=201)['replayed']
        return result

    assert not any(row['kind'].startswith('booking_') for row in call('approvals')['rows'])
    call('approve_munshi_submission', {'id': pending['id']}, expected=409)
    copy = call('munshi_submission', id=discarded['id'])
    call('discard_munshi_submission', {'id': copy['id'], 'version': copy['version']})
    entry = call('munshi_submission', id=pending['id'])
    call('update_munshi_submission', {'id': entry['id'], 'version': entry['version'], 'detail': 'Edited boxes'})
    pending_row = preview()['rows'][0]
    assert pending_row['balance'] == 70000
    assert len(pending_row['bookings']) == 1 and pending_row['bookings'][0]['paid'] == 10000
    assert balance() == original + 25000
    assert settle()['received'] == 70000
    assert not preview()['rows']
    prepaid = call('booking_workspace', search='BK-HTTP-2')['rows'][0]
    assert prepaid['detail'] == 'Edited boxes'
    assert not call('booking_workspace', search='BK-DISCARD')['rows']
    opener, token = operator_opener, operator_token
    with sqlite3.connect(database) as db:
        expense_entry = db.execute(
            "SELECT e.id FROM operator_cash_entries e JOIN booking_goods b ON b.expense_voucher_id=e.voucher_id "
            "WHERE b.id=? AND e.operator_id=? AND e.kind='expense' AND e.amount=10000",
            (prepaid['id'], operator)).fetchone()[0]
    dispatch.update(items=[prepaid['id']], cash_received='0', request_key=str(uuid.uuid4()))
    review = call('booking_review', dispatch)
    assert review['totals']['driver_net'] == -45000
    pending_dispatch=call('booking_dispatch_save', {**dispatch, 'review_version': review['version']})
    assert pending_dispatch['pending']
    opener, token = admin_opener, admin_token
    assert preview()['rows'][0]['balance'] == -45000
    assert settle()['payable'] == 45000
    assert balance() == original + 50000
    assert not call('daily_expense_entry', id=expense_entry)['entry']['can_edit']
    call('edit_daily_expense', {'id': expense_entry, 'request_key': str(uuid.uuid4())}, expected=409)
    unpaid = call('booking_goods_save', {**payload, 'bilty': 'BK-HTTP-3', 'expense': '0', 'advance': '0',
                                         'request_key': str(uuid.uuid4())})
    dispatch.update(items=[unpaid['id']], cash_received='0', request_key=str(uuid.uuid4()))
    review = call('booking_review', dispatch)
    funded_balance = balance()
    saved_unpaid = call('booking_dispatch_save', {**dispatch, 'review_version': review['version']})
    assert saved_unpaid['outstanding'] == 25000
    assert balance() == funded_balance
    opener, token = operator_opener, operator_token
    pending_receipt = call('booking_driver_receive', {'id':saved_unpaid['id'],'request_key':str(uuid.uuid4()),'dated':dated,'amount':'100','cash_account_id':cash})
    assert pending_receipt['pending']
    opener, token = admin_opener, admin_token
    assert balance() == funded_balance
    entry = call('munshi_submission', id=pending_receipt['id'])
    call('update_munshi_submission', {'id': entry['id'], 'version': entry['version'], 'amount': '150'})
    assert settle()['received'] == 15000
    assert call('booking_dispatch_detail', id=saved_unpaid['id'])['header']['outstanding'] == 10000
    assert balance() == funded_balance + 15000
    full = {**payload, 'bilty': 'BK-HTTP-FULL', 'advance': '1200',
            'request_key': str(uuid.uuid4())}
    call('booking_goods_save', {**full, 'advance': '1200.01'}, expected=422)
    before_full = balance()
    booked_full = call('booking_goods_save', full)
    assert call('booking_goods_save', full)['replayed']
    assert balance() == before_full + 110000
    dispatch.update(items=[booked_full['id']], cash_received='0', request_key=str(uuid.uuid4()))
    review = call('booking_review', dispatch)
    assert review['totals']['driver_net'] == -85000
    call('booking_dispatch_save', {**dispatch, 'review_version': review['version']})
    assert balance() == before_full + 25000
    print('PASS: booking expense, advance, station filtering, commission, Cash Book, partial and unpaid dispatches, later receipts, and replay')


def browser_check(base, database, password):
    subprocess.run(['node', str(pathlib.Path(__file__).with_name('booking_workflow_browser.mjs'))],
                   env=dict(os.environ, APG_TEST_URL=base.split('/api.php?')[0], APG_TEST_PASSWORD=password),
                   check=True)


if __name__ == '__main__':
    main(browser_check if '--browser' in sys.argv else check)
