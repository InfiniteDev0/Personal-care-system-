-- The contact form and newsletter were planned but never built, so their two tables were always empty.
-- schema.sql no longer creates them; this removes them from a database made before that change.
DROP TABLE IF EXISTS contact_messages, newsletter_subscribers;
