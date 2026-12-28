<?php
declare(strict_types=1);
// Delivered balances use the same rules as Daily Wasooli. Undelivered arrivals
// are shown separately until a delivery exists, so a bilty is counted once.
function customer_ledger_query(array $p): array {
 $search=text($p,'search',120);$pattern='%'.str_replace(['\\','%','_'],['\\\\','\\%','\\_'],$search).'%';
 $where="a.customer=1 AND a.status='A'";$args=[];
 if($search!==''){$where.=" AND (a.name LIKE ? ESCAPE '\\' OR a.id LIKE ? ESCAPE '\\' OR a.area LIKE ? ESCAPE '\\' OR a.mobile LIKE ? ESCAPE '\\')";$args=array_fill(0,4,$pattern);}
 $id=text($p,'id',40);if($id!==''){$where.=' AND a.id=?';$args[]=$id;}
 $service="CASE WHEN d.cash_workflow=0 OR COALESCE(c.legacy_services,0)=1 OR l.legacy_service_received<>0 THEN MAX(0,l.service_due-l.service_received) ELSE MAX(0,l.loading-l.loading_received)+MAX(0,l.suzuki-l.suzuki_received) END";
 $cte="WITH delivered AS (SELECT l.account_id,SUM(MAX(0,l.bilty_due-l.bilty_received)+(".$service.")) balance,SUM(MAX(0,l.bilty_received-l.bilty_due)) credit,COUNT(*) count FROM delivery_unified_lines l JOIN deliveries d ON d.id=l.delivery_id LEFT JOIN delivery_cash_invoices c ON c.delivery_id=d.id WHERE NOT(d.delivery_mode='walkin' AND NOT EXISTS(SELECT 1 FROM delivery_cash_receipts vr WHERE vr.delivery_id=d.id) AND EXISTS(SELECT 1 FROM cash_collection_submissions vs WHERE vs.delivery_id=d.id AND vs.status='pending')) GROUP BY l.account_id), pending AS (SELECT i.account_id,SUM(MAX(0,i.bilty_amount+i.godown-i.advance)) balance,COUNT(*) count FROM items i JOIN shipments s ON s.id=i.shipment_id WHERE s.kind='incoming' AND NOT EXISTS(SELECT 1 FROM delivery_items di WHERE di.item_id=i.id) GROUP BY i.account_id) ";
 $from=" FROM accounts a LEFT JOIN delivered d ON d.account_id=a.id LEFT JOIN pending p ON p.account_id=a.id WHERE ".$where;
 $total=(int)one('SELECT COUNT(*) n FROM accounts a WHERE '.$where,$args)['n'];$page=max(0,min(max(0,(int)ceil($total/30)-1),(int)($p['page']??0)));
 $rows=query($cte."SELECT a.id,a.name,a.area,a.mobile,COALESCE(d.balance,0) customer_balance,COALESCE(d.credit,0) credit,COALESCE(p.balance,0) incoming_balance,COALESCE(d.balance,0)+COALESCE(p.balance,0) upcoming_balance,COALESCE(d.count,0) delivered_count,COALESCE(p.count,0) incoming_count".$from." ORDER BY a.name COLLATE NOCASE,a.id LIMIT 30 OFFSET ".($page*30),$args);
 if($rows){
  $credits=array_column(query("SELECT a.account_id,SUM(a.amount+COALESCE((SELECT SUM(ch.amount) FROM customer_advance_changes ch WHERE ch.collection_id=a.collection_id),0)-COALESCE((SELECT SUM(x.amount) FROM customer_advance_allocations x WHERE x.collection_id=a.collection_id),0)) available
   FROM customer_advances a WHERE a.account_id IN (".implode(',',array_fill(0,count($rows),'?')).") GROUP BY a.account_id",array_column($rows,'id')),'available','account_id');
  foreach($rows as &$row)$row['credit']+=(int)($credits[$row['id']]??0);
  unset($row);
 }
 $result=['rows'=>$rows,'total'=>$total,'page'=>$page,'page_size'=>30];
 if($id!==''){
  if(!$rows)throw new InvalidArgumentException('Customer not found.');
  // Include fully paid deliveries and pending arrivals once each. Opening
  // balance records remain in the ledger but are not physical shipments.
  $result['analytics']=one("WITH goods AS (
   SELECT l.qty,l.bilty_amount,l.godown,l.loading,l.suzuki,1 delivered
   FROM delivery_unified_lines l JOIN deliveries d ON d.id=l.delivery_id
   WHERE l.account_id=? AND d.reference NOT LIKE 'OPENING-%'
   UNION ALL
   SELECT i.qty,i.bilty_amount,i.godown,i.loading,i.suzuki,0 delivered
   FROM items i JOIN shipments s ON s.id=i.shipment_id
   WHERE i.account_id=? AND s.kind='incoming'
   AND NOT EXISTS(SELECT 1 FROM delivery_items di WHERE di.item_id=i.id)
  ) SELECT COUNT(*) bilties,COALESCE(SUM(qty),0) quantity,
   COALESCE(SUM(delivered),0) delivered_bilties,COUNT(*)-COALESCE(SUM(delivered),0) undelivered_bilties,
   COALESCE(SUM(bilty_amount),0) bilty_amount,COALESCE(SUM(godown),0) godown,
   COALESCE(SUM(loading),0) loading,COALESCE(SUM(suzuki),0) suzuki,
   COALESCE(SUM(bilty_amount+godown+loading+suzuki),0) total_amount FROM goods",[$id,$id]);
  $result['advances']=customer_advance_entries($id);
  $result['advance_allocations']=customer_advance_history($id);
  $result['delivered']=query("SELECT l.item_id,l.delivery_item_id,l.delivery_id,s.reference arrival_reference,i.party_from,i.city,i.contact,i.detail,i.goods_category_id,i.goods_subcategory_id,i.goods_custom,i.remarks,l.qty,l.station,l.arrival_date,l.bilty_amount,l.godown,l.loading,l.suzuki,l.advance,l.service_advance,l.discount,d.receiver,d.mobile receiver_mobile,d.reference,d.dated,l.bilty,l.party_to,l.bilty_due+l.service_due due,l.bilty_received+l.service_received received,MAX(0,l.bilty_due-l.bilty_received)+(".$service.") balance FROM delivery_unified_lines l JOIN deliveries d ON d.id=l.delivery_id JOIN items i ON i.id=l.item_id JOIN shipments s ON s.id=i.shipment_id LEFT JOIN delivery_cash_invoices c ON c.delivery_id=d.id WHERE l.account_id=? AND NOT(d.delivery_mode='walkin' AND NOT EXISTS(SELECT 1 FROM delivery_cash_receipts vr WHERE vr.delivery_id=d.id) AND EXISTS(SELECT 1 FROM cash_collection_submissions vs WHERE vs.delivery_id=d.id AND vs.status='pending')) ORDER BY d.dated DESC,l.delivery_item_id DESC",[$id]);
  $result['history']=array_values(array_filter($result['delivered'],fn($row)=>$row['balance']<=0));
  $result['delivered']=array_values(array_filter($result['delivered'],fn($row)=>$row['balance']>0));
  $result['incoming']=query("SELECT i.id item_id,i.party_from,i.city,i.contact,i.detail,i.goods_category_id,i.goods_subcategory_id,i.goods_custom,i.remarks,i.qty,st.name station,s.dated arrival_date,i.bilty_amount,i.godown,i.loading,i.suzuki,i.advance,i.service_advance,s.reference,s.dated,i.bilty,i.party_to,i.bilty_amount+i.godown due,i.advance received,MAX(0,i.bilty_amount+i.godown-i.advance) balance FROM items i JOIN shipments s ON s.id=i.shipment_id LEFT JOIN stations st ON st.id=s.station_id WHERE i.account_id=? AND s.kind='incoming' AND NOT EXISTS(SELECT 1 FROM delivery_items di WHERE di.item_id=i.id) ORDER BY s.dated DESC,i.id DESC",[$id]);
  $result['statement']=customer_goods_statement($id,[...$result['delivered'],...$result['history'],...$result['incoming']],$result['advances']);
 }
 return $result;
}

// The goods statement uses arrival dates for freight and delivery dates for
// services. A Wasooli receipt is one credit, even when split across deliveries.
// Applying its advance later moves credit between bilties, without new cash.
function customer_goods_statement(string $account,array $goods,array $advances): array {
 $rows=[];$opening=0;$available=0;
 $add=function(string $date,string $reference,string $detail,int $net,array $line=[],array $extra=[])use(&$rows){
  $rows[]=['dated'=>$date,'reference'=>$reference,'detail'=>$detail,'debit'=>max(0,$net),'credit'=>max(0,-$net),
   'item_id'=>$line['item_id']??null,'bilty'=>$line['bilty']??null,...$extra];
 };
 $advanceById=array_column($advances,null,'collection_id');
 foreach($advances as $advance)$available+=(int)$advance['remaining'];
 $allocations=array_column(query('SELECT x.delivery_item_id,SUM(x.amount) applied FROM customer_advance_allocations x JOIN customer_advances a ON a.collection_id=x.collection_id WHERE a.account_id=? GROUP BY x.delivery_item_id',[$account]),'applied','delivery_item_id');
 $corrections=one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='delivery_bilty_corrections'")
  ? "LEFT JOIN delivery_bilty_corrections bc ON bc.receipt_id=r.id AND bc.delivery_item_id=b.delivery_item_id" : '';
 $receipts=query("SELECT b.delivery_item_id,r.dated,r.date_known,r.created_by,COALESCE(v.reference,d.reference) reference,
  w.collection_id,l.bilty_received+l.service_received amount,".($corrections?"bc.receipt_id":"NULL")." correction
  FROM delivery_cash_lines b JOIN delivery_cash_receipt_lines l ON l.delivery_item_id=b.delivery_item_id
  JOIN delivery_cash_receipts r ON r.id=l.receipt_id JOIN deliveries d ON d.id=r.delivery_id
  LEFT JOIN vouchers v ON v.id=r.voucher_id LEFT JOIN wasooli_receipts w ON w.receipt_id=r.id
  $corrections
  WHERE b.account_id=? AND (l.bilty_received<>0 OR l.service_received<>0) ORDER BY r.id",[$account]);
 $paid=[];$collections=[];$byItem=array_column($goods,null,'delivery_item_id');
 foreach($receipts as $receipt){
  $id=$receipt['delivery_item_id'];$line=$byItem[$id]??null;
  if(!$line)continue;
  $amount=(int)$receipt['amount'];$paid[$id]=($paid[$id]??0)+$amount;
  if($receipt['collection_id']&&!$receipt['correction']){
   $key=$receipt['collection_id'];
   $collections[$key]=($collections[$key]??0)+$amount;
   continue;
  }
  $add($receipt['dated'],$receipt['reference'],$amount<0?'Receipt reversal':'Delivery receipt',-$amount,$line,
   ['note'=>$receipt['date_known']?$receipt['created_by']:'Original receipt · date unavailable']);
 }
 foreach($goods as $line){
  $delivered=isset($line['delivery_item_id']);$id=$line['delivery_item_id']??0;
  $arrival=$line['arrival_reference']??$line['reference'];
  $freight=(int)$line['bilty_amount']+(int)$line['godown'];
  if(str_starts_with($line['reference'],'OPENING-'))$opening+=$freight;
  else $add($line['arrival_date'],$arrival,$delivered?'Incoming goods':'In godown',$freight,$line,
    ['qty'=>$line['qty'],'godown'=>$line['godown'],'note'=>$delivered?$line['reference']:'Undelivered']);
  if($line['advance'])$add($line['arrival_date'],$arrival,'Bilty advance',-(int)$line['advance'],$line);
  if(!$delivered)continue;
  if($line['discount'])$add($line['dated'],$line['reference'],'Bilty discount',-(int)$line['discount'],$line);
  $service=(int)$line['loading']+(int)$line['suzuki'];
  if($service)$add($line['dated'],$line['reference'],'Loading / Suzuki',$service,$line);
  $applied=(int)($allocations[$id]??0);
  // Imported payments can predate the receipt table. Only show the unrecorded
  // portion, excluding advances already counted in the original Wasooli.
  $original=(int)$line['received']-($paid[$id]??0)-$applied;
  if($original)$add($line['dated'],$line['reference'],'Original payment',-$original,$line);
 }
 $payments=query("SELECT c.id,c.dated,u.username,COALESCE((SELECT e.amount FROM wasooli_collection_edits e WHERE e.collection_id=c.id ORDER BY e.id DESC LIMIT 1),c.amount) amount,
  COALESCE((SELECT v.reference FROM wasooli_receipts w JOIN delivery_cash_receipts r ON r.id=w.receipt_id JOIN vouchers v ON v.id=r.voucher_id WHERE w.collection_id=c.id ORDER BY r.id LIMIT 1),v.reference) reference,
  COALESCE(a.amount,0)+COALESCE((SELECT SUM(amount) FROM customer_advance_changes WHERE collection_id=c.id),0) advance
  FROM wasooli_collections c LEFT JOIN users u ON u.id=c.actor_id LEFT JOIN customer_advances a ON a.collection_id=c.id
  LEFT JOIN vouchers v ON v.id=a.voucher_id WHERE c.account_id=? OR c.id IN
  (SELECT w.collection_id FROM wasooli_receipts w JOIN delivery_cash_receipt_lines l ON l.receipt_id=w.receipt_id JOIN delivery_cash_lines b ON b.delivery_item_id=l.delivery_item_id WHERE b.account_id=?) ORDER BY c.id",[$account,$account]);
 foreach($payments as $payment){
  $id=$payment['id'];$advance=(int)$payment['advance'];$applied=(int)($collections[$id]??0);
  $amount=$applied+$advance;
  if(!$amount)continue;
  $add($payment['dated'],$payment['reference']??'W-'.$id,'Wasooli',-$amount,[],
   ['collection_id'=>$id,'note'=>$payment['username'],'advance'=>$advance,'applied'=>$applied,
    'remaining'=>(int)($advanceById[$id]['remaining']??0),'payment_total'=>(int)$payment['amount']]);
 }
 $order=['Incoming goods'=>0,'In godown'=>0,'Bilty advance'=>1,'Bilty discount'=>2,'Loading / Suzuki'=>3];
 usort($rows,fn($a,$b)=>strcmp($a['dated'],$b['dated'])?:($order[$a['detail']]??4)<=>($order[$b['detail']]??4));
 $balance=$opening;
 foreach($rows as &$row){$balance+=$row['debit']-$row['credit'];$row['balance']=$balance;}
 unset($row);
 return ['opening'=>$opening,'closing'=>$balance,'available'=>$available,'rows'=>$rows];
}
