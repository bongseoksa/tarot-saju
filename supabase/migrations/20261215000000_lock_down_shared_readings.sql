-- Shared readings can hold private worries, so the public key may no longer list the table.
-- Apply after the new web app is live: the old app reads the table directly.

DROP POLICY "anyone can read" ON shared_readings;

-- Insert stays open, but only for the content columns (created_at and expires_at keep their defaults).
REVOKE ALL ON shared_readings FROM anon, authenticated;
GRANT INSERT (id, theme_id, theme_title, cards, interpretation, summary) ON shared_readings TO anon, authenticated;

-- NOT VALID: existing rows are not checked, so this cannot fail on old data.
ALTER TABLE shared_readings
  ADD CONSTRAINT shared_readings_size CHECK (
    char_length(theme_id) <= 50
    AND char_length(theme_title) <= 50
    AND char_length(interpretation) <= 4000
    AND char_length(summary) <= 300
  ) NOT VALID,
  ADD CONSTRAINT shared_readings_cards CHECK (
    CASE WHEN jsonb_typeof(cards) = 'array' THEN jsonb_array_length(cards) = 3 ELSE false END
    AND pg_column_size(cards) <= 1000
  ) NOT VALID;

-- One reading, only with its id, only before it expires.
CREATE FUNCTION get_shared_reading(share_id uuid)
RETURNS TABLE (id uuid, theme_id text, theme_title text, cards jsonb, interpretation text, summary text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT r.id, r.theme_id, r.theme_title, r.cards, r.interpretation, r.summary
  FROM public.shared_readings r
  WHERE r.id = share_id AND r.expires_at > now();
$$;
REVOKE ALL ON FUNCTION get_shared_reading(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_shared_reading(uuid) TO anon, authenticated;

-- Expired rows are deleted whenever a new reading is shared (no pg_cron needed).
CREATE FUNCTION delete_expired_shared_readings() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.shared_readings WHERE expires_at < now();
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION delete_expired_shared_readings() FROM PUBLIC;
CREATE TRIGGER purge_expired_shared_readings
  AFTER INSERT ON shared_readings
  FOR EACH STATEMENT EXECUTE FUNCTION delete_expired_shared_readings();
