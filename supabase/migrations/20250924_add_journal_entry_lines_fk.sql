-- migration: add foreign key for journal_entry_lines.journal_entry_id → journal_entries.id
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: [data-reliability, clarity-over-complexity]
-- @standards: [migration-version-control]
-- @last-updated: 2025-09-24

ALTER TABLE public.journal_entry_lines
ADD CONSTRAINT journal_entry_lines_journal_entry_id_fkey
FOREIGN KEY (journal_entry_id)
REFERENCES public.journal_entries(id)
ON DELETE CASCADE;
