<?php
declare(strict_types=1);

function migrate_operator_cash(): void {
 if(one("SELECT value FROM meta WHERE key='operator_cash_version'")){migrate_operator_cash_edits();migrate_admin_expenses();return;}
 transaction(function(){
  if(one("SELECT value FROM meta WHERE key='operator_cash_version'"))return;
  run('CREATE TABLE operator_cash_periods(id INTEGER PRIMARY KEY AUTOINCREMENT,operator_id INTEGER NOT NULL REFERENCES users(id),opened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,closed_at TEXT,closed_by INTEGER REFERENCES users(id),settlement_amount INTEGER,settlement_note TEXT NOT NULL DEFAULT \'\',close_request_key TEXT UNIQUE,close_request_hash TEXT)');
  run('CREATE UNIQUE INDEX operator_cash_open_period ON operator_cash_periods(operator_id) WHERE closed_at IS NULL');
  run("CREATE TABLE operator_cash_entries(id INTEGER PRIMARY KEY AUTOINCREMENT,period_id INTEGER NOT NULL REFERENCES operator_cash_periods(id),operator_id INTEGER NOT NULL REFERENCES users(id),kind TEXT NOT NULL CHECK(kind IN ('collection','expense')),dated TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,amount INTEGER NOT NULL CHECK(amount>0),title TEXT NOT NULL,notes TEXT NOT NULL DEFAULT '',cash_account_id TEXT NOT NULL REFERENCES accounts(id),expense_account_id TEXT REFERENCES accounts(id),receipt_id INTEGER UNIQUE REFERENCES delivery_cash_receipts(id),voucher_id INTEGER UNIQUE REFERENCES vouchers(id),actor_id INTEGER REFERENCES users(id),actor_name TEXT NOT NULL,request_key TEXT UNIQUE,request_hash TEXT)");
  run('CREATE INDEX operator_cash_entries_period ON operator_cash_entries(period_id,id)');
  run('CREATE INDEX operator_cash_entries_owner ON operator_cash_entries(operator_id,dated,id)');
  run("CREATE TRIGGER operator_cash_immutable_update BEFORE UPDATE ON operator_cash_entries BEGIN SELECT RAISE(ABORT,'Munshi cash entries cannot be edited.'); END");
  run("CREATE TRIGGER operator_cash_immutable_delete BEFORE DELETE ON operator_cash_entries BEGIN SELECT RAISE(ABORT,'Munshi cash entries cannot be deleted.'); END");
  run("INSERT OR IGNORE INTO accounts(id,name,group_code,group_name,customer) VALUES('5-501-OPS','Munshi daily expenses','501','EXPENSE OFFICE',0)");
  run("INSERT INTO meta(key,value) VALUES('operator_cash_receipt_floor',?)",[(string)(one('SELECT MAX(id) n FROM delivery_cash_receipts')['n']??0)]);
  run("INSERT INTO meta(key,value) VALUES('operator_cash_enabled_at',?)",[gmdate('c')]);
  run("INSERT INTO meta(key,value) VALUES('operator_cash_version','1')");
  audit('enabled new collections only','operator_cash','1');
 });
 migrate_operator_cash_edits();
 migrate_admin_expenses();
}
function migrate_operator_cash_edits(): void {
 if(one("SELECT value FROM meta WHERE key='operator_cash_edits_version'"))return;
 transaction(function(){
  run('CREATE TABLE IF NOT EXISTS operator_cash_entry_edits(id INTEGER PRIMARY KEY AUTOINCREMENT,entry_id INTEGER NOT NULL REFERENCES operator_cash_entries(id),amount INTEGER NOT NULL CHECK(amount>0),dated TEXT NOT NULL,title TEXT NOT NULL,notes TEXT NOT NULL,cash_account_id TEXT NOT NULL REFERENCES accounts(id),expense_account_id TEXT REFERENCES accounts(id),actor_id INTEGER NOT NULL REFERENCES users(id),actor_name TEXT NOT NULL,reason TEXT NOT NULL,excluded INTEGER NOT NULL DEFAULT 0 CHECK(excluded IN (0,1)),reversal_voucher_id INTEGER REFERENCES vouchers(id),replacement_voucher_id INTEGER REFERENCES vouchers(id),request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  run('CREATE INDEX IF NOT EXISTS idx_operator_cash_entry_edits_entry ON operator_cash_entry_edits(entry_id,id)');
  run("CREATE TRIGGER IF NOT EXISTS operator_cash_entry_edits_immutable_update BEFORE UPDATE ON operator_cash_entry_edits BEGIN SELECT RAISE(ABORT,'Munshi cash corrections cannot be edited.'); END");
  run("CREATE TRIGGER IF NOT EXISTS operator_cash_entry_edits_immutable_delete BEFORE DELETE ON operator_cash_entry_edits BEGIN SELECT RAISE(ABORT,'Munshi cash corrections cannot be deleted.'); END");
  run("INSERT OR IGNORE INTO meta(key,value) VALUES('operator_cash_edits_version','1')");
 });
}
function migrate_admin_expenses(): void {
 if(!one("SELECT value FROM meta WHERE key='profit_withdrawal_accounts_version'"))transaction(function(){
  run("INSERT OR IGNORE INTO accounts(id,name,group_code,group_name,customer) VALUES('5-PROFIT-GOD','Take profit Godown','PROFIT','PROFIT WITHDRAWALS',0)");
  run("INSERT OR IGNORE INTO accounts(id,name,group_code,group_name,customer) VALUES('5-PROFIT-SUZ','Take profit Suzuki','PROFIT','PROFIT WITHDRAWALS',0)");
  run("INSERT OR IGNORE INTO meta(key,value) VALUES('profit_withdrawal_accounts_version','1')");
 });
 if((one("SELECT value FROM meta WHERE key='admin_expenses_version'")['value']??null)==='2')return;
 transaction(function(){
  run('CREATE TABLE IF NOT EXISTS admin_expenses(id INTEGER PRIMARY KEY AUTOINCREMENT,request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,actor_id INTEGER NOT NULL REFERENCES users(id),dated TEXT NOT NULL,title TEXT NOT NULL,notes TEXT NOT NULL DEFAULT \'\',amount INTEGER NOT NULL CHECK(amount>0),cash_account_id TEXT NOT NULL REFERENCES accounts(id),expense_account_id TEXT NOT NULL REFERENCES accounts(id),voucher_id INTEGER NOT NULL UNIQUE REFERENCES vouchers(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  run('CREATE INDEX IF NOT EXISTS idx_admin_expenses_date ON admin_expenses(dated,id)');
  run("INSERT OR IGNORE INTO admin_expenses(request_key,request_hash,actor_id,dated,title,notes,amount,cash_account_id,expense_account_id,voucher_id) SELECT 'operator-entry-'||e.id,lower(hex(randomblob(32))),e.actor_id,COALESCE(x.dated,e.dated),COALESCE(x.title,e.title),COALESCE(x.notes,e.notes),COALESCE(x.amount,e.amount),COALESCE(x.cash_account_id,e.cash_account_id),COALESCE(x.expense_account_id,e.expense_account_id),COALESCE(x.replacement_voucher_id,e.voucher_id) FROM operator_cash_entries e JOIN users u ON u.id=e.actor_id LEFT JOIN operator_cash_entry_edits x ON x.id=(SELECT id FROM operator_cash_entry_edits WHERE entry_id=e.id ORDER BY id DESC LIMIT 1) WHERE e.kind='expense' AND e.expense_account_id IS NOT NULL AND u.role='super_admin'");
  run("INSERT INTO meta(key,value) VALUES('admin_expenses_version','2') ON CONFLICT(key) DO UPDATE SET value='2'");
 });
}
function admin_expenses_list(array $p): array {
 $args=[];$where=' WHERE 1=1';$search=text($p,'search',120);if($search!==''){$pattern='%'.str_replace(['\\','%','_'],['\\\\','\\%','\\_'],$search).'%';$where.=" AND (e.title LIKE ? ESCAPE '\\' OR e.notes LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\' OR x.name LIKE ? ESCAPE '\\')";array_push($args,$pattern,$pattern,$pattern,$pattern);}
 $where.=rangeWhere('e.dated',$args);$from='admin_expenses e JOIN accounts c ON c.id=e.cash_account_id JOIN accounts x ON x.id=e.expense_account_id JOIN users u ON u.id=e.actor_id';
 $category=text($p,'category',20);if($category!==''){$where.=' AND x.group_code=?';$args[]=$category;}
 $result=paged($from,$where,$args,'e.*,c.name paid_from,x.name expense_account,x.group_code,x.group_name,u.username,u.full_name','e.dated DESC,e.id DESC');$result['amount']=(int)(one('SELECT COALESCE(SUM(e.amount),0) amount FROM '.$from.$where,$args)['amount']??0);
 $result['category_totals']=query('SELECT x.group_code,x.group_name,COUNT(*) entries,SUM(e.amount) amount FROM '.$from.$where.' GROUP BY x.group_code,x.group_name ORDER BY x.group_code',$args);
 $result['cash_accounts']=query("SELECT id,name FROM accounts WHERE status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%') ORDER BY id");$result['expense_accounts']=query("SELECT id,name,group_code,group_name FROM accounts WHERE status='A' AND id LIKE '5-%' ORDER BY name COLLATE NOCASE,id");return $result;
}
function admin_expense_save(array $p,array $user): array {
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid expense request key.');$hash=shipment_version($p);
 return transaction(function()use($p,$user,$key,$hash){$existing=one('SELECT * FROM admin_expenses WHERE request_key=?',[$key]);if($existing){if((int)$existing['actor_id']!==(int)$user['id']||!hash_equals($existing['request_hash'],$hash))throw new RuntimeException('This expense request was already used for different values.',409);return ['id'=>$existing['id'],'replayed'=>true];}
  $amount=money($p,'amount');if(!$amount)throw new InvalidArgumentException('Expense amount must be greater than zero.');$dated=empty($p['dated'])?date('Y-m-d'):day($p);if($dated>date('Y-m-d'))throw new InvalidArgumentException('Expense date cannot be in the future.');$title=text($p,'title',150,true);$notes=text($p,'notes',1000);$cash=text($p,'cash_account_id',40,true);$expense=text($p,'expense_account_id',40,true);
  if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$cash]))throw new InvalidArgumentException('Choose an active cash or bank account.');if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND id LIKE '5-%'",[$expense]))throw new InvalidArgumentException('Choose an active expense account.');
  $voucher=delivery_system_voucher('PV',$dated,'Admin expense · '.$title,[[$expense,$amount,0],[$cash,0,$amount]]);run('INSERT INTO admin_expenses(request_key,request_hash,actor_id,dated,title,notes,amount,cash_account_id,expense_account_id,voucher_id) VALUES(?,?,?,?,?,?,?,?,?,?)',[$key,$hash,$user['id'],$dated,$title,$notes,$amount,$cash,$expense,$voucher]);$id=(int)db()->lastInsertId();audit('recorded admin expense','admin_expense',$id);return ['id'=>$id];});
}
function migrate_loans(): void {
 run('CREATE TABLE IF NOT EXISTS loans(id INTEGER PRIMARY KEY AUTOINCREMENT,lender TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),dated TEXT NOT NULL,cash_account_id TEXT NOT NULL REFERENCES accounts(id),voucher_id INTEGER NOT NULL UNIQUE REFERENCES vouchers(id),actor_id INTEGER NOT NULL REFERENCES users(id),request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,notes TEXT NOT NULL DEFAULT \'\',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
 run('CREATE TABLE IF NOT EXISTS loan_repayments(id INTEGER PRIMARY KEY AUTOINCREMENT,loan_id INTEGER NOT NULL REFERENCES loans(id),amount INTEGER NOT NULL CHECK(amount>0),dated TEXT NOT NULL,cash_account_id TEXT NOT NULL REFERENCES accounts(id),voucher_id INTEGER NOT NULL UNIQUE REFERENCES vouchers(id),actor_id INTEGER NOT NULL REFERENCES users(id),request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,notes TEXT NOT NULL DEFAULT \'\',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
}
function loans_list(): array {
 migrate_loans();
 return ['loans'=>query('SELECT l.*,a.name cash_account,COALESCE(SUM(r.amount),0) repaid,l.amount-COALESCE(SUM(r.amount),0) outstanding FROM loans l JOIN accounts a ON a.id=l.cash_account_id LEFT JOIN loan_repayments r ON r.loan_id=l.id GROUP BY l.id ORDER BY l.id DESC'),'repayments'=>query('SELECT r.*,l.lender,a.name cash_account FROM loan_repayments r JOIN loans l ON l.id=r.loan_id JOIN accounts a ON a.id=r.cash_account_id ORDER BY r.id DESC')];
}
function loan_repay(array $p,array $user): array {
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid loan repayment request.');$hash=shipment_version($p);
 return transaction(function()use($p,$user,$key,$hash){migrate_loans();$old=one('SELECT * FROM loan_repayments WHERE request_key=?',[$key]);if($old){if((int)$old['actor_id']!==(int)$user['id']||!hash_equals($old['request_hash'],$hash))throw new RuntimeException('This repayment request was already used for different values.',409);return ['id'=>$old['id'],'replayed'=>true];}
  $loan=one('SELECT l.*,l.amount-COALESCE((SELECT SUM(amount) FROM loan_repayments WHERE loan_id=l.id),0) outstanding FROM loans l WHERE l.id=?',[(int)($p['loan_id']??0)]);if(!$loan)throw new InvalidArgumentException('Choose a loan.');$amount=money($p,'amount');if($amount<=0||$amount>(int)$loan['outstanding'])throw new InvalidArgumentException('Repayment must be greater than zero and cannot exceed the loan balance.');$cash=text($p,'cash_account_id',40,true);if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$cash]))throw new InvalidArgumentException('Choose an active cash or bank account.');$notes=text($p,'notes',1000);$dated=date('Y-m-d');$voucher=delivery_system_voucher('PV',$dated,'Loan repayment · '.$loan['lender'].($notes?' · '.$notes:''),[['SYS-LOAN-PAYABLE',$amount,0],[$cash,0,$amount]]);run('INSERT INTO loan_repayments(loan_id,amount,dated,cash_account_id,voucher_id,actor_id,request_key,request_hash,notes) VALUES(?,?,?,?,?,?,?,?,?)',[$loan['id'],$amount,$dated,$cash,$voucher,$user['id'],$key,$hash,$notes]);$id=(int)db()->lastInsertId();audit('repaid loan','loan',$loan['id']);return ['id'=>$id];});
}
function cashbook_deposit_save(array $p,array $user): array {
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid cash deposit request key.');$hash=shipment_version($p);
 return transaction(function()use($p,$user,$key,$hash){
  run('CREATE TABLE IF NOT EXISTS cashbook_deposits(id INTEGER PRIMARY KEY AUTOINCREMENT,request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,actor_id INTEGER NOT NULL REFERENCES users(id),cash_account_id TEXT NOT NULL REFERENCES accounts(id),amount INTEGER NOT NULL CHECK(amount>0),voucher_id INTEGER NOT NULL UNIQUE REFERENCES vouchers(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  $old=one('SELECT * FROM cashbook_deposits WHERE request_key=?',[$key]);if($old){if((int)$old['actor_id']!==(int)$user['id']||!hash_equals($old['request_hash'],$hash))throw new RuntimeException('This cash deposit request was already used for different values.',409);return ['id'=>$old['id'],'replayed'=>true];}
  $cash=text($p,'cash_account_id',40,true);if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$cash]))throw new InvalidArgumentException('Choose an active cash or bank account.');
  $amount=money($p,'amount');if($amount<=0)throw new InvalidArgumentException('Amount must be greater than zero.');$notes=text($p,'notes',500);$lender=text($p,'lender',150,true);migrate_loans();
  run("INSERT OR IGNORE INTO accounts(id,name,group_code,group_name,customer) VALUES('SYS-LOAN-PAYABLE','Loans payable','LOAN','LOANS PAYABLE',0)");
  $voucher=delivery_system_voucher('RV',date('Y-m-d'),'Loan received · '.$lender.($notes?' · '.$notes:''),[[$cash,$amount,0],['SYS-LOAN-PAYABLE',0,$amount]]);
  run('INSERT INTO cashbook_deposits(request_key,request_hash,actor_id,cash_account_id,amount,voucher_id) VALUES(?,?,?,?,?,?)',[$key,$hash,$user['id'],$cash,$amount,$voucher]);$id=(int)db()->lastInsertId();run('INSERT INTO loans(lender,amount,dated,cash_account_id,voucher_id,actor_id,request_key,request_hash,notes) VALUES(?,?,?,?,?,?,?,?,?)',[$lender,$amount,date('Y-m-d'),$cash,$voucher,$user['id'],$key,$hash,$notes]);audit('received loan','loan',(int)db()->lastInsertId());return ['id'=>$id,'voucher_id'=>$voucher];
 });
}
function account_transfer_save(array $p,array $user): array {
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid transfer request key.');$hash=shipment_version($p);
 return transaction(function()use($p,$user,$key,$hash){
  run("CREATE TABLE IF NOT EXISTS account_transfers(id INTEGER PRIMARY KEY AUTOINCREMENT,request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,actor_id INTEGER NOT NULL REFERENCES users(id),source_account_id TEXT NOT NULL REFERENCES accounts(id),destination_account_id TEXT NOT NULL REFERENCES accounts(id),amount INTEGER NOT NULL CHECK(amount>0),voucher_id INTEGER NOT NULL UNIQUE REFERENCES vouchers(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  $old=one('SELECT * FROM account_transfers WHERE request_key=?',[$key]);if($old){if((int)$old['actor_id']!==(int)$user['id']||!hash_equals($old['request_hash'],$hash))throw new RuntimeException('This transfer request was already used for different values.',409);return ['id'=>$old['id'],'replayed'=>true];}
  $source=text($p,'cash_account_id',40,true);$destination=text($p,'destination_account_id',40,true);$amount=money($p,'amount');if($amount<=0)throw new InvalidArgumentException('Transfer amount must be greater than zero.');if($source===$destination)throw new InvalidArgumentException('Choose different source and destination accounts.');
  foreach([$source,$destination] as $id)if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$id]))throw new InvalidArgumentException('Choose active cash or bank accounts.');
  $notes=text($p,'notes',1000);$memo='Account transfer · '.$source.' → '.$destination.($notes!==''?' · '.$notes:'');$voucher=delivery_system_voucher('JV',date('Y-m-d'),$memo,[[$destination,$amount,0],[$source,0,$amount]]);
  run('INSERT INTO account_transfers(request_key,request_hash,actor_id,source_account_id,destination_account_id,amount,voucher_id) VALUES(?,?,?,?,?,?,?)',[$key,$hash,$user['id'],$source,$destination,$amount,$voucher]);$id=(int)db()->lastInsertId();audit('recorded account transfer','account_transfer',$id);return ['id'=>$id];
 });
}
function migrate_labour_advances(): void {
 if(one("SELECT value FROM meta WHERE key='labour_advances_version'")){migrate_labour_clearances();return;}
 transaction(function(){
  if(one("SELECT value FROM meta WHERE key='labour_advances_version'"))return;
  run('CREATE TABLE IF NOT EXISTS labour_advances(entry_id INTEGER PRIMARY KEY REFERENCES operator_cash_entries(id),labour_name TEXT NOT NULL)');
  run("CREATE TRIGGER IF NOT EXISTS labour_advances_immutable_update BEFORE UPDATE ON labour_advances BEGIN SELECT RAISE(ABORT,'Labour advances cannot be edited.'); END");
  run("CREATE TRIGGER IF NOT EXISTS labour_advances_immutable_delete BEFORE DELETE ON labour_advances BEGIN SELECT RAISE(ABORT,'Labour advances cannot be deleted.'); END");
  run("INSERT INTO meta(key,value) VALUES('labour_advances_version','1')");
 });
 migrate_labour_clearances();
}
function migrate_labour_clearances(): void {
 if(!one("SELECT value FROM meta WHERE key='labour_clearances_version'"))transaction(function(){
  run('CREATE TABLE IF NOT EXISTS labour_clearances(id INTEGER PRIMARY KEY AUTOINCREMENT,request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,actor_id INTEGER NOT NULL REFERENCES users(id),dated TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),cash_account_id TEXT NOT NULL REFERENCES accounts(id),voucher_id INTEGER NOT NULL UNIQUE REFERENCES vouchers(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  run("INSERT OR IGNORE INTO accounts(id,name,group_code,group_name,customer) VALUES('5-501-LAB','Labour expense','501','EXPENSE OFFICE',0)");
  run("INSERT OR IGNORE INTO meta(key,value) VALUES('labour_clearances_version','1')");
 });
 if(!one("SELECT value FROM meta WHERE key='labour_clearance_category_version'"))transaction(function(){
  run("UPDATE accounts SET group_code='LABOUR',group_name='LABOUR CLEARANCE' WHERE id='5-501-LAB' AND group_code='501'");
  run("INSERT OR IGNORE INTO meta(key,value) VALUES('labour_clearance_category_version','1')");
 });
 migrate_labour_payable_resets();
}
function migrate_labour_payable_resets(): void {
 if(one("SELECT value FROM meta WHERE key='labour_payable_resets_version'"))return;
 transaction(function(){
  run('CREATE TABLE IF NOT EXISTS labour_payable_resets(id INTEGER PRIMARY KEY AUTOINCREMENT,request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,actor_id INTEGER NOT NULL REFERENCES users(id),effective_from TEXT NOT NULL,prior_outstanding INTEGER NOT NULL CHECK(prior_outstanding>0),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  run("CREATE TRIGGER IF NOT EXISTS labour_payable_resets_immutable_update BEFORE UPDATE ON labour_payable_resets BEGIN SELECT RAISE(ABORT,'Labour payable resets cannot be edited.'); END");
  run("CREATE TRIGGER IF NOT EXISTS labour_payable_resets_immutable_delete BEFORE DELETE ON labour_payable_resets BEGIN SELECT RAISE(ABORT,'Labour payable resets cannot be deleted.'); END");
  run("INSERT OR IGNORE INTO meta(key,value) VALUES('labour_payable_resets_version','1')");
 });
}
function labour_payable_earned(?string $from,string $through): int {
 $range=$from===null?'dated<=?':'dated>=? AND dated<=?';$bounds=$from===null?[$through]:[$from,$through];
 $args=array_merge($bounds,$bounds,$bounds,$bounds,$bounds);
 $dates=query("SELECT dated FROM shipments WHERE kind='incoming' AND $range UNION SELECT dated FROM deliveries WHERE $range UNION SELECT dated FROM delivery_cash_receipts WHERE $range UNION SELECT e.dated FROM labour_advances l JOIN operator_cash_entries e ON e.id=l.entry_id WHERE $range UNION SELECT dated FROM booking_dispatches WHERE $range",$args);
 $earned=0;foreach($dates as $row)$earned+=daily_labour_expense(['dated'=>$row['dated']])['total'];return $earned;
}
function labour_payable_paid(?string $from,string $through): int {
 $range=$from===null?'dated<=?':'dated>=? AND dated<=?';$args=$from===null?[$through]:[$from,$through];
 return (int)(one('SELECT COALESCE(SUM(amount),0) amount FROM labour_clearances WHERE '.$range,$args)['amount']??0);
}
function labour_clearance_summary(): array {
 $today=date('Y-m-d');$reset=one('SELECT r.*,u.full_name,u.username FROM labour_payable_resets r JOIN users u ON u.id=r.actor_id ORDER BY r.id DESC LIMIT 1');$from=$reset['effective_from']??null;
 $earned=labour_payable_earned($from,$today);$paid=labour_payable_paid($from,$today);
 $yesterday=(new DateTimeImmutable($today))->modify('-1 day')->format('Y-m-d');$beforeToday=$reset?null:labour_payable_earned(null,$yesterday)-labour_payable_paid(null,$yesterday);
 $todayTotal=daily_labour_expense(['dated'=>$today])['total'];
 $history=query('SELECT c.*,a.name cash_account,u.full_name,u.username,v.reference voucher_reference FROM labour_clearances c JOIN accounts a ON a.id=c.cash_account_id JOIN users u ON u.id=c.actor_id JOIN vouchers v ON v.id=c.voucher_id ORDER BY c.id DESC');
 return ['outstanding'=>$earned-$paid,'before_today'=>$beforeToday,'today_total'=>$todayTotal,'reset'=>$reset,'version'=>hash('sha256',json_encode([$earned,$paid,count($history),$reset['id']??null,$beforeToday,$todayTotal])),'history'=>$history,'cash_accounts'=>query("SELECT id,name FROM accounts WHERE status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%') ORDER BY id")];
}
function labour_payable_reset_save(array $p,array $user): array {
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid reset request key.');$hash=shipment_version($p);
 return transaction(function()use($p,$user,$key,$hash){
  $prior=one('SELECT * FROM labour_payable_resets WHERE request_key=?',[$key]);if($prior){if((int)$prior['actor_id']!==(int)$user['id']||!hash_equals($prior['request_hash'],$hash))throw new RuntimeException('This reset request was already used.',409);return ['id'=>$prior['id'],'effective_from'=>$prior['effective_from'],'prior_outstanding'=>(int)$prior['prior_outstanding'],'replayed'=>true];}
  $summary=labour_clearance_summary();if(!hash_equals($summary['version'],(string)($p['version']??'')))throw new RuntimeException('Labour balance changed. Refresh and try again.',409);
  if($summary['reset'])throw new RuntimeException('The labour payable starting balance has already been reset.',409);
  $amount=(int)$summary['before_today'];if($amount<=0)throw new InvalidArgumentException('There is no previous labour payable to reset.');
  $dated=date('Y-m-d');run('INSERT INTO labour_payable_resets(request_key,request_hash,actor_id,effective_from,prior_outstanding) VALUES(?,?,?,?,?)',[$key,$hash,$user['id'],$dated,$amount]);$id=(int)db()->lastInsertId();audit('reset labour payable starting balance','labour_payable_reset',$id);return ['id'=>$id,'effective_from'=>$dated,'prior_outstanding'=>$amount];
 });
}
function labour_clearance_save(array $p,array $user): array {
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid clearance request key.');$hash=shipment_version($p);
 return transaction(function()use($p,$user,$key,$hash){
  $prior=one('SELECT * FROM labour_clearances WHERE request_key=?',[$key]);if($prior){if((int)$prior['actor_id']!==(int)$user['id']||!hash_equals($prior['request_hash'],$hash))throw new RuntimeException('This clearance request was already used.',409);return ['id'=>$prior['id'],'replayed'=>true];}
  $summary=labour_clearance_summary();if(!hash_equals($summary['version'],(string)($p['version']??'')))throw new RuntimeException('Labour balance changed. Refresh and try again.',409);
  $amount=$summary['outstanding'];if($amount<=0)throw new InvalidArgumentException('There is no labour expense to clear.');
  $cash=text($p,'cash_account_id',40,true);if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$cash]))throw new InvalidArgumentException('Choose an active cash or bank account.');
  $dated=date('Y-m-d');$voucher=delivery_system_voucher('PV',$dated,'Labour expense clearance',[['5-501-LAB',$amount,0],[$cash,0,$amount]]);
  run('INSERT INTO labour_clearances(request_key,request_hash,actor_id,dated,amount,cash_account_id,voucher_id) VALUES(?,?,?,?,?,?,?)',[$key,$hash,$user['id'],$dated,$amount,$cash,$voucher]);$id=(int)db()->lastInsertId();audit('cleared labour expense','labour_clearance',$id);return ['id'=>$id,'amount'=>$amount];
 });
}
function operator_cash_allowed(array $user): bool {return in_array($user['role'],['super_admin','operations'],true);}
function operator_cash_entry_visible_sql(string $entry='e'): string {
 return "(($entry.actor_id=$entry.operator_id AND EXISTS(SELECT 1 FROM users owner WHERE owner.id=$entry.operator_id AND owner.role='operations')) OR ($entry.title LIKE 'Bilty receipt correction · %' AND EXISTS(SELECT 1 FROM wasooli_receipts wr JOIN wasooli_collections wc ON wc.id=wr.collection_id WHERE wr.receipt_id=$entry.receipt_id AND wc.operator_id=$entry.operator_id)))";
}
function operator_cash_owner(array $user,array $p): ?array {
 $requested=(int)($p['operator_id']??0);
 if($user['role']==='operations'){
  if($requested&&$requested!==(int)$user['id'])throw new RuntimeException('You can only view your own cash ledger.',403);
  return $user;
 }
 if(!$requested)return null;
 $owner=one("SELECT * FROM users WHERE id=? AND (role='operations' OR EXISTS(SELECT 1 FROM operator_cash_periods p WHERE p.operator_id=users.id))",[$requested]);
 if(!$owner)throw new InvalidArgumentException('Choose a munshi.');return $owner;
}
function operator_cash_open(int $operator,bool $create=false): ?array {
 $period=one('SELECT * FROM operator_cash_periods WHERE operator_id=? AND closed_at IS NULL',[$operator]);
 if(!$period&&$create){run('INSERT INTO operator_cash_periods(operator_id) VALUES(?)',[$operator]);$period=one('SELECT * FROM operator_cash_periods WHERE id=?',[(int)db()->lastInsertId()]);}
 return $period;
}
function operator_cash_totals(?array $period): array {
 if(!$period)return ['received'=>0,'expenses'=>0,'cash_received'=>0,'cash_expenses'=>0,'digital_received'=>0,'digital_expenses'=>0,'digital_balance'=>0,'balance'=>0,'count'=>0,'last_id'=>0];
 $amount=operator_cash_effective_amount_sql('e');
 $visible="COALESCE((SELECT x.excluded FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),0)=0";
 $owned=operator_cash_entry_visible_sql('e');
 $account="COALESCE((SELECT x.cash_account_id FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),e.cash_account_id)";
 $totals=one("SELECT COALESCE(SUM(CASE WHEN e.kind='collection' THEN $amount ELSE 0 END),0) received,COALESCE(SUM(CASE WHEN e.kind='expense' THEN $amount ELSE 0 END),0) expenses,COALESCE(SUM(CASE WHEN e.kind='collection' AND $account LIKE '1-101-%' THEN $amount ELSE 0 END),0) cash_received,COALESCE(SUM(CASE WHEN e.kind='expense' AND $account LIKE '1-101-%' THEN $amount ELSE 0 END),0) cash_expenses,COALESCE(SUM(CASE WHEN e.kind='collection' AND $account NOT LIKE '1-101-%' THEN $amount ELSE 0 END),0) digital_received,COALESCE(SUM(CASE WHEN e.kind='expense' AND $account NOT LIKE '1-101-%' THEN $amount ELSE 0 END),0) digital_expenses,COUNT(*) count,COALESCE(MAX(e.id),0) last_id FROM operator_cash_entries e WHERE e.period_id=? AND $visible AND $owned",[$period['id']]);
 $totals['digital_balance']=(int)$totals['digital_received']-(int)$totals['digital_expenses'];$totals['balance']=!empty($period['closed_at'])?(int)$period['settlement_amount']:(int)$totals['cash_received']-(int)$totals['cash_expenses'];return $totals;
}
function operator_cash_token(int $operator): string {
 $open=operator_cash_open($operator);if($open)return 'open:'.$open['id'];
 return 'new:'.(one('SELECT MAX(id) n FROM operator_cash_periods WHERE operator_id=? AND closed_at IS NOT NULL',[$operator])['n']??0);
}
function operator_cash_version(array $period): string {return shipment_version([$period,operator_cash_totals($period)]);}
function operator_cash_prepaid_service_sql(string $entryAlias='e'): string {
 $prior="COALESCE((SELECT SUM(previous.service_received) FROM delivery_cash_receipt_lines previous WHERE previous.delivery_item_id=rl.delivery_item_id AND previous.receipt_id<rl.receipt_id),0)+COALESCE((SELECT SUM(refund.amount) FROM delivery_service_refunds refund WHERE refund.delivery_item_id=rl.delivery_item_id AND refund.receipt_id<rl.receipt_id),0)";
 return "(SELECT COALESCE(SUM(MIN(rl.service_received,MAX(0,b.service_advance-($prior)))),0) FROM delivery_cash_receipt_lines rl JOIN delivery_cash_lines b ON b.delivery_item_id=rl.delivery_item_id WHERE rl.receipt_id=$entryAlias.receipt_id AND rl.service_received>0 AND rl.receipt_id<=COALESCE(CAST((SELECT value FROM meta WHERE key='operator_cash_receipt_floor') AS INTEGER),0))";
}
function operator_cash_effective_amount_sql(string $entryAlias='e'): string {
 $adjusted="COALESCE((SELECT CASE WHEN x.excluded=1 THEN 0 ELSE x.amount END FROM operator_cash_entry_edits x WHERE x.entry_id=$entryAlias.id ORDER BY x.id DESC LIMIT 1),$entryAlias.amount)";
 $wasooli="(SELECT ce.amount FROM wasooli_collections wc JOIN wasooli_collection_edits ce ON ce.collection_id=wc.id WHERE wc.operator_entry_id=$entryAlias.id ORDER BY ce.id DESC LIMIT 1)";
 return "(COALESCE($wasooli,$adjusted)-CASE WHEN $entryAlias.kind='collection' THEN ".operator_cash_prepaid_service_sql($entryAlias)." ELSE 0 END)";
}
function operator_cash_prepaid_service_amount(int $receipt): int {
 return (int)(one("SELECT COALESCE(SUM(MIN(rl.service_received,MAX(0,b.service_advance-COALESCE((SELECT SUM(previous.service_received) FROM delivery_cash_receipt_lines previous WHERE previous.delivery_item_id=rl.delivery_item_id AND previous.receipt_id<rl.receipt_id),0)-COALESCE((SELECT SUM(refund.amount) FROM delivery_service_refunds refund WHERE refund.delivery_item_id=rl.delivery_item_id AND refund.receipt_id<rl.receipt_id),0)))),0) amount FROM delivery_cash_receipt_lines rl JOIN delivery_cash_lines b ON b.delivery_item_id=rl.delivery_item_id WHERE rl.receipt_id=? AND rl.service_received>0",[$receipt])['amount']??0);
}
// Called inside the existing delivery receipt transaction; never repost its cash.
function operator_cash_record_receipt(int $receipt,array $actor): void {
 $enabled=one("SELECT value FROM meta WHERE key='operator_cash_receipt_floor'");if(!$enabled||$receipt<=(int)$enabled['value'])return;
 if(one('SELECT id FROM operator_cash_entries WHERE receipt_id=?',[$receipt]))return;
 $operator=isset($actor['id'])?one('SELECT * FROM users WHERE id=?',[(int)$actor['id']]):one('SELECT * FROM users WHERE username=?',[$actor['username']??'']);
 if(!$operator||$operator['role']!=='operations')return;
 $r=one('SELECT r.*,d.reference,COALESCE(SUM(l.bilty_received+l.service_received),0) amount FROM delivery_cash_receipts r JOIN deliveries d ON d.id=r.delivery_id LEFT JOIN delivery_cash_receipt_lines l ON l.receipt_id=r.id WHERE r.id=? GROUP BY r.id',[$receipt]);
 if($r)$r['amount']=(int)$r['amount']-operator_cash_prepaid_service_amount($receipt);
 if(!$r||(int)$r['amount']<=0)return;$period=operator_cash_open((int)$operator['id'],true);
 run("INSERT INTO operator_cash_entries(period_id,operator_id,kind,dated,amount,title,notes,cash_account_id,receipt_id,actor_id,actor_name) VALUES(?,?,'collection',?,?,?,?,?,?,?,?)",[$period['id'],$operator['id'],$r['dated'],$r['amount'],'Delivery '.$r['reference'],$r['notes'],$r['cash_account_id'],$receipt,$operator['id'],$r['created_by']]);
 audit('automatic delivery collection','operator_cash',$receipt);
}
function operator_cash_expense(array $p,array $user,bool $insideTransaction=false): array {
 if($user['role']!=='operations')throw new RuntimeException('Record Munshi expenses from the Munshi account. Use admin expenses for super-admin spending.',403);
 $owner=operator_cash_owner($user,$p);if(!$owner)throw new InvalidArgumentException('Choose a munshi.');
 if(!empty($p['id'])||isset($p['receipt_id']))throw new RuntimeException('Saved ledger entries cannot be edited.',403);if(isset($p['kind'])&&$p['kind']!=='expense')throw new InvalidArgumentException('Incoming cash is recorded automatically from deliveries.');
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid expense request key.');$hash=shipment_version($p);
 $save=function()use($p,$user,$owner,$key,$hash){
  $prior=one('SELECT * FROM operator_cash_entries WHERE request_key=?',[$key]);
  if($prior){if((int)$prior['operator_id']!==(int)$owner['id']||(int)$prior['actor_id']!==(int)$user['id']||!hash_equals($prior['request_hash'],$hash))throw new RuntimeException('This expense request was already used for different values.',409);return ['id'=>$prior['id'],'period_id'=>$prior['period_id'],'replayed'=>true];}
  if($user['role']==='operations'&&isset($p['operator_id'])&&(int)$p['operator_id']!==(int)$user['id'])throw new RuntimeException('You can only record your own expenses.',403);
  if(!hash_equals(operator_cash_token((int)$owner['id']),(string)($p['period_token']??'')))throw new RuntimeException('The ledger period changed. Refresh before adding the expense.',409);
  $amount=money($p,'amount');if(!$amount)throw new InvalidArgumentException('Expense amount must be greater than zero.');$dated=day($p);if($dated>date('Y-m-d'))throw new InvalidArgumentException('Expense date cannot be in the future.');
  $expenseType=text($p,'expense_type',30)?:'other';if(!in_array($expenseType,['other','labour_advance'],true))throw new InvalidArgumentException('Choose a valid expense type.');
  $labourName=$expenseType==='labour_advance'?text($p,'labour_name',120,true):'';
  $title=$labourName!==''?'Labour advance · '.$labourName:text($p,'title',150,true);$notes=text($p,'notes',1000);$cash=text($p,'cash_account_id',40,true);$expense=text($p,'expense_account_id',40)?:'5-501-OPS';
  if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$cash]))throw new InvalidArgumentException('Choose an active cash or bank account.');
  if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND id LIKE '5-%'",[$expense]))throw new InvalidArgumentException('Choose an active expense account.');
  $period=operator_cash_open((int)$owner['id'],true);$voucher=delivery_system_voucher('PV',$dated,'Munshi expense · '.$owner['username'].' · '.$title,[[$expense,$amount,0],[$cash,0,$amount]]);
  run("INSERT INTO operator_cash_entries(period_id,operator_id,kind,dated,amount,title,notes,cash_account_id,expense_account_id,voucher_id,actor_id,actor_name,request_key,request_hash) VALUES(?,?,'expense',?,?,?,?,?,?,?,?,?,?,?)",[$period['id'],$owner['id'],$dated,$amount,$title,$notes,$cash,$expense,$voucher,$user['id'],$user['username'],$key,$hash]);$id=(int)db()->lastInsertId();audit('recorded expense','operator_cash',$id);
  if($labourName!=='')run('INSERT INTO labour_advances(entry_id,labour_name) VALUES(?,?)',[$id,$labourName]);
  $balance=operator_cash_totals($period)['balance'];return ['id'=>$id,'period_id'=>$period['id'],'balance'=>$balance,'warning'=>$balance<0?'Expenses exceed collections. The munshi is owed the difference.':null];
 };return $insideTransaction?$save():transaction($save);
}
function operator_cash_manual_receipt(array $p,array $user,bool $insideTransaction=false): array {
 if($user['role']!=='operations')throw new RuntimeException('Record other cash received from the Munshi account.',403);
 $owner=operator_cash_owner($user,$p);if(!$owner)throw new InvalidArgumentException('Choose a munshi.');
 if(!empty($p['id'])||isset($p['receipt_id']))throw new RuntimeException('Saved ledger entries cannot be edited.',403);if(isset($p['kind'])&&$p['kind']!=='collection')throw new InvalidArgumentException('Choose manual cash received.');
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid cash receipt request key.');$hash=shipment_version($p);
 $save=function()use($p,$user,$owner,$key,$hash){
  $prior=one('SELECT * FROM operator_cash_entries WHERE request_key=?',[$key]);
  if($prior){if((int)$prior['operator_id']!==(int)$owner['id']||(int)$prior['actor_id']!==(int)$user['id']||!hash_equals($prior['request_hash'],$hash))throw new RuntimeException('This cash receipt request was already used for different values.',409);return ['id'=>$prior['id'],'period_id'=>$prior['period_id'],'replayed'=>true];}
  if($user['role']==='operations'&&isset($p['operator_id'])&&(int)$p['operator_id']!==(int)$user['id'])throw new RuntimeException('You can only record your own cash receipts.',403);
  if(!hash_equals(operator_cash_token((int)$owner['id']),(string)($p['period_token']??'')))throw new RuntimeException('The ledger period changed. Refresh before adding cash received.',409);
  $amount=money($p,'amount');if(!$amount)throw new InvalidArgumentException('Received amount must be greater than zero.');$dated=day($p);if($dated>date('Y-m-d'))throw new InvalidArgumentException('Received date cannot be in the future.');
  $title=text($p,'title',150,true);$notes=text($p,'notes',1000);$cash=text($p,'cash_account_id',40,true);$expense='SYS-OTHER-CASH-CLEARING';
  if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$cash]))throw new InvalidArgumentException('Choose an active cash or bank account.');
  run("INSERT OR IGNORE INTO accounts(id,name,group_code,group_name,customer) VALUES('SYS-OTHER-CASH-CLEARING','Other cash receipts clearing','SYS-CASH','CASH CONTROLS',0)");
  $period=operator_cash_open((int)$owner['id'],true);$voucher=delivery_system_voucher('RV',$dated,'Manual cash received · '.$owner['username'].' · '.$title,[[$cash,$amount,0],[$expense,0,$amount]]);
  run("INSERT INTO operator_cash_entries(period_id,operator_id,kind,dated,amount,title,notes,cash_account_id,expense_account_id,voucher_id,actor_id,actor_name,request_key,request_hash) VALUES(?,?,'collection',?,?,?,?,?,?,?,?,?,?,?)",[$period['id'],$owner['id'],$dated,$amount,$title,$notes,$cash,null,$voucher,$user['id'],$user['username'],$key,$hash]);$id=(int)db()->lastInsertId();audit('recorded manual cash received','operator_cash',$id);
  $balance=operator_cash_totals($period)['balance'];return ['id'=>$id,'period_id'=>$period['id'],'balance'=>$balance,'warning'=>$balance<0?'Expenses exceed collections. The munshi is owed the difference.':null];
 };return $insideTransaction?$save():transaction($save);
}
function operator_cash_clear(array $p,array $user,bool $insideTransaction=false): array {
 if($user['role']!=='super_admin')throw new RuntimeException('Only super admin can clear a receivable.',403);
 $key=text($p,'request_key',100,true);if(!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid clearance request key.');$hash=shipment_version($p);
 $save=function()use($p,$user,$key,$hash){
  $prior=one('SELECT * FROM operator_cash_periods WHERE close_request_key=?',[$key]);if($prior){if(!hash_equals($prior['close_request_hash'],$hash)||(int)$prior['closed_by']!==(int)$user['id'])throw new RuntimeException('This clearance request was already used for different values.',409);return ['id'=>$prior['id'],'amount'=>$prior['settlement_amount'],'replayed'=>true];}
  $period=one('SELECT * FROM operator_cash_periods WHERE id=? AND closed_at IS NULL',[(int)($p['period_id']??0)]);if(!$period)throw new RuntimeException('This period is already cleared or does not exist.',409);
  if(!hash_equals(operator_cash_version($period),(string)($p['version']??'')))throw new RuntimeException('New entries changed this receivable. Refresh and review before clearing.',409);
  if(one("SELECT id FROM munshi_submissions WHERE status='pending' AND submitted_by=?",[$period['operator_id']])||one("SELECT id FROM cash_collection_submissions WHERE status='pending' AND submitted_by=?",[$period['operator_id']]))throw new RuntimeException('Approve or discard pending Munshi entries before clearing the balance.',409);
  $totals=operator_cash_totals($period);if(!$totals['count'])throw new InvalidArgumentException('There are no entries to clear.');
  run('UPDATE operator_cash_periods SET closed_at=CURRENT_TIMESTAMP,closed_by=?,settlement_amount=?,settlement_note=?,close_request_key=?,close_request_hash=? WHERE id=?',[$user['id'],$totals['balance'],text($p,'notes',1000),$key,$hash,$period['id']]);audit('cleared operator receivable','operator_cash_period',$period['id']);
  return ['id'=>$period['id'],'amount'=>$totals['balance']];
 };return $insideTransaction?$save():transaction($save);
}
// A single customer payment can create receipts on several old deliveries.
// Present those immutable ledger entries once, under the delivery where cash was taken.
function operator_cash_entries_cte(): string {
 return "WITH batches AS (
  SELECT DISTINCT c.source_request_key,c.source_delivery_id,json_extract(u.result_json,'$.cash_id') current_receipt
  FROM delivery_customer_collections c JOIN delivery_unified_requests u ON u.request_key=c.source_request_key
  WHERE EXISTS(SELECT 1 FROM operator_cash_entries oe WHERE oe.period_id=? AND oe.receipt_id=c.receipt_id)
 ), receipt_batches AS (
  SELECT c.receipt_id,b.source_request_key,b.source_delivery_id FROM batches b JOIN delivery_customer_collections c ON c.source_request_key=b.source_request_key
  UNION SELECT current_receipt,source_request_key,source_delivery_id FROM batches WHERE current_receipt IS NOT NULL
 ), grouped AS (
  SELECT MAX(e.id) anchor_id,SUM(".operator_cash_effective_amount_sql('e').") group_amount,MAX(m.source_delivery_id) source_delivery_id,MAX(m.source_request_key) source_request_key,COUNT(*) member_count
  FROM operator_cash_entries e LEFT JOIN receipt_batches m ON m.receipt_id=e.receipt_id WHERE e.period_id=? AND COALESCE((SELECT x.excluded FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),0)=0 AND ".operator_cash_entry_visible_sql('e')."
  GROUP BY CASE WHEN m.source_request_key IS NULL THEN 'entry:'||e.id ELSE 'batch:'||m.source_request_key END, COALESCE((SELECT x.cash_account_id FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),e.cash_account_id)
 ), entries AS (
  SELECT e.id,e.period_id,e.operator_id,e.kind,COALESCE((SELECT x.dated FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),e.dated) dated,e.created_at,g.group_amount amount,
   CASE WHEN g.source_delivery_id IS NOT NULL THEN 'Delivery '||d.reference
    WHEN EXISTS(SELECT 1 FROM wasooli_collections w WHERE w.operator_entry_id=e.id) THEN 'Daily Wasooli · '||COALESCE((SELECT CASE WHEN COUNT(DISTINCT b.account_id)>1 THEN 'Multiple customers' ELSE MAX(a.name) END FROM wasooli_collections w JOIN wasooli_receipts wr ON wr.collection_id=w.id JOIN delivery_cash_receipt_lines l ON l.receipt_id=wr.receipt_id AND (l.bilty_received<>0 OR l.service_received<>0) JOIN delivery_cash_lines b ON b.delivery_item_id=l.delivery_item_id JOIN accounts a ON a.id=b.account_id WHERE w.operator_entry_id=e.id),'Customer')
    ELSE COALESCE((SELECT x.title FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),e.title) END title,
   COALESCE((SELECT x.notes FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),e.notes) notes,COALESCE((SELECT x.cash_account_id FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),e.cash_account_id) cash_account_id,COALESCE((SELECT x.expense_account_id FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),e.expense_account_id) expense_account_id,e.receipt_id,COALESCE((SELECT x.replacement_voucher_id FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),e.voucher_id) voucher_id,e.actor_id,e.actor_name,u.role actor_role,e.request_key,e.request_hash,
   COALESCE((SELECT SUM(wd.amount) FROM wasooli_discounts wd JOIN wasooli_collections wc ON wc.id=wd.collection_id WHERE wc.operator_entry_id=e.id),0) bilty_discount,
   COALESCE((SELECT SUM(wd.amount) FROM wasooli_service_discounts wd JOIN wasooli_collections wc ON wc.id=wd.collection_id WHERE wc.operator_entry_id=e.id AND wd.category='loading'),0) loading_discount,
   COALESCE((SELECT SUM(wd.amount) FROM wasooli_service_discounts wd JOIN wasooli_collections wc ON wc.id=wd.collection_id WHERE wc.operator_entry_id=e.id AND wd.category='suzuki'),0) suzuki_discount,
   COALESCE((SELECT SUM(di.discount) FROM delivery_items di WHERE di.delivery_id=COALESCE(g.source_delivery_id,(SELECT delivery_id FROM delivery_cash_receipts WHERE id=e.receipt_id))),0) delivery_discount,
   g.source_delivery_id,g.source_request_key,g.member_count,
   SUM(CASE WHEN (SELECT closed_at FROM operator_cash_periods WHERE id=e.period_id) IS NOT NULL OR COALESCE((SELECT x.cash_account_id FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),e.cash_account_id) LIKE '1-101-%' THEN CASE WHEN e.kind='collection' THEN g.group_amount ELSE -g.group_amount END ELSE 0 END) OVER(ORDER BY e.id ROWS UNBOUNDED PRECEDING) running_balance
  FROM grouped g JOIN operator_cash_entries e ON e.id=g.anchor_id LEFT JOIN deliveries d ON d.id=g.source_delivery_id JOIN users u ON u.id=e.actor_id
 ) ";
}
function operator_cash_ledger(array $p,array $user): array {
 $amount=operator_cash_effective_amount_sql('e');
 $operators=$user['role']==='super_admin'?query("SELECT u.id,u.username,u.full_name,u.active,u.role,COALESCE(t.balance,0) balance FROM users u LEFT JOIN (SELECT p.operator_id,SUM(CASE WHEN COALESCE((SELECT x.cash_account_id FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),e.cash_account_id) LIKE '1-101-%' THEN CASE WHEN e.kind='collection' THEN $amount ELSE -$amount END ELSE 0 END) balance FROM operator_cash_periods p LEFT JOIN operator_cash_entries e ON e.period_id=p.id AND ".operator_cash_entry_visible_sql('e')." AND COALESCE((SELECT x.excluded FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),0)=0 WHERE p.closed_at IS NULL GROUP BY p.operator_id) t ON t.operator_id=u.id WHERE u.role='operations' OR EXISTS(SELECT 1 FROM operator_cash_periods p WHERE p.operator_id=u.id) ORDER BY balance DESC,u.full_name,u.username"):[];
 $owner=operator_cash_owner($user,$p);if(!$owner&&$operators)$owner=one('SELECT * FROM users WHERE id=?',[$operators[0]['id']]);
 $result=['operators'=>$operators,'operator'=>$owner?['id'=>$owner['id'],'username'=>$owner['username'],'full_name'=>$owner['full_name'],'active'=>$owner['active']]:null,'enabled_at'=>one("SELECT value FROM meta WHERE key='operator_cash_enabled_at'")['value'],'all_receivable'=>array_sum(array_map(fn($row)=>max(0,(int)$row['balance']),$operators)),'period'=>null,'totals'=>operator_cash_totals(null),'rows'=>[],'total'=>0,'page'=>0,'page_size'=>30,'history'=>['rows'=>[],'total'=>0,'page'=>0,'page_size'=>15],'cash_accounts'=>[],'expense_accounts'=>[]];
 if(!$owner)return $result;
 $operator=(int)$owner['id'];$periodId=(int)($p['period_id']??0);$period=$periodId?one('SELECT p.*,u.full_name cleared_by_name FROM operator_cash_periods p LEFT JOIN users u ON u.id=p.closed_by WHERE p.id=? AND p.operator_id=?',[$periodId,$operator]):operator_cash_open($operator);if($periodId&&!$period)throw new RuntimeException('This ledger period is not available to your account.',403);
 $result['period_token']=operator_cash_token($operator);$result['period']=$period;$result['totals']=operator_cash_totals($period);$result['version']=$period?operator_cash_version($period):null;
 if($period){$args=[(int)$period['id'],(int)$period['id']];$where=' WHERE 1=1';$where.=rangeWhere('dated',$args);$search=text($p,'search',250);if($search!==''){$where.=" AND (title LIKE ? ESCAPE '\\' OR notes LIKE ? ESCAPE '\\')";$pattern='%'.str_replace(['\\','%','_'],['\\\\','\\%','\\_'],$search).'%';$args[]=$pattern;$args[]=$pattern;}$kind=text($p,'kind',20);if(in_array($kind,['collection','expense'],true)){$where.=' AND kind=?';$args[]=$kind;}
  $base=operator_cash_entries_cte();$filtered=one($base."SELECT COUNT(*) count,COALESCE(SUM(CASE WHEN kind='collection' THEN amount ELSE 0 END),0) received,COALESCE(SUM(CASE WHEN kind='expense' THEN amount ELSE 0 END),0) expenses FROM entries".$where,$args);$page=max(0,min(max(0,(int)ceil($filtered['count']/30)-1),(int)($p['page']??0)));
  $result['rows']=query($base.'SELECT entries.*,(SELECT name FROM accounts a WHERE a.id=entries.cash_account_id) cash_account FROM entries'.$where.' ORDER BY id DESC LIMIT 30 OFFSET '.($page*30),$args);foreach($result['rows'] as &$row){$row['can_edit']=$user['role']==='super_admin'&&$row['kind']==='expense'&&$row['actor_role']==='operations'&&(int)$row['actor_id']===(int)$row['operator_id']&&$row['receipt_id']===null&&$row['expense_account_id']!==null&&empty($period['closed_at']);$row['admin_refund']=$row['kind']==='expense'&&$row['receipt_id']!==null&&str_starts_with($row['title'],'Advance refund · ')&&$row['actor_role']==='super_admin';}unset($row);$result['total']=(int)$filtered['count'];$result['filtered_totals']=$filtered;$result['page']=$page;
 }
 $count=(int)one('SELECT COUNT(*) n FROM operator_cash_periods WHERE operator_id=? AND closed_at IS NOT NULL',[$operator])['n'];$hp=max(0,min(max(0,(int)ceil($count/15)-1),(int)($p['history_page']??0)));$result['history']=['rows'=>query("SELECT p.*,u.full_name cleared_by_name,(SELECT COUNT(*) FROM operator_cash_entries e WHERE e.period_id=p.id AND ".operator_cash_entry_visible_sql('e')." AND COALESCE((SELECT x.excluded FROM operator_cash_entry_edits x WHERE x.entry_id=e.id ORDER BY x.id DESC LIMIT 1),0)=0) entries FROM operator_cash_periods p LEFT JOIN users u ON u.id=p.closed_by WHERE p.operator_id=? AND p.closed_at IS NOT NULL ORDER BY p.id DESC LIMIT 15 OFFSET ".($hp*15),[$operator]),'total'=>$count,'page'=>$hp,'page_size'=>15];
 if(operator_cash_allowed($user)){$result['cash_accounts']=query("SELECT id,name FROM accounts WHERE status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%') ORDER BY id");$result['expense_accounts']=query("SELECT id,name FROM accounts WHERE status='A' AND id LIKE '5-%' ORDER BY CASE WHEN id='5-501-OPS' THEN 0 ELSE 1 END,name");}
 return $result;
}
function operator_cash_is_booking_expense(?int $voucher): bool {
 return $voucher!==null && (bool)one('SELECT 1 FROM booking_goods WHERE expense_voucher_id=?',[$voucher]);
}
function operator_cash_entry(int $id,array $user): array {
 $entry=one("SELECT e.*,a.name cash_account,x.name expense_account,v.reference voucher_reference,u.role actor_role,p.closed_at period_closed,(SELECT id FROM operator_cash_entry_edits ce WHERE ce.entry_id=e.id ORDER BY ce.id DESC LIMIT 1) correction_id,(SELECT excluded FROM operator_cash_entry_edits ce WHERE ce.entry_id=e.id ORDER BY ce.id DESC LIMIT 1) excluded,(SELECT reason FROM operator_cash_entry_edits ce WHERE ce.entry_id=e.id ORDER BY ce.id DESC LIMIT 1) correction_reason,(SELECT amount FROM operator_cash_entry_edits ce WHERE ce.entry_id=e.id ORDER BY ce.id DESC LIMIT 1) corrected_amount,(SELECT dated FROM operator_cash_entry_edits ce WHERE ce.entry_id=e.id ORDER BY ce.id DESC LIMIT 1) corrected_dated,(SELECT title FROM operator_cash_entry_edits ce WHERE ce.entry_id=e.id ORDER BY ce.id DESC LIMIT 1) corrected_title,(SELECT notes FROM operator_cash_entry_edits ce WHERE ce.entry_id=e.id ORDER BY ce.id DESC LIMIT 1) corrected_notes,(SELECT cash_account_id FROM operator_cash_entry_edits ce WHERE ce.entry_id=e.id ORDER BY ce.id DESC LIMIT 1) corrected_cash_account_id,(SELECT expense_account_id FROM operator_cash_entry_edits ce WHERE ce.entry_id=e.id ORDER BY ce.id DESC LIMIT 1) corrected_expense_account_id,(SELECT replacement_voucher_id FROM operator_cash_entry_edits ce WHERE ce.entry_id=e.id ORDER BY ce.id DESC LIMIT 1) corrected_voucher_id FROM operator_cash_entries e JOIN accounts a ON a.id=e.cash_account_id LEFT JOIN accounts x ON x.id=e.expense_account_id LEFT JOIN vouchers v ON v.id=e.voucher_id JOIN users u ON u.id=e.actor_id JOIN operator_cash_periods p ON p.id=e.period_id WHERE e.id=?",[$id]);if(!$entry)throw new InvalidArgumentException('Entry not found.');if($user['role']!=='super_admin'&&(int)$entry['operator_id']!==(int)$user['id'])throw new RuntimeException('This entry is not available to your account.',403);
 if($entry['correction_id']){$entry['amount']=(int)$entry['corrected_amount'];$entry['dated']=$entry['corrected_dated'];$entry['title']=$entry['corrected_title'];$entry['notes']=$entry['corrected_notes'];$entry['cash_account_id']=$entry['corrected_cash_account_id'];$entry['expense_account_id']=$entry['corrected_expense_account_id'];$entry['excluded']=(int)$entry['excluded'];$entry['cash_account']=one('SELECT name FROM accounts WHERE id=?',[$entry['cash_account_id']])['name']??$entry['cash_account'];$entry['expense_account']=one('SELECT name FROM accounts WHERE id=?',[$entry['expense_account_id']])['name']??$entry['expense_account'];$entry['voucher_id']=$entry['corrected_voucher_id']??$entry['voucher_id'];$entry['voucher_reference']=one('SELECT reference FROM vouchers WHERE id=?',[$entry['voucher_id']])['reference']??$entry['voucher_reference'];}
 $entry['admin_refund']=$entry['kind']==='expense'&&$entry['receipt_id']!==null&&str_starts_with($entry['title'],'Advance refund · ')&&$entry['actor_role']==='super_admin';
 $entry['can_edit']=$user['role']==='super_admin'&&$entry['kind']==='expense'&&$entry['actor_role']==='operations'&&(int)$entry['actor_id']===(int)$entry['operator_id']&&$entry['receipt_id']===null&&$entry['expense_account_id']!==null&&empty($entry['period_closed'])&&!operator_cash_is_booking_expense($entry['voucher_id']);
 $group=one(operator_cash_entries_cte().'SELECT * FROM entries WHERE id=?',[$entry['period_id'],$entry['period_id'],$id]);if($group){$entry['amount']=$group['amount'];$entry['title']=$group['title'];$entry['bilty_discount']=(int)$group['bilty_discount'];$entry['loading_discount']=(int)$group['loading_discount'];$entry['suzuki_discount']=(int)$group['suzuki_discount'];}
 $result=['entry'=>$entry,'items'=>[],'allocations'=>[]];$wasooli=one('SELECT w.*,a.name customer,u.full_name operator_name FROM wasooli_collections w JOIN accounts a ON a.id=w.account_id JOIN users u ON u.id=w.operator_id WHERE w.operator_entry_id=?',[$id]);if($wasooli){$result['allocations']=query('SELECT d.reference delivery_reference,b.bilty,(l.bilty_received+l.service_received) amount,b.account_id,a.name customer FROM wasooli_receipts w JOIN delivery_cash_receipt_lines l ON l.receipt_id=w.receipt_id JOIN delivery_cash_lines b ON b.delivery_item_id=l.delivery_item_id JOIN accounts a ON a.id=b.account_id JOIN delivery_cash_receipts r ON r.id=w.receipt_id JOIN deliveries d ON d.id=r.delivery_id WHERE w.collection_id=? AND (l.bilty_received<>0 OR l.service_received<>0) ORDER BY r.id,l.delivery_item_id',[$wasooli['id']]);$customers=array_values(array_unique(array_column($result['allocations'],'customer')));if($customers)$wasooli['customer']=implode(', ',$customers);$result['wasooli']=$wasooli;}if($entry['receipt_id']){
  $receiptIds=[(int)$entry['receipt_id']];if(!empty($group['source_request_key'])){$receiptIds=array_map('intval',array_column(query("SELECT e.receipt_id FROM operator_cash_entries e WHERE e.period_id=? AND e.receipt_id IN (SELECT receipt_id FROM delivery_customer_collections WHERE source_request_key=? UNION SELECT json_extract(result_json,'$.cash_id') FROM delivery_unified_requests WHERE request_key=?)",[$entry['period_id'],$group['source_request_key'],$group['source_request_key']]),'receipt_id'));}
  $marks=implode(',',array_fill(0,count($receiptIds),'?'));$result['allocations']=query("SELECT r.id,d.reference delivery_reference,SUM(l.bilty_received+l.service_received) amount FROM delivery_cash_receipts r JOIN deliveries d ON d.id=r.delivery_id JOIN delivery_cash_receipt_lines l ON l.receipt_id=r.id WHERE r.id IN ($marks) GROUP BY r.id ORDER BY r.id",$receiptIds);
  $result['receipt']=one('SELECT r.*,d.reference delivery_reference,d.receiver,d.mobile,d.cnic,d.remarks delivery_remarks FROM delivery_cash_receipts r JOIN deliveries d ON d.id=? WHERE r.id=?',[$group['source_delivery_id']??one('SELECT delivery_id FROM delivery_cash_receipts WHERE id=?',[$entry['receipt_id']])['delivery_id'],$entry['receipt_id']]);
  $result['items']=query("SELECT l.*,b.bilty,b.party_to,b.bilty_amount,b.godown,b.advance,b.bilty_due,b.service_due,a.name customer,di.discount,di.loading_charge,di.suzuki_charge,i.qty,i.detail,s.dated arrival_date,st.name station,d.reference delivery_reference FROM delivery_cash_receipt_lines l JOIN delivery_cash_receipts r ON r.id=l.receipt_id JOIN deliveries d ON d.id=r.delivery_id JOIN delivery_cash_lines b ON b.delivery_item_id=l.delivery_item_id JOIN accounts a ON a.id=b.account_id JOIN delivery_items di ON di.id=b.delivery_item_id JOIN items i ON i.id=di.item_id JOIN shipments s ON s.id=i.shipment_id LEFT JOIN stations st ON st.id=s.station_id WHERE l.receipt_id IN ($marks)".(!empty($group['source_delivery_id'])?" AND (l.bilty_received<>0 OR l.service_received<>0 OR r.delivery_id=".(int)$group['source_delivery_id'].")":"")." ORDER BY r.id,l.delivery_item_id",$receiptIds);
 }return $result;
}
function operator_cash_entry_edit(array $p,array $user): array {
 if($user['role']!=='super_admin')throw new RuntimeException('Only the super admin can correct Munshi expenses.',403);
 $id=(int)($p['id']??0);$key=text($p,'request_key',100,true);if(!$id||!preg_match('/^[a-zA-Z0-9-]{16,100}$/D',$key))throw new InvalidArgumentException('Invalid expense correction request.');
 $hash=shipment_version($p);
 return transaction(function()use($p,$user,$id,$key,$hash){
  $prior=one('SELECT * FROM operator_cash_entry_edits WHERE request_key=?',[$key]);
  if($prior){if((int)$prior['actor_id']!==(int)$user['id']||!hash_equals($prior['request_hash'],$hash))throw new RuntimeException('This correction request was already used for different values.',409);return ['id'=>$prior['id'],'replayed'=>true];}
  $entry=one("SELECT e.*,p.closed_at,u.role actor_role FROM operator_cash_entries e JOIN operator_cash_periods p ON p.id=e.period_id JOIN users u ON u.id=e.actor_id WHERE e.id=?",[$id]);
  if(!$entry||$entry['kind']!=='expense')throw new InvalidArgumentException('Only Munshi expenses can be corrected.');
  if(operator_cash_is_booking_expense($entry['voucher_id']))throw new RuntimeException('This expense is linked to a booking and cannot be edited from the Munshi ledger.',409);
  $latest=one('SELECT * FROM operator_cash_entry_edits WHERE entry_id=? ORDER BY id DESC LIMIT 1',[$id]);
  $isRefund=$entry['receipt_id']!==null&&str_starts_with($entry['title'],'Advance refund · ')&&$entry['actor_role']==='super_admin';
  $exclude=filter_var($p['exclude']??false,FILTER_VALIDATE_BOOLEAN);
  if($exclude){
   if(!$isRefund)throw new InvalidArgumentException('Only a super-admin-recorded advance refund can be removed from a Munshi ledger.');
   if($latest&&(int)$latest['excluded']===1)throw new RuntimeException('This refund is already excluded from the Munshi ledger.',409);
   $old=$latest?:['amount'=>$entry['amount'],'dated'=>$entry['dated'],'title'=>$entry['title'],'notes'=>$entry['notes'],'cash_account_id'=>$entry['cash_account_id'],'expense_account_id'=>$entry['expense_account_id']];
   $reason=text($p,'reason',1000,true);
   run('INSERT INTO operator_cash_entry_edits(entry_id,amount,dated,title,notes,cash_account_id,expense_account_id,actor_id,actor_name,reason,excluded,request_key,request_hash) VALUES(?,?,?,?,?,?,?,?,?,?,1,?,?)',[$id,$old['amount'],$old['dated'],$old['title'],$old['notes'],$old['cash_account_id'],$old['expense_account_id'],$user['id'],$user['username'],$reason,$key,$hash]);
   $editId=(int)db()->lastInsertId();audit('removed admin advance refund from Munshi ledger','operator_cash_entry_edit',$editId);return ['id'=>$editId,'replayed'=>false,'excluded'=>true];
  }
  if($entry['actor_role']!=='operations'||(int)$entry['actor_id']!==(int)$entry['operator_id'])throw new InvalidArgumentException('Only expenses recorded by the Munshi can be corrected in the Munshi ledger.');
  if($entry['receipt_id']!==null||!$entry['expense_account_id'])throw new InvalidArgumentException('Only standalone manual expenses can be edited.');
  if($entry['closed_at'])throw new RuntimeException('Expenses in a cleared period cannot be edited. Correct an open-period expense instead.',409);
  $amount=money($p,'amount');if(!$amount)throw new InvalidArgumentException('Expense amount must be greater than zero.');
  $dated=day($p);if($dated>date('Y-m-d'))throw new InvalidArgumentException('Expense date cannot be in the future.');
  $title=text($p,'title',150,true);$notes=text($p,'notes',1000);$cash=text($p,'cash_account_id',40,true);$expense=text($p,'expense_account_id',40,true);$reason=text($p,'reason',1000,true);
  if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND (id LIKE '1-101-%' OR id LIKE '1-106-%')",[$cash]))throw new InvalidArgumentException('Choose an active cash or bank account.');
  if(!one("SELECT id FROM accounts WHERE id=? AND status='A' AND id LIKE '5-%'",[$expense]))throw new InvalidArgumentException('Choose an active expense account.');
  $old=$latest?:['amount'=>$entry['amount'],'dated'=>$entry['dated'],'title'=>$entry['title'],'notes'=>$entry['notes'],'cash_account_id'=>$entry['cash_account_id'],'expense_account_id'=>$entry['expense_account_id']];
  $reversalVoucher=delivery_system_voucher('RV',date('Y-m-d'),'Expense correction reversal · '.$entry['actor_name'],[[$old['cash_account_id'],(int)$old['amount'],0],[$old['expense_account_id'],0,(int)$old['amount']]]);
  $replacementVoucher=delivery_system_voucher('PV',$dated,'Corrected Munshi expense · '.$title,[[$expense,$amount,0],[$cash,0,$amount]]);
  run('INSERT INTO operator_cash_entry_edits(entry_id,amount,dated,title,notes,cash_account_id,expense_account_id,actor_id,actor_name,reason,reversal_voucher_id,replacement_voucher_id,request_key,request_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[$id,$amount,$dated,$title,$notes,$cash,$expense,$user['id'],$user['username'],$reason,$reversalVoucher,$replacementVoucher,$key,$hash]);
  $editId=(int)db()->lastInsertId();audit('corrected Munshi expense','operator_cash_entry_edit',$editId);$period=one('SELECT * FROM operator_cash_periods WHERE id=?',[$entry['period_id']]);
  return ['id'=>$editId,'entry_id'=>$id,'period_id'=>$entry['period_id'],'balance'=>operator_cash_totals($period)['balance'],'replayed'=>false];
 });
}
function daily_labour_expense(array $p): array {
 $date=empty($p['dated'])?date('Y-m-d'):day($p,'dated');
 $deliveries=query("SELECT d.id,d.reference,d.receiver,COUNT(di.id) bilties,COALESCE(SUM(COALESCE(r.loading_received,0)),0) loading,COALESCE(SUM(COALESCE(r.suzuki_received,0)),0) suzuki FROM deliveries d JOIN delivery_items di ON di.delivery_id=d.id LEFT JOIN (SELECT l.delivery_item_id,SUM(l.loading_received) loading_received,SUM(l.suzuki_received) suzuki_received FROM delivery_cash_receipt_lines l JOIN delivery_cash_receipts receipt ON receipt.id=l.receipt_id WHERE receipt.dated=? GROUP BY l.delivery_item_id) r ON r.delivery_item_id=di.id WHERE d.dated=? OR r.delivery_item_id IS NOT NULL GROUP BY d.id ORDER BY d.id DESC",[$date,$date]);
 $incoming=query("SELECT s.id,s.reference,s.truck,s.labour_bonus,COALESCE(SUM(i.qty),0) quantity,COUNT(i.id) bilties FROM shipments s LEFT JOIN items i ON i.shipment_id=s.id WHERE s.kind='incoming' AND s.dated=? GROUP BY s.id ORDER BY s.id DESC",[$date]);
 $advances=query("SELECT e.id,e.amount,e.dated,e.notes,e.actor_name,l.labour_name,u.full_name,u.username FROM labour_advances l JOIN operator_cash_entries e ON e.id=l.entry_id JOIN users u ON u.id=e.operator_id WHERE e.dated=? ORDER BY e.id DESC",[$date]);
 $booking=one('SELECT COALESCE(SUM(g.labour),0) amount,COUNT(DISTINCT d.id) trips FROM booking_dispatches d JOIN booking_goods g ON g.dispatch_id=d.id WHERE d.dated=? AND g.labour>0',[$date]);
 $bookingLabour=(int)$booking['amount'];
 $loading=array_sum(array_column($deliveries,'loading'));$suzuki=array_sum(array_column($deliveries,'suzuki'));$bonus=array_sum(array_column($incoming,'labour_bonus'));$quantity=array_sum(array_column($incoming,'quantity'));$half=intdiv($suzuki+1,2);$shahG=$quantity*100;$advancesTotal=array_sum(array_column($advances,'amount'));$gross=$loading+$half+$bonus+$shahG+$bookingLabour;
 return ['dated'=>$date,'loading'=>$loading,'suzuki'=>$suzuki,'half_suzuki'=>$half,'booking_labour'=>$bookingLabour,'booking_trips'=>(int)$booking['trips'],'labour_bonus'=>$bonus,'quantity'=>$quantity,'shah_g'=>$shahG,'gross'=>$gross,'advances_total'=>$advancesTotal,'total'=>$gross-$advancesTotal,'deliveries'=>$deliveries,'incoming'=>$incoming,'advances'=>$advances];
}
function operator_cash_save_direct(string $kind,array $p,array $user): array {
 if($user['role']!=='operations')fail('Record this entry from the Munshi account.',403);
 $owner=operator_cash_owner($user,$p);
 return transaction(function()use($kind,$p,$owner){
  $prior=one('SELECT id,kind,submitted_by,request_hash,status,result_json FROM munshi_submissions WHERE request_key=?',[text($p,'request_key',100,true)]);
  if($prior){
   if($prior['kind']!==$kind||(int)$prior['submitted_by']!==(int)$owner['id']||!hash_equals($prior['request_hash'],shipment_version([$kind,$p])))throw new RuntimeException('This submission request was already used.',409);
   if($prior['status']==='discarded')throw new RuntimeException('This entry was discarded. Submit a new entry.',409);
   if($prior['status']==='approved')return [...json_decode($prior['result_json'],true),'replayed'=>true];
   return ['id'=>$prior['id'],'pending'=>true,'replayed'=>true];
  }
  return munshi_post_submission($kind,$p,$owner);
 });
}
function operator_cash_routes(string $action,string $method,array $p,array $user): void {
 if(in_array($action,['admin_expenses','save_admin_expense','save_account_transfer','save_cashbook_deposit','loan_report','save_loan_repayment','labour_clearance_summary','save_labour_clearance','save_labour_payable_reset'],true)){
  if($user['role']!=='super_admin')fail('Only the super admin can manage admin expenses.',403);
  if($action==='admin_expenses'&&$method==='GET')response(admin_expenses_list($_GET));
  if($action==='save_admin_expense'&&$method==='POST')response(admin_expense_save($p,$user),201);
  if($action==='save_account_transfer'&&$method==='POST')response(account_transfer_save($p,$user),201);
  if($action==='save_cashbook_deposit'&&$method==='POST')response(cashbook_deposit_save($p,$user),201);
  if($action==='loan_report'&&$method==='GET')response(loans_list());
  if($action==='save_loan_repayment'&&$method==='POST')response(loan_repay($p,$user),201);
  if($action==='labour_clearance_summary'&&$method==='GET')response(labour_clearance_summary());
  if($action==='save_labour_clearance'&&$method==='POST')response(labour_clearance_save($p,$user),201);
  if($action==='save_labour_payable_reset'&&$method==='POST')response(labour_payable_reset_save($p,$user),201);
  fail('Method not allowed.',405);
 }
 if(!in_array($action,['daily_expense','daily_labour_expense','daily_expense_entry','edit_daily_expense','save_daily_expense','save_daily_cash_received','clear_operator_receivable'],true))return;
 if(!operator_cash_allowed($user))fail('Daily expense is available only to munshis and super admin.',403);
 if($action==='daily_expense'&&$method==='GET')response(operator_cash_ledger($_GET,$user));
 if($action==='daily_labour_expense'&&$method==='GET')response(daily_labour_expense($_GET));
 if($action==='daily_expense_entry'&&$method==='GET')response(operator_cash_entry((int)($_GET['id']??0),$user));
 if($action==='edit_daily_expense'&&$method==='POST')response(operator_cash_entry_edit($p,$user),201);
 if($action==='save_daily_expense'&&$method==='POST')response(operator_cash_save_direct('expense',$p,$user),201);
 if($action==='save_daily_cash_received'&&$method==='POST')response(operator_cash_save_direct('cash',$p,$user),201);
 if($action==='clear_operator_receivable'&&$method==='POST')response(operator_cash_clear($p,$user),201);
 fail('Method not allowed.',405);
}
