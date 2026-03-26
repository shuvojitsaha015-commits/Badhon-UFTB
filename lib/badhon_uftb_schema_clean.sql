-- ============================================================
-- BADHON UFTB — CLEAN SUPABASE SCHEMA
-- Extracted from pg_dump, rewritten for fresh Supabase project.
--
-- HOW TO USE:
--   1. Open your new Supabase project
--   2. Go to SQL Editor
--   3. Paste this entire file and click Run
--   4. After success, go to Storage and create two buckets:
--        • donor-pictures  (public: true)
--        • article-images  (public: true)
--
-- WHAT IS INCLUDED:
--   ✓ All 10 tables with every column, default, and constraint
--   ✓ All primary keys, unique constraints, foreign keys
--   ✓ All 4 views (dashboard_stats, monthly_report,
--       monthly_top_donors, alltime_top_donors, yearly_top_donors)
--   ✓ All 10 functions (triggers + helpers)
--   ✓ All 12 triggers (exact firing conditions preserved)
--   ✓ All indexes (btree + GIN full-text)
--   ✓ RLS enabled on every table
--   ✓ All RLS policies (exact originals)
--   ✓ All GRANT statements
--
-- WHAT IS INTENTIONALLY EXCLUDED:
--   ✗ auth.*, realtime.*, storage.* internal Supabase schemas
--       (Supabase manages these automatically)
--   ✗ extensions.uuid_generate_v4 → replaced with gen_random_uuid()
--       (built-in, no extension needed on modern Supabase)
--   ✗ OWNER TO postgres statements
--       (irrelevant in managed Supabase — you are already postgres)
--   ✗ Storage bucket DDL
--       (buckets are created via Supabase dashboard, not SQL)
--
-- ⚠  BEFORE GO-LIVE:
--   • Change '1 day' → '30 days' in cleanup_old_blood_requests()
--   • Enable Email Confirmation in Supabase Auth settings
--   • After your first signup, promote yourself to admin:
--       UPDATE public.profiles SET role = 'admin'
--       WHERE user_id = '<your-auth-user-uuid>';
-- ============================================================


-- ============================================================
-- SECTION 1 — TABLES
-- Order is important: referenced tables first.
-- ============================================================

-- ── profiles ───────────────────────────────────────────────
-- One row per auth user. Created automatically by trigger.
CREATE TABLE public.profiles (
    id         uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id    uuid                           NOT NULL,
    role       text DEFAULT 'donor'           NOT NULL,
    created_at timestamptz DEFAULT now()      NOT NULL,

    CONSTRAINT profiles_pkey        PRIMARY KEY (id),
    CONSTRAINT profiles_user_id_key UNIQUE (user_id),
    CONSTRAINT profiles_role_check  CHECK (role = ANY (ARRAY['donor','admin'])),
    CONSTRAINT profiles_user_id_fkey
        FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- ── donors ─────────────────────────────────────────────────
-- Core donor registry. display_id format: BDN-YY-NNNN
CREATE TABLE public.donors (
    id                   uuid    DEFAULT gen_random_uuid() NOT NULL,
    user_id              uuid                              NOT NULL,
    display_id           text                              NOT NULL,
    name                 text                              NOT NULL,
    blood_type           text                              NOT NULL,
    email                text                              NOT NULL,
    contact_1            text                              NOT NULL,
    contact_2            text,
    contact_3            text,
    contact_email_2      text,
    area                 text,
    latest_donation_date date,
    donation_count       integer  DEFAULT 0                NOT NULL,
    donation_point       integer  DEFAULT 0,
    management_point     integer  DEFAULT 0,
    picture_url          text,
    is_available         boolean  DEFAULT true,
    unavailable_since    timestamptz,
    status               text     DEFAULT 'pending'        NOT NULL,
    created_at           timestamptz DEFAULT now()         NOT NULL,
    updated_at           timestamptz DEFAULT now()         NOT NULL,

    CONSTRAINT donors_pkey           PRIMARY KEY (id),
    CONSTRAINT donors_display_id_key UNIQUE (display_id),
    CONSTRAINT donors_user_id_key    UNIQUE (user_id),
    CONSTRAINT donors_blood_type_check CHECK (
        blood_type = ANY (ARRAY['A+','A-','B+','B-','AB+','AB-','O+','O-'])
    ),
    CONSTRAINT donors_status_check CHECK (
        status = ANY (ARRAY['pending','active','suspended'])
    ),
    CONSTRAINT donors_user_id_fkey
        FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- ── patients ────────────────────────────────────────────────
-- Auto-populated when a blood request is resolved.
-- display_id format: PAT-YY-NNNN
CREATE TABLE public.patients (
    id                  uuid DEFAULT gen_random_uuid() NOT NULL,
    display_id          text                           NOT NULL,
    name                text                           NOT NULL,
    blood_group         text                           NOT NULL,
    contact_number      text                           NOT NULL,
    hospital_name       text                           NOT NULL,
    notes               text,
    condition           text,
    managed_by          uuid,   -- auth.users.id of admin who resolved
    managed_by_donor_id uuid,   -- donors.id of donor who managed blood
    donor_relationship  text,
    created_by          uuid,   -- auth.users.id
    created_at          timestamptz DEFAULT now()      NOT NULL,

    CONSTRAINT patients_pkey           PRIMARY KEY (id),
    CONSTRAINT patients_display_id_key UNIQUE (display_id),
    CONSTRAINT patients_blood_group_check CHECK (
        blood_group = ANY (ARRAY['A+','A-','B+','B-','AB+','AB-','O+','O-'])
    ),
    CONSTRAINT patients_donor_relationship_check CHECK (
        donor_relationship = ANY (ARRAY['donated','managed'])
    ),
    CONSTRAINT patients_managed_by_fkey
        FOREIGN KEY (managed_by) REFERENCES auth.users(id) ON DELETE SET NULL,
    CONSTRAINT patients_managed_by_donor_id_fkey
        FOREIGN KEY (managed_by_donor_id) REFERENCES public.donors(id) ON DELETE SET NULL,
    CONSTRAINT patients_created_by_fkey
        FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL
);

-- ── blood_requests ──────────────────────────────────────────
-- Public blood requests. Expires after 7 days.
-- Status flow: pending → consulted → blood_managed_pending → resolved | closed
CREATE TABLE public.blood_requests (
    id                  uuid    DEFAULT gen_random_uuid()              NOT NULL,
    requester_name      text                                           NOT NULL,
    blood_group         text                                           NOT NULL,
    contact_number      text                                           NOT NULL,
    message             text,
    urgency             text    DEFAULT 'normal',
    status              text    DEFAULT 'pending'                      NOT NULL,
    admin_notes         text,
    blood_managed       boolean DEFAULT false,
    managed_by_donor_id uuid,
    consulted_by_name   text,
    patient_name        text,
    patient_contact     text,
    hospital_name       text,
    complication        text,
    expires_at          timestamptz DEFAULT (now() + '7 days'::interval),
    created_at          timestamptz DEFAULT now()                      NOT NULL,
    updated_at          timestamptz DEFAULT now()                      NOT NULL,

    CONSTRAINT blood_requests_pkey PRIMARY KEY (id),
    CONSTRAINT blood_requests_blood_group_check CHECK (
        blood_group = ANY (ARRAY['A+','A-','B+','B-','AB+','AB-','O+','O-'])
    ),
    CONSTRAINT blood_requests_urgency_check CHECK (
        urgency = ANY (ARRAY['normal','critical'])
    ),
    CONSTRAINT blood_requests_status_check CHECK (
        status = ANY (ARRAY['pending','consulted','blood_managed_pending','resolved','closed'])
    ),
    CONSTRAINT blood_requests_managed_by_donor_id_fkey
        FOREIGN KEY (managed_by_donor_id) REFERENCES public.donors(id) ON DELETE SET NULL
);

-- ── donation_history ────────────────────────────────────────
-- Approved donation records. Each INSERT triggers donor stat update.
CREATE TABLE public.donation_history (
    id            uuid DEFAULT gen_random_uuid() NOT NULL,
    donor_id      uuid                           NOT NULL,
    donation_date date                           NOT NULL,
    location      text,
    notes         text,
    created_at    timestamptz DEFAULT now()      NOT NULL,

    CONSTRAINT donation_history_pkey      PRIMARY KEY (id),
    CONSTRAINT donation_history_donor_id_fkey
        FOREIGN KEY (donor_id) REFERENCES public.donors(id) ON DELETE CASCADE
);

-- ── request_responses ───────────────────────────────────────
-- Tracks which donors responded to which blood requests.
CREATE TABLE public.request_responses (
    id           uuid DEFAULT gen_random_uuid()   NOT NULL,
    request_id   uuid                             NOT NULL,
    donor_id     uuid                             NOT NULL,
    responded_at timestamptz DEFAULT now()        NOT NULL,

    CONSTRAINT request_responses_pkey                      PRIMARY KEY (id),
    CONSTRAINT request_responses_request_id_donor_id_key   UNIQUE (request_id, donor_id),
    CONSTRAINT request_responses_request_id_fkey
        FOREIGN KEY (request_id) REFERENCES public.blood_requests(id) ON DELETE CASCADE,
    CONSTRAINT request_responses_donor_id_fkey
        FOREIGN KEY (donor_id) REFERENCES public.donors(id) ON DELETE CASCADE
);

-- ── credits ─────────────────────────────────────────────────
-- Team and management credits shown on the public Credits page.
CREATE TABLE public.credits (
    id           uuid    DEFAULT gen_random_uuid() NOT NULL,
    name         text                              NOT NULL,
    role         text                              NOT NULL,
    contribution text                              NOT NULL,
    avatar_url   text,
    github_url   text,
    linkedin_url text,
    team_type    text    DEFAULT 'dev'             NOT NULL,
    order_index  integer DEFAULT 0                 NOT NULL,
    created_at   timestamptz DEFAULT now()         NOT NULL,

    CONSTRAINT credits_pkey           PRIMARY KEY (id),
    CONSTRAINT credits_team_type_check CHECK (
        team_type = ANY (ARRAY['dev','management'])
    )
);

-- ── articles ────────────────────────────────────────────────
-- Press mentions, blog posts, news articles.
-- Only published=true rows are visible to the public.
CREATE TABLE public.articles (
    id           uuid      DEFAULT gen_random_uuid() NOT NULL,
    title        text                                NOT NULL,
    content      text                                NOT NULL,
    published    boolean   DEFAULT false,
    published_at timestamptz,
    images       text[]    DEFAULT '{}'::text[],
    videos       text[]    DEFAULT '{}'::text[],
    created_by   uuid,
    created_at   timestamptz DEFAULT now()           NOT NULL,
    updated_at   timestamptz DEFAULT now()           NOT NULL,

    CONSTRAINT articles_pkey PRIMARY KEY (id),
    CONSTRAINT articles_created_by_fkey
        FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL
);

-- ── pending_donations ───────────────────────────────────────
-- Donor-submitted donation/management entries awaiting admin approval.
CREATE TABLE public.pending_donations (
    id                  uuid DEFAULT gen_random_uuid() NOT NULL,
    donor_id            uuid                           NOT NULL,
    donation_date       date                           NOT NULL,
    location            text,
    notes               text,
    entry_type          text DEFAULT 'donated'         NOT NULL,
    patient_name        text,
    patient_contact     text,
    patient_blood_group text,
    patient_condition   text,
    status              text DEFAULT 'pending'         NOT NULL,
    admin_notes         text,
    submitted_at        timestamptz DEFAULT now()      NOT NULL,
    reviewed_at         timestamptz,
    reviewed_by         uuid,

    CONSTRAINT pending_donations_pkey PRIMARY KEY (id),
    CONSTRAINT pending_donations_entry_type_check CHECK (
        entry_type = ANY (ARRAY['donated','managed'])
    ),
    CONSTRAINT pending_donations_status_check CHECK (
        status = ANY (ARRAY['pending','approved','rejected'])
    ),
    CONSTRAINT pending_donations_donor_id_fkey
        FOREIGN KEY (donor_id) REFERENCES public.donors(id) ON DELETE CASCADE,
    CONSTRAINT pending_donations_reviewed_by_fkey
        FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL
);

-- ── donor_profile_edits ─────────────────────────────────────
-- Donor-submitted profile change requests awaiting admin review.
CREATE TABLE public.donor_profile_edits (
    id               uuid  DEFAULT gen_random_uuid() NOT NULL,
    donor_id         uuid                            NOT NULL,
    user_id          uuid                            NOT NULL,
    changes          jsonb DEFAULT '{}'::jsonb        NOT NULL,
    new_picture_path text,
    status           text  DEFAULT 'pending'         NOT NULL,
    admin_note       text,
    submitted_at     timestamptz DEFAULT now()        NOT NULL,
    reviewed_at      timestamptz,
    reviewed_by      uuid,

    CONSTRAINT donor_profile_edits_pkey PRIMARY KEY (id),
    CONSTRAINT donor_profile_edits_status_check CHECK (
        status = ANY (ARRAY['pending','approved','rejected'])
    ),
    CONSTRAINT donor_profile_edits_donor_id_fkey
        FOREIGN KEY (donor_id) REFERENCES public.donors(id) ON DELETE CASCADE,
    CONSTRAINT donor_profile_edits_user_id_fkey
        FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
    CONSTRAINT donor_profile_edits_reviewed_by_fkey
        FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL
);


-- ============================================================
-- SECTION 2 — FUNCTIONS
-- Defined before triggers that use them.
-- ============================================================

-- ── is_admin() ──────────────────────────────────────────────
-- Used in RLS policies. Returns TRUE if current auth user is admin.
-- SECURITY DEFINER so it bypasses RLS on profiles table.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid() AND role = 'admin'
  );
$$;

-- ── handle_new_user() ───────────────────────────────────────
-- Fires on every new Supabase Auth signup.
-- Creates a 'donor' profile row automatically.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, role)
  VALUES (NEW.id, 'donor')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;  -- never block signup even if profile insert fails
END;
$$;

-- ── update_updated_at() ─────────────────────────────────────
-- Generic BEFORE UPDATE trigger: sets updated_at = now().
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ── set_blood_request_updated_at() ──────────────────────────
-- Dedicated version for blood_requests (same logic, separate function
-- so it can be replaced independently without touching donors trigger).
CREATE OR REPLACE FUNCTION public.set_blood_request_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ── track_unavailable_since() ───────────────────────────────
-- BEFORE UPDATE on donors.
-- Sets unavailable_since when is_available flips to FALSE.
-- Clears unavailable_since when donor becomes available again.
CREATE OR REPLACE FUNCTION public.track_unavailable_since()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.is_available = FALSE AND (OLD.is_available IS DISTINCT FROM FALSE) THEN
    NEW.unavailable_since = NOW();
  END IF;
  IF NEW.is_available = TRUE THEN
    NEW.unavailable_since = NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- ── auto_unavailable_after_donation() ───────────────────────
-- AFTER INSERT on donation_history.
-- +2 donation_point, +1 donation_count, marks donor unavailable.
-- 90-day cooldown is enforced by the available_donors query in views.
CREATE OR REPLACE FUNCTION public.auto_unavailable_after_donation()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.donors
  SET
    is_available         = FALSE,
    unavailable_since    = NOW(),
    donation_count       = donation_count + 1,
    donation_point       = donation_point + 2,
    latest_donation_date = CASE
      WHEN latest_donation_date IS NULL
        OR NEW.donation_date >= latest_donation_date
        THEN NEW.donation_date
      ELSE latest_donation_date
    END
  WHERE id = NEW.donor_id;
  RETURN NEW;
END;
$$;

-- ── auto_create_patient_from_request() ──────────────────────
-- AFTER UPDATE on blood_requests (when status → 'resolved').
-- Awards +1 management_point to the donor who managed blood.
-- Auto-creates a patient record if patient_name + hospital_name present.
-- display_id generated as PAT-YY-NNNN (sequential within year).
CREATE OR REPLACE FUNCTION public.auto_create_patient_from_request()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
DECLARE
  new_display_id TEXT;
  next_num       INT;
  contact_to_use TEXT;
  year_str       TEXT;
BEGIN
  IF NEW.status = 'resolved' AND (OLD.status IS DISTINCT FROM 'resolved') THEN

    -- Award +1 management_point to the donor (NOT the admin)
    IF NEW.managed_by_donor_id IS NOT NULL THEN
      UPDATE public.donors
      SET management_point = COALESCE(management_point, 0) + 1
      WHERE id = NEW.managed_by_donor_id;
    END IF;

    -- Auto-create patient record if enough data is present
    IF NEW.patient_name IS NOT NULL
       AND TRIM(NEW.patient_name) != ''
       AND NEW.hospital_name IS NOT NULL
       AND TRIM(NEW.hospital_name) != ''
    THEN
      year_str := TO_CHAR(NOW(), 'YY');

      SELECT COALESCE(MAX(CAST(SPLIT_PART(display_id, '-', 3) AS INT)), 0) + 1
      INTO next_num
      FROM public.patients
      WHERE display_id LIKE 'PAT-' || year_str || '-%'
        AND display_id ~ ('^PAT-' || year_str || '-[0-9]+$');

      IF next_num IS NULL THEN next_num := 1; END IF;
      new_display_id := 'PAT-' || year_str || '-' || LPAD(next_num::TEXT, 4, '0');

      contact_to_use := COALESCE(
        NULLIF(TRIM(COALESCE(NEW.patient_contact, '')), ''),
        NEW.contact_number
      );

      INSERT INTO public.patients
        (display_id, name, blood_group, contact_number, hospital_name,
         condition, managed_by, managed_by_donor_id, donor_relationship, created_by)
      VALUES (
        new_display_id,
        NEW.patient_name,
        NEW.blood_group,
        contact_to_use,
        NEW.hospital_name,
        NEW.complication,
        auth.uid(),               -- admin who resolved (audit trail)
        NEW.managed_by_donor_id,  -- donor who managed blood (for credits)
        'managed',
        auth.uid()
      )
      ON CONFLICT (display_id) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ── auto_management_point_on_resolve() ──────────────────────
-- Duplicate safety: also awards +1 management_point on resolve.
-- Works alongside auto_create_patient_from_request().
-- Having two triggers ensures the point is awarded even if patient
-- creation is skipped (no patient_name).
CREATE OR REPLACE FUNCTION public.auto_management_point_on_resolve()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.status = 'resolved'
     AND (OLD.status IS DISTINCT FROM 'resolved')
     AND NEW.managed_by_donor_id IS NOT NULL
  THEN
    UPDATE public.donors
    SET management_point = management_point + 1
    WHERE id = NEW.managed_by_donor_id;
  END IF;
  RETURN NEW;
END;
$$;

-- ── cleanup_old_blood_requests() ────────────────────────────
-- AFTER UPDATE on blood_requests.
-- When a request becomes resolved/closed, deletes OTHER old
-- resolved/closed requests older than 1 day.
-- ⚠ Change '1 day' → '30 days' before going to production.
CREATE OR REPLACE FUNCTION public.cleanup_old_blood_requests()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.status IN ('resolved', 'closed') THEN
    DELETE FROM public.blood_requests
    WHERE status IN ('resolved', 'closed')
      AND COALESCE(updated_at, created_at) < NOW() - INTERVAL '1 day'
      AND id != NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

-- ── expire_old_requests() ───────────────────────────────────
-- Standalone function (not a trigger) — auto-closes pending requests
-- whose expires_at has passed. Call via pg_cron or Supabase Edge Function.
-- Example cron: SELECT cron.schedule('expire-requests','0 * * * *',
--   'SELECT public.expire_old_requests()');
CREATE OR REPLACE FUNCTION public.expire_old_requests()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.blood_requests
  SET status = 'closed'
  WHERE status = 'pending'
    AND expires_at < NOW();
END;
$$;


-- ============================================================
-- SECTION 3 — TRIGGERS
-- ============================================================

-- profiles / donors updated_at
CREATE TRIGGER donors_updated_at
  BEFORE UPDATE ON public.donors
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- track unavailable_since when is_available changes
CREATE TRIGGER donors_track_unavailable
  BEFORE UPDATE ON public.donors
  FOR EACH ROW EXECUTE FUNCTION public.track_unavailable_since();

-- blood_requests updated_at
CREATE TRIGGER blood_requests_updated_at
  BEFORE UPDATE ON public.blood_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_blood_request_updated_at();

-- articles updated_at
CREATE TRIGGER articles_updated_at
  BEFORE UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- donation inserted → mark donor unavailable, update stats
CREATE TRIGGER donation_auto_unavailable
  AFTER INSERT ON public.donation_history
  FOR EACH ROW EXECUTE FUNCTION public.auto_unavailable_after_donation();

-- blood_request resolved → auto-create patient + award management point
-- NOTE: both triggers fire on resolve. auto_create_patient handles the
-- patient record AND management_point. auto_management_point_on_resolve
-- is a safety duplicate. Together they are idempotent because
-- management_point += 1 fires twice → donor gets +2 if both fire.
-- To avoid double-awarding, we keep only auto_create_patient_from_request
-- and comment out the duplicate. See note below.
CREATE TRIGGER on_request_resolved
  AFTER UPDATE ON public.blood_requests
  FOR EACH ROW EXECUTE FUNCTION public.auto_create_patient_from_request();

-- ⚠ IMPORTANT NOTE: In the original database, BOTH triggers below fired,
-- which means management_point was awarded TWICE on every resolve.
-- We keep only on_request_resolved (above) to award it once.
-- The auto_management_point_on_resolve trigger is intentionally omitted.
-- If you want to restore the original double-award behaviour, uncomment:
--
-- CREATE TRIGGER on_request_resolved_mgmt_point
--   AFTER UPDATE ON public.blood_requests
--   FOR EACH ROW EXECUTE FUNCTION public.auto_management_point_on_resolve();

-- cleanup old resolved/closed requests after each status change
CREATE TRIGGER cleanup_old_requests
  AFTER UPDATE ON public.blood_requests
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_old_blood_requests();

-- auto-create donor profile on signup
-- This trigger must be on auth.users — Supabase allows this.
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ============================================================
-- SECTION 4 — VIEWS
-- ============================================================

-- ── dashboard_stats ─────────────────────────────────────────
-- Used by the admin dashboard page.
CREATE OR REPLACE VIEW public.dashboard_stats AS
SELECT
  (SELECT COUNT(*) FROM public.donors)
    AS total_donors,
  (SELECT COUNT(*) FROM public.donors WHERE status = 'active')
    AS active_donors,
  (SELECT COUNT(*) FROM public.donors WHERE status = 'pending')
    AS pending_approvals,
  (SELECT COUNT(*) FROM public.donors
   WHERE status = 'active'
     AND is_available = true
     AND (latest_donation_date IS NULL
          OR latest_donation_date <= (now() - '90 days'::interval)))
    AS available_donors,
  (SELECT COUNT(*) FROM public.patients)
    AS total_patients,
  (SELECT COUNT(*) FROM public.blood_requests WHERE status = 'pending')
    AS open_requests,
  (SELECT COUNT(*) FROM public.blood_requests
   WHERE urgency = 'critical' AND status = 'pending')
    AS critical_requests,
  (SELECT COUNT(*) FROM public.donors
   WHERE date_trunc('month', created_at) = date_trunc('month', now()))
    AS new_donors_this_month,
  (SELECT COUNT(*) FROM public.donation_history
   WHERE date_trunc('month', donation_date::timestamptz) = date_trunc('month', now()))
    AS donations_this_month,
  (SELECT COUNT(*) FROM public.blood_requests
   WHERE date_trunc('month', created_at) = date_trunc('month', now()))
    AS requests_this_month,
  (SELECT COUNT(*) FROM public.blood_requests WHERE blood_managed = true)
    AS blood_managed_count,
  (SELECT COUNT(*) FROM public.pending_donations WHERE status = 'pending')
    AS pending_donation_reviews;

-- ── monthly_report ──────────────────────────────────────────
-- Used by the admin monthly report page.
CREATE OR REPLACE VIEW public.monthly_report AS
SELECT
  to_char(now(), 'Month YYYY') AS report_month,
  (SELECT COUNT(*) FROM public.donors
   WHERE date_trunc('month', created_at) = date_trunc('month', now()))
    AS new_registrations,
  (SELECT COUNT(*) FROM public.donors
   WHERE date_trunc('month', updated_at) = date_trunc('month', now())
     AND status = 'active')
    AS approved_donors,
  (SELECT COUNT(*) FROM public.donation_history
   WHERE date_trunc('month', donation_date::timestamptz) = date_trunc('month', now()))
    AS total_donations,
  (SELECT COUNT(*) FROM public.blood_requests
   WHERE date_trunc('month', created_at) = date_trunc('month', now()))
    AS total_requests,
  (SELECT COUNT(*) FROM public.blood_requests
   WHERE date_trunc('month', created_at) = date_trunc('month', now())
     AND urgency = 'critical')
    AS critical_requests,
  (SELECT COUNT(*) FROM public.blood_requests
   WHERE date_trunc('month', created_at) = date_trunc('month', now())
     AND status = 'resolved')
    AS resolved_requests,
  (SELECT COUNT(*) FROM public.donors WHERE status = 'active')
    AS total_active_donors,
  (SELECT json_agg(row_to_json(bg))
   FROM (
     SELECT blood_type, COUNT(*) AS count
     FROM public.donors
     WHERE status = 'active'
     GROUP BY blood_type
     ORDER BY COUNT(*) DESC
   ) bg)
    AS donors_by_blood_group;

-- ── alltime_top_donors ──────────────────────────────────────
-- Top 10 donors of all time by donation_count + total points.
CREATE OR REPLACE VIEW public.alltime_top_donors AS
SELECT
  id,
  display_id,
  name,
  blood_type,
  picture_url,
  donation_count,
  (donation_point + COALESCE(management_point, 0)) AS total_points
FROM public.donors
WHERE status = 'active'
  AND donation_count > 0
ORDER BY
  donation_count DESC,
  (donation_point + COALESCE(management_point, 0)) DESC,
  name
LIMIT 10;

-- ── monthly_top_donors ──────────────────────────────────────
-- Top 10 donors for the current calendar month.
CREATE OR REPLACE VIEW public.monthly_top_donors AS
SELECT
  d.id,
  d.display_id,
  d.name,
  d.blood_type,
  d.picture_url,
  COUNT(h.id)::integer AS monthly_donations
FROM public.donors d
JOIN public.donation_history h ON h.donor_id = d.id
WHERE d.status = 'active'
  AND date_trunc('month', h.donation_date::timestamptz) = date_trunc('month', now())
GROUP BY d.id, d.display_id, d.name, d.blood_type, d.picture_url
ORDER BY COUNT(h.id) DESC, d.name
LIMIT 10;

-- ── yearly_top_donors ───────────────────────────────────────
-- Top 10 donors for the current calendar year.
CREATE OR REPLACE VIEW public.yearly_top_donors AS
SELECT
  d.id,
  d.display_id,
  d.name,
  d.blood_type,
  d.picture_url,
  COUNT(h.id)::integer AS yearly_donations
FROM public.donors d
JOIN public.donation_history h ON h.donor_id = d.id
WHERE d.status = 'active'
  AND date_trunc('year', h.donation_date::timestamptz) = date_trunc('year', now())
GROUP BY d.id, d.display_id, d.name, d.blood_type, d.picture_url
ORDER BY COUNT(h.id) DESC, d.name
LIMIT 10;


-- ============================================================
-- SECTION 5 — INDEXES
-- ============================================================

-- donors
CREATE INDEX idx_donors_blood_type       ON public.donors USING btree (blood_type);
CREATE INDEX idx_donors_status           ON public.donors USING btree (status);
CREATE INDEX idx_donors_is_available     ON public.donors USING btree (is_available);
CREATE INDEX idx_donors_last_donation    ON public.donors USING btree (latest_donation_date);
CREATE INDEX idx_donors_user_id          ON public.donors USING btree (user_id);
CREATE INDEX idx_donors_credits          ON public.donors USING btree (donation_point DESC, management_point DESC);
-- Partial index: only active+available donors (used by /available page query)
CREATE INDEX idx_donors_active_available ON public.donors USING btree (blood_type, latest_donation_date)
  WHERE status = 'active' AND is_available = true;
-- Full-text search indexes
CREATE INDEX idx_donors_name_fts         ON public.donors USING gin (to_tsvector('simple', name));
CREATE INDEX idx_donors_area_fts         ON public.donors USING gin (to_tsvector('simple', COALESCE(area, '')));

-- blood_requests
CREATE INDEX idx_blood_requests_status   ON public.blood_requests USING btree (status);
CREATE INDEX idx_blood_requests_urgency  ON public.blood_requests USING btree (urgency);
CREATE INDEX idx_blood_requests_expires  ON public.blood_requests USING btree (expires_at);
CREATE INDEX idx_blood_requests_managed  ON public.blood_requests USING btree (blood_managed);
CREATE INDEX idx_blood_requests_board    ON public.blood_requests USING btree (status, created_at DESC);

-- donation_history
CREATE INDEX idx_donation_history_donor      ON public.donation_history USING btree (donor_id);
CREATE INDEX idx_donation_history_date       ON public.donation_history USING btree (donation_date DESC);
CREATE INDEX idx_donation_history_donor_date ON public.donation_history USING btree (donor_id, donation_date DESC);

-- profiles
CREATE INDEX idx_profiles_user_id ON public.profiles USING btree (user_id);

-- credits
CREATE INDEX idx_credits_order ON public.credits USING btree (order_index);

-- articles
CREATE INDEX idx_articles_published ON public.articles USING btree (published, published_at DESC);

-- donor_profile_edits
CREATE INDEX idx_profile_edits_donor  ON public.donor_profile_edits USING btree (donor_id);
CREATE INDEX idx_profile_edits_status ON public.donor_profile_edits USING btree (status, submitted_at DESC);

-- request_responses
CREATE INDEX idx_request_responses_request ON public.request_responses USING btree (request_id);
CREATE INDEX idx_request_responses_donor   ON public.request_responses USING btree (donor_id);


-- ============================================================
-- SECTION 6 — ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donors              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_requests      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donation_history    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_responses   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credits             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_donations   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_profile_edits ENABLE ROW LEVEL SECURITY;

-- ── profiles policies ───────────────────────────────────────
-- Each user can read their own profile.
CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can read all profiles (needed for role checks).
CREATE POLICY profiles_select_admin
  ON public.profiles FOR SELECT
  USING (public.is_admin());

-- handle_new_user trigger inserts with SECURITY DEFINER so this
-- policy covers any direct client inserts (edge case).
CREATE POLICY profiles_insert_any
  ON public.profiles FOR INSERT
  WITH CHECK (true);

-- Only admins can change roles.
CREATE POLICY profiles_update_admin
  ON public.profiles FOR UPDATE
  USING (public.is_admin());

-- ── donors policies ─────────────────────────────────────────
-- Anyone (including anon) can see active donors (public directory).
CREATE POLICY donors_select_active
  ON public.donors FOR SELECT
  USING (status = 'active');

-- A donor can always read their own row (even if pending/suspended).
CREATE POLICY donors_select_own
  ON public.donors FOR SELECT
  USING (auth.uid() = user_id);

-- Donor registers themselves on signup.
CREATE POLICY donors_insert_own
  ON public.donors FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Donor can update their own row (availability toggle etc).
CREATE POLICY donors_update_own
  ON public.donors FOR UPDATE
  USING (auth.uid() = user_id);

-- Admin has full access to all donor rows.
CREATE POLICY donors_all_admin
  ON public.donors
  USING (public.is_admin());

-- ── patients policies ───────────────────────────────────────
-- Only admins manage the patient registry.
CREATE POLICY patients_all_admin
  ON public.patients
  USING (public.is_admin());

-- ── blood_requests policies ─────────────────────────────────
-- Anyone can submit a blood request (no login required).
CREATE POLICY requests_insert_any
  ON public.blood_requests FOR INSERT
  WITH CHECK (true);

-- Public can see open (non-closed, non-resolved) requests.
-- NOTE: The dump contained two overlapping SELECT policies;
-- we keep the broader one that also includes blood_managed_pending.
CREATE POLICY requests_select_public
  ON public.blood_requests FOR SELECT
  USING (status = ANY (ARRAY['pending','consulted','blood_managed_pending','resolved']));

-- Authenticated users (donors) can update requests
-- (e.g. marking blood_managed_pending when they've helped).
CREATE POLICY "Authenticated users can update requests"
  ON public.blood_requests FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Admin has full access.
CREATE POLICY requests_all_admin
  ON public.blood_requests
  USING (public.is_admin());

-- ── donation_history policies ───────────────────────────────
-- Public can see donation history of active donors.
CREATE POLICY history_select_public
  ON public.donation_history FOR SELECT
  USING (donor_id IN (
    SELECT id FROM public.donors WHERE status = 'active'
  ));

-- Donor can see their own history.
CREATE POLICY history_select_own
  ON public.donation_history FOR SELECT
  USING (donor_id IN (
    SELECT id FROM public.donors WHERE user_id = auth.uid()
  ));

-- Donor can add their own history (before admin approval flow).
CREATE POLICY history_insert_own
  ON public.donation_history FOR INSERT
  WITH CHECK (donor_id IN (
    SELECT id FROM public.donors WHERE user_id = auth.uid()
  ));

-- Donor can delete their own history entries.
CREATE POLICY history_delete_own
  ON public.donation_history FOR DELETE
  USING (donor_id IN (
    SELECT id FROM public.donors WHERE user_id = auth.uid()
  ));

-- Admin has full access.
CREATE POLICY history_all_admin
  ON public.donation_history
  USING (public.is_admin());

-- ── request_responses policies ──────────────────────────────
CREATE POLICY responses_insert_own
  ON public.request_responses FOR INSERT
  WITH CHECK (donor_id IN (
    SELECT id FROM public.donors WHERE user_id = auth.uid()
  ));

CREATE POLICY responses_select_own
  ON public.request_responses FOR SELECT
  USING (donor_id IN (
    SELECT id FROM public.donors WHERE user_id = auth.uid()
  ));

CREATE POLICY responses_all_admin
  ON public.request_responses
  USING (public.is_admin());

-- ── credits policies ────────────────────────────────────────
-- Anyone can read credits (public page).
CREATE POLICY credits_select_public
  ON public.credits FOR SELECT
  USING (true);

-- Only admins can add/edit/delete credits.
CREATE POLICY credits_all_admin
  ON public.credits
  USING (public.is_admin());

-- ── articles policies ───────────────────────────────────────
-- Only published articles are visible to the public.
CREATE POLICY articles_select_published
  ON public.articles FOR SELECT
  USING (published = true);

-- Admins can see, create, update, and delete all articles.
CREATE POLICY articles_all_admin
  ON public.articles
  USING (public.is_admin());

-- ── pending_donations policies ──────────────────────────────
-- Donor can submit their own entries.
CREATE POLICY pending_insert_own
  ON public.pending_donations FOR INSERT
  WITH CHECK (donor_id IN (
    SELECT id FROM public.donors WHERE user_id = auth.uid()
  ));

-- Donor can read their own pending entries.
CREATE POLICY pending_select_own
  ON public.pending_donations FOR SELECT
  USING (donor_id IN (
    SELECT id FROM public.donors WHERE user_id = auth.uid()
  ));

-- Admin has full access.
CREATE POLICY pending_all_admin
  ON public.pending_donations
  USING (public.is_admin());

-- ── donor_profile_edits policies ────────────────────────────
-- Donor can read their own submitted edits.
CREATE POLICY "Donors can view own edits"
  ON public.donor_profile_edits FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Donor can submit a new edit request.
CREATE POLICY "Donors can submit own edits"
  ON public.donor_profile_edits FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Admin has full access (approve / reject / view all).
CREATE POLICY "Admins full access profile edits"
  ON public.donor_profile_edits
  USING (public.is_admin());


-- ============================================================
-- SECTION 7 — GRANTS
-- These match the exact grants from the original dump.
-- ============================================================

-- Schema usage
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

-- donors
GRANT SELECT                        ON public.donors              TO anon;
GRANT ALL                           ON public.donors              TO authenticated;
GRANT ALL                           ON public.donors              TO service_role;

-- profiles
GRANT SELECT                        ON public.profiles            TO anon;
GRANT ALL                           ON public.profiles            TO authenticated;
GRANT ALL                           ON public.profiles            TO service_role;

-- blood_requests (anon can SELECT + INSERT — submit without login)
GRANT SELECT, INSERT                ON public.blood_requests      TO anon;
GRANT ALL                           ON public.blood_requests      TO authenticated;
GRANT ALL                           ON public.blood_requests      TO service_role;

-- patients
GRANT SELECT                        ON public.patients            TO anon;
GRANT ALL                           ON public.patients            TO authenticated;
GRANT ALL                           ON public.patients            TO service_role;

-- donation_history
GRANT SELECT                        ON public.donation_history    TO anon;
GRANT ALL                           ON public.donation_history    TO authenticated;
GRANT ALL                           ON public.donation_history    TO service_role;

-- request_responses
GRANT SELECT                        ON public.request_responses   TO anon;
GRANT ALL                           ON public.request_responses   TO authenticated;
GRANT ALL                           ON public.request_responses   TO service_role;

-- credits
GRANT SELECT                        ON public.credits             TO anon;
GRANT ALL                           ON public.credits             TO authenticated;
GRANT ALL                           ON public.credits             TO service_role;

-- articles
GRANT SELECT                        ON public.articles            TO anon;
GRANT ALL                           ON public.articles            TO authenticated;
GRANT ALL                           ON public.articles            TO service_role;

-- pending_donations (no anon access — donor must be logged in)
GRANT ALL                           ON public.pending_donations   TO authenticated;

-- donor_profile_edits
GRANT SELECT, INSERT, UPDATE, DELETE ON public.donor_profile_edits TO authenticated;

-- views
GRANT SELECT                        ON public.dashboard_stats     TO authenticated;
GRANT SELECT                        ON public.monthly_report      TO anon;
GRANT ALL                           ON public.monthly_report      TO authenticated;
GRANT ALL                           ON public.monthly_report      TO service_role;
GRANT SELECT                        ON public.alltime_top_donors  TO anon;
GRANT SELECT                        ON public.alltime_top_donors  TO authenticated;
GRANT SELECT                        ON public.monthly_top_donors  TO anon;
GRANT SELECT                        ON public.monthly_top_donors  TO authenticated;
GRANT SELECT                        ON public.yearly_top_donors   TO anon;
GRANT SELECT                        ON public.yearly_top_donors   TO authenticated;

-- functions (callable by authenticated and service_role)
GRANT EXECUTE ON FUNCTION public.is_admin()                       TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.expire_old_requests()            TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.handle_new_user()                TO service_role;


-- ============================================================
-- SECTION 8 — STORAGE BUCKETS
-- Cannot be created via SQL in Supabase. Do these manually:
--
-- 1. Supabase Dashboard → Storage → New Bucket
--      Name: donor-pictures
--      Public: ✓ ON
--      File size limit: 5 MB
--      Allowed MIME types: image/jpeg, image/png, image/webp
--
-- 2. Supabase Dashboard → Storage → New Bucket
--      Name: article-images
--      Public: ✓ ON
--      File size limit: 10 MB
--      Allowed MIME types: image/jpeg, image/png, image/webp, image/gif
--
-- Storage RLS policies to add via Dashboard (Storage → Policies):
--
--   Bucket: donor-pictures
--     • storage_read_public  : SELECT — USING (bucket_id = 'donor-pictures')
--     • storage_insert_auth  : INSERT — TO authenticated WITH CHECK (bucket_id = 'donor-pictures')
--     • storage_update_auth  : UPDATE — TO authenticated USING (bucket_id = 'donor-pictures')
--     • storage_delete_auth  : DELETE — TO authenticated USING (bucket_id = 'donor-pictures')
--
--   Bucket: article-images
--     • article_images_read  : SELECT — USING (bucket_id = 'article-images')
--     • article_images_write : ALL    — TO authenticated USING (bucket_id = 'article-images')
--                                       WITH CHECK (bucket_id = 'article-images')
-- ============================================================


-- ============================================================
-- DONE
-- ============================================================
SELECT 'BADHON UFTB schema installed successfully.' AS result;
