create table tva_categories (
    id uuid primary key default uuid_generate_v4(),
    business_id uuid references businesses(id) on delete cascade not null,
    name text not null,
    rate numeric not null,
    unique (business_id, name)
);

alter table tva_categories enable row level security;

create policy "Allow all access to business owners for their TVA categories" on tva_categories
    for all
    to authenticated
    using (business_id IN (SELECT business_id FROM business_members WHERE user_id = auth.uid() AND role = 'owner'));