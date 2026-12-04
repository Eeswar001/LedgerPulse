import csv
import json
import os
import time
from typing import Any, Dict, List

import joblib
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion

BASE_DIR = os.path.dirname(__file__)
DATA_PATH = os.path.join(BASE_DIR, "data", "ledger_training_dataset.csv")
MODELS_DIR = os.path.join(BASE_DIR, "models")


def load_dataset() -> List[Dict[str, Any]]:
    rows: List[Dict[str, Any]] = []
    with open(DATA_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows.append(
                {
                    "merchant": row["merchant"].strip(),
                    "category": row["category"].strip(),
                    "tier": row["tier"].strip(),
                    "tx_type": row["tx_type"].strip(),
                    "amount": float(row["amount"]),
                    "hour_of_day": int(row["hour_of_day"]),
                }
            )
    return rows


def train_all() -> Dict[str, Any]:
    os.makedirs(MODELS_DIR, exist_ok=True)
    rows = load_dataset()

    # 1. Train & evaluate NLP Categorizer (TF-IDF + LogisticRegression)
    texts = [r["merchant"] for r in rows]
    labels = [r["category"] for r in rows]

    def build_vectorizer() -> FeatureUnion:
        return FeatureUnion(
            [
                (
                    "word",
                    TfidfVectorizer(
                        ngram_range=(1, 2), lowercase=True, sublinear_tf=True
                    ),
                ),
                (
                    "char",
                    TfidfVectorizer(
                        analyzer="char_wb",
                        ngram_range=(3, 5),
                        lowercase=True,
                        sublinear_tf=True,
                    ),
                ),
            ]
        )

    X_tr, X_te, y_tr, y_te = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )
    eval_vec = build_vectorizer()
    eval_clf = LogisticRegression(max_iter=1000, C=5.0)
    eval_clf.fit(eval_vec.fit_transform(X_tr), y_tr)
    val_accuracy = float(accuracy_score(y_te, eval_clf.predict(eval_vec.transform(X_te))))

    # Fit final categorizer on 100% of dataset
    vectorizer = build_vectorizer()
    X_all = vectorizer.fit_transform(texts)
    classifier = LogisticRegression(max_iter=1000, C=5.0)
    classifier.fit(X_all, labels)

    joblib.dump(
        {"vectorizer": vectorizer, "classifier": classifier},
        os.path.join(MODELS_DIR, "categorizer.joblib"),
    )

    # 2. Train & evaluate Anomaly Detector (IsolationForest on normal expenses)
    normal_expenses = [
        r for r in rows if r["tx_type"] == "expense" and r["amount"] < 8000
    ]
    outlier_expenses = [
        r for r in rows if r["tx_type"] == "expense" and r["amount"] >= 8000
    ]

    normal_amounts = np.array([r["amount"] for r in normal_expenses], dtype=float)
    normal_hours = np.array([r["hour_of_day"] for r in normal_expenses], dtype=float)
    X_anom = np.column_stack([normal_amounts, normal_hours])

    iso_forest = IsolationForest(contamination=0.05, random_state=42)
    iso_forest.fit(X_anom)

    # Check how many labeled outlier rows are detected
    detected_outliers = 0
    if outlier_expenses:
        X_out = np.column_stack(
            [
                [r["amount"] for r in outlier_expenses],
                [r["hour_of_day"] for r in outlier_expenses],
            ]
        )
        preds = iso_forest.predict(X_out)
        detected_outliers = int(np.sum(preds == -1))

    baseline_mean = float(np.mean(normal_amounts))
    baseline_std = float(np.std(normal_amounts))
    sample_count = int(len(normal_amounts))

    joblib.dump(
        {
            "iso_forest": iso_forest,
            "normal_amounts": normal_amounts,
            "normal_hours": normal_hours,
            "baseline_mean": baseline_mean,
            "baseline_std": baseline_std,
            "sample_count": sample_count,
        },
        os.path.join(MODELS_DIR, "anomaly_detector.joblib"),
    )

    metrics = {
        "dataset_path": "backend/data/ledger_training_dataset.csv",
        "dataset_rows": len(rows),
        "categories": sorted(list(set(labels))),
        "categorizer_val_accuracy": round(val_accuracy * 100, 1),
        "anomaly_baseline_samples": sample_count,
        "anomaly_outlier_recall": (
            round((detected_outliers / len(outlier_expenses)) * 100, 1)
            if outlier_expenses
            else 100.0
        ),
        "baseline_mean": round(baseline_mean, 1),
        "baseline_std": round(baseline_std, 1),
        "trained_at": int(time.time()),
    }
    with open(os.path.join(MODELS_DIR, "metrics.json"), "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    return metrics


if __name__ == "__main__":
    result = train_all()
    print(json.dumps(result, indent=2))
