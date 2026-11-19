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
from sklearn.feature_extraction.text import TfidfVectorizer

from .embedding import DIMENSIONS, Encoder
from .settings import EMBEDDING_MODEL, EMBEDDING_REVISION, INDEX
from .text import clean

EMBEDDING_ID = f"{EMBEDDING_MODEL}@{EMBEDDING_REVISION}"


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
    texts = [row["search"] for row in records]
    sparse = vectorizer.fit_transform(texts)
    dense = Encoder().documents(texts)
    index = io.BytesIO()
    joblib.dump((vectorizer, sparse), index, compress=3)
    with NamedTemporaryFile(dir=path.parent, suffix=".sqlite", delete=False) as temporary:
        staging = Path(temporary.name)
    try:
        with closing(connect(staging)) as db, db:
            db.execute("CREATE TABLE documents (row_id INTEGER PRIMARY KEY, payload TEXT NOT NULL)")
            db.execute("CREATE TABLE encoder (index_data BLOB NOT NULL)")
            db.execute("CREATE TABLE metadata (embedding_id TEXT NOT NULL)")
            db.execute("INSERT INTO metadata VALUES (?)", (EMBEDDING_ID,))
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
    def __init__(self, path=INDEX):
        if not path.exists():
            raise FileNotFoundError("请先运行 python -m ortho.data 构建索引")
        self.path = path
        with closing(connect(path, readonly=True)) as db:
            (embedding_id,) = db.execute("SELECT embedding_id FROM metadata").fetchone()
            if embedding_id != EMBEDDING_ID:
                raise ValueError("向量模型版本已变更，请重新运行 python -m ortho.data")
            self.documents = {i: json.loads(row) for i, row in db.execute("SELECT * FROM documents")}
            (payload,) = db.execute("SELECT index_data FROM encoder").fetchone()
        self.vectorizer, self.sparse = joblib.load(io.BytesIO(payload))
        self.encoder = Encoder()
        self.by_kind = {kind: np.array([i for i, row in self.documents.items() if row["kind"] == kind])
                        for kind in ("evidence", "exam")}

    def candidates(self, query, kind, mode="optimized", limit=6):
        sparse_query = self.vectorizer.transform([query])
        ids = self.by_kind[kind]
        scores = (self.sparse[ids - 1] @ sparse_query.T).toarray().ravel()
        sparse_rank = [int(ids[i]) for i in np.argsort(-scores, kind="stable")[:24] if scores[i] > 0]
        if mode == "baseline":
            return [self.documents[i] for i in sparse_rank[:limit]]
        encoded = self.encoder.query(clean(query))
        with closing(connect(self.path, readonly=True)) as db:
            vector_rank = [i for i, _ in db.execute(
                "SELECT rowid, distance FROM vectors WHERE embedding MATCH ? AND k=? AND kind=? ORDER BY distance",
                (encoded.tobytes(), 24, kind),
            )]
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
