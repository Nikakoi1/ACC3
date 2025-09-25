-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["data-reliability", "double-entry-integrity", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling"]
-- @last-updated: 2025-09-21

-- Migration: Create assets table
-- Tracks fixed assets, equipment, and other depreciable items
-- Required for asset management and depreciation calculations

-- =====================================
-- ASSETS TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS public.assets (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    -- Asset identification
    asset_code TEXT NOT NULL CHECK (length(asset_code) >= 1 AND length(asset_code) <= 50),
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 255),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 255),
    description TEXT,
    description_ka TEXT,
    
    -- Categorization
    category TEXT NOT NULL CHECK (category IN (
        'Building', 'Equipment', 'Vehicle', 'Furniture', 'IT Equipment', 'Other'
    )),
    subcategory TEXT CHECK (subcategory IS NULL OR length(subcategory) <= 100),
    
    -- Location and identification
    location TEXT CHECK (location IS NULL OR length(location) <= 255),
    serial_number TEXT CHECK (serial_number IS NULL OR length(serial_number) <= 100),
    model TEXT CHECK (model IS NULL OR length(model) <= 100),
    manufacturer TEXT CHECK (manufacturer IS NULL OR length(manufacturer) <= 100),
    
    -- Financial information (in organization's base currency)
    purchase_cost DECIMAL(15,2) NOT NULL CHECK (purchase_cost > 0),
    purchase_date DATE NOT NULL,
    purchase_invoice_number TEXT CHECK (purchase_invoice_number IS NULL OR length(purchase_invoice_number) <= 100),
    
    -- Depreciation settings
    useful_life_years INTEGER NOT NULL CHECK (useful_life_years > 0 AND useful_life_years <= 100),
    useful_life_months INTEGER GENERATED ALWAYS AS (useful_life_years * 12) STORED,
    salvage_value DECIMAL(15,2) NOT NULL DEFAULT 0.00 CHECK (salvage_value >= 0 AND salvage_value < purchase_cost),
    depreciation_method TEXT NOT NULL DEFAULT 'straight_line' CHECK (depreciation_method IN (
        'straight_line', 'declining_balance', 'sum_of_years', 'units_of_production'
    )),
    depreciation_rate DECIMAL(5,4) CHECK (depreciation_rate IS NULL OR (depreciation_rate > 0 AND depreciation_rate <= 1)),
    
    -- Calculated depreciation amounts
    depreciable_amount DECIMAL(15,2) GENERATED ALWAYS AS (purchase_cost - salvage_value) STORED,
    annual_depreciation DECIMAL(15,2) GENERATED ALWAYS AS (
        CASE 
            WHEN depreciation_method = 'straight_line' THEN (purchase_cost - salvage_value) / useful_life_years
            ELSE NULL
        END
    ) STORED,
    monthly_depreciation DECIMAL(15,2) GENERATED ALWAYS AS (
        CASE 
            WHEN depreciation_method = 'straight_line' THEN (purchase_cost - salvage_value) / (useful_life_years * 12)
            ELSE NULL
        END
    ) STORED,
    
    -- Current status
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN (
        'active', 'disposed', 'sold', 'retired', 'under_maintenance', 'lost'
    )),
    condition_rating TEXT DEFAULT 'good' CHECK (condition_rating IN (
        'excellent', 'good', 'fair', 'poor', 'damaged'
    )),
    
    -- Disposal information
    disposal_date DATE,
    disposal_value DECIMAL(15,2) CHECK (disposal_value IS NULL OR disposal_value >= 0),
    disposal_method TEXT CHECK (disposal_method IS NULL OR disposal_method IN (
        'sale', 'trade_in', 'scrap', 'donation', 'retirement'
    )),
    
    -- Asset account linkage
    asset_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
    accumulated_depreciation_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
    depreciation_expense_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
    
    -- Maintenance and warranty
    warranty_expiry_date DATE,
    last_maintenance_date DATE,
    next_maintenance_date DATE,
    maintenance_schedule_months INTEGER CHECK (maintenance_schedule_months IS NULL OR maintenance_schedule_months > 0),
    
    -- Additional metadata
    tags TEXT[], -- Array of tags for flexible categorization
    custom_fields JSONB DEFAULT '{}' NOT NULL,
    attachments JSONB DEFAULT '[]' NOT NULL, -- Array of file references
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Business constraints
    CONSTRAINT assets_code_org_unique UNIQUE (asset_code, organization_id),
    CONSTRAINT assets_disposal_date_valid CHECK (disposal_date IS NULL OR disposal_date >= purchase_date),
    CONSTRAINT assets_disposal_consistency CHECK (
        (status IN ('disposed', 'sold', 'retired') AND disposal_date IS NOT NULL) OR
        (status NOT IN ('disposed', 'sold', 'retired') AND disposal_date IS NULL)
    ),
    CONSTRAINT assets_warranty_valid CHECK (warranty_expiry_date IS NULL OR warranty_expiry_date >= purchase_date)
);

-- Enable Row Level Security (policies defined in migration 014_create_rls_policies.sql)
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

-- =====================================
-- INDEXES
-- =====================================

CREATE INDEX IF NOT EXISTS assets_organization_id_idx ON public.assets(organization_id);
CREATE INDEX IF NOT EXISTS assets_code_idx ON public.assets(asset_code);
CREATE INDEX IF NOT EXISTS assets_category_idx ON public.assets(category);
CREATE INDEX IF NOT EXISTS assets_status_idx ON public.assets(status);
CREATE INDEX IF NOT EXISTS assets_purchase_date_idx ON public.assets(purchase_date);
CREATE INDEX IF NOT EXISTS assets_disposal_date_idx ON public.assets(disposal_date) WHERE disposal_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS assets_serial_number_idx ON public.assets(serial_number) WHERE serial_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS assets_maintenance_idx ON public.assets(next_maintenance_date) WHERE next_maintenance_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS assets_tags_idx ON public.assets USING GIN(tags) WHERE tags IS NOT NULL;

-- =====================================
-- TRIGGERS
-- =====================================

-- Trigger to automatically update updated_at
CREATE TRIGGER update_assets_updated_at
    BEFORE UPDATE ON public.assets
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================
-- FUNCTIONS
-- =====================================

-- Function to get current book value of an asset
CREATE OR REPLACE FUNCTION public.get_asset_book_value(
    p_asset_id UUID,
    p_as_of_date DATE DEFAULT CURRENT_DATE
)
RETURNS DECIMAL(15,2) AS $$
DECLARE
    asset_rec RECORD;
    months_depreciated INTEGER;
    total_depreciation DECIMAL(15,2);
    book_value DECIMAL(15,2);
BEGIN
    -- Get asset details
    SELECT *
    INTO asset_rec
    FROM public.assets
    WHERE id = p_asset_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Asset not found: %', p_asset_id;
    END IF;
    
    -- If asset is disposed, return disposal value
    IF asset_rec.status IN ('disposed', 'sold', 'retired') THEN
        RETURN COALESCE(asset_rec.disposal_value, 0);
    END IF;
    
    -- Calculate months depreciated
    months_depreciated := EXTRACT(YEAR FROM AGE(p_as_of_date, asset_rec.purchase_date)) * 12 +
                         EXTRACT(MONTH FROM AGE(p_as_of_date, asset_rec.purchase_date));
    
    -- Don't depreciate beyond useful life
    months_depreciated := LEAST(months_depreciated, asset_rec.useful_life_months);
    
    -- Calculate depreciation based on method
    CASE asset_rec.depreciation_method
        WHEN 'straight_line' THEN
            total_depreciation := asset_rec.monthly_depreciation * months_depreciated;
        ELSE
            -- For other methods, we'll need more complex calculations
            -- For now, default to straight line
            total_depreciation := asset_rec.monthly_depreciation * months_depreciated;
    END CASE;
    
    book_value := asset_rec.purchase_cost - total_depreciation;
    
    -- Ensure book value doesn't go below salvage value
    book_value := GREATEST(book_value, asset_rec.salvage_value);
    
    RETURN book_value;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to calculate depreciation for a period
CREATE OR REPLACE FUNCTION public.calculate_asset_depreciation(
    p_asset_id UUID,
    p_period_start DATE,
    p_period_end DATE
)
RETURNS DECIMAL(15,2) AS $$
DECLARE
    asset_rec RECORD;
    period_months DECIMAL(10,4);
    depreciation_amount DECIMAL(15,2);
    current_book_value DECIMAL(15,2);
BEGIN
    -- Get asset details
    SELECT *
    INTO asset_rec
    FROM public.assets
    WHERE id = p_asset_id AND status = 'active';
    
    IF NOT FOUND THEN
        RETURN 0;
    END IF;
    
    -- Don't depreciate if purchase date is after period end
    IF asset_rec.purchase_date > p_period_end THEN
        RETURN 0;
    END IF;
    
    -- Calculate period length in months
    period_months := EXTRACT(YEAR FROM AGE(p_period_end, p_period_start)) * 12 +
                    EXTRACT(MONTH FROM AGE(p_period_end, p_period_start)) +
                    EXTRACT(DAY FROM AGE(p_period_end, p_period_start)) / 30.0;
    
    -- Get current book value
    current_book_value := public.get_asset_book_value(p_asset_id, p_period_start);
    
    -- Calculate depreciation
    depreciation_amount := asset_rec.monthly_depreciation * period_months;
    
    -- Ensure we don't depreciate below salvage value
    depreciation_amount := LEAST(depreciation_amount, current_book_value - asset_rec.salvage_value);
    
    -- Ensure non-negative
    depreciation_amount := GREATEST(depreciation_amount, 0);
    
    RETURN depreciation_amount;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to dispose of an asset
CREATE OR REPLACE FUNCTION public.dispose_asset(
    p_asset_id UUID,
    p_disposal_date DATE,
    p_disposal_value DECIMAL DEFAULT 0,
    p_disposal_method TEXT DEFAULT 'retirement'
)
RETURNS BOOLEAN AS $$
DECLARE
    asset_rec RECORD;
BEGIN
    -- Get current asset
    SELECT *
    INTO asset_rec
    FROM public.assets
    WHERE id = p_asset_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Asset not found: %', p_asset_id;
    END IF;
    
    IF asset_rec.status IN ('disposed', 'sold', 'retired') THEN
        RAISE EXCEPTION 'Asset is already disposed';
    END IF;
    
    -- Update asset
    UPDATE public.assets
    SET
        status = CASE p_disposal_method
            WHEN 'sale' THEN 'sold'
            ELSE 'disposed'
        END,
        disposal_date = p_disposal_date,
        disposal_value = p_disposal_value,
        disposal_method = p_disposal_method,
        updated_by = auth.uid(),
        updated_at = NOW()
    WHERE id = p_asset_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to schedule maintenance
CREATE OR REPLACE FUNCTION public.schedule_asset_maintenance(
    p_asset_id UUID,
    p_last_maintenance_date DATE DEFAULT CURRENT_DATE
)
RETURNS DATE AS $$
DECLARE
    asset_rec RECORD;
    next_date DATE;
BEGIN
    -- Get asset details
    SELECT *
    INTO asset_rec
    FROM public.assets
    WHERE id = p_asset_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Asset not found: %', p_asset_id;
    END IF;
    
    -- Calculate next maintenance date
    IF asset_rec.maintenance_schedule_months IS NOT NULL THEN
        next_date := p_last_maintenance_date + (asset_rec.maintenance_schedule_months || ' months')::interval;
    ELSE
        next_date := NULL;
    END IF;
    
    -- Update asset
    UPDATE public.assets
    SET
        last_maintenance_date = p_last_maintenance_date,
        next_maintenance_date = next_date,
        updated_by = auth.uid(),
        updated_at = NOW()
    WHERE id = p_asset_id;
    
    RETURN next_date;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================
-- VIEWS
-- =====================================

-- View for asset summary with current values
CREATE OR REPLACE VIEW public.asset_summary AS
SELECT 
    a.*,
    public.get_asset_book_value(a.id) as current_book_value,
    (a.purchase_cost - public.get_asset_book_value(a.id)) as accumulated_depreciation,
    CASE 
        WHEN a.next_maintenance_date <= CURRENT_DATE THEN 'overdue'
        WHEN a.next_maintenance_date <= CURRENT_DATE + interval '30 days' THEN 'due_soon'
        ELSE 'scheduled'
    END as maintenance_status
FROM public.assets a
WHERE a.status = 'active';

-- =====================================
-- PERMISSIONS
-- =====================================

GRANT SELECT, INSERT, UPDATE ON public.assets TO authenticated;
GRANT SELECT ON public.asset_summary TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_asset_book_value TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_asset_depreciation TO authenticated;
GRANT EXECUTE ON FUNCTION public.dispose_asset TO authenticated;
GRANT EXECUTE ON FUNCTION public.schedule_asset_maintenance TO authenticated;

-- =====================================
-- COMMENTS
-- =====================================

COMMENT ON TABLE public.assets IS 'Fixed assets, equipment, and other depreciable items';
COMMENT ON COLUMN public.assets.depreciable_amount IS 'Purchase cost minus salvage value (calculated)';
COMMENT ON COLUMN public.assets.monthly_depreciation IS 'Monthly straight-line depreciation amount (calculated)';
COMMENT ON COLUMN public.assets.custom_fields IS 'JSON object for organization-specific asset fields';
COMMENT ON COLUMN public.assets.tags IS 'Array of tags for flexible asset categorization';
COMMENT ON VIEW public.asset_summary IS 'Asset summary with current book values and maintenance status';
COMMENT ON FUNCTION public.get_asset_book_value IS 'Calculates current book value of an asset';
COMMENT ON FUNCTION public.calculate_asset_depreciation IS 'Calculates depreciation amount for a specific period';