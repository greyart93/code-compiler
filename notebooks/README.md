# codevit-notebooks

Colab notebooks for the CodeVit machine-learning courses.

Each file mirrors the code of one lesson. CodeVit links to them directly:

```
https://colab.research.google.com/github/greyart93/codevit-notebooks/blob/main/ml/<course>/<lesson>.ipynb
```

Lesson paths are declared in `src/data/ml-*.ts` as `colab:` and are generated
by `scripts/gen-colab-notebooks.mjs` in the CodeVit app repo. Keep this repo
public — Colab can only open notebooks it can read anonymously.

| Course | Lesson | Notebook |
| --- | --- | --- |
| NumPy | Broadcasting and vectorised maths (np-4) | [ml/numpy/broadcasting-and-vectorised-maths.ipynb](ml/numpy/broadcasting-and-vectorised-maths.ipynb) |
| NumPy | Aggregations and a linear model in 30 lines (np-5) | [ml/numpy/aggregations-and-a-linear-model-in-30-lines.ipynb](ml/numpy/aggregations-and-a-linear-model-in-30-lines.ipynb) |
| NumPy | Why NumPy, and your first array (np-1) | [ml/numpy/why-numpy-and-your-first-array.ipynb](ml/numpy/why-numpy-and-your-first-array.ipynb) |
| NumPy | Creating and reshaping arrays (np-2) | [ml/numpy/creating-and-reshaping-arrays.ipynb](ml/numpy/creating-and-reshaping-arrays.ipynb) |
| NumPy | Indexing, slicing and masks (np-3) | [ml/numpy/indexing-slicing-and-masks.ipynb](ml/numpy/indexing-slicing-and-masks.ipynb) |
| pandas | GroupBy: split, apply, combine (pd-4) | [ml/pandas/groupby-split-apply-combine.ipynb](ml/pandas/groupby-split-apply-combine.ipynb) |
| pandas | Merge, concat and reshape (pd-5) | [ml/pandas/merge-concat-and-reshape.ipynb](ml/pandas/merge-concat-and-reshape.ipynb) |
| pandas | A complete analysis, start to finish (pd-6) | [ml/pandas/a-complete-analysis-start-to-finish.ipynb](ml/pandas/a-complete-analysis-start-to-finish.ipynb) |
| pandas | Series, DataFrames and read_csv (pd-1) | [ml/pandas/series-dataframes-and-read-csv.ipynb](ml/pandas/series-dataframes-and-read-csv.ipynb) |
| pandas | Selecting rows: loc, iloc and masks (pd-2) | [ml/pandas/selecting-rows-loc-iloc-and-masks.ipynb](ml/pandas/selecting-rows-loc-iloc-and-masks.ipynb) |
| pandas | Cleaning: missing values, types and text (pd-3) | [ml/pandas/cleaning-missing-values-types-and-text.ipynb](ml/pandas/cleaning-missing-values-types-and-text.ipynb) |
| Matplotlib | Subplots, layout and twin axes (mpl-4) | [ml/matplotlib/subplots-layout-and-twin-axes.ipynb](ml/matplotlib/subplots-layout-and-twin-axes.ipynb) |
| Matplotlib | Finish: a dashboard figure from a DataFrame (mpl-5) | [ml/matplotlib/finish-a-dashboard-figure-from-a-dataframe.ipynb](ml/matplotlib/finish-a-dashboard-figure-from-a-dataframe.ipynb) |
| Matplotlib | The Figure / Axes model (mpl-1) | [ml/matplotlib/the-figure-axes-model.ipynb](ml/matplotlib/the-figure-axes-model.ipynb) |
| Matplotlib | The four charts that answer most questions (mpl-2) | [ml/matplotlib/the-four-charts-that-answer-most-questions.ipynb](ml/matplotlib/the-four-charts-that-answer-most-questions.ipynb) |
| Matplotlib | Labels, legends, ticks and annotations (mpl-3) | [ml/matplotlib/labels-legends-ticks-and-annotations.ipynb](ml/matplotlib/labels-legends-ticks-and-annotations.ipynb) |
| scikit-learn | Evaluation: accuracy is not enough (sk-4) | [ml/sklearn/evaluation-accuracy-is-not-enough.ipynb](ml/sklearn/evaluation-accuracy-is-not-enough.ipynb) |
| scikit-learn | Regression and regularisation (sk-5) | [ml/sklearn/regression-and-regularisation.ipynb](ml/sklearn/regression-and-regularisation.ipynb) |
| scikit-learn | Finish: tune, inspect, save (sk-6) | [ml/sklearn/finish-tune-inspect-save.ipynb](ml/sklearn/finish-tune-inspect-save.ipynb) |
| scikit-learn | The estimator API in one page (sk-1) | [ml/sklearn/estimator-api.ipynb](ml/sklearn/estimator-api.ipynb) |
| scikit-learn | Preprocessing without leakage (sk-2) | [ml/sklearn/preprocessing-without-leakage.ipynb](ml/sklearn/preprocessing-without-leakage.ipynb) |
| scikit-learn | Classification and probabilities (sk-3) | [ml/sklearn/classification-and-probabilities.ipynb](ml/sklearn/classification-and-probabilities.ipynb) |
| PyTorch | A real training loop with DataLoader (torch-4) | [ml/pytorch/a-real-training-loop-with-dataloader.ipynb](ml/pytorch/a-real-training-loop-with-dataloader.ipynb) |
| PyTorch | Finish: save, load, serve (torch-5) | [ml/pytorch/finish-save-load-serve.ipynb](ml/pytorch/finish-save-load-serve.ipynb) |
| PyTorch | Tensors: NumPy with a GPU switch (torch-1) | [ml/pytorch/tensors-numpy-with-a-gpu-switch.ipynb](ml/pytorch/tensors-numpy-with-a-gpu-switch.ipynb) |
| PyTorch | Autograd: gradients for free (torch-2) | [ml/pytorch/autograd-gradients-for-free.ipynb](ml/pytorch/autograd-gradients-for-free.ipynb) |
| PyTorch | nn.Module, loss and optimizer (torch-3) | [ml/pytorch/nn-module-loss-and-optimizer.ipynb](ml/pytorch/nn-module-loss-and-optimizer.ipynb) |
| TensorFlow | tf.data pipelines (tf-3) | [ml/tensorflow/tf-data-pipelines.ipynb](ml/tensorflow/tf-data-pipelines.ipynb) |
| TensorFlow | Callbacks: stop, checkpoint, schedule (tf-4) | [ml/tensorflow/callbacks-stop-checkpoint-schedule.ipynb](ml/tensorflow/callbacks-stop-checkpoint-schedule.ipynb) |
| TensorFlow | Finish: save, export, serve (tf-5) | [ml/tensorflow/finish-save-export-serve.ipynb](ml/tensorflow/finish-save-export-serve.ipynb) |
| TensorFlow | Tensors in TensorFlow (tf-1) | [ml/tensorflow/tensors-in-tensorflow.ipynb](ml/tensorflow/tensors-in-tensorflow.ipynb) |
| TensorFlow | Your first Keras model (tf-2) | [ml/tensorflow/your-first-keras-model.ipynb](ml/tensorflow/your-first-keras-model.ipynb) |
| XGBoost | Tuning without fooling yourself (xgb-3) | [ml/xgboost/tuning-without-fooling-yourself.ipynb](ml/xgboost/tuning-without-fooling-yourself.ipynb) |
| XGBoost | Finish: explain, compare, ship (xgb-4) | [ml/xgboost/finish-explain-compare-ship.ipynb](ml/xgboost/finish-explain-compare-ship.ipynb) |
| XGBoost | Why boosted trees win on tabular data (xgb-1) | [ml/xgboost/why-boosted-trees-win-on-tabular-data.ipynb](ml/xgboost/why-boosted-trees-win-on-tabular-data.ipynb) |
| XGBoost | Early stopping and the native API (xgb-2) | [ml/xgboost/early-stopping-and-the-native-api.ipynb](ml/xgboost/early-stopping-and-the-native-api.ipynb) |
| Hugging Face Transformers | Models, heads and generation (hf-3) | [ml/transformers/models-heads-and-generation.ipynb](ml/transformers/models-heads-and-generation.ipynb) |
| Hugging Face Transformers | Fine-tune with Trainer (hf-4) | [ml/transformers/fine-tune-with-trainer.ipynb](ml/transformers/fine-tune-with-trainer.ipynb) |
| Hugging Face Transformers | Finish: save, push, serve cheaply (hf-5) | [ml/transformers/finish-save-push-serve-cheaply.ipynb](ml/transformers/finish-save-push-serve-cheaply.ipynb) |
| Hugging Face Transformers | A pretrained model in five lines (hf-1) | [ml/transformers/a-pretrained-model-in-five-lines.ipynb](ml/transformers/a-pretrained-model-in-five-lines.ipynb) |
| Hugging Face Transformers | Tokenizers: text into numbers (hf-2) | [ml/transformers/tokenizers-text-into-numbers.ipynb](ml/transformers/tokenizers-text-into-numbers.ipynb) |
