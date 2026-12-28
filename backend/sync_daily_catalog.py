"""
CineMatch Daily Catalog Sync Script
Scheduled daily at 12:00 AM IST (18:30 UTC) via GitHub Actions.

Fetches real, live movie data from TMDB:
  - Upcoming movies (with exact release dates)
  - New / Now Playing theatrical releases
  - Trending movies of the week

Persists atomically to:
  1. SQLite database (movies, external_ratings, movie_releases, catalog_sync_log)
  2. backend/data/daily_movies.json (fast cold-start snapshot for MovieService)
"""

import argparse
import datetime
import json
import logging
import os
import sys
import time
import requests
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)
load_dotenv(os.path.join(BASE_DIR, ".env"))

from database import get_db, init_db

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("daily_sync")

TMDB_BASE = "https://api.themoviedb.org/3"
DAILY_JSON_PATH = os.path.join(BASE_DIR, "data", "daily_movies.json")
POSTER_CDN = "https://image.tmdb.org/t/p/w500"
BACKDROP_CDN = "https://image.tmdb.org/t/p/original"


def _format_img(path, base_cdn):
    if not path:
        return ""
    if str(path).startswith("http"):
        return str(path)
    clean = path if str(path).startswith("/") else f"/{path}"
    return f"{base_cdn}{clean}"


def _redact(msg, api_key):
    text = str(msg)
    return text.replace(api_key, "***") if api_key else text


def _tmdb_get(endpoint, api_key, params=None, retries=3):
    query = {"api_key": api_key, "language": "en-US"}
    if params:
        query.update(params)
    url = f"{TMDB_BASE}/{endpoint.lstrip('/')}"

    for attempt in range(1, retries + 1):
        try:
            resp = requests.get(
                url,
                params=query,
                headers={"Accept": "application/json", "User-Agent": "CineMatch-DailySync/1.0"},
                timeout=15,
            )
            if resp.status_code == 200:
                return resp.json()
            if resp.status_code == 429:
                wait_s = min(10, 2 * attempt)
                logger.warning(f"TMDB rate limit (429) on {endpoint}; retrying in {wait_s}s...")
                time.sleep(wait_s)
                continue
            logger.warning(f"TMDB {endpoint} returned HTTP {resp.status_code}")
            return None
        except Exception as e:
            logger.warning(f"TMDB error on {endpoint} (attempt {attempt}/{retries}): {_redact(e, api_key)}")
            if attempt < retries:
                time.sleep(1.5 * attempt)
    return None


def _fetch_genre_map(api_key):
    data = _tmdb_get("genre/movie/list", api_key)
    if not data:
        return {}
    return {int(g["id"]): g["name"] for g in data.get("genres", []) if g.get("id") and g.get("name")}


def _normalize_movie(raw, genre_map, details=None):
    mid = int(raw["id"])
    title = (details or {}).get("title") or raw.get("title") or raw.get("original_title") or f"Movie {mid}"
    orig_title = (details or {}).get("original_title") or raw.get("original_title") or title
    release_date = (details or {}).get("release_date") or raw.get("release_date") or ""
    release_year = int(release_date[:4]) if len(release_date) >= 4 and release_date[:4].isdigit() else 2026

    if details and details.get("genres"):
        genres = [g["name"] for g in details["genres"] if isinstance(g, dict) and g.get("name")]
    else:
        genres = [genre_map[int(gid)] for gid in raw.get("genre_ids", []) if int(gid) in genre_map]

    director = ""
    cast = []
    keywords = []
    if details:
        crew = (details.get("credits") or {}).get("crew") or []
        for member in crew:
            if member.get("job") == "Director" and member.get("name"):
                director = member["name"]
                break
        cast_raw = (details.get("credits") or {}).get("cast") or []
        cast = [c["name"] for c in cast_raw[:6] if c.get("name")]
        kw_raw = (details.get("keywords") or {}).get("keywords") or []
        keywords = [k["name"].lower() for k in kw_raw[:10] if k.get("name")]

    poster_path = _format_img((details or {}).get("poster_path") or raw.get("poster_path"), POSTER_CDN)
    backdrop_path = _format_img((details or {}).get("backdrop_path") or raw.get("backdrop_path"), BACKDROP_CDN)
    vote_avg = round(float((details or {}).get("vote_average") if (details or {}).get("vote_average") is not None else (raw.get("vote_average") or 0.0)), 1)
    vote_count = int((details or {}).get("vote_count") if (details or {}).get("vote_count") is not None else (raw.get("vote_count") or 0))
    popularity = round(float((details or {}).get("popularity") if (details or {}).get("popularity") is not None else (raw.get("popularity") or 0.0)), 2)
    runtime_raw = (details or {}).get("runtime")
    runtime = int(runtime_raw) if runtime_raw and int(runtime_raw) > 0 else None

    return {
        "id": mid,
        "title": title,
        "original_title": orig_title,
        "tagline": (details or {}).get("tagline") or "",
        "overview": (details or {}).get("overview") or raw.get("overview") or "",
        "release_date": release_date,
        "release_year": release_year,
        "runtime": runtime,
        "original_language": (details or {}).get("original_language") or raw.get("original_language") or "en",
        "vote_average": vote_avg,
        "vote_count": vote_count,
        "popularity": popularity,
        "genres": genres,
        "director": director,
        "cast": cast,
        "keywords": keywords,
        "poster_path": poster_path,
        "backdrop_path": backdrop_path,
        "watch_providers": {},
    }


def _fetch_feed(endpoint, api_key, pages=2, extra_params=None):
    results = []
    seen = set()
    for page in range(1, pages + 1):
        params = dict(extra_params or {})
        params["page"] = page
        payload = _tmdb_get(endpoint, api_key, params=params)
        if not payload or not payload.get("results"):
            break
        for item in payload["results"]:
            mid = item.get("id")
            if mid and mid not in seen and not item.get("adult"):
                seen.add(mid)
                results.append(item)
        total_pages = int(payload.get("total_pages") or 1)
        if page >= total_pages:
            break
        time.sleep(0.15)
    return results


def sync_daily_catalog(region="IN", pages=2, max_details=50, dry_run=False):
    api_key = os.getenv("TMDB_API_KEY", "").strip()
    if not api_key:
        logger.error("TMDB_API_KEY is not configured. Aborting daily sync.")
        return {"success": False, "error": "TMDB_API_KEY is not configured"}

    init_db()
    started_at = datetime.datetime.now(datetime.timezone.utc).isoformat()
    today_str = datetime.date.today().isoformat()
    logger.info(f"Starting daily TMDB movie sync (region={region}, date={today_str}, pages={pages}, max_details={max_details}, dry_run={dry_run})")

    log_id = None
    if not dry_run:
        with get_db() as conn:
            cur = conn.execute(
                "INSERT INTO catalog_sync_log (started_at, status, region) VALUES (?, 'running', ?)",
                (started_at, region),
            )
            log_id = cur.lastrowid

    try:
        genre_map = _fetch_genre_map(api_key)
        logger.info(f"Loaded {len(genre_map)} TMDB movie genres.")

        # Fetch Upcoming (regional + global) so India & international upcoming dates are both covered
        upcoming_in = _fetch_feed("movie/upcoming", api_key, pages=pages, extra_params={"region": region})
        upcoming_global = _fetch_feed("movie/upcoming", api_key, pages=1)
        upcoming_raw_map = {}
        for item in upcoming_in + upcoming_global:
            mid = int(item["id"])
            if mid not in upcoming_raw_map:
                upcoming_raw_map[mid] = item

        # Keep upcoming titles with today-or-future release dates; fall back to TMDB's upcoming list if dates shift
        upcoming_future = [
            m for m in upcoming_raw_map.values()
            if (m.get("release_date") or "") >= today_str
        ]
        if not upcoming_future:
            # Query TMDB discover for strictly upcoming movies (>= today)
            discover_upcoming = _fetch_feed(
                "discover/movie",
                api_key,
                pages=2,
                extra_params={
                    "primary_release_date.gte": today_str,
                    "sort_by": "popularity.desc",
                    "region": region,
                },
            )
            for item in discover_upcoming:
                mid = int(item["id"])
                upcoming_raw_map.setdefault(mid, item)
            upcoming_future = [m for m in upcoming_raw_map.values() if (m.get("release_date") or "") >= today_str]

        upcoming_future.sort(key=lambda x: (x.get("release_date") or "9999-99-99", -(x.get("popularity") or 0)))

        # Fetch Now Playing (regional + global)
        now_playing_in = _fetch_feed("movie/now_playing", api_key, pages=pages, extra_params={"region": region})
        now_playing_global = _fetch_feed("movie/now_playing", api_key, pages=1)
        now_playing_map = {}
        for item in now_playing_in + now_playing_global:
            mid = int(item["id"])
            if mid not in now_playing_map:
                now_playing_map[mid] = item
        now_playing_raw = sorted(
            now_playing_map.values(),
            key=lambda x: (x.get("popularity") or 0, x.get("release_date") or ""),
            reverse=True,
        )

        # Fetch Trending this week
        trending_raw = _fetch_feed("trending/movie/week", api_key, pages=1)

        # Union of unique movie IDs
        all_raw_by_id = {}
        for item in upcoming_future + now_playing_raw + trending_raw:
            mid = int(item["id"])
            if mid not in all_raw_by_id:
                all_raw_by_id[mid] = item

        # Prioritize fetching full credits/keywords/runtime details for top upcoming + now playing
        priority_ids = []
        seen_prio = set()
        for lst in (upcoming_future[:25], now_playing_raw[:20], trending_raw[:15]):
            for item in lst:
                mid = int(item["id"])
                if mid not in seen_prio:
                    seen_prio.add(mid)
                    priority_ids.append(mid)
        priority_ids = priority_ids[:max(0, max_details)]

        details_map = {}
        logger.info(f"Fetching full metadata (credits/runtime/keywords) for {len(priority_ids)} priority titles...")
        for mid in priority_ids:
            det = _tmdb_get(f"movie/{mid}", api_key, params={"append_to_response": "credits,keywords"})
            if det:
                details_map[mid] = det
            time.sleep(0.1)

        normalized_by_id = {
            mid: _normalize_movie(raw, genre_map, details=details_map.get(mid))
            for mid, raw in all_raw_by_id.items()
        }

        upcoming_ids = [int(m["id"]) for m in upcoming_future]
        now_playing_ids = [int(m["id"]) for m in now_playing_raw]
        trending_ids = [int(m["id"]) for m in trending_raw]

        completed_at = datetime.datetime.now(datetime.timezone.utc).isoformat()
        sync_meta = {
            "last_synced_at": completed_at,
            "schedule": "Daily 12:00 AM IST (18:30 UTC)",
            "source": "TMDB Official API",
            "region": region,
            "upcoming_count": len(upcoming_ids),
            "now_playing_count": len(now_playing_ids),
            "trending_count": len(trending_ids),
            "total_unique_movies": len(normalized_by_id),
        }

        if dry_run:
            logger.info(f"DRY RUN complete: {json.dumps(sync_meta)}")
            return {"success": True, "dry_run": True, "meta": sync_meta}

        # Persist to SQLite in a single transaction
        with get_db() as conn:
            cursor = conn.cursor()
            for m in normalized_by_id.values():
                cursor.execute("""
                INSERT INTO movies (
                    id, title, original_title, overview, genres, release_date, release_year,
                    runtime, poster_path, backdrop_path, tmdb_rating, tmdb_vote_count,
                    popularity, keywords, director, cast_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    title = excluded.title,
                    original_title = excluded.original_title,
                    overview = CASE WHEN excluded.overview != '' THEN excluded.overview ELSE movies.overview END,
                    genres = CASE WHEN excluded.genres != '[]' THEN excluded.genres ELSE movies.genres END,
                    release_date = CASE WHEN excluded.release_date != '' THEN excluded.release_date ELSE movies.release_date END,
                    release_year = excluded.release_year,
                    runtime = COALESCE(excluded.runtime, movies.runtime),
                    poster_path = CASE WHEN excluded.poster_path != '' THEN excluded.poster_path ELSE movies.poster_path END,
                    backdrop_path = CASE WHEN excluded.backdrop_path != '' THEN excluded.backdrop_path ELSE movies.backdrop_path END,
                    tmdb_rating = excluded.tmdb_rating,
                    tmdb_vote_count = excluded.tmdb_vote_count,
                    popularity = excluded.popularity,
                    keywords = CASE WHEN excluded.keywords != '[]' THEN excluded.keywords ELSE movies.keywords END,
                    director = CASE WHEN excluded.director != '' THEN excluded.director ELSE movies.director END,
                    cast_json = CASE WHEN excluded.cast_json != '[]' THEN excluded.cast_json ELSE movies.cast_json END
                """, (
                    m["id"], m["title"], m["original_title"], m["overview"],
                    json.dumps(m["genres"]), m["release_date"], m["release_year"],
                    m["runtime"] or 120, m["poster_path"], m["backdrop_path"],
                    m["vote_average"], m["vote_count"], m["popularity"],
                    json.dumps(m["keywords"]), m["director"], json.dumps(m["cast"]),
                ))

                cursor.execute("""
                INSERT INTO external_ratings (movie_id, source, rating, vote_count, last_updated)
                VALUES (?, 'TMDB', ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(movie_id, source) DO UPDATE SET
                    rating = excluded.rating,
                    vote_count = excluded.vote_count,
                    last_updated = CURRENT_TIMESTAMP
                """, (m["id"], m["vote_average"], m["vote_count"]))

            # Refresh each feed atomically if non-empty
            for feed_type, id_list in (
                ("upcoming", upcoming_ids),
                ("now_playing", now_playing_ids),
                ("trending", trending_ids),
            ):
                if not id_list:
                    continue
                cursor.execute("DELETE FROM movie_releases WHERE feed_type = ? AND region = ?", (feed_type, region))
                for mid in id_list:
                    m = normalized_by_id[mid]
                    cursor.execute("""
                    INSERT INTO movie_releases (movie_id, feed_type, region, release_date, popularity, synced_at)
                    VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                    ON CONFLICT(movie_id, feed_type, region) DO UPDATE SET
                        release_date = excluded.release_date,
                        popularity = excluded.popularity,
                        synced_at = CURRENT_TIMESTAMP
                    """, (mid, feed_type, region, m["release_date"], m["popularity"]))

            status = "success" if (upcoming_ids and now_playing_ids) else "partial"
            cursor.execute("""
            UPDATE catalog_sync_log
            SET completed_at = ?, status = ?, now_playing_count = ?, upcoming_count = ?,
                trending_count = ?, movies_upserted = ?, last_error = NULL
            WHERE id = ?
            """, (completed_at, status, len(now_playing_ids), len(upcoming_ids), len(trending_ids), len(normalized_by_id), log_id))

        # Write compact JSON snapshot for fast MovieService loading on cold starts
        os.makedirs(os.path.dirname(DAILY_JSON_PATH), exist_ok=True)
        snapshot = {
            "meta": sync_meta,
            "upcoming_ids": upcoming_ids,
            "now_playing_ids": now_playing_ids,
            "trending_ids": trending_ids,
            "movies": list(normalized_by_id.values()),
        }
        tmp_path = DAILY_JSON_PATH + ".tmp"
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(snapshot, f, ensure_ascii=False, indent=2)
        os.replace(tmp_path, DAILY_JSON_PATH)

        logger.info(
            f"Daily sync COMPLETE ({status}): upcoming={len(upcoming_ids)}, "
            f"now_playing={len(now_playing_ids)}, trending={len(trending_ids)}, "
            f"unique_movies={len(normalized_by_id)}"
        )
        return {"success": True, "status": status, "meta": sync_meta}

    except Exception as e:
        err_clean = _redact(e, api_key)
        logger.error(f"Daily sync FAILED: {err_clean}", exc_info=True)
        if log_id is not None:
            try:
                with get_db() as conn:
                    conn.execute(
                        "UPDATE catalog_sync_log SET completed_at = ?, status = 'failed', last_error = ? WHERE id = ?",
                        (datetime.datetime.now(datetime.timezone.utc).isoformat(), err_clean[:500], log_id),
                    )
            except Exception:
                pass
        return {"success": False, "error": err_clean}


def sync_daily_tv(pages=1, max_details=25):
    """Refreshes trending, on-the-air, and airing-today TV series in tv_shows & tv_seasons."""
    api_key = os.getenv("TMDB_API_KEY", "").strip()
    if not api_key:
        logger.warning("Skipping daily TV sync: TMDB_API_KEY not configured.")
        return {"success": False, "error": "TMDB_API_KEY not configured"}

    try:
        from tv_service import tv_service
    except Exception as e:
        logger.warning(f"Skipping daily TV sync (tv_service unavailable): {e}")
        return {"success": False, "error": str(e)}

    init_db()
    feeds = [("trending/tv/week", {}), ("tv/on_the_air", {}), ("tv/airing_today", {})]
    seen = {}
    for endpoint, params in feeds:
        items = _fetch_feed(endpoint, api_key, pages=pages, extra_params=params)
        for item in items:
            tid = item.get("id")
            if tid and tid not in seen:
                seen[int(tid)] = item

    logger.info(f"Daily TV sync discovered {len(seen)} unique TV series.")
    upserted = 0
    seasons_upserted = 0
    with get_db() as conn:
        for idx, (tmdb_id, summary) in enumerate(seen.items()):
            details = None
            if idx < max_details:
                details = tv_service.fetch_tmdb_tv_details(tmdb_id)
                time.sleep(0.1)
            payload = details or summary
            tv_show_id = tv_service.upsert_tv_show(payload, conn=conn)
            upserted += 1
            for s in (payload.get("seasons") or []):
                tv_service.upsert_tv_season(tv_show_id, s, conn=conn)
                seasons_upserted += 1

    logger.info(f"Daily TV sync COMPLETE: shows_upserted={upserted}, seasons_upserted={seasons_upserted}")
    return {"success": True, "shows_upserted": upserted, "seasons_upserted": seasons_upserted}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="CineMatch Daily TMDB Movie & TV Catalog Sync")
    parser.add_argument("--region", default="IN", help="ISO 3166-1 region code (default: IN)")
    parser.add_argument("--pages", type=int, default=2, help="Pages to fetch per regional feed")
    parser.add_argument("--max-details", type=int, default=50, help="Max movies to fetch credits/runtime details for")
    parser.add_argument("--include-tv", action="store_true", help="Also refresh trending & on-the-air TV series")
    parser.add_argument("--dry-run", action="store_true", help="Fetch and report without writing DB/JSON")
    args = parser.parse_args()

    result = sync_daily_catalog(
        region=args.region.upper(),
        pages=max(1, min(5, args.pages)),
        max_details=max(0, min(150, args.max_details)),
        dry_run=args.dry_run,
    )
    if args.include_tv and not args.dry_run and result.get("success"):
        tv_res = sync_daily_tv(pages=1, max_details=25)
        result["tv_sync"] = tv_res
    sys.exit(0 if result.get("success") else 1)
