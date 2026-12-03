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
| NumPy | Start here: NumPy without the jargon (np-0) | [ml/numpy/start-here.ipynb](ml/numpy/start-here.ipynb) |
| NumPy | Linear algebra: @, solve, and what a model is (np-6) | [ml/numpy/linear-algebra-solve-and-what-a-model-is.ipynb](ml/numpy/linear-algebra-solve-and-what-a-model-is.ipynb) |
| NumPy | Statistical computing and NaN handling (np-7) | [ml/numpy/statistical-computing-and-nan-handling.ipynb](ml/numpy/statistical-computing-and-nan-handling.ipynb) |
| pandas | GroupBy: split, apply, combine (pd-4) | [ml/pandas/groupby-split-apply-combine.ipynb](ml/pandas/groupby-split-apply-combine.ipynb) |
| pandas | Merge, concat and reshape (pd-5) | [ml/pandas/merge-concat-and-reshape.ipynb](ml/pandas/merge-concat-and-reshape.ipynb) |
| pandas | A complete analysis, start to finish (pd-6) | [ml/pandas/a-complete-analysis-start-to-finish.ipynb](ml/pandas/a-complete-analysis-start-to-finish.ipynb) |
| pandas | Series, DataFrames and read_csv (pd-1) | [ml/pandas/series-dataframes-and-read-csv.ipynb](ml/pandas/series-dataframes-and-read-csv.ipynb) |
| pandas | Selecting rows: loc, iloc and masks (pd-2) | [ml/pandas/selecting-rows-loc-iloc-and-masks.ipynb](ml/pandas/selecting-rows-loc-iloc-and-masks.ipynb) |
| pandas | Cleaning: missing values, types and text (pd-3) | [ml/pandas/cleaning-missing-values-types-and-text.ipynb](ml/pandas/cleaning-missing-values-types-and-text.ipynb) |
| pandas | Start here: pandas without the jargon (pd-0) | [ml/pandas/start-here.ipynb](ml/pandas/start-here.ipynb) |
| pandas | Time series: datetime index, resample, rolling (pd-7) | [ml/pandas/time-series-datetime-index-resample-rolling.ipynb](ml/pandas/time-series-datetime-index-resample-rolling.ipynb) |
| Matplotlib | Subplots, layout and twin axes (mpl-4) | [ml/matplotlib/subplots-layout-and-twin-axes.ipynb](ml/matplotlib/subplots-layout-and-twin-axes.ipynb) |
| Matplotlib | Finish: a dashboard figure from a DataFrame (mpl-5) | [ml/matplotlib/finish-a-dashboard-figure-from-a-dataframe.ipynb](ml/matplotlib/finish-a-dashboard-figure-from-a-dataframe.ipynb) |
| Matplotlib | The Figure / Axes model (mpl-1) | [ml/matplotlib/the-figure-axes-model.ipynb](ml/matplotlib/the-figure-axes-model.ipynb) |
| Matplotlib | The four charts that answer most questions (mpl-2) | [ml/matplotlib/the-four-charts-that-answer-most-questions.ipynb](ml/matplotlib/the-four-charts-that-answer-most-questions.ipynb) |
| Matplotlib | Labels, legends, ticks and annotations (mpl-3) | [ml/matplotlib/labels-legends-ticks-and-annotations.ipynb](ml/matplotlib/labels-legends-ticks-and-annotations.ipynb) |
| Matplotlib | Start here: Matplotlib without the jargon (mpl-0) | [ml/matplotlib/start-here.ipynb](ml/matplotlib/start-here.ipynb) |
| Matplotlib | Statistical plots: box, violin and heatmap (mpl-6) | [ml/matplotlib/statistical-plots-box-violin-and-heatmap.ipynb](ml/matplotlib/statistical-plots-box-violin-and-heatmap.ipynb) |
| Matplotlib | Export a figure that survives print (mpl-7) | [ml/matplotlib/export-a-figure-that-survives-print.ipynb](ml/matplotlib/export-a-figure-that-survives-print.ipynb) |
| scikit-learn | Evaluation: accuracy is not enough (sk-4) | [ml/sklearn/evaluation-accuracy-is-not-enough.ipynb](ml/sklearn/evaluation-accuracy-is-not-enough.ipynb) |
| scikit-learn | Regression and regularisation (sk-5) | [ml/sklearn/regression-and-regularisation.ipynb](ml/sklearn/regression-and-regularisation.ipynb) |
| scikit-learn | Finish: tune, inspect, save (sk-6) | [ml/sklearn/finish-tune-inspect-save.ipynb](ml/sklearn/finish-tune-inspect-save.ipynb) |
| scikit-learn | The estimator API in one page (sk-1) | [ml/sklearn/estimator-api.ipynb](ml/sklearn/estimator-api.ipynb) |
| scikit-learn | Preprocessing without leakage (sk-2) | [ml/sklearn/preprocessing-without-leakage.ipynb](ml/sklearn/preprocessing-without-leakage.ipynb) |
| scikit-learn | Classification and probabilities (sk-3) | [ml/sklearn/classification-and-probabilities.ipynb](ml/sklearn/classification-and-probabilities.ipynb) |
| scikit-learn | Start here: what machine learning actually is (sk-0) | [ml/sklearn/start-here-what-machine-learning-is.ipynb](ml/sklearn/start-here-what-machine-learning-is.ipynb) |
| scikit-learn | Supervised, unsupervised, and bias vs variance (sk-7) | [ml/sklearn/supervised-unsupervised-and-bias-vs-variance.ipynb](ml/sklearn/supervised-unsupervised-and-bias-vs-variance.ipynb) |
| scikit-learn | Margins and kernels: SVM (sk-8) | [ml/sklearn/margins-and-kernels-svm.ipynb](ml/sklearn/margins-and-kernels-svm.ipynb) |
| scikit-learn | Unsupervised: K-Means and PCA (sk-9) | [ml/sklearn/unsupervised-k-means-and-pca.ipynb](ml/sklearn/unsupervised-k-means-and-pca.ipynb) |
| scikit-learn | Supervised learning (sk-supervised-learning) | [ml/sklearn/concepts/supervised-learning.ipynb](ml/sklearn/concepts/supervised-learning.ipynb) |
| scikit-learn | Unsupervised learning (sk-unsupervised-learning) | [ml/sklearn/concepts/unsupervised-learning.ipynb](ml/sklearn/concepts/unsupervised-learning.ipynb) |
| scikit-learn | Reinforcement learning (sk-reinforcement-learning) | [ml/sklearn/concepts/reinforcement-learning.ipynb](ml/sklearn/concepts/reinforcement-learning.ipynb) |
| scikit-learn | Features (sk-features) | [ml/sklearn/concepts/features.ipynb](ml/sklearn/concepts/features.ipynb) |
| scikit-learn | Labels / targets (sk-labels) | [ml/sklearn/concepts/labels.ipynb](ml/sklearn/concepts/labels.ipynb) |
| scikit-learn | Training set (sk-training-set) | [ml/sklearn/concepts/training-set.ipynb](ml/sklearn/concepts/training-set.ipynb) |
| scikit-learn | Validation set (sk-validation-set) | [ml/sklearn/concepts/validation-set.ipynb](ml/sklearn/concepts/validation-set.ipynb) |
| scikit-learn | Test set (sk-test-set) | [ml/sklearn/concepts/test-set.ipynb](ml/sklearn/concepts/test-set.ipynb) |
| scikit-learn | ML pipeline (sk-ml-pipeline) | [ml/sklearn/concepts/ml-pipeline.ipynb](ml/sklearn/concepts/ml-pipeline.ipynb) |
| scikit-learn | Train-test split (sk-train-test-split) | [ml/sklearn/concepts/train-test-split.ipynb](ml/sklearn/concepts/train-test-split.ipynb) |
| scikit-learn | Holdout method (sk-holdout-method) | [ml/sklearn/concepts/holdout-method.ipynb](ml/sklearn/concepts/holdout-method.ipynb) |
| scikit-learn | K-fold cross-validation (sk-k-fold-cross-validation) | [ml/sklearn/concepts/k-fold-cross-validation.ipynb](ml/sklearn/concepts/k-fold-cross-validation.ipynb) |
| scikit-learn | Stratified k-fold (sk-stratified-k-fold) | [ml/sklearn/concepts/stratified-k-fold.ipynb](ml/sklearn/concepts/stratified-k-fold.ipynb) |
| scikit-learn | Bias–variance tradeoff (sk-bias-variance-tradeoff) | [ml/sklearn/concepts/bias-variance-tradeoff.ipynb](ml/sklearn/concepts/bias-variance-tradeoff.ipynb) |
| scikit-learn | Underfitting (high bias) (sk-underfitting) | [ml/sklearn/concepts/underfitting.ipynb](ml/sklearn/concepts/underfitting.ipynb) |
| scikit-learn | Overfitting (high variance) (sk-overfitting) | [ml/sklearn/concepts/overfitting.ipynb](ml/sklearn/concepts/overfitting.ipynb) |
| scikit-learn | Generalization (sk-generalization) | [ml/sklearn/concepts/generalization.ipynb](ml/sklearn/concepts/generalization.ipynb) |
| scikit-learn | Accuracy (sk-accuracy) | [ml/sklearn/concepts/accuracy.ipynb](ml/sklearn/concepts/accuracy.ipynb) |
| scikit-learn | Precision (sk-precision) | [ml/sklearn/concepts/precision.ipynb](ml/sklearn/concepts/precision.ipynb) |
| scikit-learn | Recall (sensitivity) (sk-recall) | [ml/sklearn/concepts/recall.ipynb](ml/sklearn/concepts/recall.ipynb) |
| scikit-learn | F1-score (sk-f1-score) | [ml/sklearn/concepts/f1-score.ipynb](ml/sklearn/concepts/f1-score.ipynb) |
| scikit-learn | ROC-AUC (sk-roc-auc) | [ml/sklearn/concepts/roc-auc.ipynb](ml/sklearn/concepts/roc-auc.ipynb) |
| scikit-learn | Confusion matrix (sk-confusion-matrix) | [ml/sklearn/concepts/confusion-matrix.ipynb](ml/sklearn/concepts/confusion-matrix.ipynb) |
| scikit-learn | MAE (sk-mae) | [ml/sklearn/concepts/mae.ipynb](ml/sklearn/concepts/mae.ipynb) |
| scikit-learn | MSE (sk-mse) | [ml/sklearn/concepts/mse.ipynb](ml/sklearn/concepts/mse.ipynb) |
| scikit-learn | RMSE (sk-rmse) | [ml/sklearn/concepts/rmse.ipynb](ml/sklearn/concepts/rmse.ipynb) |
| scikit-learn | R² (sk-r-squared) | [ml/sklearn/concepts/r-squared.ipynb](ml/sklearn/concepts/r-squared.ipynb) |
| scikit-learn | Feature scaling (sk-feature-scaling) | [ml/sklearn/concepts/feature-scaling.ipynb](ml/sklearn/concepts/feature-scaling.ipynb) |
| scikit-learn | Standardization (z-score) (sk-standardization) | [ml/sklearn/concepts/standardization.ipynb](ml/sklearn/concepts/standardization.ipynb) |
| scikit-learn | Normalization (min-max) (sk-normalization) | [ml/sklearn/concepts/normalization.ipynb](ml/sklearn/concepts/normalization.ipynb) |
| scikit-learn | One-hot encoding (sk-one-hot-encoding) | [ml/sklearn/concepts/one-hot-encoding.ipynb](ml/sklearn/concepts/one-hot-encoding.ipynb) |
| scikit-learn | Label encoding (sk-label-encoding) | [ml/sklearn/concepts/label-encoding.ipynb](ml/sklearn/concepts/label-encoding.ipynb) |
| scikit-learn | Missing value imputation (sk-missing-value-imputation) | [ml/sklearn/concepts/missing-value-imputation.ipynb](ml/sklearn/concepts/missing-value-imputation.ipynb) |
| scikit-learn | L1 (Lasso) (sk-l1-lasso) | [ml/sklearn/concepts/l1-lasso.ipynb](ml/sklearn/concepts/l1-lasso.ipynb) |
| scikit-learn | L2 (Ridge) (sk-l2-ridge) | [ml/sklearn/concepts/l2-ridge.ipynb](ml/sklearn/concepts/l2-ridge.ipynb) |
| scikit-learn | Elastic Net (sk-elastic-net) | [ml/sklearn/concepts/elastic-net.ipynb](ml/sklearn/concepts/elastic-net.ipynb) |
| scikit-learn | Hyperparameter (sk-hyperparameter) | [ml/sklearn/concepts/hyperparameter.ipynb](ml/sklearn/concepts/hyperparameter.ipynb) |
| scikit-learn | Hyperparameter tuning (sk-hyperparameter-tuning) | [ml/sklearn/concepts/hyperparameter-tuning.ipynb](ml/sklearn/concepts/hyperparameter-tuning.ipynb) |
| scikit-learn | Grid search (sk-grid-search) | [ml/sklearn/concepts/grid-search.ipynb](ml/sklearn/concepts/grid-search.ipynb) |
| scikit-learn | Random search (sk-random-search) | [ml/sklearn/concepts/random-search.ipynb](ml/sklearn/concepts/random-search.ipynb) |
| scikit-learn | Bayesian optimization (sk-bayesian-optimization) | [ml/sklearn/concepts/bayesian-optimization.ipynb](ml/sklearn/concepts/bayesian-optimization.ipynb) |
| scikit-learn | Early stopping (sk-early-stopping) | [ml/sklearn/concepts/early-stopping.ipynb](ml/sklearn/concepts/early-stopping.ipynb) |
| scikit-learn | Linear regression (sk-linear-regression) | [ml/sklearn/concepts/linear-regression.ipynb](ml/sklearn/concepts/linear-regression.ipynb) |
| scikit-learn | Ridge regression (sk-ridge-regression) | [ml/sklearn/concepts/ridge-regression.ipynb](ml/sklearn/concepts/ridge-regression.ipynb) |
| scikit-learn | Lasso regression (sk-lasso-regression) | [ml/sklearn/concepts/lasso-regression.ipynb](ml/sklearn/concepts/lasso-regression.ipynb) |
| scikit-learn | Logistic regression (sk-logistic-regression) | [ml/sklearn/concepts/logistic-regression.ipynb](ml/sklearn/concepts/logistic-regression.ipynb) |
| scikit-learn | Decision tree (sk-decision-tree) | [ml/sklearn/concepts/decision-tree.ipynb](ml/sklearn/concepts/decision-tree.ipynb) |
| scikit-learn | Random forest (sk-random-forest) | [ml/sklearn/concepts/random-forest.ipynb](ml/sklearn/concepts/random-forest.ipynb) |
| scikit-learn | Support vector machine (SVM) (sk-svm) | [ml/sklearn/concepts/svm.ipynb](ml/sklearn/concepts/svm.ipynb) |
| scikit-learn | K-nearest neighbours (KNN) (sk-knn) | [ml/sklearn/concepts/knn.ipynb](ml/sklearn/concepts/knn.ipynb) |
| scikit-learn | Naive Bayes (sk-naive-bayes) | [ml/sklearn/concepts/naive-bayes.ipynb](ml/sklearn/concepts/naive-bayes.ipynb) |
| scikit-learn | K-Means (sk-k-means) | [ml/sklearn/concepts/k-means.ipynb](ml/sklearn/concepts/k-means.ipynb) |
| scikit-learn | Hierarchical clustering (sk-hierarchical-clustering) | [ml/sklearn/concepts/hierarchical-clustering.ipynb](ml/sklearn/concepts/hierarchical-clustering.ipynb) |
| scikit-learn | DBSCAN (sk-dbscan) | [ml/sklearn/concepts/dbscan.ipynb](ml/sklearn/concepts/dbscan.ipynb) |
| scikit-learn | PCA (sk-pca) | [ml/sklearn/concepts/pca.ipynb](ml/sklearn/concepts/pca.ipynb) |
| scikit-learn | t-SNE (sk-t-sne) | [ml/sklearn/concepts/t-sne.ipynb](ml/sklearn/concepts/t-sne.ipynb) |
| scikit-learn | Ensemble learning (sk-ensemble-learning) | [ml/sklearn/concepts/ensemble-learning.ipynb](ml/sklearn/concepts/ensemble-learning.ipynb) |
| scikit-learn | Bagging (sk-bagging) | [ml/sklearn/concepts/bagging.ipynb](ml/sklearn/concepts/bagging.ipynb) |
| scikit-learn | Boosting (sk-boosting) | [ml/sklearn/concepts/boosting.ipynb](ml/sklearn/concepts/boosting.ipynb) |
| scikit-learn | Stacking (sk-stacking) | [ml/sklearn/concepts/stacking.ipynb](ml/sklearn/concepts/stacking.ipynb) |
| scikit-learn | Voting classifier (sk-voting-classifier) | [ml/sklearn/concepts/voting-classifier.ipynb](ml/sklearn/concepts/voting-classifier.ipynb) |
| scikit-learn | Data leakage (sk-data-leakage) | [ml/sklearn/concepts/data-leakage.ipynb](ml/sklearn/concepts/data-leakage.ipynb) |
| scikit-learn | Imbalanced data (sk-imbalanced-data) | [ml/sklearn/concepts/imbalanced-data.ipynb](ml/sklearn/concepts/imbalanced-data.ipynb) |
| scikit-learn | Class weight (sk-class-weight) | [ml/sklearn/concepts/class-weight.ipynb](ml/sklearn/concepts/class-weight.ipynb) |
| scikit-learn | SMOTE (sk-smote) | [ml/sklearn/concepts/smote.ipynb](ml/sklearn/concepts/smote.ipynb) |
| scikit-learn | Feature importance (sk-feature-importance) | [ml/sklearn/concepts/feature-importance.ipynb](ml/sklearn/concepts/feature-importance.ipynb) |
| scikit-learn | SHAP values (sk-shap-values) | [ml/sklearn/concepts/shap-values.ipynb](ml/sklearn/concepts/shap-values.ipynb) |
| scikit-learn | Model interpretability (sk-model-interpretability) | [ml/sklearn/concepts/model-interpretability.ipynb](ml/sklearn/concepts/model-interpretability.ipynb) |
| scikit-learn | Model serialization (sk-model-serialization) | [ml/sklearn/concepts/model-serialization.ipynb](ml/sklearn/concepts/model-serialization.ipynb) |
| scikit-learn | Glossary: learning, data and evaluation (sk-10) | [ml/sklearn/glossary-learning-data-and-evaluation.ipynb](ml/sklearn/glossary-learning-data-and-evaluation.ipynb) |
| scikit-learn | Glossary: algorithms, ensembles and data hygiene (sk-11) | [ml/sklearn/glossary-algorithms-ensembles-and-data-hygiene.ipynb](ml/sklearn/glossary-algorithms-ensembles-and-data-hygiene.ipynb) |
| PyTorch | A real training loop with DataLoader (torch-4) | [ml/pytorch/a-real-training-loop-with-dataloader.ipynb](ml/pytorch/a-real-training-loop-with-dataloader.ipynb) |
| PyTorch | Finish: save, load, serve (torch-5) | [ml/pytorch/finish-save-load-serve.ipynb](ml/pytorch/finish-save-load-serve.ipynb) |
| PyTorch | Tensors: NumPy with a GPU switch (torch-1) | [ml/pytorch/tensors-numpy-with-a-gpu-switch.ipynb](ml/pytorch/tensors-numpy-with-a-gpu-switch.ipynb) |
| PyTorch | Autograd: gradients for free (torch-2) | [ml/pytorch/autograd-gradients-for-free.ipynb](ml/pytorch/autograd-gradients-for-free.ipynb) |
| PyTorch | nn.Module, loss and optimizer (torch-3) | [ml/pytorch/nn-module-loss-and-optimizer.ipynb](ml/pytorch/nn-module-loss-and-optimizer.ipynb) |
| PyTorch | Start here: PyTorch without the jargon (torch-0) | [ml/pytorch/start-here.ipynb](ml/pytorch/start-here.ipynb) |
| TensorFlow | tf.data pipelines (tf-3) | [ml/tensorflow/tf-data-pipelines.ipynb](ml/tensorflow/tf-data-pipelines.ipynb) |
| TensorFlow | Callbacks: stop, checkpoint, schedule (tf-4) | [ml/tensorflow/callbacks-stop-checkpoint-schedule.ipynb](ml/tensorflow/callbacks-stop-checkpoint-schedule.ipynb) |
| TensorFlow | Finish: save, export, serve (tf-5) | [ml/tensorflow/finish-save-export-serve.ipynb](ml/tensorflow/finish-save-export-serve.ipynb) |
| TensorFlow | Tensors in TensorFlow (tf-1) | [ml/tensorflow/tensors-in-tensorflow.ipynb](ml/tensorflow/tensors-in-tensorflow.ipynb) |
| TensorFlow | Your first Keras model (tf-2) | [ml/tensorflow/your-first-keras-model.ipynb](ml/tensorflow/your-first-keras-model.ipynb) |
| TensorFlow | Start here: TensorFlow and Keras without the jargon (tf-0) | [ml/tensorflow/start-here.ipynb](ml/tensorflow/start-here.ipynb) |
| TensorFlow | Convolutional networks for images (tf-6) | [ml/tensorflow/convolutional-networks-for-images.ipynb](ml/tensorflow/convolutional-networks-for-images.ipynb) |
| TensorFlow | Sequences: RNN, LSTM and masking (tf-7) | [ml/tensorflow/sequences-rnn-lstm-and-masking.ipynb](ml/tensorflow/sequences-rnn-lstm-and-masking.ipynb) |
| TensorFlow | Transfer learning, TensorBoard and checkpoints (tf-8) | [ml/tensorflow/transfer-learning-tensorboard-and-checkpoints.ipynb](ml/tensorflow/transfer-learning-tensorboard-and-checkpoints.ipynb) |
| TensorFlow | Perceptron (tf-perceptron) | [ml/tensorflow/concepts/perceptron.ipynb](ml/tensorflow/concepts/perceptron.ipynb) |
| TensorFlow | Multi-layer perceptron (MLP) (tf-mlp) | [ml/tensorflow/concepts/mlp.ipynb](ml/tensorflow/concepts/mlp.ipynb) |
| TensorFlow | Artificial neural network (ANN) (tf-ann) | [ml/tensorflow/concepts/ann.ipynb](ml/tensorflow/concepts/ann.ipynb) |
| TensorFlow | Activation function (tf-activation-function) | [ml/tensorflow/concepts/activation-function.ipynb](ml/tensorflow/concepts/activation-function.ipynb) |
| TensorFlow | ReLU (tf-relu) | [ml/tensorflow/concepts/relu.ipynb](ml/tensorflow/concepts/relu.ipynb) |
| TensorFlow | Sigmoid (tf-sigmoid) | [ml/tensorflow/concepts/sigmoid.ipynb](ml/tensorflow/concepts/sigmoid.ipynb) |
| TensorFlow | Tanh (tf-tanh) | [ml/tensorflow/concepts/tanh.ipynb](ml/tensorflow/concepts/tanh.ipynb) |
| TensorFlow | Softmax (tf-softmax) | [ml/tensorflow/concepts/softmax.ipynb](ml/tensorflow/concepts/softmax.ipynb) |
| TensorFlow | Backpropagation (tf-backpropagation) | [ml/tensorflow/concepts/backpropagation.ipynb](ml/tensorflow/concepts/backpropagation.ipynb) |
| TensorFlow | Gradient descent (tf-gradient-descent) | [ml/tensorflow/concepts/gradient-descent.ipynb](ml/tensorflow/concepts/gradient-descent.ipynb) |
| TensorFlow | Stochastic gradient descent (SGD) (tf-sgd) | [ml/tensorflow/concepts/sgd.ipynb](ml/tensorflow/concepts/sgd.ipynb) |
| TensorFlow | Adam optimizer (tf-adam) | [ml/tensorflow/concepts/adam.ipynb](ml/tensorflow/concepts/adam.ipynb) |
| TensorFlow | Learning rate (tf-learning-rate) | [ml/tensorflow/concepts/learning-rate.ipynb](ml/tensorflow/concepts/learning-rate.ipynb) |
| TensorFlow | Epoch (tf-epoch) | [ml/tensorflow/concepts/epoch.ipynb](ml/tensorflow/concepts/epoch.ipynb) |
| TensorFlow | Batch size (tf-batch-size) | [ml/tensorflow/concepts/batch-size.ipynb](ml/tensorflow/concepts/batch-size.ipynb) |
| TensorFlow | Dropout (tf-dropout) | [ml/tensorflow/concepts/dropout.ipynb](ml/tensorflow/concepts/dropout.ipynb) |
| TensorFlow | Batch normalization (tf-batch-normalization) | [ml/tensorflow/concepts/batch-normalization.ipynb](ml/tensorflow/concepts/batch-normalization.ipynb) |
| TensorFlow | Convolutional neural network (CNN) (tf-cnn) | [ml/tensorflow/concepts/cnn.ipynb](ml/tensorflow/concepts/cnn.ipynb) |
| TensorFlow | Convolution layer (tf-convolution-layer) | [ml/tensorflow/concepts/convolution-layer.ipynb](ml/tensorflow/concepts/convolution-layer.ipynb) |
| TensorFlow | Pooling layer (tf-pooling-layer) | [ml/tensorflow/concepts/pooling-layer.ipynb](ml/tensorflow/concepts/pooling-layer.ipynb) |
| TensorFlow | Recurrent neural network (RNN) (tf-rnn) | [ml/tensorflow/concepts/rnn.ipynb](ml/tensorflow/concepts/rnn.ipynb) |
| TensorFlow | LSTM (tf-lstm) | [ml/tensorflow/concepts/lstm.ipynb](ml/tensorflow/concepts/lstm.ipynb) |
| TensorFlow | GRU (tf-gru) | [ml/tensorflow/concepts/gru.ipynb](ml/tensorflow/concepts/gru.ipynb) |
| TensorFlow | Transfer learning (tf-transfer-learning) | [ml/tensorflow/concepts/transfer-learning.ipynb](ml/tensorflow/concepts/transfer-learning.ipynb) |
| TensorFlow | Fine-tuning (tf-fine-tuning) | [ml/tensorflow/concepts/fine-tuning.ipynb](ml/tensorflow/concepts/fine-tuning.ipynb) |
| TensorFlow | Model checkpointing (tf-model-checkpointing) | [ml/tensorflow/concepts/model-checkpointing.ipynb](ml/tensorflow/concepts/model-checkpointing.ipynb) |
| TensorFlow | TensorBoard (tf-tensorboard) | [ml/tensorflow/concepts/tensorboard.ipynb](ml/tensorflow/concepts/tensorboard.ipynb) |
| TensorFlow | Model serving (tf-model-serving) | [ml/tensorflow/concepts/model-serving.ipynb](ml/tensorflow/concepts/model-serving.ipynb) |
| TensorFlow | MLOps (tf-mlops) | [ml/tensorflow/concepts/mlops.ipynb](ml/tensorflow/concepts/mlops.ipynb) |
| TensorFlow | Drift detection (tf-drift-detection) | [ml/tensorflow/concepts/drift-detection.ipynb](ml/tensorflow/concepts/drift-detection.ipynb) |
| TensorFlow | Data drift (tf-data-drift) | [ml/tensorflow/concepts/data-drift.ipynb](ml/tensorflow/concepts/data-drift.ipynb) |
| TensorFlow | Concept drift (tf-concept-drift) | [ml/tensorflow/concepts/concept-drift.ipynb](ml/tensorflow/concepts/concept-drift.ipynb) |
| TensorFlow | Glossary: networks, activations and training (tf-9) | [ml/tensorflow/glossary-networks-activations-and-training.ipynb](ml/tensorflow/glossary-networks-activations-and-training.ipynb) |
| TensorFlow | Glossary: vision, sequences and operations (tf-10) | [ml/tensorflow/glossary-vision-sequences-and-operations.ipynb](ml/tensorflow/glossary-vision-sequences-and-operations.ipynb) |
| XGBoost | Tuning without fooling yourself (xgb-3) | [ml/xgboost/tuning-without-fooling-yourself.ipynb](ml/xgboost/tuning-without-fooling-yourself.ipynb) |
| XGBoost | Finish: explain, compare, ship (xgb-4) | [ml/xgboost/finish-explain-compare-ship.ipynb](ml/xgboost/finish-explain-compare-ship.ipynb) |
| XGBoost | Why boosted trees win on tabular data (xgb-1) | [ml/xgboost/why-boosted-trees-win-on-tabular-data.ipynb](ml/xgboost/why-boosted-trees-win-on-tabular-data.ipynb) |
| XGBoost | Early stopping and the native API (xgb-2) | [ml/xgboost/early-stopping-and-the-native-api.ipynb](ml/xgboost/early-stopping-and-the-native-api.ipynb) |
| XGBoost | Start here: boosting without the jargon (xgb-0) | [ml/xgboost/start-here.ipynb](ml/xgboost/start-here.ipynb) |
| XGBoost | Structure, regularisation, randomness (xgb-5) | [ml/xgboost/structure-regularisation-randomness.ipynb](ml/xgboost/structure-regularisation-randomness.ipynb) |
| XGBoost | Gradient boosting (xgb-gradient-boosting) | [ml/xgboost/concepts/gradient-boosting.ipynb](ml/xgboost/concepts/gradient-boosting.ipynb) |
| XGBoost | XGBoost (xgb-xgboost) | [ml/xgboost/concepts/xgboost.ipynb](ml/xgboost/concepts/xgboost.ipynb) |
| XGBoost | LightGBM (xgb-lightgbm) | [ml/xgboost/concepts/lightgbm.ipynb](ml/xgboost/concepts/lightgbm.ipynb) |
| XGBoost | CatBoost (xgb-catboost) | [ml/xgboost/concepts/catboost.ipynb](ml/xgboost/concepts/catboost.ipynb) |
| XGBoost | Boosting, and how XGBoost, LightGBM and CatBoost differ (xgb-6) | [ml/xgboost/boosting-and-how-xgboost-lightgbm-and-catboost-differ.ipynb](ml/xgboost/boosting-and-how-xgboost-lightgbm-and-catboost-differ.ipynb) |
| Hugging Face Transformers | Models, heads and generation (hf-3) | [ml/transformers/models-heads-and-generation.ipynb](ml/transformers/models-heads-and-generation.ipynb) |
| Hugging Face Transformers | Fine-tune with Trainer (hf-4) | [ml/transformers/fine-tune-with-trainer.ipynb](ml/transformers/fine-tune-with-trainer.ipynb) |
| Hugging Face Transformers | Finish: save, push, serve cheaply (hf-5) | [ml/transformers/finish-save-push-serve-cheaply.ipynb](ml/transformers/finish-save-push-serve-cheaply.ipynb) |
| Hugging Face Transformers | A pretrained model in five lines (hf-1) | [ml/transformers/a-pretrained-model-in-five-lines.ipynb](ml/transformers/a-pretrained-model-in-five-lines.ipynb) |
| Hugging Face Transformers | Tokenizers: text into numbers (hf-2) | [ml/transformers/tokenizers-text-into-numbers.ipynb](ml/transformers/tokenizers-text-into-numbers.ipynb) |
| Hugging Face Transformers | Start here: transformers without the jargon (hf-0) | [ml/transformers/start-here.ipynb](ml/transformers/start-here.ipynb) |
| Hugging Face Transformers | The Datasets library: load, map, split (hf-6) | [ml/transformers/the-datasets-library-load-map-split.ipynb](ml/transformers/the-datasets-library-load-map-split.ipynb) |
| Hugging Face Transformers | Ship a demo: Gradio on Spaces (hf-7) | [ml/transformers/ship-a-demo-gradio-on-spaces.ipynb](ml/transformers/ship-a-demo-gradio-on-spaces.ipynb) |
| Hugging Face Transformers | Attention mechanism (hf-attention-mechanism) | [ml/transformers/concepts/attention-mechanism.ipynb](ml/transformers/concepts/attention-mechanism.ipynb) |
| Hugging Face Transformers | Self-attention (hf-self-attention) | [ml/transformers/concepts/self-attention.ipynb](ml/transformers/concepts/self-attention.ipynb) |
| Hugging Face Transformers | Multi-head attention (hf-multi-head-attention) | [ml/transformers/concepts/multi-head-attention.ipynb](ml/transformers/concepts/multi-head-attention.ipynb) |
| Hugging Face Transformers | Transformer (hf-transformer) | [ml/transformers/concepts/transformer.ipynb](ml/transformers/concepts/transformer.ipynb) |
| Hugging Face Transformers | Encoder (hf-encoder) | [ml/transformers/concepts/encoder.ipynb](ml/transformers/concepts/encoder.ipynb) |
| Hugging Face Transformers | Decoder (hf-decoder) | [ml/transformers/concepts/decoder.ipynb](ml/transformers/concepts/decoder.ipynb) |
| Hugging Face Transformers | BERT (hf-bert) | [ml/transformers/concepts/bert.ipynb](ml/transformers/concepts/bert.ipynb) |
| Hugging Face Transformers | GPT (hf-gpt) | [ml/transformers/concepts/gpt.ipynb](ml/transformers/concepts/gpt.ipynb) |
| Hugging Face Transformers | T5 (hf-t5) | [ml/transformers/concepts/t5.ipynb](ml/transformers/concepts/t5.ipynb) |
| Hugging Face Transformers | Tokenization (hf-tokenization) | [ml/transformers/concepts/tokenization.ipynb](ml/transformers/concepts/tokenization.ipynb) |
| Hugging Face Transformers | Tokenizer (hf-tokenizer) | [ml/transformers/concepts/tokenizer.ipynb](ml/transformers/concepts/tokenizer.ipynb) |
| Hugging Face Transformers | Embedding (hf-embedding) | [ml/transformers/concepts/embedding.ipynb](ml/transformers/concepts/embedding.ipynb) |
| Hugging Face Transformers | Positional encoding (hf-positional-encoding) | [ml/transformers/concepts/positional-encoding.ipynb](ml/transformers/concepts/positional-encoding.ipynb) |
| Hugging Face Transformers | Pre-training (hf-pre-training) | [ml/transformers/concepts/pre-training.ipynb](ml/transformers/concepts/pre-training.ipynb) |
| Hugging Face Transformers | Fine-tuning (hf-fine-tuning-transformers) | [ml/transformers/concepts/fine-tuning-transformers.ipynb](ml/transformers/concepts/fine-tuning-transformers.ipynb) |
| Hugging Face Transformers | Hugging Face Hub (hf-hugging-face-hub) | [ml/transformers/concepts/hugging-face-hub.ipynb](ml/transformers/concepts/hugging-face-hub.ipynb) |
| Hugging Face Transformers | Pipeline API (hf-pipeline-api) | [ml/transformers/concepts/pipeline-api.ipynb](ml/transformers/concepts/pipeline-api.ipynb) |
| Hugging Face Transformers | AutoModel (hf-automodel) | [ml/transformers/concepts/automodel.ipynb](ml/transformers/concepts/automodel.ipynb) |
| Hugging Face Transformers | AutoTokenizer (hf-autotokenizer) | [ml/transformers/concepts/autotokenizer.ipynb](ml/transformers/concepts/autotokenizer.ipynb) |
| Hugging Face Transformers | Trainer API (hf-trainer-api) | [ml/transformers/concepts/trainer-api.ipynb](ml/transformers/concepts/trainer-api.ipynb) |
| Hugging Face Transformers | Datasets library (hf-datasets-library) | [ml/transformers/concepts/datasets-library.ipynb](ml/transformers/concepts/datasets-library.ipynb) |
| Hugging Face Transformers | LoRA (low-rank adaptation) (hf-lora) | [ml/transformers/concepts/lora.ipynb](ml/transformers/concepts/lora.ipynb) |
| Hugging Face Transformers | Prompt engineering (hf-prompt-engineering) | [ml/transformers/concepts/prompt-engineering.ipynb](ml/transformers/concepts/prompt-engineering.ipynb) |
| Hugging Face Transformers | Gradio (hf-gradio) | [ml/transformers/concepts/gradio.ipynb](ml/transformers/concepts/gradio.ipynb) |
| Hugging Face Transformers | Hugging Face Spaces (hf-spaces) | [ml/transformers/concepts/spaces.ipynb](ml/transformers/concepts/spaces.ipynb) |
| Hugging Face Transformers | Glossary: attention, tokens and the HF stack (hf-8) | [ml/transformers/glossary-attention-tokens-and-the-hf-stack.ipynb](ml/transformers/glossary-attention-tokens-and-the-hf-stack.ipynb) |
