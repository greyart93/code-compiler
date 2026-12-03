// TensorFlow/concept lessons — one page per deep-learning term in the glossary.
import type { ConceptCourse } from "./ml-concepts";
import { conceptSections } from "./ml-concepts";
import { TF_CORE, TF_APPLIED } from "./ml-tensorflow";
import { TF_EXTRA } from "./ml-roadmap";

// Snippets share these openings so each one runs on its own in a fresh notebook.
const TF_IMPORT = `import tensorflow as tf
`;

const MODEL = TF_IMPORT + `
# one tiny network, built and compiled; no training needed to poke at it
model = tf.keras.Sequential([
    tf.keras.layers.Dense(8, activation="relu", input_shape=(4,)),
    tf.keras.layers.Dense(3, activation="softmax"),
])
model.compile(optimizer="adam", loss="sparse_categorical_crossentropy", metrics=["accuracy"])
`;

const DATA = `import numpy as np

rng = np.random.default_rng(0)
X_tr = rng.normal(size=(200, 4)).astype("float32")      # 200 rows, 4 features
y_tr = rng.integers(0, 3, size=200)                    # 3 classes
X_te, y_te = X_tr[:50], y_tr[:50]
`;

const TRAIN = MODEL + `
` + DATA;

const GRAD = MODEL + `
import numpy as np

x = np.zeros((1, 4), dtype="float32")
y = np.zeros((1, 3), dtype="float32")
loss_fn = tf.keras.losses.CategoricalCrossentropy()
optimizer = tf.keras.optimizers.SGD(learning_rate=0.01)
`;

const FINETUNE = `import tensorflow as tf

base = tf.keras.applications.MobileNetV2(include_top=False, weights="imagenet")
model = tf.keras.Sequential([base, tf.keras.layers.GlobalAveragePooling2D(),
                             tf.keras.layers.Dense(1, activation="sigmoid")])
`;

const DRIFT = `import numpy as np
import pandas as pd

rng = np.random.default_rng(0)
X_tr = rng.normal(size=(200, 4))
X_new = rng.normal(loc=0.5, size=(50, 4))      # live rows drifted to the right
`;
const titles = Object.fromEntries(
  [...TF_CORE.lessons, ...TF_APPLIED.lessons, ...TF_EXTRA.lessons].map((l) => [l.id, l.title])
);

const course: ConceptCourse = {
  slug: "tensorflow",
  prefix: "tf",
  dir: "tensorflow",
  glossary: "tf-9",
  sections: [
    {
      id: "tf-concepts-networks",
      title: "Concepts: networks and activations",
      specs: [
        {
          term: "Perceptron",
          slug: "perceptron",
          parent: "tf-2",
          plain:
            "One weighted sum plus a step: `output = 1 if w·x + b > 0 else 0`. The 1958 ancestor of every layer in this course — a single straight decision boundary, and the reason nonlinearity had to be invented.",
          code: 'import numpy as np\n\nw, b = np.array([2.0, -1.0]), 0.5\nx = np.array([1.0, 1.0])\nprint(int(x @ w + b > 0))      # 1 — the perceptron fired',
          quiz: [
            "What can a single perceptron not do?",
            ["Separate classes that are not linearly separable", "Add numbers", "Fire at all", "Use weights"],
            0,
            "It draws one straight boundary. Stacking perceptrons with nonlinearities is what escapes that limit.",
          ],
        },
        {
          term: "Multi-layer perceptron (MLP)",
          slug: "mlp",
          parent: "tf-2",
          plain:
            "Dense layers with a nonlinearity after each one, stacked. In theory it can approximate any continuous function; in practice it needs enough data, enough width, and a sensible learning rate.",
          code: TF_IMPORT + 'model = tf.keras.Sequential([\n    tf.keras.layers.Dense(64, activation="relu", input_shape=(10,)),\n    tf.keras.layers.Dense(32, activation="relu"),\n    tf.keras.layers.Dense(1, activation="sigmoid"),\n])',
          quiz: [
            "What does the nonlinearity between layers buy an MLP?",
            ["Without it the stack collapses into a single linear map", "Speed", "Fewer parameters", "Better data"],
            0,
            "A composition of linear functions is just another linear function. The activation is what makes depth meaningful.",
          ],
        },
        {
          term: "Artificial neural network (ANN)",
          slug: "ann",
          parent: "tf-2",
          plain:
            "The umbrella term for any network of differentiable layers trained by gradients — MLP, CNN, RNN, transformer. 'Neural' is a historical analogy; mechanically it is function composition plus gradient descent.",
          code: MODEL + 'print(isinstance(model, tf.keras.Model))      # every Keras model is an ANN\nmodel.summary()',
          quiz: [
            "What makes a model a neural network?",
            ["Layers of differentiable operations whose weights are learned by gradients", "Many parameters", "A GPU", "Named layers"],
            0,
            "The defining feature is differentiable composition trained with backpropagation — not size or branding.",
          ],
        },
        {
          term: "Activation function",
          slug: "activation-function",
          parent: "tf-2",
          plain:
            "The nonlinear squash applied after a layer's weighted sum. It decides which neurons fire and how strongly, and it is the only reason a deep stack can model curves instead of just lines.",
          code: TF_IMPORT + 'tf.keras.layers.Dense(64, activation="relu")\ntf.keras.layers.Activation("tanh")      # or applied separately',
          quiz: [
            "What happens if every activation is the identity function?",
            ["The whole network behaves like one linear layer", "It trains faster", "It becomes a CNN", "The loss becomes zero"],
            0,
            "Linear after linear is linear. Depth without nonlinearity is wasted parameters.",
          ],
        },
        {
          term: "ReLU",
          slug: "relu",
          parent: "tf-2",
          plain:
            "`max(0, x)` — pass positives through, zero the rest. Cheap, and it does not saturate for large positive inputs, which is why it is the default hidden-layer activation.",
          code: 'import tensorflow as tf\n\nx = tf.constant([-2.0, -0.5, 0.0, 1.5])\nprint(tf.nn.relu(x))      # [0. 0. 0. 1.5]',
          quiz: [
            "What is ReLU's weakness?",
            ["A unit whose input stays negative learns nothing — the 'dying ReLU'", "It is expensive", "It saturates for large positives", "It outputs probabilities"],
            0,
            "Zero gradient on the negative side means a dead unit never recovers. Leaky ReLU exists for exactly this.",
          ],
        },
        {
          term: "Sigmoid",
          slug: "sigmoid",
          parent: "tf-2",
          plain:
            "Squashes any number into `(0, 1)`, readable as a probability. Correct for a single binary output; in hidden layers it saturates and makes gradients vanish, which is why ReLU replaced it.",
          code: TF_IMPORT + 'print(tf.nn.sigmoid(tf.constant([-2.0, 0.0, 2.0])))      # [0.12 0.5 0.88]',
          quiz: [
            "Where does sigmoid belong?",
            ["The output layer of a binary classifier", "Every hidden layer", "The input layer", "The loss function"],
            0,
            "One sigmoid gives `P(class 1)` for binary tasks. For 10 classes use softmax; for hidden layers use ReLU.",
          ],
        },
        {
          term: "Tanh",
          slug: "tanh",
          parent: "tf-2",
          plain:
            "Squashes to `(−1, 1)`, zero-centred. Often better than sigmoid in hidden layers because its outputs are symmetric around zero — but it still saturates, so it is mostly found in RNNs and small networks.",
          code: TF_IMPORT + 'print(tf.nn.tanh(tf.constant([-2.0, 0.0, 2.0])))      # [-0.96 0. 0.96]',
          quiz: [
            "Why is tanh usually preferred over sigmoid in a hidden layer?",
            ["Its outputs are zero-centred", "It cannot saturate", "It is cheaper", "It outputs probabilities"],
            0,
            "Zero-centred activations keep the next layer's gradients better conditioned; both still saturate.",
          ],
        },
        {
          term: "Softmax",
          slug: "softmax",
          parent: "tf-2",
          plain:
            "Turns a vector of scores into a probability distribution that sums to 1, so the model commits to one of `n` classes. Always paired with cross-entropy loss for multi-class problems.",
          code: TF_IMPORT + 'logits = tf.constant([[2.0, 1.0, 0.1]])\nprint(tf.nn.softmax(logits))      # sums to 1.0',
          quiz: [
            "What is always true of softmax output?",
            ["It is non-negative and sums to 1", "It is always above 0.5", "It is binary", "It equals the loss"],
            0,
            "It is a distribution over classes. The largest score gets the largest share, but rarely 1.0.",
          ],
        },
      ],
    },
    {
      id: "tf-concepts-training",
      title: "Concepts: how a network learns",
      specs: [
        {
          term: "Backpropagation",
          slug: "backpropagation",
          parent: "tf-2",
          plain:
            "The chain rule applied layer by layer from the loss backwards, giving every weight its share of the blame. Keras does it inside `fit`; `tf.GradientTape` lets you do it by hand.",
          code: GRAD + 'with tf.GradientTape() as tape:\n    loss = loss_fn(y, model(x))\ngrads = tape.gradient(loss, model.trainable_variables)',
          quiz: [
            "What does backpropagation compute?",
            ["The gradient of the loss with respect to every weight", "The next batch", "The prediction", "The learning rate"],
            0,
            "It is automatic differentiation run backwards through the graph — no hand-derived derivatives.",
          ],
        },
        {
          term: "Gradient descent",
          slug: "gradient-descent",
          parent: "tf-2",
          plain:
            "Move each weight a small step against its gradient, so the loss goes down: `w = w − lr · ∂loss/∂w`, repeated. Every optimizer in this course is a refinement of this one line.",
          code: GRAD + 'for step in range(100):\n    with tf.GradientTape() as tape:\n        loss = loss_fn(y, model(x))\n    grads = tape.gradient(loss, model.trainable_variables)\n    optimizer.apply_gradients(zip(grads, model.trainable_variables))',
          quiz: [
            "Why move *against* the gradient?",
            ["The gradient points uphill; the loss is minimised downhill", "It is faster", "Gradients can be negative", "To avoid the loss"],
            0,
            "`−gradient` is the direction of steepest decrease, scaled by the learning rate.",
          ],
        },
        {
          term: "Stochastic gradient descent (SGD)",
          slug: "sgd",
          parent: "tf-2",
          plain:
            "Gradient descent on a mini-batch instead of the whole dataset. The gradient is noisy, which is cheap per step and often generalises better than exact descent.",
          code: MODEL + 'model.compile(optimizer=tf.keras.optimizers.SGD(learning_rate=0.01, momentum=0.9),\n              loss="sparse_categorical_crossentropy")',
          quiz: [
            "What makes SGD 'stochastic'?",
            ["It estimates the gradient from a random mini-batch", "It uses random seeds", "It skips layers", "It shuffles the labels"],
            0,
            "Each step sees a sample of rows, so the gradient estimate varies — that noise is a feature, not a bug.",
          ],
        },
        {
          term: "Adam optimizer",
          slug: "adam",
          parent: "tf-2",
          plain:
            "SGD with per-parameter momentum and adaptive step sizes, so rarely-updated weights get bigger steps. It is the default for almost every model because it works without careful learning-rate tuning; `AdamW` adds decoupled weight decay.",
          code: MODEL + 'model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3), loss="mse")\n# AdamW is the same, with correct weight decay\n# tf.keras.optimizers.AdamW(learning_rate=1e-4, weight_decay=0.01)',
          quiz: [
            "Why is Adam such a common default?",
            ["It adapts the step size per parameter, so it needs less tuning", "It always finds the global minimum", "It needs no learning rate", "It is the fastest optimizer"],
            0,
            "Per-parameter adaptive steps make it robust across scales. It is not magic: too high a learning rate still diverges.",
          ],
        },
        {
          term: "Learning rate",
          slug: "learning-rate",
          parent: "tf-2",
          plain:
            "The step size of each weight update. Too high and the loss bounces or explodes; too low and training crawls or stalls. It is the single most important hyperparameter in deep learning.",
          code: TF_IMPORT + 'tf.keras.callbacks.ReduceLROnPlateau(monitor="val_loss", factor=0.5, patience=2)\n# halve the learning rate when validation stalls',
          quiz: [
            "The loss goes down, then oscillates wildly. What is the first thing to try?",
            ["Lower the learning rate", "Raise it", "Add more layers", "More epochs"],
            0,
            "Oscillation or NaN is the signature of steps that are too large. Reduce by 10× and retrain.",
          ],
        },
        {
          term: "Epoch",
          slug: "epoch",
          parent: "tf-2",
          plain:
            "One full pass over the training set. `epochs=20` means the model saw every training row twenty times; with early stopping you set it high and let validation decide when to stop.",
          code: TRAIN + 'model.fit(X_tr, y_tr, validation_data=(X_te, y_te), epochs=50,\n          callbacks=[tf.keras.callbacks.EarlyStopping(patience=3, restore_best_weights=True)])',
          quiz: [
            "What is one epoch?",
            ["One pass over all training rows", "One weight update", "One layer trained", "One validation run"],
            0,
            "An epoch contains many updates — one per batch.",
          ],
        },
        {
          term: "Batch size",
          slug: "batch-size",
          parent: "tf-2",
          plain:
            "How many rows make up one gradient update. Large batches are smoother and use the GPU better; small batches are noisier, which regularises — 32 to 256 is the usual range.",
          code: TRAIN + 'model.fit(X_tr, y_tr, batch_size=64, epochs=10)',
          quiz: [
            "Halving the batch size does what to the number of updates per epoch?",
            ["Doubles it", "Halves it", "Leaves it unchanged", "Sets it to zero"],
            0,
            "Same rows, smaller groups → twice as many gradient steps per pass, usually noisier and sometimes better.",
          ],
        },
        {
          term: "Dropout",
          slug: "dropout",
          parent: "tf-2",
          plain:
            "Randomly zero a fraction of activations during training, so no unit can rely on a specific neighbour. It is a cheap regulariser, and it is switched off automatically at prediction time.",
          code: TF_IMPORT + 'tf.keras.layers.Dropout(0.3)      # drop 30% of activations while training',
          quiz: [
            "When is dropout active?",
            ["During training only", "Always", "During prediction only", "Never in Keras"],
            0,
            "Keras turns it off in `predict`/`evaluate`. Leaving it on would make predictions random.",
          ],
        },
        {
          term: "Batch normalization",
          slug: "batch-normalization",
          parent: "tf-2",
          plain:
            "Normalise each batch's activations per feature, then rescale with learned parameters. It stabilises and speeds training and adds a mild regularising effect; place it after the layer and before the activation.",
          code: TF_IMPORT + 'tf.keras.layers.Dense(128, use_bias=False),\ntf.keras.layers.BatchNormalization(),\ntf.keras.layers.Activation("relu"),',
          quiz: [
            "What does batch normalization normalise?",
            ["Each feature's activations within a batch", "The input images", "The labels", "The weights"],
            0,
            "It centres and scales activations, then learns a shift and scale — so the next layer sees a stable distribution.",
          ],
        },
      ],
    },
    {
      id: "tf-concepts-vision",
      title: "Concepts: vision, sequences and reuse",
      specs: [
        {
          term: "Convolutional neural network (CNN)",
          slug: "cnn",
          parent: "tf-6",
          plain:
            "A network whose early layers slide small learned filters over the image, so they detect edges and textures anywhere in the picture. Weight sharing makes it far cheaper than a dense layer on the same pixels, and it is the standard for images.",
          code: TF_IMPORT + 'model = tf.keras.Sequential([\n    tf.keras.layers.Conv2D(32, 3, activation="relu", input_shape=(28, 28, 1)),\n    tf.keras.layers.MaxPooling2D(),\n    tf.keras.layers.Flatten(),\n    tf.keras.layers.Dense(10, activation="softmax"),\n])',
          quiz: [
            "Why is a convolution cheaper than a dense layer on an image?",
            ["The same small filter is reused at every position", "It uses fewer pixels", "It skips the activation", "It has no weights"],
            0,
            "A 3×3 filter has 9 weights per channel no matter how large the image is; a dense layer would need one weight per pixel.",
          ],
        },
        {
          term: "Convolution layer",
          slug: "convolution-layer",
          parent: "tf-6",
          plain:
            "A small learned filter (kernel) slides across the input, producing one feature map per filter. Each filter learns to respond to one pattern — an edge, a corner, a colour transition.",
          code: TF_IMPORT + 'tf.keras.layers.Conv2D(filters=32, kernel_size=3, padding="same", activation="relu")',
          quiz: [
            "What does `filters=32` mean?",
            ["The layer learns 32 different kernels, producing 32 feature maps", "It keeps 32 pixels", "It uses 32 layers", "It pools by 32"],
            0,
            "Filters are independent pattern detectors; more filters means more kinds of feature the layer can represent.",
          ],
        },
        {
          term: "Pooling layer",
          slug: "pooling-layer",
          parent: "tf-6",
          plain:
            "Downsamples a feature map by taking the max (or average) of each small window. It shrinks the grid, cuts compute, and makes the network tolerant of small shifts in the image.",
          code: TF_IMPORT + 'tf.keras.layers.MaxPooling2D(pool_size=(2, 2))      # halves height and width',
          quiz: [
            "What does max pooling keep from each 2×2 window?",
            ["The largest value", "The average", "All four values", "The first value"],
            0,
            "Max pooling keeps the strongest response in the window, which is what makes it shift-tolerant.",
          ],
        },
        {
          term: "Recurrent neural network (RNN)",
          slug: "rnn",
          parent: "tf-7",
          plain:
            "A layer that walks a sequence one step at a time, carrying a hidden state forward so earlier steps influence later ones. Order matters, which is exactly what a dense layer cannot represent.",
          code: TF_IMPORT + 'model = tf.keras.Sequential([\n    tf.keras.layers.SimpleRNN(32, input_shape=(50, 8)),\n    tf.keras.layers.Dense(1),\n])',
          quiz: [
            "What does the hidden state carry?",
            ["A summary of everything seen so far in the sequence", "The label", "The learning rate", "The batch size"],
            0,
            "It is the network's memory. Vanilla RNNs forget it quickly; gates are the fix.",
          ],
        },
        {
          term: "LSTM",
          slug: "lstm",
          parent: "tf-7",
          plain:
            "An RNN with input, forget and output gates that decide what to write to, keep in and read from a long-term memory cell. It is the standard cure for a plain RNN forgetting the start of a long sequence.",
          code: TF_IMPORT + 'tf.keras.layers.LSTM(64, return_sequences=False)      # last hidden state only\n# return_sequences=True stacks another recurrent layer on top',
          quiz: [
            "What problem do LSTM gates solve?",
            ["Vanishing gradients over long sequences", "Overfitting", "Slow tokenizers", "Missing values"],
            0,
            "Gates let the cell carry information across many steps without the gradient decaying to zero.",
          ],
        },
        {
          term: "GRU",
          slug: "gru",
          parent: "tf-7",
          plain:
            "A lighter gated RNN: two gates instead of three, no separate cell state. Usually within a point of an LSTM's accuracy and faster to train, so it is a good first choice on small sequence datasets.",
          code: TF_IMPORT + 'tf.keras.layers.GRU(64, return_sequences=True)',
          quiz: [
            "GRU versus LSTM, in one line?",
            ["Fewer gates, similar accuracy, faster", "GRU cannot handle sequences", "GRU is always more accurate", "They are identical"],
            0,
            "GRU merges the gates and drops the separate cell state, which is cheaper with little accuracy cost.",
          ],
        },
        {
          term: "Transfer learning",
          slug: "transfer-learning",
          parent: "tf-8",
          plain:
            "Start from a model trained on a huge dataset, keep its feature extractor, and train a new head on your small dataset. The features (edges, textures, shapes) transfer even when the classes do not.",
          code: TF_IMPORT + 'base = tf.keras.applications.MobileNetV2(include_top=False, weights="imagenet")\nbase.trainable = False\nmodel = tf.keras.Sequential([base, tf.keras.layers.GlobalAveragePooling2D(),\n                             tf.keras.layers.Dense(1, activation="sigmoid")])',
          quiz: [
            "Why does transfer learning work with a few hundred images?",
            ["The pretrained layers already detect general features; only the head is new", "It copies the labels", "It avoids training", "It needs no data"],
            0,
            "You are reusing a feature extractor learned on millions of images, so only a small head needs your data.",
          ],
        },
        {
          term: "Fine-tuning",
          slug: "fine-tuning",
          parent: "tf-8",
          plain:
            "The second act of transfer learning: unfreeze the top pretrained layers and keep training with a small learning rate, so the features adapt to your data without being destroyed.",
          code: FINETUNE + 'base.trainable = True\nfor layer in base.layers[:-20]:\n    layer.trainable = False\nmodel.compile(optimizer=tf.keras.optimizers.Adam(1e-5), loss="binary_crossentropy")',
          quiz: [
            "Why use a much smaller learning rate when fine-tuning?",
            ["Large updates would overwrite the pretrained features", "It trains faster", "To freeze the head", "To avoid scaling"],
            0,
            "The pretrained weights are already good. Fine-tuning nudges them; a normal learning rate would erase them.",
          ],
        },
      ],
    },
    {
      id: "tf-concepts-ops",
      title: "Concepts: running a model in production",
      specs: [
        {
          term: "Model checkpointing",
          slug: "model-checkpointing",
          parent: "tf-4",
          plain:
            "Saving the weights during training — usually the best validation epoch — so a crash costs minutes instead of hours, and you finish with the best model rather than the last one.",
          code: TF_IMPORT + 'tf.keras.callbacks.ModelCheckpoint("best.keras", monitor="val_loss",\n                                   save_best_only=True)',
          quiz: [
            "Why `save_best_only=True`?",
            ["The last epoch is often not the best one", "It saves disk space only", "It is required", "It stops training"],
            0,
            "Validation loss usually bottoms out and then rises. You want the file from the minimum, not the end.",
          ],
        },
        {
          term: "TensorBoard",
          slug: "tensorboard",
          parent: "tf-8",
          plain:
            "TensorFlow's training dashboard: loss curves, metric curves, weight histograms, the computation graph and side-by-side runs. The first thing to open when a model is not learning.",
          code: TF_IMPORT + 'tf.keras.callbacks.TensorBoard(log_dir="logs/fit")\n# then: tensorboard --logdir logs/fit',
          quiz: [
            "What is TensorBoard for?",
            ["Visualising training runs — losses, metrics, graphs", "Serving the model", "Labelling data", "Tuning the tokenizer"],
            0,
            "It reads the event files the callback writes and plots them in a browser.",
          ],
        },
        {
          term: "Model serving",
          slug: "model-serving",
          parent: "tf-5",
          plain:
            "Exposing a trained model as an endpoint that answers predictions — TensorFlow Serving, a FastAPI route, or a managed service. The hard parts are preprocessing parity, latency and versioning, not the maths.",
          code: MODEL + 'import numpy as np\nimport tensorflow as tf\n\nmodel.save("best.keras")                        # weights + architecture in one file\nloaded = tf.keras.models.load_model("best.keras")\nprint(loaded.predict(np.zeros((1, 4))).shape)   # the function an API would wrap',
          quiz: [
            "What is the most common serving failure?",
            ["Preprocessing in production differs from training", "The model is too accurate", "The weights are floats", "The GPU is idle"],
            0,
            "If the API does not reproduce the training pipeline exactly — scaling, encoding, order — predictions silently break.",
          ],
        },
        {
          term: "MLOps",
          slug: "mlops",
          parent: "tf-5",
          plain:
            "The engineering around a model: versioned data and artifacts, reproducible training, CI, monitoring, retraining and rollback. It is what turns a notebook into something a team can trust.",
          code: '# the minimum viable MLOps loop\n# 1. version data + code + hyperparameters\n# 2. train reproducibly (fixed seeds, pinned versions)\n# 3. evaluate, then register the artifact\n# 4. deploy, monitor, retrain on drift',
          quiz: [
            "Which of these is MLOps, not modelling?",
            ["Versioning the training data and the deployed artifact", "Choosing the loss function", "Designing the layers", "Tokenising text"],
            0,
            "MLOps is everything needed to reproduce, ship and maintain the model.",
          ],
        },
        {
          term: "Drift detection",
          slug: "drift-detection",
          parent: "tf-5",
          plain:
            "Watching live inputs and predictions for change, because a model is a snapshot of the data it was trained on. Alert on a shift in the input distribution or in the output distribution, and keep labelled rows to retrain.",
          code: 'import numpy as np\n\ntrain = np.array([[1.0, 10.0], [2.0, 12.0], [3.0, 11.0], [4.0, 13.0]])\nlive = np.array([[3.0, 25.0], [4.0, 27.0], [5.0, 26.0]])\n\nbaseline, train_stds = train.mean(axis=0), train.std(axis=0)\nshift = np.abs(live.mean(axis=0) - baseline) / (train_stds + 1e-9)\nprint(shift.round(2))      # column 1 moved several stds: a feature drifted',
          quiz: [
            "Why monitor the input distribution when accuracy is not yet available?",
            ["A shift in inputs predicts a drop in accuracy before labels arrive", "It is cheaper", "Labels are private", "It replaces retraining"],
            0,
            "Labels lag. Input drift is the early warning that the model is now being asked about different data.",
          ],
        },
        {
          term: "Data drift",
          slug: "data-drift",
          parent: "tf-5",
          plain:
            "The input distribution `P(X)` changed: new prices, new devices, new user population. The model is not wrong in principle, but it is being asked questions unlike the ones it learned from.",
          code: DRIFT + 'import pandas as pd\n\nprint(pd.DataFrame({"train": X_tr.mean(), "live": X_new.mean()}))\n# compare means, ranges and category frequencies',
          quiz: [
            "Which change is data drift?",
            ["Average order value doubles after a price change", "The meaning of 'churn' is redefined", "The model's weights are reset", "A feature is deleted"],
            0,
            "`P(X)` moved while the relationship to the label stayed the same — retrain on recent data.",
          ],
        },
        {
          term: "Concept drift",
          slug: "concept-drift",
          parent: "tf-5",
          plain:
            "The relationship `P(y|X)` changed: the same inputs now imply a different outcome. The schema is intact and the model still runs, but its answers are simply wrong — retraining is the only fix.",
          code: '# the same features, a new relationship\n# e.g. what counted as fraud last year is normal behaviour now\n# retrain on recent labelled rows and compare on a holdout',
          quiz: [
            "Accuracy falls, inputs look identical. What is the likely cause?",
            ["Concept drift — the feature-to-label relationship changed", "Data drift", "A missing value", "A slow optimizer"],
            0,
            "If `P(X)` is unchanged, the mapping learned from `X` to `y` no longer holds.",
          ],
        },
      ],
    },
  ],
};

export const TF_CONCEPTS = conceptSections(course, titles);
