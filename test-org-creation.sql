-- Test the create_organization_with_details function
-- Run this in Supabase SQL Editor

-- First check if there's an existing organization for this user
SELECT id, name, created_at 
FROM organizations 
WHERE id IN (
  SELECT organization_id 
  FROM user_organizations 
  WHERE user_id = '25a0ceb0-03fc-4b12-a9d0-7bdc33e88eee'
);

-- Test creating an organization (will fail if one already exists)
SELECT * FROM create_organization_with_details(
  'Test Organization',      -- p_name
  'ტესტ ორგანიზაცია',        -- p_name_ka  
  'Test Organization LLC',   -- p_legal_name
  '123456789',              -- p_tax_number
  'llc',                    -- p_business_type
  1,                        -- p_fiscal_year_start
  'GEL',                    -- p_default_currency
  'Asia/Tbilisi',           -- p_timezone
  'en',                     -- p_language_preference
  '{"address": "Test St", "city": "Tbilisi", "country": "Georgia"}'::jsonb, -- p_contact_info
  '25a0ceb0-03fc-4b12-a9d0-7bdc33e88eee'  -- p_admin_user_id (your user ID)
);