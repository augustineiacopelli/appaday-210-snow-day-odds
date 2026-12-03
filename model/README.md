# Snow Day Odds model

This folder holds the fitted closure model used by the app. The app's MODEL constant and snow_day_model.json contain the same coefficients.

## Formula

The probability of a closure is 1 / (1 + e^-logit), where

logit = -4.4746 + 5.4363 * ln(1 + new snow by 7 AM, in) - 0.2998 * lowest wind chill from 5 to 8 AM (F) + 0.6331 * snow already on the ground (in) + 2.2196 * ln(1 + snow after 7 AM, in).

The reference day for the factor bars has no snow and a 21.9 F wind chill, which gives a baseline logit of about -11.04.

## Training

The model is a Firth penalized logistic regression fit to every Wichita USD 259 school day from December through February for the winters of 2021-22 through 2025-26. The 2020-21 winter is excluded because of COVID remote days. The data has 246 labeled days with 14 weather closures. Eleven days with notable weather and an unconfirmed outcome were dropped rather than guessed. Snow and depth come from ACIS daily records for KICT (Wichita Eisenhower), and hourly wind chill and temperature come from the IEM ASOS archive.

## Validation

Leave-one-winter-out validation gave an AUC of 0.999 on all days and 0.993 on the 46 days with weather. The Brier score was 0.0064, against 0.0537 for climatology. At a 50 percent threshold the model caught 12 of 14 closures with no false alarms. The two misses were January 16, 2024 and January 7, 2025.

## Limits

The model has no warm, heavy snow events to learn from, so it under-scores that case. It was trained on observations but is run on forecasts. Wind chill and snow coefficients are the most reliable (z around 2.3 to 2.6), and the depth and daytime snow coefficients are weaker.

## Not in this folder

The training pipeline (build.py, feats.py, fit.py, eval.py), school_days.csv, and acis_ict.csv are not in this repo yet. The hourly IEM files (asos_*.csv) are not included, so build.py must fetch them again before it can rerun. Those files need to be added from the training machine before the pipeline can be re-run.
