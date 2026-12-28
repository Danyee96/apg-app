"""Support pre-settlement custody records in disposable legacy correction tests."""
import json, os, pathlib, subprocess, uuid


def historic_open_collection(database, submission):
    # Older installations could have a posted payment in an open custody period.
    # Seed this historical state directly, without enabling a web approval route.
    assert database.parent.name.startswith('apg-integration-')
    script = """
    foreach(['bootstrap','access','delivery_cash','delivery_create','delivery_unified','wasooli','customer_ledger'] as $file)require $file.'.php';
    $admin=one("SELECT * FROM users WHERE username='integration-review'");
    $_SESSION=['username'=>$admin['username'],'user_id'=>$admin['id']];
    echo json_encode(transaction(fn()=>munshi_approve(['id'=>(int)$argv[1]],$admin,true)));
    """
    return json.loads(subprocess.check_output(['php','-r',script,str(submission['id'])],
        env=dict(os.environ,APG_STORAGE=str(database.parent)),cwd=pathlib.Path(__file__).resolve().parents[1]))


def receive(admin, owner, submission, status=201):
    args={'operator_id':owner}
    preview=admin.call('munshi_settlement_preview',params=args)
    assert any(entry['id']==submission['id'] for entry in preview['rows'][0]['wasooli'])
    request={**args,'version':preview['version'],'request_key':str(uuid.uuid4())}
    result=admin.call('receive_munshi_cash',request,status=status)
    if status!=201:
        return result
    assert admin.call('receive_munshi_cash',request,status=201)['replayed']
    return result
