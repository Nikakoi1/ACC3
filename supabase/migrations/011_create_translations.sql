-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["data-reliability", "clarity-over-complexity", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling"]
-- @last-updated: 2025-09-21

-- Migration: Create translations table
-- Dynamic translation system for Georgian/English multilingual support
-- Required for internationalization and localization features

-- =====================================
-- TRANSLATIONS TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS public.translations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    -- Translation key and context
    term_key TEXT NOT NULL CHECK (length(term_key) >= 1 AND length(term_key) <= 255),
    context TEXT CHECK (context IS NULL OR length(context) <= 100),
    
    -- Translation texts
    english_text TEXT NOT NULL CHECK (length(english_text) >= 1),
    georgian_text TEXT CHECK (georgian_text IS NULL OR length(georgian_text) >= 1),
    
    -- Metadata
    description TEXT CHECK (description IS NULL OR length(description) <= 500),
    category TEXT DEFAULT 'general' CHECK (category IN (
        'general', 'accounting', 'navigation', 'forms', 'reports', 
        'errors', 'buttons', 'labels', 'messages', 'help'
    )),
    
    -- Usage tracking
    usage_count INTEGER DEFAULT 0 CHECK (usage_count >= 0),
    last_used_at TIMESTAMPTZ,
    
    -- Translation status
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'pending', 'deprecated', 'archived')),
    is_system_term BOOLEAN DEFAULT false NOT NULL,
    requires_translation BOOLEAN DEFAULT true NOT NULL,
    
    -- Version control
    version INTEGER DEFAULT 1 NOT NULL CHECK (version > 0),
    previous_version_id UUID REFERENCES public.translations(id) ON DELETE SET NULL,
    
    -- Additional metadata
    tags TEXT[], -- Array of tags for categorization
    custom_data JSONB DEFAULT '{}' NOT NULL,
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Business constraints
    CONSTRAINT translations_key_context_org_unique UNIQUE (term_key, context, organization_id),
    CONSTRAINT translations_georgian_required CHECK (
        NOT requires_translation OR georgian_text IS NOT NULL
    )
);

-- Enable Row Level Security (policies defined in migration 014_create_rls_policies.sql)
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;

-- =====================================
-- INDEXES
-- =====================================

CREATE INDEX IF NOT EXISTS translations_organization_id_idx ON public.translations(organization_id);
CREATE INDEX IF NOT EXISTS translations_term_key_idx ON public.translations(term_key);
CREATE INDEX IF NOT EXISTS translations_context_idx ON public.translations(context) WHERE context IS NOT NULL;
CREATE INDEX IF NOT EXISTS translations_category_idx ON public.translations(category);
CREATE INDEX IF NOT EXISTS translations_status_idx ON public.translations(status);
CREATE INDEX IF NOT EXISTS translations_system_idx ON public.translations(is_system_term) WHERE is_system_term = true;
CREATE INDEX IF NOT EXISTS translations_requires_translation_idx ON public.translations(requires_translation) WHERE requires_translation = true;
CREATE INDEX IF NOT EXISTS translations_usage_count_idx ON public.translations(usage_count DESC);
CREATE INDEX IF NOT EXISTS translations_tags_idx ON public.translations USING GIN(tags) WHERE tags IS NOT NULL;

-- Full-text search indexes
CREATE INDEX IF NOT EXISTS translations_english_text_fts_idx ON public.translations USING GIN(to_tsvector('english', english_text));
CREATE INDEX IF NOT EXISTS translations_georgian_text_fts_idx ON public.translations USING GIN(to_tsvector('simple', georgian_text)) WHERE georgian_text IS NOT NULL;

-- =====================================
-- TRIGGERS
-- =====================================

-- Trigger to automatically update updated_at
CREATE TRIGGER update_translations_updated_at
    BEFORE UPDATE ON public.translations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger to track usage
CREATE OR REPLACE FUNCTION public.track_translation_usage()
RETURNS TRIGGER AS $$
BEGIN
    -- This trigger would be called by application when a translation is used
    -- For now, it's just a placeholder for the structure
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================
-- FUNCTIONS
-- =====================================

-- Function to get translation by key and language
CREATE OR REPLACE FUNCTION public.get_translation(
    p_organization_id UUID,
    p_term_key TEXT,
    p_language TEXT DEFAULT 'en',
    p_context TEXT DEFAULT NULL
)
RETURNS TEXT AS $$
DECLARE
    translation_text TEXT;
BEGIN
    -- Get translation based on language preference
    SELECT 
        CASE 
            WHEN p_language = 'ka' AND georgian_text IS NOT NULL THEN georgian_text
            ELSE english_text
        END
    INTO translation_text
    FROM public.translations
    WHERE organization_id = p_organization_id
    AND term_key = p_term_key
    AND (context = p_context OR (context IS NULL AND p_context IS NULL))
    AND status = 'active';
    
    -- If not found, return the key itself as fallback
    RETURN COALESCE(translation_text, p_term_key);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to add or update translation
CREATE OR REPLACE FUNCTION public.upsert_translation(
    p_organization_id UUID,
    p_term_key TEXT,
    p_english_text TEXT,
    p_georgian_text TEXT DEFAULT NULL,
    p_context TEXT DEFAULT NULL,
    p_category TEXT DEFAULT 'general',
    p_description TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    translation_id UUID;
    existing_record RECORD;
BEGIN
    -- Check if translation already exists
    SELECT id, version
    INTO existing_record
    FROM public.translations
    WHERE organization_id = p_organization_id
    AND term_key = p_term_key
    AND (context = p_context OR (context IS NULL AND p_context IS NULL));
    
    IF FOUND THEN
        -- Update existing translation
        UPDATE public.translations
        SET
            english_text = p_english_text,
            georgian_text = p_georgian_text,
            category = p_category,
            description = p_description,
            version = existing_record.version + 1,
            updated_by = auth.uid(),
            updated_at = NOW()
        WHERE id = existing_record.id
        RETURNING id INTO translation_id;
    ELSE
        -- Insert new translation
        INSERT INTO public.translations (
            organization_id,
            term_key,
            english_text,
            georgian_text,
            context,
            category,
            description,
            created_by
        ) VALUES (
            p_organization_id,
            p_term_key,
            p_english_text,
            p_georgian_text,
            p_context,
            p_category,
            p_description,
            auth.uid()
        ) RETURNING id INTO translation_id;
    END IF;
    
    RETURN translation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to bulk import translations
CREATE OR REPLACE FUNCTION public.import_translations(
    p_organization_id UUID,
    p_translations JSONB
)
RETURNS INTEGER AS $$
DECLARE
    translation_item JSONB;
    imported_count INTEGER := 0;
BEGIN
    -- Loop through provided translations
    FOR translation_item IN SELECT * FROM jsonb_array_elements(p_translations)
    LOOP
        PERFORM public.upsert_translation(
            p_organization_id,
            translation_item->>'term_key',
            translation_item->>'english_text',
            translation_item->>'georgian_text',
            translation_item->>'context',
            COALESCE(translation_item->>'category', 'general'),
            translation_item->>'description'
        );
        
        imported_count := imported_count + 1;
    END LOOP;
    
    RETURN imported_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to export translations
CREATE OR REPLACE FUNCTION public.export_translations(
    p_organization_id UUID,
    p_category TEXT DEFAULT NULL,
    p_include_system BOOLEAN DEFAULT true
)
RETURNS JSONB AS $$
DECLARE
    translations_json JSONB;
BEGIN
    SELECT jsonb_agg(
        jsonb_build_object(
            'term_key', term_key,
            'context', context,
            'english_text', english_text,
            'georgian_text', georgian_text,
            'category', category,
            'description', description,
            'is_system_term', is_system_term,
            'version', version,
            'updated_at', updated_at
        )
    )
    INTO translations_json
    FROM public.translations
    WHERE organization_id = p_organization_id
    AND status = 'active'
    AND (p_category IS NULL OR category = p_category)
    AND (p_include_system OR NOT is_system_term)
    ORDER BY category, term_key;
    
    RETURN COALESCE(translations_json, '[]'::jsonb);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to find missing translations
CREATE OR REPLACE FUNCTION public.find_missing_translations(
    p_organization_id UUID
)
RETURNS TABLE (
    term_key TEXT,
    context TEXT,
    english_text TEXT,
    category TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        t.term_key,
        t.context,
        t.english_text,
        t.category
    FROM public.translations t
    WHERE t.organization_id = p_organization_id
    AND t.status = 'active'
    AND t.requires_translation = true
    AND (t.georgian_text IS NULL OR length(trim(t.georgian_text)) = 0)
    ORDER BY t.category, t.term_key;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to search translations
CREATE OR REPLACE FUNCTION public.search_translations(
    p_organization_id UUID,
    p_search_text TEXT,
    p_language TEXT DEFAULT 'en',
    p_limit INTEGER DEFAULT 50
)
RETURNS TABLE (
    id UUID,
    term_key TEXT,
    context TEXT,
    english_text TEXT,
    georgian_text TEXT,
    category TEXT,
    rank REAL
) AS $$
BEGIN
    IF p_language = 'ka' THEN
        RETURN QUERY
        SELECT 
            t.id,
            t.term_key,
            t.context,
            t.english_text,
            t.georgian_text,
            t.category,
            ts_rank(to_tsvector('simple', COALESCE(t.georgian_text, '')), plainto_tsquery('simple', p_search_text)) as rank
        FROM public.translations t
        WHERE t.organization_id = p_organization_id
        AND t.status = 'active'
        AND t.georgian_text IS NOT NULL
        AND to_tsvector('simple', t.georgian_text) @@ plainto_tsquery('simple', p_search_text)
        ORDER BY rank DESC, t.term_key
        LIMIT p_limit;
    ELSE
        RETURN QUERY
        SELECT 
            t.id,
            t.term_key,
            t.context,
            t.english_text,
            t.georgian_text,
            t.category,
            ts_rank(to_tsvector('english', t.english_text), plainto_tsquery('english', p_search_text)) as rank
        FROM public.translations t
        WHERE t.organization_id = p_organization_id
        AND t.status = 'active'
        AND to_tsvector('english', t.english_text) @@ plainto_tsquery('english', p_search_text)
        ORDER BY rank DESC, t.term_key
        LIMIT p_limit;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================
-- VIEWS
-- =====================================

-- View for translation statistics
CREATE OR REPLACE VIEW public.translation_stats AS
SELECT 
    organization_id,
    category,
    COUNT(*) as total_terms,
    COUNT(*) FILTER (WHERE georgian_text IS NOT NULL) as translated_terms,
    COUNT(*) FILTER (WHERE georgian_text IS NULL AND requires_translation) as missing_translations,
    COUNT(*) FILTER (WHERE is_system_term) as system_terms,
    AVG(usage_count) as avg_usage_count,
    MAX(updated_at) as last_updated
FROM public.translations
WHERE status = 'active'
GROUP BY organization_id, category
ORDER BY organization_id, category;

-- =====================================
-- DEFAULT TRANSLATIONS
-- =====================================

-- Function to create default system translations
CREATE OR REPLACE FUNCTION public.create_default_translations(
    p_organization_id UUID
)
RETURNS INTEGER AS $$
DECLARE
    default_translations JSONB := '[
        {
            "term_key": "welcome",
            "english_text": "Welcome",
            "georgian_text": "მოგესალმებით",
            "category": "general",
            "description": "General welcome message"
        },
        {
            "term_key": "dashboard",
            "english_text": "Dashboard",
            "georgian_text": "დაშბორდი",
            "category": "navigation",
            "description": "Main dashboard page"
        },
        {
            "term_key": "accounts",
            "english_text": "Accounts",
            "georgian_text": "ანგარიშები",
            "category": "accounting",
            "description": "Chart of accounts"
        },
        {
            "term_key": "journal_entries",
            "english_text": "Journal Entries",
            "georgian_text": "ჟურნალის ჩანაწერები",
            "category": "accounting",
            "description": "Accounting journal entries"
        },
        {
            "term_key": "save",
            "english_text": "Save",
            "georgian_text": "შენახვა",
            "category": "buttons",
            "description": "Save button"
        },
        {
            "term_key": "cancel",
            "english_text": "Cancel",
            "georgian_text": "გაუქმება",
            "category": "buttons",
            "description": "Cancel button"
        },
        {
            "term_key": "delete",
            "english_text": "Delete",
            "georgian_text": "წაშლა",
            "category": "buttons",
            "description": "Delete button"
        },
        {
            "term_key": "edit",
            "english_text": "Edit",
            "georgian_text": "რედაქტირება",
            "category": "buttons",
            "description": "Edit button"
        },
        {
            "term_key": "name",
            "english_text": "Name",
            "georgian_text": "სახელი",
            "category": "labels",
            "description": "Name field label"
        },
        {
            "term_key": "description",
            "english_text": "Description",
            "georgian_text": "აღწერა",
            "category": "labels",
            "description": "Description field label"
        }
    ]';
BEGIN
    -- Mark these as system terms
    RETURN public.import_translations(p_organization_id, default_translations);
    
    -- Update to mark as system terms
    UPDATE public.translations
    SET is_system_term = true
    WHERE organization_id = p_organization_id
    AND term_key IN ('welcome', 'dashboard', 'accounts', 'journal_entries', 'save', 'cancel', 'delete', 'edit', 'name', 'description');
    
    RETURN jsonb_array_length(default_translations);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================
-- PERMISSIONS
-- =====================================

GRANT SELECT, INSERT, UPDATE ON public.translations TO authenticated;
GRANT SELECT ON public.translation_stats TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_translation TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_translation TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_translations TO authenticated;
GRANT EXECUTE ON FUNCTION public.export_translations TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_missing_translations TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_translations TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_default_translations TO authenticated;

-- =====================================
-- COMMENTS
-- =====================================

COMMENT ON TABLE public.translations IS 'Dynamic translation system for Georgian/English multilingual support';
COMMENT ON COLUMN public.translations.term_key IS 'Unique identifier for the translatable term';
COMMENT ON COLUMN public.translations.context IS 'Optional context to disambiguate terms with same key';
COMMENT ON COLUMN public.translations.requires_translation IS 'Whether Georgian translation is required';
COMMENT ON COLUMN public.translations.is_system_term IS 'Whether this is a system-defined term';
COMMENT ON COLUMN public.translations.usage_count IS 'Number of times this translation has been used';
COMMENT ON VIEW public.translation_stats IS 'Statistics about translation coverage by category';
COMMENT ON FUNCTION public.get_translation IS 'Retrieves translation for a term in specified language';
COMMENT ON FUNCTION public.upsert_translation IS 'Adds or updates a translation entry';
COMMENT ON FUNCTION public.import_translations IS 'Bulk import translations from JSON array';