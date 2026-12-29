"""
CineMatch Neural & Collaborative Recommender Service
Supports two execution modes:
1. Lightweight NumPy Embeddings (`backend/data/neural_embeddings.npz`, float16):
   Runs real MovieLens 32M NeuMF collaborative filtering on Render's 512 MB tier
   with ZERO PyTorch memory overhead (~8-15 MB RAM).
2. Full PyTorch NeuralNCF (`backend/data/cinematch_neural_weights.pt`):
   Optional local GPU/CPU mode when full checkpoint & PyTorch are present.
Falls back gracefully to TF-IDF when neither artifact is available.
"""

import os
import json
import logging
import numpy as np

logger = logging.getLogger(__name__)

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
NPZ_PATH = os.path.join(DATA_DIR, "neural_embeddings.npz")
WEIGHTS_PATH = os.path.join(DATA_DIR, "cinematch_neural_weights.pt")
META_PATH = os.path.join(DATA_DIR, "cinematch_neural_meta.json")


class NeuralRecommenderService:
    def __init__(self):
        self.device = "cpu"
        self.gpu_name = "CPU (TF-IDF Vector Fallback)"
        self.backend_mode = "tfidf_fallback"
        self.model = None
        self.meta = {}
        self.tmdb_to_idx = {}
        self.np_embeddings = None  # float32 normalized matrix for fast dot products
        self.np_tmdb_to_row = {}
        self.is_loaded = False
        self.init_environment()

    def init_environment(self):
        """Prefers ultra-light NumPy float16 embeddings; falls back to PyTorch only if weights exist."""
        if os.path.exists(NPZ_PATH):
            if self._load_numpy_embeddings():
                return

        if not (os.path.exists(WEIGHTS_PATH) and os.path.exists(META_PATH)):
            self.device = "cpu"
            self.backend_mode = "tfidf_fallback"
            self.gpu_name = "CPU (TF-IDF Vector Fallback — weights not deployed)"
            logger.info("Neural weights not found. Skipping PyTorch import to preserve RAM; using TF-IDF recommender.")
            return

        try:
            import torch
            if torch.cuda.is_available():
                try:
                    _ = torch.randn(2, 2, device="cuda") @ torch.randn(2, 2, device="cuda")
                    self.device = "cuda:0"
                    self.gpu_name = f"{torch.cuda.get_device_name(0)} (CUDA {torch.version.cuda})"
                except Exception:
                    self.device = "cpu"
                    self.gpu_name = f"{torch.cuda.get_device_name(0)} (CPU runtime)"
            else:
                self.device = "cpu"
                self.gpu_name = "CPU (Multi-Core)"

            self.load_model()
        except ImportError:
            self.gpu_name = "CPU (PyTorch not installed)"
            logger.info("PyTorch is not available; using TF-IDF recommender.")

    def _load_numpy_embeddings(self) -> bool:
        """Loads compact float16 MovieLens 32M embeddings using only NumPy (low RAM)."""
        try:
            data = np.load(NPZ_PATH, allow_pickle=False)
            tmdb_ids = data["tmdb_ids"]
            raw_vecs = data["item_embeddings"].astype(np.float32)
            # Ensure unit L2 norm
            norms = np.linalg.norm(raw_vecs, axis=-1, keepdims=True) + 1e-8
            self.np_embeddings = raw_vecs / norms
            self.np_tmdb_to_row = {int(tid): i for i, tid in enumerate(tmdb_ids)}

            if "meta_json" in data:
                self.meta = json.loads(str(data["meta_json"]))
            else:
                self.meta = {}

            self.backend_mode = "numpy_embeddings"
            self.device = "cpu (numpy-float16)"
            self.gpu_name = f"NumPy Collaborative Embeddings ({len(tmdb_ids):,} MovieLens items, float16)"
            self.is_loaded = True
            logger.info(
                f"Loaded lightweight NumPy collaborative embeddings: {self.np_embeddings.shape} "
                f"from {NPZ_PATH} (zero PyTorch overhead)."
            )
            return True
        except Exception as e:
            logger.error(f"Failed to load NumPy embeddings ({NPZ_PATH}): {e}", exc_info=True)
            self.np_embeddings = None
            self.np_tmdb_to_row = {}
            return False

    def load_model(self):
        """Loads full PyTorch checkpoint onto GPU / CPU if present."""
        if not (os.path.exists(WEIGHTS_PATH) and os.path.exists(META_PATH)):
            self.is_loaded = False
            return

        try:
            import torch
            import torch.nn as nn

            with open(META_PATH, "r", encoding="utf-8") as f:
                self.meta = json.load(f)

            self.tmdb_to_idx = {int(k): int(v) for k, v in self.meta.get("tmdb_to_idx", {}).items()}
            num_users = self.meta.get("total_users_indexed") or self.meta.get("num_users", 9518)
            num_movies = self.meta.get("total_movies_indexed") or self.meta.get("num_movies", 33007)
            latent_dim = self.meta.get("latent_dim", 64)

            class NeuralNCF(nn.Module):
                def __init__(self, n_users, n_items, latent_dim=64):
                    super().__init__()
                    self.user_embed_gmf = nn.Embedding(n_users + 1, latent_dim, padding_idx=0)
                    self.item_embed_gmf = nn.Embedding(n_items + 1, latent_dim, padding_idx=0)
                    self.user_embed_mlp = nn.Embedding(n_users + 1, latent_dim, padding_idx=0)
                    self.item_embed_mlp = nn.Embedding(n_items + 1, latent_dim, padding_idx=0)
                    self.mlp = nn.Sequential(
                        nn.Linear(latent_dim * 2, 128),
                        nn.BatchNorm1d(128),
                        nn.ReLU(),
                        nn.Dropout(0.2),
                        nn.Linear(128, 64),
                        nn.ReLU(),
                        nn.Linear(64, 32),
                        nn.ReLU()
                    )
                    self.out = nn.Linear(latent_dim + 32, 1)

                def forward(self, u, m):
                    gmf_out = self.user_embed_gmf(u) * self.item_embed_gmf(m)
                    mlp_in = torch.cat([self.user_embed_mlp(u), self.item_embed_mlp(m)], dim=-1)
                    mlp_out = self.mlp(mlp_in)
                    fusion = torch.cat([gmf_out, mlp_out], dim=-1)
                    out = self.out(fusion).squeeze(-1)
                    return 0.5 + 4.5 * torch.sigmoid(out)

            model = NeuralNCF(num_users, num_movies, latent_dim=latent_dim)
            model.load_state_dict(torch.load(WEIGHTS_PATH, map_location=self.device, weights_only=True))
            model.to(self.device)
            model.eval()

            self.model = model
            self.backend_mode = "pytorch_neumf"
            self.is_loaded = True
            logger.info(f"Loaded NeuralNCF model onto {self.device} ({self.gpu_name}).")
        except Exception as e:
            logger.error(f"Failed to load neural model: {e}", exc_info=True)
            self.is_loaded = False

    def _score_with_numpy(self, liked_tmdb_ids, candidate_movies, exclude_set):
        import datetime
        today_str = datetime.date.today().isoformat()
        liked_int = {int(mid) for mid in (liked_tmdb_ids or [])}
        # Always exclude liked movies as well so we never recommend Interstellar after liking Interstellar
        full_exclude = set(exclude_set).union(liked_int)

        liked_rows = [self.np_tmdb_to_row[mid] for mid in liked_int if mid in self.np_tmdb_to_row]
        if liked_rows:
            user_vec = self.np_embeddings[liked_rows].mean(axis=0)
        else:
            user_vec = self.np_embeddings[:min(50, len(self.np_embeddings))].mean(axis=0)

        norm = float(np.linalg.norm(user_vec))
        if norm > 1e-8:
            user_vec = user_vec / norm

        scores_all = self.np_embeddings @ user_vec

        # Prefer high-quality, poster-bearing, released movies with real votes (eliminates Looper blank cards & 1-vote 10.0s!)
        rich_candidates = [
            m for m in candidate_movies
            if int(m["id"]) not in full_exclude
            and m.get("poster_path")
            and int(m.get("vote_count") or 0) >= 50
            and (not m.get("release_date") or str(m.get("release_date")) <= today_str)
        ]
        pool = rich_candidates if len(rich_candidates) >= 20 else [
            m for m in candidate_movies if int(m["id"]) not in full_exclude and m.get("poster_path")
        ]

        scored_candidates = []
        for movie in pool:
            mid = int(movie["id"])
            row_idx = self.np_tmdb_to_row.get(mid)
            vote_avg = float(movie.get("vote_average") or 7.0)
            vote_cnt = float(movie.get("vote_count") or 0.0)
            bayes_r = (vote_cnt / (vote_cnt + 500.0)) * vote_avg + (500.0 / (vote_cnt + 500.0)) * 7.0

            if row_idx is not None:
                raw_score = float(scores_all[row_idx])
                # Slight quality tie-break
                rank_score = raw_score * 0.85 + (bayes_r / 10.0) * 0.15
            else:
                raw_score = (bayes_r / 10.0) * 0.65
                rank_score = raw_score * 0.72

            display_match = min(0.98, max(0.68, 0.65 + raw_score * 0.33))
            pct = int(round(display_match * 100))
            m_copy = dict(movie)
            m_copy["neural_score"] = round(float(rank_score), 4)
            m_copy["similarity_score"] = round(float(pct / 100.0), 4)
            m_copy["recommendation_reason"] = f"MovieLens 32M ({pct}% Match)"
            scored_candidates.append(m_copy)

        scored_candidates.sort(key=lambda x: x["neural_score"], reverse=True)
        return scored_candidates

    def predict_user_catalog_affinities(self, liked_tmdb_ids, candidate_movies, exclude_ids=None):
        """
        Scores candidate movies using either compact NumPy embeddings (preferred on Render)
        or the full PyTorch checkpoint. Returns None cleanly when neither is loaded.
        """
        exclude_set = set(int(i) for i in (exclude_ids or []))
        if not self.is_loaded:
            return None

        if self.backend_mode == "numpy_embeddings" and self.np_embeddings is not None:
            try:
                return self._score_with_numpy(liked_tmdb_ids, candidate_movies, exclude_set)
            except Exception as e:
                logger.error(f"NumPy embedding inference error: {e}", exc_info=True)
                return None

        if self.model is None:
            return None

        try:
            import torch
            with torch.no_grad():
                item_embeds = self.model.item_embed_gmf.weight.data
                liked_indices = [self.tmdb_to_idx[mid] for mid in liked_tmdb_ids if mid in self.tmdb_to_idx]

                if liked_indices:
                    liked_tensor = torch.tensor(liked_indices, device=self.device)
                    liked_vectors = item_embeds[liked_tensor]
                    user_synth = liked_vectors.mean(dim=0, keepdim=True)
                else:
                    user_synth = item_embeds[:50].mean(dim=0, keepdim=True)

                user_norm = user_synth / (torch.norm(user_synth, dim=-1, keepdim=True) + 1e-8)
                item_norm = item_embeds / (torch.norm(item_embeds, dim=-1, keepdim=True) + 1e-8)

                neural_scores = torch.mm(user_norm, item_norm.t()).squeeze(0).cpu().numpy()

                scored_candidates = []
                for movie in candidate_movies:
                    mid = int(movie["id"])
                    if mid in exclude_set:
                        continue

                    if mid in self.tmdb_to_idx:
                        m_idx = self.tmdb_to_idx[mid]
                        raw_score = float(neural_scores[m_idx])
                    else:
                        raw_score = float(movie.get("vote_average") or 7.5) / 10.0 * 0.85

                    display_match = min(0.98, max(0.70, 0.65 + raw_score * 0.33))

                    m_copy = dict(movie)
                    m_copy["neural_score"] = round(float(raw_score), 4)
                    m_copy["similarity_score"] = round(display_match, 4)
                    m_copy["recommendation_reason"] = (
                        f"Neural Deep Dual-Tower prediction ({int(display_match * 100)}% Match)"
                    )
                    scored_candidates.append(m_copy)

                scored_candidates.sort(key=lambda x: x["neural_score"], reverse=True)
                return scored_candidates
        except Exception as e:
            logger.error(f"Inference error in neural recommender: {e}")
            return None

    def get_status(self):
        """Returns hardware and training telemetry without importing PyTorch unnecessarily."""
        vram_mb = 0.0
        if self.backend_mode == "pytorch_neumf" and self.is_loaded:
            try:
                import torch
                if torch.cuda.is_available():
                    vram_mb = torch.cuda.memory_allocated() / (1024 ** 2)
            except Exception:
                pass

        return {
            "gpu_device": self.gpu_name,
            "device": self.device,
            "backend_mode": self.backend_mode,
            "model_loaded": self.is_loaded,
            "weights_exist": os.path.exists(NPZ_PATH) or os.path.exists(WEIGHTS_PATH),
            "numpy_embeddings_ready": os.path.exists(NPZ_PATH),
            "vram_allocated_mb": round(vram_mb, 2),
            "meta": self.meta
        }


# Singleton instance
neural_service = NeuralRecommenderService()
