\set ON_ERROR_STOP 0
\pset format unaligned
\pset tuples_only on
-- staff
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','owner@x'),('00000000-0000-0000-0000-00000000000c','ceo@x'),
 ('00000000-0000-0000-0000-00000000000b','sales@x'),('00000000-0000-0000-0000-0000000000a1','acc1@x'),
 ('00000000-0000-0000-0000-0000000000a2','acc2@x'),('00000000-0000-0000-0000-0000000000f1','fin@x'),
 ('00000000-0000-0000-0000-0000000000ad','aud@x') on conflict do nothing;
insert into public.staff (id,name,role) values
 ('00000000-0000-0000-0000-00000000000a','Owner','owner'),('00000000-0000-0000-0000-00000000000c','Director','ceo'),
 ('00000000-0000-0000-0000-00000000000b','Sales','sales'),('00000000-0000-0000-0000-0000000000a1','Acc One','accounts'),
 ('00000000-0000-0000-0000-0000000000a2','Acc Two','accounts'),('00000000-0000-0000-0000-0000000000f1','Finance','finance'),
 ('00000000-0000-0000-0000-0000000000ad','Auditor','auditor') on conflict do nothing;
insert into public.products (id,name,crop) values ('sweety','Sweety','Carrot') on conflict do nothing;

-- 1. anon: submit enquiry, cannot read, cannot touch commerce tables
set role anon; set request.jwt.claims = '{}';
insert into public.enquiries (ref,category,name,mobile,state,consent) values ('TPS-TEST01','bulk','Ramesh Kumar','9876543210','Punjab',true);
select 'T1 anon read enquiries (expect error):'; select count(*) from public.enquiries;
select 'T1 anon quotes (expect error):'; select count(*) from public.quotations;
select 'T1 anon submit_quotation (expect error):'; select public.submit_quotation(1,'{}','[]',0,0,0,15,null,null,null);
select 'T1 anon products:', count(*) from public.products;
select 'T1 track wrong mobile:', public.track_status('TPS-TEST01','0000');
select 'T1 track ok:', public.track_status('tps-test01','3210');
reset role;

-- 2. sales creates quotation (totals computed server side)
set role authenticated; set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}';
select 'T2 quote:', public.submit_quotation((select id from public.enquiries where ref='TPS-TEST01'),
  '{"name":"Ramesh Kumar","state":"Punjab"}', '[{"product_id":"sweety","qty":100,"unit":"kg","unit_price":1000,"total":1}]', 18000, 2000, 0, 15, '50% advance', null, null);
select 'T2 sales approves own quote (expect error):'; select public.decide_approval((select max(id) from public.approvals), 'approved');
select 'T2 sales direct insert approval (expect error):'; insert into public.approvals (kind,subject_id) values ('advance','1');
select 'T2 sales direct update quote (expect error):'; update public.quotations set total = 1;
-- 3. director approves quotation
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}';
select 'T3 ceo approves quote:', public.decide_approval((select max(id) from public.approvals where kind='quotation'), 'approved', 'ok');
-- 4. sales creates order and recommends advance
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}';
select 'T4 order:', public.create_order((select max(id) from public.quotations));
select 'T4 confirm too early? (no advance yet, should succeed only if no advance) skip';
select 'T4 advance too big (expect error):'; select public.request_advance((select max(id) from public.orders), 999999, 'x', current_date+7, '{bank_transfer}');
select 'T4 advance:', public.request_advance((select max(id) from public.orders), 60000, 'Custom bulk lot needs procurement', current_date+7, '{bank_transfer,razorpay}');
select 'T4 confirm before payment (expect error):'; select public.confirm_order((select max(id) from public.orders));
-- 5. owner without MFA (expect error), then with MFA
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}';
select 'T5 owner no MFA (expect error):'; select public.decide_approval((select max(id) from public.approvals where kind='advance'), 'approved');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal2"}';
select 'T5 owner MFA approves:', public.decide_approval((select max(id) from public.approvals where kind='advance'), 'approved', 'Approved 50%');
reset role;
select 'T5 pr status:', status, pay_token is not null from public.payment_requests;
-- 6. customer sees status + pay link
select pay_token as tok from public.payment_requests limit 1 \gset
set role anon; set request.jwt.claims = '{}';
select 'T6 track:', public.track_status('TPS-TEST01','3210');
select 'T6 pay page:', public.get_payment_request(:'tok');
select 'T6 random token:', public.get_payment_request(gen_random_uuid());
reset role;
-- 7. bank transfer maker-checker
set role authenticated; set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","aal":"aal2"}';
select 'T7 record:', public.record_bank_transfer((select id from public.payment_requests limit 1), 60000, 'UTR12345678', 'neft');
select 'T7 same person verifies (expect error):'; select public.verify_bank_transfer((select max(id) from public.transactions), true, 'ok');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","aal":"aal1"}';
select 'T7 acc2 no MFA (expect error):'; select public.verify_bank_transfer((select max(id) from public.transactions), true, 'ok');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","aal":"aal2"}';
select 'T7 acc2 verifies:', public.verify_bank_transfer((select max(id) from public.transactions), true, 'Matched with bank statement');
-- 8. confirm order
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}';
select 'T8 confirm:', public.confirm_order((select max(id) from public.orders));
select 'T8 jump to completed (expect error):'; select public.set_order_status((select max(id) from public.orders), 'completed');
select 'T8 processing:', public.set_order_status((select max(id) from public.orders), 'processing');
-- 9. refund flow
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","aal":"aal2"}';
select 'T9 refund too big (expect error):'; select public.request_refund((select max(id) from public.transactions), 70000, 'x');
select 'T9 refund:', public.request_refund((select max(id) from public.transactions), 10000, 'Short supply of 10 kg');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal2"}';
select 'T9 ceo decides refund (not in matrix, expect error):'; select public.decide_approval((select max(id) from public.approvals where kind='refund'), 'approved');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","aal":"aal2"}';
select 'T9 finance approves refund:', public.decide_approval((select max(id) from public.approvals where kind='refund'), 'approved');
-- 10. gateways
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal2"}';
select 'T10 enable untested razorpay (expect error):'; select public.update_gateway('razorpay','{"enabled":true}');
select 'T10 try to set secret (expect error):'; select public.update_gateway('razorpay','{"secret_ref":"x"}');
select 'T10 bank transfer default:', public.update_gateway('bank_transfer','{"enabled":true,"is_default":true}');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","aal":"aal2"}';
select 'T10 finance edits gateway (expect error):'; select public.update_gateway('bank_transfer','{"enabled":false}');
-- 11. audit immutable, auditor read only
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000ad","aal":"aal2"}';
select 'T11 auditor reads audit rows:', count(*) from public.commerce_audit;
select 'T11 auditor deletes audit (expect error):'; delete from public.commerce_audit;
select 'T11 auditor updates enquiry rows changed:'; with u as (update public.enquiries set status='closed' returning 1) select count(*) from u;
reset role;
select 'T11 superuser delete audit (expect error):'; delete from public.commerce_audit;
select 'FINAL', o.status, p.status, t.status, t.verified, r.status from public.orders o, public.payment_requests p, public.transactions t, public.refunds r;
