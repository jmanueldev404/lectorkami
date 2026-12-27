-- LectorKami current database schema and baseline lookup data.

-- Extensions for accent-insensitive, fuzzy, and case-insensitive search.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS citext;

-- Immutable wrapper that allows unaccent() and arrays in indexes or generated columns.
CREATE OR REPLACE FUNCTION immutable_unaccent(text)
RETURNS text AS $$
    SELECT public.unaccent('public.unaccent', $1);
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT;

CREATE OR REPLACE FUNCTION build_work_search_text(p_title text, p_alt_titles text[])
RETURNS text AS $$
    SELECT public.unaccent(
        'public.unaccent',
        COALESCE(p_title, '') || ' ' || COALESCE(array_to_string(p_alt_titles, ' '), '')
    );
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE;

-- =============================================================================
-- 0. GLOBAL updated_at FUNCTION
-- =============================================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 1. MODULE: AUTHENTICATION & SESSIONS
-- =============================================================================

CREATE TABLE roles (
    id            INTEGER      GENERATED ALWAYS AS IDENTITY NOT NULL,
    name          VARCHAR(30)  NOT NULL,
    display_name  VARCHAR(50)  NOT NULL,
    description   TEXT,
    CONSTRAINT roles_pkey      PRIMARY KEY (id),
    CONSTRAINT roles_name_key  UNIQUE (name)
);

CREATE TABLE users (
    id               INTEGER      GENERATED ALWAYS AS IDENTITY NOT NULL,
    uuid             VARCHAR(16)  NOT NULL DEFAULT upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
    username         CITEXT       NOT NULL,
    email            CITEXT       NOT NULL,
    hashed_password  VARCHAR(255) NOT NULL,
    avatar_url       VARCHAR(500),
    banner_url       VARCHAR(500),
    bio              TEXT,
    is_active        BOOLEAN      NOT NULL DEFAULT TRUE,
    is_verified      BOOLEAN      NOT NULL DEFAULT FALSE,
    email_verified   BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT users_pkey          PRIMARY KEY (id),
    CONSTRAINT users_uuid_key      UNIQUE (uuid),
    CONSTRAINT users_username_key  UNIQUE (username),
    CONSTRAINT users_email_key     UNIQUE (email),
    CONSTRAINT users_uuid_hex_chk  CHECK (uuid ~ '^[0-9A-F]{16}$'),
    CONSTRAINT users_username_len  CHECK (char_length(username) <= 50),
    CONSTRAINT users_email_len     CHECK (char_length(email) <= 255)
);

CREATE TABLE refresh_tokens (
    id          INTEGER      GENERATED ALWAYS AS IDENTITY NOT NULL,
    user_id     INTEGER      NOT NULL,
    token_hash  VARCHAR(255) NOT NULL,
    user_agent  VARCHAR(255),
    ip_address  VARCHAR(45),
    expires_at  TIMESTAMPTZ  NOT NULL,
    revoked     BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT refresh_tokens_pkey         PRIMARY KEY (id),
    CONSTRAINT refresh_tokens_hash_key     UNIQUE (token_hash),
    CONSTRAINT refresh_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX refresh_tokens_user_active_idx ON refresh_tokens (user_id, revoked, expires_at);

CREATE TABLE auth_action_tokens (
    id          INTEGER      GENERATED ALWAYS AS IDENTITY NOT NULL,
    user_id     INTEGER      NOT NULL,
    token_hash  VARCHAR(255) NOT NULL,
    purpose     VARCHAR(30)  NOT NULL,
    expires_at  TIMESTAMPTZ  NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT auth_action_tokens_pkey          PRIMARY KEY (id),
    CONSTRAINT auth_action_tokens_hash_key      UNIQUE (token_hash),
    CONSTRAINT auth_action_tokens_user_id_fkey  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT auth_action_tokens_purpose_check CHECK (purpose IN ('email_verification', 'password_reset'))
);

CREATE INDEX auth_action_tokens_lookup_idx
    ON auth_action_tokens (user_id, purpose, used_at);

CREATE TABLE user_roles (
    user_id      INTEGER     NOT NULL,
    role_id      INTEGER     NOT NULL,
    assigned_by  INTEGER,
    assigned_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT user_roles_pkey              PRIMARY KEY (user_id, role_id),
    CONSTRAINT user_roles_user_id_fkey      FOREIGN KEY (user_id)     REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT user_roles_role_id_fkey      FOREIGN KEY (role_id)     REFERENCES roles (id) ON DELETE CASCADE,
    CONSTRAINT user_roles_assigned_by_fkey  FOREIGN KEY (assigned_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX user_roles_role_id_idx ON user_roles (role_id);

-- =============================================================================
-- 2. MODULE: SCAN GROUPS
-- =============================================================================

CREATE TABLE scan_roles (
    id            INTEGER      GENERATED ALWAYS AS IDENTITY NOT NULL,
    name          VARCHAR(30)  NOT NULL,
    display_name  VARCHAR(50)  NOT NULL,
    CONSTRAINT scan_roles_pkey      PRIMARY KEY (id),
    CONSTRAINT scan_roles_name_key  UNIQUE (name)
);

CREATE TABLE scan_groups (
    id            INTEGER      GENERATED ALWAYS AS IDENTITY NOT NULL,
    name          VARCHAR(100) NOT NULL,
    slug          VARCHAR(120) NOT NULL,
    description   TEXT,
    logo_url      VARCHAR(500),
    banner_url    VARCHAR(500),
    website_url   VARCHAR(500),
    discord_url   VARCHAR(500),
    donation_url  VARCHAR(500),
    owner_id      INTEGER      NOT NULL,
    is_verified   BOOLEAN      NOT NULL DEFAULT FALSE,
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT scan_groups_pkey          PRIMARY KEY (id),
    CONSTRAINT scan_groups_name_key      UNIQUE (name),
    CONSTRAINT scan_groups_slug_key      UNIQUE (slug),
    CONSTRAINT scan_groups_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE TABLE scan_members (
    id             INTEGER     GENERATED ALWAYS AS IDENTITY NOT NULL,
    scan_group_id  INTEGER     NOT NULL,
    user_id        INTEGER     NOT NULL,
    scan_role_id   INTEGER     NOT NULL,
    joined_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT scan_members_pkey                    PRIMARY KEY (id),
    CONSTRAINT scan_members_group_user_key          UNIQUE (scan_group_id, user_id),
    CONSTRAINT scan_members_scan_group_id_fkey      FOREIGN KEY (scan_group_id) REFERENCES scan_groups (id) ON DELETE CASCADE,
    CONSTRAINT scan_members_user_id_fkey            FOREIGN KEY (user_id)       REFERENCES users (id)       ON DELETE CASCADE,
    CONSTRAINT scan_members_scan_role_id_fkey       FOREIGN KEY (scan_role_id)  REFERENCES scan_roles (id)  ON DELETE RESTRICT
);

CREATE INDEX scan_members_user_id_idx ON scan_members (user_id);

CREATE TABLE scan_group_applications (
    id             INTEGER      GENERATED ALWAYS AS IDENTITY NOT NULL,
    scan_group_id  INTEGER      NOT NULL,
    user_id        INTEGER      NOT NULL,
    message        TEXT,
    status         VARCHAR(20)  NOT NULL DEFAULT 'pending',
    reviewed_by    INTEGER,
    reviewed_at    TIMESTAMPTZ,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT scan_group_applications_pkey                PRIMARY KEY (id),
    CONSTRAINT scan_group_applications_unique              UNIQUE (scan_group_id, user_id),
    CONSTRAINT scan_group_applications_scan_group_id_fkey  FOREIGN KEY (scan_group_id) REFERENCES scan_groups (id) ON DELETE CASCADE,
    CONSTRAINT scan_group_applications_user_id_fkey        FOREIGN KEY (user_id)       REFERENCES users (id)       ON DELETE CASCADE,
    CONSTRAINT scan_group_applications_reviewed_by_fkey    FOREIGN KEY (reviewed_by)   REFERENCES users (id)       ON DELETE SET NULL,
    CONSTRAINT scan_group_applications_status_check        CHECK (status IN ('pending','approved','rejected'))
);

CREATE INDEX scan_group_applications_status_idx
    ON scan_group_applications (scan_group_id, status, created_at DESC);

-- =============================================================================
-- 3. MODULE: WORKS
-- =============================================================================

CREATE TABLE genres (
    id    INTEGER     GENERATED ALWAYS AS IDENTITY NOT NULL,
    name  VARCHAR(50) NOT NULL,
    slug  VARCHAR(60) NOT NULL,
    CONSTRAINT genres_pkey      PRIMARY KEY (id),
    CONSTRAINT genres_name_key  UNIQUE (name),
    CONSTRAINT genres_slug_key  UNIQUE (slug)
);

CREATE TABLE works (
    id                 INTEGER       GENERATED ALWAYS AS IDENTITY NOT NULL,
    title              VARCHAR(255)  NOT NULL,
    slug               VARCHAR(280)  NOT NULL,
    alternative_titles TEXT[]        NOT NULL DEFAULT '{}',
    search_text        TEXT          GENERATED ALWAYS AS (
        build_work_search_text(title, alternative_titles)
    ) STORED,
    synopsis           TEXT,
    cover_url          VARCHAR(500),
    banner_url         VARCHAR(500),
    work_type          VARCHAR(20)   NOT NULL DEFAULT 'manhwa',
    status             VARCHAR(20)   NOT NULL DEFAULT 'ongoing',
    demographic        VARCHAR(30),
    author             VARCHAR(150),
    artist             VARCHAR(150),
    release_year       INTEGER,
    is_nsfw            BOOLEAN       NOT NULL DEFAULT FALSE,
    is_published       BOOLEAN       NOT NULL DEFAULT TRUE,
    views_count        BIGINT        NOT NULL DEFAULT 0,
    rating_avg         NUMERIC(4,2)  NOT NULL DEFAULT 0.00,
    rating_sum         NUMERIC(14,1) NOT NULL DEFAULT 0.0,
    rating_count       INTEGER       NOT NULL DEFAULT 0,
    bookmarks_count    INTEGER       NOT NULL DEFAULT 0,
    latest_chapter_at  TIMESTAMPTZ,
    published_at       TIMESTAMPTZ,
    created_by         INTEGER,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT works_pkey               PRIMARY KEY (id),
    CONSTRAINT works_slug_key           UNIQUE (slug),
    CONSTRAINT works_created_by_fkey    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT works_type_check         CHECK (work_type  IN ('manga','manhwa','manhua','webtoon','novel')),
    CONSTRAINT works_status_check       CHECK (status     IN ('ongoing','completed','hiatus','cancelled')),
    CONSTRAINT works_demographic_check  CHECK (demographic IS NULL OR demographic IN
        ('shonen','shojo','seinen','josei','kodomo','none')),
    CONSTRAINT works_release_year_check CHECK (release_year IS NULL OR release_year BETWEEN 1900 AND 2100)
);

CREATE INDEX works_type_status_idx       ON works (is_nsfw, work_type, status) WHERE is_published = TRUE;
CREATE INDEX works_views_count_idx       ON works (views_count DESC) WHERE is_published = TRUE;
CREATE INDEX works_rating_avg_idx        ON works (rating_avg DESC)  WHERE is_published = TRUE;
CREATE INDEX works_latest_chapter_idx    ON works (latest_chapter_at DESC NULLS LAST) WHERE is_published = TRUE;
CREATE INDEX works_published_at_idx      ON works (COALESCE(published_at, created_at) DESC, id DESC) WHERE is_published = TRUE;
CREATE INDEX works_search_text_trgm_idx  ON works USING GIN (search_text gin_trgm_ops);
CREATE INDEX works_alt_titles_gin_idx    ON works USING GIN (alternative_titles);
CREATE INDEX works_title_trgm_idx        ON works USING GIN (title gin_trgm_ops);
CREATE INDEX works_author_trgm_idx       ON works USING GIN (author gin_trgm_ops);

CREATE TABLE work_genres (
    work_id   INTEGER NOT NULL,
    genre_id  INTEGER NOT NULL,
    CONSTRAINT work_genres_pkey            PRIMARY KEY (work_id, genre_id),
    CONSTRAINT work_genres_work_id_fkey    FOREIGN KEY (work_id)  REFERENCES works  (id) ON DELETE CASCADE,
    CONSTRAINT work_genres_genre_id_fkey   FOREIGN KEY (genre_id) REFERENCES genres (id) ON DELETE CASCADE
);

CREATE INDEX work_genres_genre_id_idx ON work_genres (genre_id);

-- =============================================================================
-- 4. MODULE: CHAPTERS
-- =============================================================================

CREATE TABLE chapters (
    id              INTEGER      GENERATED ALWAYS AS IDENTITY NOT NULL,
    work_id         INTEGER      NOT NULL,
    scan_group_id   INTEGER,
    uploaded_by     INTEGER,
    chapter_number  NUMERIC(8,2) NOT NULL,
    volume_number   INTEGER,
    title           VARCHAR(255),
    views_count     BIGINT       NOT NULL DEFAULT 0,
    is_published    BOOLEAN      NOT NULL DEFAULT TRUE,
    published_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chapters_pkey                    PRIMARY KEY (id),
    CONSTRAINT chapters_work_id_fkey            FOREIGN KEY (work_id)       REFERENCES works (id)       ON DELETE CASCADE,
    CONSTRAINT chapters_scan_group_id_fkey      FOREIGN KEY (scan_group_id) REFERENCES scan_groups (id) ON DELETE SET NULL,
    CONSTRAINT chapters_uploaded_by_fkey        FOREIGN KEY (uploaded_by)   REFERENCES users (id)       ON DELETE SET NULL,
    CONSTRAINT chapters_chapter_number_check    CHECK (chapter_number > 0)
);

CREATE INDEX chapters_work_id_number_idx  ON chapters (work_id, chapter_number DESC);
CREATE INDEX chapters_published_at_idx    ON chapters (published_at DESC) WHERE is_published = TRUE;
CREATE INDEX chapters_work_published_at_idx ON chapters (work_id, published_at DESC) WHERE is_published = TRUE;
CREATE INDEX chapters_work_latest_num_idx ON chapters (work_id, chapter_number DESC) WHERE is_published = TRUE;
CREATE INDEX chapters_scan_group_id_idx   ON chapters (scan_group_id);

CREATE UNIQUE INDEX chapters_work_number_scan_uq
    ON chapters (work_id, chapter_number, scan_group_id)
    WHERE scan_group_id IS NOT NULL;

CREATE UNIQUE INDEX chapters_work_number_no_scan_uq
    ON chapters (work_id, chapter_number)
    WHERE scan_group_id IS NULL;

CREATE TABLE chapter_pages (
    id           INTEGER      GENERATED ALWAYS AS IDENTITY NOT NULL,
    chapter_id   INTEGER      NOT NULL,
    page_number  INTEGER      NOT NULL,
    image_url    VARCHAR(500) NOT NULL,
    width        INTEGER,
    height       INTEGER,
    CONSTRAINT chapter_pages_pkey              PRIMARY KEY (id),
    CONSTRAINT chapter_pages_chapter_page_key  UNIQUE (chapter_id, page_number),
    CONSTRAINT chapter_pages_chapter_id_fkey   FOREIGN KEY (chapter_id) REFERENCES chapters (id) ON DELETE CASCADE,
    CONSTRAINT chapter_pages_page_number_check CHECK (page_number > 0),
    CONSTRAINT chapter_pages_dimensions_check  CHECK ((width IS NULL OR width > 0) AND (height IS NULL OR height > 0))
);

-- =============================================================================
-- 5. MODULE: READING (LIBRARY AND UNIFIED READING PROGRESS)
-- =============================================================================

CREATE TABLE user_library (
    user_id               INTEGER     NOT NULL,
    work_id               INTEGER     NOT NULL,
    status                VARCHAR(20) NOT NULL DEFAULT 'reading',
    is_favorite           BOOLEAN     NOT NULL DEFAULT FALSE,
    notify_new_chapters   BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT user_library_pkey            PRIMARY KEY (user_id, work_id),
    CONSTRAINT user_library_user_id_fkey    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT user_library_work_id_fkey    FOREIGN KEY (work_id) REFERENCES works (id) ON DELETE CASCADE,
    CONSTRAINT user_library_status_check    CHECK (status IN ('reading','plan_to_read','completed','on_hold','dropped'))
);

CREATE INDEX user_library_user_status_idx ON user_library (user_id, status);
CREATE INDEX user_library_work_notify_idx ON user_library (work_id) WHERE notify_new_chapters = TRUE;

-- Combines reading history and chapter progress in one atomic table.
CREATE TABLE chapter_read_progress (
    user_id         INTEGER     NOT NULL,
    work_id         INTEGER     NOT NULL,
    chapter_id      INTEGER     NOT NULL,
    last_page_read  INTEGER     NOT NULL DEFAULT 1,
    is_completed    BOOLEAN     NOT NULL DEFAULT FALSE,
    read_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chapter_read_progress_pkey              PRIMARY KEY (user_id, chapter_id),
    CONSTRAINT chapter_read_progress_user_id_fkey      FOREIGN KEY (user_id)    REFERENCES users (id)    ON DELETE CASCADE,
    CONSTRAINT chapter_read_progress_work_id_fkey      FOREIGN KEY (work_id)    REFERENCES works (id)    ON DELETE CASCADE,
    CONSTRAINT chapter_read_progress_chapter_id_fkey   FOREIGN KEY (chapter_id) REFERENCES chapters (id) ON DELETE CASCADE,
    CONSTRAINT chapter_read_progress_page_check        CHECK (last_page_read >= 1)
);

CREATE INDEX chapter_read_progress_user_read_at_idx ON chapter_read_progress (user_id, read_at DESC);
CREATE INDEX chapter_read_progress_user_work_idx    ON chapter_read_progress (user_id, work_id, read_at DESC);

-- =============================================================================
-- 6. MODULE: COMMUNITY
-- =============================================================================

CREATE TABLE work_ratings (
    user_id     INTEGER      NOT NULL,
    work_id     INTEGER      NOT NULL,
    score       NUMERIC(3,1) NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT work_ratings_pkey           PRIMARY KEY (user_id, work_id),
    CONSTRAINT work_ratings_user_id_fkey   FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT work_ratings_work_id_fkey   FOREIGN KEY (work_id) REFERENCES works (id) ON DELETE CASCADE,
    CONSTRAINT work_ratings_score_check    CHECK (score >= 1.0 AND score <= 10.0)
);

CREATE INDEX work_ratings_work_id_idx ON work_ratings (work_id);
CREATE INDEX work_ratings_updated_at_work_id_idx ON work_ratings (updated_at, work_id);

CREATE TABLE comments (
    id              INTEGER     GENERATED ALWAYS AS IDENTITY NOT NULL,
    user_id         INTEGER     NOT NULL,
    work_id         INTEGER     NOT NULL,
    chapter_id      INTEGER,
    parent_id       INTEGER,
    content         TEXT        NOT NULL,
    is_spoiler      BOOLEAN     NOT NULL DEFAULT FALSE,
    likes_count     INTEGER     NOT NULL DEFAULT 0,
    dislikes_count  INTEGER     NOT NULL DEFAULT 0,
    is_deleted      BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT comments_pkey             PRIMARY KEY (id),
    CONSTRAINT comments_user_id_fkey     FOREIGN KEY (user_id)    REFERENCES users (id)    ON DELETE CASCADE,
    CONSTRAINT comments_work_id_fkey     FOREIGN KEY (work_id)    REFERENCES works (id)    ON DELETE CASCADE,
    CONSTRAINT comments_chapter_id_fkey  FOREIGN KEY (chapter_id) REFERENCES chapters (id) ON DELETE CASCADE,
    CONSTRAINT comments_parent_id_fkey   FOREIGN KEY (parent_id)  REFERENCES comments (id) ON DELETE CASCADE
);

CREATE INDEX comments_work_id_idx     ON comments (work_id, created_at DESC)    WHERE parent_id IS NULL;
CREATE INDEX comments_chapter_id_idx  ON comments (chapter_id, created_at DESC) WHERE parent_id IS NULL;
CREATE INDEX comments_parent_id_idx   ON comments (parent_id, created_at ASC);
CREATE INDEX comments_user_id_idx     ON comments (user_id, created_at DESC);

CREATE TABLE comment_reactions (
    user_id     INTEGER     NOT NULL,
    comment_id  INTEGER     NOT NULL,
    reaction    SMALLINT    NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT comment_reactions_pkey            PRIMARY KEY (user_id, comment_id),
    CONSTRAINT comment_reactions_user_id_fkey    FOREIGN KEY (user_id)    REFERENCES users (id)    ON DELETE CASCADE,
    CONSTRAINT comment_reactions_comment_id_fkey FOREIGN KEY (comment_id) REFERENCES comments (id) ON DELETE CASCADE,
    CONSTRAINT comment_reactions_check           CHECK (reaction IN (1, -1))
);

CREATE INDEX comment_reactions_comment_id_idx ON comment_reactions (comment_id);

CREATE TABLE user_follows (
    follower_id   INTEGER     NOT NULL,
    following_id  INTEGER     NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT user_follows_pkey              PRIMARY KEY (follower_id, following_id),
    CONSTRAINT user_follows_follower_id_fkey  FOREIGN KEY (follower_id)  REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT user_follows_following_id_fkey FOREIGN KEY (following_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT user_follows_no_self           CHECK (follower_id <> following_id)
);

CREATE INDEX user_follows_following_idx ON user_follows (following_id);

-- =============================================================================
-- 7. MODULE: RANKING & PLATFORM
-- =============================================================================

CREATE TABLE work_daily_stats (
    id                INTEGER GENERATED ALWAYS AS IDENTITY NOT NULL,
    work_id           INTEGER NOT NULL,
    stat_date         DATE    NOT NULL DEFAULT CURRENT_DATE,
    views_count       INTEGER NOT NULL DEFAULT 0,
    bookmarks_gained  INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT work_daily_stats_pkey             PRIMARY KEY (id),
    CONSTRAINT work_daily_stats_work_date_key    UNIQUE (work_id, stat_date),
    CONSTRAINT work_daily_stats_work_id_fkey     FOREIGN KEY (work_id) REFERENCES works (id) ON DELETE CASCADE
);

CREATE INDEX work_daily_stats_date_views_idx ON work_daily_stats (stat_date, views_count DESC);

-- =============================================================================
-- 8. MODULE: MODERATION
-- =============================================================================

CREATE TABLE reports (
    id           INTEGER     GENERATED ALWAYS AS IDENTITY NOT NULL,
    reporter_id  INTEGER     NOT NULL,
    target_type  VARCHAR(20) NOT NULL,
    target_id    INTEGER     NOT NULL,
    reason       VARCHAR(50) NOT NULL,
    details      TEXT,
    status       VARCHAR(20) NOT NULL DEFAULT 'pending',
    resolved_by  INTEGER,
    resolved_at  TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT reports_pkey                PRIMARY KEY (id),
    CONSTRAINT reports_reporter_id_fkey    FOREIGN KEY (reporter_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT reports_resolved_by_fkey    FOREIGN KEY (resolved_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT reports_target_type_check   CHECK (target_type IN ('work','chapter','comment','user','scan_group')),
    CONSTRAINT reports_status_check        CHECK (status IN ('pending','reviewing','resolved','dismissed'))
);

CREATE INDEX reports_status_idx  ON reports (status, created_at DESC);
CREATE INDEX reports_target_idx  ON reports (target_type, target_id);
CREATE UNIQUE INDEX reports_reporter_target_open_uq
    ON reports (reporter_id, target_type, target_id)
    WHERE status IN ('pending', 'reviewing');

-- =============================================================================
-- 9. MODULE: NOTIFICATIONS
-- =============================================================================

CREATE TABLE notifications (
    id          INTEGER      GENERATED ALWAYS AS IDENTITY NOT NULL,
    user_id     INTEGER      NOT NULL,
    type        VARCHAR(30)  NOT NULL,
    category    VARCHAR(20)  NOT NULL DEFAULT 'activity',
    title       VARCHAR(200) NOT NULL,
    message     TEXT,
    link_url    VARCHAR(500),
    is_read     BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    read_at     TIMESTAMPTZ,
    CONSTRAINT notifications_pkey           PRIMARY KEY (id),
    CONSTRAINT notifications_user_id_fkey   FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT notifications_category_check CHECK (category IN ('system','activity')),
    CONSTRAINT notifications_type_check     CHECK (type IN
        ('new_chapter','comment_reply','mention','system','report_resolved'))
);

CREATE INDEX notifications_user_unread_idx   ON notifications (user_id, created_at DESC) WHERE is_read = FALSE;
CREATE INDEX notifications_user_created_idx  ON notifications (user_id, created_at DESC);

-- =============================================================================
-- 10. MODULE: AUDIT LOG
-- =============================================================================

CREATE TABLE audit_log (
    id           BIGINT       GENERATED ALWAYS AS IDENTITY NOT NULL,
    actor_id     INTEGER,
    action       VARCHAR(50)  NOT NULL,
    target_type  VARCHAR(30),
    target_id    INTEGER,
    metadata     JSONB,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT audit_log_pkey         PRIMARY KEY (id),
    CONSTRAINT audit_log_actor_fkey   FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX audit_log_actor_idx   ON audit_log (actor_id, created_at DESC);
CREATE INDEX audit_log_target_idx  ON audit_log (target_type, target_id);

-- =============================================================================
-- 11. MAINTENANCE AND INTEGRITY FUNCTIONS
-- =============================================================================

-- 11.1 Synchronize, inherit, and validate work_id, chapter_id, and parent_id for comments.
CREATE OR REPLACE FUNCTION validate_and_sync_comment()
RETURNS TRIGGER AS $$
DECLARE
    v_chapter_work_id INTEGER;
    v_parent_work_id  INTEGER;
    v_parent_chap_id  INTEGER;
    v_parent_deleted  BOOLEAN;
BEGIN
    IF NEW.parent_id IS NOT NULL THEN
        IF NEW.id IS NOT NULL AND NEW.parent_id = NEW.id THEN
            RAISE EXCEPTION 'Un comentario no puede ser padre de sí mismo';
        END IF;

        SELECT work_id, chapter_id, is_deleted
        INTO v_parent_work_id, v_parent_chap_id, v_parent_deleted
        FROM comments WHERE id = NEW.parent_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'El comentario padre % no existe', NEW.parent_id;
        END IF;

        IF v_parent_deleted THEN
            RAISE EXCEPTION 'No se puede responder a un comentario eliminado';
        END IF;

        IF NEW.work_id IS NULL THEN
            NEW.work_id := v_parent_work_id;
        END IF;

        IF NEW.chapter_id IS NULL THEN
            NEW.chapter_id := v_parent_chap_id;
        END IF;

        IF v_parent_work_id <> NEW.work_id OR v_parent_chap_id IS DISTINCT FROM NEW.chapter_id THEN
            RAISE EXCEPTION 'La respuesta debe pertenecer a la misma obra/capítulo que el comentario padre';
        END IF;
    END IF;

    IF NEW.chapter_id IS NOT NULL THEN
        SELECT work_id INTO v_chapter_work_id FROM chapters WHERE id = NEW.chapter_id;
        IF v_chapter_work_id IS NULL THEN
            RAISE EXCEPTION 'El capítulo % no existe', NEW.chapter_id;
        END IF;
        IF NEW.work_id IS NOT NULL AND NEW.work_id <> v_chapter_work_id THEN
            RAISE EXCEPTION 'work_id (%) no coincide con el work_id del capítulo (%)', NEW.work_id, v_chapter_work_id;
        END IF;
        NEW.work_id := v_chapter_work_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 11.2 Synchronize and validate work_id in chapter_read_progress from chapters.
CREATE OR REPLACE FUNCTION sync_read_progress_work_id()
RETURNS TRIGGER AS $$
DECLARE
    v_chapter_work_id INTEGER;
BEGIN
    SELECT work_id INTO v_chapter_work_id FROM chapters WHERE id = NEW.chapter_id;
    IF v_chapter_work_id IS NULL THEN
        RAISE EXCEPTION 'El capítulo % no existe', NEW.chapter_id;
    END IF;
    IF NEW.work_id IS NOT NULL AND NEW.work_id <> v_chapter_work_id THEN
        RAISE EXCEPTION 'work_id (%) no coincide con el work_id del capítulo (%)', NEW.work_id, v_chapter_work_id;
    END IF;
    NEW.work_id := v_chapter_work_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 11.3 Incrementally maintain each work's rating aggregate.
CREATE OR REPLACE FUNCTION recalc_work_rating()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE works
        SET rating_sum = rating_sum + NEW.score,
            rating_count = rating_count + 1,
            rating_avg = ROUND((rating_sum + NEW.score) / (rating_count + 1), 2)
        WHERE id = NEW.work_id;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE works
        SET rating_sum = rating_sum - OLD.score,
            rating_count = rating_count - 1,
            rating_avg = CASE
                WHEN rating_count > 1
                    THEN ROUND((rating_sum - OLD.score) / (rating_count - 1), 2)
                ELSE 0.00
            END
        WHERE id = OLD.work_id;
    ELSIF OLD.work_id = NEW.work_id THEN
        IF OLD.score IS DISTINCT FROM NEW.score THEN
            UPDATE works
            SET rating_sum = rating_sum + NEW.score - OLD.score,
                rating_avg = CASE
                    WHEN rating_count > 0
                        THEN ROUND((rating_sum + NEW.score - OLD.score) / rating_count, 2)
                    ELSE 0.00
                END
            WHERE id = NEW.work_id;
        END IF;
    ELSE
        UPDATE works
        SET rating_sum = rating_sum - OLD.score,
            rating_count = rating_count - 1,
            rating_avg = CASE
                WHEN rating_count > 1
                    THEN ROUND((rating_sum - OLD.score) / (rating_count - 1), 2)
                ELSE 0.00
            END
        WHERE id = OLD.work_id;

        UPDATE works
        SET rating_sum = rating_sum + NEW.score,
            rating_count = rating_count + 1,
            rating_avg = ROUND((rating_sum + NEW.score) / (rating_count + 1), 2)
        WHERE id = NEW.work_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 11.4 Incrementally update comment like and dislike counts in O(1) time.
CREATE OR REPLACE FUNCTION recalc_comment_reactions()
RETURNS TRIGGER AS $$
DECLARE
    v_comment_id INTEGER;
    v_like_delta INTEGER := 0;
    v_dislike_delta INTEGER := 0;
BEGIN
    v_comment_id := COALESCE(NEW.comment_id, OLD.comment_id);

    IF TG_OP = 'INSERT' THEN
        IF NEW.reaction = 1 THEN v_like_delta := 1; ELSE v_dislike_delta := 1; END IF;
    ELSIF TG_OP = 'DELETE' THEN
        IF OLD.reaction = 1 THEN v_like_delta := -1; ELSE v_dislike_delta := -1; END IF;
    ELSIF TG_OP = 'UPDATE' AND OLD.reaction <> NEW.reaction THEN
        IF NEW.reaction = 1 THEN
            v_like_delta := 1;
            v_dislike_delta := -1;
        ELSE
            v_like_delta := -1;
            v_dislike_delta := 1;
        END IF;
    END IF;

    IF v_like_delta <> 0 OR v_dislike_delta <> 0 THEN
        UPDATE comments
        SET likes_count    = GREATEST(0, likes_count + v_like_delta),
            dislikes_count = GREATEST(0, dislikes_count + v_dislike_delta)
        WHERE id = v_comment_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 11.5 Incrementally update works.bookmarks_count and daily bookmark stats in O(1) time.
CREATE OR REPLACE FUNCTION recalc_work_bookmarks()
RETURNS TRIGGER AS $$
DECLARE
    v_work_id INTEGER;
    v_delta   INTEGER := 0;
BEGIN
    v_work_id := COALESCE(NEW.work_id, OLD.work_id);

    IF TG_OP = 'INSERT' AND NEW.is_favorite THEN
        v_delta := 1;
    ELSIF TG_OP = 'DELETE' AND OLD.is_favorite THEN
        v_delta := -1;
    ELSIF TG_OP = 'UPDATE' AND OLD.is_favorite IS DISTINCT FROM NEW.is_favorite THEN
        v_delta := CASE WHEN NEW.is_favorite THEN 1 ELSE -1 END;
    END IF;

    IF v_delta <> 0 THEN
        UPDATE works
        SET bookmarks_count = GREATEST(0, bookmarks_count + v_delta)
        WHERE id = v_work_id;

        INSERT INTO work_daily_stats (work_id, stat_date, views_count, bookmarks_gained)
        VALUES (v_work_id, (NOW() AT TIME ZONE 'UTC')::date, 0, GREATEST(0, v_delta))
        ON CONFLICT (work_id, stat_date)
        DO UPDATE SET bookmarks_gained = GREATEST(0, work_daily_stats.bookmarks_gained + v_delta);
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 11.6 Update works.latest_chapter_at without an extra scan on INSERT.
CREATE OR REPLACE FUNCTION update_work_latest_chapter()
RETURNS TRIGGER AS $$
DECLARE
    v_work_id INTEGER;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.is_published THEN
            UPDATE works
            SET latest_chapter_at = COALESCE(NEW.published_at, NOW())
            WHERE id = NEW.work_id
              AND (
                  latest_chapter_at IS NULL
                  OR COALESCE(NEW.published_at, NOW()) > latest_chapter_at
              );
        END IF;
        RETURN NULL;
    END IF;

    v_work_id := COALESCE(NEW.work_id, OLD.work_id);

    UPDATE works
    SET latest_chapter_at = (
        SELECT MAX(published_at)
        FROM chapters
        WHERE work_id = v_work_id
          AND is_published = TRUE
    )
    WHERE id = v_work_id;

    -- If an UPDATE moves a chapter, recalculate the previous work as well.
    IF TG_OP = 'UPDATE' AND OLD.work_id <> NEW.work_id THEN
        UPDATE works
        SET latest_chapter_at = (
            SELECT MAX(published_at)
            FROM chapters
            WHERE work_id = OLD.work_id
              AND is_published = TRUE
        )
        WHERE id = OLD.work_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 12. TRIGGERS: updated_at AND VALIDATION
-- =============================================================================

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users                 FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_scan_groups_updated_at
    BEFORE UPDATE ON scan_groups           FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_works_updated_at
    BEFORE UPDATE ON works                 FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_chapters_updated_at
    BEFORE UPDATE ON chapters              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_library_updated_at
    BEFORE UPDATE ON user_library          FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_work_ratings_updated_at
    BEFORE UPDATE ON work_ratings          FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_comments_updated_at
    BEFORE UPDATE ON comments              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_comment_reactions_updated_at
    BEFORE UPDATE ON comment_reactions     FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_chapter_read_progress_updated_at
    BEFORE UPDATE ON chapter_read_progress FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_comments_validate_sync
    BEFORE INSERT OR UPDATE OF work_id, chapter_id, parent_id ON comments
    FOR EACH ROW EXECUTE FUNCTION validate_and_sync_comment();

CREATE TRIGGER trg_read_progress_sync_work
    BEFORE INSERT OR UPDATE OF chapter_id, work_id ON chapter_read_progress
    FOR EACH ROW EXECUTE FUNCTION sync_read_progress_work_id();

-- =============================================================================
-- 13. TRIGGERS: COUNTERS AND STATUS MAINTENANCE
-- =============================================================================

CREATE TRIGGER trg_work_ratings_ins AFTER INSERT ON work_ratings
    FOR EACH ROW EXECUTE FUNCTION recalc_work_rating();
CREATE TRIGGER trg_work_ratings_upd AFTER UPDATE OF score, work_id ON work_ratings
    FOR EACH ROW EXECUTE FUNCTION recalc_work_rating();
CREATE TRIGGER trg_work_ratings_del AFTER DELETE ON work_ratings
    FOR EACH ROW EXECUTE FUNCTION recalc_work_rating();

CREATE TRIGGER trg_comment_reactions_ins AFTER INSERT ON comment_reactions
    FOR EACH ROW EXECUTE FUNCTION recalc_comment_reactions();
CREATE TRIGGER trg_comment_reactions_upd AFTER UPDATE OF reaction ON comment_reactions
    FOR EACH ROW EXECUTE FUNCTION recalc_comment_reactions();
CREATE TRIGGER trg_comment_reactions_del AFTER DELETE ON comment_reactions
    FOR EACH ROW EXECUTE FUNCTION recalc_comment_reactions();

CREATE TRIGGER trg_user_library_favorite_ins
    AFTER INSERT OR UPDATE OF is_favorite ON user_library
    FOR EACH ROW EXECUTE FUNCTION recalc_work_bookmarks();
CREATE TRIGGER trg_user_library_favorite_del
    AFTER DELETE ON user_library
    FOR EACH ROW EXECUTE FUNCTION recalc_work_bookmarks();

CREATE TRIGGER trg_chapters_latest_ins
    AFTER INSERT ON chapters
    FOR EACH ROW EXECUTE FUNCTION update_work_latest_chapter();
CREATE TRIGGER trg_chapters_latest_upd
    AFTER UPDATE OF is_published, published_at, work_id ON chapters
    FOR EACH ROW EXECUTE FUNCTION update_work_latest_chapter();
CREATE TRIGGER trg_chapters_latest_del
    AFTER DELETE ON chapters
    FOR EACH ROW EXECUTE FUNCTION update_work_latest_chapter();

-- =============================================================================
-- 14. SEED DATA
-- =============================================================================

INSERT INTO roles (name, display_name, description) VALUES
    ('reader',    'Lector',         'Usuario estándar que lee, guarda obras y comenta'),
    ('uploader',  'Uploader',       'Puede crear obras y subir capítulos'),
    ('moderator', 'Moderador',      'Puede revisar reportes, ocultar comentarios y gestionar contenido'),
    ('admin',     'Administrador',  'Control total de la plataforma, usuarios y roles')
ON CONFLICT (name) DO NOTHING;

INSERT INTO scan_roles (name, display_name) VALUES
    ('leader',      'Líder'),
    ('translator',  'Traductor'),
    ('cleaner',     'Cleaner'),
    ('typesetter',  'Typesetter'),
    ('proofreader', 'Corrector'),
    ('member',      'Miembro')
ON CONFLICT (name) DO NOTHING;

INSERT INTO genres (name, slug) VALUES
    ('Acción',              'accion'),
    ('Aventura',            'aventura'),
    ('Fantasía',            'fantasia'),
    ('Romance',             'romance'),
    ('Drama',               'drama'),
    ('Artes Marciales',     'artes-marciales'),
    ('Reencarnación',       'reencarnacion'),
    ('Isekai',              'isekai'),
    ('Sistema',             'sistema'),
    ('Horror',              'horror'),
    ('Misterio',            'misterio'),
    ('Ciencia Ficción',     'ciencia-ficcion'),
    ('Recuentos de la Vida','slice-of-life'),
    ('Comedia',             'comedia')
ON CONFLICT (slug) DO NOTHING;

