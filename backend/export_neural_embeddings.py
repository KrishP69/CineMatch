"""
Exports compact float16 L2-normalized item embeddings from the trained PyTorch
Neural Collaborative Filtering (NeuMF) checkpoint (`cinematch_neural_weights.pt`)
into a lightweight NumPy archive (`neural_embeddings.npz`).

This enables real MovieLens 32M collaborative filtering inference on low-RAM
deployments (e.g., Render free tier 512 MB) using ONLY NumPy — zero PyTorch overhead.
"""

import json
import os
import sys
import numpy as np

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
WEIGHTS_PATH = os.path.join(DATA_DIR, "cinematch_neural_weights.pt")
META_PATH = os.path.join(DATA_DIR, "cinematch_neural_meta.json")
OUT_NPZ_PATH = os.path.join(DATA_DIR, "neural_embeddings.npz")


def export_embeddings():
    if not os.path.exists(WEIGHTS_PATH) or not os.path.exists(META_PATH):
        print(f"ERROR: Missing weights ({WEIGHTS_PATH}) or meta ({META_PATH}).")
        sys.exit(1)

    import torch

    with open(META_PATH, "r", encoding="utf-8") as f:
        meta = json.load(f)

    state = torch.load(WEIGHTS_PATH, map_location="cpu", weights_only=True)
    if "item_embed_gmf.weight" not in state:
        print(f"ERROR: Unexpected state_dict keys: {list(state.keys())}")
        sys.exit(1)

    # Fuse GMF + MLP item embeddings (unit-normalized each, then concatenated and normalized)
    gmf_w = state["item_embed_gmf.weight"].float().numpy()
    mlp_w = state.get("item_embed_mlp.weight")

    gmf_norm = gmf_w / (np.linalg.norm(gmf_w, axis=-1, keepdims=True) + 1e-8)
    if mlp_w is not None:
        mlp_arr = mlp_w.float().numpy()
        mlp_norm = mlp_arr / (np.linalg.norm(mlp_arr, axis=-1, keepdims=True) + 1e-8)
        combined = np.concatenate([gmf_norm * 0.7, mlp_norm * 0.3], axis=-1)
    else:
        combined = gmf_norm

    # Only persist TMDB-mapped items to keep the bundle ultra-compact
    tmdb_to_idx = {int(k): int(v) for k, v in meta.get("tmdb_to_idx", {}).items()}
    valid_pairs = [(tid, idx) for tid, idx in tmdb_to_idx.items() if 0 <= idx < combined.shape[0]]
    valid_pairs.sort(key=lambda x: x[0])

    tmdb_ids = np.array([p[0] for p in valid_pairs], dtype=np.int32)
    raw_indices = np.array([p[1] for p in valid_pairs], dtype=np.int32)
    item_vecs = combined[raw_indices]
    item_vecs = item_vecs / (np.linalg.norm(item_vecs, axis=-1, keepdims=True) + 1e-8)
    item_vecs_f16 = item_vecs.astype(np.float16)

    # Store compact metadata JSON string (excluding huge raw index dicts)
    compact_meta = {
        k: v for k, v in meta.items()
        if k not in ("tmdb_to_idx", "user_to_idx", "idx_to_tmdb", "movieid_to_idx", "idx_to_movieid")
    }
    compact_meta["exported_items"] = int(len(tmdb_ids))
    compact_meta["embedding_dim"] = int(item_vecs_f16.shape[1])
    compact_meta["dtype"] = "float16"

    np.savez_compressed(
        OUT_NPZ_PATH,
        tmdb_ids=tmdb_ids,
        item_embeddings=item_vecs_f16,
        meta_json=np.array(json.dumps(compact_meta)),
    )

    size_mb = os.path.getsize(OUT_NPZ_PATH) / (1024 ** 2)
    print(f"Exported {len(tmdb_ids)} item embeddings (dim={item_vecs_f16.shape[1]}, float16) -> {OUT_NPZ_PATH} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    export_embeddings()
