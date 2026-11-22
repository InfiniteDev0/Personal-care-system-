"""
Phase 6: the smart waiter.

  data_loader.py        MySQL + MongoDB -> pandas DataFrames (and live lookups for one customer)
  features.py           the churn "cards": 22 numbers per customer, built only from the past
  evaluate.py           the scorecards (accuracy ... ROC-AUC, precision@k, recall@k)
  train_churn.py        baseline vs Logistic Regression vs Random Forest, risk levels, "why?" reasons
  recommender.py        popularity, collaborative, content, profile, and the hybrid blend
  train_recommender.py  the time-based exam, then save
  train.py              trains both (pnpm ml:train)
"""
