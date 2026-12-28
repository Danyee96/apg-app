<?php
declare(strict_types=1);
require __DIR__.'/../bootstrap.php';
require __DIR__.'/../access.php';
require __DIR__.'/../backups.php';
require __DIR__.'/../delivery_cash.php';
require __DIR__.'/../delivery_create.php';
require __DIR__.'/../delivery_unified.php';
require __DIR__.'/../wasooli.php';
require __DIR__.'/../customer_ledger.php';
require __DIR__.'/../temporary_customers.php';
require __DIR__.'/../areas.php';
require __DIR__.'/../booking.php';
header('X-Content-Type-Options: nosniff');
ini_set('session.use_strict_mode','1');session_name('APGSESSION');session_set_cookie_params(['httponly'=>true,'samesite'=>'Strict','secure'=>!empty($_SERVER['HTTPS'])&&$_SERVER['HTTPS']!=='off','path'=>'/']);session_start();
$_SESSION['csrf']??=bin2hex(random_bytes(24));
try {
 $action=$_GET['action']??'session';$method=$_SERVER['REQUEST_METHOD'];
 $workspaceLock=workspace_lock($action==='backup_restore');
 if($action==='scheduled_backup'){if($method!=='POST')fail('Method not allowed.',405);$config=backup_config();$token=$_SERVER['HTTP_X_APG_BACKUP_TOKEN']??'';if(empty($config['token'])||!hash_equals($config['token'],$token))fail('Not authorized.',403);response(run_scheduled_backup());}

 if($method==='POST'){
  if(!hash_equals($_SESSION['csrf'],$_SERVER['HTTP_X_CSRF_TOKEN']??''))fail('Your session changed. Refresh and try again.',403);
  if((int)($_SERVER['CONTENT_LENGTH']??0)>200000)fail('Request too large.',413);
  $p=json_decode(file_get_contents('php://input'),true,64,JSON_THROW_ON_ERROR);if(!is_array($p))fail('Invalid request.');
 }elseif($method!=='GET')fail('Method not allowed.',405);
 migrate_access();migrate_areas();migrate_temporary_customers();migrate_incoming_approvals();migrate_incoming_bonuses();migrate_delivery_edits();migrate_delivery_approvals();migrate_delivery_cash();migrate_goods_catalog();migrate_goods_names();migrate_service_advances();migrate_service_refunds();migrate_delivery_unified();migrate_service_advance_account();migrate_easypaisa_account();migrate_delivery_customer_collections();migrate_delivery_last_receipts();migrate_operator_cash();migrate_labour_advances();migrate_delivery_expenses();migrate_wasooli();migrate_customer_advances();migrate_bookings();migrate_munshi_approvals();
 $current=current_user();
 $hasUser=(bool)one('SELECT id FROM users LIMIT 1');
 if($action==='session'&&$method==='GET')response(['setup'=>!$hasUser,'user'=>$current['username']??null,'profile'=>$current?public_user($current):null,'permissions'=>$current?effective_permissions($current):[],'csrf'=>$_SESSION['csrf'],'backup_date'=>one("SELECT value FROM meta WHERE key='backup_date'")['value']??'2026-10-31','history_start'=>one("SELECT value FROM meta WHERE key='history_start'")['value']??'2017-10-28']);
 if($action==='setup'&&$method==='POST'){
  if($hasUser)fail('An administrator already exists.',409);
  if(!in_array($_SERVER['REMOTE_ADDR'],['127.0.0.1','::1'],true))fail('Create the administrator on the local computer before uploading this app.',403);
  $username=text($p,'username',40,true);$password=new_password($p);
  transaction(function()use($username,$password){if(one('SELECT id FROM users LIMIT 1'))fail('An administrator already exists.',409);run("INSERT INTO users(username,password,full_name,role) VALUES(?,?,?,'super_admin')",[$username,password_hash($password,PASSWORD_DEFAULT),$username]);});
  sign_in_user(one('SELECT * FROM users WHERE username=?',[$username]));audit('created','user',$username);response(['ok'=>true]);
 }
 if($action==='login'&&$method==='POST'){
  run('CREATE TABLE IF NOT EXISTS auth_attempts(ip TEXT,created_at INTEGER)');$ip=$_SERVER['REMOTE_ADDR'];$cut=time()-600;run('DELETE FROM auth_attempts WHERE created_at<?',[$cut]);
  if((int)one('SELECT count(*) n FROM auth_attempts WHERE ip=?',[$ip])['n']>=10)fail('Too many attempts. Try again in 10 minutes.',429);
  $u=one('SELECT * FROM users WHERE username=?',[text($p,'username',40,true)]);if(!$u||!(int)$u['active']||!password_verify(text($p,'password',128,true),$u['password'])){run('INSERT INTO auth_attempts VALUES(?,?)',[$ip,time()]);fail('Username or password is incorrect.',401);}
  sign_in_user($u);run('UPDATE users SET last_login=CURRENT_TIMESTAMP WHERE id=?',[$u['id']]);run('DELETE FROM auth_attempts WHERE ip=?',[$ip]);response(['ok'=>true]);
 }
 if($action==='logout'&&$method==='POST'){$_SESSION=[];session_destroy();response(['ok'=>true]);}
 if(!$current)fail('Please sign in.',401);
 // Persist authentication, then release PHP's session lock before long report/backup work.
 if($method==='GET')session_write_close();
 access_routes($action,$method,$p??[],$current);
 authorize_action($action,$method,$p??[],$current);
 booking_routes($action,$method,$p??[],$current);
 munshi_approval_routes($action,$method,$p??[],$current);
 $expenseCategories=function(){
  $saved=json_decode(one("SELECT value FROM meta WHERE key='expense_category_settings'")['value']??'{}',true)?:[];
  foreach(query("SELECT group_code,MIN(group_name) name FROM accounts WHERE id LIKE '5-%' GROUP BY group_code ORDER BY group_code") as $group){$code=(string)$group['group_code'];if(!isset($saved[$code]))$saved[$code]=['name'=>$group['name'],'visible'=>true];}
  ksort($saved);return $saved;
 };
 if($action==='expense_settings'&&$method==='GET')response(['categories'=>$expenseCategories(),'accounts'=>query("SELECT id,name,group_code,status FROM accounts WHERE id LIKE '5-%' ORDER BY name COLLATE NOCASE,id")]);
 if($action==='save_expense_category_settings'&&$method==='POST'){
  $name=text($p,'name',100,true);$code=text($p,'code',12);$visible=!empty($p['visible']);
  transaction(function()use($expenseCategories,$name,&$code,$visible){$groups=$expenseCategories();if($code===''){for($i=500;$i<1000;$i++)if(!isset($groups[(string)$i])){$code=(string)$i;break;}if($code==='')throw new InvalidArgumentException('No category codes available.');}elseif(!isset($groups[$code]))throw new InvalidArgumentException('Category not found.');foreach($groups as $other=>$group)if((string)$other!==$code&&strcasecmp($group['name'],$name)===0)throw new InvalidArgumentException('This category name already exists.');$groups[$code]=['name'=>$name,'visible'=>$visible];run("INSERT INTO meta(key,value) VALUES('expense_category_settings',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",[json_encode($groups,JSON_UNESCAPED_UNICODE)]);run("UPDATE accounts SET group_name=? WHERE id LIKE '5-%' AND group_code=?",[$name,$code]);audit('saved','expense category',$code);});response(['ok'=>true,'code'=>$code]);
 }
 if($action==='save_expense_account_settings'&&$method==='POST'){
  $name=text($p,'name',100,true);$code=text($p,'group_code',12,true);$id=text($p,'id',30);$groups=$expenseCategories();if(!isset($groups[$code]))throw new InvalidArgumentException('Choose a valid category.');
  transaction(function()use($name,$code,&$id,$groups){if($id!==''){if(!one("SELECT id FROM accounts WHERE id=? AND id LIKE '5-%'",[$id]))throw new InvalidArgumentException('Expense account not found.');$old=one('SELECT group_code FROM accounts WHERE id=?',[$id]);if((string)$old['group_code']!==$code)throw new InvalidArgumentException('An existing account cannot be moved to a different category.');run('UPDATE accounts SET name=? WHERE id=?',[$name,$id]);}else{$n=1;do{$id='5-'.$code.'-'.str_pad((string)$n++,3,'0',STR_PAD_LEFT);}while(one('SELECT id FROM accounts WHERE id=?',[$id]));run('INSERT INTO accounts(id,name,group_code,group_name,customer) VALUES(?,?,?,?,0)',[$id,$name,$code,$groups[$code]['name']]);}audit('saved','expense account',$id);});response(['ok'=>true,'id'=>$id]);
 }
 if($action==='account_overview'&&$method==='GET'){
  $from=day(['dated'=>$_GET['from']??date('Y-m-d')]);$to=day(['dated'=>$_GET['to']??date('Y-m-d')]);if($from>$to)fail('Start date must be before end date.');
  $cash=query("SELECT a.id,a.name,CASE WHEN EXISTS(SELECT 1 FROM legacy_WORKING w WHERE w.WLCODE||'-'||w.WMCODE||'-'||w.WCODE=a.id) THEN 0 ELSE a.opening_dr-a.opening_cr END+COALESCE(SUM(CASE WHEN v.dated<=? THEN l.debit-l.credit ELSE 0 END),0) balance FROM accounts a LEFT JOIN voucher_lines l ON l.account_id=a.id LEFT JOIN vouchers v ON v.id=l.voucher_id WHERE a.status='A' AND (a.id LIKE '1-101-%' OR a.id LIKE '1-106-%') GROUP BY a.id ORDER BY a.name COLLATE NOCASE",[$to]);
  $groups=query("SELECT a.group_code,MIN(a.group_name) name,COALESCE(SUM(e.debit-e.credit),0) amount FROM accounts a LEFT JOIN (SELECT account_id,dated,debit,credit FROM historical_ledger UNION ALL SELECT l.account_id,v.dated,l.debit,l.credit FROM voucher_lines l JOIN vouchers v ON v.id=l.voucher_id) e ON e.account_id=a.id AND e.dated>=? AND e.dated<=? WHERE a.id LIKE '5-%' GROUP BY a.group_code ORDER BY a.group_code",[$from,$to]);
  $income=query("SELECT a.id,a.name,COALESCE(SUM(e.credit-e.debit),0) amount FROM accounts a LEFT JOIN (SELECT account_id,dated,debit,credit FROM historical_ledger UNION ALL SELECT l.account_id,v.dated,l.debit,l.credit FROM voucher_lines l JOIN vouchers v ON v.id=l.voucher_id) e ON e.account_id=a.id AND e.dated>=? AND e.dated<=? WHERE a.id LIKE '3-%' AND a.status='A' GROUP BY a.id ORDER BY a.name COLLATE NOCASE",[$from,$to]);
  // These are live operational balances; payment history is not an as-of snapshot.
  $receivables=one("SELECT COALESCE(SUM(MAX(0,l.bilty_due-l.bilty_received)+CASE WHEN d.cash_workflow=0 OR COALESCE(c.legacy_services,0)=1 OR l.legacy_service_received<>0 THEN MAX(0,l.service_due-l.service_received) ELSE MAX(0,l.loading-l.loading_received)+MAX(0,l.suzuki-l.suzuki_received) END),0) amount FROM delivery_unified_lines l JOIN deliveries d ON d.id=l.delivery_id JOIN accounts a ON a.id=l.account_id AND a.customer=1 AND a.status='A' LEFT JOIN delivery_cash_invoices c ON c.delivery_id=d.id WHERE NOT(d.delivery_mode='walkin' AND NOT EXISTS(SELECT 1 FROM delivery_cash_receipts vr WHERE vr.delivery_id=d.id) AND EXISTS(SELECT 1 FROM cash_collection_submissions vs WHERE vs.delivery_id=d.id AND vs.status='pending'))");
  $undelivered=one("SELECT COALESCE(SUM(MAX(0,i.bilty_amount+i.godown-i.advance)),0) amount FROM items i JOIN shipments s ON s.id=i.shipment_id JOIN accounts a ON a.id=i.account_id AND a.customer=1 AND a.status='A' WHERE s.kind='incoming' AND NOT EXISTS(SELECT 1 FROM delivery_items di WHERE di.item_id=i.id)");
  response(['from'=>$from,'to'=>$to,'cash'=>$cash,'expenses'=>$groups,'income'=>$income,'customer_receivable'=>(int)$receivables['amount'],'undelivered_balance'=>(int)$undelivered['amount']]);
 }
 if($action==='expense_category_ledger'&&$method==='GET'){
  $category=text($_GET,'category',20,true);$from=day(['dated'=>$_GET['from']??date('Y-m-d')]);$to=day(['dated'=>$_GET['to']??date('Y-m-d')]);if($from>$to)fail('Start date must be before end date.');
  $accounts=query("SELECT a.id,a.name,a.group_name,COALESCE(SUM(l.debit),0) debit,COALESCE(SUM(l.credit),0) credit FROM accounts a LEFT JOIN (SELECT account_id,dated,debit,credit FROM historical_ledger UNION ALL SELECT vl.account_id,v.dated,vl.debit,vl.credit FROM voucher_lines vl JOIN vouchers v ON v.id=vl.voucher_id) l ON l.account_id=a.id AND l.dated>=? AND l.dated<=? WHERE a.id LIKE '5-%' AND a.group_code=? GROUP BY a.id ORDER BY a.name COLLATE NOCASE,a.id",[$from,$to,$category]);
  if(!isset($expenseCategories()[$category]))throw new InvalidArgumentException('Choose an expense category.');response(['category'=>$category,'name'=>$accounts[0]['group_name']??$expenseCategories()[$category]['name'],'from'=>$from,'to'=>$to,'accounts'=>$accounts]);
 }
 if($action==='customer_goods_ledger'&&$method==='GET')response(customer_ledger_query($_GET));
 if($action==='delivery_customer_dues'){if($method!=='POST')fail('Method not allowed.',405);response(delivery_customer_dues($p));}
 temporary_customer_routes($action,$method,$p??[],$current);
 operator_cash_routes($action,$method,$p??[],$current);
 wasooli_routes($action,$method,$p??[],$current);
 delivery_unified_routes($action,$method,$p??[],$current);
 delivery_cash_routes($action,$method,$p??[],$current);
 if($action==='workspace_changes'&&$method==='GET')response(['revision'=>(int)(one('SELECT max(id) revision FROM audit')['revision']??0)]);
 if($action==='dashboard'&&$method==='GET'){
  $asof=text($_GET,'date',10)?:date('Y-m-d');day(['dated'=>$asof]);
  $start=(new DateTimeImmutable($asof))->modify('-6 days');$trend=[];
  $counts=query("SELECT dated,kind,count(*) n FROM shipments WHERE dated>=? AND dated<=? GROUP BY dated,kind",[$start->format('Y-m-d'),$asof]);
  for($i=0;$i<7;$i++){$dated=$start->modify('+'.$i.' days')->format('Y-m-d');$entry=['dated'=>$dated,'incoming'=>0,'booking'=>0];foreach($counts as $count){if($count['dated']===$dated)$entry[$count['kind']]=(int)$count['n'];}$trend[]=$entry;}

  response(['trend'=>$trend,'date'=>$asof,'customers'=>(int)one('SELECT count(*) n FROM accounts WHERE customer=1')['n'],'incoming'=>(int)one("SELECT count(*) n FROM shipments WHERE kind='incoming' AND dated=?",[$asof])['n'],'bookings'=>(int)one("SELECT count(*) n FROM shipments WHERE kind='booking' AND dated=?",[$asof])['n'],'deliveries'=>(int)one('SELECT count(*) n FROM deliveries WHERE dated=?',[$asof])['n'],'pending'=>(int)one("SELECT count(*) n FROM items i JOIN shipments s ON s.id=i.shipment_id WHERE i.status='pending' AND s.kind='incoming'")['n'],'recent'=>query("SELECT s.*,st.name station,(SELECT count(*) FROM items i WHERE i.shipment_id=s.id) item_count FROM shipments s LEFT JOIN stations st ON st.id=s.station_id ORDER BY s.dated DESC,s.id DESC LIMIT 6"),'stations'=>query("SELECT st.name,count(i.id) count FROM items i JOIN shipments s ON s.id=i.shipment_id LEFT JOIN stations st ON st.id=s.station_id WHERE i.status='pending' AND s.kind='incoming' GROUP BY st.id ORDER BY count DESC"),'activity'=>query('SELECT * FROM audit ORDER BY id DESC LIMIT 5')]);
 }
 if($action==='lookups'&&$method==='GET'){
  $finance=can_access($current,'ledger.view')||can_access($current,'vouchers.view');
  $customers=can_access($current,'customers.view');
  $goods=can_access($current,'incoming.edit')||can_access($current,'booking.edit')||can_access($current,'incoming.create')||can_access($current,'booking.create')||can_access($current,'deliveries.create');
  $select=$customers||can_access($current,'ledger.view')?'id,name,customer,group_code,group_name,status,temporary,mobile,phone,address,area':"id,name,customer,group_code,group_name,status,temporary,'' mobile,'' phone,'' address,'' area";
  $stationAccess=can_access($current,'overview.view')||can_access($current,'incoming.view')||can_access($current,'booking.view')||can_access($current,'deliveries.view')||can_access($current,'settings.view');
  response(['expense_categories'=>$finance?$expenseCategories():[], 'expense_accounts'=>operator_cash_allowed($current)?query("SELECT id,name FROM accounts WHERE status='A' AND id LIKE '5-%' ORDER BY name,id"):[],'cash_accounts'=>($current['role']==='super_admin'||can_submit_delivery_cash($current))?query("SELECT id,name FROM accounts WHERE status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%') ORDER BY id"):[],'refund_operators'=>$current['role']==='super_admin'?query("SELECT id,username,full_name FROM users WHERE role='operations' AND active=1 ORDER BY full_name,username"):[],'goods_catalog'=>$goods||$customers||$stationAccess||$current['role']==='super_admin'?goods_catalog():['categories'=>[],'subcategories'=>[]],'stations'=>$stationAccess?query('SELECT * FROM stations ORDER BY name'):[],'accounts'=>($finance||$customers||$goods)?query('SELECT '.$select.' FROM accounts'.($finance?'':' WHERE customer=1').' ORDER BY name COLLATE NOCASE'):[],'areas'=>($customers||can_access($current,'incoming.view')||can_access($current,'booking.view'))?workspace_areas():[]]);
 }

 if($action==='customers'&&$method==='GET'){
  $where=' WHERE a.customer=1 AND a.temporary=0';$args=[];if(!empty($_GET['search'])){$where.=" AND (a.name LIKE ? ESCAPE '\' OR a.id LIKE ? ESCAPE '\' OR a.mobile LIKE ? ESCAPE '\' OR a.phone LIKE ? ESCAPE '\' OR a.address LIKE ? ESCAPE '\')";$args=array_fill(0,5,pattern());}
  if(!empty($_GET['group'])){$where.=' AND a.group_code=?';$args[]=text($_GET,'group',3);}
  response(paged('accounts a',$where,$args,'a.*','a.name COLLATE NOCASE,a.id'));
 }
 if($action==='customer'&&$method==='GET'){$r=one('SELECT * FROM accounts WHERE id=? AND customer=1',[text($_GET,'id',40,true)]);if(!$r)fail('Customer not found.',404);response($r);}
 if($action==='save_customer'&&$method==='POST'){
  $id=text($p,'id',40);$name=text($p,'name',100,true);$group=text($p,'group_code',3,true);if(!in_array($group,['115','116','117','118'],true))fail('Choose a customer group.');
  $status=text($p,'status',1)?:'A';if(!in_array($status,['A','I'],true))fail('Invalid status.');$email=text($p,'email',100);if($email&&!filter_var($email,FILTER_VALIDATE_EMAIL))fail('Enter a valid email address.');
  $fields=['name','status','address','area','contact','phone','phone2','mobile','mobile2','email','cnic','urdu_name','urdu_address'];$values=[];foreach($fields as $f)$values[]=match($f){'name'=>$name,'status'=>$status,'email'=>$email,default=>text($p,$f,$f==='urdu_address'?500:200)};
  $result=transaction(function()use($id,$group,$p,$fields,$values){
   if($id){$old=one('SELECT * FROM accounts WHERE id=? AND customer=1 AND temporary=0',[$id]);if(!$old)throw new InvalidArgumentException('Customer not found.');if((int)($p['version']??0)!==(int)$old['version'])throw new RuntimeException('This customer was edited elsewhere. Reopen the record before saving.',409);if($old['group_code']!==$group)throw new InvalidArgumentException('An existing customer’s account group cannot be changed.');run('UPDATE accounts SET '.implode(',',array_map(fn($f)=>$f.'=?',$fields)).',version=version+1 WHERE id=?',[...$values,$id]);audit('updated','customer',$id);return $id;}
   $next=(int)one('SELECT max(CAST(substr(id,instr(substr(id,3),\'-\')+3) AS INTEGER)) n FROM accounts WHERE group_code=?',[$group])['n']+1;
   do{$id='1-'.$group.'-'.str_pad((string)$next++,3,'0',STR_PAD_LEFT);}while(one('SELECT id FROM accounts WHERE id=?',[$id]));
   run('INSERT INTO accounts(id,group_code,group_name,customer,'.implode(',',$fields).') VALUES('.implode(',',array_fill(0,4+count($fields),'?')).')',[$id,$group,'CUSTOMERS-'.$group,1,...$values]);audit('created','customer',$id);return $id;
  });response(['id'=>$result]);
 }
 if($action==='goods_catalog'&&$method==='GET')response(goods_catalog());
 if($action==='save_goods_category'&&$method==='POST'){
  $name=text($p,'name',100,true);$parent=filter_var($p['category_id']??0,FILTER_VALIDATE_INT);if($parent===false||$parent<0)fail('Choose a valid main category.');
  $id=transaction(function()use($name,$parent){
   if($parent){if(!one('SELECT id FROM goods_categories WHERE id=?',[$parent]))throw new InvalidArgumentException('Choose a main category.');if(one('SELECT id FROM goods_subcategories WHERE category_id=? AND name=?',[$parent,$name]))throw new InvalidArgumentException('This subcategory already exists.');run('INSERT INTO goods_subcategories(category_id,name) VALUES(?,?)',[$parent,$name]);}
   else{if(one('SELECT id FROM goods_categories WHERE name=?',[$name]))throw new InvalidArgumentException('This category already exists.');run('INSERT INTO goods_categories(name) VALUES(?)',[$name]);}
   $id=(int)db()->lastInsertId();audit('created',$parent?'goods_subcategory':'goods_category',$id);return $id;
  });response(['id'=>$id],201);
 }
 if($action==='update_goods_category'&&$method==='POST'){
  $kind=text($p,'kind',20,true);if(!in_array($kind,['category','subcategory'],true))fail('Choose a category or subcategory.');
  $id=filter_var($p['id']??null,FILTER_VALIDATE_INT);if(!$id||$id<1)fail('Choose a valid category.');$name=text($p,'name',100,true);$original=text($p,'original_name',100,true);
  transaction(function()use($id,$kind,$name,$original){
   $table=$kind==='category'?'goods_categories':'goods_subcategories';$old=one('SELECT * FROM '.$table.' WHERE id=?',[$id]);if(!$old)throw new InvalidArgumentException('Category not found.');
   if($old['name']!==$original)throw new RuntimeException('This name changed elsewhere. Refresh and try again.',409);
   $args=[$name,$id];$where='name=? AND id<>?';if($kind==='subcategory'){$where.=' AND category_id=?';$args[]=$old['category_id'];}
   if(one('SELECT id FROM '.$table.' WHERE '.$where,$args))throw new InvalidArgumentException('That name already exists.');
   run('UPDATE '.$table.' SET name=? WHERE id=?',[$name,$id]);audit('renamed '.$old['name'].' to '.$name,'goods_'.$kind,$id);
  });response(['ok'=>true,'id'=>$id]);
 }
 if($action==='goods_analytics'&&$method==='GET'){
  $args=[];$where=" WHERE s.kind='incoming'".rangeWhere('s.dated',$args);
  $status=text($_GET,'status',20);if(in_array($status,['pending','delivered'],true)){$where.=' AND i.status=?';$args[]=$status;}
  $rows=query("SELECT i.goods_category_id,i.goods_subcategory_id,i.goods_custom,COALESCE(c.name,CASE WHEN i.goods_custom<>'' THEN 'Other / custom' ELSE 'Uncategorised' END) category,COALESCE(g.name,NULLIF(i.goods_custom,''),'Uncategorised') subcategory,COUNT(*) bilties,COALESCE(SUM(i.qty),0) quantity,COUNT(DISTINCT s.id) shipments FROM items i JOIN shipments s ON s.id=i.shipment_id LEFT JOIN goods_categories c ON c.id=i.goods_category_id LEFT JOIN goods_subcategories g ON g.id=i.goods_subcategory_id".$where." GROUP BY i.goods_category_id,i.goods_subcategory_id,i.goods_custom ORDER BY quantity DESC",$args);
  response(['rows'=>$rows,'totals'=>one('SELECT COUNT(*) bilties,COALESCE(SUM(i.qty),0) quantity,COUNT(DISTINCT s.id) shipments FROM items i JOIN shipments s ON s.id=i.shipment_id'.$where,$args)]);
 }
 if($action==='pending_deliveries'&&$method==='GET'){
  $where=" WHERE status='pending'";$args=[];if($current['role']!=='super_admin'){$where.=' AND submitted_by=?';$args[]=$current['id'];}
  $result=paged('delivery_submissions',$where,$args,'id,submitted_name,submitted_at,payload','id DESC');
  foreach($result['rows'] as &$row){$data=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);unset($row['payload']);$row['dated']=$data['dated'];$row['receiver']=$data['receiver'];$row['item_count']=count($data['items']);$row['cash']=array_sum(array_map(fn($line)=>money($line,'bilty_received')+money($line,'service_received'),$data['items']));}unset($row);response($result);
 }
 if($action==='delivery_submission'&&$method==='GET'){
  $row=one("SELECT * FROM delivery_submissions WHERE id=? AND status='pending'",[(int)($_GET['id']??0)]);if(!$row)fail('Pending delivery entry not found.',404);
  $items=query('SELECT i.*,s.dated,s.reference,st.name station,a.name customer FROM delivery_submission_items r JOIN items i ON i.id=r.item_id JOIN shipments s ON s.id=i.shipment_id LEFT JOIN stations st ON st.id=s.station_id LEFT JOIN accounts a ON a.id=i.account_id WHERE r.submission_id=? ORDER BY i.id',[$row['id']]);
  response(['id'=>$row['id'],'submitted_name'=>$row['submitted_name'],'version'=>delivery_submission_version($row),'payload'=>json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR),'items'=>array_map(fn($item)=>goods_item($item,'incoming'),$items)]);
 }
 if($action==='discard_delivery_submission'&&$method==='POST'){
  $id=(int)($p['id']??0);transaction(function()use($id){if(!one("SELECT id FROM delivery_submissions WHERE id=? AND status='pending'",[$id]))throw new RuntimeException('This delivery submission is no longer pending.',409);run("UPDATE delivery_submissions SET status='discarded' WHERE id=?",[$id]);run('DELETE FROM delivery_submission_items WHERE submission_id=?',[$id]);audit('discarded','delivery_submission',$id);});response(['ok'=>true]);
 }
 if($action==='pending_incoming'&&$method==='GET'){
  $where=" WHERE status='pending'";$args=[];if($current['role']!=='super_admin'){$where.=' AND submitted_by=?';$args[]=$current['id'];}
  $result=paged('incoming_submissions',$where,$args,'id,submitted_name,submitted_at,status,payload','id DESC');
  foreach($result['rows'] as &$row){$data=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);unset($row['payload']);$row['dated']=$data['dated'];$row['truck']=$data['truck'];$row['item_count']=count($data['items']);$row['station']=one('SELECT name FROM stations WHERE id=?',[$data['station_id']])['name']??'';}
  unset($row);response($result);
 }
 if($action==='discard_incoming'&&$method==='POST'){
  $id=filter_var($p['id']??null,FILTER_VALIDATE_INT);if(!$id||$id<1)fail('Choose a valid pending entry.');
  transaction(function()use($id){
   if(!one("SELECT id FROM incoming_submissions WHERE id=? AND status='pending'",[$id]))throw new RuntimeException('This entry has already been approved, discarded or is unavailable.',409);
   run("UPDATE incoming_submissions SET status='discarded' WHERE id=? AND status='pending'",[$id]);audit('discarded','incoming_submission',$id);
  });response(['ok'=>true,'id'=>$id]);
 }
 if($action==='incoming_submission'&&$method==='GET'){
  $row=one("SELECT * FROM incoming_submissions WHERE id=? AND status='pending'",[(int)($_GET['id']??0)]);if(!$row)fail('Pending entry not found.',404);$payload=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);$payload['items']=array_map(fn($item)=>goods_item_labels([...$item,...goods_classification($item)]),$payload['items']);response(['id'=>$row['id'],'submitted_name'=>$row['submitted_name'],'submitted_at'=>$row['submitted_at'],'version'=>shipment_version([$row['payload']]),'payload'=>$payload]);
 }
 if($action==='shipments'&&$method==='GET'){
  $kind=text($_GET,'kind',10)?:'incoming';if(!in_array($kind,['incoming','booking'],true))fail('Invalid shipment type.');$where=' WHERE s.kind=?';$args=[$kind];
  $truckReport=!empty($_GET['truck_report']);if($truckReport&&$kind!=='incoming')fail('Truck rent is available for incoming goods only.');
  if(!empty($_GET['search'])){$where.=" AND (s.reference LIKE ? ESCAPE '\' OR s.truck LIKE ? ESCAPE '\' OR s.driver LIKE ? ESCAPE '\' OR st.name LIKE ? ESCAPE '\' OR EXISTS(SELECT 1 FROM items x WHERE x.shipment_id=s.id AND (x.bilty LIKE ? ESCAPE '\' OR x.party_to LIKE ? ESCAPE '\')))";$args=[...$args,...array_fill(0,6,pattern())];}
  $where.=rangeWhere('s.dated',$args);$from='shipments s LEFT JOIN stations st ON st.id=s.station_id';
  $biltySum='(SELECT COALESCE(SUM(i.bilty_amount),0) FROM items i WHERE i.shipment_id=s.id)';
  $truckRent='(SELECT COALESCE(SUM(i.bilty_amount+i.godown-i.advance),0) FROM items i WHERE i.shipment_id=s.id)-COALESCE(s.truck_amount,0)-COALESCE(s.labour_bonus,0)-COALESCE(s.munshi_bonus,0)';
  $result=paged($from,$where,$args,$truckReport?'s.id,s.reference,s.dated,s.truck,s.driver,s.truck_amount,st.name station,'.$biltySum.' bilty_amount_total,'.$truckRent.' truck_rent':'s.*,st.name station,(SELECT count(*) FROM items i WHERE i.shipment_id=s.id) item_count,'.$biltySum.' bilty_amount_total,'.$truckRent.' truck_rent,(SELECT COALESCE(SUM(CASE WHEN s.kind=\'incoming\' THEN i.bilty_amount+i.godown ELSE i.rent+i.loading+i.bilty_amount+i.local_charge END),0) FROM items i WHERE i.shipment_id=s.id) total','s.dated DESC,s.id DESC');
  if($truckReport)$result['truck_total']=(int)one('SELECT COALESCE(SUM('.$truckRent.'),0) total FROM '.$from.$where,$args)['total'];response($result);
 }
 if($action==='shipment'&&$method==='GET'){$id=(int)($_GET['id']??0);$s=one('SELECT s.*,st.name station,st.address station_address FROM shipments s LEFT JOIN stations st ON st.id=s.station_id WHERE s.id=?',[$id]);if(!$s)fail('Shipment not found.',404);$s['version']=shipment_version(shipment_snapshot($id));$s['items']=array_map(fn($item)=>goods_item($item,$s['kind']),query('SELECT i.*,a.name customer FROM items i LEFT JOIN accounts a ON a.id=i.account_id WHERE shipment_id=? ORDER BY i.id',[$id]));response($s);}
 // Offline copies may overlap with shipments saved by another device.
 $checkOfflineIncoming = static function(string $dated,int $station,string $truck,array $lines): void {
  $numbers=array_column($lines,'bilty');
  $marks=implode(',',array_fill(0,count($numbers),'?'));
  $existing=query("SELECT DISTINCT i.bilty FROM items i JOIN shipments s ON s.id=i.shipment_id
   WHERE s.kind='incoming' AND s.dated=? AND s.station_id=? AND UPPER(TRIM(s.truck))=UPPER(TRIM(?))
   AND i.bilty IN ($marks)",[$dated,$station,$truck,...$numbers]);
  $pending=query("SELECT DISTINCT json_extract(i.value,'$.bilty') bilty
   FROM incoming_submissions s,json_each(s.payload,'$.items') i WHERE s.status='pending'
   AND json_extract(s.payload,'$.dated')=? AND CAST(json_extract(s.payload,'$.station_id') AS INTEGER)=?
   AND UPPER(TRIM(json_extract(s.payload,'$.truck')))=UPPER(TRIM(?))
   AND json_extract(i.value,'$.bilty') IN ($marks)",[$dated,$station,$truck,...$numbers]);
  $duplicates=array_unique(array_column([...$existing,...$pending],'bilty'));
  if($duplicates)throw new RuntimeException('Bilties already recorded for this date, station and truck: '.implode(', ',$duplicates).'.',409);
 };
 if($action==='save_shipment'&&$method==='POST'){
  // Optional offline operation key. The receipt is stored in the same SQLite
  // transaction as the shipment (or the munshi's approval submission).
  $offlineKey=$p['offline_request_id']??null;$offlineHash=null;
  if($offlineKey!==null){
   if(!is_string($offlineKey)||!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iD',$offlineKey))fail('Invalid offline request ID.');
   if(!empty($p['id'])||!empty($p['pending_id']))fail('Offline request IDs currently support new shipments only.');
   $offlineKey=strtolower($offlineKey);$offlineHash=hash('sha256',json_encode($p,JSON_THROW_ON_ERROR));
   run('CREATE TABLE IF NOT EXISTS offline_shipment_requests(request_key TEXT PRIMARY KEY,actor_id INTEGER NOT NULL,request_hash TEXT NOT NULL,result_json TEXT NOT NULL)');
   $prior=offline_shipment_replay($offlineKey,(int)$current['id'],$offlineHash);
   if($prior!==null)response($prior,201);
  }
  $kind=text($p,'kind',10,true);if(!in_array($kind,['incoming','booking'],true))fail('Choose a valid shipment type.');$dated=day($p);$station=(int)($p['station_id']??0);if(!one("SELECT id FROM stations WHERE id=? AND status='A'",[$station]))fail('Choose a station.');
  $truck=text($p,'truck',30,true);$driver=text($p,'driver',100);$lines=$p['items']??[];if(!is_array($lines)||count($lines)<1||count($lines)>100)fail('Add between 1 and 100 bilties.');
  $warnings=[];$clean=[];$seen=[];foreach($lines as $l){if(!is_array($l))fail('Invalid bilty.');$bilty=text($l,'bilty',40,true);if(isset($seen[$bilty]))fail('Bilty numbers must be unique within this shipment.');$seen[$bilty]=true;$account=text($l,'account_id',40,true);if(!one("SELECT id FROM accounts WHERE id=? AND customer=1 AND status='A'",[$account]))fail('Choose an active customer for each bilty.');$qty=filter_var($l['qty']??null,FILTER_VALIDATE_INT);if($qty===false||$qty<1||$qty>999999)fail('Quantity must be a whole number greater than zero.');
   $v=['account_id'=>$account,'bilty'=>$bilty,'party_from'=>text($l,'party_from',100),'party_to'=>text($l,'party_to',100),'city'=>text($l,'city',80),'contact'=>text($l,'contact',40),'qty'=>$qty,'detail'=>text($l,'detail',250),'remarks'=>text($l,'remarks',250),...goods_classification($l)];if($v['detail']==='')$v['detail']=text($l,'goods_type',100)?:text($l,'goods_custom',100);foreach(['bilty_amount','godown','loading','suzuki','rent','local_charge','advance'] as $f)$v[$f]=money($l,$f);
   $v['service_advance']=$kind==='incoming'?money($l,'service_advance'):0;
   $v['total']=goods_total($v,$kind);if($v['advance']>$v['total'])$warnings[]='Bilty '.$bilty.': advance is greater than the bilty total.';if($v['service_advance']>$v['loading']+$v['suzuki'])$warnings[]='Bilty '.$bilty.': loading / Suzuki advance is greater than service charges.';if($kind==='incoming'&&($v['rent']||$v['local_charge']))fail('Rent and local charges belong to bookings.');$v['_id']=filter_var($l['id']??0,FILTER_VALIDATE_INT);if($v['_id']===false||$v['_id']<0)fail('Invalid bilty identifier.');$clean[]=$v;
  }
  if(!empty($p['update_pending'])){
   if($current['role']!=='super_admin'||$kind!=='incoming'||empty($p['pending_id'])||!empty($p['id']))fail('Only the super admin can update pending incoming goods.',403);
   $id=(int)$p['pending_id'];
   foreach(['truck_amount','commission','labour_bonus','munshi_bonus'] as $name)money($p,$name);
   $payload=array_intersect_key($p,array_flip(['kind','dated','station_id','truck','driver','driver_mobile','driver_cnic','challan','truck_amount','commission','labour_bonus','munshi_bonus','remarks','items']));
   transaction(function()use($id,$p,$payload,$current){
    $row=one("SELECT * FROM incoming_submissions WHERE id=? AND status='pending'",[$id]);
    if(!$row||!hash_equals(shipment_version([$row['payload']]),(string)($p['pending_version']??'')))throw new RuntimeException('This submission changed. Reopen it before editing.',409);
    $json=record_approval_revision('incoming',$id,$row['payload'],$payload,$current);
    run('UPDATE incoming_submissions SET payload=? WHERE id=?',[$json,$id]);
   });response(['id'=>$id,'pending'=>true,'reference'=>'PENDING-'.$id]);
  }
  if($kind==='incoming'&&$current['role']==='operations'){
   if(!empty($p['id'])||!empty($p['pending_id']))fail('Operations can submit new incoming goods for approval only.',403);
   $pendingLines=[];foreach($lines as $index=>$line){$classified=goods_item_labels($clean[$index]);$pendingLines[]=[...$line,'goods_category_id'=>$classified['goods_category_id'],'goods_subcategory_id'=>$classified['goods_subcategory_id'],'goods_custom'=>$classified['goods_custom'],'goods_type'=>$classified['goods_type'],'detail'=>$classified['detail']];}
   $payload=['kind'=>'incoming','dated'=>$dated,'station_id'=>$station,'truck'=>$truck,'driver'=>$driver,'driver_mobile'=>text($p,'driver_mobile',30),'driver_cnic'=>text($p,'driver_cnic',30),'challan'=>text($p,'challan',40),'truck_amount'=>text($p,'truck_amount',20),'commission'=>'0','labour_bonus'=>text($p,'labour_bonus',20),'munshi_bonus'=>text($p,'munshi_bonus',20),'remarks'=>text($p,'remarks',500),'items'=>$pendingLines];money($p,'truck_amount');money($p,'labour_bonus');money($p,'munshi_bonus');
   $result=transaction(function()use($payload,$current,$offlineKey,$offlineHash,$checkOfflineIncoming){if($offlineKey!==null&&($prior=offline_shipment_replay($offlineKey,(int)$current['id'],$offlineHash))!==null)return $prior;if($offlineKey!==null)$checkOfflineIncoming($payload['dated'],$payload['station_id'],$payload['truck'],$payload['items']);run('INSERT INTO incoming_submissions(submitted_by,submitted_name,payload) VALUES(?,?,?)',[$current['id'],$current['username'],json_encode($payload,JSON_THROW_ON_ERROR)]);$id=(int)db()->lastInsertId();audit('submitted','incoming_submission',$id);$result=['id'=>$id,'reference'=>'PENDING-'.$id,'pending'=>true,'warnings'=>[]];if($offlineKey!==null)offline_shipment_remember($offlineKey,(int)$current['id'],$offlineHash,$result);return $result;});
   response($result,201);
  }
  if(!empty($p['pending_id'])&&($current['role']!=='super_admin'||$kind!=='incoming'||!empty($p['id'])))fail('Only the super admin can approve incoming goods.',403);
  $result=transaction(function()use($p,$kind,$dated,$station,$truck,$driver,$clean,$offlineKey,$offlineHash,$current,$warnings,$checkOfflineIncoming){
   if($offlineKey!==null&&($prior=offline_shipment_replay($offlineKey,(int)$current['id'],$offlineHash))!==null)return $prior;
   if($offlineKey!==null&&$kind==='incoming')$checkOfflineIncoming($dated,$station,$truck,$clean);
   if(!empty($p['pending_id'])){$submission=one("SELECT payload FROM incoming_submissions WHERE id=? AND status='pending'",[(int)$p['pending_id']]);if(!$submission)throw new RuntimeException('This submission was already approved or is unavailable.',409);if(isset($p['pending_version'])&&!hash_equals(shipment_version([$submission['payload']]),(string)$p['pending_version']))throw new RuntimeException('This submission changed. Reopen it before approving.',409);}
   if(!empty($p['id'])){
    $id=filter_var($p['id'],FILTER_VALIDATE_INT);if(!$id)throw new InvalidArgumentException('Invalid shipment identifier.');
    $before=shipment_snapshot($id);if(!$before['header'])throw new RuntimeException('Shipment not found.',404);
    if($before['header']['kind']!==$kind)throw new InvalidArgumentException('Shipment type cannot be changed.');
    if(!hash_equals(shipment_version($before),(string)($p['version']??'')))throw new RuntimeException('This shipment changed after you opened it. Reopen it before editing.',409);
    $existing=array_column($before['items'],null,'id');$seenIds=[];
    foreach($clean as $line){$itemId=$line['_id'];if($itemId){if(!isset($existing[$itemId])||isset($seenIds[$itemId]))throw new InvalidArgumentException('A bilty does not belong to this shipment or was repeated.');if($existing[$itemId]['status']==='delivered'&&(int)$existing[$itemId]['service_advance']!==$line['service_advance'])throw new InvalidArgumentException('The loading / Suzuki advance cannot be changed after delivery.');$seenIds[$itemId]=true;}}
    if(count($seenIds)!==count($existing))throw new InvalidArgumentException('Existing bilties must remain in the shipment. Edit their details instead of removing them.');
    $earliest=one('SELECT MIN(d.dated) dated FROM deliveries d JOIN delivery_items di ON di.delivery_id=d.id JOIN items i ON i.id=di.item_id WHERE i.shipment_id=?',[$id])['dated']??null;
    if($earliest&&$dated>$earliest)throw new InvalidArgumentException('Arrival date cannot be later than an existing delivery.');
    run('UPDATE shipments SET dated=?,station_id=?,truck=?,driver=?,driver_mobile=?,driver_cnic=?,challan=?,truck_amount=?,commission=?,labour_bonus=?,munshi_bonus=?,remarks=? WHERE id=?',[$dated,$station,$truck,$driver,text($p,'driver_mobile',30),text($p,'driver_cnic',30),text($p,'challan',40),money($p,'truck_amount'),money($p,'commission'),$kind==='incoming'?money($p,'labour_bonus'):0,$kind==='incoming'?money($p,'munshi_bonus'):0,text($p,'remarks',500),$id]);
    foreach($clean as $line){$itemId=$line['_id'];unset($line['_id']);$keys=array_keys($line);if($itemId){if($kind==='incoming')shipment_correct_delivery_customer((int)$itemId,(string)$existing[$itemId]['account_id'],(string)$line['account_id'],current_user());run('UPDATE items SET '.implode(',',array_map(fn($key)=>$key.'=?',$keys)).' WHERE id=? AND shipment_id=?',[...array_values($line),$itemId,$id]);}else{run('INSERT INTO items(shipment_id,'.implode(',',$keys).') VALUES('.implode(',',array_fill(0,count($keys)+1,'?')).')',[$id,...array_values($line)]);}}
    run('CREATE TABLE IF NOT EXISTS shipment_revisions(id INTEGER PRIMARY KEY,shipment_id INTEGER NOT NULL,actor TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,before_json TEXT NOT NULL,after_json TEXT NOT NULL)');
    run('INSERT INTO shipment_revisions(shipment_id,actor,before_json,after_json) VALUES(?,?,?,?)',[$id,$_SESSION['username'],json_encode($before,JSON_THROW_ON_ERROR),json_encode(shipment_snapshot($id),JSON_THROW_ON_ERROR)]);
    if($kind==='incoming')incoming_advance_post((int)$id,$before['header']['reference'],$dated,array_sum(array_column($clean,'advance')),['dated'=>$before['header']['dated'],'amount'=>array_sum(array_column($before['items'],'advance')),'service_amount'=>array_sum(array_column($before['items'],'service_advance'))],array_sum(array_column($clean,'service_advance')));
    audit('updated',$kind,$id);return ['id'=>$id,'reference'=>$before['header']['reference']];
   }
   run('INSERT INTO shipments(kind,reference,dated,station_id,truck,driver,driver_mobile,driver_cnic,challan,truck_amount,commission,labour_bonus,munshi_bonus,remarks,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[$kind,'pending',$dated,$station,$truck,$driver,text($p,'driver_mobile',30),text($p,'driver_cnic',30),text($p,'challan',40),money($p,'truck_amount'),money($p,'commission'),$kind==='incoming'?money($p,'labour_bonus'):0,$kind==='incoming'?money($p,'munshi_bonus'):0,text($p,'remarks',500),$_SESSION['username']]);$id=(int)db()->lastInsertId();$ref=($kind==='incoming'?'IN-':'BK-').str_pad((string)$id,6,'0',STR_PAD_LEFT);run('UPDATE shipments SET reference=? WHERE id=?',[$ref,$id]);foreach($clean as $line){unset($line['_id']);$keys=array_keys($line);run('INSERT INTO items(shipment_id,'.implode(',',$keys).') VALUES('.implode(',',array_fill(0,count($keys)+1,'?')).')',[$id,...array_values($line)]);}if(!empty($p['pending_id'])){run("UPDATE incoming_submissions SET status='approved',approved_by=?,approved_at=CURRENT_TIMESTAMP,shipment_id=? WHERE id=? AND status='pending'",[$_SESSION['user_id'],$id,(int)$p['pending_id']]);audit('approved','incoming_submission',(int)$p['pending_id']);}if($kind==='incoming')incoming_advance_post($id,$ref,$dated,array_sum(array_column($clean,'advance')),null,array_sum(array_column($clean,'service_advance')));audit('created',$kind,$id);$result=['id'=>$id,'reference'=>$ref,'warnings'=>$warnings];if($offlineKey!==null)offline_shipment_remember($offlineKey,(int)$current['id'],$offlineHash,$result);return $result;});if(!isset($result['warnings']))$result['warnings']=$warnings;response($result,201);
 }
 if($action==='bilties'&&$method==='GET'){
  $groups=text($_GET,'lookup_groups',20);if(in_array($groups,['customer','party'],true)){
   $column=$groups==='customer'?'a.name':'i.party_to';$id=$groups==='customer'?'i.account_id':'i.party_to';$q=trim(text($_GET,'search',120));$args=[];$filter=" WHERE s.kind='incoming' AND i.status='pending' AND NOT EXISTS(SELECT 1 FROM delivery_submission_items ds WHERE ds.item_id=i.id) AND TRIM(COALESCE($column,''))<>''";
   if($q==='')response(['rows'=>[],'limited'=>false]);
   $pattern='%'.str_replace(['\\','%','_'],['\\\\','\\%','\\_'],$q).'%';$filter.=$groups==='customer'?" AND ($column LIKE ? ESCAPE '\\' OR $id LIKE ? ESCAPE '\\')":" AND $column LIKE ? ESCAPE '\\'";$args[]=$pattern;if($groups==='customer')$args[]=$pattern;
   $rows=query("SELECT $id id,$column name,COUNT(*) item_count FROM items i JOIN shipments s ON s.id=i.shipment_id LEFT JOIN accounts a ON a.id=i.account_id".$filter." GROUP BY $id,$column ORDER BY $column COLLATE NOCASE,$id LIMIT 4",$args);response(['rows'=>array_slice($rows,0,3),'limited'=>count($rows)>3]);
  }
  $where=' WHERE 1=1';$args=[];if(isset($_GET['bilty_exact'])){$where.=' AND i.bilty=?';$args[]=text($_GET,'bilty_exact',40,true);}$status=text($_GET,'status',20);if(in_array($status,['pending','delivered'],true)){$where.=' AND i.status=?';$args[]=$status;}
  if(!empty($_GET['kind'])){$where.=' AND s.kind=?';$args[]=text($_GET,'kind',10);}
  if(!empty($_GET['station_id'])){$where.=' AND s.station_id=?';$args[]=(int)$_GET['station_id'];}
  $customerArea=text($_GET,'customer_area',100);if($customerArea!==''){$where.=" AND TRIM(COALESCE(a.area,''))=? COLLATE NOCASE";$args[]=$customerArea;}
  if(!empty($_GET['account_id'])){$where.=' AND i.account_id=?';$args[]=text($_GET,'account_id',40);}
  if(isset($_GET['party_exact'])){$where.=' AND i.party_to=?';$args[]=text($_GET,'party_exact',100,true);}
  if(!empty($_GET['search'])){$where.=" AND (i.bilty LIKE ? ESCAPE '\' OR a.name LIKE ? ESCAPE '\' OR i.party_to LIKE ? ESCAPE '\' OR i.contact LIKE ? ESCAPE '\')";$args=[...$args,...array_fill(0,4,pattern())];}
  $where.=rangeWhere('s.dated',$args);$result=paged('items i JOIN shipments s ON s.id=i.shipment_id LEFT JOIN accounts a ON a.id=i.account_id LEFT JOIN stations st ON st.id=s.station_id',$where,$args,'i.*,s.reference,s.dated,s.kind,st.name station,a.name customer,a.area customer_area,(SELECT d.dated FROM delivery_items di JOIN deliveries d ON d.id=di.delivery_id WHERE di.item_id=i.id ORDER BY d.dated DESC,d.id DESC LIMIT 1) receiving_date,(SELECT d.receiver FROM delivery_items di JOIN deliveries d ON d.id=di.delivery_id WHERE di.item_id=i.id ORDER BY d.dated DESC,d.id DESC LIMIT 1) receiver_name,(SELECT submission_id FROM delivery_submission_items r WHERE r.item_id=i.id) delivery_submission_id','s.dated DESC,i.id DESC');$result['rows']=array_map(function($item){$item['offline_version']=offline_delivery_item_version($item);return goods_item($item,$item['kind']);},$result['rows']);response($result);
 }
 if($action==='deliveries'&&$method==='GET'){$args=[];$where=' WHERE 1=1';if(!empty($_GET['search'])){$where.=" AND (d.reference LIKE ? ESCAPE '\' OR d.receiver LIKE ? ESCAPE '\' OR d.mobile LIKE ? ESCAPE '\' OR EXISTS(SELECT 1 FROM delivery_items x JOIN items i ON i.id=x.item_id LEFT JOIN accounts a ON a.id=i.account_id WHERE x.delivery_id=d.id AND (i.bilty LIKE ? ESCAPE '\' OR i.party_to LIKE ? ESCAPE '\' OR a.name LIKE ? ESCAPE '\')))";$args=array_fill(0,6,pattern());}$where.=rangeWhere('d.dated',$args);$result=paged('deliveries d',$where,$args,'d.*,COALESCE((SELECT submitted_name FROM delivery_submissions ds WHERE ds.delivery_id=d.id),(SELECT a.actor FROM audit a WHERE a.entity=\'delivery\' AND a.action=\'created\' AND a.entity_id=CAST(d.id AS TEXT) ORDER BY a.id LIMIT 1)) recorded_by,(SELECT count(*) FROM delivery_items di WHERE di.delivery_id=d.id) item_count,(SELECT sum(bilty_received+service_received) FROM delivery_items di WHERE di.delivery_id=d.id) collected','d.dated DESC,d.id DESC');foreach($result['rows'] as &$row)if(!empty($row['cash_workflow'])){$totals=one('SELECT COALESCE(SUM(CASE WHEN balance>0 THEN balance ELSE 0 END),0) outstanding,COALESCE(SUM(CASE WHEN balance<0 THEN -balance ELSE 0 END),0) credit FROM delivery_cash_balances WHERE delivery_id=?',[$row['id']]);$count=(int)one('SELECT COUNT(*) n FROM delivery_cash_receipts WHERE delivery_id=?',[$row['id']])['n'];$row['cash_status']=one("SELECT id FROM cash_collection_submissions WHERE delivery_id=? AND status='pending'",[$row['id']])?'pending_approval':(!$count?'awaiting_cash':($totals['outstanding']>0?'customer_due':($totals['credit']>0?'customer_credit':'paid')));}unset($row);response($result);}
 if($action==='delivery'&&$method==='GET'){$id=(int)($_GET['id']??0);$d=one('SELECT * FROM deliveries WHERE id=?',[$id]);if(!$d)fail('Delivery not found.',404);$d['version']=shipment_version(delivery_snapshot($id));$d['items']=array_map(fn($item)=>goods_item($item,'incoming'),query('SELECT i.*,COALESCE(di.loading_charge,i.loading) loading,COALESCE(di.suzuki_charge,i.suzuki) suzuki,di.loading_charge delivery_loading,di.suzuki_charge delivery_suzuki,di.legacy_id delivery_source_id,di.discount,di.bilty_received,di.service_received,s.dated,s.reference,st.name station,a.name customer FROM delivery_items di JOIN items i ON i.id=di.item_id JOIN shipments s ON s.id=i.shipment_id LEFT JOIN stations st ON st.id=s.station_id LEFT JOIN accounts a ON a.id=i.account_id WHERE di.delivery_id=?',[$id]));
  if($d['legacy_id']!==null){
   $h=one("SELECT DOCNO,DATED,REC_DATE1,REC_NAME1,REC_CNIC1,REC_MOBILE1 FROM legacy_INH WHERE INHNO=? AND INTYPE='GD'",[$d['legacy_id']]);
   if($h){
    $d['print_header']=['reference'=>$h['DOCNO'],'dated'=>$h['DATED'],'received_date'=>$h['REC_DATE1'],'receiver'=>$h['REC_NAME1'],'cnic'=>$h['REC_CNIC1'],'mobile'=>$h['REC_MOBILE1']];
    $source=query("SELECT l.INDNO,l.BILLTYNO,l.PARTY_TO,l.QTY,l.STID,ls.STNAME station,l.BILLTY_AMT,l.GODOWN_CHG,l.LOADING_AMT,l.SUZUKI_KIRAYA,l.REC_BAMT,l.REC_SAMT,l.DISC_AMT,w.WTITLE customer FROM legacy_IND l JOIN legacy_WORKING w ON l.PLCODE=w.WLCODE AND l.PMCODE=w.WMCODE AND l.PWCODE=w.WCODE LEFT JOIN legacy_STATION ls ON ls.STID=l.STID WHERE l.INHNO=? ORDER BY l.INDNO",[$d['legacy_id']]);
    $d['print_items']=array_map(function($r){$line=['bilty'=>(string)$r['BILLTYNO'],'party_to'=>$r['PARTY_TO'],'qty'=>$r['QTY'],'customer'=>$r['customer'],'source_id'=>$r['INDNO'],'station'=>$r['station']];foreach(['bilty_amount'=>'BILLTY_AMT','godown'=>'GODOWN_CHG','loading'=>'LOADING_AMT','suzuki'=>'SUZUKI_KIRAYA','bilty_received'=>'REC_BAMT','service_received'=>'REC_SAMT','discount'=>'DISC_AMT'] as $key=>$column)$line[$key]=(int)round((float)($r[$column]??0)*100);return $line;},$source);
   }
  }
  if(isset($d['print_items'])){
   foreach($d['print_items'] as &$printLine){foreach($d['items'] as &$item){if((string)$item['delivery_source_id']!==(string)$printLine['source_id'])continue;
    foreach(['discount','bilty_received','service_received'] as $key)$printLine[$key]=$item[$key];
    if($item['delivery_loading']!==null)$printLine['loading']=(int)$item['delivery_loading'];
    if($item['delivery_suzuki']!==null)$printLine['suzuki']=(int)$item['delivery_suzuki'];
   }unset($item);}unset($printLine);
   if(one("SELECT id FROM delivery_revisions WHERE delivery_id=? LIMIT 1",[$id]))$d['print_header']=['reference'=>$d['reference'],'dated'=>$d['dated'],'received_date'=>$d['dated'],'receiver'=>$d['receiver'],'cnic'=>$d['cnic'],'mobile'=>$d['mobile']];
  }
  if(!empty($d['cash_workflow'])){$invoice=delivery_cash_invoice($id);$frozen=[];foreach(query('SELECT di.item_id,c.*,a.name customer FROM delivery_cash_lines c JOIN delivery_items di ON di.id=c.delivery_item_id JOIN accounts a ON a.id=c.account_id WHERE c.delivery_id=?',[$id]) as $line)$frozen[$line['item_id']]=$line;foreach($d['items'] as &$item){$line=$frozen[$item['id']]??null;if($line){foreach(['account_id','customer','party_to','bilty','bilty_amount','godown','advance'] as $key)$item[$key]=$line[$key];$item['total']=(int)$line['bilty_amount']+(int)$line['godown'];}}unset($item);$d['cash_summary']=array_intersect_key($invoice,array_flip(['due','received','outstanding','credit','status']));$d['cash_started']=$invoice['header']['posted_voucher_id']!==null||!empty($invoice['header']['assessment_complete']);}
  $printBalances=delivery_print_balances($id,$current);foreach($d['items'] as &$item)$item=array_merge($item,$printBalances['items'][$item['id']]??[]);unset($item);if(isset($d['print_items'])){foreach($d['print_items'] as &$item)$item=array_merge($item,$printBalances['source'][$item['source_id']]??[]);unset($item);}
  $d['previous_collections']=query('SELECT c.amount,r.dated,d.reference FROM delivery_customer_collections c JOIN delivery_cash_receipts r ON r.id=c.receipt_id JOIN deliveries d ON d.id=r.delivery_id WHERE c.source_delivery_id=? ORDER BY r.dated,r.id',[$id]);
  response($d);}
 if($action==='update_delivery'&&$method==='POST'){
  $id=(int)($p['id']??0);$dated=day($p);$receiver=text($p,'receiver',100,true);$lines=$p['items']??[];
  if(!is_array($lines)||count($lines)<1||count($lines)>1000)fail('Keep between 1 and 1000 bilties in the delivery.');
  $clean=[];foreach($lines as $line){$itemId=filter_var($line['id']??null,FILTER_VALIDATE_INT);if(!$itemId||isset($clean[$itemId]))fail('Each delivery bilty must appear once.');$clean[$itemId]=['discount'=>money($line,'discount'),'bilty_received'=>money($line,'bilty_received'),'service_received'=>money($line,'service_received'),'loading'=>array_key_exists('loading',$line)?money($line,'loading'):null,'suzuki'=>array_key_exists('suzuki',$line)?money($line,'suzuki'):null];}
  $warnings=[];$result=transaction(function()use($p,$id,$dated,$receiver,$clean,&$warnings){
   $before=delivery_snapshot($id);if(!$before['header'])throw new InvalidArgumentException('Delivery not found.');
   if(!hash_equals(shipment_version($before),(string)($p['version']??'')))throw new RuntimeException('This delivery changed after you opened it. Reopen it before editing.',409);
   $cashStarted=false;if(!empty($before['header']['cash_workflow'])){$cashInvoice=one('SELECT posted_voucher_id,assessment_complete FROM delivery_cash_invoices WHERE delivery_id=?',[$id]);$cashStarted=$cashInvoice['posted_voucher_id']!==null||(int)$cashInvoice['assessment_complete']===1;$savedLines=array_column($before['items'],null,'item_id');foreach($clean as $itemId=>&$line){if($line['bilty_received']||$line['service_received'])throw new InvalidArgumentException('Record cash in Delivery Cash Receiving after saving the handover.');$original=$savedLines[$itemId]??null;if($cashStarted&&$original&&($line['discount']!=(int)$original['discount']||($line['loading']!==null&&$line['loading']!=(int)$original['loading_charge'])||($line['suzuki']!==null&&$line['suzuki']!=(int)$original['suzuki_charge'])))throw new RuntimeException('Cash processing has started. Delivery charges and customer allocations are locked.',409);if($original){$line['bilty_received']=(int)$original['bilty_received'];$line['service_received']=(int)$original['service_received'];}}unset($line);if($cashStarted&&$dated!==$before['header']['dated'])throw new RuntimeException('Cash processing has started. The handover date is locked.',409);}
   $existing=array_column($before['items'],null,'item_id');if(array_diff_key($existing,$clean)||array_diff_key($clean,$existing))throw new InvalidArgumentException('Keep the original bilties in this delivery.');
   foreach($clean as $itemId=>$line){$item=one('SELECT i.*,s.dated FROM items i JOIN shipments s ON s.id=i.shipment_id WHERE i.id=?',[$itemId]);if($dated<$item['dated'])throw new InvalidArgumentException('Delivery date cannot be earlier than arrival.');if((int)$item['advance']>0&&$line['discount']!==(int)$existing[$itemId]['discount'])throw new InvalidArgumentException('Discount cannot be changed for a bilty with a bilty advance.');if($line['discount']+$line['bilty_received']>max(0,goods_total($item,'incoming')-(int)$item['advance']))$warnings[]='Bilty '.$item['bilty'].': cash plus discount is above the remaining bilty amount.';if($line['service_received']>($line['loading']??$existing[$itemId]['loading_charge']??$item['loading'])+($line['suzuki']??$existing[$itemId]['suzuki_charge']??$item['suzuki']))$warnings[]='Bilty '.$item['bilty'].': service cash is greater than loading plus Suzuki charges.';}
   run('UPDATE deliveries SET dated=?,receiver=?,mobile=?,cnic=?,remarks=? WHERE id=?',[$dated,$receiver,text($p,'mobile',30),text($p,'cnic',30),text($p,'remarks',500),$id]);
   foreach($clean as $itemId=>$line)run('UPDATE delivery_items SET discount=?,bilty_received=?,service_received=?,loading_charge=COALESCE(?,loading_charge),suzuki_charge=COALESCE(?,suzuki_charge) WHERE delivery_id=? AND item_id=?',[$line['discount'],$line['bilty_received'],$line['service_received'],$line['loading'],$line['suzuki'],$id,$itemId]);
   if(!empty($before['header']['cash_workflow'])&&!$cashStarted)sync_delivery_cash_invoice($id);
   run('INSERT INTO delivery_revisions(delivery_id,actor,before_json,after_json) VALUES(?,?,?,?)',[$id,$_SESSION['username'],json_encode($before,JSON_THROW_ON_ERROR),json_encode(delivery_snapshot($id),JSON_THROW_ON_ERROR)]);audit('updated','delivery',$id);
   return ['id'=>$id,'reference'=>$before['header']['reference']];
  });$result['warnings']=$warnings;response($result);
 }
 if($action==='save_delivery'&&$method==='POST')response(create_delivery_entry($p,$current),201);
 if($action==='vouchers'&&$method==='GET'){$args=[];$w=' WHERE 1=1';if(!empty($_GET['search'])){$w.=" AND (v.reference LIKE ? ESCAPE '\' OR v.memo LIKE ? ESCAPE '\')";$args=[pattern(),pattern()];}$w.=rangeWhere('v.dated',$args);response(paged('vouchers v',$w,$args,'v.*,(SELECT sum(debit) FROM voucher_lines l WHERE l.voucher_id=v.id) amount','v.dated DESC,v.id DESC'));}
 if($action==='voucher'&&$method==='GET'){$v=one('SELECT * FROM vouchers WHERE id=?',[(int)($_GET['id']??0)]);if(!$v)fail('Voucher not found.',404);$v['lines']=query('SELECT l.*,a.name account FROM voucher_lines l JOIN accounts a ON a.id=l.account_id WHERE voucher_id=?',[$v['id']]);response($v);}
 if($action==='save_voucher'&&$method==='POST'){
  $kind=text($p,'kind',2,true);if(!in_array($kind,['RV','PV','JV'],true))fail('Invalid voucher type.');$dated=day($p);$memo=text($p,'memo',500,true);$lines=$p['lines']??[];if(!is_array($lines)||count($lines)<2||count($lines)>50)fail('A voucher needs between 2 and 50 account lines.');$debit=0;$credit=0;$clean=[];
  foreach($lines as $l){$a=text($l,'account_id',40,true);if(!one("SELECT id FROM accounts WHERE id=? AND status='A'",[$a]))fail('Select an active account.');$dr=money($l,'debit');$cr=money($l,'credit');if(($dr>0)==($cr>0))fail('Each line needs either a debit or a credit.');$debit+=$dr;$credit+=$cr;$clean[]=[$a,$dr,$cr];}if($debit!==$credit||$debit===0)fail('Debits and credits must balance.');
  if($kind!=='JV'){$cash=array_filter($clean,fn($l)=>str_starts_with($l[0],'1-101-')||str_starts_with($l[0],'1-106-'));if(!$cash)fail('Receipt and payment vouchers need a cash or bank account.');$net=array_sum(array_column($cash,1))-array_sum(array_column($cash,2));if(($kind==='RV'&&$net<=0)||($kind==='PV'&&$net>=0))fail('The cash/bank direction does not match the voucher type.');}
  $r=transaction(function()use($kind,$dated,$memo,$clean){run('INSERT INTO vouchers(reference,kind,dated,memo,created_by) VALUES(?,?,?,?,?)',['pending-'.bin2hex(random_bytes(8)),$kind,$dated,$memo,$_SESSION['username']]);$id=(int)db()->lastInsertId();$ref=$kind.'-'.str_pad((string)$id,6,'0',STR_PAD_LEFT);run('UPDATE vouchers SET reference=? WHERE id=?',[$ref,$id]);foreach($clean as $l)run('INSERT INTO voucher_lines(voucher_id,account_id,debit,credit) VALUES(?,?,?,?)',[$id,...$l]);audit('posted','voucher',$id);return ['id'=>$id,'reference'=>$ref];});response($r,201);
 }
 if($action==='ledger'&&$method==='GET'){
  $account=one('SELECT * FROM accounts WHERE id=?',[text($_GET,'account_id',40,true)]);if(!$account)fail('Account not found.',404);
  $historyStart=one("SELECT value FROM meta WHERE key='history_start'")['value']??'2017-10-28';
  $from=day(['dated'=>$_GET['from']??$historyStart]);$to=day(['dated'=>$_GET['to']??date('Y-m-d')]);if($from>$to)fail('Start date must be before end date.');
  $until=(new DateTimeImmutable($to))->modify('+1 day')->format('Y-m-d');
  $source=text($_GET,'source',20)?:'all';if(!in_array($source,['all','original','new'],true))fail('Choose a valid ledger source.');
  $original="SELECT dated,kind,reference,memo,debit,credit,COALESCE(sequence,source_rowid) seq,source_rowid row_id,NULL voucher_id,'Original' source,0 source_order FROM historical_ledger WHERE account_id=?";
  $new="SELECT v.dated,v.kind,v.reference,v.memo,l.debit,l.credit,l.id seq,l.id row_id,v.id voucher_id,'New app' source,1 source_order FROM voucher_lines l JOIN vouchers v ON v.id=l.voucher_id WHERE l.account_id=?";
  $entries=$source==='original'?$original:($source==='new'?$new:$original.' UNION ALL '.$new);
  $ids=$source==='all'?[$account['id'],$account['id']]:[$account['id']];
  $stats=one('WITH entries AS ('.$entries.') SELECT count(*) all_time_count,min(dated) first_date,max(dated) last_date,coalesce(sum(CASE WHEN dated<? THEN debit-credit ELSE 0 END),0) prior_net,coalesce(sum(CASE WHEN dated>=? AND dated<? THEN debit ELSE 0 END),0) debit,coalesce(sum(CASE WHEN dated>=? AND dated<? THEN credit ELSE 0 END),0) credit,sum(CASE WHEN dated>=? AND dated<? THEN 1 ELSE 0 END) period_count FROM entries',[...$ids,$from,$from,$until,$from,$until,$from,$until]);
  $legacy=one("SELECT WOPBALDR,WOPBALCR FROM legacy_WORKING WHERE WLCODE||'-'||WMCODE||'-'||WCODE=? ORDER BY ACPCODE DESC LIMIT 1",[$account['id']]);
  $base=$source==='original'?($legacy?(int)round((float)$legacy['WOPBALDR']*100)-(int)round((float)$legacy['WOPBALCR']*100):0):($source==='new'&&$legacy?0:(int)$account['opening_dr']-(int)$account['opening_cr']);
  $opening=$base+(int)$stats['prior_net'];$total=(int)$stats['period_count'];$page=max(0,min(max(0,(int)ceil($total/30)-1),(int)($_GET['page']??0)));
  $rows=query('WITH entries AS ('.$entries.'), period AS (SELECT * FROM entries WHERE dated>=? AND dated<?), running AS (SELECT *,?+SUM(debit-credit) OVER(ORDER BY dated,source_order,seq,row_id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) balance FROM period) SELECT * FROM running ORDER BY dated DESC,source_order DESC,seq DESC,row_id DESC LIMIT 30 OFFSET '.($page*30),[...$ids,$from,$until,$opening]);
  // Attach only directly linked details; accounting values and running balance
  // remain the voucher/ledger amounts and are never multiplied by joins.
  foreach($rows as &$row){$row['goods_details']=[];if($row['source']!=='New app')continue;$voucher=one('SELECT voucher_id FROM voucher_lines WHERE id=?',[(int)$row['row_id']]);if(!$voucher)continue;
   $row['goods_details']=query("SELECT DISTINCT b.bilty,i.qty,b.godown FROM delivery_cash_receipts r JOIN delivery_cash_receipt_lines rl ON rl.receipt_id=r.id JOIN delivery_cash_lines b ON b.delivery_item_id=rl.delivery_item_id JOIN delivery_items di ON di.id=b.delivery_item_id JOIN items i ON i.id=di.item_id WHERE r.voucher_id=? AND b.account_id=? AND rl.bilty_received<>0 ORDER BY b.bilty",[$voucher['voucher_id'],$account['id']]);
   if(!$row['goods_details'])$row['goods_details']=query('SELECT b.bilty,i.qty,b.godown FROM delivery_cash_invoices c JOIN delivery_cash_lines b ON b.delivery_id=c.delivery_id JOIN delivery_items di ON di.id=b.delivery_item_id JOIN items i ON i.id=di.item_id WHERE c.posted_voucher_id=? AND b.account_id=? ORDER BY b.delivery_item_id',[$voucher['voucher_id'],$account['id']]);
  }unset($row);
  response(['account'=>$account,'source'=>$source,'backup_date'=>one("SELECT value FROM meta WHERE key='backup_date'")['value']??null,'from'=>$from,'to'=>$to,'history_start'=>$historyStart,'first_date'=>$stats['first_date'],'last_date'=>$stats['last_date'],'all_time_count'=>(int)$stats['all_time_count'],'opening'=>$opening,'closing'=>$opening+(int)$stats['debit']-(int)$stats['credit'],'debit'=>(int)$stats['debit'],'credit'=>(int)$stats['credit'],'rows'=>$rows,'total'=>$total,'page'=>$page,'page_size'=>30,'notice'=>'Original ledger entries are stored in this application database alongside new vouchers. Historical balances still need reconciliation. New delivery cash processing posts linked assessment and receipt vouchers; historical goods records are unchanged.']);
 }
 if($action==='cash_book_entry'&&$method==='GET'){
  $source=text($_GET,'source',20,true);$accountId=text($_GET,'account_id',40,true);$rowId=filter_var($_GET['row_id']??null,FILTER_VALIDATE_INT);
  if(!$rowId||!in_array($source,['Original','New app'],true))fail('Choose a valid cash-book entry.');
  if($source==='Original'){$entry=one('SELECT dated,kind,reference,memo,debit,credit,sequence,source_rowid FROM historical_ledger WHERE source_rowid=? AND account_id=?',[$rowId,$accountId]);if(!$entry)fail('Cash-book entry not found.',404);response(['source'=>'Original','account_id'=>$accountId,'entry'=>$entry,'voucher'=>null,'delivery'=>null,'items'=>[]]);}
  $line=one('SELECT l.voucher_id FROM voucher_lines l WHERE l.id=? AND l.account_id=?',[$rowId,$accountId]);if(!$line)fail('Cash-book entry not found.',404);
  $voucher=one('SELECT * FROM vouchers WHERE id=?',[$line['voucher_id']]);if(!$voucher)fail('Voucher not found.',404);
  $voucher['lines']=query('SELECT l.*,a.name account FROM voucher_lines l JOIN accounts a ON a.id=l.account_id WHERE l.voucher_id=? ORDER BY l.id',[$voucher['id']]);
  $receipts=query('SELECT r.*,d.reference delivery_reference,d.dated delivery_dated,d.receiver,d.mobile,d.cnic,d.remarks delivery_remarks FROM delivery_cash_receipts r JOIN deliveries d ON d.id=r.delivery_id WHERE r.voucher_id=? ORDER BY r.id',[$voucher['id']]);
  $delivery=null;$items=[];
  if($receipts){
   $delivery=$receipts[0];
   foreach($receipts as $receipt){$items=[...$items,...query("SELECT l.*,b.bilty,b.party_to,b.bilty_amount,b.godown,b.advance,b.bilty_due,b.service_due,COALESCE(b.service_advance,i.service_advance,0) service_advance,a.name customer,di.discount,di.loading_charge,di.suzuki_charge,i.qty,i.detail,s.dated arrival_date,s.reference arrival_reference,st.name station,d.reference delivery_reference FROM delivery_cash_receipt_lines l JOIN delivery_cash_receipts r ON r.id=l.receipt_id JOIN deliveries d ON d.id=r.delivery_id JOIN delivery_cash_lines b ON b.delivery_item_id=l.delivery_item_id JOIN accounts a ON a.id=b.account_id JOIN delivery_items di ON di.id=b.delivery_item_id JOIN items i ON i.id=di.item_id JOIN shipments s ON s.id=i.shipment_id LEFT JOIN stations st ON st.id=s.station_id WHERE l.receipt_id=? ORDER BY l.delivery_item_id",[$receipt['id']])];}
  }elseif(preg_match('/\bDL-\d{6}\b/',$voucher['memo'],$match)){
   $delivery=one('SELECT id,reference,dated,receiver,mobile,cnic,remarks delivery_remarks FROM deliveries WHERE reference=?',[$match[0]]);
   if($delivery)$items=query("SELECT b.delivery_item_id,b.bilty,b.party_to,b.bilty_amount,b.godown,b.advance,b.bilty_due,b.service_due,COALESCE(b.service_advance,i.service_advance,0) service_advance,a.name customer,di.discount,di.loading_charge,s.dated arrival_date,s.reference arrival_reference,st.name station,di.bilty_received,di.service_received,i.qty,i.detail,d.reference delivery_reference FROM delivery_cash_lines b JOIN deliveries d ON d.id=b.delivery_id JOIN accounts a ON a.id=b.account_id JOIN delivery_items di ON di.id=b.delivery_item_id JOIN items i ON i.id=di.item_id JOIN shipments s ON s.id=i.shipment_id LEFT JOIN stations st ON st.id=s.station_id WHERE b.delivery_id=? ORDER BY b.delivery_item_id",[$delivery['id']]);
  }
  $booking=in_array($voucher['kind'],['PV','RV'],true)?one('SELECT b.id,b.bilty,b.qty,b.detail,b.sender,b.sender_phone,b.receiver,b.receiver_phone,b.freight,b.labour,b.godown,b.expense,b.advance,s.name station FROM booking_goods b JOIN stations s ON s.id=b.station_id WHERE b.'.($voucher['kind']==='PV'?'expense_voucher_id':'advance_voucher_id').'=?',[$voucher['id']]):null;
  response(['source'=>'New app','account_id'=>$accountId,'voucher'=>$voucher,'delivery'=>$delivery,'items'=>$items,'receipts'=>$receipts,'booking'=>$booking]);
 }
 if($action==='financial_report'&&$method==='GET'){
  $report=text($_GET,'report',24,true);if(!in_array($report,['trial','balances','daybook','journal','vouchers','profit'],true))fail('Choose an available report.');
  $from=day(['dated'=>$_GET['from']??one("SELECT value FROM meta WHERE key='history_start'")['value']??'2017-10-28']);$to=day(['dated'=>$_GET['to']??date('Y-m-d')]);if($from>$to)fail('Start date must be before end date.');
  if($report==='profit'){
   $shipments=query("SELECT s.kind,s.truck_amount,s.commission,s.labour_bonus,s.munshi_bonus,COALESCE(SUM(i.bilty_amount),0) bilty,COALESCE(SUM(i.godown),0) godown,COALESCE(SUM(i.advance),0) advance,COALESCE(SUM(i.qty),0) quantity FROM shipments s LEFT JOIN items i ON i.shipment_id=s.id WHERE s.dated>=? AND s.dated<=? AND s.reference NOT LIKE 'OPENING-%' GROUP BY s.id",[$from,$to]);
   $shahG=0;$income=['truck'=>0,'godown'=>0,'labour_bonus_addback'=>0,'booking_commission'=>0,'booking_bilty'=>0];foreach($shipments as $row){if($row['kind']==='incoming'){$income['truck']+=(int)$row['truck_amount'];$income['godown']+=(int)$row['godown'];$shahG+=(int)$row['quantity']*100;}elseif($row['kind']==='booking'){$income['booking_commission']+=(int)$row['commission'];$income['booking_bilty']+=(int)$row['bilty'];}}
   $expenses=query("SELECT a.id,a.name,a.group_code,a.group_name,COALESCE(SUM(e.debit-e.credit),0) amount FROM accounts a LEFT JOIN (SELECT account_id,dated,debit,credit FROM historical_ledger UNION ALL SELECT l.account_id,v.dated,l.debit,l.credit FROM voucher_lines l JOIN vouchers v ON v.id=l.voucher_id) e ON e.account_id=a.id AND e.dated>=? AND e.dated<=? WHERE (a.id LIKE '4-%' OR a.id LIKE '5-%') GROUP BY a.id ORDER BY a.group_code,a.name COLLATE NOCASE,a.id",[$from,$to]);
   $incomeAccounts=query("SELECT a.id,a.name,a.group_code,a.group_name,COALESCE(SUM(CASE WHEN e.source='new' THEN e.credit-e.debit ELSE 0 END),0) posted,COALESCE(SUM(CASE WHEN e.source='original' THEN e.credit-e.debit ELSE 0 END),0) original FROM accounts a LEFT JOIN (SELECT account_id,dated,debit,credit,'original' source FROM historical_ledger UNION ALL SELECT l.account_id,v.dated,l.debit,l.credit,'new' source FROM voucher_lines l JOIN vouchers v ON v.id=l.voucher_id) e ON e.account_id=a.id AND e.dated>=? AND e.dated<=? WHERE a.id LIKE '3-%' GROUP BY a.id ORDER BY a.group_code,a.name COLLATE NOCASE,a.id",[$from,$to]);
   $historicalIncomeCount=(int)(one("SELECT COUNT(*) n FROM historical_ledger WHERE account_id LIKE '3-%' AND dated>=? AND dated<=?",[$from,$to])['n']??0);
   $historicalShipmentCount=(int)(one("SELECT COUNT(*) n FROM shipments WHERE legacy_id IS NOT NULL AND dated>=? AND dated<=?",[$from,$to])['n']??0);
   $serviceReceipts=one('SELECT COALESCE(SUM(l.loading_received),0) loading,COALESCE(SUM(l.suzuki_received),0) suzuki FROM delivery_cash_receipt_lines l JOIN delivery_cash_receipts r ON r.id=l.receipt_id WHERE r.dated>=? AND r.dated<=?',[$from,$to]);$loading=(int)($serviceReceipts['loading']??0);$suzuki=(int)($serviceReceipts['suzuki']??0);
   $deliveryDiscount=(int)(one("SELECT COALESCE(SUM(di.discount-COALESCE(w.amount,0)),0) amount FROM delivery_items di JOIN deliveries d ON d.id=di.delivery_id LEFT JOIN (SELECT delivery_item_id,SUM(amount) amount FROM wasooli_discounts GROUP BY delivery_item_id) w ON w.delivery_item_id=di.id WHERE d.dated>=? AND d.dated<=? AND d.reference NOT LIKE 'OPENING-%'",[$from,$to])['amount']??0);
   $wasooliDiscount=(int)(one('SELECT COALESCE(SUM(w.amount),0) amount FROM wasooli_discounts w JOIN wasooli_collections c ON c.id=w.collection_id WHERE c.dated>=? AND c.dated<=?',[$from,$to])['amount']??0);
   $serviceDiscounts=query('SELECT w.category,COALESCE(SUM(w.amount),0) amount FROM wasooli_service_discounts w JOIN wasooli_collections c ON c.id=w.collection_id WHERE c.dated>=? AND c.dated<=? GROUP BY w.category',[$from,$to]);
   $bookingSettlements=one("SELECT
    COALESCE(SUM(CASE WHEN l.account_id='3-301-BKC' THEN l.credit-l.debit ELSE 0 END),0) commission,
    COALESCE(SUM(CASE WHEN l.account_id='3-301-BKL' THEN l.credit-l.debit ELSE 0 END),0) labour,
    COALESCE(SUM(CASE WHEN l.account_id='3-301-BKG' THEN l.credit-l.debit ELSE 0 END),0) godown
    FROM voucher_lines l JOIN vouchers v ON v.id=l.voucher_id
    WHERE v.dated BETWEEN ? AND ? AND l.account_id IN ('3-301-BKC','3-301-BKL','3-301-BKG')",[$from,$to]);
   response(['booking_settlements'=>$bookingSettlements,'report'=>'profit','from'=>$from,'to'=>$to,'income'=>$income,'shah_g'=>$shahG,'expenses'=>$expenses,'income_accounts'=>$incomeAccounts,'loading_received'=>$loading,'suzuki_received'=>$suzuki,'delivery_discount_current'=>$deliveryDiscount,'wasooli_discount'=>$wasooliDiscount,'service_discounts'=>$serviceDiscounts,'historical_income_count'=>$historicalIncomeCount,'historical_shipment_count'=>$historicalShipmentCount]);
  }
  $until=(new DateTimeImmutable($to))->modify('+1 day')->format('Y-m-d');
  $entries="SELECT account_id,dated,kind,reference,memo,debit,credit,source_rowid row_id,'Original' source FROM historical_ledger UNION ALL SELECT l.account_id,v.dated,v.kind,v.reference,v.memo,l.debit,l.credit,l.id row_id,'New app' source FROM voucher_lines l JOIN vouchers v ON v.id=l.voucher_id";
  if(in_array($report,['trial','balances'],true)){
   $where=$report==='balances'?' WHERE a.customer=1':' WHERE 1=1';$args=[$from,$from,$until,$from,$until,$until];
   if(!empty($_GET['search'])){$where.=" AND (a.name LIKE ? ESCAPE '\\' OR a.id LIKE ? ESCAPE '\\')";$args[] = pattern();$args[] = pattern();}
   $base='WITH entries AS ('.$entries.'), totals AS (SELECT account_id,SUM(CASE WHEN dated<? THEN debit-credit ELSE 0 END) prior_net,SUM(CASE WHEN dated>=? AND dated<? THEN debit ELSE 0 END) debit,SUM(CASE WHEN dated>=? AND dated<? THEN credit ELSE 0 END) credit FROM entries WHERE dated<? GROUP BY account_id), balances AS (SELECT a.id,a.name,a.group_code,a.customer,a.opening_dr-a.opening_cr+COALESCE(t.prior_net,0) opening,COALESCE(t.debit,0) debit,COALESCE(t.credit,0) credit,a.opening_dr-a.opening_cr+COALESCE(t.prior_net,0)+COALESCE(t.debit,0)-COALESCE(t.credit,0) closing FROM accounts a LEFT JOIN totals t ON t.account_id=a.id'.$where.') ';
   $stats=one($base.'SELECT count(*) total,COALESCE(SUM(opening),0) opening,COALESCE(SUM(debit),0) debit,COALESCE(SUM(credit),0) credit,COALESCE(SUM(CASE WHEN closing>0 THEN closing ELSE 0 END),0) closing_dr,COALESCE(SUM(CASE WHEN closing<0 THEN -closing ELSE 0 END),0) closing_cr FROM balances',$args);
   $page=max(0,min(max(0,(int)ceil((int)$stats['total']/30)-1),(int)($_GET['page']??0)));
   $rows=query($base.'SELECT * FROM balances ORDER BY name COLLATE NOCASE,id LIMIT 30 OFFSET '.($page*30),$args);
   response(['report'=>$report,'from'=>$from,'to'=>$to,'rows'=>$rows,'stats'=>$stats,'total'=>(int)$stats['total'],'page'=>$page,'page_size'=>30]);
  }
  $where=' WHERE e.dated>=? AND e.dated<?';$args=[$from,$until];if($report==='journal')$where.=" AND e.kind='JV'";if($report==='vouchers')$where.=" AND e.source='New app'";
  if(!empty($_GET['search'])){$where.=" AND (e.reference LIKE ? ESCAPE '\\' OR e.memo LIKE ? ESCAPE '\\' OR a.name LIKE ? ESCAPE '\\' OR e.account_id LIKE ? ESCAPE '\\')";$args=[...$args,...array_fill(0,4,pattern())];}
  $base='WITH entries AS ('.$entries.') ';$join=' FROM entries e LEFT JOIN accounts a ON a.id=e.account_id'.$where;
  $stats=one($base.'SELECT count(*) total,COALESCE(SUM(e.debit),0) debit,COALESCE(SUM(e.credit),0) credit'.$join,$args);
  $page=max(0,min(max(0,(int)ceil((int)$stats['total']/30)-1),(int)($_GET['page']??0)));
  $rows=query($base.'SELECT e.*,a.name account'.$join.' ORDER BY e.dated DESC,e.source,e.row_id DESC LIMIT 30 OFFSET '.($page*30),$args);
  response(['report'=>$report,'from'=>$from,'to'=>$to,'rows'=>$rows,'stats'=>$stats,'total'=>(int)$stats['total'],'page'=>$page,'page_size'=>30]);
 }
 if($action==='imported_tables'&&$method==='GET'){
  $tables=query("SELECT name FROM sqlite_master WHERE type='table' AND name GLOB 'legacy_*' ORDER BY name");
  foreach($tables as &$t){$t['count']=(int)one('SELECT count(*) n FROM "'.$t['name'].'"')['n'];$t['label']=substr($t['name'],7);}unset($t);
  response(['tables'=>$tables,'ledger_rows'=>(int)one('SELECT count(*) n FROM historical_ledger')['n'],'incomplete_account_rows'=>(int)one('SELECT count(*) n FROM historical_ledger WHERE account_id IS NULL')['n'],'undated_ledger_rows'=>(int)one('SELECT count(*) n FROM historical_ledger WHERE dated IS NULL')['n'],'source_archive'=>one("SELECT value FROM meta WHERE key='source_archive'")['value']??'']);
 }
 if($action==='imported_rows'&&$method==='GET'){
  $table=text($_GET,'table',60,true);if(!preg_match('/^legacy_[A-Z_]+$/D',$table)||!one("SELECT name FROM sqlite_master WHERE type='table' AND name=?",[$table]))fail('Choose an imported table.');
  $cols=query('PRAGMA table_info("'.$table.'")');$where='';$params=[];
  if(!empty($_GET['search'])){$where=' WHERE '.implode(' OR ',array_map(fn($c)=>"CAST(\"".$c['name']."\" AS TEXT) LIKE ? ESCAPE '!'",$cols));$term='%'.str_replace(['!','%','_'],['!!','!%','!_'],mb_substr((string)$_GET['search'],0,120)).'%';$params=array_fill(0,count($cols),$term);}
  $r=paged('"'.$table.'"',$where,$params,'rowid _source_row,*','rowid');$r['columns']=array_column($cols,'name');response($r);
 }
 if($action==='account_groups'&&$method==='GET')response(query('SELECT MLCODE,MCODE,MTITLE FROM legacy_MAIN ORDER BY MLCODE,MCODE'));
 if($action==='save_account'&&$method==='POST'){
  $name=text($p,'name',100,true);$group=text($p,'group',12,true);$parts=explode('-',$group);if(count($parts)!==2)fail('Choose an account group.');
  $statement=db()->prepare('SELECT * FROM legacy_MAIN WHERE MLCODE=? AND MCODE=?');$statement->execute($parts);$groupRow=$statement->fetch();if(!$groupRow)fail('Choose an existing account group.');
  $dr=money($p,'opening_dr');$cr=money($p,'opening_cr');if($dr&&$cr)fail('Enter an opening balance on one side only.');
  $id=transaction(function()use($p,$name,$parts,$groupRow,$dr,$cr){$prefix=$parts[0].'-'.$parts[1].'-';$next=(int)one('SELECT max(CAST(substr(id,?) AS INTEGER)) n FROM accounts WHERE group_code=?',[strlen($prefix)+1,$parts[1]])['n']+1;do{$id=$prefix.str_pad((string)$next++,3,'0',STR_PAD_LEFT);}while(one('SELECT id FROM accounts WHERE id=?',[$id]));run('INSERT INTO accounts(id,name,group_code,group_name,customer,address,mobile,opening_dr,opening_cr) VALUES(?,?,?,?,?,?,?,?,?)',[$id,$name,$parts[1],$groupRow['MTITLE'],str_starts_with($groupRow['MTITLE'],'CUSTOMERS')?1:0,text($p,'address',200),text($p,'mobile',40),$dr,$cr]);audit('created','account',$id);return $id;});response(['id'=>$id],201);
 }
 if($action==='workspace_areas'&&$method==='GET')response(workspace_areas());
 if($action==='save_workspace_area'&&$method==='POST'){save_workspace_area($p);response(['ok'=>true]);}
 if($action==='stations'&&$method==='GET')response(query('SELECT * FROM stations ORDER BY name'));
 if($action==='save_station'&&$method==='POST'){$name=text($p,'name',100,true);$id=(int)($p['id']??0);transaction(function()use($p,$name,$id){if($id){if(!one('SELECT id FROM stations WHERE id=?',[$id]))throw new InvalidArgumentException('Station not found.');run('UPDATE stations SET name=?,address=? WHERE id=?',[$name,text($p,'address',300),$id]);}else{run('INSERT INTO stations(name,address) VALUES(?,?)',[$name,text($p,'address',300)]);$id=(int)db()->lastInsertId();}audit('saved','station',$id);});response(['ok'=>true]);}
 if($action==='backup_list'&&$method==='GET')response(backup_dashboard());
 if($action==='backup'&&$method==='POST'){set_time_limit(0);$result=create_workspace_backup();response([...$result,'filename'=>backup_filename($result['backup']),'message'=>'Verified backup saved.']);}
 if($action==='backup_restore'&&$method==='POST'){
  if(text($p,'confirmation',20)!=='RESTORE')fail('Type RESTORE to confirm.');
  if(!password_verify(text($p,'password',128,true),$current['password']))fail('Current password is incorrect.');
  $result=restore_workspace_backup(text($p,'backup_id',100,true),$current);$_SESSION=[];session_destroy();response($result);
 }
 if($action==='settings'&&$method==='GET')response(['user'=>$_SESSION['username'],'backup_date'=>one("SELECT value FROM meta WHERE key='backup_date'")['value']??'2026-10-31','meta'=>query('SELECT * FROM meta'),'audit'=>query('SELECT * FROM audit ORDER BY id DESC LIMIT 20')]);
 fail('This action was not found.',404);
}catch(JsonException){fail('Invalid JSON request.',400);}catch(InvalidArgumentException $e){fail($e->getMessage());}catch(RuntimeException $e){if(in_array($e->getCode(),[403,404,409,503],true))fail($e->getMessage(),$e->getCode());error_log('APG: '.$e->getMessage());fail('Unable to complete the request. No changes were saved.',500);}catch(Throwable $e){error_log('APG: '.$e->getMessage());fail('Unable to complete the request. No changes were saved.',500);}
