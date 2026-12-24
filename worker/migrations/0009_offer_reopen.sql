ALTER TABLE intakes
  ADD COLUMN ai_tools_used TEXT NOT NULL DEFAULT '';

ALTER TABLE intakes
  ADD COLUMN referral_source TEXT NOT NULL DEFAULT 'other';
