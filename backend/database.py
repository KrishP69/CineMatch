"""
CineMatch Relational Database Engine (SQLite + PostgreSQL)
Uses PostgreSQL automatically when DATABASE_URL is configured (e.g., Supabase or Neon)
for persistent storage across Render restarts/deploys, and falls back to local SQLite
(`backend/data/cinematch.db` with WAL mode and foreign keys) otherwise.
"""

import os
import re
import sqlite3
import json
import logging
from contextlib import contextmanager

logger = logging.getLogger(__name__)

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "cinematch.db")
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = "postgresql://" + DATABASE_URL[len("postgres://"):]

IS_POSTGRES = DATABASE_URL.startswith("postgresql://")


class _HybridRow(dict):
    """Supports both dict-style (row['col']) and tuple-style (row[0]) access like sqlite3.Row."""
    def __init__(self, columns, values):
        super().__init__(zip(columns, values))
        self._values = tuple(values)

    def __getitem__(self, key):
        if isinstance(key, int):
            return self._values[key]
        return super().__getitem__(key)

    def keys(self):
        return super().keys()


def _translate_sql_for_postgres(sql: str) -> str:
    """Translates common SQLite SQL idioms to PostgreSQL."""
    out = sql.replace("?", "%s")
    out = re.sub(r"\bINTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b", "SERIAL PRIMARY KEY", out, flags=re.IGNORECASE)
    out = re.sub(r"\bBOOLEAN\s+DEFAULT\s+0\b", "BOOLEAN DEFAULT FALSE", out, flags=re.IGNORECASE)
    out = re.sub(r"\bBOOLEAN\s+DEFAULT\s+1\b", "BOOLEAN DEFAULT TRUE", out, flags=re.IGNORECASE)
    # SQLite LIKE is case-insensitive for ASCII; use ILIKE on PostgreSQL for parity
    out = re.sub(r"\bLIKE\b", "ILIKE", out, flags=re.IGNORECASE)
    # Translate SQLite INSERT OR IGNORE INTO ... -> INSERT INTO ... ON CONFLICT DO NOTHING
    if re.search(r"^\s*INSERT\s+OR\s+IGNORE\s+INTO\b", out, flags=re.IGNORECASE):
        out = re.sub(r"^\s*INSERT\s+OR\s+IGNORE\s+INTO\b", "INSERT INTO", out, flags=re.IGNORECASE)
        stripped = out.rstrip().rstrip(";")
        if "ON CONFLICT" not in stripped.upper():
            out = stripped + " ON CONFLICT DO NOTHING"
    return out


class _PgCursorWrapper:
    def __init__(self, raw_cursor):
        self._cur = raw_cursor
        self.lastrowid = None

    def execute(self, sql, params=None):
        s_strip = sql.strip()
        if s_strip.upper().startswith("PRAGMA"):
            return self
        pg_sql = _translate_sql_for_postgres(sql)
        is_insert = s_strip.upper().startswith("INSERT") and "RETURNING " not in pg_sql.upper()
        # Append RETURNING id for single-row inserts on tables with id PK so lastrowid works
        if is_insert and "ON CONFLICT DO NOTHING" not in pg_sql.upper():
            try:
                self._cur.execute(pg_sql.rstrip().rstrip(";") + " RETURNING id", params or ())
                row = self._cur.fetchone()
                self.lastrowid = row[0] if row else None
                return self
            except Exception:
                # Table may not have an `id` column; rollback savepoint only not safe if aborted
                raise
        self._cur.execute(pg_sql, params or ())
        return self

    def fetchone(self):
        row = self._cur.fetchone()
        if row is None:
            return None
        cols = [d[0] for d in self._cur.description] if self._cur.description else []
        return _HybridRow(cols, row)

    def fetchall(self):
        rows = self._cur.fetchall()
        cols = [d[0] for d in self._cur.description] if self._cur.description else []
        return [_HybridRow(cols, r) for r in rows]


class _PgConnWrapper:
    def __init__(self, raw_conn):
        self._conn = raw_conn

    def cursor(self):
        return _PgCursorWrapper(self._conn.cursor())

    def execute(self, sql, params=None):
        cur = self.cursor()
        cur.execute(sql, params)
        return cur

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    def close(self):
        self._conn.close()


@contextmanager
def get_db():
    """Provides a transactional DB connection (PostgreSQL if DATABASE_URL is set, else SQLite)."""
    if IS_POSTGRES:
        import psycopg2
        raw_conn = psycopg2.connect(DATABASE_URL, connect_timeout=15)
        conn = _PgConnWrapper(raw_conn)
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
        return

    conn = sqlite3.connect(DB_PATH, timeout=20.0)
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def init_db():
    """Initializes schema and tables."""
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    with get_db() as conn:
        cursor = conn.cursor()

        # 1. Users Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            avatar TEXT DEFAULT '🎬',
            role TEXT DEFAULT 'user',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        # 2. Movies Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS movies (
            id INTEGER PRIMARY KEY, -- Matches TMDB ID
            title TEXT NOT NULL,
            original_title TEXT,
            overview TEXT,
            genres TEXT, -- JSON array of genre names
            release_date TEXT,
            release_year INTEGER,
            runtime INTEGER,
            poster_path TEXT,
            backdrop_path TEXT,
            tmdb_rating REAL,
            tmdb_vote_count INTEGER,
            popularity REAL,
            keywords TEXT, -- JSON array or space-separated
            director TEXT,
            cast_json TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        # 3. External Ratings Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS external_ratings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
            source TEXT NOT NULL, -- 'TMDB' or 'IMDb' (authorized)
            rating REAL NOT NULL,
            vote_count INTEGER NOT NULL,
            last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(movie_id, source)
        );
        """)

        # 4. User Ratings Table (1 - 10)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS user_ratings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
            rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 10),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, movie_id)
        );
        """)

        # 5. External Reviews Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS external_reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
            author TEXT NOT NULL,
            content TEXT NOT NULL,
            rating REAL,
            url TEXT,
            created_at TEXT
        );
        """)

        # 6. User Reviews Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS user_reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 10),
            sentiment TEXT NOT NULL CHECK (sentiment IN ('positive', 'neutral', 'negative')),
            sentiment_score REAL NOT NULL,
            contains_spoilers BOOLEAN DEFAULT 0,
            helpful_count INTEGER DEFAULT 0,
            unhelpful_count INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        # 7. Review Helpful / Unhelpful Votes
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS review_votes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            review_id INTEGER NOT NULL REFERENCES user_reviews(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            vote_type INTEGER NOT NULL CHECK (vote_type IN (1, -1)), -- 1 for helpful, -1 for unhelpful
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(review_id, user_id)
        );
        """)

        # 8. Review Moderation Reports
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS review_reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            review_id INTEGER NOT NULL REFERENCES user_reviews(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            reason TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        # 9. Watchlist
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS watchlist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
            added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, movie_id)
        );
        """)

        # 10. Watch History (Already Watched)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS watch_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
            watched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            is_completed BOOLEAN DEFAULT 1,
            UNIQUE(user_id, movie_id)
        );
        """)

        # 11. User Preferences & Taste Profile
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS user_preferences (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            favorite_genres TEXT, -- JSON
            current_mood TEXT,
            viewing_style TEXT,
            preferred_language TEXT DEFAULT 'Any',
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        # -------------------------------------------------------------
        # TV SHOWS CORE TABLES
        # -------------------------------------------------------------
        # 12. TV Shows Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS tv_shows (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tmdb_id INTEGER UNIQUE NOT NULL,
            name TEXT NOT NULL,
            original_name TEXT,
            overview TEXT,
            poster_path TEXT,
            backdrop_path TEXT,
            first_air_date TEXT,
            last_air_date TEXT,
            status TEXT,
            original_language TEXT,
            origin_country TEXT, -- JSON array of country codes
            number_of_seasons INTEGER DEFAULT 1,
            number_of_episodes INTEGER DEFAULT 0,
            tmdb_rating REAL DEFAULT 0.0,
            tmdb_vote_count INTEGER DEFAULT 0,
            popularity REAL DEFAULT 0.0,
            genres TEXT, -- JSON array of genre strings or objects
            creators TEXT, -- JSON array of creator names
            networks TEXT, -- JSON array of network names
            metadata_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        # 13. TV Seasons Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS tv_seasons (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tv_show_id INTEGER NOT NULL REFERENCES tv_shows(id) ON DELETE CASCADE,
            tmdb_season_id INTEGER UNIQUE,
            season_number INTEGER NOT NULL,
            name TEXT,
            overview TEXT,
            poster_path TEXT,
            air_date TEXT,
            episode_count INTEGER DEFAULT 0,
            UNIQUE(tv_show_id, season_number)
        );
        """)

        # 14. TV Episodes Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS tv_episodes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tv_season_id INTEGER NOT NULL REFERENCES tv_seasons(id) ON DELETE CASCADE,
            tmdb_episode_id INTEGER UNIQUE,
            episode_number INTEGER NOT NULL,
            name TEXT,
            overview TEXT,
            air_date TEXT,
            runtime INTEGER,
            still_path TEXT,
            vote_average REAL DEFAULT 0.0,
            UNIQUE(tv_season_id, episode_number)
        );
        """)

        # -------------------------------------------------------------
        # TV SHOWS USER INTERACTION TABLES
        # -------------------------------------------------------------
        # 15. TV User Ratings (1 - 10)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS tv_user_ratings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            tv_show_id INTEGER NOT NULL REFERENCES tv_shows(id) ON DELETE CASCADE,
            rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 10),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, tv_show_id)
        );
        """)

        # 16. TV User Reviews
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS tv_user_reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            tv_show_id INTEGER NOT NULL REFERENCES tv_shows(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 10),
            sentiment TEXT NOT NULL CHECK (sentiment IN ('positive', 'neutral', 'negative')),
            sentiment_score REAL NOT NULL,
            contains_spoilers BOOLEAN DEFAULT 0,
            helpful_count INTEGER DEFAULT 0,
            unhelpful_count INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        # 17. TV Review Helpful / Unhelpful Votes
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS tv_review_votes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            review_id INTEGER NOT NULL REFERENCES tv_user_reviews(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            vote_type INTEGER NOT NULL CHECK (vote_type IN (1, -1)),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(review_id, user_id)
        );
        """)

        # 18. TV Review Moderation Reports
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS tv_review_reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            review_id INTEGER NOT NULL REFERENCES tv_user_reviews(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            reason TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        # 19. TV Watchlist
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS tv_watchlist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            tv_show_id INTEGER NOT NULL REFERENCES tv_shows(id) ON DELETE CASCADE,
            added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, tv_show_id)
        );
        """)

        # 20. TV Watch Progress
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS tv_watch_progress (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            tv_show_id INTEGER NOT NULL REFERENCES tv_shows(id) ON DELETE CASCADE,
            status TEXT NOT NULL CHECK (status IN ('watching', 'completed', 'dropped', 'plan_to_watch')),
            watched_season INTEGER DEFAULT 1,
            watched_episode INTEGER DEFAULT 0,
            last_watched_episode TEXT, -- episode name or S01E01 descriptor
            last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, tv_show_id)
        );
        """)

        # 20b. Per-Episode TV Watch Progress (individual checkmarks & completion %)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS tv_episode_progress (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            tv_show_id INTEGER NOT NULL REFERENCES tv_shows(id) ON DELETE CASCADE,
            season_number INTEGER NOT NULL,
            episode_number INTEGER NOT NULL,
            watched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, tv_show_id, season_number, episode_number)
        );
        """)

        # 21. Daily Movie Releases Feed (Upcoming / Now Playing / Trending)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS movie_releases (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
            feed_type TEXT NOT NULL CHECK (feed_type IN ('upcoming', 'now_playing', 'trending')),
            region TEXT NOT NULL DEFAULT 'IN',
            release_date TEXT,
            popularity REAL DEFAULT 0.0,
            synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(movie_id, feed_type, region)
        );
        """)

        # 22. Catalog Sync Log (tracks daily 12:00 AM IST updates)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS catalog_sync_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            completed_at TIMESTAMP,
            status TEXT NOT NULL CHECK (status IN ('running', 'success', 'partial', 'failed')),
            region TEXT DEFAULT 'IN',
            now_playing_count INTEGER DEFAULT 0,
            upcoming_count INTEGER DEFAULT 0,
            trending_count INTEGER DEFAULT 0,
            movies_upserted INTEGER DEFAULT 0,
            last_error TEXT
        );
        """)

        # Indexes for query performance
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_movies_year ON movies(release_year);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_movies_rating ON movies(tmdb_rating);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_user_ratings_movie ON user_ratings(movie_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_user_ratings_user ON user_ratings(user_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_user_reviews_movie ON user_reviews(movie_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_user_reviews_user ON user_reviews(user_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_watchlist_user ON watchlist(user_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_watch_history_user ON watch_history(user_id);")

        # TV Indexes
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_shows_tmdb ON tv_shows(tmdb_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_shows_first_air ON tv_shows(first_air_date);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_shows_popularity ON tv_shows(popularity);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_shows_rating ON tv_shows(tmdb_rating);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_seasons_show ON tv_seasons(tv_show_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_seasons_tmdb ON tv_seasons(tmdb_season_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_episodes_season ON tv_episodes(tv_season_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_episodes_tmdb ON tv_episodes(tmdb_episode_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_user_ratings_show ON tv_user_ratings(tv_show_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_user_ratings_user ON tv_user_ratings(user_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_user_reviews_show ON tv_user_reviews(tv_show_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_user_reviews_user ON tv_user_reviews(user_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_watchlist_user ON tv_watchlist(user_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_watchlist_show ON tv_watchlist(tv_show_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_progress_user ON tv_watch_progress(user_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_progress_show ON tv_watch_progress(tv_show_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_tv_ep_progress_user_show ON tv_episode_progress(user_id, tv_show_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_movie_releases_feed ON movie_releases(feed_type, release_date);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_movie_releases_movie ON movie_releases(movie_id);")

        backend_label = "PostgreSQL" if IS_POSTGRES else "SQLite"
        logger.info(f"Initialized CineMatch {backend_label} database schema successfully.")

def seed_movies_from_json():
    """Seeds the database movies table from movies.json if empty."""
    json_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "movies.json")
    if not os.path.exists(json_path):
        return

    with get_db() as conn:
        count = conn.execute("SELECT COUNT(*) FROM movies").fetchone()[0]
        if count > 0:
            return # Already seeded

        with open(json_path, "r", encoding="utf-8") as f:
            movies = json.load(f)

        for m in movies:
            mid = int(m["id"])
            title = m.get("title", "")
            original_title = m.get("original_title", title)
            overview = m.get("overview", "")
            genres = json.dumps(m.get("genres", []))
            release_date = m.get("release_date", "")
            release_year = int(m.get("release_year") or (release_date[:4] if release_date else 2000))
            runtime = int(m.get("runtime", 120))
            poster_path = m.get("poster_path", "")
            backdrop_path = m.get("backdrop_path", "")
            tmdb_rating = float(m.get("vote_average", 7.5))
            tmdb_vote_count = int(m.get("vote_count", 1000))
            popularity = float(m.get("popularity", 50.0))
            keywords = json.dumps(m.get("keywords", []))
            director = m.get("director", "")
            cast_json = json.dumps(m.get("cast", []))

            conn.execute("""
            INSERT INTO movies (
                id, title, original_title, overview, genres, release_date, release_year,
                runtime, poster_path, backdrop_path, tmdb_rating, tmdb_vote_count,
                popularity, keywords, director, cast_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                title = excluded.title,
                original_title = excluded.original_title,
                overview = excluded.overview,
                genres = excluded.genres,
                release_date = excluded.release_date,
                release_year = excluded.release_year,
                runtime = excluded.runtime,
                poster_path = excluded.poster_path,
                backdrop_path = excluded.backdrop_path,
                tmdb_rating = excluded.tmdb_rating,
                tmdb_vote_count = excluded.tmdb_vote_count,
                popularity = excluded.popularity,
                keywords = excluded.keywords,
                director = excluded.director,
                cast_json = excluded.cast_json
            """, (
                mid, title, original_title, overview, genres, release_date, release_year,
                runtime, poster_path, backdrop_path, tmdb_rating, tmdb_vote_count,
                popularity, keywords, director, cast_json
            ))

            # Also seed TMDB external rating
            conn.execute("""
            INSERT INTO external_ratings (movie_id, source, rating, vote_count)
            VALUES (?, 'TMDB', ?, ?)
            ON CONFLICT(movie_id, source) DO UPDATE SET
                rating = excluded.rating,
                vote_count = excluded.vote_count,
                last_updated = CURRENT_TIMESTAMP
            """, (mid, tmdb_rating, tmdb_vote_count))

        logger.info(f"Seeded {len(movies)} movies into database.")


def seed_tv_from_sqlite_if_empty():
    """
    When running on a fresh PostgreSQL database with 0 tv_shows rows, bulk-copies
    the bundled tv_shows, tv_seasons, and tv_episodes catalog from cinematch.db
    so Web Series work immediately without waiting for TMDB re-ingestion.
    """
    if not IS_POSTGRES or not os.path.exists(DB_PATH):
        return

    with get_db() as pg_conn:
        tv_count = pg_conn.execute("SELECT COUNT(*) FROM tv_shows").fetchone()[0]
        if tv_count > 0:
            return

        import psycopg2.extras
        src = sqlite3.connect(DB_PATH, timeout=10.0)
        src.row_factory = sqlite3.Row
        try:
            raw_cur = pg_conn._conn.cursor()

            # 1. tv_shows
            shows = src.execute("SELECT * FROM tv_shows ORDER BY id ASC").fetchall()
            if shows:
                cols = list(shows[0].keys())
                col_list = ", ".join(cols)
                vals = [tuple(r[c] for c in cols) for r in shows]
                psycopg2.extras.execute_values(
                    raw_cur,
                    f"INSERT INTO tv_shows ({col_list}) VALUES %s ON CONFLICT (tmdb_id) DO NOTHING",
                    vals,
                    page_size=200,
                )
                raw_cur.execute(
                    "SELECT setval(pg_get_serial_sequence('tv_shows', 'id'), COALESCE((SELECT MAX(id) FROM tv_shows), 1))"
                )

            # 2. tv_seasons
            seasons = src.execute("SELECT * FROM tv_seasons ORDER BY id ASC").fetchall()
            if seasons:
                cols = list(seasons[0].keys())
                col_list = ", ".join(cols)
                vals = [tuple(r[c] for c in cols) for r in seasons]
                psycopg2.extras.execute_values(
                    raw_cur,
                    f"INSERT INTO tv_seasons ({col_list}) VALUES %s ON CONFLICT (tv_show_id, season_number) DO NOTHING",
                    vals,
                    page_size=500,
                )
                raw_cur.execute(
                    "SELECT setval(pg_get_serial_sequence('tv_seasons', 'id'), COALESCE((SELECT MAX(id) FROM tv_seasons), 1))"
                )

            # 3. tv_episodes
            episodes = src.execute("SELECT * FROM tv_episodes ORDER BY id ASC").fetchall()
            if episodes:
                cols = list(episodes[0].keys())
                col_list = ", ".join(cols)
                vals = [tuple(r[c] for c in cols) for r in episodes]
                psycopg2.extras.execute_values(
                    raw_cur,
                    f"INSERT INTO tv_episodes ({col_list}) VALUES %s ON CONFLICT (tv_season_id, episode_number) DO NOTHING",
                    vals,
                    page_size=1000,
                )
                raw_cur.execute(
                    "SELECT setval(pg_get_serial_sequence('tv_episodes', 'id'), COALESCE((SELECT MAX(id) FROM tv_episodes), 1))"
                )

            logger.info(
                f"Seeded PostgreSQL TV catalog from SQLite: "
                f"{len(shows)} shows, {len(seasons)} seasons, {len(episodes)} episodes."
            )
        finally:
            src.close()


if __name__ == "__main__":
    init_db()
    seed_movies_from_json()
    seed_tv_from_sqlite_if_empty()
    print("Database initialization and seeding completed.")

