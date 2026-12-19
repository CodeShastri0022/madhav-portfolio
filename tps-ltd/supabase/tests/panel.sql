\set ON_ERROR_STOP 0
\pset format unaligned
\pset tuples_only on
-- Run after flow.sql (it reuses that file's staff). Covers select.sql and directory.sql.
insert into auth.users values ('00000000-0000-0000-0000-0000000000c1','crm@x'),('00000000-0000-0000-0000-0000000000ca','cat@x') on conflict do nothing;
insert into public.staff (id,name,role) values ('00000000-0000-0000-0000-0000000000c1','CRM','crm'),('00000000-0000-0000-0000-0000000000ca','Catalogue','catalogue') on conflict do nothing;

-- S1. offers: anon sees nothing while Select is off
set role anon; set request.jwt.claims = '{}';
select 'S1 anon offers (expect []):', public.public_offers();
select 'S1 anon read offers table (expect error):'; select count(*) from public.offers;
select 'S1 anon log bad event (ignored):', public.log_conversion('steal_data', 'TPS-C-ABC123', null, null);
select 'S1 anon log cart_add:', public.log_conversion('cart_add', 'TPS-C-ABC123', 'sweety', 'farmer');
reset role;
-- S2. sales drafts a free offer and a costed offer
set role authenticated; set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}';
select 'S2 free draft:', public.save_offer('{"code":"crop-guide","name":"Crop guide","terms":"Digital guide approved by the company.","benefit_type":"digital","who":["farmer"]}');
select 'S2 money offer without uses (expect error):'; select public.save_offer('{"code":"cash-1","name":"Cashback","terms":"Ten rupees back on approved orders.","benefit_type":"cashback","who":["dealer"],"est_unit_cost":"10"}');
select 'S2 costed draft:', public.save_offer('{"code":"review-1","name":"Order review","terms":"Advisory review by the product team.","benefit_type":"advisory","who":["dealer"],"est_unit_cost":"100","max_redemptions":"10","budget":"1000"}');
select 'S2 costed above cap 0 (expect error):'; select public.submit_offer((select id from public.offers where code='review-1'));
select 'S2 submit free:', public.submit_offer((select id from public.offers where code='crop-guide'));
select 'S2 sales approves own (expect error):'; select public.decide_approval((select max(id) from public.approvals where kind='offer_publish'), 'approved');
-- S3. director approves the free offer; owner switches Select on
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}';
select 'S3 ceo approves free offer:', public.decide_approval((select max(id) from public.approvals where kind='offer_publish'), 'approved');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal2"}';
select 'S3 owner raises cap, switches on:', public.set_setting('offers_max_liability','1000'), public.set_setting('offers_enabled','true');
reset role;
set role anon; set request.jwt.claims = '{}';
select 'S3 anon sees live offer:', public.public_offers();
reset role;
-- S4. costed offer needs owner + MFA
set role authenticated; set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}';
select 'S4 submit costed:', public.submit_offer((select id from public.offers where code='review-1'));
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal2"}';
select 'S4 ceo decides costed (expect error):'; select public.decide_approval((select max(id) from public.approvals where kind='offer_publish'), 'approved');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal2"}';
select 'S4 owner approves costed:', public.decide_approval((select max(id) from public.approvals where kind='offer_publish'), 'approved');
-- S5. redemption: one per enquiry
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}';
reset role; set role anon; set request.jwt.claims = '{}';
insert into public.enquiries (ref,category,name,mobile,consent) values ('TPS-TEST02','dealer','Patel Agro','9123456780',true);
reset role; set role authenticated; set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}';
select 'S5 redeem:', public.redeem_offer((select id from public.offers where code='review-1'), (select id from public.enquiries where ref='TPS-TEST02'));
select 'S5 second benefit same enquiry (expect error):'; select public.redeem_offer((select id from public.offers where code='review-1'), (select id from public.enquiries where ref='TPS-TEST02'));
select 'S5 farmer-only offer to dealer (expect error):'; select public.redeem_offer((select id from public.offers where code='crop-guide'), (select id from public.enquiries where ref='TPS-TEST02'));
select 'S5 funnel:', public.conversion_funnel(90);
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","aal":"aal1"}';
select 'S5 crm funnel (expect error):'; select public.conversion_funnel(90);

-- D1. contacts need consent; direct writes refused
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","aal":"aal1"}';
select 'D1 no consent (expect error):'; select public.save_contact('{"kind":"farmer","name":"Harpreet Kaur","mobile":"9812345678","state":"Punjab","zone":"north"}');
select 'D1 crm adds farmer:', public.save_contact('{"kind":"farmer","name":"Harpreet Kaur","mobile":"9812345678","state":"Punjab","zone":"north","crops":["Carrot","Onion"],"farm_acres":"40","source":"field_visit","consent":true,"consent_note":"Agreed at field visit"}');
select 'D1 direct insert (expect error):'; insert into public.contacts (kind,name,mobile,consent) values ('farmer','X','9999999999',true);
select 'D1 crm verifies own (expect error):'; select public.review_contact((select max(id) from public.contacts), 'verified');
select 'D1 duplicate check:', public.contact_duplicates('+91 98123 45678');
-- D2. sales cannot see farmer contacts; owner can verify
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}';
select 'D2 sales sees farmer contacts (expect 0):', count(*) from public.contacts;
select 'D2 sales adds dealer:', public.save_contact('{"kind":"dealer","name":"Shree Krishi Kendra","mobile":"9900011122","state":"Gujarat","zone":"central_west","source":"dealer","consent":true}');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}';
select 'D2 owner sees all:', count(*) from public.contacts;
select 'D2 reject without note (expect error):'; select public.review_contact((select id from public.contacts where kind='dealer'), 'rejected');
select 'D2 owner verifies farmer:', public.review_contact((select id from public.contacts where kind='farmer'), 'verified', 'Called and confirmed');
-- D3. editing the phone of a verified contact sends it back for review
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","aal":"aal1"}';
select 'D3 edit phone:', public.save_contact(jsonb_build_object('id',(select id from public.contacts where kind='farmer'),'kind','farmer','name','Harpreet Kaur','mobile','9812345679','crops',jsonb_build_array('Carrot')));
-- D4. resources: maker-checker, public needs owner/director
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000ca","aal":"aal1"}';
select 'D4 http url (expect error):'; select public.save_resource('{"kind":"brochure","title":"Brochure","url":"http://x.example/b.pdf","audience":"public"}');
select 'D4 add brochure:', public.save_resource('{"kind":"brochure","title":"Seed range brochure","url":"https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/","audience":"public"}');
select 'D4 author approves own (expect error):'; select public.review_resource((select max(id) from public.resources), 'approved');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","aal":"aal1"}';
select 'D4 crm reviews (expect error):'; select public.review_resource((select max(id) from public.resources), 'approved');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}';
select 'D4 director approves:', public.review_resource((select max(id) from public.resources), 'approved', 'Checked');
reset role;
set role anon; set request.jwt.claims = '{}';
select 'D4 anon public resources:', public.public_resources();
select 'D4 anon read contacts (expect error):'; select count(*) from public.contacts;
reset role;
-- D5. erasure: owner only, leaves an audit line
set role authenticated; set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","aal":"aal1"}';
select 'D5 crm erase (expect error):'; select public.erase_contact((select max(id) from public.contacts), 'asked');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}';
select 'D5 owner erases:', public.erase_contact((select id from public.contacts where kind='dealer'), 'Person asked to be removed');
reset role;
select 'FINAL contacts/resources/offers live/audit erased:', (select count(*) from public.contacts), (select count(*) from public.resources where status='approved'),
  (select count(*) from public.offers where status='live'), (select count(*) from public.commerce_audit where action='erased');
