-- Cover the loyalty_members.tier_id foreign key for tier joins and deletes.
create index if not exists loyalty_members_tier_id_idx on public.loyalty_members(tier_id);
