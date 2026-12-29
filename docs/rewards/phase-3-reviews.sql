-- Apply ONLY after phase-1 and phase-2 in an isolated test project.
begin;
alter table public.kiki_rewards_policy add column reviews_enabled boolean not null default false;
create table public.kiki_product_reviews (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 product_id bigint not null check(product_id between 1 and 9007199254740991),
 rating smallint not null check(rating between 1 and 5),
 duration smallint check(duration between 1 and 5),
 projection smallint check(projection between 1 and 5),
 value_rating smallint check(value_rating between 1 and 5),
 occasions text[] not null default '{}' check(cardinality(occasions)<=5 and occasions <@ array['dia','noche','diario','especial','calor','frio']::text[] and array_position(occasions,null) is null),
 comment text not null default '' check(length(comment)<=500),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 revision uuid not null default gen_random_uuid(),
 moderated_by uuid references auth.users(id) on delete set null,
 moderated_at timestamptz,
 unique(user_id,product_id)
);
create index kiki_review_product_status on public.kiki_product_reviews(product_id,status,updated_at desc);
create index kiki_review_queue on public.kiki_product_reviews(status,updated_at);
alter table public.kiki_product_reviews enable row level security;
revoke all on public.kiki_product_reviews from public,anon,authenticated;

-- A verified, non-reversed receipt must contain this exact SKU.
create function public.kiki_review_eligible(p_user uuid,p_product_id bigint) returns boolean
language sql stable security definer set search_path=''
as $$
 select exists(select 1 from public.kiki_rewards_members m
 join public.kiki_rewards_sales s on s.member_id=m.id
 join public.kiki_purchase_items i on i.sale_id=s.id
 where m.user_id=p_user and s.reversed_at is null and i.product_id=p_product_id);
$$;
revoke all on function public.kiki_review_eligible(uuid,bigint) from public,anon,authenticated;

create function public.kiki_review_my_product(p_product_id bigint) returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_enabled boolean; v_review jsonb;
begin
 if v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select reviews_enabled into strict v_enabled from public.kiki_rewards_policy where id=1;
 select jsonb_build_object('id',r.id,'productId',r.product_id,'rating',r.rating,'duration',r.duration,'projection',r.projection,'value',r.value_rating,'occasions',r.occasions,'comment',r.comment,'status',r.status)
 into v_review from public.kiki_product_reviews r where r.user_id=v_uid and r.product_id=p_product_id;
 return jsonb_build_object('enabled',v_enabled,'eligible',v_enabled and public.kiki_review_eligible(v_uid,p_product_id),'review',v_review);
end $$;

create function public.kiki_review_save(p_product_id bigint,p_rating integer,p_duration integer,p_projection integer,p_value integer,p_occasions text[],p_comment text) returns jsonb
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_enabled boolean; v_occasions text[];
begin
 if v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select reviews_enabled into strict v_enabled from public.kiki_rewards_policy where id=1 for share;
 if not v_enabled or not public.kiki_review_eligible(v_uid,p_product_id) then raise exception 'Verified purchase required' using errcode='42501'; end if;
 if p_rating is null or p_rating not between 1 and 5 or (p_duration is not null and p_duration not between 1 and 5)
 or (p_projection is not null and p_projection not between 1 and 5) or (p_value is not null and p_value not between 1 and 5)
 or p_comment is null or length(trim(p_comment))>500 or p_occasions is null or cardinality(p_occasions)>5
 or not(p_occasions <@ array['dia','noche','diario','especial','calor','frio']::text[]) or array_position(p_occasions,null) is not null
 then raise exception 'Invalid review' using errcode='22023'; end if;
 select coalesce(array_agg(distinct x order by x),'{}'::text[]) into v_occasions from unnest(p_occasions) x;
 insert into public.kiki_product_reviews(user_id,product_id,rating,duration,projection,value_rating,occasions,comment)
 values(v_uid,p_product_id,p_rating,p_duration,p_projection,p_value,v_occasions,trim(p_comment))
 on conflict(user_id,product_id) do update set rating=excluded.rating,duration=excluded.duration,projection=excluded.projection,
 value_rating=excluded.value_rating,occasions=excluded.occasions,comment=excluded.comment,status='pending',
 updated_at=now(),revision=gen_random_uuid(),moderated_at=null,moderated_by=null;
 return public.kiki_review_my_product(p_product_id);
end $$;

create function public.kiki_review_delete(p_product_id bigint) returns boolean
language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 delete from public.kiki_product_reviews where user_id=auth.uid() and product_id=p_product_id;
 return found;
end $$;

create function public.kiki_review_my_list() returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_enabled boolean; v_rows jsonb;
begin
 if v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select reviews_enabled into strict v_enabled from public.kiki_rewards_policy where id=1;
 -- Include existing reviews even if the original purchase was reversed, so they can be removed.
 with bought as (
 select distinct on (i.product_id) i.product_id,i.house,i.name,i.ml,s.verified_at
 from public.kiki_rewards_members m join public.kiki_rewards_sales s on s.member_id=m.id
 join public.kiki_purchase_items i on i.sale_id=s.id
 where m.user_id=v_uid and s.reversed_at is null order by i.product_id,s.verified_at desc,s.id desc
 ), own_rows as (select * from public.kiki_product_reviews where user_id=v_uid),
 combined as (
 select coalesce(b.product_id,r.product_id) product_id,b.house,b.name,b.ml,b.product_id is not null eligible,
 r.status,r.rating,coalesce(r.updated_at,b.verified_at) sort_at
 from bought b full join own_rows r on b.product_id=r.product_id
 order by (r.id is not null) desc,sort_at desc limit 60
 )
 select coalesce(jsonb_agg(jsonb_build_object('productId',product_id,'house',house,'name',name,'ml',ml,'eligible',eligible,'status',status,'rating',rating) order by (status is not null) desc,sort_at desc),'[]'::jsonb)
 into v_rows from combined;
 return jsonb_build_object('enabled',v_enabled,'items',v_rows);
end $$;

-- Never return user identifiers, receipt IDs, codes, emails or unapproved text.
create function public.kiki_review_public(p_product_id bigint) returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare v_enabled boolean; v_count bigint; v_avg numeric; v_duration numeric; v_projection numeric; v_value numeric; v_dc bigint; v_pc bigint; v_vc bigint; v_rows jsonb;
begin
 select reviews_enabled into strict v_enabled from public.kiki_rewards_policy where id=1;
 if not v_enabled then return jsonb_build_object('enabled',false); end if;
 with valid as (select r.* from public.kiki_product_reviews r where r.product_id=p_product_id and r.status='approved'
 and public.kiki_review_eligible(r.user_id,r.product_id))
 select count(*),round(avg(rating),1),round(avg(duration),1),round(avg(projection),1),round(avg(value_rating),1),
 count(duration),count(projection),count(value_rating),
 (select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'rating',t.rating,'duration',t.duration,'projection',t.projection,'value',t.value_rating,'occasions',t.occasions,'comment',t.comment,'date',t.updated_at::date) order by t.updated_at desc,t.id),'[]'::jsonb)
 from (select * from valid order by updated_at desc,id limit 12) t)
 into v_count,v_avg,v_duration,v_projection,v_value,v_dc,v_pc,v_vc,v_rows from valid;
 return jsonb_build_object('enabled',true,'count',v_count,'average',v_avg,'metrics',jsonb_build_object('duration',jsonb_build_object('average',v_duration,'count',v_dc),'projection',jsonb_build_object('average',v_projection,'count',v_pc),'value',jsonb_build_object('average',v_value,'count',v_vc)),'reviews',v_rows);
end $$;

create function public.kiki_review_staff_list(p_status text default 'pending') returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare v_enabled boolean; v_rows jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.kiki_rewards_staff where user_id=auth.uid()) then
 return jsonb_build_object('authorized',false,'enabled',false,'items','[]'::jsonb); end if;
 if p_status not in ('pending','approved','rejected') then raise exception 'Invalid status' using errcode='22023'; end if;
 select reviews_enabled into strict v_enabled from public.kiki_rewards_policy where id=1;
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'productId',r.product_id,'rating',r.rating,'duration',r.duration,'projection',r.projection,'value',r.value_rating,'occasions',r.occasions,'comment',r.comment,'status',r.status,'revision',r.revision,'eligible',public.kiki_review_eligible(r.user_id,r.product_id)) order by r.updated_at,r.id),'[]'::jsonb)
 into v_rows from (select * from public.kiki_product_reviews where status=p_status order by updated_at,id limit 50) r;
 return jsonb_build_object('authorized',true,'enabled',v_enabled,'items',v_rows);
end $$;

create function public.kiki_review_moderate(p_id uuid,p_revision uuid,p_action text) returns boolean
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_enabled boolean;
begin
 if v_uid is null or not exists(select 1 from public.kiki_rewards_staff where user_id=v_uid) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_action is null or p_action not in ('approved','rejected') then raise exception 'Invalid action' using errcode='22023'; end if;
 select reviews_enabled into strict v_enabled from public.kiki_rewards_policy where id=1 for share;
 if p_action='approved' and not v_enabled then raise exception 'Reviews disabled' using errcode='55000'; end if;
 update public.kiki_product_reviews r set status=p_action,revision=gen_random_uuid(),moderated_by=v_uid,moderated_at=now()
 where r.id=p_id and r.revision=p_revision and (p_action='rejected' or public.kiki_review_eligible(r.user_id,r.product_id));
 return found;
end $$;
revoke all on function public.kiki_review_my_product(bigint),public.kiki_review_save(bigint,integer,integer,integer,integer,text[],text),public.kiki_review_delete(bigint),public.kiki_review_my_list(),public.kiki_review_public(bigint),public.kiki_review_staff_list(text),public.kiki_review_moderate(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.kiki_review_public(bigint) to anon,authenticated;
grant execute on function public.kiki_review_my_product(bigint),public.kiki_review_save(bigint,integer,integer,integer,integer,text[],text),public.kiki_review_delete(bigint),public.kiki_review_my_list(),public.kiki_review_staff_list(text),public.kiki_review_moderate(uuid,uuid,text) to authenticated;
commit;
