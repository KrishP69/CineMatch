"""
CineMatch Movie Catalog Service
Provides search, filtering, genre extraction, curated homepage sections,
and fallback logic for missing data.
"""

import json
import os
import logging
import requests
import pandas as pd
from recommender import recommender

logger = logging.getLogger(__name__)

DATA_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "movies.json")
EXPANDED_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "expanded_movies_catalog.json")
DAILY_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "daily_movies.json")


class MovieService:
    def __init__(self):
        self.movies = []
        self.curated_movies = []
        self.movies_dict = {}
        self.daily_meta = {}
        self.upcoming_ids = []
        self.now_playing_ids = []
        self.trending_ids = []
        self._enriched_ids = set()
        self.load_data()

    def load_data(self):
        """Loads curated dataset and expanded ML catalogue, then fits recommenders."""
        if not os.path.exists(DATA_PATH):
            logger.error(f"Movie dataset not found at {DATA_PATH}")
            return

        with open(DATA_PATH, "r", encoding="utf-8") as f:
            self.curated_movies = json.load(f)

        self.movies = list(self.curated_movies)
        self.movies_dict = {int(m["id"]): m for m in self.curated_movies}

        if os.path.exists(EXPANDED_PATH):
            try:
                with open(EXPANDED_PATH, "r", encoding="utf-8") as f:
                    expanded = json.load(f)
                seen_title_years = {
                    (str(m.get("title") or "").strip().lower(), str(m.get("release_year") or ""))
                    for m in self.curated_movies
                }
                added = 0
                for em in expanded:
                    eid = int(em["id"])
                    ty_key = (str(em.get("title") or "").strip().lower(), str(em.get("release_year") or ""))
                    if eid not in self.movies_dict and ty_key not in seen_title_years:
                        self.movies.append(em)
                        self.movies_dict[eid] = em
                        seen_title_years.add(ty_key)
                        added += 1
                logger.info(f"Loaded {added} expanded model-mapped movies into serving catalogue (total: {len(self.movies)}).")
            except Exception as e:
                logger.warning(f"Could not load expanded catalogue: {e}")

        # Merge daily synced upcoming / new / trending movies (fresh dates & ratings)
        self.load_daily_snapshot()

        # Fit TF-IDF on high-quality, poster-bearing, overview-bearing, RELEASED non-documentary movies only
        # (prevents blank-poster 90s B-movies, documentaries, & unreleased placeholder titles from polluting AI recs)
        import datetime
        today_str = datetime.date.today().isoformat()
        cutoff_45 = (datetime.date.today() - datetime.timedelta(days=45)).isoformat()
        corpus_map = {int(m["id"]): m for m in self.curated_movies if m.get("poster_path")}
        for mid in (self.now_playing_ids + self.trending_ids):
            dm = self.movies_dict.get(int(mid))
            dm_genres = [str(g).lower() for g in (dm.get("genres") or [])] if dm else []
            if (
                dm
                and int(mid) not in corpus_map
                and dm.get("poster_path")
                and dm.get("overview")
                and int(dm.get("vote_count") or 0) >= 20
                and "documentary" not in dm_genres
                and (not dm.get("release_date") or str(dm.get("release_date")) <= today_str)
            ):
                # Tag brand-new theatrical releases (< 45 days old) so UI hides 'Stream Now'
                if dm.get("release_date") and str(dm.get("release_date")) >= cutoff_45:
                    dm["in_theatres_only"] = True
                corpus_map[int(mid)] = dm

        # Also tag any daily snapshot movie currently in now_playing or future-dated
        for mid in self.now_playing_ids:
            dm = self.movies_dict.get(int(mid))
            if dm and dm.get("release_date") and str(dm.get("release_date")) >= cutoff_45:
                dm["in_theatres_only"] = True
        for mid in self.upcoming_ids:
            dm = self.movies_dict.get(int(mid))
            if dm and dm.get("release_date") and str(dm.get("release_date")) > today_str:
                dm["is_upcoming"] = True

        corpus_list = list(corpus_map.values())
        recommender.fit(corpus_list)
        logger.info(
            f"Initialized catalog with {len(self.movies)} total movies "
            f"({len(self.curated_movies)} curated; TF-IDF fitted on {len(corpus_list)} rich poster-bearing titles)."
        )

    def enrich_movie_metadata(self, movie):
        """
        Lazily backfills missing poster_path, backdrop_path, runtime, overview,
        director, or cast from TMDB when a user views a movie detail page.
        Caches attempts in-memory so missing items are never re-queried repeatedly.
        """
        if not movie:
            return movie
        mid = int(movie["id"])
        needs_poster = not movie.get("poster_path")
        needs_runtime = not movie.get("runtime")
        needs_overview = not movie.get("overview")
        if not (needs_poster or needs_runtime or needs_overview):
            return movie
        if mid in self._enriched_ids:
            return movie

        api_key = os.getenv("TMDB_API_KEY", "").strip()
        if not api_key:
            return movie

        self._enriched_ids.add(mid)
        try:
            resp = requests.get(
                f"https://api.themoviedb.org/3/movie/{mid}",
                params={"api_key": api_key, "language": "en-US", "append_to_response": "credits"},
                headers={"Accept": "application/json", "User-Agent": "CineMatch/1.0"},
                timeout=6,
            )
            if resp.status_code != 200:
                return movie
            data = resp.json()
            if needs_poster and data.get("poster_path"):
                movie["poster_path"] = f"https://image.tmdb.org/t/p/w500{data['poster_path']}"
            if not movie.get("backdrop_path") and data.get("backdrop_path"):
                movie["backdrop_path"] = f"https://image.tmdb.org/t/p/original{data['backdrop_path']}"
            if needs_runtime and data.get("runtime"):
                movie["runtime"] = int(data["runtime"])
            if needs_overview and data.get("overview"):
                movie["overview"] = data["overview"]
            if not movie.get("director"):
                for member in ((data.get("credits") or {}).get("crew") or []):
                    if member.get("job") == "Director" and member.get("name"):
                        movie["director"] = member["name"]
                        break
            if not movie.get("cast"):
                cast_raw = (data.get("credits") or {}).get("cast") or []
                movie["cast"] = [c["name"] for c in cast_raw[:6] if c.get("name")]
            if data.get("release_date") and not movie.get("release_date"):
                movie["release_date"] = data["release_date"]

            # Persist updated metadata best-effort into DB if present
            try:
                from database import get_db
                with get_db() as conn:
                    conn.execute("""
                        UPDATE movies
                        SET poster_path = CASE WHEN ? != '' THEN ? ELSE poster_path END,
                            backdrop_path = CASE WHEN ? != '' THEN ? ELSE backdrop_path END,
                            runtime = COALESCE(?, runtime),
                            overview = CASE WHEN ? != '' THEN ? ELSE overview END
                        WHERE id = ?
                    """, (
                        movie.get("poster_path") or "", movie.get("poster_path") or "",
                        movie.get("backdrop_path") or "", movie.get("backdrop_path") or "",
                        movie.get("runtime"),
                        movie.get("overview") or "", movie.get("overview") or "",
                        mid,
                    ))
            except Exception:
                pass
        except Exception as e:
            logger.debug(f"Lazy metadata backfill skipped for movie {mid}: {str(e).replace(api_key, '***')}")
        return movie

    def load_daily_snapshot(self):
        """Loads daily_movies.json if present and merges fresh upcoming/new releases into memory."""
        if not os.path.exists(DAILY_PATH):
            return
        try:
            with open(DAILY_PATH, "r", encoding="utf-8") as f:
                snap = json.load(f)
            self.daily_meta = snap.get("meta") or {}
            self.upcoming_ids = [int(i) for i in snap.get("upcoming_ids", [])]
            self.now_playing_ids = [int(i) for i in snap.get("now_playing_ids", [])]
            self.trending_ids = [int(i) for i in snap.get("trending_ids", [])]

            daily_movies = snap.get("movies") or []
            added = 0
            updated = 0
            for dm in daily_movies:
                mid = int(dm["id"])
                if mid in self.movies_dict:
                    existing = self.movies_dict[mid]
                    # Refresh dynamic fields while preserving curated watch_providers / tagline
                    if dm.get("release_date"):
                        existing["release_date"] = dm["release_date"]
                    if dm.get("release_year"):
                        existing["release_year"] = dm["release_year"]
                    if dm.get("vote_average"):
                        existing["vote_average"] = dm["vote_average"]
                    if dm.get("vote_count"):
                        existing["vote_count"] = dm["vote_count"]
                    if dm.get("popularity"):
                        existing["popularity"] = dm["popularity"]
                    if dm.get("poster_path") and not existing.get("poster_path"):
                        existing["poster_path"] = dm["poster_path"]
                    if dm.get("backdrop_path") and not existing.get("backdrop_path"):
                        existing["backdrop_path"] = dm["backdrop_path"]
                    updated += 1
                else:
                    self.movies.append(dm)
                    self.movies_dict[mid] = dm
                    added += 1
            logger.info(f"Loaded daily snapshot: {added} new movies added, {updated} refreshed (upcoming={len(self.upcoming_ids)}, now_playing={len(self.now_playing_ids)}).")
        except Exception as e:
            logger.warning(f"Could not load daily_movies.json: {e}")

    def _get_feed_movies(self, feed_type, page=1, per_page=20, sort_by_date_asc=False):
        """Returns paginated movies for a daily feed ('upcoming' | 'now_playing' | 'trending')."""
        import datetime
        page = max(1, int(page))
        per_page = max(1, min(100, int(per_page)))
        today_str = datetime.date.today().isoformat()

        id_list = (
            self.upcoming_ids if feed_type == "upcoming"
            else self.now_playing_ids if feed_type == "now_playing"
            else self.trending_ids
        )

        items = []
        seen = set()
        for mid in id_list:
            if mid in seen:
                continue
            m = self.movies_dict.get(mid)
            if not m:
                continue
            if feed_type == "upcoming" and (m.get("release_date") or "") < today_str:
                continue
            seen.add(mid)
            m_copy = dict(m)
            m_copy["is_upcoming"] = feed_type == "upcoming" or ((m.get("release_date") or "") > today_str)
            m_copy["is_new_release"] = feed_type == "now_playing"
            items.append(m_copy)

        if sort_by_date_asc:
            items.sort(key=lambda x: (x.get("release_date") or "9999-99-99", -(float(x.get("popularity") or 0))))

        # Detect TMDB mass placeholder dates (e.g. >= 4 movies sharing exact YYYY-01-01)
        if feed_type == "upcoming":
            from collections import Counter
            jan1_counts = Counter(
                str(m.get("release_date"))
                for m in items
                if str(m.get("release_date") or "").endswith("-01-01")
            )
            for m in items:
                rdate = str(m.get("release_date") or "")
                if rdate.endswith("-01-01") and jan1_counts[rdate] >= 4:
                    m["is_date_tba"] = True

        # Keep New & Now Playing genuinely recent (release year >= 2025)
        if feed_type == "now_playing":
            recent = [m for m in items if int(m.get("release_year") or 0) >= 2025]
            if recent:
                items = recent

        total = len(items)
        start = (page - 1) * per_page
        end = start + per_page
        return {
            "total": total,
            "page": page,
            "per_page": per_page,
            "total_pages": max(1, (total + per_page - 1) // per_page) if total else 1,
            "last_synced_at": self.daily_meta.get("last_synced_at"),
            "movies": items[start:end],
        }

    def get_upcoming_movies(self, page=1, per_page=20):
        return self._get_feed_movies("upcoming", page=page, per_page=per_page, sort_by_date_asc=True)

    def get_now_playing_movies(self, page=1, per_page=20):
        return self._get_feed_movies("now_playing", page=page, per_page=per_page, sort_by_date_asc=False)

    def get_catalog_sync_status(self):
        return {
            "schedule": "Daily 12:00 AM IST (18:30 UTC)",
            "source": self.daily_meta.get("source", "TMDB Official API"),
            "region": self.daily_meta.get("region", "IN"),
            "last_synced_at": self.daily_meta.get("last_synced_at"),
            "upcoming_count": len(self.upcoming_ids),
            "now_playing_count": len(self.now_playing_ids),
            "trending_count": len(self.trending_ids),
            "total_movies_indexed": len(self.movies),
        }

    def get_movie_by_id(self, movie_id):
        """Fetches a single movie record with all metadata."""
        try:
            mid = int(movie_id)
            return self.movies_dict.get(mid)
        except (ValueError, TypeError):
            return None

    def _matches_genre(self, movie_genres, g_target: str) -> bool:
        aliases = {
            "sci-fi": ("sci-fi", "science fiction"),
            "science fiction": ("science fiction", "sci-fi"),
        }
        targets = aliases.get(g_target, (g_target,))
        return any(any(t in str(g).lower() for t in targets) for g in (movie_genres or []))

    def get_all_movies(self, genre=None, year=None, min_rating=None, sort_by="popularity", page=1, per_page=24):
        """Filters, sorts and paginates movies."""
        page = max(1, int(page))
        per_page = max(1, min(100, int(per_page)))
        filtered = list(self.movies)

        if genre and genre.lower() != "all":
            g_target = genre.lower().strip()
            filtered = [m for m in filtered if self._matches_genre(m.get("genres", []), g_target)]

        if year:
            try:
                y = int(year)
                filtered = [m for m in filtered if m.get("release_year") == y]
            except ValueError:
                pass

        if min_rating is not None:
            try:
                mr = float(min_rating)
                filtered = [m for m in filtered if float(m.get("vote_average") or 0) >= mr]
            except ValueError:
                pass

        # Sorting
        if sort_by == "rating":
            filtered.sort(key=lambda m: float(m.get("vote_average") or 0), reverse=True)
        elif sort_by == "release_date" or sort_by == "year":
            filtered.sort(key=lambda m: str(m.get("release_date") or ""), reverse=True)
        elif sort_by == "title":
            filtered.sort(key=lambda m: str(m.get("title") or "").lower())
        else:  # default popularity
            filtered.sort(key=lambda m: float(m.get("popularity") or 0), reverse=True)

        total = len(filtered)
        start = (page - 1) * per_page
        end = start + per_page
        paginated = filtered[start:end]

        return {
            "total": total,
            "page": page,
            "per_page": per_page,
            "total_pages": (total + per_page - 1) // per_page if per_page else 1,
            "movies": paginated
        }

    def search_movies(self, query, genre=None, min_rating=None, sort_by="relevance", limit=20, page=1):
        """
        Multi-attribute instant search matching title, actor, director, and keywords with pagination.
        """
        limit = max(1, min(100, int(limit)))
        page = max(1, int(page))
        if not query or not query.strip():
            return self.get_all_movies(genre=genre, min_rating=min_rating, sort_by=sort_by, page=page, per_page=limit)

        q = query.strip().lower()
        scored_results = []

        for m in self.movies:
            # Apply filters first
            if genre and genre.lower() != "all":
                g_target = genre.lower().strip()
                if not self._matches_genre(m.get("genres", []), g_target):
                    continue

            if min_rating:
                try:
                    if float(m.get("vote_average") or 0) < float(min_rating):
                        continue
                except ValueError:
                    pass

            score = 0
            title = str(m.get("title", "")).lower()
            orig_title = str(m.get("original_title", "")).lower()
            director = str(m.get("director", "")).lower()
            cast = [str(c).lower() for c in m.get("cast", [])]
            keywords = [str(k).lower() for k in m.get("keywords", [])]
            overview = str(m.get("overview", "")).lower()

            # Exact title match
            if q == title or q == orig_title:
                score += 100
            elif title.startswith(q):
                score += 60
            elif q in title:
                score += 40

            # Director match
            if q in director:
                score += 35

            # Cast match
            for actor in cast:
                if q in actor:
                    score += 30
                    break

            # Keyword match
            for kw in keywords:
                if q in kw:
                    score += 15

            # Overview match
            if q in overview:
                score += 5

            if score > 0:
                if m.get("poster_path"):
                    score += 15
                scored_results.append((score, m))

        # Sort by score or chosen sort
        if sort_by == "rating":
            scored_results.sort(key=lambda x: float(x[1].get("vote_average", 0)), reverse=True)
        elif sort_by == "year":
            scored_results.sort(key=lambda x: str(x[1].get("release_date", "")), reverse=True)
        else:
            # Relevance + popularity boost
            scored_results.sort(key=lambda x: x[0] * 2 + float(x[1].get("popularity", 0)) * 0.1, reverse=True)

        total_matches = len(scored_results)
        start = (page - 1) * limit
        end = start + limit
        results = [m for _, m in scored_results[start:end]]
        return {
            "query": query,
            "total": total_matches,
            "page": page,
            "per_page": limit,
            "total_pages": max(1, (total_matches + limit - 1) // limit),
            "movies": results
        }

    def get_genres(self):
        """Returns normalized, deduplicated distinct genres with counts (excludes MovieLens noise tags)."""
        alias_map = {
            "sci-fi": "Science Fiction",
            "science fiction": "Science Fiction",
            "music": "Musical",
            "children": "Family",
        }
        ignored = {"cinema", "imax", "(no genres listed)", "tv movie"}
        counts = {}
        for m in self.movies:
            seen_for_movie = set()
            for g in m.get("genres", []):
                g_str = str(g or "").strip()
                low = g_str.lower()
                if not g_str or low in ignored:
                    continue
                canonical = alias_map.get(low, g_str)
                if canonical not in seen_for_movie:
                    seen_for_movie.add(canonical)
                    counts[canonical] = counts.get(canonical, 0) + 1

        genre_list = [{"id": g.lower().replace(" ", "-"), "name": g, "count": counts[g]} for g in sorted(counts.keys())]
        return genre_list

    def get_featured_content(self):
        """
        Constructs a cinematic homepage bundle with cross-shelf deduplication
        so users don't see Interstellar/Inception repeated 5-6 times on the same page.
        """
        hero_candidates = [157336, 872585, 27205, 438631, 155]
        hero = None
        for hid in hero_candidates:
            if hid in self.movies_dict:
                hero = self.movies_dict[hid]
                break
        if not hero and self.movies:
            hero = self.movies[0]

        pool = [m for m in (self.curated_movies or self.movies) if m.get("poster_path")]
        used_global = {int(hero["id"])} if hero else set()

        def pick_unique(candidates, limit=12, min_fresh=0):
            picked = []
            picked_ids = set()
            for m in candidates:
                mid = int(m["id"])
                if mid not in used_global and mid not in picked_ids:
                    picked.append(m)
                    picked_ids.add(mid)
                    used_global.add(mid)
                if len(picked) >= limit:
                    return picked
            if min_fresh and len(picked) < min_fresh:
                for m in candidates:
                    mid = int(m["id"])
                    if mid not in picked_ids and (not hero or mid != int(hero["id"])):
                        picked.append(m)
                        picked_ids.add(mid)
                    if len(picked) >= min_fresh:
                        break
            return picked

        # Trending Now: sorted by popularity (excluding hero)
        trending = pick_unique(sorted(pool, key=lambda m: float(m.get("popularity", 0)), reverse=True), limit=12)

        # Top Rated: Bayesian weighted vote_average
        def bayesian(m):
            v = float(m.get("vote_count", 0))
            r = float(m.get("vote_average", 0))
            return (v / (v + 1500.0)) * r + (1500.0 / (v + 1500.0)) * 7.5
        top_rated = pick_unique(sorted(pool, key=bayesian, reverse=True), limit=12)

        # Indian Cinema Gems
        indian_cands = [
            m for m in pool
            if any(kw in ["india", "bihar", "pune", "maharashtra", "haryana", "mahishmati kingdom", "british raj"] for kw in m.get("keywords", []))
            or m.get("director") in ["S.S. Rajamouli", "Rajkumar Hirani", "Anurag Kashyap", "Sriram Raghavan", "Nitesh Tiwari", "Rahi Anil Barve", "Aditya Chopra"]
        ]
        indian = pick_unique(indian_cands, limit=12)

        # Animation & Family
        animation = pick_unique([m for m in pool if "Animation" in m.get("genres", [])], limit=12)

        # Sci-Fi & Mind Benders
        scifi = pick_unique([m for m in pool if "Science Fiction" in m.get("genres", []) or "Mystery" in m.get("genres", [])], limit=12)

        # High Octane & Adrenaline
        action = pick_unique([m for m in pool if "Action" in m.get("genres", [])], limit=12)

        # Hidden Gems & Modern Classics: genuinely lower-popularity, high-rated films (never Avengers/Interstellar!)
        gems_cands = sorted(
            [m for m in pool if float(m.get("vote_average", 0)) >= 7.6],
            key=lambda m: float(m.get("popularity", 0))
        )
        hidden_gems = pick_unique(gems_cands, limit=12)

        # Critically Acclaimed Dramas
        drama = pick_unique([m for m in pool if "Drama" in m.get("genres", []) and float(m.get("vote_average", 0)) >= 7.8], limit=12)

        sections = [
            {"id": "trending", "title": "Trending Now", "subtitle": "Most watched and popular titles right now", "movies": trending},
            {"id": "top_rated", "title": "Top Rated Masterpieces", "subtitle": "Highest rated films by global audiences & critics", "movies": top_rated},
            {"id": "scifi", "title": "Sci-Fi & Mind Benders", "subtitle": "Expand your consciousness across time & space", "movies": scifi},
            {"id": "indian_gems", "title": "Indian Cinema Gems", "subtitle": "Acclaimed blockbusters and cinematic milestones", "movies": indian},
            {"id": "hidden_gems", "title": "Hidden Gems & Modern Classics", "subtitle": "Lesser-known high-rated treasures worth discovering", "movies": hidden_gems},
            {"id": "action", "title": "High Octane & Adrenaline", "subtitle": "Action-packed spectacles and thrilling adventures", "movies": action},
            {"id": "drama", "title": "Critically Acclaimed Dramas", "subtitle": "Compelling human stories and powerful performances", "movies": drama},
            {"id": "animation", "title": "Animated Brilliance", "subtitle": "Visually stunning stories for all ages", "movies": animation},
        ]
        return {"hero": hero, "sections": [s for s in sections if len(s["movies"]) >= 3]}


# Singleton instance
movie_service = MovieService()

