-- Completed Stripe payments must not prevent a later booking.
-- Keep ten unfinished orders per email, per booking type, per day.
do $patch$
declare d text;old text:='where email=v_email and created_at>now()-interval ''1 day''';
begin
 d:=pg_get_functiondef('public.website_checkout_inquiry(jsonb)'::regprocedure);
 if position(old in d)=0 then raise exception 'Unknown checkout limit version';end if;
 execute replace(d,old,'where email=v_email and purchase_kind=v_kind and (payment_mode<>''stripe_sandbox'' or payment_status=''pending'') and created_at>now()-interval ''1 day''');
end $patch$;
