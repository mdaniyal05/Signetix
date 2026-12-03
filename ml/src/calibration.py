from __future__ import annotations

import numpy as np


def apply_temperature(probabilities: np.ndarray, temperature: float) -> np.ndarray:
    if temperature == 1.0:
        return probabilities

    scaled = np.log(np.clip(probabilities, 1e-12, 1.0)) / temperature
    scaled = scaled - scaled.max(axis=-1, keepdims=True)
    exponentiated = np.exp(scaled)
    return exponentiated / exponentiated.sum(axis=-1, keepdims=True)


def negative_log_likelihood(
    probabilities: np.ndarray, labels: np.ndarray, temperature: float
) -> float:
    calibrated = apply_temperature(probabilities, temperature)
    picked = calibrated[np.arange(len(labels)), labels]
    return float(-np.log(np.clip(picked, 1e-12, 1.0)).mean())


def fit_temperature(
    probabilities: np.ndarray,
    labels: np.ndarray,
    low: float = 0.5,
    high: float = 5.0,
) -> float:
    coarse = np.linspace(low, high, 46)
    best = min(coarse, key=lambda t: negative_log_likelihood(probabilities, labels, t))

    fine = np.linspace(best - 0.1, best + 0.1, 21)
    fine = fine[fine > 0.0]
    best = min(fine, key=lambda t: negative_log_likelihood(probabilities, labels, t))
    return float(best)
