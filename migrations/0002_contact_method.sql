-- Preferred way to reach the buyer. Email is always collected; the handle is for the other methods.
ALTER TABLE requests ADD COLUMN contact_method TEXT NOT NULL DEFAULT 'email';
ALTER TABLE requests ADD COLUMN contact_handle TEXT;
