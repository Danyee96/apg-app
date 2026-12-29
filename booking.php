<?php
declare(strict_types=1);

function migrate_bookings(): void {
 if(one("SELECT 1 FROM meta WHERE key='booking_workflow_version' AND value='2'"))return;
 transaction(function(){
  run("CREATE TABLE IF NOT EXISTS booking_dispatches (
   id INTEGER PRIMARY KEY, request_key TEXT UNIQUE NOT NULL, request_hash TEXT NOT NULL, actor_id INTEGER NOT NULL REFERENCES users(id),
   dated TEXT NOT NULL, station_id INTEGER NOT NULL REFERENCES stations(id), truck TEXT NOT NULL, driver TEXT NOT NULL,
   driver_mobile TEXT NOT NULL, driver_cnic TEXT NOT NULL, challan TEXT NOT NULL, remarks TEXT NOT NULL,
   amount INTEGER NOT NULL, voucher_id INTEGER REFERENCES vouchers(id))");
  run("CREATE TABLE IF NOT EXISTS booking_goods (
   id INTEGER PRIMARY KEY, request_key TEXT UNIQUE NOT NULL, request_hash TEXT NOT NULL, actor_id INTEGER NOT NULL REFERENCES users(id),
   dated TEXT NOT NULL, station_id INTEGER NOT NULL REFERENCES stations(id), bilty TEXT NOT NULL COLLATE NOCASE,
   sender TEXT NOT NULL, sender_phone TEXT NOT NULL, receiver TEXT NOT NULL, receiver_phone TEXT NOT NULL, detail TEXT NOT NULL,
   qty INTEGER NOT NULL CHECK(qty>0), expense INTEGER NOT NULL, freight INTEGER NOT NULL, labour INTEGER NOT NULL,
   godown INTEGER NOT NULL, advance INTEGER NOT NULL, dispatch_id INTEGER REFERENCES booking_dispatches(id),
   expense_voucher_id INTEGER REFERENCES vouchers(id), advance_voucher_id INTEGER REFERENCES vouchers(id),
   UNIQUE(station_id,bilty,dated))");
  run('CREATE INDEX IF NOT EXISTS booking_goods_station_pending ON booking_goods(station_id,dispatch_id,dated)');
  run('CREATE UNIQUE INDEX IF NOT EXISTS booking_goods_expense_voucher ON booking_goods(expense_voucher_id)');
  run('CREATE INDEX IF NOT EXISTS booking_goods_dispatch ON booking_goods(dispatch_id)');
  if(!in_array('initial_received',array_column(query('PRAGMA table_info(booking_dispatches)'),'name'),true)){
   run('ALTER TABLE booking_dispatches ADD COLUMN initial_received INTEGER NOT NULL DEFAULT 0');
   run('UPDATE booking_dispatches SET initial_received=MAX(0,amount)');
  }
  run("CREATE TABLE IF NOT EXISTS booking_driver_receipts (
   id INTEGER PRIMARY KEY, dispatch_id INTEGER NOT NULL REFERENCES booking_dispatches(id),
   request_key TEXT UNIQUE NOT NULL, request_hash TEXT NOT NULL, actor_id INTEGER NOT NULL REFERENCES users(id),
   dated TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0), cash_account_id TEXT NOT NULL REFERENCES accounts(id),
   notes TEXT NOT NULL, voucher_id INTEGER NOT NULL UNIQUE REFERENCES vouchers(id))");
  run('CREATE INDEX IF NOT EXISTS booking_driver_receipts_dispatch ON booking_driver_receipts(dispatch_id)');
  foreach([
   ['1-BKG-001','Booking driver receivables','BKR','BOOKING RECEIVABLES'],
   ['5-BKG-001','Booking bilty kharcha','BKG','BOOKING EXPENSES'],
   ['2-204-BKG','Booking customer advances','BKA','BOOKING ADVANCES'],
   ['3-301-BKC','Booking commission','BKI','BOOKING INCOME'],
   ['3-301-BKL','Booking labour income','BKI','BOOKING INCOME'],
   ['3-301-BKG','Booking godown income','BKI','BOOKING INCOME'],
  ] as $account)run('INSERT OR IGNORE INTO accounts(id,name,group_code,group_name,customer) VALUES(?,?,?,?,0)',$account);
  run("INSERT OR REPLACE INTO meta(key,value) VALUES('booking_workflow_version','2')");
 });
}

function booking_totals(array $rows): array {
 $totals=array_fill_keys(['qty','expense','freight','commission','labour','godown','advance'],0);
 foreach($rows as $row){
  foreach($totals as $key=>$_)$totals[$key]+=$key==='commission'?intdiv((int)$row['freight']*15+50,100):(int)$row[$key];
 }
 $totals['bilties']=count($rows);
 $totals['freight_remaining']=$totals['freight']-$totals['advance'];
 $totals['total']=$totals['freight']+$totals['labour']+$totals['godown'];
 $totals['our_total']=$totals['commission']+$totals['labour']+$totals['godown'];
 $totals['driver_total']=$totals['freight']-$totals['commission'];
 $totals['driver_gross']=$totals['expense']+$totals['our_total'];
 $totals['driver_net']=$totals['driver_gross']-$totals['advance'];
 return $totals;
}

function booking_cash_voucher(string $dated,string $title,array $entries,array $user,string $cash): ?int {
 $entries=array_values(array_filter($entries,fn($row)=>$row[1]||$row[2]));
 if(!$entries)return null;
 $movement=0;
 foreach($entries as [$account,$debit,$credit])if($account===$cash)$movement+=$debit-$credit;
 $voucher=delivery_system_voucher($movement>0?'RV':($movement<0?'PV':'JV'),$dated,$title,$entries);
 if($movement && $user['role']==='operations'){
  $period=operator_cash_open((int)$user['id'],true);
  run('INSERT INTO operator_cash_entries(period_id,operator_id,kind,dated,amount,title,cash_account_id,expense_account_id,voucher_id,actor_id,actor_name) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[
   $period['id'],$user['id'],$movement>0?'collection':'expense',$dated,abs($movement),$title,$cash,
   $movement<0&&str_starts_with($title,'Booking kharcha')?'5-BKG-001':null,$voucher,$user['id'],$user['username']
  ]);
 }
 return $voucher;
}

function booking_dispatch_selection(array $p,int $station,string $dated): array {
  $ids=$p['items']??null;
  if(!is_array($ids)||!array_is_list($ids)||!$ids||count($ids)>500)fail('Select between 1 and 500 bilties.');
  $ids=array_map(fn($id)=>filter_var($id,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]),$ids);
  if(in_array(false,$ids,true)||count(array_unique($ids))!==count($ids))fail('Choose each bilty once.');
  $marks=implode(',',array_fill(0,count($ids),'?'));
  $rows=query("SELECT * FROM booking_goods WHERE id IN ($marks) AND station_id=? AND dispatch_id IS NULL AND dated<=? ORDER BY id",[...$ids,$station,$dated]);
  if(count($rows)!==count($ids))fail('Some bilties are already dispatched, belong to another station, or were booked after this date.',409);

 return $rows;
}
function booking_review_version(array $rows,int $station,string $dated,array $totals): string {
 // Retain the existing review token for pending dispatches and older offline clients.
 $totals['driver_total']-=$totals['expense'];
 return shipment_version([$station,$dated,array_column($rows,'id'),$totals]);
}

function booking_write(string $action,array $p,array $user,bool $insideTransaction=false): array {
 $dispatch=$action==='booking_dispatch_save';
 $table=$dispatch?'booking_dispatches':'booking_goods';
 $key=text($p,'request_key',100,true);
 if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))fail('Invalid booking request key.');
 $hash=shipment_version($p);
 $save=function()use($dispatch,$table,$key,$hash,$p,$user){
  $old=one("SELECT id,actor_id,request_hash FROM $table WHERE request_key=?",[$key]);
  if($old){
   if((int)$old['actor_id']!==(int)$user['id']||!hash_equals($old['request_hash'],$hash))throw new RuntimeException('This booking request was already used.',409);
   return ['id'=>$old['id'],'replayed'=>true];
  }
  $dated=day($p);
  if($dated>date('Y-m-d'))fail('Date cannot be in the future.');
  $station=(int)($p['station_id']??0);
  if(!one("SELECT id FROM stations WHERE id=? AND status='A'",[$station]))fail('Choose an active destination station.');
  $cash=text($p,'cash_account_id',40,true);
  if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$cash]))fail('Choose an active cash or bank account.');

  if(!$dispatch){
   $bilty=text($p,'bilty',60,true);
   $qty=filter_var($p['qty']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>1000000]]);
   if(!$qty)fail('Enter a valid quantity.');
   if(one('SELECT id FROM booking_goods WHERE station_id=? AND bilty=? AND dated=?',[$station,$bilty,$dated]))fail('This bilty is already booked for this station and date.',409);
   $amounts=array_map(fn($field)=>money($p,$field),['expense','freight','labour','godown','advance']);
   [$expense,$freight,$labour,$godown,$advance]=$amounts;
   if($advance>$freight+$labour+$godown+$expense)fail('Customer advance cannot exceed the booking total.');
   run('INSERT INTO booking_goods(request_key,request_hash,actor_id,dated,station_id,bilty,sender,sender_phone,receiver,receiver_phone,detail,qty,expense,freight,labour,godown,advance) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[
    $key,$hash,$user['id'],$dated,$station,$bilty,text($p,'sender',120,true),text($p,'sender_phone',40),
    text($p,'receiver',120,true),text($p,'receiver_phone',40),text($p,'detail',500,true),$qty,...$amounts
   ]);
   $id=(int)db()->lastInsertId();
   $expenseVoucher=booking_cash_voucher($dated,"Booking kharcha · BK-$id · $bilty",[['5-BKG-001',$expense,0],[$cash,0,$expense]],$user,$cash);
   $advanceVoucher=booking_cash_voucher($dated,"Booking customer advance · BK-$id · $bilty",[[$cash,$advance,0],['2-204-BKG',0,$advance]],$user,$cash);
   run('UPDATE booking_goods SET expense_voucher_id=?,advance_voucher_id=? WHERE id=?',[$expenseVoucher,$advanceVoucher,$id]);
   audit('booked','booking_goods',$id);
   return ['id'=>$id,'amount'=>$expense+$advance];
  }

  $rows=booking_dispatch_selection($p,$station,$dated);
  $ids=array_column($rows,'id');
  $marks=implode(',',array_fill(0,count($ids),'?'));
  $totals=booking_totals($rows);
  if(!hash_equals(booking_review_version($rows,$station,$dated,$totals),(string)($p['review_version']??'')))fail('The settlement changed. Review the totals again.',409);
  $net=$totals['driver_net'];
  if($net>0)text($p,'cash_received',13,true);
  $received=money($p,'cash_received');
  if($received>max(0,$net))fail('Cash received cannot exceed the amount the driver owes.');
  $outstanding=max(0,$net)-$received;
  run('INSERT INTO booking_dispatches(request_key,request_hash,actor_id,dated,station_id,truck,driver,driver_mobile,driver_cnic,challan,remarks,amount,initial_received) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',[
   $key,$hash,$user['id'],$dated,$station,text($p,'truck',60,true),text($p,'driver',100,true),
   text($p,'driver_mobile',40),text($p,'driver_cnic',40),text($p,'challan',60),text($p,'remarks',500),$net,$received
  ]);
  $id=(int)db()->lastInsertId();
  $voucher=booking_cash_voucher($dated,"Booking delivery settlement · BD-$id",[
   [$cash,$received,max(-$net,0)],['1-BKG-001',$outstanding,0],['2-204-BKG',$totals['advance'],0],
   ['5-BKG-001',0,$totals['expense']],['3-301-BKC',0,$totals['commission']],
   ['3-301-BKL',0,$totals['labour']],['3-301-BKG',0,$totals['godown']]
  ],$user,$cash);
  run('UPDATE booking_dispatches SET voucher_id=? WHERE id=?',[$voucher,$id]);
  run("UPDATE booking_goods SET dispatch_id=? WHERE id IN ($marks)",[$id,...$ids]);
  audit('settled','booking_delivery',$id);
  return ['id'=>$id,'totals'=>$totals,'cash_received'=>$received,'outstanding'=>$outstanding,'amount'=>$received+max(0,-$net)];
 };return $insideTransaction?$save():transaction($save);
}

function booking_dispatch_balances_sql(): string {
 return '(SELECT d.*,d.initial_received+COALESCE(r.received,0) collected,MAX(0,d.amount)-d.initial_received-COALESCE(r.received,0) outstanding,r.last_received
  FROM booking_dispatches d LEFT JOIN
   (SELECT dispatch_id,SUM(amount) received,MAX(dated) last_received FROM booking_driver_receipts GROUP BY dispatch_id) r
   ON r.dispatch_id=d.id) d';
}

function booking_driver_previous(array $p): array {
 $normalizeName=static fn($value)=>mb_strtolower(preg_replace('/\s+/u',' ',trim((string)$value)));
 $normalizeNumber=static fn($value)=>preg_replace('/\D/','',(string)$value);
 $name=$normalizeName($p['driver']??'');
 $mobile=$normalizeNumber($p['driver_mobile']??'');
 $cnic=$normalizeNumber($p['driver_cnic']??'');
 $total=0;$trips=[];
 if($name==='')return ['outstanding'=>0,'trips'=>[]];
 foreach(query('SELECT d.id,d.driver,d.driver_mobile,d.driver_cnic,d.dated,d.outstanding FROM '.booking_dispatch_balances_sql().' WHERE d.outstanding>0 ORDER BY d.dated DESC,d.id DESC') as $row){
  if($normalizeName($row['driver'])!==$name)continue;
  $oldMobile=$normalizeNumber($row['driver_mobile']);
  $oldCnic=$normalizeNumber($row['driver_cnic']);
  if(($mobile!==''&&$oldMobile!==''&&$mobile!==$oldMobile)||($cnic!==''&&$oldCnic!==''&&$cnic!==$oldCnic))continue;
  $total+=(int)$row['outstanding'];
  $trips[]=['id'=>$row['id'],'dated'=>$row['dated'],'outstanding'=>(int)$row['outstanding']];
 }
 return ['outstanding'=>$total,'trips'=>$trips];
}

function booking_receive_driver_cash(array $p,array $user,bool $insideTransaction=false): array {
 $id=(int)($p['id']??0);
 $key=text($p,'request_key',100,true);
 if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))fail('Invalid booking receipt request key.');
 $hash=shipment_version($p);
 $save=function()use($p,$user,$id,$key,$hash){
  $prior=one('SELECT id,actor_id,request_hash FROM booking_driver_receipts WHERE request_key=?',[$key]);
  if($prior){
   if((int)$prior['actor_id']!==(int)$user['id']||!hash_equals($prior['request_hash'],$hash))throw new RuntimeException('This receipt request was already used.',409);
   return ['id'=>$prior['id'],'replayed'=>true];
  }
  $dispatch=one('SELECT d.* FROM '.booking_dispatch_balances_sql().' WHERE d.id=?',[$id]);
  if(!$dispatch)fail('Booking delivery not found.',404);
  $received=money($p,'amount');
  if(!$received)fail('Enter the amount received.');
  if($received>(int)$dispatch['outstanding'])fail('The receipt exceeds the current driver balance. Refresh and review the balance.',409);
  $dated=day($p);
  if($dated>date('Y-m-d')||$dated<($dispatch['last_received']??$dispatch['dated']))fail('Choose a receipt date between the last booking payment and today.');
  $cash=text($p,'cash_account_id',40,true);
  if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$cash]))fail('Choose an active cash or bank account.');
  $notes=text($p,'notes',500);
  $voucher=booking_cash_voucher($dated,"Booking driver payment · BD-$id",[[$cash,$received,0],['1-BKG-001',0,$received]],$user,$cash);
  run('INSERT INTO booking_driver_receipts(dispatch_id,request_key,request_hash,actor_id,dated,amount,cash_account_id,notes,voucher_id) VALUES(?,?,?,?,?,?,?,?,?)',[
   $id,$key,$hash,$user['id'],$dated,$received,$cash,$notes,$voucher
  ]);
  $receipt=(int)db()->lastInsertId();
  audit('received','booking_driver_receipt',$receipt);
  return ['id'=>$receipt,'outstanding'=>(int)$dispatch['outstanding']-$received,'amount'=>$received];
 };return $insideTransaction?$save():transaction($save);
}

function booking_routes(string $action,string $method,array $p,array $user): void {
 if($method==='POST' && in_array($action,['booking_goods_save','booking_dispatch_save'],true))response($user['role']==='operations'?munshi_submit($action==='booking_goods_save'?'booking_goods':'booking_dispatch',$p,$user):booking_write($action,$p,$user));
 if($action==='booking_driver_receive'&&$method==='POST')response($user['role']==='operations'?munshi_submit('booking_receipt',$p,$user):booking_receive_driver_cash($p,$user));
 if($action==='booking_workspace'&&$method==='GET'){
  $station=(int)($_GET['station_id']??0);
  $args=[];$where=' WHERE 1=1';
  if($station){$where.=' AND g.station_id=?';$args[]=$station;}
  if(!empty($_GET['search'])){
   $where.=" AND (g.bilty LIKE ? ESCAPE '\\' OR g.sender LIKE ? ESCAPE '\\' OR g.receiver LIKE ? ESCAPE '\\' OR g.detail LIKE ? ESCAPE '\\')";
   array_push($args,...array_fill(0,4,pattern()));
  }
  $listCounts=one('SELECT COUNT(*) total,COALESCE(SUM(g.dispatch_id IS NULL),0) awaiting,COALESCE(SUM(g.dispatch_id IS NOT NULL),0) dispatched FROM booking_goods g'.$where,$args);
  $statusWhere=match($_GET['goods_status']??''){ 'awaiting'=>'g.dispatch_id IS NULL','dispatched'=>'g.dispatch_id IS NOT NULL',default=>'1=1' };
  $where.=' AND '.$statusWhere;
  $list=paged('booking_goods g JOIN stations s ON s.id=g.station_id',$where,$args,'g.*,s.name station','g.dated DESC,g.id DESC');
  $list['counts']=$listCounts;
  $list['stations']=query('SELECT id,name,status FROM stations ORDER BY name COLLATE NOCASE');
  $list['station_totals']=query('SELECT s.id,s.name,COUNT(*) bilties,SUM(g.qty) qty,SUM(g.freight) freight,SUM(g.labour) labour,SUM(g.godown) godown,SUM(g.advance) advance,SUM(g.expense) expense,SUM((g.freight*15+50)/100) commission FROM booking_goods g JOIN stations s ON s.id=g.station_id WHERE '.$statusWhere.' GROUP BY s.id ORDER BY s.name COLLATE NOCASE');
  $list['cash_accounts']=query("SELECT id,name FROM accounts WHERE status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%') ORDER BY id");
  response($list);
 }
 if($action==='booking_pending'&&$method==='GET'){
  $station=(int)($_GET['station_id']??0);
  $rows=query('SELECT g.id,g.dated,g.station_id,s.name station,g.bilty,g.sender,g.receiver,g.detail,g.qty,g.expense,g.freight,g.labour,g.godown,g.advance FROM booking_goods g JOIN stations s ON s.id=g.station_id WHERE g.dispatch_id IS NULL AND g.dated<=?'.($station?' AND g.station_id=?':'').' ORDER BY s.name,g.dated,g.id',[day($_GET),...($station?[$station]:[])]);
  response(['rows'=>$rows]);
 }
 if($action==='booking_driver_balance'&&$method==='POST')response(booking_driver_previous($p));
 if($action==='booking_review'&&$method==='POST'){
  $station=(int)($p['station_id']??0);$dated=day($p);
  $rows=booking_dispatch_selection($p,$station,$dated);
  $totals=booking_totals($rows);
  response(['totals'=>$totals,'version'=>booking_review_version($rows,$station,$dated,$totals),'previous'=>booking_driver_previous($p)]);
 }
 if(in_array($action,['booking_dispatches','booking_ledger'],true)&&$method==='GET'){
  $station=(int)($_GET['station_id']??0);
  $args=$station?[$station]:[];
  $where=$station?' WHERE d.station_id=?':' WHERE 1=1';
  if(in_array($action,['booking_ledger','booking_dispatches'],true)){
   $where.=match($_GET['status']??''){ 'outstanding'=>' AND d.outstanding>0','settled'=>' AND d.outstanding=0',default=>'' };
   if(!empty($_GET['search'])){
    $where.=" AND (d.driver LIKE ? ESCAPE '\\' OR d.driver_mobile LIKE ? ESCAPE '\\' OR d.truck LIKE ? ESCAPE '\\' OR ('BD-'||d.id) LIKE ? ESCAPE '\\')";
    array_push($args,...array_fill(0,4,pattern()));
   }
  }
  $from=booking_dispatch_balances_sql().' JOIN stations s ON s.id=d.station_id';
  $list=paged($from,$where,$args,'d.*,s.name station,(SELECT COUNT(*) FROM booking_goods g WHERE g.dispatch_id=d.id) bilties','d.dated DESC,d.id DESC');
  if($action==='booking_dispatches'){
   $list['dispatch_totals']=one('SELECT COUNT(*) bilties,COALESCE(SUM(g.qty),0) qty,COALESCE(SUM(g.freight),0) freight,COALESCE(SUM(g.expense),0) expense,COALESCE(SUM(g.labour),0) labour,COALESCE(SUM(g.godown),0) godown,COALESCE(SUM(g.advance),0) advance,COALESCE(SUM((g.freight*15+50)/100),0) commission FROM booking_goods g WHERE g.dispatch_id IN (SELECT d.id FROM '.$from.$where.')',$args);
  }
  $list['summary']=one('SELECT COALESCE(SUM(MAX(0,d.amount)),0) amount,COALESCE(SUM(d.collected),0) collected,COALESCE(SUM(d.outstanding),0) outstanding,COALESCE(SUM(MAX(0,-d.amount)),0) paid_to_driver FROM '.$from.$where,$args);
  if($action==='booking_dispatches'){
   $list['station_counts']=query('SELECT s.id,s.name,COUNT(*) trips FROM booking_dispatches d JOIN stations s ON s.id=d.station_id GROUP BY s.id ORDER BY s.name');
   $list['trip_totals']=query('SELECT g.dispatch_id,COUNT(*) bilties,SUM(g.qty) qty,SUM(g.freight) freight,SUM(g.expense) expense,SUM(g.labour) labour,SUM(g.godown) godown,SUM(g.advance) advance,SUM((g.freight*15+50)/100) commission FROM booking_goods g WHERE g.dispatch_id IN ('.implode(',',array_map('intval',array_column($list['rows'],'id'))?:[0]).') GROUP BY g.dispatch_id');
  }
  response($list);
 }
 if($action==='booking_dispatch_detail'&&$method==='GET'){
  $id=(int)($_GET['id']??0);
  $header=one('SELECT d.*,s.name station FROM '.booking_dispatch_balances_sql().' JOIN stations s ON s.id=d.station_id WHERE d.id=?',[$id]);
  if(!$header)fail('Booking delivery not found.',404);
  $rows=query('SELECT * FROM booking_goods WHERE dispatch_id=? ORDER BY id',[$id]);
  $receipts=query('SELECT r.dated,r.amount,r.notes,a.name account,v.reference,u.username recorded_by
   FROM booking_driver_receipts r JOIN accounts a ON a.id=r.cash_account_id JOIN vouchers v ON v.id=r.voucher_id JOIN users u ON u.id=r.actor_id
   WHERE r.dispatch_id=? ORDER BY r.dated DESC,r.id DESC',[$id]);
  if((int)$header['initial_received']>0){
   $initial=one("SELECT v.reference,a.name account,u.username recorded_by FROM vouchers v JOIN voucher_lines l ON l.voucher_id=v.id
    JOIN accounts a ON a.id=l.account_id JOIN users u ON u.id=? WHERE v.id=? AND (a.id LIKE '1-101-%' OR a.id LIKE '1-106-%') AND l.debit>0",[$header['actor_id'],$header['voucher_id']]);
   $receipts[]=['dated'=>$header['dated'],'amount'=>$header['initial_received'],'notes'=>'Received at dispatch',...($initial??[])];
  }
  response(['header'=>$header,'rows'=>$rows,'totals'=>booking_totals($rows),'receipts'=>$receipts]);
 }
}
