-- Welcome bonus at account creation (2026-12-28). Sign-up is Google only now: Google accounts arrive with a confirmed
-- e-mail, so the 50 credits are written as soon as the account exists instead of waiting for a dashboard page to claim
-- them. A later confirmation (old e-mail accounts) grants them too. Same rule as claim_welcome_bonus (0040): one
-- 'welcome' row per account, confirmed e-mail only; claim_welcome_bonus stays as the fallback and remains idempotent.
-- Rollback: DROP TRIGGER welcome_bonus_on_auth_user ON auth.users; DROP FUNCTION public.grant_welcome_bonus_on_signup();

CREATE OR REPLACE FUNCTION public.grant_welcome_bonus_on_signup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email_confirmed_at IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(NEW.id::text));
  IF NOT EXISTS (SELECT 1 FROM credit_transactions WHERE owner_id = NEW.id AND kind = 'welcome') THEN
    INSERT INTO credit_transactions (owner_id, amount, kind, label) VALUES (NEW.id, 50, 'welcome', 'Bonus de bienvenue');
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never block a sign-in: the dashboard still claims the bonus through claim_welcome_bonus().
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.grant_welcome_bonus_on_signup() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS welcome_bonus_on_auth_user ON auth.users;
CREATE TRIGGER welcome_bonus_on_auth_user
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.grant_welcome_bonus_on_signup();
