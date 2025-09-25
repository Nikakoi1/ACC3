-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["data-reliability", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling", "audit-trails"]
-- @last-updated: 2025-09-21

-- Migration: Create exchange rates table
-- Stores historical exchange rates for currency conversion
-- Supports multiple data sources and automatic rate updates

-- Create exchange rates table
CREATE TABLE IF NOT EXISTS public.exchange_rates (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    from_currency TEXT NOT NULL CHECK (from_currency IN ('GEL', 'USD', 'EUR', 'GBP', 'CHF', 'RUB', 'TRY')),
    to_currency TEXT NOT NULL CHECK (to_currency IN ('GEL', 'USD', 'EUR', 'GBP', 'CHF', 'RUB', 'TRY')),
    rate DECIMAL(10,6) NOT NULL CHECK (rate > 0),
    rate_date DATE NOT NULL,
    source TEXT DEFAULT 'manual' CHECK (source IN ('manual', 'nbg', 'ecb', 'fed', 'boe', 'api')),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT true NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id),
    
    -- Prevent duplicate rates for same currency pair on same date
    CONSTRAINT exchange_rates_unique_rate UNIQUE (from_currency, to_currency, rate_date, organization_id),
    
    -- Prevent self-conversion
    CONSTRAINT exchange_rates_no_self_conversion CHECK (from_currency != to_currency)
);

-- Enable Row Level Security
ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS exchange_rates_organization_id_idx ON public.exchange_rates(organization_id);
CREATE INDEX IF NOT EXISTS exchange_rates_currency_pair_idx ON public.exchange_rates(from_currency, to_currency);
CREATE INDEX IF NOT EXISTS exchange_rates_date_idx ON public.exchange_rates(rate_date);
CREATE INDEX IF NOT EXISTS exchange_rates_lookup_idx ON public.exchange_rates(from_currency, to_currency, rate_date);
CREATE INDEX IF NOT EXISTS exchange_rates_active_idx ON public.exchange_rates(is_active) WHERE is_active = true;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_exchange_rates_updated_at
    BEFORE UPDATE ON public.exchange_rates
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to get latest exchange rate
CREATE OR REPLACE FUNCTION public.get_exchange_rate(
    from_curr TEXT,
    to_curr TEXT,
    as_of_date DATE DEFAULT CURRENT_DATE,
    org_id UUID DEFAULT NULL
)
RETURNS DECIMAL(10,6) AS $$
DECLARE
    rate_value DECIMAL(10,6);
    inverse_rate DECIMAL(10,6);
BEGIN
    -- If same currency, return 1
    IF from_curr = to_curr THEN
        RETURN 1.0;
    END IF;
    
    -- Try to find direct rate
    SELECT rate INTO rate_value
    FROM public.exchange_rates
    WHERE from_currency = from_curr
    AND to_currency = to_curr
    AND rate_date <= as_of_date
    AND (organization_id = org_id OR organization_id IS NULL)
    AND is_active = true
    ORDER BY rate_date DESC, organization_id NULLS LAST
    LIMIT 1;
    
    -- If direct rate found, return it
    IF rate_value IS NOT NULL THEN
        RETURN rate_value;
    END IF;
    
    -- Try inverse rate (from_curr -> to_curr becomes to_curr -> from_curr with 1/rate)
    SELECT 1.0 / rate INTO rate_value
    FROM public.exchange_rates
    WHERE from_currency = to_curr
    AND to_currency = from_curr
    AND rate_date <= as_of_date
    AND (organization_id = org_id OR organization_id IS NULL)
    AND is_active = true
    ORDER BY rate_date DESC, organization_id NULLS LAST
    LIMIT 1;
    
    -- If inverse rate found, return it
    IF rate_value IS NOT NULL THEN
        RETURN rate_value;
    END IF;
    
    -- If no rate found, return 1.0 (needs manual intervention)
    RETURN 1.0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to convert amount between currencies
CREATE OR REPLACE FUNCTION public.convert_currency(
    amount DECIMAL(15,2),
    from_curr TEXT,
    to_curr TEXT,
    as_of_date DATE DEFAULT CURRENT_DATE,
    org_id UUID DEFAULT NULL
)
RETURNS DECIMAL(15,2) AS $$
DECLARE
    rate_value DECIMAL(10,6);
BEGIN
    -- Get exchange rate
    rate_value := public.get_exchange_rate(from_curr, to_curr, as_of_date, org_id);
    
    -- Convert amount
    RETURN ROUND(amount * rate_value, 2);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to bulk insert exchange rates
CREATE OR REPLACE FUNCTION public.insert_exchange_rates(
    rates JSONB,
    rate_date DATE DEFAULT CURRENT_DATE,
    source_name TEXT DEFAULT 'manual',
    org_id UUID DEFAULT NULL
)
RETURNS INTEGER AS $$
DECLARE
    rate_record RECORD;
    inserted_count INTEGER := 0;
BEGIN
    -- Insert each rate from the JSONB array
    FOR rate_record IN 
        SELECT 
            (rate_obj->>'from_currency')::TEXT as from_curr,
            (rate_obj->>'to_currency')::TEXT as to_curr,
            (rate_obj->>'rate')::DECIMAL(10,6) as rate_val
        FROM jsonb_array_elements(rates) as rate_obj
    LOOP
        -- Insert or update the rate
        INSERT INTO public.exchange_rates (
            from_currency, 
            to_currency, 
            rate, 
            rate_date, 
            source, 
            organization_id
        )
        VALUES (
            rate_record.from_curr,
            rate_record.to_curr,
            rate_record.rate_val,
            rate_date,
            source_name,
            org_id
        )
        ON CONFLICT (from_currency, to_currency, rate_date, organization_id) 
        DO UPDATE SET 
            rate = EXCLUDED.rate,
            source = EXCLUDED.source,
            updated_at = NOW();
        
        inserted_count := inserted_count + 1;
    END LOOP;
    
    RETURN inserted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to seed default exchange rates (for demo purposes)
CREATE OR REPLACE FUNCTION public.seed_default_exchange_rates()
RETURNS INTEGER AS $$
DECLARE
    rates_inserted INTEGER;
BEGIN
    -- Insert some default rates (these should be updated with real data)
    INSERT INTO public.exchange_rates (from_currency, to_currency, rate, rate_date, source) VALUES
    -- GEL to other currencies (as of example date)
    ('GEL', 'USD', 0.37, CURRENT_DATE, 'manual'),
    ('GEL', 'EUR', 0.34, CURRENT_DATE, 'manual'),
    ('GEL', 'GBP', 0.29, CURRENT_DATE, 'manual'),
    ('GEL', 'CHF', 0.33, CURRENT_DATE, 'manual'),
    ('GEL', 'RUB', 34.50, CURRENT_DATE, 'manual'),
    ('GEL', 'TRY', 10.80, CURRENT_DATE, 'manual'),
    
    -- USD to other currencies
    ('USD', 'EUR', 0.92, CURRENT_DATE, 'manual'),
    ('USD', 'GBP', 0.79, CURRENT_DATE, 'manual'),
    ('USD', 'CHF', 0.89, CURRENT_DATE, 'manual'),
    ('USD', 'RUB', 93.50, CURRENT_DATE, 'manual'),
    ('USD', 'TRY', 29.20, CURRENT_DATE, 'manual'),
    
    -- EUR to other currencies  
    ('EUR', 'GBP', 0.86, CURRENT_DATE, 'manual'),
    ('EUR', 'CHF', 0.97, CURRENT_DATE, 'manual'),
    ('EUR', 'RUB', 101.80, CURRENT_DATE, 'manual'),
    ('EUR', 'TRY', 31.75, CURRENT_DATE, 'manual')
    
    ON CONFLICT (from_currency, to_currency, rate_date, organization_id) DO NOTHING;
    
    GET DIAGNOSTICS rates_inserted = ROW_COUNT;
    RETURN rates_inserted;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create RLS policies
CREATE POLICY exchange_rates_organization_policy ON public.exchange_rates
    USING (
        organization_id IS NULL OR
        organization_id IN (
            SELECT organization_id FROM public.user_organizations 
            WHERE user_id = auth.uid()
        )
    );

CREATE POLICY exchange_rates_insert_policy ON public.exchange_rates
    FOR INSERT
    WITH CHECK (
        organization_id IS NULL OR
        organization_id IN (
            SELECT organization_id FROM public.user_organizations 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'accountant')
        )
    );

CREATE POLICY exchange_rates_update_policy ON public.exchange_rates
    FOR UPDATE
    USING (
        organization_id IS NULL OR
        organization_id IN (
            SELECT organization_id FROM public.user_organizations 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'accountant')
        )
    );

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON public.exchange_rates TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_exchange_rate TO authenticated;
GRANT EXECUTE ON FUNCTION public.convert_currency TO authenticated;
GRANT EXECUTE ON FUNCTION public.insert_exchange_rates TO authenticated;
GRANT EXECUTE ON FUNCTION public.seed_default_exchange_rates TO authenticated;

-- Add comments for documentation
COMMENT ON TABLE public.exchange_rates IS 'Historical exchange rates for multi-currency support';
COMMENT ON COLUMN public.exchange_rates.source IS 'Source of exchange rate data (manual, nbg, ecb, etc.)';
COMMENT ON COLUMN public.exchange_rates.organization_id IS 'Organization-specific rates (NULL for global rates)';
COMMENT ON FUNCTION public.get_exchange_rate IS 'Gets latest exchange rate for currency pair on specific date';
COMMENT ON FUNCTION public.convert_currency IS 'Converts amount from one currency to another';
COMMENT ON FUNCTION public.insert_exchange_rates IS 'Bulk insert exchange rates from JSONB array';
COMMENT ON FUNCTION public.seed_default_exchange_rates IS 'Seeds default exchange rates for demo purposes';