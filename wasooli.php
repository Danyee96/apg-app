<?php
declare(strict_types=1);

function migrate_wasooli(): void {
 if(one("SELECT value FROM meta WHERE key='wasooli_version'")){migrate_wasooli_collection_edits();migrate_wasooli_discounts();migrate_wasooli_service_discounts();return;}
 transaction(function(){
  run('CREATE TABLE IF NOT EXISTS wasooli_collections(id INTEGER PRIMARY KEY AUTOINCREMENT,request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,account_id TEXT NOT NULL REFERENCES accounts(id),operator_id INTEGER NOT NULL REFERENCES users(id),actor_id INTEGER NOT NULL REFERENCES users(id),dated TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),cash_account_id TEXT NOT NULL REFERENCES accounts(id),notes TEXT NOT NULL DEFAULT \'\',operator_entry_id INTEGER UNIQUE REFERENCES operator_cash_entries(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  run('CREATE TABLE IF NOT EXISTS wasooli_receipts(collection_id INTEGER NOT NULL REFERENCES wasooli_collections(id),receipt_id INTEGER NOT NULL UNIQUE REFERENCES delivery_cash_receipts(id),PRIMARY KEY(collection_id,receipt_id))');
  run('CREATE INDEX IF NOT EXISTS idx_wasooli_account ON wasooli_collections(account_id,id DESC)');
  run("INSERT OR IGNORE INTO meta(key,value) VALUES('wasooli_version','1')");
 });
 migrate_wasooli_collection_edits();migrate_wasooli_discounts();migrate_wasooli_service_discounts();
}
function migrate_customer_advances(): void {
 if(one("SELECT value FROM meta WHERE key='customer_advances_version' AND value='3'"))return;
 transaction(function(){
  run("CREATE TABLE IF NOT EXISTS customer_advances(collection_id INTEGER PRIMARY KEY REFERENCES wasooli_collections(id), account_id TEXT NOT NULL REFERENCES accounts(id), amount INTEGER NOT NULL CHECK(amount>0), voucher_id INTEGER NOT NULL UNIQUE REFERENCES vouchers(id))");
  run("CREATE INDEX IF NOT EXISTS idx_customer_advances_account ON customer_advances(account_id,collection_id)");
  run("CREATE TABLE IF NOT EXISTS customer_advance_allocations(collection_id INTEGER NOT NULL REFERENCES customer_advances(collection_id), delivery_item_id INTEGER NOT NULL REFERENCES delivery_items(id), amount INTEGER NOT NULL CHECK(amount>0), voucher_id INTEGER NOT NULL REFERENCES vouchers(id), PRIMARY KEY(collection_id,delivery_item_id))");
  run("CREATE INDEX IF NOT EXISTS idx_customer_advance_item ON customer_advance_allocations(delivery_item_id)");
  run("INSERT OR IGNORE INTO accounts(id,name,group_code,group_name,customer) VALUES('SYS-CUSTOMER-ADVANCE','Customer advances','SYS-ADVANCES','CUSTOMER ADVANCES',0)");
  run("CREATE TABLE IF NOT EXISTS customer_advance_changes(collection_id INTEGER NOT NULL REFERENCES customer_advances(collection_id), amount INTEGER NOT NULL, voucher_id INTEGER PRIMARY KEY REFERENCES vouchers(id))");
  run("CREATE TABLE IF NOT EXISTS customer_advance_reversals(collection_id INTEGER NOT NULL REFERENCES customer_advances(collection_id), delivery_item_id INTEGER NOT NULL REFERENCES delivery_items(id), amount INTEGER NOT NULL, voucher_id INTEGER PRIMARY KEY REFERENCES vouchers(id))");
  run("CREATE TABLE IF NOT EXISTS customer_advance_applications(collection_id INTEGER NOT NULL REFERENCES customer_advances(collection_id), delivery_item_id INTEGER NOT NULL REFERENCES delivery_items(id), amount INTEGER NOT NULL, voucher_id INTEGER PRIMARY KEY REFERENCES vouchers(id))");
  run("INSERT OR IGNORE INTO customer_advance_applications SELECT collection_id,delivery_item_id,amount,voucher_id FROM customer_advance_allocations");
  run("INSERT OR REPLACE INTO meta VALUES('customer_advances_version','3')");

 });
}
function customer_advance_entries(string $account): array {
 return query("SELECT a.collection_id,a.amount,c.dated,a.amount+COALESCE((SELECT SUM(ch.amount) FROM customer_advance_changes ch WHERE ch.collection_id=a.collection_id),0)-COALESCE((SELECT SUM(x.amount) FROM customer_advance_allocations x WHERE x.collection_id=a.collection_id),0) remaining FROM customer_advances a JOIN wasooli_collections c ON c.id=a.collection_id WHERE a.account_id=? ORDER BY a.collection_id",[$account]);
}
function customer_advance_history(string $account): array {
 return query('SELECT x.amount,v.dated,d.reference,i.bilty FROM customer_advance_applications x JOIN customer_advances a ON a.collection_id=x.collection_id JOIN delivery_items di ON di.id=x.delivery_item_id JOIN deliveries d ON d.id=di.delivery_id JOIN items i ON i.id=di.item_id JOIN vouchers v ON v.id=x.voucher_id WHERE a.account_id=? UNION ALL SELECT -x.amount,v.dated,d.reference,i.bilty FROM customer_advance_reversals x JOIN customer_advances a ON a.collection_id=x.collection_id JOIN delivery_items di ON di.id=x.delivery_item_id JOIN deliveries d ON d.id=di.delivery_id JOIN items i ON i.id=di.item_id JOIN vouchers v ON v.id=x.voucher_id WHERE a.account_id=? ORDER BY 2 DESC',[$account,$account]);
}
function reverse_customer_advance_allocation(array $allocation,int $amount,string $dated): void {
 $voucher=unified_journal($dated,'Customer advance allocation reversed',[unified_entry($allocation['account_id'],$amount),unified_entry('SYS-CUSTOMER-ADVANCE',-$amount)]);
 run('INSERT INTO customer_advance_reversals VALUES(?,?,?,?)',[$allocation['collection_id'],$allocation['delivery_item_id'],$amount,$voucher]);
 if($amount===(int)$allocation['amount'])run('DELETE FROM customer_advance_allocations WHERE collection_id=? AND delivery_item_id=?',[$allocation['collection_id'],$allocation['delivery_item_id']]);
 else run('UPDATE customer_advance_allocations SET amount=amount-? WHERE collection_id=? AND delivery_item_id=?',[$amount,$allocation['collection_id'],$allocation['delivery_item_id']]);
 run('UPDATE delivery_items SET bilty_received=bilty_received-? WHERE id=?',[$amount,$allocation['delivery_item_id']]);
}
function reverse_bilty_advance(int $itemId): void {
 foreach(query('SELECT x.*,a.account_id FROM customer_advance_allocations x JOIN customer_advances a USING(collection_id) WHERE delivery_item_id=?',[$itemId]) as $allocation)reverse_customer_advance_allocation($allocation,(int)$allocation['amount'],date('Y-m-d'));
}
function apply_customer_advances(array $invoice): int {
 $applied=0;
 foreach($invoice['lines'] as $line){
  $due=max(0,(int)$line['bilty_due']-(int)$line['bilty_received']);
  if(!$due)continue;
  foreach(customer_advance_entries($line['account_id']) as $advance){
   if($advance['dated']>$invoice['header']['dated'])continue;
   $take=min($due,(int)$advance['remaining']);
   if(!$take)continue;
   $voucher=unified_journal($invoice['header']['dated'],'Customer advance applied · '.$invoice['header']['reference'],[unified_entry('SYS-CUSTOMER-ADVANCE',$take),unified_entry($line['account_id'],-$take)]);
   run('INSERT INTO customer_advance_applications VALUES(?,?,?,?)',[$advance['collection_id'],$line['delivery_item_id'],$take,$voucher]);
   run('INSERT INTO customer_advance_allocations VALUES(?,?,?,?) ON CONFLICT(collection_id,delivery_item_id) DO UPDATE SET amount=amount+excluded.amount,voucher_id=excluded.voucher_id',[$advance['collection_id'],$line['delivery_item_id'],$take,$voucher]);
   run('UPDATE delivery_items SET bilty_received=bilty_received+? WHERE id=?',[$take,$line['delivery_item_id']]);
   $applied+=$take;
   $due-=$take;
   if(!$due)break;
  }
 }
 return $applied;
}
function migrate_wasooli_collection_edits(): void {
 if(one("SELECT value FROM meta WHERE key='wasooli_collection_edits_version'"))return;
 transaction(function(){run('CREATE TABLE IF NOT EXISTS wasooli_collection_edits(id INTEGER PRIMARY KEY AUTOINCREMENT,collection_id INTEGER NOT NULL REFERENCES wasooli_collections(id),amount INTEGER NOT NULL CHECK(amount>0),actor_id INTEGER NOT NULL REFERENCES users(id),actor_name TEXT NOT NULL,reason TEXT NOT NULL,request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');run('CREATE INDEX IF NOT EXISTS idx_wasooli_collection_edits_collection ON wasooli_collection_edits(collection_id,id)');run("CREATE TRIGGER IF NOT EXISTS wasooli_collection_edits_immutable_update BEFORE UPDATE ON wasooli_collection_edits BEGIN SELECT RAISE(ABORT,'Wasooli payment corrections cannot be edited.'); END");run("CREATE TRIGGER IF NOT EXISTS wasooli_collection_edits_immutable_delete BEFORE DELETE ON wasooli_collection_edits BEGIN SELECT RAISE(ABORT,'Wasooli payment corrections cannot be deleted.'); END");run("INSERT OR IGNORE INTO meta(key,value) VALUES('wasooli_collection_edits_version','1')");});
}
function wasooli_effective_collection_amount(int $id): int {
 return (int)(one('SELECT COALESCE((SELECT amount FROM wasooli_collection_edits WHERE collection_id=? ORDER BY id DESC LIMIT 1),amount) amount FROM wasooli_collections WHERE id=?',[$id,$id])['amount']??0);
}
function wasooli_collection_can_correct(array $collection,array $user): bool {
 if($user['role']!=='super_admin')return false;

 if(!empty($collection['operator_entry_id'])&&one('SELECT e.id FROM operator_cash_entries e JOIN operator_cash_periods p ON p.id=e.period_id WHERE e.id=? AND p.closed_at IS NOT NULL',[(int)$collection['operator_entry_id']]))return false;
 if(one('SELECT 1 FROM labour_clearances WHERE created_at >= (SELECT created_at FROM wasooli_collections WHERE id=?) LIMIT 1',[(int)$collection['id']]))return false;
 $latestReceipt=(int)(one('SELECT MAX(receipt_id) id FROM wasooli_receipts WHERE collection_id=?',[(int)$collection['id']])['id']??0);if(!$latestReceipt&&!one('SELECT 1 FROM customer_advances WHERE collection_id=?',[$collection['id']]))return false;
 return !one("SELECT 1 FROM delivery_cash_receipt_lines l JOIN delivery_cash_lines b ON b.delivery_item_id=l.delivery_item_id JOIN delivery_cash_receipts r ON r.id=l.receipt_id WHERE b.account_id=? AND r.id>? AND (l.bilty_received<>0 OR l.service_received<>0) LIMIT 1",[$collection['account_id'],$latestReceipt]);
}
function wasooli_recent_payments(string $account,array $user): array {
 $collections=query("SELECT c.id,c.dated,1 date_known,u.username created_by,c.account_id,c.actor_id,c.operator_id,c.operator_entry_id,COALESCE((SELECT e.amount FROM wasooli_collection_edits e WHERE e.collection_id=c.id ORDER BY e.id DESC LIMIT 1),c.amount) amount,(SELECT group_concat(DISTINCT d.reference) FROM wasooli_receipts wr JOIN delivery_cash_receipts r ON r.id=wr.receipt_id JOIN deliveries d ON d.id=r.delivery_id WHERE wr.collection_id=c.id) reference,(SELECT group_concat(DISTINCT b.bilty) FROM wasooli_receipts wr JOIN delivery_cash_receipt_lines l ON l.receipt_id=wr.receipt_id JOIN delivery_cash_lines b ON b.delivery_item_id=l.delivery_item_id WHERE wr.collection_id=c.id AND (l.bilty_received<>0 OR l.service_received<>0)) bilties,c.id wasooli_collection_id,(SELECT MAX(receipt_id) FROM wasooli_receipts WHERE collection_id=c.id) last_receipt_id FROM wasooli_collections c JOIN users u ON u.id=c.actor_id WHERE c.account_id=? ORDER BY c.dated DESC,c.id DESC LIMIT 30",[$account]);
 foreach($collections as &$row){$row['can_correct']=(int)wasooli_collection_can_correct($row,$user);$row['reference']=$row['reference']?:'Wasooli';}
 unset($row);
 $other=query("SELECT r.id,r.dated,r.date_known,r.created_by,d.reference,SUM(l.bilty_received+l.service_received) amount,group_concat(CASE WHEN l.bilty_received<>0 OR l.service_received<>0 THEN b.bilty END,', ') bilties,0 wasooli_collection_id,0 can_correct FROM delivery_cash_receipt_lines l JOIN delivery_cash_receipts r ON r.id=l.receipt_id JOIN deliveries d ON d.id=r.delivery_id JOIN delivery_cash_lines b ON b.delivery_item_id=l.delivery_item_id WHERE b.account_id=? AND (l.bilty_received<>0 OR l.service_received<>0) AND (NOT EXISTS(SELECT 1 FROM wasooli_receipts wr WHERE wr.receipt_id=r.id) OR r.notes LIKE 'Bilty receipt correction · %') GROUP BY r.id ORDER BY r.dated DESC,r.id DESC LIMIT 30",[$account]);
 $history=array_merge($collections,$other);usort($history,fn($a,$b)=>strcmp($b['dated'],$a['dated'])?:((int)$b['id']<=>(int)$a['id']));return array_slice($history,0,30);
}
function migrate_wasooli_service_discounts(): void {
 if(one("SELECT value FROM meta WHERE key='wasooli_service_discounts_version'"))return;
 transaction(function(){run("CREATE TABLE IF NOT EXISTS wasooli_service_discounts(id INTEGER PRIMARY KEY AUTOINCREMENT,collection_id INTEGER NOT NULL REFERENCES wasooli_collections(id),delivery_item_id INTEGER NOT NULL REFERENCES delivery_items(id),category TEXT NOT NULL CHECK(category IN ('loading','suzuki')),amount INTEGER NOT NULL CHECK(amount>0),voucher_id INTEGER REFERENCES vouchers(id),UNIQUE(collection_id,delivery_item_id,category))");run("INSERT OR IGNORE INTO meta(key,value) VALUES('wasooli_service_discounts_version','1')");});
}
function migrate_wasooli_discounts(): void {
 if(one("SELECT value FROM meta WHERE key='wasooli_discounts_version'"))return;
 transaction(function(){run('CREATE TABLE IF NOT EXISTS wasooli_discounts(id INTEGER PRIMARY KEY AUTOINCREMENT,collection_id INTEGER NOT NULL REFERENCES wasooli_collections(id),delivery_item_id INTEGER NOT NULL REFERENCES delivery_items(id),amount INTEGER NOT NULL CHECK(amount>0),voucher_id INTEGER REFERENCES vouchers(id),UNIQUE(collection_id,delivery_item_id))');run("INSERT OR IGNORE INTO meta(key,value) VALUES('wasooli_discounts_version','1')");});
}
function wasooli_customer(string $id): array {
 $account=one("SELECT id,name,area,address,mobile,phone,status FROM accounts WHERE id=? AND customer=1",[$id]);if(!$account)throw new InvalidArgumentException('Choose a valid customer.');return $account;
}
// Keep service collections separate from bilty/customer postings. Older combined
// service receipts stay combined where their original split is unavailable.
function wasooli_debts(array $accounts): array {
 $marks=implode(',',array_fill(0,count($accounts),'?'));
 return query("SELECT l.delivery_id,l.delivery_item_id,l.account_id,l.bilty,l.party_to,l.advance,l.bilty_due,l.bilty_received,d.reference,d.dated,MAX(0,l.bilty_due-l.bilty_received) bilty_balance,MAX(0,l.bilty_received-l.bilty_due) bilty_credit,CASE WHEN d.cash_workflow=0 OR COALESCE(c.legacy_services,0)=1 OR l.legacy_service_received<>0 THEN 0 ELSE MAX(0,l.loading-l.loading_received) END loading_balance,CASE WHEN d.cash_workflow=0 OR COALESCE(c.legacy_services,0)=1 OR l.legacy_service_received<>0 THEN 0 ELSE MAX(0,l.suzuki-l.suzuki_received) END suzuki_balance,CASE WHEN d.cash_workflow=0 OR COALESCE(c.legacy_services,0)=1 OR l.legacy_service_received<>0 THEN MAX(0,l.service_due-l.service_received) ELSE 0 END legacy_balance,(SELECT COUNT(*) FROM cash_collection_submissions s WHERE s.delivery_id=d.id AND s.status='pending') pending_cash FROM delivery_unified_lines l JOIN deliveries d ON d.id=l.delivery_id LEFT JOIN delivery_cash_invoices c ON c.delivery_id=d.id WHERE l.account_id IN ($marks) AND NOT(d.delivery_mode='walkin' AND NOT EXISTS(SELECT 1 FROM delivery_cash_receipts vr WHERE vr.delivery_id=d.id) AND EXISTS(SELECT 1 FROM cash_collection_submissions vs WHERE vs.delivery_id=d.id AND vs.status='pending')) ORDER BY l.account_id,d.dated,l.delivery_id,l.delivery_item_id",$accounts);
}
// Match Customer Ledger: incoming bilties are not collectible until delivered.
function wasooli_incoming_balances(array $accounts): array {
 if(!$accounts)return [];
 $balances=[];
 foreach(array_chunk($accounts,500) as $chunk){
  $marks=implode(',',array_fill(0,count($chunk),'?'));
  foreach(query("SELECT i.account_id,SUM(MAX(0,i.bilty_amount+i.godown-i.advance)) balance FROM items i JOIN shipments s ON s.id=i.shipment_id WHERE i.account_id IN ($marks) AND s.kind='incoming' AND NOT EXISTS(SELECT 1 FROM delivery_items di WHERE di.item_id=i.id) GROUP BY i.account_id",$chunk) as $row)$balances[$row['account_id']]=(int)$row['balance'];
 }
 return $balances;
}
function wasooli_list(array $p,?array $selected=null): array {
 $search=text($p,'search',120);$area=text($p,'area',100);$where=" WHERE a.customer=1 AND a.status='A'";$args=[];
 if($search!==''){$pattern='%'.str_replace(['\\','%','_'],['\\\\','\\%','\\_'],$search).'%';$where.=" AND (a.name LIKE ? ESCAPE '\\' OR a.id LIKE ? ESCAPE '\\' OR a.area LIKE ? ESCAPE '\\' OR a.mobile LIKE ? ESCAPE '\\' OR a.phone LIKE ? ESCAPE '\\' OR a.mobile2 LIKE ? ESCAPE '\\' OR a.phone2 LIKE ? ESCAPE '\\')";array_push($args,...array_fill(0,7,$pattern));}
 if($area!==''){$where.=' AND a.area=?';$args[]=$area;}
 $sort=match(text($p,'sort',20)){'area'=>"COALESCE(a.area,'') COLLATE NOCASE,a.name COLLATE NOCASE,a.id",'number'=>'a.id',default=>'a.name COLLATE NOCASE,a.id'};
 $customerFields='SELECT a.id,a.name,a.area,a.address,a.mobile,a.phone FROM accounts a';
 if($selected===null)$customers=query($customerFields.$where.' ORDER BY '.$sort,$args);
 else{
  $customers=[];
  foreach(array_chunk($selected,500) as $chunk){
   $marks=implode(',',array_fill(0,count($chunk),'?'));
   $customers=array_merge($customers,query($customerFields." WHERE a.customer=1 AND a.status='A' AND a.id IN ($marks)",$chunk));
  }
 }
 $ids=array_column($customers,'id');$byAccount=[];
 // Chunk to stay below SQLite parameter limits for large customer directories.
 foreach(array_chunk($ids,500) as $chunk)foreach(wasooli_debts($chunk) as $line){$sum=(int)$line['bilty_balance']+(int)$line['loading_balance']+(int)$line['suzuki_balance']+(int)$line['legacy_balance'];$id=$line['account_id'];$byAccount[$id]??=['outstanding'=>0,'bilty_balance'=>0,'loading_balance'=>0,'suzuki_balance'=>0,'legacy_balance'=>0,'credit'=>0,'bilties'=>0];$byAccount[$id]['credit']+=(int)$line['bilty_credit'];if($sum<=0)continue;foreach(['bilty_balance','loading_balance','suzuki_balance','legacy_balance'] as $key)$byAccount[$id][$key]+=(int)$line[$key];$byAccount[$id]['outstanding']+=$sum;$byAccount[$id]['bilties']++;}
 $advanceBalances=[];
 foreach(array_chunk($ids,500) as $chunk){
  $marks=implode(',',array_fill(0,count($chunk),'?'));
  foreach(query("SELECT a.account_id,SUM(a.amount+COALESCE((SELECT SUM(ch.amount) FROM customer_advance_changes ch WHERE ch.collection_id=a.collection_id),0)-COALESCE((SELECT SUM(x.amount) FROM customer_advance_allocations x WHERE x.collection_id=a.collection_id),0)) amount FROM customer_advances a WHERE a.account_id IN ($marks) GROUP BY a.account_id",$chunk) as $advance)$advanceBalances[$advance['account_id']]=(int)$advance['amount'];
 }
 $rows=[];
 foreach($customers as $row){
  $balance=$byAccount[$row['id']]??array_fill_keys(['outstanding','bilty_balance','loading_balance','suzuki_balance','legacy_balance','credit','bilties'],0);
  $advance=$advanceBalances[$row['id']]??0;
  if($selected!==null||$balance['outstanding']>0||$advance>0)$rows[]=$row+$balance+['advance_credit'=>$advance];
 }
 $total=count($rows);$page=max(0,min(max(0,(int)ceil($total/30)-1),(int)($p['page']??0)));
 $pageRows=$selected===null?array_slice($rows,$page*30,30):$rows;$incoming=wasooli_incoming_balances(array_column($pageRows,'id'));$pendingCounts=[];
 if($pageRows){
  $marks=implode(',',array_fill(0,count($pageRows),'?'));
  $pendingCounts=array_column(query("SELECT json_extract(payload,'$.account_id') account_id,COUNT(*) n FROM munshi_submissions WHERE kind='wasooli' AND status='pending' AND json_extract(payload,'$.account_id') IN ($marks) GROUP BY account_id",array_column($pageRows,'id')),'n','account_id');
 }
 foreach($pageRows as &$row){$row['incoming_balance']=$incoming[$row['id']]??0;$row['pending_collections']=(int)($pendingCounts[$row['id']]??0);}unset($row);
 return ['rows'=>$pageRows,'total'=>$total,'page'=>$page,'page_size'=>30,'areas'=>query("SELECT DISTINCT area FROM accounts WHERE customer=1 AND status='A' AND TRIM(COALESCE(area,''))<>'' ORDER BY area COLLATE NOCASE")];
}
function wasooli_pending_customer(string $account): ?array {
 return one("SELECT id,submitted_by,amount FROM munshi_submissions WHERE kind='wasooli' AND status='pending' AND json_extract(payload,'$.account_id')=? ORDER BY id LIMIT 1",[$account]);
}
function wasooli_details(string $account,array $user,int $page=0): array {
 $customer=wasooli_customer($account);$all=wasooli_debts([$account]);$dues=delivery_customer_dues(['account_ids'=>[$account]]);$summary=$dues['customers'][0];$unpaid=[];$totals=['bilty_balance'=>0,'loading_balance'=>0,'suzuki_balance'=>0,'legacy_balance'=>0];
 foreach($all as $line){$line['balance']=0;foreach(array_keys($totals) as $key){$totals[$key]+=(int)$line[$key];$line['balance']+=(int)$line[$key];}if($line['balance']>0)$unpaid[]=$line;}
 $summary=[...$summary,...$totals,'outstanding'=>array_sum($totals),'bilties'=>count($unpaid),'incoming_balance'=>wasooli_incoming_balances([$account])[$account]??0];$count=count($unpaid);$page=max(0,min(max(0,(int)ceil($count/50)-1),$page));$rows=array_slice(array_reverse($unpaid),$page*50,50);
 $advances=customer_advance_entries($account);
 $summary['advance_credit']=array_sum(array_column($advances,'remaining'));
 $summary['credit']+=$summary['advance_credit'];
 $summary['net_balance']=$summary['outstanding']-$summary['advance_credit'];
 $history=wasooli_recent_payments($account,$user);
 $legacyHistory=query("SELECT d.reference,d.dated,di.bilty_received+di.service_received amount,COALESCE(CAST(li.BILLTYNO AS TEXT),i.bilty) bilties,li.REC_DATE received_date FROM deliveries d JOIN delivery_items di ON di.delivery_id=d.id JOIN items i ON i.id=di.item_id LEFT JOIN legacy_IND li ON li.INDNO=di.legacy_id WHERE d.cash_workflow=0 AND i.account_id=? AND (di.bilty_received<>0 OR di.service_received<>0) ORDER BY d.dated DESC,di.id DESC LIMIT 30",[$account]);foreach($legacyHistory as $row){$date=substr((string)($row['received_date']??''),0,10);$known=(bool)preg_match('/^\d{4}-\d{2}-\d{2}$/D',$date);$history[]=['id'=>0,'dated'=>$known?$date:$row['dated'],'date_known'=>(int)$known,'created_by'=>'Original record','reference'=>$row['reference'],'amount'=>(int)$row['amount'],'bilties'=>$row['bilties'],'wasooli_collection_id'=>0,'can_correct'=>0];}usort($history,fn($a,$b)=>strcmp($b['dated'],$a['dated'])?:((int)$b['id']<=>(int)$a['id']));$history=array_slice($history,0,30);
 $last=one('SELECT l.delivery_id FROM delivery_unified_lines l WHERE l.account_id=? ORDER BY l.delivery_id DESC LIMIT 1',[$account]);$operators=[];if($user['role']==='super_admin'){foreach(query("SELECT id,username,full_name FROM users WHERE role='operations' AND active=1 ORDER BY full_name,username") as $operator){$operator['period_token']=operator_cash_token((int)$operator['id']);$operators[]=$operator;}}else $operators[]=['id'=>$user['id'],'username'=>$user['username'],'full_name'=>$user['full_name'],'period_token'=>operator_cash_token((int)$user['id'])];
 $discountHistory=query('SELECT c.dated,w.amount,d.reference,l.bilty,c.actor_id,u.username FROM wasooli_discounts w JOIN wasooli_collections c ON c.id=w.collection_id JOIN delivery_items di ON di.id=w.delivery_item_id JOIN deliveries d ON d.id=di.delivery_id JOIN delivery_unified_lines l ON l.delivery_item_id=di.id JOIN users u ON u.id=c.actor_id WHERE c.account_id=? ORDER BY w.id DESC LIMIT 30',[$account]);
 $serviceHistory=query("SELECT c.dated,w.amount,d.reference,l.bilty,c.actor_id,u.username,w.category FROM wasooli_service_discounts w JOIN wasooli_collections c ON c.id=w.collection_id JOIN delivery_items di ON di.id=w.delivery_item_id JOIN deliveries d ON d.id=di.delivery_id JOIN delivery_unified_lines l ON l.delivery_item_id=di.id JOIN users u ON u.id=c.actor_id WHERE c.account_id=? ORDER BY w.id DESC LIMIT 30",[$account]);$discountHistory=array_merge($discountHistory,$serviceHistory);usort($discountHistory,fn($a,$b)=>strcmp($b['dated'],$a['dated']));
 return ['customer'=>$customer,'advances'=>$advances,'advance_allocations'=>customer_advance_history($account),'summary'=>$summary,'balance_version'=>shipment_version($all),'debts'=>$rows,'debt_total'=>$count,'debt_page'=>$page,'history'=>$history,'discount_history'=>$discountHistory,'has_delivery'=>(bool)$last,'pending_collection'=>wasooli_pending_customer($account),'operators'=>$operators,'cash_accounts'=>query("SELECT id,name FROM accounts WHERE status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%') ORDER BY id")];
}
function wasooli_save(array $p,array $actor,bool $insideTransaction=false): array {
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid collection request key.');$hash=shipment_version($p);
 $save=function()use($p,$actor,$key,$hash){
  $existing=one('SELECT * FROM wasooli_collections WHERE request_key=?',[$key]);if($existing){if((int)$existing['actor_id']!==(int)$actor['id']||!hash_equals($existing['request_hash'],$hash))throw new RuntimeException('This collection request was already used for different values.',409);return ['id'=>$existing['id'],'amount'=>$existing['amount'],'replayed'=>true];}
  $customer=wasooli_customer(text($p,'account_id',40,true));if($actor['role']==='super_admin'&&wasooli_pending_customer($customer['id']))throw new RuntimeException('This customer has a collection awaiting cash receipt. Resolve it before receiving another payment.',409);if($customer['status']!=='A')throw new InvalidArgumentException('Choose an active customer.');$owner=$actor['role']==='super_admin'?$actor:operator_cash_owner($actor,['operator_id'=>(int)($p['operator_id']??0)]);if(!$owner||empty($owner['active'])||!in_array($owner['role'],['operations','super_admin'],true))throw new InvalidArgumentException('Choose an active munshi.');
  if($actor['role']!=='super_admin'&&!hash_equals(operator_cash_token((int)$owner['id']),text($p,'period_token',100,true)))throw new RuntimeException('The munshi ledger was cleared. Refresh before collecting.',409);
  $separate=array_key_exists('delivery_received',$p)||array_key_exists('loading_received',$p)||array_key_exists('suzuki_received',$p);$amount=$separate?money($p,'delivery_received')+money($p,'loading_received')+money($p,'suzuki_received')+money($p,'legacy_received'):money($p,'amount');if(!$amount)throw new InvalidArgumentException('Enter an amount greater than zero.');$dated=day($p);if($dated>date('Y-m-d'))throw new InvalidArgumentException('Collection date cannot be in the future.');$cash=text($p,'cash_account_id',40,true);if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$cash]))throw new InvalidArgumentException('Choose an active cash or bank account.');
  $debts=wasooli_debts([$customer['id']]);if(!hash_equals(shipment_version($debts),text($p,'balance_version',128,true)))throw new RuntimeException('Customer balances changed. Refresh before collecting.',409);
  $discount=$separate?money($p,'delivery_discount'):money($p,'discount');$discountRemaining=$discount;$discounts=[];$serviceDiscounts=[];
  foreach($debts as $debt){if(!empty($debt['pending_cash']))throw new RuntimeException('A delivery for this customer has cash awaiting approval. Resolve it before collecting.',409);if((int)$debt['advance']>0)continue;$take=min($discountRemaining,(int)$debt['bilty_balance']);if($take){$discounts[]=['delivery_id'=>(int)$debt['delivery_id'],'delivery_item_id'=>(int)$debt['delivery_item_id'],'amount'=>$take];$discountRemaining-=$take;}if(!$discountRemaining)break;}
  if($discountRemaining)throw new InvalidArgumentException('Discount cannot exceed the unpaid bilty balance eligible for discount. Advance bilties and service charges are excluded.');
  foreach(['loading','suzuki'] as $category){$remainingDiscount=money($p,$category.'_discount');foreach($debts as $debt){$take=min($remainingDiscount,(int)$debt[$category.'_balance']);if($take){$serviceDiscounts[]=['delivery_id'=>(int)$debt['delivery_id'],'delivery_item_id'=>(int)$debt['delivery_item_id'],'category'=>$category,'amount'=>$take];$remainingDiscount-=$take;}if(!$remainingDiscount)break;}if($remainingDiscount)throw new InvalidArgumentException(ucfirst($category).' discount cannot exceed its separate unpaid balance.');}
  foreach($discounts as $part){$deliveryId=$part['delivery_id'];unified_adopt($deliveryId);unified_assess($deliveryId);run('UPDATE delivery_items SET discount=discount+? WHERE id=?',[$part['amount'],$part['delivery_item_id']]);run('UPDATE delivery_cash_lines SET bilty_due=bilty_due-? WHERE delivery_item_id=?',[$part['amount'],$part['delivery_item_id']]);}
  foreach($serviceDiscounts as $part){unified_adopt($part['delivery_id']);unified_assess($part['delivery_id']);$column=$part['category']==='loading'?'loading_charge':'suzuki_charge';run('UPDATE delivery_items SET '.$column.'=COALESCE('.$column.',0)-? WHERE id=?',[$part['amount'],$part['delivery_item_id']]);run('UPDATE delivery_cash_lines SET service_due=service_due-? WHERE delivery_item_id=?',[$part['amount'],$part['delivery_item_id']]);}
  if($discounts||$serviceDiscounts)$debts=wasooli_debts([$customer['id']]);
  $outstanding=0;foreach($debts as $debt)foreach(['bilty_balance','loading_balance','suzuki_balance','legacy_balance'] as $field)$outstanding+=(int)$debt[$field];if($amount>$outstanding&&empty($p['confirm_credit']))throw new InvalidArgumentException('Confirm the excess customer credit before saving.');
  $remaining=$amount;$targets=[];
  if($separate){
   foreach(['bilty'=>['bilty_balance','bilty_received','delivery_received'],'loading'=>['loading_balance','loading_received','loading_received'],'suzuki'=>['suzuki_balance','suzuki_received','suzuki_received'],'earlier service'=>['legacy_balance','legacy_service_received','legacy_received']] as $category=>[$balanceField,$receiptField,$inputField]){
    $left=money($p,$inputField);foreach($debts as $debt){if(!empty($debt['pending_cash']))throw new RuntimeException('A delivery for this customer has cash awaiting approval. Resolve it before collecting.',409);$take=min($left,(int)$debt[$balanceField]);if($take){$deliveryId=(int)$debt['delivery_id'];$lineId=(int)$debt['delivery_item_id'];$targets[$deliveryId][$lineId][$receiptField]=($targets[$deliveryId][$lineId][$receiptField]??0)+$take;$left-=$take;$remaining-=$take;}if(!$left)break;}
    if($left&&$category!=='bilty')throw new InvalidArgumentException(ucfirst($category).' received cannot exceed its separate remaining balance.');
    if($left&&empty($p['confirm_credit']))throw new InvalidArgumentException('Confirm the excess customer credit before saving.');
   }
  }else{
foreach($debts as $debt){if(!empty($debt['pending_cash']))throw new RuntimeException('A delivery for this customer has cash awaiting approval. Resolve it before collecting.',409);$deliveryId=(int)$debt['delivery_id'];$lineId=(int)$debt['delivery_item_id'];foreach(['bilty_balance'=>'bilty_received','loading_balance'=>'loading_received','suzuki_balance'=>'suzuki_received','legacy_balance'=>'legacy_service_received'] as $balanceField=>$receiptField){$take=min($remaining,(int)$debt[$balanceField]);if($take){$targets[$deliveryId][$lineId][$receiptField]=($targets[$deliveryId][$lineId][$receiptField]??0)+$take;$remaining-=$take;}if(!$remaining)break;}if(!$remaining)break;}
  if($remaining){if($targets){$deliveryId=array_key_last($targets);$lineId=array_key_last($targets[$deliveryId]);}else{$last=one("SELECT l.delivery_id,l.delivery_item_id FROM delivery_unified_lines l WHERE l.account_id=? AND NOT EXISTS(SELECT 1 FROM cash_collection_submissions s WHERE s.delivery_id=l.delivery_id AND s.status='pending') ORDER BY l.delivery_id DESC,l.delivery_item_id DESC LIMIT 1",[$customer['id']]);if(!$last)throw new InvalidArgumentException('This customer has no eligible delivered bilty to receive a payment against.');$deliveryId=(int)$last['delivery_id'];$lineId=(int)$last['delivery_item_id'];}$targets[$deliveryId][$lineId]['bilty_received']=($targets[$deliveryId][$lineId]['bilty_received']??0)+$remaining;}
  }
  $notes=text($p,'notes',500);run('INSERT INTO wasooli_collections(request_key,request_hash,account_id,operator_id,actor_id,dated,amount,cash_account_id,notes) VALUES(?,?,?,?,?,?,?,?,?)',[$key,$hash,$customer['id'],$owner['id'],$actor['id'],$dated,$amount,$cash,$notes]);$collection=(int)db()->lastInsertId();
  if($separate&&$remaining){
   $voucher=delivery_system_voucher('RV',$dated,'Wasooli advance · '.$customer['name'],[[$cash,$remaining,0],['SYS-CUSTOMER-ADVANCE',0,$remaining]]);
   run('INSERT INTO customer_advances VALUES(?,?,?,?)',[$collection,$customer['id'],$remaining,$voucher]);
  }
  foreach($discounts as $part){$voucher=unified_journal($dated,'Daily Wasooli discount · '.$customer['name'],[unified_entry($customer['id'],-$part['amount']),unified_entry('SYS-BILTY-CLEARING',$part['amount'])]);run('INSERT INTO wasooli_discounts(collection_id,delivery_item_id,amount,voucher_id) VALUES(?,?,?,?)',[$collection,$part['delivery_item_id'],$part['amount'],$voucher]);audit('discount on wasooli','delivery',$part['delivery_id']);}
  foreach($serviceDiscounts as $part){$category=strtoupper($part['category']);$voucher=unified_journal($dated,'Daily Wasooli '.strtolower($category).' discount · '.$customer['name'],[unified_entry('SYS-'.$category.'-RECEIVABLE',-$part['amount']),unified_entry('SYS-'.$category.'-CLEARING',$part['amount'])]);run('INSERT INTO wasooli_service_discounts(collection_id,delivery_item_id,category,amount,voucher_id) VALUES(?,?,?,?,?)',[$collection,$part['delivery_item_id'],$part['category'],$part['amount'],$voucher]);audit('service discount on wasooli','delivery',$part['delivery_id']);}
  foreach($targets as $deliveryId=>$allocation){unified_adopt($deliveryId);$invoice=delivery_cash_invoice($deliveryId);$items=[];foreach($invoice['lines'] as $line){$part=$allocation[(int)$line['delivery_item_id']]??[];$entry=['id'=>$line['delivery_item_id']];foreach(['bilty_received','loading_received','suzuki_received','legacy_service_received'] as $field)$entry[$field]=amount_decimal($part[$field]??0);$items[]=$entry;}$receipt=unified_record_cash(['delivery_id'=>$deliveryId,'version'=>$invoice['version'],'request_key'=>'wasooli-'.hash('sha256',$key.'-'.$deliveryId),'dated'=>$dated,'cash_account_id'=>$cash,'notes'=>mb_substr('Daily Wasooli · '.$customer['name'].($notes?' · '.$notes:''),0,500),'items'=>$items],$actor,true,0,false,wasooliAllocation:true);run('INSERT INTO wasooli_receipts(collection_id,receipt_id) VALUES(?,?)',[$collection,$receipt['id']]);}
  $entry=null;if($actor['role']!=='super_admin'){$period=operator_cash_open((int)$owner['id'],true);$title='Daily Wasooli · '.$customer['name'];run("INSERT INTO operator_cash_entries(period_id,operator_id,kind,dated,amount,title,notes,cash_account_id,actor_id,actor_name) VALUES(?,?,'collection',?,?,?,?,?,?,?)",[$period['id'],$owner['id'],$dated,$amount,$title,$notes,$cash,$actor['id'],$actor['username']]);$entry=(int)db()->lastInsertId();run('UPDATE wasooli_collections SET operator_entry_id=? WHERE id=?',[$entry,$collection]);}audit('received daily wasooli','wasooli',$collection);
  return ['id'=>$collection,'amount'=>$amount,'discount'=>$discount+array_sum(array_column($serviceDiscounts,'amount')),'credit'=>$remaining,'operator_entry_id'=>$entry];
 };return $insideTransaction?$save():transaction($save);
}
function wasooli_correct_collection(array $p,array $admin): array {
 if($admin['role']!=='super_admin')throw new RuntimeException('Only the super admin can correct Wasooli payments.',403);
 $id=filter_var($p['id']??null,FILTER_VALIDATE_INT);$key=text($p,'request_key',100,true);if(!$id||!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid Wasooli correction request.');
 $hash=shipment_version($p);
 return transaction(function()use($p,$admin,$id,$key,$hash){
  $prior=one('SELECT * FROM wasooli_collection_edits WHERE request_key=?',[$key]);if($prior){if((int)$prior['actor_id']!==(int)$admin['id']||!hash_equals($prior['request_hash'],$hash))throw new RuntimeException('This correction request was already used for different values.',409);return ['id'=>$prior['id'],'replayed'=>true];}
  $collection=one('SELECT * FROM wasooli_collections WHERE id=?',[$id]);if(!$collection)throw new InvalidArgumentException('Wasooli payment not found.');
  if(!wasooli_collection_can_correct($collection,$admin))throw new RuntimeException('This payment cannot be corrected after a clearance or a later customer payment.',409);
  $entry=null;if(!empty($collection['operator_entry_id'])){
   $entry=one('SELECT e.*,p.closed_at FROM operator_cash_entries e JOIN operator_cash_periods p ON p.id=e.period_id WHERE e.id=? AND e.kind=\'collection\' AND e.operator_id=?',[$collection['operator_entry_id'],$collection['operator_id']]);
   if(!$entry||$entry['actor_id']!=$collection['actor_id'])throw new RuntimeException('The Munshi ledger entry for this payment could not be verified.',409);
  }
  $amount=money($p,'amount');if(!$amount)throw new InvalidArgumentException('Corrected payment amount must be greater than zero.');
  $reason=text($p,'reason',1000,true);$oldAmount=wasooli_effective_collection_amount($id);$delta=$amount-$oldAmount;
  $dated=date('Y-m-d');$cash=(string)$collection['cash_account_id'];$memo='Wasooli correction · '.$collection['id'].' · '.$collection['account_id'];
  $advance=one('SELECT a.*,a.amount+COALESCE((SELECT SUM(ch.amount) FROM customer_advance_changes ch WHERE ch.collection_id=a.collection_id),0) effective FROM customer_advances a WHERE collection_id=?',[$id]);
  if($advance&&$delta<0){
   $reduction=min(-$delta,(int)$advance['effective']);
   if($reduction){
    $allocations=query('SELECT x.*,a.account_id FROM customer_advance_allocations x JOIN customer_advances a USING(collection_id) WHERE collection_id=? ORDER BY x.voucher_id DESC',[$id]);
    $reverse=max(0,$reduction-(int)$advance['effective']+array_sum(array_column($allocations,'amount')));
    foreach($allocations as $allocation){
     if(!$reverse)break;
     $take=min($reverse,(int)$allocation['amount']);
     reverse_customer_advance_allocation($allocation,$take,$dated);
     $reverse-=$take;
    }
    $voucher=delivery_system_voucher('PV',$dated,$memo.' · Advance',[unified_entry('SYS-CUSTOMER-ADVANCE',$reduction),unified_entry($cash,-$reduction)]);
    run('INSERT INTO customer_advance_changes VALUES(?,?,?)',[$id,-$reduction,$voucher]);
    $delta+=$reduction;
   }
  }
  if($delta>0){
   $debts=wasooli_debts([$collection['account_id']]);$remaining=$delta;$targets=[];
   foreach($debts as $debt){if(!empty($debt['pending_cash']))throw new RuntimeException('A delivery for this customer has cash awaiting approval. Resolve it before correcting the payment.',409);
    foreach(['bilty_balance'=>'bilty_received','loading_balance'=>'loading_received','suzuki_balance'=>'suzuki_received','legacy_balance'=>'legacy_service_received'] as $balance=>$field){$take=min($remaining,(int)$debt[$balance]);if($take){$targets[(int)$debt['delivery_id']][(int)$debt['delivery_item_id']][$field]=($targets[(int)$debt['delivery_id']][(int)$debt['delivery_item_id']][$field]??0)+$take;$remaining-=$take;}if(!$remaining)break;}
    if(!$remaining)break;
   }
   if($remaining&&$advance){
    $voucher=delivery_system_voucher('RV',$dated,$memo.' · Advance',[unified_entry($cash,$remaining),unified_entry('SYS-CUSTOMER-ADVANCE',-$remaining)]);
    run('INSERT INTO customer_advance_changes VALUES(?,?,?)',[$id,$remaining,$voucher]);
    $remaining=0;
   }
   if($remaining){$last=one('SELECT l.delivery_id,l.delivery_item_id FROM delivery_unified_lines l WHERE l.account_id=? ORDER BY l.delivery_id DESC,l.delivery_item_id DESC LIMIT 1',[$collection['account_id']]);if(!$last)throw new InvalidArgumentException('This customer has no delivered bilty for the corrected payment.');$targets[(int)$last['delivery_id']][(int)$last['delivery_item_id']]['bilty_received']=($targets[(int)$last['delivery_id']][(int)$last['delivery_item_id']]['bilty_received']??0)+$remaining;}
   foreach($targets as $deliveryId=>$allocation){$invoice=delivery_cash_invoice((int)$deliveryId);$items=[];foreach($invoice['lines'] as $line){$part=$allocation[(int)$line['delivery_item_id']]??[];$items[]=['id'=>$line['delivery_item_id'],'bilty_received'=>amount_decimal((int)($part['bilty_received']??0)),'loading_received'=>amount_decimal((int)($part['loading_received']??0)),'suzuki_received'=>amount_decimal((int)($part['suzuki_received']??0)),'legacy_service_received'=>amount_decimal((int)($part['legacy_service_received']??0))];}
    $receipt=unified_record_cash(['delivery_id'=>(int)$deliveryId,'version'=>$invoice['version'],'request_key'=>'wasooli-correction-'.substr(hash('sha256',$key.'-'.$deliveryId),0,40),'dated'=>$dated,'cash_account_id'=>$cash,'notes'=>$memo,'items'=>$items],$admin,true,0,false);run('INSERT INTO wasooli_receipts(collection_id,receipt_id) VALUES(?,?)',[$id,$receipt['id']]);
   }
  }elseif($delta<0){
   $rows=query("SELECT r.id receipt_id,r.delivery_id,r.dated receipt_date,l.delivery_item_id,b.account_id,b.service_advance,l.bilty_received,l.loading_received,l.suzuki_received,l.legacy_service_received,l.service_received FROM wasooli_receipts wr JOIN delivery_cash_receipts r ON r.id=wr.receipt_id JOIN delivery_cash_receipt_lines l ON l.receipt_id=r.id JOIN delivery_cash_lines b ON b.delivery_item_id=l.delivery_item_id WHERE wr.collection_id=? AND (l.bilty_received<>0 OR l.service_received<>0) ORDER BY r.id DESC,l.delivery_item_id DESC",[$id]);
   $left=-$delta;$changes=[];
   foreach($rows as $row){if($left<=0)break;$fields=['bilty_received'=>(int)$row['bilty_received'],'loading_received'=>(int)$row['loading_received'],'suzuki_received'=>(int)$row['suzuki_received'],'legacy_service_received'=>(int)$row['legacy_service_received']];if(!$fields['loading_received']&&!$fields['suzuki_received']&&!$fields['legacy_service_received']&&(int)$row['service_received'])$fields['legacy_service_received']=(int)$row['service_received'];
    foreach($fields as $field=>$available){if($left<=0)break;if($available<=0)continue;$take=min($left,$available);$deliveryId=(int)$row['delivery_id'];$itemId=(int)$row['delivery_item_id'];$changes[$deliveryId][$itemId]['account_id']=$row['account_id'];$changes[$deliveryId][$itemId][$field]=($changes[$deliveryId][$itemId][$field]??0)+$take;
     if($field!=='bilty_received'){$priorService=(int)(one('SELECT COALESCE(SUM(x.service_received),0) amount FROM delivery_cash_receipt_lines x WHERE x.delivery_item_id=? AND x.receipt_id<?',[$itemId,(int)$row['receipt_id']])['amount']??0);$priorRefund=(int)(one('SELECT COALESCE(SUM(amount),0) amount FROM delivery_service_refunds WHERE delivery_item_id=? AND receipt_id<?',[$itemId,(int)$row['receipt_id']])['amount']??0);$prepaid=min($take,max(0,(int)$row['service_advance']-$priorService-$priorRefund));$changes[$deliveryId][$itemId]['prepaid']=($changes[$deliveryId][$itemId]['prepaid']??0)+$prepaid;}
     $left-=$take;
    }
   }
   if($left)throw new RuntimeException('The payment has later adjustments or its allocation cannot be safely reversed.',409);
   foreach($changes as $deliveryId=>$allocation){$entries=[];$receiptLines=[];$cashReduction=0;$advanceReduction=0;
    foreach($allocation as $itemId=>$part){$line=one('SELECT b.*,c.legacy_services FROM delivery_cash_lines b JOIN delivery_cash_invoices c ON c.delivery_id=b.delivery_id WHERE b.delivery_item_id=?',[$itemId]);$bilty=(int)($part['bilty_received']??0);$loading=(int)($part['loading_received']??0);$suzuki=(int)($part['suzuki_received']??0);$legacy=(int)($part['legacy_service_received']??0);$service=$loading+$suzuki+$legacy;$prepaid=0;
     $prepaid=(int)($part['prepaid']??0);
     $cashReduction+=$bilty+$service-$prepaid;$advanceReduction+=$prepaid;
     $entries[]=unified_entry($line['account_id'],$bilty);if($loading)$entries[]=unified_entry('SYS-LOADING-RECEIVABLE',$loading);if($suzuki)$entries[]=unified_entry('SYS-SUZUKI-RECEIVABLE',$suzuki);if($legacy)$entries[]=unified_entry('SYS-LEGACY-SERVICE-RECEIVABLE',$legacy);
     $receiptLines[]=['delivery_item_id'=>$itemId,'bilty_received'=>-$bilty,'service_received'=>-$service,'loading_received'=>-$loading,'suzuki_received'=>-$suzuki,'legacy_service_received'=>-$legacy];
    }
    if($cashReduction)$entries[]=unified_entry($cash,-$cashReduction);if($advanceReduction)$entries[]=unified_entry('SYS-SERVICE-ADVANCE-CLEARING',-$advanceReduction);
    $voucher=delivery_system_voucher('PV',$dated,$memo.' · DL-'.(int)$deliveryId,$entries);
    $receiptKey='wasooli-correction-'.substr(hash('sha256',$key.'-'.$deliveryId),0,40);run('INSERT INTO delivery_cash_receipts(delivery_id,request_key,dated,cash_account_id,notes,created_by,voucher_id,request_hash) VALUES(?,?,?,?,?,?,?,?)',[$deliveryId,$receiptKey,$dated,$cash,$memo,$admin['username'],$voucher,hash('sha256',$receiptKey)]);
    $receiptId=(int)db()->lastInsertId();foreach($receiptLines as $line){run('INSERT INTO delivery_cash_receipt_lines(receipt_id,delivery_item_id,bilty_received,service_received,loading_received,suzuki_received,legacy_service_received) VALUES(?,?,?,?,?,?,?)',[$receiptId,$line['delivery_item_id'],$line['bilty_received'],$line['service_received'],$line['loading_received'],$line['suzuki_received'],$line['legacy_service_received']]);run('UPDATE delivery_items SET bilty_received=bilty_received+?,service_received=service_received+? WHERE id=?',[$line['bilty_received'],$line['service_received'],$line['delivery_item_id']]);}
    run('INSERT INTO wasooli_receipts(collection_id,receipt_id) VALUES(?,?)',[$id,$receiptId]);
   }
  }
  run('INSERT INTO wasooli_collection_edits(collection_id,amount,actor_id,actor_name,reason,request_key,request_hash) VALUES(?,?,?,?,?,?,?)',[$id,$amount,$admin['id'],$admin['username'],$reason,$key,$hash]);$editId=(int)db()->lastInsertId();
  if($entry)run('INSERT INTO operator_cash_entry_edits(entry_id,amount,dated,title,notes,cash_account_id,expense_account_id,actor_id,actor_name,reason,request_key,request_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[$entry['id'],$amount,$entry['dated'],$entry['title'],$entry['notes'],$entry['cash_account_id'],$entry['expense_account_id'],$admin['id'],$admin['username'],$reason,$key.'-munshi',$hash]);
  audit('corrected Wasooli collection','wasooli_collection_edit',$editId);return ['id'=>$editId,'collection_id'=>$id,'amount'=>$amount,'replayed'=>false];
 });
}
function wasooli_routes(string $action,string $method,array $p,array $user): void {
 if($action==='wasooli_customers'&&$method==='GET')response(wasooli_list($_GET));
 if($action==='wasooli_selected'&&$method==='POST'){
  $ids=$p['ids']??[];
  if(!is_array($ids)||!array_is_list($ids))fail('Invalid customer selection.');
  $ids=array_values(array_unique(array_map(fn($id)=>text(['id'=>$id],'id',40,true),$ids)));
  response(wasooli_list([],$ids));
 }
 if($action==='wasooli_customer'&&$method==='GET')response(wasooli_details(text($_GET,'account_id',40,true),$user,max(0,(int)($_GET['page']??0))));
 if($action==='wasooli_collect'&&$method==='POST')response($user['role']==='operations'?munshi_submit('wasooli',$p,$user):wasooli_save($p,$user),201);
 if($action==='edit_wasooli_collection'&&$method==='POST')response(wasooli_correct_collection($p,$user),201);
}

function migrate_munshi_approvals(): void {
 if(one("SELECT value FROM meta WHERE key='munshi_approvals_version' AND value='3'"))return;
 transaction(function(){
  $version=one("SELECT value FROM meta WHERE key='munshi_approvals_version'")['value']??null;
  if($version==='3')return;
  if($version==='1')run('ALTER TABLE munshi_submissions RENAME TO munshi_submissions_v1');
  run("CREATE TABLE IF NOT EXISTS munshi_submissions(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT NOT NULL CHECK(kind IN ('wasooli','expense','cash','booking_goods','booking_dispatch','booking_receipt')),submitted_by INTEGER NOT NULL,submitted_name TEXT NOT NULL,submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,status TEXT NOT NULL DEFAULT 'pending',request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,payload TEXT NOT NULL,amount INTEGER NOT NULL,approved_by INTEGER,approved_at TEXT,approved_payload TEXT,result_id INTEGER,result_json TEXT)");
  if($version==='1'){
   run('INSERT INTO munshi_submissions SELECT * FROM munshi_submissions_v1');
   run('DROP TABLE munshi_submissions_v1');
  }
  run('CREATE INDEX IF NOT EXISTS idx_munshi_submissions_pending ON munshi_submissions(status,submitted_by,kind)');
  run("CREATE TABLE IF NOT EXISTS approval_revisions(id INTEGER PRIMARY KEY,kind TEXT NOT NULL,submission_id INTEGER NOT NULL,actor_id INTEGER NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,before_payload TEXT NOT NULL,after_payload TEXT NOT NULL)");
  run("CREATE TABLE IF NOT EXISTS munshi_group_settlements(request_key TEXT PRIMARY KEY,request_hash TEXT NOT NULL,actor_id INTEGER NOT NULL,result_json TEXT NOT NULL)");
  run("INSERT OR REPLACE INTO meta VALUES('munshi_approvals_version','3')");
 });
}
function munshi_post_submission(string $kind,array $p,array $owner): array {
 return match($kind){
  'wasooli'=>wasooli_save($p,$owner,true),
  'expense'=>operator_cash_expense($p,$owner,true),
  'cash'=>operator_cash_manual_receipt($p,$owner,true),
  'booking_goods'=>booking_write('booking_goods_save',$p,$owner,true),
  'booking_dispatch'=>booking_write('booking_dispatch_save',$p,$owner,true),
  'booking_receipt'=>booking_receive_driver_cash($p,$owner,true)
 };
}
function wasooli_duplicate_submission(array $payload,int $owner,string $status,?int $beforeId=null): ?array {
 $signature=function(array $values): string {
  unset($values['request_key'],$values['period_token'],$values['operator_id']);
  ksort($values);
  return shipment_version($values);
 };
 $expected=$signature($payload);
 foreach(query("SELECT s.id,s.payload,s.amount,(SELECT r.before_payload FROM approval_revisions r WHERE r.kind='wasooli' AND r.submission_id=s.id ORDER BY r.id LIMIT 1) original_payload FROM munshi_submissions s WHERE s.kind='wasooli' AND s.submitted_by=? AND s.status=? AND json_extract(s.payload,'$.account_id')=? ORDER BY s.id",[$owner,$status,$payload['account_id']??'']) as $candidate){
  if($beforeId!==null&&(int)$candidate['id']>=$beforeId)continue;
  foreach([$candidate['payload'],$candidate['original_payload']] as $candidatePayload)if($candidatePayload!==null&&hash_equals($expected,$signature(json_decode($candidatePayload,true,64,JSON_THROW_ON_ERROR))))return $candidate;
 }
 return null;
}
function munshi_submit(string $kind,array $p,array $user,bool $insideTransaction=false,?int $deliveryId=null): array {
 if($user['role']!=='operations')fail('Only a Munshi can submit this entry.',403);
 operator_cash_owner($user,$p);
 unset($p['linked_delivery_id']);if($deliveryId!==null)$p['linked_delivery_id']=$deliveryId;
 $key=text($p,'request_key',100,true);$hash=shipment_version([$kind,$p]);
 $save=function()use($kind,$p,$user,$key,$hash){
  $prior=one('SELECT * FROM munshi_submissions WHERE request_key=?',[$key]);
  if($prior){
   if((int)$prior['submitted_by']!==(int)$user['id']||!hash_equals($prior['request_hash'],$hash))throw new RuntimeException('This submission request was already used.',409);
   if($prior['status']==='discarded')throw new RuntimeException('This entry was discarded. Submit a new entry.',409);
   if($prior['status']==='approved')return [...json_decode($prior['result_json'],true),'pending'=>false,'status'=>'approved','replayed'=>true];
   return ['id'=>$prior['id'],'pending'=>true,'amount'=>$prior['amount'],'status'=>'pending','replayed'=>true];
  }
  if($kind==='wasooli'){
   if($duplicate=wasooli_duplicate_submission($p,(int)$user['id'],'pending'))return ['id'=>$duplicate['id'],'pending'=>true,'amount'=>$duplicate['amount'],'replayed'=>true];
   if(wasooli_duplicate_submission($p,(int)$user['id'],'approved'))throw new RuntimeException('This Wasooli collection was already settled. Refresh the customer balance.',409);
   if(wasooli_pending_customer(text($p,'account_id',40,true)))throw new RuntimeException('This customer has a collection awaiting cash receipt. Resolve it before receiving another payment.',409);
  }
  // Exercise the normal posting validations and roll back all provisional writes.
  run('SAVEPOINT validate_submission');
  try{$validated=munshi_post_submission($kind,$p,$user);}
  finally{run('ROLLBACK TO validate_submission');run('RELEASE validate_submission');}
  if(!empty($validated['replayed']))throw new RuntimeException('This entry has already been posted.',409);
  $amount=(int)($validated['amount']??money($p,'amount'));
  run('INSERT INTO munshi_submissions(kind,submitted_by,submitted_name,request_key,request_hash,payload,amount) VALUES(?,?,?,?,?,?,?)',[$kind,$user['id'],$user['username'],$key,$hash,json_encode($p,JSON_THROW_ON_ERROR),$amount]);
  $id=(int)db()->lastInsertId();audit('submitted','munshi_submission',$id);
  return ['id'=>$id,'pending'=>true,'amount'=>$amount];
 };return $insideTransaction?$save():transaction($save);
}
function munshi_booking_settlement_kinds(): array {
 return ['booking_goods','booking_dispatch','booking_receipt'];
}
function munshi_approval_rows(array $user,string $kind=''): array {
 $args=[];$where="s.status='pending'";
 if($user['role']!=='super_admin'){$where.=' AND s.submitted_by=?';$args[]=$user['id'];}
 if($kind!==''){$where.=' AND s.kind=?';$args[]=$kind;}
 $rows=query("SELECT s.id,s.kind,s.submitted_by,s.submitted_name,s.submitted_at,s.amount,s.payload,s.status,a.name customer FROM munshi_submissions s LEFT JOIN accounts a ON a.id=json_extract(s.payload,'$.account_id') WHERE $where ORDER BY s.id DESC",$args);
 foreach($rows as &$row){
  $p=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);
  $row['dated']=$p['dated'];$row['title']=match($row['kind']){
   'booking_goods'=>($p['bilty']??'').' · '.($p['receiver']??''),
   'booking_dispatch'=>($p['truck']??'').' · '.($p['driver']??''),
   'booking_receipt'=>'BD-'.($p['id']??''),
   default=>$row['customer']??(($p['expense_type']??'')==='labour_advance'?'Labour advance · '.($p['labour_name']??''):($p['title']??''))
  };
  if($row['kind']==='wasooli'){
   $duplicate=wasooli_duplicate_submission($p,(int)$row['submitted_by'],'approved');
   if($duplicate){$row['duplicate_of']=$duplicate['id'];$row['duplicate_status']='approved';}
   elseif($duplicate=wasooli_duplicate_submission($p,(int)$row['submitted_by'],'pending',(int)$row['id'])){$row['duplicate_of']=$duplicate['id'];$row['duplicate_status']='pending';}
  }
  $row['version']=munshi_submission_version($row);unset($row['payload'],$row['status']);
 }unset($row);
 return $rows;
}
function munshi_approval_routes(string $action,string $method,array $p,array $user): void {
 if($action==='munshi_pending'&&$method==='GET')response(['rows'=>munshi_approval_rows($user,(string)($_GET['kind']??''))]);
 if($action==='approvals'&&$method==='GET'){
  $rows=array_values(array_filter(munshi_approval_rows($user),fn($row)=>!in_array($row['kind'],['expense','cash','wasooli',...munshi_booking_settlement_kinds()],true)));
  foreach(['incoming'=>'incoming_submissions','delivery'=>'delivery_submissions','delivery_cash'=>'cash_collection_submissions'] as $kind=>$table){
   foreach(query("SELECT * FROM $table WHERE status='pending'") as $row){
    $payload=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);
    $title=$payload['receiver']??$payload['truck']??'';
    $amount=null;
    if($kind==='delivery'||$kind==='delivery_cash'){
     $amount=0;
     foreach($payload['walkin_cash']['items']??$payload['items']??[] as $line){
      $amount+=money($line,'bilty_received');
      $amount+=array_key_exists('service_received',$line)?money($line,'service_received'):money($line,'loading_received')+money($line,'suzuki_received')+money($line,'legacy_service_received');
     }
     if($kind==='delivery_cash'){$delivery=one('SELECT d.reference,d.receiver FROM deliveries d JOIN cash_collection_submissions s ON s.delivery_id=d.id WHERE s.id=?',[$row['id']]);$title=($delivery['reference']??'').' · '.($delivery['receiver']??'');}
    }
    $rows[]=['id'=>$row['id'],'kind'=>$kind,'submitted_name'=>$row['submitted_name'],'submitted_at'=>$row['submitted_at'],'dated'=>$payload['dated']??'','title'=>$title,'amount'=>$amount,'version'=>match($kind){'incoming'=>shipment_version([$row['payload']]),'delivery'=>delivery_submission_version($row),'delivery_cash'=>cash_submission_version($row)}];
   }
  }
  usort($rows,fn($a,$b)=>strcmp($b['submitted_at'],$a['submitted_at']));
  response(['rows'=>$rows]);
 }
 if($action==='munshi_submission'&&$method==='GET'){
  $row=one("SELECT * FROM munshi_submissions WHERE id=? AND status='pending'",[(int)($_GET['id']??0)]);if(!$row)fail('Submission is no longer pending.',404);
  if($user['role']!=='super_admin'&&(int)$row['submitted_by']!==(int)$user['id'])fail('This submission is unavailable.',403);
  $row['version']=munshi_submission_version($row);$row['payload']=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);
  if($row['kind']==='wasooli')$row['customer_name']=one('SELECT name FROM accounts WHERE id=?',[$row['payload']['account_id']])['name']??$row['payload']['account_id'];
  $row['cash_accounts']=query("SELECT id,name FROM accounts WHERE status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%') ORDER BY id");
  $row['expense_accounts']=query("SELECT id,name FROM accounts WHERE status='A' AND id LIKE '5-%' ORDER BY name");
  if(str_starts_with($row['kind'],'booking_'))$row['stations']=query("SELECT id,name FROM stations WHERE status='A' ORDER BY name");
  if($row['kind']==='booking_receipt')$row['dispatch']=one('SELECT d.* FROM '.booking_dispatch_balances_sql().' WHERE d.id=?',[(int)$row['payload']['id']]);
  response($row);
 }
 if($action==='discard_duplicate_wasooli'&&$method==='POST'){
  $count=transaction(function()use($p,$user){
   $entries=$p['entries']??[];
   if(!is_array($entries)||!$entries)throw new InvalidArgumentException('Choose duplicate entries to discard.');
   usort($entries,fn($a,$b)=>(int)$a['id']<=>(int)$b['id']);
   foreach($entries as $entry){
    $id=(int)($entry['id']??0);$row=one("SELECT * FROM munshi_submissions WHERE id=? AND kind='wasooli' AND status='pending'",[$id]);
    if(!$row||!hash_equals(munshi_submission_version($row),(string)($entry['version']??'')))throw new RuntimeException('The duplicate list changed. Refresh and review again.',409);
    $payload=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);$owner=(int)$row['submitted_by'];
    if(!wasooli_duplicate_submission($payload,$owner,'approved')&&!wasooli_duplicate_submission($payload,$owner,'pending',$id))throw new RuntimeException('The duplicate list changed. Refresh and review again.',409);
    run("UPDATE munshi_submissions SET status='discarded',approved_by=?,approved_at=CURRENT_TIMESTAMP WHERE id=?",[$user['id'],$id]);audit('discarded duplicate','munshi_submission',$id);
   }
   return count($entries);
  });response(['discarded'=>$count]);
 }
 if($action==='discard_munshi_submission'&&$method==='POST'){
  transaction(function()use($p,$user){
   $id=(int)($p['id']??0);
   $row=one("SELECT * FROM munshi_submissions WHERE id=? AND status='pending'",[$id]);
   if(!$row)throw new RuntimeException('Submission is no longer pending.',409);
   if(isset($p['version'])&&!hash_equals(munshi_submission_version($row),(string)$p['version']))throw new RuntimeException('Submission changed. Review the updated entry.',409);
   run("UPDATE munshi_submissions SET status='discarded',approved_by=?,approved_at=CURRENT_TIMESTAMP WHERE id=?",[$user['id'],$id]);audit('discarded','munshi_submission',$id);
  });response(['ok'=>true]);
 }
 if(in_array($action,['update_pending_delivery','update_pending_cash'],true)&&$method==='POST'){
  $result=transaction(function()use($action,$p,$user){
   $cash=$action==='update_pending_cash';$table=$cash?'cash_collection_submissions':'delivery_submissions';$kind=$cash?'delivery_cash':'delivery';
   $id=(int)($p['pending_id']??0);$row=one("SELECT * FROM $table WHERE id=? AND status='pending'",[$id]);
   if(!$row)throw new RuntimeException('Submission is no longer pending.',409);
   $version=$cash?cash_submission_version($row):delivery_submission_version($row);
   if(!hash_equals($version,(string)($p['pending_version']??'')))throw new RuntimeException('Submission changed. Reopen it before editing.',409);
   $original=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);
   $allowed=$cash?['dated','cash_account_id','notes','items']:['dated','receiver','mobile','cnic','remarks','items','delivery_mode','walkin_cash'];
   $values=array_replace($original,array_intersect_key($p,array_flip($allowed)));
   run('SAVEPOINT validate_legacy_update');
   try{
    if($cash){
     $invoice=delivery_cash_invoice((int)$row['delivery_id']);
     $values['delivery_id']=(int)$row['delivery_id'];$values['version']=$invoice['version'];
     $check=[...$values,'request_key'=>'validate-cash-'.bin2hex(random_bytes(16))];
     record_delivery_cash($check,['username'=>$row['submitted_name']],true,$id);
    }else create_delivery_entry([...$values,'pending_id'=>$id,'pending_version'=>$version],$user,true);
   }finally{run('ROLLBACK TO validate_legacy_update');run('RELEASE validate_legacy_update');}
   $json=record_approval_revision($kind,$id,$row['payload'],$values,$user);
   run("UPDATE $table SET payload=? WHERE id=?",[$json,$id]);
   return ['id'=>$id,'pending'=>true];
  });response($result);
 }
 if($action==='update_munshi_submission'&&$method==='POST')response(munshi_update($p,$user));
 if($action==='approve_munshi_submission'&&$method==='POST')response(munshi_approve($p,$user),201);
 if($action==='munshi_settlement_preview'&&$method==='GET')response(munshi_settlement_preview((int)($_GET['operator_id']??0)));
 if($action==='receive_munshi_cash'&&$method==='POST')response(munshi_receive_group($p,$user),201);
}
function record_approval_revision(string $kind,int $id,string $before,array $after,array $user): string {
 $json=json_encode($after,JSON_THROW_ON_ERROR);
 run('INSERT INTO approval_revisions(kind,submission_id,actor_id,before_payload,after_payload) VALUES(?,?,?,?,?)',[$kind,$id,$user['id'],$before,$json]);
 audit('updated pending entry',$kind.'_submission',$id);
 return $json;
}
function munshi_submission_version(array $row): string {
 return shipment_version([$row['payload'],(int)$row['amount'],$row['status']]);
}
function munshi_approval_values(array $row,array $original,array $p,array $owner): array {
   $allowed=match($row['kind']){
    'wasooli'=>['delivery_received','delivery_discount','loading_received','loading_discount','suzuki_received','suzuki_discount','legacy_received','amount','discount','balance_version','confirm_credit'],
    'booking_goods'=>['station_id','bilty','sender','sender_phone','receiver','receiver_phone','detail','qty','expense','freight','labour','godown','advance'],
    'booking_dispatch'=>['truck','driver','driver_mobile','driver_cnic','challan','remarks','cash_received','review_version'],
    'booking_receipt'=>['amount'],
    default=>['title','amount','expense_type','labour_name','expense_account_id']
   };
   $allowed=array_merge($allowed,['dated','cash_account_id','notes']);
   $values=array_replace($original,array_intersect_key($p,array_flip($allowed)));
   $values['operator_id']=$owner['id'];$values['period_token']=operator_cash_token((int)$owner['id']);
 return $values;
}
function munshi_update(array $p,array $user): array {
 return transaction(function()use($p,$user){
  $id=(int)($p['id']??0);$row=one("SELECT * FROM munshi_submissions WHERE id=? AND status='pending'",[$id]);
  if(!$row)throw new RuntimeException('Submission is no longer pending.',409);
  if(!hash_equals(munshi_submission_version($row),(string)($p['version']??'')))throw new RuntimeException('This submission changed. Reopen it before editing.',409);
  $owner=one("SELECT * FROM users WHERE id=? AND role='operations'",[$row['submitted_by']]);if(!$owner)throw new RuntimeException('The submitting Munshi account is unavailable.',409);
  $original=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);
  $values=munshi_approval_values($row,$original,$p,$owner);
  run('SAVEPOINT validate_updated_submission');
  try{$validated=munshi_post_submission($row['kind'],$values,$owner);}
  finally{run('ROLLBACK TO validate_updated_submission');run('RELEASE validate_updated_submission');}
  $amount=(int)($validated['amount']??money($values,'amount'));
  $json=record_approval_revision($row['kind'],$id,$row['payload'],$values,$user);
  run('UPDATE munshi_submissions SET payload=?,amount=? WHERE id=?',[$json,$amount,$id]);
  return ['id'=>$id,'pending'=>true,'amount'=>$amount];
 });
}
function munshi_approve(array $p,array $user,bool $insideTransaction=false): array {
 $save=function()use($p,$user,$insideTransaction){
   $id=(int)($p['id']??0);$row=one('SELECT * FROM munshi_submissions WHERE id=?',[$id]);
   if(!$row)throw new RuntimeException('Submission not found.',404);
   // Custody entries are posted by the versioned Receive cash transaction.
   if(!$insideTransaction&&in_array($row['kind'],['wasooli',...munshi_booking_settlement_kinds()],true))throw new RuntimeException('Receive cash in Munshi expense to post this entry.',409);
   if($row['status']==='approved'){
    if((int)$row['approved_by']===(int)$user['id']&&hash_equals($row['approved_payload'],json_encode($p,JSON_THROW_ON_ERROR)))return [...json_decode($row['result_json'],true),'replayed'=>true];
    throw new RuntimeException('Submission has already been approved.',409);
   }
   if($row['status']!=='pending')throw new RuntimeException('Submission is no longer pending.',409);
   $owner=one("SELECT * FROM users WHERE id=? AND role='operations'",[$row['submitted_by']]);if(!$owner)throw new RuntimeException('The submitting Munshi account is unavailable.',409);
   $original=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);
   if(isset($p['version'])&&!hash_equals(munshi_submission_version($row),(string)$p['version']))throw new RuntimeException('This submission changed. Review the updated entry.',409);
   $values=munshi_approval_values($row,$original,$p,$owner);
   if($row['kind']==='wasooli'&&($duplicate=wasooli_duplicate_submission($values,(int)$owner['id'],'approved')))throw new RuntimeException('This collection was already settled as Wasooli #'.$duplicate['id'].'. Discard the duplicate.',409);
   if($row['kind']==='wasooli'&&($duplicate=wasooli_duplicate_submission($values,(int)$owner['id'],'pending',$id)))throw new RuntimeException('This collection duplicates pending Wasooli #'.$duplicate['id'].'. Review the original entry.',409);
   $result=munshi_post_submission($row['kind'],$values,$owner);
   if($row['kind']==='expense'&&!empty($original['linked_delivery_id']))run('INSERT INTO delivery_expenses(delivery_id,operator_entry_id) VALUES(?,?)',[$original['linked_delivery_id'],$result['id']]);
   run("UPDATE munshi_submissions SET status='approved',approved_by=?,approved_at=CURRENT_TIMESTAMP,approved_payload=?,result_id=?,result_json=? WHERE id=?",[$user['id'],json_encode($p,JSON_THROW_ON_ERROR),$result['id'],json_encode($result,JSON_THROW_ON_ERROR),$id]);
   audit('approved','munshi_submission',$id);return $result;
 };
 return $insideTransaction?$save():transaction($save);
}
function munshi_settlement_preview(int $operator=0): array {
 $rows=[];
 foreach(query("SELECT id,username,full_name FROM users WHERE role='operations' ORDER BY id") as $owner){
  $id=(int)$owner['id'];if($operator&&$operator!==$id)continue;
  $period=operator_cash_open($id);$totals=operator_cash_totals($period);
  $pending=query("SELECT id,kind,payload,amount,status FROM munshi_submissions WHERE submitted_by=? AND status='pending' ORDER BY id",[$id]);
  $settlementRows=array_values(array_filter($pending,fn($r)=>in_array($r['kind'],['expense','cash','wasooli',...munshi_booking_settlement_kinds()],true)));
  if(!$totals['count']&&!$settlementRows)continue;
  $balance=(int)$totals['balance'];
  $collections=[];$bookings=[];
  foreach($settlementRows as $row){
   $payload=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);
   if($row['kind']==='wasooli'){
    $customer=one('SELECT name FROM accounts WHERE id=?',[$payload['account_id']]);
    $duplicate=wasooli_duplicate_submission($payload,$id,'approved')??wasooli_duplicate_submission($payload,$id,'pending',(int)$row['id']);
    $collections[]=['id'=>$row['id'],'title'=>$customer['name']??$payload['account_id'],'dated'=>$payload['dated'],
     'amount'=>(int)$row['amount'],'account'=>$payload['cash_account_id'],'version'=>munshi_submission_version($row),'duplicate_of'=>$duplicate['id']??null];
    if($duplicate)continue;
   }
   $movement=($row['kind']==='expense'?-1:1)*(int)$row['amount'];
   if(in_array($row['kind'],munshi_booking_settlement_kinds(),true)){
    [$title,$received,$paid]=match($row['kind']){
     'booking_goods'=>['Bilty '.$payload['bilty'].' · '.$payload['receiver'],money($payload,'advance'),money($payload,'expense')],
     'booking_dispatch'=>['Vehicle '.$payload['truck'].' · '.$payload['driver'],money($payload,'cash_received'),(int)$row['amount']-money($payload,'cash_received')],
     'booking_receipt'=>['Driver payment · BD-'.$payload['id'],(int)$row['amount'],0]
    };
    $movement=$received-$paid;
    $bookings[]=['id'=>$row['id'],'kind'=>$row['kind'],'title'=>$title,'dated'=>$payload['dated'],
     'account'=>$payload['cash_account_id'],'received'=>$received,'paid'=>$paid,'version'=>munshi_submission_version($row)];
   }
   if(str_starts_with($payload['cash_account_id']??'','1-101-'))$balance+=$movement;
  }
  $blockers=count($pending)-count($settlementRows)+(int)one("SELECT COUNT(*) n FROM cash_collection_submissions WHERE submitted_by=? AND status='pending'",[$id])['n'];
  $rows[]=['operator_id'=>$id,'name'=>$owner['full_name']?:$owner['username'],'balance'=>$balance,'wasooli'=>$collections,'bookings'=>$bookings,'pending_count'=>count($settlementRows),'pending_ids'=>array_column($settlementRows,'id'),'blocked'=>$blockers,'version'=>shipment_version([$period,$totals,$pending,$blockers])];
 }
 return ['rows'=>$rows,'version'=>shipment_version($rows),'received'=>array_sum(array_map(fn($r)=>max(0,$r['balance']),$rows)),'payable'=>array_sum(array_map(fn($r)=>max(0,-$r['balance']),$rows))];
}
function munshi_receive_group(array $p,array $user): array {
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid settlement request key.');$hash=shipment_version($p);
 return transaction(function()use($p,$user,$key,$hash){
  $prior=one('SELECT * FROM munshi_group_settlements WHERE request_key=?',[$key]);
  if($prior){
   if((int)$prior['actor_id']!==(int)$user['id']||!hash_equals($prior['request_hash'],$hash))throw new RuntimeException('This settlement request was already used.',409);
   return [...json_decode($prior['result_json'],true),'replayed'=>true];
  }
  $preview=munshi_settlement_preview((int)($p['operator_id']??0));
  if(!hash_equals($preview['version'],(string)($p['version']??'')))throw new RuntimeException('Munshi balances changed. Review the updated amount before receiving cash.',409);
  if(!$preview['rows'])throw new InvalidArgumentException('There are no Munshi balances to settle.');
  foreach($preview['rows'] as $row)if($row['blocked'])throw new RuntimeException('Resolve pending delivery cash entries for '.$row['name'].' before receiving cash.',409);
  foreach($preview['rows'] as $row){
   foreach($row['wasooli'] as $entry)if($entry['duplicate_of'])throw new RuntimeException('Resolve duplicate Wasooli entries in Munshi expense before receiving cash.',409);
   foreach($row['pending_ids'] as $id){
    try{munshi_approve(['id'=>$id],$user,true);}
    catch(RuntimeException|InvalidArgumentException $error){
     if($error instanceof PDOException)throw $error;
     foreach($row['wasooli'] as $entry)if($entry['id']===$id)throw new RuntimeException($entry['title'].' · Wasooli #'.$id.': '.$error->getMessage(),$error->getCode()?:409,$error);
     foreach($row['bookings'] as $entry)if($entry['id']===$id)throw new RuntimeException($entry['title'].': '.$error->getMessage(),$error->getCode()?:409,$error);
     throw $error;
    }
   }
   $period=operator_cash_open($row['operator_id']);$totals=operator_cash_totals($period);
   if((int)$totals['balance']!==$row['balance'])throw new RuntimeException('The settlement amount changed. Review the balance again.',409);
   if($period&&$totals['count'])operator_cash_clear(['request_key'=>'group-'.hash('sha256',$key.'-'.$row['operator_id']),'period_id'=>$period['id'],'version'=>operator_cash_version($period),'notes'=>text($p,'notes',1000)],$user,true);
  }
  $result=['received'=>$preview['received'],'payable'=>$preview['payable'],'settled'=>count($preview['rows'])];
  run('INSERT INTO munshi_group_settlements VALUES(?,?,?,?)',[$key,$hash,$user['id'],json_encode($result,JSON_THROW_ON_ERROR)]);
  return $result;
 });
}
