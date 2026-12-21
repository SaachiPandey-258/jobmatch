Fit-score evaluation: 40 jobs labelled by me (0 failed to score)

- Spearman rank correlation (app score vs my label): 0.46
- Band agrees exactly with my label: 63%
- Band within one level of my label: 93%
- Chance a strong/good job outscores a weak one (AUC, 6 vs 26 jobs): 0.92
- Run-to-run stability on 8 jobs: mean absolute difference 6.3 points (max 19) out of 100

| My label | Jobs | Mean app score | Range |
|---|---|---|---|
| weak | 26 | 19 | 1 to 45 |
| partial | 8 | 22 | 3 to 35 |
| good | 3 | 50 | 35 to 66 |
| strong | 3 | 38 | 35 to 40 |

Confusion matrix (rows = my label, columns = app band: weak, partial, good, strong)
weak      22   4   0   0
partial    6   2   0   0
good       0   2   1   0
strong     0   3   0   0

Biggest disagreements (two or more levels apart):
- mine=strong, app=Partial fit (40/100): Software Development Engineer 3, Data Infrastructure, Sarvam
- mine=strong, app=Partial fit (40/100): Software Development Engineer 2, API Platform, Sarvam
- mine=strong, app=Partial fit (35/100): Software Development Engineer 2, Model API Platform, Sarvam
