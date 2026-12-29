"""
CineMatch Flask Backend Application
RESTful API for ML Movie Recommendations, Catalog Search, and Legal OTT Availability.
Also serves frontend build in production.
"""

import os
import logging
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv

# Load local .env if present
load_dotenv()

# Optional Sentry error tracking (activates only when SENTRY_DSN is set)
_sentry_dsn = os.getenv("SENTRY_DSN", "").strip()
if _sentry_dsn:
    try:
        import sentry_sdk
        from sentry_sdk.integrations.flask import FlaskIntegration
        sentry_sdk.init(dsn=_sentry_dsn, integrations=[FlaskIntegration()], traces_sample_rate=0.1)
    except Exception as _se:
        logging.getLogger("cinematch").warning(f"Sentry init skipped: {_se}")

from movie_service import movie_service
from recommender import recommender
from ott_service import ott_service
from neural_recommender import neural_service
from database import init_db, seed_movies_from_json, seed_tv_from_sqlite_if_empty
from auth_service import auth_service
from community_service import community_service
from discovery_service import discovery_service
from tv_service import tv_service

# Initialize database schema and ensure catalog is seeded
init_db()
seed_movies_from_json()
seed_tv_from_sqlite_if_empty()

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("cinematch")

# Dist path
DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))

if os.path.exists(DIST_DIR):
    app = Flask(__name__, static_folder=DIST_DIR, static_url_path="")
    logger.info(f"Serving production frontend from: {DIST_DIR}")
else:
    app = Flask(__name__)
    logger.info("Running in API-only mode (frontend dist not found).")

# Enable CORS for all routes (supports development & production; Bearer token auth, no cookies)
CORS(
    app,
    resources={r"/api/*": {"origins": "*"}},
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    supports_credentials=False
)

# Optional rate limiting (gracefully degrades to no-op if Flask-Limiter isn't installed)
try:
    from flask_limiter import Limiter
    from flask_limiter.util import get_remote_address
    limiter = Limiter(get_remote_address, app=app, default_limits=[], storage_uri="memory://")
    def _rate_limit(rule):
        return limiter.limit(rule)
except ImportError:
    limiter = None
    def _rate_limit(_rule):
        def _decorator(fn):
            return fn
        return _decorator


def _parse_int(value, default=1, min_val=None, max_val=None):
    """Safely parses an integer parameter with optional clamping."""
    try:
        num = int(value)
    except (ValueError, TypeError):
        num = default
    if min_val is not None:
        num = max(min_val, num)
    if max_val is not None:
        num = min(max_val, num)
    return num


@app.after_request
def add_security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.route("/api/health", methods=["GET"])
def health_check():
    """Health status and recommender readiness."""
    gpu_status = neural_service.get_status()
    return jsonify({
        "status": "healthy",
        "app": "CineMatch API",
        "version": "1.1.0",
        "movies_indexed": len(movie_service.movies),
        "recommender_ready": recommender.tfidf_matrix is not None,
        "neural_model_ready": neural_service.is_loaded,
        "neural_backend_mode": neural_service.backend_mode,
        "gpu_device": gpu_status.get("gpu_device"),
        "database_backend": "postgresql" if os.getenv("DATABASE_URL", "").strip().startswith(("postgres://", "postgresql://")) else "sqlite",
        "tmdb_configured": bool(os.getenv("TMDB_API_KEY"))
    }), 200


@app.route("/api/featured", methods=["GET"])
def get_featured():
    """Returns hero movie and curated carousel rows."""
    try:
        data = movie_service.get_featured_content()
        return jsonify({"success": True, "data": data}), 200
    except Exception as e:
        logger.error(f"Error in /api/featured: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/movies", methods=["GET"])
def get_movies():
    """Paginated list of movies with optional filters."""
    try:
        genre = request.args.get("genre")
        year = request.args.get("year")
        min_rating = request.args.get("min_rating")
        sort_by = request.args.get("sort_by", "popularity")
        page = _parse_int(request.args.get("page", 1), 1, min_val=1)
        per_page = _parse_int(request.args.get("per_page", 24), 24, min_val=1, max_val=100)

        results = movie_service.get_all_movies(
            genre=genre,
            year=year,
            min_rating=min_rating,
            sort_by=sort_by,
            page=page,
            per_page=per_page
        )
        return jsonify({"success": True, "data": results}), 200
    except Exception as e:
        logger.error(f"Error in /api/movies: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/movies/upcoming", methods=["GET"])
def get_upcoming_movies_endpoint():
    """Returns upcoming movies sorted by release date (updated daily at 12:00 AM IST)."""
    try:
        page = _parse_int(request.args.get("page", 1), 1, min_val=1)
        per_page = _parse_int(request.args.get("per_page", 20), 20, min_val=1, max_val=100)
        data = movie_service.get_upcoming_movies(page=page, per_page=per_page)
        return jsonify({"success": True, "data": data}), 200
    except Exception as e:
        logger.error(f"Error in /api/movies/upcoming: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/movies/now-playing", methods=["GET"])
def get_now_playing_movies_endpoint():
    """Returns newly released / now playing movies (updated daily at 12:00 AM IST)."""
    try:
        page = _parse_int(request.args.get("page", 1), 1, min_val=1)
        per_page = _parse_int(request.args.get("per_page", 20), 20, min_val=1, max_val=100)
        data = movie_service.get_now_playing_movies(page=page, per_page=per_page)
        return jsonify({"success": True, "data": data}), 200
    except Exception as e:
        logger.error(f"Error in /api/movies/now-playing: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/catalog/sync-status", methods=["GET"])
def get_catalog_sync_status_endpoint():
    """Returns last daily sync timestamp and feed counts."""
    try:
        return jsonify({"success": True, "data": movie_service.get_catalog_sync_status()}), 200
    except Exception as e:
        logger.error(f"Error in /api/catalog/sync-status: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/admin/sync-daily", methods=["POST"])
def trigger_daily_sync_endpoint():
    """Manually triggers a TMDB daily catalog sync (requires X-Sync-Secret or admin JWT)."""
    import hmac
    sync_secret = os.getenv("SYNC_SECRET", "").strip()
    provided_secret = request.headers.get("X-Sync-Secret", "").strip()
    secret_ok = bool(sync_secret and provided_secret and hmac.compare_digest(provided_secret, sync_secret))
    admin_ok = False
    if not secret_ok:
        payload = get_auth_user()
        if payload:
            profile = auth_service.get_user_profile(payload["sub"])
            admin_ok = bool(profile and profile.get("role") == "admin")
    if not (secret_ok or admin_ok):
        return jsonify({"success": False, "error": "Admin authorization required"}), 401

    try:
        from sync_daily_catalog import sync_daily_catalog
        result = sync_daily_catalog(region=request.args.get("region", "IN").upper(), pages=2, max_details=30)
        if result.get("success"):
            movie_service.load_daily_snapshot()
        status_code = 200 if result.get("success") else 500
        return jsonify(result), status_code
    except Exception as e:
        logger.error(f"Error in /api/admin/sync-daily: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/movies/<int:movie_id>", methods=["GET"])
def get_movie_detail(movie_id):
    """Returns full metadata for a specific movie."""
    try:
        movie = movie_service.get_movie_by_id(movie_id)
        if not movie:
            return jsonify({"success": False, "error": f"Movie with ID {movie_id} not found"}), 404

        # Lazily backfill missing poster/runtime/overview from TMDB when available
        movie = movie_service.enrich_movie_metadata(movie)

        # Include default watch providers for quick display
        country = request.args.get("country", "IN")
        providers = ott_service.get_watch_providers(movie, country=country)

        # Include 6 similar movies immediately
        similar = recommender.recommend_similar_by_id(movie_id, top_n=6)

        return jsonify({
            "success": True,
            "movie": movie,
            "watch_providers": providers,
            "similar_movies": similar
        }), 200
    except Exception as e:
        logger.error(f"Error in /api/movies/{movie_id}: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/search", methods=["GET"])
def search_movies():
    """Multi-attribute instant search."""
    try:
        q = request.args.get("q", "")
        genre = request.args.get("genre")
        min_rating = request.args.get("min_rating")
        sort_by = request.args.get("sort_by", "relevance")
        limit = _parse_int(request.args.get("limit", 24), 24, min_val=1, max_val=100)
        page = _parse_int(request.args.get("page", 1), 1, min_val=1)

        results = movie_service.search_movies(
            query=q,
            genre=genre,
            min_rating=min_rating,
            sort_by=sort_by,
            limit=limit,
            page=page
        )
        return jsonify({"success": True, "data": results}), 200
    except Exception as e:
        logger.error(f"Error in /api/search: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/genres", methods=["GET"])
def get_genres():
    """Returns list of distinct genres in dataset."""
    try:
        genres = movie_service.get_genres()
        return jsonify({"success": True, "genres": genres}), 200
    except Exception as e:
        logger.error(f"Error in /api/genres: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/recommend/<int:movie_id>", methods=["GET"])
def recommend_similar(movie_id):
    """
    ML Content-Based Similarity Endpoint:
    Returns similar movies based on TF-IDF cosine similarity.
    """
    try:
        count = _parse_int(request.args.get("count", 10), 10, min_val=1, max_val=50)
        raw_excl = request.args.get("exclude_ids", "")
        exclude_ids = [int(x) for x in raw_excl.split(",") if x.strip().isdigit()] if raw_excl else None
        recommendations = recommender.recommend_similar_by_id(movie_id, top_n=count, exclude_ids=exclude_ids)
        return jsonify({
            "success": True,
            "target_movie_id": movie_id,
            "algorithm": "TF-IDF Vectorization & Cosine Similarity on Weighted Metadata",
            "count": len(recommendations),
            "recommendations": recommendations
        }), 200
    except Exception as e:
        logger.error(f"Error in /api/recommend/{movie_id}: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/recommend/personalized", methods=["POST"])
def recommend_personalized():
    """
    Personalized Content-Based Recommendation Endpoint:
    Accepts user profile: liked_movie_ids, watched_movie_ids, favorite_genres.
    Aggregates profile vector and calculates cosine similarity.
    """
    try:
        body = request.get_json(silent=True) or {}
        liked_ids = body.get("liked_movie_ids", [])
        watched_ids = body.get("watched_movie_ids", [])
        favorite_genres = body.get("favorite_genres", [])
        count = _parse_int(body.get("count", 12), 12, min_val=1, max_val=50)

        recommendations = recommender.recommend_personalized(
            liked_ids=liked_ids,
            watched_ids=watched_ids,
            favorite_genres=favorite_genres,
            top_n=count
        )

        return jsonify({
            "success": True,
            "algorithm": "Aggregated User Profile TF-IDF Vector & Cosine Similarity",
            "taste_profile": {
                "liked_count": len(liked_ids),
                "watched_count": len(watched_ids),
                "favorite_genres": favorite_genres
            },
            "count": len(recommendations),
            "recommendations": recommendations
        }), 200
    except Exception as e:
        logger.error(f"Error in /api/recommend/personalized: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/recommend/retrain", methods=["POST"])
def retrain_model_route():
    """
    Continuous Learning Model Retraining Endpoint:
    Dynamically recalculates the user's high-dimensional vector based on recent
    interactions (liked, watched, watchlist, disliked, favorite genres, mood).
    Returns updated recommendations and training telemetry.
    """
    try:
        body = request.get_json(silent=True) or {}
        liked_ids = body.get("liked_movie_ids", [])
        watched_ids = body.get("watched_movie_ids", [])
        disliked_ids = body.get("disliked_movie_ids", [])
        watchlist_ids = body.get("watchlist_movie_ids", [])
        favorite_genres = body.get("favorite_genres", [])
        mood = body.get("mood")
        era = body.get("era")
        count = _parse_int(body.get("count", 12), 12, min_val=1, max_val=50)

        result = recommender.retrain_user_model(
            liked_ids=liked_ids,
            watched_ids=watched_ids,
            disliked_ids=disliked_ids,
            watchlist_ids=watchlist_ids,
            favorite_genres=favorite_genres,
            mood=mood,
            era=era,
            top_n=count
        )

        return jsonify({
            "success": True,
            "message": "Continuous learning model retrained successfully",
            "recommendations": result["recommendations"],
            "model_telemetry": result["model_telemetry"]
        }), 200
    except Exception as e:
        logger.error(f"Error in /api/recommend/retrain: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/recommend/onboarding", methods=["POST"])
def onboarding_mcq_route():
    """
    Onboarding Personalization MCQ Endpoint:
    Accepts MCQ answers (last watched film/series, favorite genres, current mood, era/pacing)
    and computes initial Next to Watch personalized recommendations.
    """
    try:
        body = request.get_json(silent=True) or {}
        last_watched = body.get("last_watched", "")
        genres = body.get("genres", [])
        mood = body.get("mood", "")
        era_pacing = body.get("era_pacing", "")
        already_watched_ids = body.get("already_watched_ids", [])
        count = _parse_int(body.get("count", 10), 10, min_val=1, max_val=50)

        result = recommender.recommend_onboarding_mcq(
            last_watched=last_watched,
            genres=genres,
            mood=mood,
            era_pacing=era_pacing,
            already_watched_ids=already_watched_ids,
            top_n=count
        )

        return jsonify({
            "success": True,
            "data": result
        }), 200
    except Exception as e:
        logger.error(f"Error in /api/recommend/onboarding: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/ai/describe-match", methods=["POST"])
def ai_describe_match_route():
    """
    'For You AI' Agent Natural Language Matcher:
    Accepts user free-text plot/vibe description (e.g. 'high-stakes mind game with a twist in a rainy city')
    and returns top 10 recommended movies with human-readable AI justification and OTT availability.
    """
    try:
        body = request.get_json(silent=True) or {}
        description = str(body.get("description", "")).strip()
        preferred_genres = body.get("preferred_genres", [])
        mood = body.get("mood", "")
        exclude_ids = body.get("exclude_ids", [])
        count = _parse_int(body.get("count", 10), 10, min_val=1, max_val=50)

        if not description and not preferred_genres:
            return jsonify({
                "success": False,
                "error": "Please provide a description or select at least one genre."
            }), 400

        recommendations = recommender.recommend_by_natural_language(
            description=description,
            preferred_genres=preferred_genres,
            mood=mood,
            exclude_ids=exclude_ids,
            top_n=count
        )

        return jsonify({
            "success": True,
            "query": {
                "description": description,
                "preferred_genres": preferred_genres,
                "mood": mood
            },
            "count": len(recommendations),
            "recommendations": recommendations
        }), 200
    except Exception as e:
        logger.error(f"Error in /api/ai/describe-match: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/watch-providers/<int:movie_id>", methods=["GET"])
def get_watch_providers_route(movie_id):
    """
    Returns legal OTT streaming, rent, and buy providers for a movie or TV show in a specific country.
    Country defaults to India ('IN'). Pass ?type=tv for web series.
    """
    try:
        country = request.args.get("country", "IN").upper()
        media_type = request.args.get("type", "movie").lower()
        if media_type == "tv":
            show = tv_service.get_tv_by_tmdb_id(movie_id)
            if not show:
                return jsonify({"success": False, "error": f"TV show with TMDB ID {movie_id} not found"}), 404
            provider_data = ott_service.get_watch_providers(show, country=country, title=show.get("name"), media_type="tv")
        else:
            movie = movie_service.get_movie_by_id(movie_id)
            if not movie:
                return jsonify({"success": False, "error": f"Movie with ID {movie_id} not found"}), 404
            provider_data = ott_service.get_watch_providers(movie, country=country, media_type="movie")
        return jsonify({
            "success": True,
            "data": provider_data
        }), 200
    except Exception as e:
        logger.error(f"Error in /api/watch-providers/{movie_id}: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/model/status", methods=["GET"])
def get_model_status():
    """Returns local GPU/neural model status, architecture telemetry and training info."""
    try:
        status = neural_service.get_status()
        return jsonify({"success": True, "data": status}), 200
    except Exception as e:
        logger.error(f"Error in /api/model/status: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/model/train", methods=["POST"])
def retrain_neural_model():
    """Triggers local training of the PyTorch Neural Collaborative Filtering model (authenticated local only)."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required to trigger model training."}), 401

    if os.getenv("RENDER") or os.getenv("ENV") == "production" or os.getenv("FLASK_ENV") == "production":
        return jsonify({
            "success": False,
            "error": "On-demand GPU training is disabled on cloud hosting. Train locally and deploy weights."
        }), 403

    try:
        from train_gpu_model import train_neural_model
        meta = train_neural_model()
        neural_service.load_model()
        return jsonify({
            "success": True,
            "message": "Neural Collaborative Filtering model successfully trained locally!",
            "meta": {k: v for k, v in meta.items() if k != "tmdb_to_idx"}
        }), 200
    except Exception as e:
        logger.error(f"Error in /api/model/train: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/recommend/neural", methods=["POST"])
def get_neural_recommendations():
    """
    Computes high-dimensional neural embedding recommendations using the trained
    Neural Collaborative Filtering (NeuMF) dual-tower PyTorch model, with graceful
    fallback to the TF-IDF content-based recommender when weights are not loaded.
    """
    try:
        body = request.get_json(silent=True) or {}
        liked_ids = [int(i) for i in body.get("liked_ids", []) if str(i).isdigit()]
        watched_ids = [int(i) for i in body.get("watched_ids", []) if str(i).isdigit()]
        exclude_ids = [int(i) for i in body.get("exclude_ids", []) if str(i).isdigit()]
        top_n = _parse_int(body.get("top_n", 12), 12, min_val=1, max_val=50)

        all_input_liked = list(set(liked_ids + watched_ids))
        all_excludes = list(set(exclude_ids + watched_ids))

        all_catalog = movie_service.movies
        recs = neural_service.predict_user_catalog_affinities(
            liked_tmdb_ids=all_input_liked,
            candidate_movies=all_catalog,
            exclude_ids=all_excludes
        )

        if not recs:
            # Graceful fallback to TF-IDF recommender if neural model weights are not loaded
            recs = recommender.recommend_personalized(
                liked_ids=all_input_liked,
                watched_ids=all_excludes,
                favorite_genres=body.get("favorite_genres", []),
                top_n=top_n
            )
            model_type = "hybrid_tfidf_fallback"
        else:
            recs = recs[:top_n]
            model_type = neural_service.backend_mode

        return jsonify({
            "success": True,
            "model_type": model_type,
            "hardware": neural_service.get_status().get("gpu_device"),
            "count": len(recs),
            "recommendations": recs
        }), 200
    except Exception as e:
        logger.error(f"Error in /api/recommend/neural: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


def get_auth_user():
    """Extracts and verifies JWT token from Authorization header."""
    auth_header = request.headers.get("Authorization", "")
    parts = auth_header.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return auth_service.decode_token(parts[1])


# -----------------------------------------------------------------
# AUTHENTICATION ENDPOINTS (JWT + Werkzeug Hashing)
# -----------------------------------------------------------------
@app.route("/api/auth/register", methods=["POST"])
@_rate_limit("10 per minute")
def auth_register():
    data = request.get_json(silent=True) or {}
    username = data.get("username", "")
    email = data.get("email", "")
    password = data.get("password", "")
    avatar = data.get("avatar", "🎬")

    result = auth_service.register(username, email, password, avatar=avatar)
    status_code = 201 if result.get("success") else 400
    return jsonify(result), status_code


@app.route("/api/auth/login", methods=["POST"])
@_rate_limit("20 per minute")
def auth_login():
    data = request.get_json(silent=True) or {}
    username_or_email = data.get("username_or_email", "")
    password = data.get("password", "")

    result = auth_service.login(username_or_email, password)
    status_code = 200 if result.get("success") else 401
    return jsonify(result), status_code


@app.route("/api/auth/me", methods=["GET"])
def auth_me():
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Unauthorized"}), 401

    profile = auth_service.get_user_profile(payload["sub"])
    if not profile:
        return jsonify({"success": False, "error": "User not found"}), 404

    return jsonify({"success": True, "user": profile}), 200


# -----------------------------------------------------------------
# COMMUNITY RATINGS (1-10)
# -----------------------------------------------------------------
@app.route("/api/movies/<int:movie_id>/ratings", methods=["GET"])
def get_movie_ratings(movie_id):
    payload = get_auth_user()
    user_id = payload["sub"] if payload else None
    summary = community_service.get_movie_ratings_summary(movie_id, user_id=user_id)
    return jsonify({"success": True, "data": summary}), 200


@app.route("/api/movies/<int:movie_id>/rating", methods=["POST"])
def submit_movie_rating(movie_id):
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required to submit rating"}), 401

    data = request.get_json(silent=True) or {}
    rating = data.get("rating")
    if isinstance(rating, bool) or not isinstance(rating, int) or not (1 <= rating <= 10):
        return jsonify({"success": False, "error": "Rating must be an integer between 1 and 10"}), 400

    result = community_service.rate_movie(payload["sub"], movie_id, rating)
    status_code = 200 if result.get("success") else 400
    return jsonify(result), status_code


@app.route("/api/movies/<int:movie_id>/rating", methods=["DELETE"])
def delete_movie_rating(movie_id):
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401

    result = community_service.delete_rating(payload["sub"], movie_id)
    return jsonify(result), 200


# -----------------------------------------------------------------
# COMMUNITY REVIEWS WITH VADER SENTIMENT CLASSIFICATION
# -----------------------------------------------------------------
@app.route("/api/movies/<int:movie_id>/reviews", methods=["GET"])
def get_movie_reviews_endpoint(movie_id):
    payload = get_auth_user()
    user_id = payload["sub"] if payload else None
    sort_by = request.args.get("sort_by", "most_helpful")
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 10))

    result = community_service.get_movie_reviews(
        movie_id=movie_id,
        sort_by=sort_by,
        page=page,
        per_page=per_page,
        current_user_id=user_id
    )
    return jsonify({"success": True, "data": result}), 200


@app.route("/api/movies/<int:movie_id>/reviews", methods=["POST"])
@_rate_limit("15 per minute")
def submit_movie_review_endpoint(movie_id):
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required to post a review"}), 401

    data = request.get_json(silent=True) or {}
    title = data.get("title", "")
    content = data.get("content", "")
    rating = data.get("rating")
    contains_spoilers = bool(data.get("contains_spoilers", False))

    if rating is None or isinstance(rating, bool):
        return jsonify({"success": False, "error": "Rating (1-10) is required for review"}), 400
    try:
        rating_int = int(rating)
    except (ValueError, TypeError):
        return jsonify({"success": False, "error": "Rating must be an integer between 1 and 10"}), 400

    result = community_service.create_review(
        user_id=payload["sub"],
        movie_id=movie_id,
        title=title,
        content=content,
        rating=rating_int,
        contains_spoilers=contains_spoilers
    )
    status_code = 201 if result.get("success") else 400
    return jsonify(result), status_code


@app.route("/api/reviews/<int:review_id>", methods=["PUT"])
def edit_movie_review_endpoint(review_id):
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401

    data = request.get_json(silent=True) or {}
    try:
        rating_int = int(data.get("rating", 7))
    except (ValueError, TypeError):
        return jsonify({"success": False, "error": "Rating must be an integer between 1 and 10"}), 400
    result = community_service.edit_review(
        review_id=review_id,
        user_id=payload["sub"],
        title=data.get("title", ""),
        content=data.get("content", ""),
        rating=rating_int,
        contains_spoilers=bool(data.get("contains_spoilers", False))
    )
    status_code = 200 if result.get("success") else 400
    return jsonify(result), status_code


@app.route("/api/reviews/<int:review_id>", methods=["DELETE"])
def delete_movie_review_endpoint(review_id):
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401

    result = community_service.delete_review(review_id, payload["sub"])
    status_code = 200 if result.get("success") else 400
    return jsonify(result), status_code


@app.route("/api/reviews/<int:review_id>/vote", methods=["POST"])
def vote_movie_review_endpoint(review_id):
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required to vote"}), 401

    data = request.get_json() or {}
    vote_type = int(data.get("vote_type", 1))
    result = community_service.vote_review(review_id, payload["sub"], vote_type)
    return jsonify(result), 200


@app.route("/api/reviews/<int:review_id>/report", methods=["POST"])
def report_movie_review_endpoint(review_id):
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401

    data = request.get_json() or {}
    reason = data.get("reason", "Inappropriate content")
    result = community_service.report_review(review_id, payload["sub"], reason)
    return jsonify(result), 200


# -----------------------------------------------------------------
# USER WATCHLIST & WATCH HISTORY (Already Watched)
# -----------------------------------------------------------------
@app.route("/api/user/watchlist/<int:movie_id>", methods=["POST"])
def toggle_user_watchlist(movie_id):
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401
    result = community_service.toggle_watchlist(payload["sub"], movie_id)
    return jsonify(result), 200


@app.route("/api/user/watched/<int:movie_id>", methods=["POST"])
def toggle_user_watched(movie_id):
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401
    result = community_service.toggle_watched(payload["sub"], movie_id)
    return jsonify(result), 200


@app.route("/api/user/watchlist", methods=["GET"])
def get_user_watchlist_endpoint():
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401
    items = community_service.get_user_watchlist(payload["sub"])
    return jsonify({"success": True, "data": items}), 200


@app.route("/api/user/watched", methods=["GET"])
def get_user_watched_endpoint():
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401
    items = community_service.get_user_watch_history(payload["sub"])
    return jsonify({"success": True, "data": items}), 200


@app.route("/api/user/ratings", methods=["GET"])
def get_user_ratings_endpoint():
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401
    items = community_service.get_user_ratings_history(payload["sub"])
    return jsonify({"success": True, "data": items}), 200


# -----------------------------------------------------------------
# PERSONALIZED MOVIE DISCOVERY (Multi-filter, Mood, Theme, OTT)
# -----------------------------------------------------------------
@app.route("/api/discovery/recommend", methods=["POST"])
def discovery_recommend():
    try:
        body = request.get_json(force=True, silent=True) or {}
        genres = body.get("genres", [])
        moods = body.get("moods", [])
        themes = body.get("themes", [])
        min_rating = float(body.get("min_rating") or 0.0)
        release_year_min = _parse_int(body.get("release_year_min", 1900), 1900, min_val=1900, max_val=2030)
        release_year_max = _parse_int(body.get("release_year_max", 2030), 2030, min_val=1900, max_val=2030)
        min_runtime = _parse_int(body.get("min_runtime"), None, min_val=1) if body.get("min_runtime") else None
        max_runtime = _parse_int(body.get("max_runtime"), None, min_val=1) if body.get("max_runtime") else None
        language = body.get("language", "Any")
        streaming_platform = body.get("streaming_platform", None)
        exclude_ids = body.get("exclude_ids", [])
        liked_ids = body.get("liked_ids", [])
        sort_by = body.get("sort_by", "relevance")
        page = _parse_int(body.get("page", 1), 1, min_val=1)
        per_page = _parse_int(body.get("per_page", 18), 18, min_val=1, max_val=100)

        results = discovery_service.discover_movies(
            genres=genres,
            moods=moods,
            themes=themes,
            min_rating=min_rating,
            release_year_min=release_year_min,
            release_year_max=release_year_max,
            min_runtime=min_runtime,
            max_runtime=max_runtime,
            language=language,
            streaming_platform=streaming_platform,
            exclude_ids=exclude_ids,
            liked_ids=liked_ids,
            sort_by=sort_by,
            page=page,
            per_page=per_page
        )
        return jsonify({"success": True, "data": results}), 200
    except Exception as e:
        logger.error(f"Error in /api/discovery/recommend: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


# -----------------------------------------------------------------
# TV / WEB SERIES DEDICATED DATABASE API ENDPOINTS
# -----------------------------------------------------------------
@app.route("/api/tv", methods=["GET"])
def get_tv_shows_endpoint():
    """Returns paginated TV shows with filtering and sorting."""
    try:
        genre = request.args.get("genre")
        min_rating = request.args.get("min_rating")
        sort_by = request.args.get("sort_by", "popularity")
        page = int(request.args.get("page", 1))
        per_page = int(request.args.get("per_page", 20))

        data = tv_service.get_shows(
            category=None,
            genre=genre,
            min_rating=float(min_rating) if min_rating else None,
            sort_by=sort_by,
            page=page,
            per_page=per_page
        )
        return jsonify({"success": True, "data": data}), 200
    except Exception as e:
        logger.error(f"Error in /api/tv: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/tv/trending", methods=["GET"])
def get_tv_trending_endpoint():
    """Returns trending TV shows from persistent database."""
    try:
        page = int(request.args.get("page", 1))
        per_page = int(request.args.get("per_page", 20))
        data = tv_service.get_shows(category="trending", page=page, per_page=per_page)
        return jsonify({"success": True, "data": data}), 200
    except Exception as e:
        logger.error(f"Error in /api/tv/trending: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/tv/popular", methods=["GET"])
def get_tv_popular_endpoint():
    """Returns popular TV shows from persistent database."""
    try:
        page = int(request.args.get("page", 1))
        per_page = int(request.args.get("per_page", 20))
        data = tv_service.get_shows(category="popular", page=page, per_page=per_page)
        return jsonify({"success": True, "data": data}), 200
    except Exception as e:
        logger.error(f"Error in /api/tv/popular: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/tv/top-rated", methods=["GET"])
def get_tv_top_rated_endpoint():
    """Returns top rated TV shows from persistent database."""
    try:
        page = int(request.args.get("page", 1))
        per_page = int(request.args.get("per_page", 20))
        data = tv_service.get_shows(category="top_rated", page=page, per_page=per_page)
        return jsonify({"success": True, "data": data}), 200
    except Exception as e:
        logger.error(f"Error in /api/tv/top-rated: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/tv/search", methods=["GET"])
def search_tv_shows_endpoint():
    """Search TV shows by title, overview, genre, or creator."""
    try:
        query = request.args.get("q", request.args.get("query", "")).strip()
        page = int(request.args.get("page", 1))
        per_page = int(request.args.get("per_page", 20))
        data = tv_service.search_tv(query=query, page=page, per_page=per_page)
        return jsonify({"success": True, "data": data}), 200
    except Exception as e:
        logger.error(f"Error in /api/tv/search: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/tv/<int:tmdb_id>", methods=["GET"])
def get_tv_detail_endpoint(tmdb_id):
    """Returns full metadata and seasons list for a specific TV show."""
    try:
        show = tv_service.get_tv_by_tmdb_id(tmdb_id)
        if not show:
            # Sync lazily from TMDB if not already in catalog
            show = tv_service.sync_full_tv_show(tmdb_id)

        if not show:
            return jsonify({"success": False, "error": f"TV Show with TMDB ID {tmdb_id} not found"}), 404

        # Include OTT providers if available (media_type="tv" hits /3/tv/<id>/watch/providers!)
        country = request.args.get("country", "IN")
        try:
            ott_info = ott_service.get_watch_providers(show, country=country, title=show["name"], media_type="tv")
        except Exception:
            ott_info = None
        show["watch_providers"] = ott_info

        # Include community ratings summary
        payload = get_auth_user()
        user_id = payload["sub"] if payload else None
        show["community_ratings"] = tv_service.get_tv_ratings_summary(tmdb_id, user_id=user_id)

        # Include user's watch progress if authenticated
        if user_id:
            show["user_progress"] = tv_service.get_user_tv_progress(user_id, tmdb_id=tmdb_id)

        return jsonify({"success": True, "data": show}), 200
    except Exception as e:
        logger.error(f"Error in /api/tv/{tmdb_id}: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/tv/<int:tmdb_id>/seasons", methods=["GET"])
def get_tv_seasons_endpoint(tmdb_id):
    """Returns seasons list for a specific TV show."""
    try:
        seasons = tv_service.get_seasons(tmdb_id)
        return jsonify({"success": True, "data": seasons}), 200
    except Exception as e:
        logger.error(f"Error in /api/tv/{tmdb_id}/seasons: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/tv/<int:tmdb_id>/seasons/<int:season_number>", methods=["GET"])
def get_tv_season_episodes_endpoint(tmdb_id, season_number):
    """Returns season details and full episode list."""
    try:
        res = tv_service.get_season_episodes(tmdb_id, season_number)
        status_code = 200 if res.get("success") else 404
        return jsonify(res), status_code
    except Exception as e:
        logger.error(f"Error in /api/tv/{tmdb_id}/seasons/{season_number}: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/tv/<int:tmdb_id>/rate", methods=["POST"])
def rate_tv_endpoint(tmdb_id):
    """Submits or updates a 1-10 rating for a TV show."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required to submit rating"}), 401

    data = request.get_json(silent=True) or {}
    rating = data.get("rating")
    if isinstance(rating, bool) or not isinstance(rating, int) or not (1 <= rating <= 10):
        return jsonify({"success": False, "error": "Rating must be an integer between 1 and 10"}), 400

    result = tv_service.rate_tv(payload["sub"], tmdb_id, rating)
    status_code = 200 if result.get("success") else 400
    return jsonify(result), status_code


@app.route("/api/tv/<int:tmdb_id>/rate", methods=["DELETE"])
def delete_tv_rating_endpoint(tmdb_id):
    """Deletes the authenticated user's rating for a TV show."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401

    result = tv_service.delete_tv_rating(payload["sub"], tmdb_id)
    return jsonify(result), 200


@app.route("/api/tv/<int:tmdb_id>/review", methods=["POST"])
@_rate_limit("15 per minute")
def submit_tv_review_endpoint(tmdb_id):
    """Submits an explainable user review with VADER sentiment analysis."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required to post a review"}), 401

    data = request.get_json(silent=True) or {}
    title = data.get("title", "")
    content = data.get("content", "")
    rating = data.get("rating")
    contains_spoilers = bool(data.get("contains_spoilers", False))

    if rating is None or isinstance(rating, bool):
        return jsonify({"success": False, "error": "Rating (1-10) is required for review"}), 400
    try:
        rating_int = int(rating)
    except (ValueError, TypeError):
        return jsonify({"success": False, "error": "Rating must be an integer between 1 and 10"}), 400

    result = tv_service.create_tv_review(
        user_id=payload["sub"],
        tmdb_id=tmdb_id,
        title=title,
        content=content,
        rating=rating_int,
        contains_spoilers=contains_spoilers
    )
    status_code = 201 if result.get("success") else 400
    return jsonify(result), status_code


@app.route("/api/tv/<int:tmdb_id>/reviews", methods=["GET"])
def get_tv_reviews_endpoint(tmdb_id):
    """Returns paginated reviews for a TV show."""
    payload = get_auth_user()
    user_id = payload["sub"] if payload else None
    sort_by = request.args.get("sort_by", "most_helpful")
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 10))

    result = tv_service.get_tv_reviews(
        tmdb_id=tmdb_id,
        sort_by=sort_by,
        page=page,
        per_page=per_page,
        current_user_id=user_id
    )
    return jsonify({"success": True, "data": result}), 200


@app.route("/api/tv/reviews/<int:review_id>/vote", methods=["POST"])
def vote_tv_review_endpoint(review_id):
    """Vote helpful (+1) or unhelpful (-1) on a TV show review."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required to vote"}), 401

    data = request.get_json() or {}
    vote_type = int(data.get("vote_type", 1))
    result = tv_service.vote_tv_review(review_id, payload["sub"], vote_type)
    return jsonify(result), 200


@app.route("/api/tv/reviews/<int:review_id>/report", methods=["POST"])
def report_tv_review_endpoint(review_id):
    """Report a TV show review for moderation."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401

    data = request.get_json() or {}
    reason = data.get("reason", "Inappropriate content")
    result = tv_service.report_tv_review(review_id, payload["sub"], reason)
    return jsonify(result), 200


@app.route("/api/tv/<int:tmdb_id>/watchlist", methods=["POST"])
def toggle_tv_watchlist_endpoint(tmdb_id):
    """Toggles TV show in the authenticated user's watchlist."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401

    result = tv_service.toggle_tv_watchlist(payload["sub"], tmdb_id)
    return jsonify(result), 200


@app.route("/api/tv/<int:tmdb_id>/progress", methods=["POST"])
def update_tv_progress_endpoint(tmdb_id):
    """Updates watch progress (status, watched_season, watched_episode, last_watched_episode)."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401

    data = request.get_json() or {}
    status = data.get("status", "watching")
    watched_season = int(data.get("watched_season", 1))
    watched_episode = int(data.get("watched_episode", 0))
    last_watched_episode = data.get("last_watched_episode")

    result = tv_service.update_watch_progress(
        user_id=payload["sub"],
        tmdb_id=tmdb_id,
        status=status,
        watched_season=watched_season,
        watched_episode=watched_episode,
        last_watched_episode=last_watched_episode
    )
    status_code = 200 if result.get("success") else 400
    return jsonify(result), status_code


@app.route("/api/user/sync-local", methods=["POST"])
def sync_local_state_endpoint():
    """Merges guest localStorage watchlist/watched IDs into authenticated user's persistent DB."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401
    data = request.get_json(silent=True) or {}
    result = community_service.sync_local_state(
        user_id=payload["sub"],
        watchlist_ids=data.get("watchlist_ids", []),
        watched_ids=data.get("watched_ids", []),
    )
    return jsonify(result), 200


@app.route("/api/tv/<int:tmdb_id>/episodes/toggle", methods=["POST"])
def toggle_tv_episode_endpoint(tmdb_id):
    """Toggles watched state of an individual TV episode and syncs show progress."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401
    data = request.get_json(silent=True) or {}
    season_number = _parse_int(data.get("season_number", 1), 1, min_val=0)
    episode_number = _parse_int(data.get("episode_number", 1), 1, min_val=1)
    episode_name = data.get("episode_name")
    result = tv_service.toggle_episode_watched(
        user_id=payload["sub"],
        tmdb_id=tmdb_id,
        season_number=season_number,
        episode_number=episode_number,
        episode_name=episode_name,
    )
    return jsonify(result), 200


@app.route("/api/tv/<int:tmdb_id>/episodes/progress", methods=["GET"])
def get_tv_episode_progress_endpoint(tmdb_id):
    """Returns per-episode watched coordinates & completion % for authenticated user."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401
    result = tv_service.get_episode_progress(user_id=payload["sub"], tmdb_id=tmdb_id)
    return jsonify(result), 200


@app.route("/api/user/tv/watchlist", methods=["GET"])
def get_user_tv_watchlist_endpoint():
    """Returns the authenticated user's saved TV shows."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401
    items = tv_service.get_user_tv_watchlist(payload["sub"])
    return jsonify({"success": True, "data": items}), 200


@app.route("/api/user/tv/progress", methods=["GET"])
def get_user_tv_progress_endpoint():
    """Returns all TV shows the authenticated user is currently tracking/watching."""
    payload = get_auth_user()
    if not payload:
        return jsonify({"success": False, "error": "Authentication required"}), 401
    items = tv_service.get_user_tv_progress(payload["sub"])
    return jsonify({"success": True, "data": items}), 200


@app.errorhandler(404)
def handle_404(e):
    if request.path.startswith("/api/") or request.path == "/api":
        return jsonify({"success": False, "error": "API endpoint not found"}), 404
    if os.path.exists(DIST_DIR):
        return send_from_directory(DIST_DIR, "index.html")
    return jsonify({"success": False, "error": "Not found"}), 404


# Catch-all route to serve React Single Page Application (JSON 404 for unknown /api routes)
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):
    if path.startswith("api/") or path == "api":
        return jsonify({"success": False, "error": "API endpoint not found"}), 404
    if os.path.exists(DIST_DIR):
        file_path = os.path.join(DIST_DIR, path)
        if path != "" and os.path.isfile(file_path):
            return send_from_directory(DIST_DIR, path)
        return send_from_directory(DIST_DIR, "index.html")
    return jsonify({
        "message": "CineMatch API is live. In development, run 'npm run dev' inside /frontend or build the dist folder."
    }), 200


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "False").lower() in ["true", "1"]
    logger.info(f"Starting CineMatch server on port {port}...")
    app.run(host="0.0.0.0", port=port, debug=debug)
