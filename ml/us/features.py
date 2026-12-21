"""USA market feature engineering (scoped alias of ml.features).

Strictly isolated to USA Cars.com schema:
CAR_YEAR = 2026, miles, USD, 17 features.
"""

from ml.features import (
    CAR_YEAR,
    FEATURES,
    NUMBER_COLUMNS,
    TEXT_INPUT_COLUMNS,
    VIN_PATTERN,
    WORD_COLUMNS,
    add_features,
    clean_words,
    get_inputs,
    predict_dataframe,
)

__all__ = [
    "CAR_YEAR",
    "FEATURES",
    "NUMBER_COLUMNS",
    "TEXT_INPUT_COLUMNS",
    "VIN_PATTERN",
    "WORD_COLUMNS",
    "add_features",
    "clean_words",
    "get_inputs",
    "predict_dataframe",
]
