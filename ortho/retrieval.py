import io
import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from tempfile import NamedTemporaryFile

import joblib
import numpy as np
import sqlite_vec
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import normalize

from .settings import DATA
from .text import clean

DIMENSIONS = 96


def connect(path, readonly=False):
    db = sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro" if readonly else path, uri=readonly)
    db.enable_load_extension(True)
    try:
        sqlite_vec.load(db)
    finally:
        db.enable_load_extension(False)
    return db


def build(records, path):
    vectorizer = TfidfVectorizer(analyzer="char", ngram_range=(2, 4), min_df=2,
                                 max_features=42000, sublinear_tf=True, dtype=np.float32)
    sparse = vectorizer.fit_transform([row["search"] for row in records])
    encoder = TruncatedSVD(n_components=DIMENSIONS, n_iter=6, random_state=42)
    dense = normalize(encoder.fit_transform(sparse))
    index = io.BytesIO()
    joblib.dump((vectorizer, encoder, sparse), index, compress=3)
    with NamedTemporaryFile(dir=path.parent, suffix=".sqlite", delete=False) as temporary:
        staging = Path(temporary.name)
    try:
        with closing(connect(staging)) as db, db:
            db.execute("CREATE TABLE documents (row_id INTEGER PRIMARY KEY, payload TEXT NOT NULL)")
            db.execute("CREATE TABLE encoder (index_data BLOB NOT NULL)")
            db.execute(
                f"CREATE VIRTUAL TABLE vectors USING vec0(kind TEXT partition key, "
                f"embedding FLOAT[{DIMENSIONS}] distance_metric=cosine)"
            )
            db.execute("INSERT INTO encoder VALUES (?)", (index.getvalue(),))
            for row_id, (record, vector) in enumerate(zip(records, dense), 1):
                db.execute("INSERT INTO documents VALUES (?, ?)",
                           (row_id, json.dumps(record, ensure_ascii=False)))
                db.execute("INSERT INTO vectors(rowid, kind, embedding) VALUES (?, ?, ?)",
                           (row_id, record["kind"], vector.astype("<f4").tobytes()))
        os.replace(staging, path)
    finally:
        staging.unlink(missing_ok=True)


class Index:
    def __init__(self, path=DATA / "ortho.sqlite"):
        if not path.exists():
            raise FileNotFoundError("请先运行 python -m ortho.data 构建索引")
        self.path = path
        with closing(connect(path, readonly=True)) as db:
            self.documents = {i: json.loads(row) for i, row in db.execute("SELECT * FROM documents")}
            (payload,) = db.execute("SELECT index_data FROM encoder").fetchone()
        self.vectorizer, self.encoder, self.sparse = joblib.load(io.BytesIO(payload))
        self.by_kind = {kind: np.array([i for i, row in self.documents.items() if row["kind"] == kind])
                        for kind in ("evidence", "exam")}

    def candidates(self, query, kind, mode="optimized", limit=6):
        sparse_query = self.vectorizer.transform([query])
        if not sparse_query.nnz:
            return []
        ids = self.by_kind[kind]
        scores = (self.sparse[ids - 1] @ sparse_query.T).toarray().ravel()
        sparse_rank = [int(ids[i]) for i in np.argsort(-scores, kind="stable")[:24] if scores[i] > 0]
        if mode == "baseline":
            return [self.documents[i] for i in sparse_rank[:limit]]
        encoded = normalize(self.encoder.transform(sparse_query))[0]
        with closing(connect(self.path, readonly=True)) as db:
            vector_rank = [i for i, distance in db.execute(
                "SELECT rowid, distance FROM vectors WHERE embedding MATCH ? AND k=? AND kind=? ORDER BY distance",
                (encoded.astype("<f4").tobytes(), 24, kind),
            ) if distance < 0.88]
        fusion = {}
        for rank_list in (sparse_rank, vector_rank):
            for rank, i in enumerate(rank_list, 1):
                fusion[i] = fusion.get(i, 0) + 1 / (30 + rank)
        query = clean(query).casefold()
        if kind == "evidence":
            for i in ids:
                aliases = self.documents[i]["aliases"]
                if any(alias in query for alias in aliases):
                    fusion[i] = fusion.get(i, 0) + 0.075
        ranked = sorted(fusion, key=lambda i: (-fusion[i], i))
        return [self.documents[i] for i in ranked[:limit]]
