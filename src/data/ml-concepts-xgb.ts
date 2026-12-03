// XGBoost concept lessons — the boosting family, one page per term.
// "Boosting" itself is defined in the scikit-learn concepts; the glossary links
// across courses for that one term.
import type { ConceptCourse } from "./ml-concepts";
import { conceptSections } from "./ml-concepts";
import { XGB_CORE, XGB_APPLIED } from "./ml-xgboost";
import { XGB_EXTRA } from "./ml-roadmap";

// Both snippets start from a small table, so either one runs on its own.
const DATA = `import numpy as np
from sklearn.datasets import make_classification
from sklearn.model_selection import train_test_split

X, y = make_classification(n_samples=300, n_features=6, random_state=0)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=0)
`;

const CAT_DATA = `import numpy as np
import pandas as pd
from sklearn.datasets import make_classification
from sklearn.model_selection import train_test_split

X_num, y = make_classification(n_samples=300, n_features=4, random_state=0)
X = pd.DataFrame(X_num, columns=["size", "rooms", "age", "income"])
X["city"] = np.where(np.arange(len(X)) % 2 == 0, "Oslo", "Rome")   # text columns
X["plan"] = np.where(np.arange(len(X)) % 3 == 0, "basic", "pro")
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=0)
`;

const titles = Object.fromEntries(
  [...XGB_CORE.lessons, ...XGB_APPLIED.lessons, ...XGB_EXTRA.lessons].map((l) => [l.id, l.title])
);

const course: ConceptCourse = {
  slug: "xgboost",
  prefix: "xgb",
  dir: "xgboost",
  glossary: "xgb-6",
  sections: [
    {
      id: "xgb-concepts-family",
      title: "Concepts: the boosting family",
      specs: [
        {
          term: "Gradient boosting",
          slug: "gradient-boosting",
          parent: "xgb-2",
          plain:
            "At each step, fit a new small tree to the negative gradient of the loss — the direction that reduces error fastest — then add it scaled by the learning rate. For squared error the gradient is just the residual, which is why people say 'fit the errors'.",
          code: DATA + 'from sklearn.ensemble import GradientBoostingClassifier\n\nmodel = GradientBoostingClassifier(n_estimators=300, learning_rate=0.05, max_depth=3)\nmodel.fit(X_tr, y_tr)\nprint(model.score(X_te, y_te))',
          quiz: [
            "What does each new tree in gradient boosting fit?",
            ["The negative gradient of the loss (for squared error, the residual)", "A bootstrap sample of the raw data", "The labels", "The previous tree's depth"],
            0,
            "The gradient says how to change the prediction to lower the loss; the tree approximates that step.",
          ],
        },
        {
          term: "XGBoost",
          slug: "xgboost",
          parent: "xgb-1",
          plain:
            "Gradient boosting with a second-order (Newton) step, explicit regularisation on leaf weights, row and column subsampling, and a histogram split finder. The default winner on tabular data for years, and still the safest strong baseline.",
          code: DATA + 'import xgboost as xgb\n\nmodel = xgb.XGBClassifier(\n    n_estimators=800, learning_rate=0.05, max_depth=6,\n    subsample=0.8, colsample_bytree=0.8, early_stopping_rounds=50,\n)\nmodel.fit(X_tr, y_tr, eval_set=[(X_te, y_te)], verbose=False)',
          quiz: [
            "What does XGBoost add to plain gradient boosting?",
            ["Second-order steps, leaf-weight regularisation and subsampling", "Neural layers", "Tokenization", "Dimensionality reduction"],
            0,
            "Those additions are why it beats the textbook version on accuracy and speed at the same number of trees.",
          ],
        },
        {
          term: "LightGBM",
          slug: "lightgbm",
          parent: "xgb-2",
          plain:
            "Gradient boosting that grows trees leaf-wise: it always splits the leaf that reduces loss most, so it reaches a given accuracy with fewer nodes. Much faster on large data, and easier to overfit on small data — `num_leaves` is the complexity knob.",
          code: DATA + 'import lightgbm as lgb\n\nmodel = lgb.LGBMClassifier(n_estimators=800, learning_rate=0.05, num_leaves=31)\nmodel.fit(X_tr, y_tr, eval_set=[(X_te, y_te)], callbacks=[lgb.early_stopping(50)])',
          quiz: [
            "Which parameter plays the role of tree depth in LightGBM?",
            ["`num_leaves`", "`max_depth` only", "`n_estimators`", "`learning_rate`"],
            0,
            "Leaf-wise growth bounds complexity by the number of leaves. `num_leaves` above 2^depth overfits quickly.",
          ],
        },
        {
          term: "CatBoost",
          slug: "catboost",
          parent: "xgb-2",
          plain:
            "Gradient boosting that handles categorical columns natively with ordered target statistics, and uses ordered boosting to avoid the leakage naive encoding introduces. The least tuning-sensitive of the three, and often best out of the box on data full of categories.",
          code: CAT_DATA + 'from catboost import CatBoostClassifier\n\nmodel = CatBoostClassifier(iterations=800, learning_rate=0.05, depth=6,\n                           cat_features=["city", "plan"], verbose=0)\nmodel.fit(X_tr, y_tr, eval_set=(X_te, y_te))',
          quiz: [
            "What does CatBoost do with a categorical column?",
            ["Encodes it internally with ordered statistics, without leakage", "Drops it", "One-hot encodes it", "Requires you to label-encode it first"],
            0,
            "Pass the column names in `cat_features` and CatBoost handles the encoding, including the leakage-safe ordering.",
          ],
        },
      ],
    },
  ],
};

export const XGB_CONCEPTS = conceptSections(course, titles);
