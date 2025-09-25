-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["security-access-control", "data-reliability"]
-- @standards: ["query-optimization", "comprehensive-error-handling"]
-- @last-updated: 2025-09-21

-- Migration: Create user sessions and AI context tables
-- Tracks user sessions, AI interactions, and maintains conversation context
-- Required for AI assistant functionality and user experience personalization

-- =====================================
-- USER SESSIONS TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS public.user_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    
    -- Session identification
    session_token TEXT NOT NULL UNIQUE CHECK (length(session_token) >= 10),
    device_id TEXT CHECK (device_id IS NULL OR length(device_id) <= 255),
    user_agent TEXT,
    ip_address INET,
    
    -- Session timing
    started_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    last_activity_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    
    -- Session metadata
    session_type TEXT DEFAULT 'web' CHECK (session_type IN (
        'web', 'mobile', 'api', 'desktop'
    )),
    session_status TEXT DEFAULT 'active' CHECK (session_status IN (
        'active', 'expired', 'terminated', 'invalidated'
    )),
    
    -- Activity tracking
    page_views INTEGER DEFAULT 0 CHECK (page_views >= 0),
    ai_interactions INTEGER DEFAULT 0 CHECK (ai_interactions >= 0),
    last_page_visited TEXT,
    last_action TEXT,
    
    -- Geographic and device info
    country_code CHAR(2),
    timezone TEXT,
    language_preference TEXT DEFAULT 'en' CHECK (language_preference IN ('en', 'ka')),
    
    -- Security flags
    is_authenticated BOOLEAN DEFAULT true NOT NULL,
    two_factor_verified BOOLEAN DEFAULT false NOT NULL,
    security_events JSONB DEFAULT '[]' NOT NULL,
    
    -- Custom data
    session_data JSONB DEFAULT '{}' NOT NULL,
    preferences JSONB DEFAULT '{}' NOT NULL,
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Business constraints
    CONSTRAINT user_sessions_timing_valid CHECK (started_at <= last_activity_at),
    CONSTRAINT user_sessions_expires_valid CHECK (expires_at > started_at),
    CONSTRAINT user_sessions_end_valid CHECK (ended_at IS NULL OR ended_at >= started_at)
);

-- =====================================
-- AI CONVERSATIONS TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS public.ai_conversations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id UUID REFERENCES public.user_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    
    -- Conversation identification
    conversation_title TEXT,
    conversation_title_ka TEXT,
    thread_id TEXT UNIQUE, -- External AI service thread ID
    
    -- Conversation metadata
    started_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    last_message_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    ended_at TIMESTAMPTZ,
    
    -- Conversation status
    status TEXT DEFAULT 'active' CHECK (status IN (
        'active', 'paused', 'completed', 'archived'
    )),
    conversation_type TEXT DEFAULT 'general' CHECK (conversation_type IN (
        'general', 'accounting_help', 'report_generation', 'data_analysis',
        'transaction_entry', 'reconciliation', 'troubleshooting'
    )),
    
    -- Message statistics
    message_count INTEGER DEFAULT 0 CHECK (message_count >= 0),
    user_message_count INTEGER DEFAULT 0 CHECK (user_message_count >= 0),
    ai_message_count INTEGER DEFAULT 0 CHECK (ai_message_count >= 0),
    
    -- Context and memory
    context_summary TEXT,
    key_entities JSONB DEFAULT '[]' NOT NULL, -- Important entities mentioned
    conversation_tags TEXT[],
    
    -- Quality metrics
    user_satisfaction_rating INTEGER CHECK (user_satisfaction_rating IS NULL OR user_satisfaction_rating BETWEEN 1 AND 5),
    feedback_text TEXT,
    was_helpful BOOLEAN,
    
    -- System metadata
    ai_model_version TEXT,
    conversation_config JSONB DEFAULT '{}' NOT NULL,
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- =====================================
-- AI MESSAGES TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS public.ai_messages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
    
    -- Message identification
    message_order INTEGER NOT NULL CHECK (message_order > 0),
    message_id TEXT, -- External AI service message ID
    
    -- Message content
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system', 'function')),
    content TEXT NOT NULL,
    content_type TEXT DEFAULT 'text' CHECK (content_type IN (
        'text', 'markdown', 'code', 'json', 'error'
    )),
    
    -- Message metadata
    timestamp TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    token_count INTEGER CHECK (token_count IS NULL OR token_count >= 0),
    processing_time_ms INTEGER CHECK (processing_time_ms IS NULL OR processing_time_ms >= 0),
    
    -- Function calling (for AI tools)
    function_calls JSONB DEFAULT '[]' NOT NULL,
    function_results JSONB DEFAULT '[]' NOT NULL,
    tool_usage_summary JSONB DEFAULT '{}' NOT NULL,
    
    -- Context and references
    references_entities JSONB DEFAULT '[]' NOT NULL, -- Referenced data entities
    mentions_accounts TEXT[], -- Account IDs mentioned
    mentions_transactions TEXT[], -- Transaction IDs mentioned
    context_used JSONB DEFAULT '{}' NOT NULL,
    
    -- Quality and feedback
    was_accurate BOOLEAN,
    user_feedback TEXT,
    confidence_score DECIMAL(3,2) CHECK (confidence_score IS NULL OR confidence_score BETWEEN 0 AND 1),
    
    -- Error handling
    error_occurred BOOLEAN DEFAULT false NOT NULL,
    error_message TEXT,
    retry_count INTEGER DEFAULT 0 CHECK (retry_count >= 0),
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Business constraints
    CONSTRAINT ai_messages_order_unique UNIQUE (conversation_id, message_order)
);

-- =====================================
-- CONTEXT MEMORY TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS public.context_memory (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
    
    -- Memory identification
    memory_key TEXT NOT NULL CHECK (length(memory_key) >= 1 AND length(memory_key) <= 255),
    memory_type TEXT NOT NULL CHECK (memory_type IN (
        'user_preference', 'workflow_pattern', 'frequent_task', 'context_fact',
        'entity_relationship', 'business_rule', 'historical_pattern'
    )),
    
    -- Memory content
    content JSONB NOT NULL,
    summary TEXT,
    
    -- Memory metadata
    importance_score DECIMAL(3,2) DEFAULT 0.5 CHECK (importance_score BETWEEN 0 AND 1),
    access_frequency INTEGER DEFAULT 0 CHECK (access_frequency >= 0),
    last_accessed_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Lifecycle management
    expires_at TIMESTAMPTZ,
    is_persistent BOOLEAN DEFAULT false NOT NULL,
    auto_decay BOOLEAN DEFAULT true NOT NULL,
    
    -- Context associations
    associated_entities JSONB DEFAULT '[]' NOT NULL,
    tags TEXT[],
    source_type TEXT DEFAULT 'conversation' CHECK (source_type IN (
        'conversation', 'user_action', 'system_observation', 'explicit_setting'
    )),
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Business constraints
    CONSTRAINT context_memory_key_user_unique UNIQUE (memory_key, user_id, organization_id)
);

-- Enable Row Level Security (policies defined in migration 014_create_rls_policies.sql)
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.context_memory ENABLE ROW LEVEL SECURITY;

-- =====================================
-- INDEXES
-- =====================================

-- User Sessions indexes
CREATE INDEX IF NOT EXISTS user_sessions_user_id_idx ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS user_sessions_organization_id_idx ON public.user_sessions(organization_id);
CREATE INDEX IF NOT EXISTS user_sessions_token_idx ON public.user_sessions(session_token);
CREATE INDEX IF NOT EXISTS user_sessions_activity_idx ON public.user_sessions(last_activity_at);
CREATE INDEX IF NOT EXISTS user_sessions_status_idx ON public.user_sessions(session_status);
CREATE INDEX IF NOT EXISTS user_sessions_expires_idx ON public.user_sessions(expires_at);
CREATE INDEX IF NOT EXISTS user_sessions_device_idx ON public.user_sessions(device_id) WHERE device_id IS NOT NULL;

-- AI Conversations indexes
CREATE INDEX IF NOT EXISTS ai_conversations_session_id_idx ON public.ai_conversations(session_id);
CREATE INDEX IF NOT EXISTS ai_conversations_user_id_idx ON public.ai_conversations(user_id);
CREATE INDEX IF NOT EXISTS ai_conversations_organization_id_idx ON public.ai_conversations(organization_id);
CREATE INDEX IF NOT EXISTS ai_conversations_thread_id_idx ON public.ai_conversations(thread_id);
CREATE INDEX IF NOT EXISTS ai_conversations_last_message_idx ON public.ai_conversations(last_message_at);
CREATE INDEX IF NOT EXISTS ai_conversations_status_idx ON public.ai_conversations(status);
CREATE INDEX IF NOT EXISTS ai_conversations_type_idx ON public.ai_conversations(conversation_type);
CREATE INDEX IF NOT EXISTS ai_conversations_tags_idx ON public.ai_conversations USING GIN(conversation_tags) WHERE conversation_tags IS NOT NULL;

-- AI Messages indexes
CREATE INDEX IF NOT EXISTS ai_messages_conversation_id_idx ON public.ai_messages(conversation_id);
CREATE INDEX IF NOT EXISTS ai_messages_order_idx ON public.ai_messages(conversation_id, message_order);
CREATE INDEX IF NOT EXISTS ai_messages_timestamp_idx ON public.ai_messages(timestamp);
CREATE INDEX IF NOT EXISTS ai_messages_role_idx ON public.ai_messages(role);
CREATE INDEX IF NOT EXISTS ai_messages_mentions_accounts_idx ON public.ai_messages USING GIN(mentions_accounts) WHERE mentions_accounts IS NOT NULL;
CREATE INDEX IF NOT EXISTS ai_messages_mentions_transactions_idx ON public.ai_messages USING GIN(mentions_transactions) WHERE mentions_transactions IS NOT NULL;

-- Context Memory indexes
CREATE INDEX IF NOT EXISTS context_memory_user_id_idx ON public.context_memory(user_id);
CREATE INDEX IF NOT EXISTS context_memory_organization_id_idx ON public.context_memory(organization_id);
CREATE INDEX IF NOT EXISTS context_memory_conversation_id_idx ON public.context_memory(conversation_id);
CREATE INDEX IF NOT EXISTS context_memory_key_idx ON public.context_memory(memory_key);
CREATE INDEX IF NOT EXISTS context_memory_type_idx ON public.context_memory(memory_type);
CREATE INDEX IF NOT EXISTS context_memory_importance_idx ON public.context_memory(importance_score);
CREATE INDEX IF NOT EXISTS context_memory_accessed_idx ON public.context_memory(last_accessed_at);
CREATE INDEX IF NOT EXISTS context_memory_expires_idx ON public.context_memory(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS context_memory_tags_idx ON public.context_memory USING GIN(tags) WHERE tags IS NOT NULL;

-- =====================================
-- TRIGGERS
-- =====================================

-- Triggers to automatically update updated_at and last_activity_at
CREATE TRIGGER update_user_sessions_updated_at
    BEFORE UPDATE ON public.user_sessions
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_ai_conversations_updated_at
    BEFORE UPDATE ON public.ai_conversations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_ai_messages_updated_at
    BEFORE UPDATE ON public.ai_messages
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_context_memory_updated_at
    BEFORE UPDATE ON public.context_memory
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger to update session activity when AI messages are added
CREATE OR REPLACE FUNCTION public.update_session_activity()
RETURNS TRIGGER AS $$
BEGIN
    -- Update last_activity_at in user_sessions
    UPDATE public.user_sessions
    SET last_activity_at = NOW(),
        ai_interactions = ai_interactions + 1
    FROM public.ai_conversations
    WHERE ai_conversations.id = NEW.conversation_id
    AND user_sessions.id = ai_conversations.session_id;
    
    -- Update conversation stats
    UPDATE public.ai_conversations
    SET last_message_at = NOW(),
        message_count = message_count + 1,
        user_message_count = CASE WHEN NEW.role = 'user' THEN user_message_count + 1 ELSE user_message_count END,
        ai_message_count = CASE WHEN NEW.role = 'assistant' THEN ai_message_count + 1 ELSE ai_message_count END
    WHERE id = NEW.conversation_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_session_activity_on_message
    AFTER INSERT ON public.ai_messages
    FOR EACH ROW EXECUTE FUNCTION public.update_session_activity();

-- =====================================
-- FUNCTIONS
-- =====================================

-- Function to create or update user session
CREATE OR REPLACE FUNCTION public.upsert_user_session(
    p_user_id UUID,
    p_session_token TEXT,
    p_organization_id UUID DEFAULT NULL,
    p_device_id TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL,
    p_ip_address INET DEFAULT NULL,
    p_session_type TEXT DEFAULT 'web',
    p_expires_hours INTEGER DEFAULT 24
)
RETURNS UUID AS $$
DECLARE
    session_id UUID;
    expires_at TIMESTAMPTZ;
BEGIN
    expires_at := NOW() + (p_expires_hours || ' hours')::INTERVAL;
    
    -- Try to update existing session
    UPDATE public.user_sessions
    SET last_activity_at = NOW(),
        expires_at = expires_at,
        organization_id = COALESCE(p_organization_id, organization_id),
        session_status = 'active'
    WHERE session_token = p_session_token
    AND user_id = p_user_id
    RETURNING id INTO session_id;
    
    -- If no existing session, create new one
    IF session_id IS NULL THEN
        INSERT INTO public.user_sessions (
            user_id, session_token, organization_id, device_id,
            user_agent, ip_address, session_type, expires_at
        ) VALUES (
            p_user_id, p_session_token, p_organization_id, p_device_id,
            p_user_agent, p_ip_address, p_session_type, expires_at
        ) RETURNING id INTO session_id;
    END IF;
    
    RETURN session_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to start AI conversation
CREATE OR REPLACE FUNCTION public.start_ai_conversation(
    p_session_id UUID,
    p_user_id UUID,
    p_organization_id UUID DEFAULT NULL,
    p_conversation_type TEXT DEFAULT 'general',
    p_title TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    conversation_id UUID;
BEGIN
    INSERT INTO public.ai_conversations (
        session_id, user_id, organization_id,
        conversation_type, conversation_title
    ) VALUES (
        p_session_id, p_user_id, p_organization_id,
        p_conversation_type, p_title
    ) RETURNING id INTO conversation_id;
    
    RETURN conversation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to add AI message
CREATE OR REPLACE FUNCTION public.add_ai_message(
    p_conversation_id UUID,
    p_role TEXT,
    p_content TEXT,
    p_content_type TEXT DEFAULT 'text',
    p_function_calls JSONB DEFAULT '[]',
    p_function_results JSONB DEFAULT '[]',
    p_token_count INTEGER DEFAULT NULL,
    p_processing_time_ms INTEGER DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    message_id UUID;
    next_order INTEGER;
BEGIN
    -- Get next message order
    SELECT COALESCE(MAX(message_order), 0) + 1
    INTO next_order
    FROM public.ai_messages
    WHERE conversation_id = p_conversation_id;
    
    INSERT INTO public.ai_messages (
        conversation_id, message_order, role, content, content_type,
        function_calls, function_results, token_count, processing_time_ms
    ) VALUES (
        p_conversation_id, next_order, p_role, p_content, p_content_type,
        p_function_calls, p_function_results, p_token_count, p_processing_time_ms
    ) RETURNING id INTO message_id;
    
    RETURN message_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to store context memory
CREATE OR REPLACE FUNCTION public.store_context_memory(
    p_user_id UUID,
    p_organization_id UUID,
    p_conversation_id UUID DEFAULT NULL,
    p_memory_key TEXT,
    p_memory_type TEXT,
    p_content JSONB,
    p_summary TEXT DEFAULT NULL,
    p_importance_score DECIMAL DEFAULT 0.5,
    p_expires_at TIMESTAMPTZ DEFAULT NULL,
    p_is_persistent BOOLEAN DEFAULT false
)
RETURNS UUID AS $$
DECLARE
    memory_id UUID;
BEGIN
    INSERT INTO public.context_memory (
        user_id, organization_id, conversation_id, memory_key, memory_type,
        content, summary, importance_score, expires_at, is_persistent
    ) VALUES (
        p_user_id, p_organization_id, p_conversation_id, p_memory_key, p_memory_type,
        p_content, p_summary, p_importance_score, p_expires_at, p_is_persistent
    )
    ON CONFLICT (memory_key, user_id, organization_id)
    DO UPDATE SET
        content = EXCLUDED.content,
        summary = EXCLUDED.summary,
        importance_score = EXCLUDED.importance_score,
        access_frequency = context_memory.access_frequency + 1,
        last_accessed_at = NOW(),
        updated_at = NOW()
    RETURNING id INTO memory_id;
    
    RETURN memory_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to retrieve context memory
CREATE OR REPLACE FUNCTION public.get_context_memory(
    p_user_id UUID,
    p_organization_id UUID DEFAULT NULL,
    p_memory_types TEXT[] DEFAULT NULL,
    p_limit INTEGER DEFAULT 50
)
RETURNS TABLE (
    memory_key TEXT,
    memory_type TEXT,
    content JSONB,
    summary TEXT,
    importance_score DECIMAL,
    last_accessed_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT cm.memory_key, cm.memory_type, cm.content, cm.summary, 
           cm.importance_score, cm.last_accessed_at
    FROM public.context_memory cm
    WHERE cm.user_id = p_user_id
    AND (p_organization_id IS NULL OR cm.organization_id = p_organization_id)
    AND (p_memory_types IS NULL OR cm.memory_type = ANY(p_memory_types))
    AND (cm.expires_at IS NULL OR cm.expires_at > NOW())
    ORDER BY cm.importance_score DESC, cm.last_accessed_at DESC
    LIMIT p_limit;
    
    -- Update access frequency and timestamp for returned memories
    UPDATE public.context_memory
    SET access_frequency = access_frequency + 1,
        last_accessed_at = NOW()
    WHERE user_id = p_user_id
    AND (p_organization_id IS NULL OR organization_id = p_organization_id)
    AND (p_memory_types IS NULL OR memory_type = ANY(p_memory_types))
    AND (expires_at IS NULL OR expires_at > NOW());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to clean up expired sessions and memory
CREATE OR REPLACE FUNCTION public.cleanup_expired_data()
RETURNS INTEGER AS $$
DECLARE
    cleaned_count INTEGER := 0;
BEGIN
    -- Mark expired sessions
    UPDATE public.user_sessions
    SET session_status = 'expired'
    WHERE expires_at < NOW()
    AND session_status = 'active';
    
    GET DIAGNOSTICS cleaned_count = ROW_COUNT;
    
    -- Delete old expired sessions (older than 30 days)
    DELETE FROM public.user_sessions
    WHERE session_status = 'expired'
    AND expires_at < NOW() - INTERVAL '30 days';
    
    -- Delete expired context memory
    DELETE FROM public.context_memory
    WHERE expires_at IS NOT NULL
    AND expires_at < NOW()
    AND is_persistent = false;
    
    RETURN cleaned_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================
-- PERMISSIONS
-- =====================================

GRANT SELECT, INSERT, UPDATE ON public.user_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.ai_conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.ai_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.context_memory TO authenticated;

GRANT EXECUTE ON FUNCTION public.upsert_user_session TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_ai_conversation TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_ai_message TO authenticated;
GRANT EXECUTE ON FUNCTION public.store_context_memory TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_context_memory TO authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_data TO authenticated;

-- =====================================
-- COMMENTS
-- =====================================

COMMENT ON TABLE public.user_sessions IS 'Tracks user sessions with activity monitoring and security features';
COMMENT ON TABLE public.ai_conversations IS 'Manages AI assistant conversations with context and quality tracking';
COMMENT ON TABLE public.ai_messages IS 'Stores individual messages in AI conversations with tool usage tracking';
COMMENT ON TABLE public.context_memory IS 'Maintains user-specific context memory for AI assistant personalization';

COMMENT ON FUNCTION public.upsert_user_session IS 'Creates or updates user session with automatic expiration management';
COMMENT ON FUNCTION public.start_ai_conversation IS 'Initiates new AI conversation linked to user session';
COMMENT ON FUNCTION public.add_ai_message IS 'Adds message to AI conversation with automatic ordering';
COMMENT ON FUNCTION public.store_context_memory IS 'Stores context memory with conflict resolution and access tracking';
COMMENT ON FUNCTION public.get_context_memory IS 'Retrieves relevant context memory for AI assistant with usage tracking';
COMMENT ON FUNCTION public.cleanup_expired_data IS 'Cleans up expired sessions and context memory data';