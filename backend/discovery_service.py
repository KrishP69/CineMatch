"""
CineMatch Personalized Movie Discovery Service
Supports rich multi-filter inputs:
  - 13 Genres (with Sci-Fi <-> Science Fiction alias handling)
  - 10 Moods
  - 10 'Feel Like Watching' Themes
  - Language, Runtime, Release Year, Minimum Rating, Streaming Platform
  - Dynamic Semantic Feature Mapping & Explainability
  - Negative Filtering (Watched / Disliked)
Memory-optimized for 512 MB cloud containers (heap/index sorting, zero full-catalog dict copies).
"""

import heapq
import logging
from movie_service import movie_service

logger = logging.getLogger(__name__)

# Genre alias map so "Sci-Fi" and "Science Fiction" match across both datasets
GENRE_ALIASES = {
    "sci-fi": ("sci-fi", "science fiction"),
    "science fiction": ("science fiction", "sci-fi"),
    "action & adventure": ("action", "adventure", "action & adventure"),
    "sci-fi & fantasy": ("sci-fi", "science fiction", "fantasy", "sci-fi & fantasy"),
}

# Semantic Mood-to-Metadata & Keyword Affinities
MOOD_MAP = {
    "Happy": ("feel-good", "comedy", "uplifting", "lighthearted", "fun", "friendship", "laughter"),
    "Sad": ("tragedy", "tearjerker", "emotional", "loss", "grief", "melancholy", "heartbreaking"),
    "Romantic": ("love", "romance", "couple", "passion", "relationship", "dating", "soulmates"),
    "Dark": ("dark", "gritty", "noir", "cynical", "gloomy", "bleak", "murder", "corruption"),
    "Suspenseful": ("suspense", "tension", "thriller", "edge of your seat", "mystery", "investigation"),
    "Exciting": ("action", "adrenaline", "blockbuster", "adventure", "chase", "explosive", "heroic"),
    "Relaxing": ("gentle", "calm", "wholesome", "peaceful", "slice of life", "nature", "warm"),
    "Inspiring": ("inspirational", "triumph", "overcoming adversity", "biography", "hope", "courage"),
    "Emotional": ("deep emotion", "family", "drama", "poignant", "bittersweet", "human connection"),
    "Mind-bending": ("plot twist", "nonlinear", "mind-bending", "psychological", "puzzle", "simulation", "time travel", "philosophical"),
}

# 'What Do You Feel Like Watching?' Semantic Concepts
THEME_MAP = {
    "Plot twists": ("twist ending", "unexpected", "revelation", "deception", "secret", "shyamalan"),
    "Psychological thrillers": ("psychological", "paranoia", "insanity", "manipulation", "mind games", "obsession"),
    "Mind-bending stories": ("reality", "multiverse", "dream", "consciousness", "existential", "quantum", "inception"),
    "Feel-good movies": ("wholesome", "heartwarming", "feel good", "joy", "cheerful", "triumph"),
    "Survival stories": ("survival", "wilderness", "stranded", "disaster", "apocalypse", "endurance", "against all odds"),
    "Mystery investigations": ("detective", "investigation", "clues", "whodunit", "crime scene", "sherlock"),
    "Underrated movies": ("cult classic", "sleeper hit", "indie gem", "overlooked", "hidden treasure"),
    "Intense action": ("high octane", "martial arts", "gunplay", "car chase", "combat", "explosions"),
    "Emotional storytelling": ("character study", "coming of age", "redemption", "tears", "profound", "family bond"),
    "Dark atmosphere": ("rain-soaked", "shadows", "dystopian", "macabre", "gothic", "neo-noir"),
}


def _safe_int(value, default=0):
    if value is None or value == "":
        return default
    try:
        return int(str(value)[:4]) if isinstance(value, str) and "-" in value else int(value)
    except (ValueError, TypeError):
        return default


def _safe_float(value, default=0.0):
    if value is None or value == "":
        return default
    try:
        return float(value)
    except (ValueError, TypeError):
        return default


def _expand_genre_targets(genre_name: str):
    key = genre_name.strip().lower()
    return GENRE_ALIASES.get(key, (key,))


class DiscoveryService:
    def _build_reason(self, movie, genres, moods, themes):
        movie_genres = movie.get("genres") or []
        movie_genres_lower = {str(g).lower() for g in movie_genres}
        parts = []
        if genres:
            matched_g = [g for g in genres if any(alias in movie_genres_lower for alias in _expand_genre_targets(g))]
            if matched_g:
                parts.append(matched_g[0])
        elif movie_genres:
            parts.append(movie_genres[0])

        soup = str(movie.get("overview") or "").lower()
        if moods:
            matched_m = next((mood for mood in moods if any(kw in soup for kw in MOOD_MAP.get(mood, (mood.lower(),)))), None)
            if matched_m:
                parts.append(matched_m)
        if themes and len(parts) < 2:
            matched_t = next((th for th in themes if any(kw in soup for kw in THEME_MAP.get(th, (th.lower(),)))), None)
            if matched_t:
                parts.append(matched_t)

        if parts:
            return " • ".join(parts[:2])
        return "Top curated match"

    def discover_movies(
        self,
        genres=None,
        moods=None,
        themes=None,
        min_rating=0.0,
        release_year_min=1900,
        release_year_max=2030,
        max_runtime=None,
        min_runtime=None,
        language="Any",
        streaming_platform=None,
        exclude_ids=None,
        liked_ids=None,
        sort_by="relevance",
        page=1,
        per_page=18,
        include_unindexed=False,
    ):
        genres = [str(g).strip() for g in (genres or []) if str(g).strip()]
        moods = [str(m).strip() for m in (moods or []) if str(m).strip()]
        themes = [str(t).strip() for t in (themes or []) if str(t).strip()]
        exclude_set = {int(i) for i in (exclude_ids or []) if str(i).isdigit()}
        liked_set = {int(i) for i in (liked_ids or []) if str(i).isdigit()}
        page = max(1, _safe_int(page, 1))
        per_page = max(1, min(100, _safe_int(per_page, 18)))
        min_rating = _safe_float(min_rating, 0.0)
        release_year_min = _safe_int(release_year_min, 1900)
        release_year_max = _safe_int(release_year_max, 2030)
        plat_needle = streaming_platform.strip().lower() if streaming_platform and streaming_platform != "Any" else None
        lang_needle = language.strip().lower() if language and language != "Any" else None

        # Precompute genre aliases and mood/theme keyword tuples once per request
        genre_alias_sets = [_expand_genre_targets(g) for g in genres]
        mood_kw_sets = [MOOD_MAP.get(mood, (mood.lower(),)) for mood in moods]
        theme_kw_sets = [THEME_MAP.get(th, (th.lower(),)) for th in themes]
        inv_genres = 0.35 / len(genres) if genres else 0.0
        inv_moods = 0.25 / len(moods) if moods else 0.0
        inv_themes = 0.25 / len(themes) if themes else 0.0

        # Track only top-K items needed for the requested page (tiny RAM footprint!)
        needed = page * per_page
        # Store lightweight tuples: (sort_key, tie_break_pop, idx, score)
        top_heap = []
        total_count = 0

        movies_all = movie_service.movies
        # Default to poster-bearing rich movies so Page 1 & Page 2 NEVER show blank white 7.5 stub cards
        rich_movies = [m for m in movies_all if m.get("poster_path")]
        movies = movies_all if include_unindexed else (rich_movies if rich_movies else movies_all)
        wants_doc = any("documentary" in g.lower() for g in genres)
        for idx, m in enumerate(movies):
            mid = _safe_int(m.get("id"), -1)
            if mid in exclude_set:
                continue
            if not wants_doc and any(str(g).lower() == "documentary" for g in (m.get("genres") or ())):
                continue

            vote_avg = _safe_float(m.get("vote_average"), 0.0)
            if vote_avg < min_rating:
                continue

            raw_year = m.get("release_year")
            if raw_year is None or raw_year == "":
                year = _safe_int(str(m.get("release_date") or "2000")[:4], 2000)
            else:
                year = _safe_int(raw_year, 2000)
            if not (release_year_min <= year <= release_year_max):
                continue

            if min_runtime or max_runtime:
                runtime = _safe_int(m.get("runtime"), 120)
                if min_runtime and runtime < min_runtime:
                    continue
                if max_runtime and runtime > max_runtime:
                    continue

            if lang_needle:
                orig_lang = str(m.get("original_language") or "en").lower()
                lang_label = str(m.get("language") or "").lower()
                if lang_needle not in (orig_lang, lang_label):
                    continue

            if plat_needle:
                bundled_wp = m.get("watch_providers")
                country_bundle = bundled_wp.get("IN", {}) if isinstance(bundled_wp, dict) else {}
                matched_plat = False
                for bucket in ("flatrate", "rent", "buy"):
                    for p in country_bundle.get(bucket, ()):
                        pname = str(p.get("name") or "").lower()
                        if pname and (plat_needle in pname or pname in plat_needle):
                            matched_plat = True
                            break
                    if matched_plat:
                        break
                if not matched_plat:
                    continue

            # 1. Genre match
            score = 0.5
            if genre_alias_sets:
                movie_genres_lower = {str(g).lower() for g in (m.get("genres") or ())}
                matched_g_count = sum(1 for aliases in genre_alias_sets if any(a in movie_genres_lower for a in aliases))
                if matched_g_count == 0:
                    continue
                score += matched_g_count * inv_genres

            # 2 & 3. Mood / Theme keyword match
            if mood_kw_sets or theme_kw_sets:
                soup = str(m.get("overview") or "").lower()
                if mood_kw_sets:
                    matched_m_count = sum(1 for kws in mood_kw_sets if any(kw in soup for kw in kws))
                    if matched_m_count:
                        score += matched_m_count * inv_moods
                if theme_kw_sets:
                    matched_t_count = sum(1 for kws in theme_kw_sets if any(kw in soup for kw in kws))
                    if matched_t_count:
                        score += matched_t_count * inv_themes

            # Weighted Bayesian rating prevents low-vote 10.0 films from dominating Pulp Fiction / Dark Knight / Matrix
            vote_cnt = _safe_float(m.get("vote_count"), 0.0)
            bayes_avg = (vote_cnt / (vote_cnt + 1000.0)) * vote_avg + (1000.0 / (vote_cnt + 1000.0)) * 6.8
            score += (bayes_avg / 10.0) * 0.22
            # Softly penalize unrequested Horror / Romance hybrids & ultra-low-vote (< 30 votes) outliers
            if vote_cnt < 30:
                score -= 0.12
            if genres:
                req_low = {g.lower() for g in genres}
                m_g_low = {str(g).lower() for g in (m.get("genres") or ())}
                if "horror" not in req_low and "horror" in m_g_low:
                    score -= 0.24
                if "romance" not in req_low and "romance" in m_g_low and ({"sci-fi", "science fiction"} & req_low):
                    score -= 0.24
            # Strongly favor poster-bearing real movies in discovery results so Page 1 & Page 2 look rich
            if m.get("poster_path"):
                score += 0.28
            if mid in liked_set:
                score += 0.04

            pop = _safe_float(m.get("popularity"), 0.0)
            if sort_by == "rating":
                sort_key = bayes_avg + (0.5 if m.get("poster_path") else 0.0)
            elif sort_by == "release_date":
                sort_key = year + (0.5 if m.get("poster_path") else 0.0)
            elif sort_by == "popularity":
                sort_key = pop
            else:
                sort_key = score

            total_count += 1
            entry = (sort_key, pop, idx, score)
            if len(top_heap) < needed:
                heapq.heappush(top_heap, entry)
            elif entry > top_heap[0]:
                heapq.heapreplace(top_heap, entry)

        # Sort descending and slice the requested page
        top_sorted = sorted(top_heap, reverse=True)
        start_idx = (page - 1) * per_page
        end_idx = start_idx + per_page
        paginated_slice = top_sorted[start_idx:end_idx]

        # Deduplicate results by normalized (title, release_year) so duplicate catalog entries don't appear twice
        seen_title_years = set()
        paginated_results = []
        for _, _, idx, score_val in paginated_slice:
            m_item = movies[idx]
            dedup_key = (str(m_item.get("title") or "").strip().lower(), _safe_int(m_item.get("release_year"), 0))
            if dedup_key in seen_title_years:
                continue
            seen_title_years.add(dedup_key)
            m_res = dict(m_item)
            display_match = min(0.99, max(0.65, 0.60 + score_val * 0.25))
            m_res["discovery_score"] = round(float(score_val), 4)
            m_res["similarity_score"] = round(float(display_match), 4)
            m_res["recommendation_reason"] = self._build_reason(m_item, genres, moods, themes)

            bundled_wp = m_res.get("watch_providers")
            in_bundle = bundled_wp.get("IN") if isinstance(bundled_wp, dict) else None
            if in_bundle:
                m_res["watch_providers"] = {
                    "subscription": in_bundle.get("flatrate", []),
                    "rent": in_bundle.get("rent", []),
                    "buy": in_bundle.get("buy", []),
                    "has_availability": True,
                    "source": "Catalogue Pre-indexed",
                }
            else:
                m_res["watch_providers"] = {
                    "subscription": [],
                    "rent": [],
                    "buy": [],
                    "has_availability": False,
                    "source": "Catalogue Pre-indexed",
                }
            paginated_results.append(m_res)

        return {
            "total": total_count,
            "page": page,
            "per_page": per_page,
            "total_pages": (total_count + per_page - 1) // per_page if total_count else 0,
            "movies": paginated_results,
        }


discovery_service = DiscoveryService()
