// Transformers concept lessons — one page per term in the attention/LLM glossary.
import type { ConceptCourse } from "./ml-concepts";
import { conceptSections } from "./ml-concepts";
import { HF_CORE, HF_APPLIED } from "./ml-transformers";
import { HF_EXTRA } from "./ml-roadmap";

// Shared openings: a snippet that needs a tokenizer, a model or a trainer uses
// one of these, so it runs on its own in a fresh notebook.
const TORCH = `import torch
`;

const TOK = `from transformers import AutoTokenizer

tok = AutoTokenizer.from_pretrained("distilbert-base-uncased")
`;

const AUTOMODEL = `from transformers import AutoModel
`;

const TRAINER = `from datasets import load_dataset
from transformers import AutoModelForSequenceClassification, AutoTokenizer, Trainer, TrainingArguments

tok = AutoTokenizer.from_pretrained("distilbert-base-uncased")
raw = load_dataset("imdb", split="train[:200]").train_test_split(test_size=0.2, seed=0)
ds_train = raw["train"].map(lambda r: tok(r["text"], truncation=True, padding="max_length"), batched=True)
ds_val = raw["test"].map(lambda r: tok(r["text"], truncation=True, padding="max_length"), batched=True)
model = AutoModelForSequenceClassification.from_pretrained("distilbert-base-uncased", num_labels=2)
args = TrainingArguments(output_dir="out", learning_rate=2e-5, num_train_epochs=1,
                         per_device_train_batch_size=8, evaluation_strategy="epoch")
`;

const LORA = `from transformers import AutoModelForSequenceClassification

model = AutoModelForSequenceClassification.from_pretrained(
    "distilbert-base-uncased", num_labels=2
)
`;

const GEN = `from transformers import pipeline

gen = pipeline("text-generation", model="gpt2")
`;
const titles = Object.fromEntries(
  [...HF_CORE.lessons, ...HF_APPLIED.lessons, ...HF_EXTRA.lessons].map((l) => [l.id, l.title])
);

const course: ConceptCourse = {
  slug: "transformers",
  prefix: "hf",
  dir: "transformers",
  glossary: "hf-8",
  sections: [
    {
      id: "hf-concepts-attention",
      title: "Concepts: attention and the architecture",
      specs: [
        {
          term: "Attention mechanism",
          slug: "attention-mechanism",
          parent: "hf-3",
          plain:
            "For each token, take a weighted average of other tokens' values, where the weights come from how well a query matches each key. It lets a word gather the context it needs from anywhere in the sentence.",
          code: 'import torch, torch.nn.functional as F\n\nq = torch.randn(1, 4)                 # what this token looks for\nK = torch.randn(6, 4)                 # keys of six other tokens\nweights = F.softmax(q @ K.T, dim=-1)  # one weight per token\nprint(weights, weights.sum())',
          quiz: [
            "What do attention weights express?",
            ["How much of each other token's value this token takes", "The token's position", "The learning rate", "The vocabulary size"],
            0,
            "Query–key similarity becomes a distribution over the sequence, and the values are averaged with those weights.",
          ],
        },
        {
          term: "Self-attention",
          slug: "self-attention",
          parent: "hf-3",
          plain:
            "Attention where queries, keys and values all come from the same sequence, so every token can look at every other token in that sentence. This is the layer that makes the model contextual.",
          code: TORCH + 'attn = torch.nn.MultiheadAttention(embed_dim=32, num_heads=4, batch_first=True)\nx = torch.randn(2, 7, 32)              # batch, tokens, dim\nout, weights = attn(x, x, x)           # q, k, v are the same tensor',
          quiz: [
            "What is different about self-attention compared with plain attention?",
            ["Query, key and value come from the same sequence", "It uses no weights", "It ignores order", "It is not trainable"],
            0,
            "Plain attention relates two sequences (translation); self-attention relates a sequence to itself.",
          ],
        },
        {
          term: "Multi-head attention",
          slug: "multi-head-attention",
          parent: "hf-3",
          plain:
            "Several attention heads run in parallel on different learned projections, then their outputs are concatenated. Each head can specialise — one tracks syntax, another coreference — and the model gets all of those views at once.",
          code: TORCH + 'torch.nn.MultiheadAttention(embed_dim=64, num_heads=8, batch_first=True)\n# 8 heads of 8 dims each, concatenated back to 64',
          quiz: [
            "Why use several heads instead of one big one?",
            ["Each head learns a different relationship in parallel", "It uses less memory", "It avoids the softmax", "It removes positional encoding"],
            0,
            "Multiple projections give multiple 'views' of the same tokens, which one averaged attention cannot represent.",
          ],
        },
        {
          term: "Transformer",
          slug: "transformer",
          parent: "hf-4",
          plain:
            "Stacked self-attention plus feed-forward blocks, with residual connections and layer norm. It processes all positions in parallel instead of step by step, which is why it trains fast on GPUs and scales to billions of parameters.",
          code: TORCH + 'encoder_layer = torch.nn.TransformerEncoderLayer(d_model=64, nhead=8, batch_first=True)\nencoder = torch.nn.TransformerEncoder(encoder_layer, num_layers=4)\nprint(encoder(torch.randn(2, 10, 64)).shape)      # (2, 10, 64)',
          quiz: [
            "What replaces the RNN's step-by-step loop in a transformer?",
            ["Self-attention over all positions at once", "Convolutions", "A larger hidden state", "Dropout"],
            0,
            "Parallel attention is the architectural change that made very deep language models practical.",
          ],
        },
        {
          term: "Encoder",
          slug: "encoder",
          parent: "hf-4",
          plain:
            "The half of a transformer that reads the whole input bidirectionally and produces a contextual vector per token. BERT-style encoders are for understanding: classification, tagging, retrieval.",
          code: 'from transformers import AutoModel\n\nenc = AutoModel.from_pretrained("distilbert-base-uncased")\nprint(enc.config.model_type)      # bert — an encoder',
          quiz: [
            "Which task suits an encoder-only model?",
            ["Classifying a review as positive or negative", "Continuing a story", "Translating a paragraph", "Generating code"],
            0,
            "Encoders produce representations of existing text; generation needs a decoder.",
          ],
        },
        {
          term: "Decoder",
          slug: "decoder",
          parent: "hf-4",
          plain:
            "The half that generates one token at a time, attending only to what came before (causal masking). GPT-style decoders are for generation: chat, code, summaries.",
          code: 'from transformers import AutoModelForCausalLM\n\nlm = AutoModelForCausalLM.from_pretrained("gpt2")\nprint(lm.config.is_decoder)      # True',
          quiz: [
            "Why must a decoder's attention be masked?",
            ["So it cannot see the tokens it is supposed to predict", "To save memory", "To remove positions", "To share weights"],
            0,
            "Without the causal mask, next-token prediction would be trivial — the answer would be visible in the input.",
          ],
        },
        {
          term: "BERT",
          slug: "bert",
          parent: "hf-4",
          plain:
            "An encoder-only transformer pretrained by masking random words and predicting them from both sides. Fine-tune it for classification, NER or retrieval; it is not a generator.",
          code: 'from transformers import pipeline\n\nfill = pipeline("fill-mask", model="distilbert-base-uncased")\nprint(fill("Paris is the [MASK] of France."))',
          quiz: [
            "How was BERT pretrained?",
            ["Masked language modelling — predict hidden words from both sides", "Next-token prediction", "Translation", "Image classification"],
            0,
            "Bidirectional context is the point; it is why BERT is strong at understanding and useless for free generation.",
          ],
        },
        {
          term: "GPT",
          slug: "gpt",
          parent: "hf-4",
          plain:
            "A decoder-only transformer pretrained to predict the next token. Scaled up, that single objective turns into a general-purpose text generator; fine-tuning is optional and often replaced by prompting.",
          code: 'from transformers import pipeline\n\ngen = pipeline("text-generation", model="gpt2")\nprint(gen("Machine learning is", max_new_tokens=20)[0]["generated_text"])',
          quiz: [
            "What is GPT's pretraining objective?",
            ["Predict the next token", "Predict masked tokens", "Rank sentences", "Translate"],
            0,
            "Next-token prediction on a huge corpus is the whole trick; instruction tuning comes later.",
          ],
        },
        {
          term: "T5",
          slug: "t5",
          parent: "hf-4",
          plain:
            "An encoder–decoder transformer that casts every task as text-to-text: the input is a task prefix plus text, the output is text. One model and one interface for translation, summarisation, classification and more.",
          code: 'from transformers import pipeline\n\nsumm = pipeline("summarization", model="t5-small")\nprint(summ("summarize: The transformer replaced recurrence with attention.", max_length=20))',
          quiz: [
            "What makes T5 unusual?",
            ["Every task is expressed as text in, text out", "It has no encoder", "It is not pretrained", "It only translates"],
            0,
            "Prefixes like `translate English to German:` or `summarize:` tell one model which task to perform.",
          ],
        },
      ],
    },
    {
      id: "hf-concepts-tokens",
      title: "Concepts: tokens, embeddings and training stages",
      specs: [
        {
          term: "Tokenization",
          slug: "tokenization",
          parent: "hf-2",
          plain:
            "Splitting text into subword units a fixed vocabulary can represent. Common words become one token; rare words are split into pieces, so the model can handle anything without an infinite vocabulary.",
          code: 'from transformers import AutoTokenizer\n\ntok = AutoTokenizer.from_pretrained("distilbert-base-uncased")\nprint(tok.tokenize("unbelievably tokenized"))      # subword pieces',
          quiz: [
            "Why subwords instead of whole words?",
            ["A fixed vocabulary can then represent any word, including misspellings", "They are shorter", "They remove punctuation", "They are language-specific"],
            0,
            "Subword vocabularies trade sequence length for coverage: no out-of-vocabulary token, ever.",
          ],
        },
        {
          term: "Tokenizer",
          slug: "tokenizer",
          parent: "hf-2",
          plain:
            "The object that turns a string into the model's inputs: `input_ids`, plus `attention_mask` marking which positions are real. It must match the checkpoint — a different tokenizer gives the model ids it never learned.",
          code: TOK + 'batch = tok(["hello world", "a longer sentence"], padding=True, truncation=True, return_tensors="pt")\nprint(batch["input_ids"].shape, batch["attention_mask"].shape)',
          quiz: [
            "What does `attention_mask` mark?",
            ["Which positions are real tokens and which are padding", "Which tokens are nouns", "The tokenizer version", "The learning rate"],
            0,
            "Padding exists to batch sequences of different lengths; the mask tells the model to ignore it.",
          ],
        },
        {
          term: "Embedding",
          slug: "embedding",
          parent: "hf-3",
          plain:
            "The learned vector for a token id. In a transformer it becomes contextual: the same word gets different vectors in different sentences, which is why 'bank' can mean two things without anyone writing a rule.",
          code: 'import torch\n\nemb = torch.nn.Embedding(30522, 768)      # BERT vocabulary, 768 dims\nprint(emb(torch.tensor([101, 2054, 2003])).shape)   # (3, 768)',
          quiz: [
            "What is 'contextual' about a transformer's embeddings?",
            ["The vector for a word depends on the other words in the sentence", "They are random", "They are one-hot", "They never change"],
            0,
            "The embedding table gives a starting vector; the attention layers rewrite it using context.",
          ],
        },
        {
          term: "Positional encoding",
          slug: "positional-encoding",
          parent: "hf-2",
          plain:
            "A signal added to each token so the model knows word order, because attention itself is order-blind. Modern models often use rotary embeddings (RoPE) rather than the original sine/cosine table.",
          code: 'import torch\n\npos = torch.arange(5).unsqueeze(1)\ni = torch.arange(0, 8, 2)\npe = torch.sin(pos / (10000 ** (i / 8)))\nprint(pe.shape)      # (5, 4) — one row per position',
          quiz: [
            "Why does a transformer need positional information?",
            ["Attention compares tokens symmetrically, so order is otherwise invisible", "To shrink the vocabulary", "To tokenize faster", "To mask future tokens"],
            0,
            "Without it, 'dog bites man' and 'man bites dog' would produce identical representations.",
          ],
        },
        {
          term: "Pre-training",
          slug: "pre-training",
          parent: "hf-5",
          plain:
            "The expensive self-supervised pass over a huge text corpus, done once by the publisher: masked prediction for encoders, next-token prediction for decoders. You almost never do this — you download the result.",
          code: AUTOMODEL + '# not something you run on a laptop\n# pre-training = billions of tokens, many GPUs, weeks\n# what you do instead:\nmodel = AutoModel.from_pretrained("distilbert-base-uncased")',
          quiz: [
            "Who usually performs pre-training?",
            ["The model publisher, once, on a very large corpus", "Every user, per task", "The tokenizer", "The evaluation script"],
            0,
            "Pre-training is the costly general stage; your job starts at fine-tuning or prompting.",
          ],
        },
        {
          term: "Fine-tuning",
          slug: "fine-tuning-transformers",
          parent: "hf-5",
          plain:
            "Continue training a pretrained model on your labelled task with a small learning rate, so the general language knowledge adapts to your data. Usually a few epochs on a few thousand rows is enough.",
          code: TRAINER + 'from transformers import TrainingArguments, Trainer\n\nargs = TrainingArguments(output_dir="out", learning_rate=2e-5, num_train_epochs=3,\n                        per_device_train_batch_size=16, evaluation_strategy="epoch")\ntrainer = Trainer(model=model, args=args, train_dataset=ds_train, eval_dataset=ds_val)\ntrainer.train()',
          quiz: [
            "Why is the fine-tuning learning rate so small (2e-5, not 1e-3)?",
            ["Large updates would destroy the pretrained weights", "It saves memory", "It is required by the API", "It avoids tokenization"],
            0,
            "You are adjusting a good solution slightly, not learning language from scratch.",
          ],
        },
      ],
    },
    {
      id: "hf-concepts-stack",
      title: "Concepts: the Hugging Face stack and shipping",
      specs: [
        {
          term: "Hugging Face Hub",
          slug: "hugging-face-hub",
          parent: "hf-1",
          plain:
            "The git-backed registry of models, datasets and Spaces behind `huggingface.co`. A checkpoint name you pass to `from_pretrained` is a Hub repository, which is why one string can load a whole model.",
          code: 'from huggingface_hub import list_models\n\nprint([m.id for m in list_models(search="distilbert", limit=5)])',
          quiz: [
            "What is a model id like `distilbert-base-uncased`?",
            ["A Hub repository holding the weights and config", "A Python class", "A dataset", "A tokenizer file only"],
            0,
            "`from_pretrained` downloads that repository's config, weights and tokenizer files.",
          ],
        },
        {
          term: "Pipeline API",
          slug: "pipeline-api",
          parent: "hf-1",
          plain:
            "The one-liner: tokenizer, model and post-processing bundled behind a task name. It is the fastest way to check whether a model does what you need before writing any integration code.",
          code: 'from transformers import pipeline\n\nclf = pipeline("sentiment-analysis")\nprint(clf(["great course", "too slow"]))',
          quiz: [
            "What does `pipeline(\"sentiment-analysis\")` download?",
            ["A default checkpoint for that task, plus its tokenizer", "Nothing", "Your dataset", "A GPU kernel"],
            0,
            "The task name maps to a default model; pass `model=` to choose your own.",
          ],
        },
        {
          term: "AutoModel",
          slug: "automodel",
          parent: "hf-3",
          plain:
            "Loads the right architecture for a checkpoint without you naming the class: `AutoModelForSequenceClassification` reads the config and builds a BERT, RoBERTa or DistilBERT as needed. The portable way to load weights.",
          code: 'from transformers import AutoModelForSequenceClassification\n\nmodel = AutoModelForSequenceClassification.from_pretrained(\n    "distilbert-base-uncased", num_labels=2\n)',
          quiz: [
            "Why use `AutoModelForSequenceClassification` instead of `BertForSequenceClassification`?",
            ["It picks the architecture from the checkpoint, so the code works for other models", "It is faster", "It needs no config", "It avoids training"],
            0,
            "Hard-coding a class ties your code to one family; the Auto class reads the config and adapts.",
          ],
        },
        {
          term: "AutoTokenizer",
          slug: "autotokenizer",
          parent: "hf-2",
          plain:
            "Loads the tokenizer that matches a checkpoint. Always save and load the tokenizer with the model: ids mean nothing without the vocabulary that produced them.",
          code: 'from transformers import AutoTokenizer\n\ntok = AutoTokenizer.from_pretrained("distilbert-base-uncased")\ntok.save_pretrained("my-model")      # ship them together',
          quiz: [
            "What happens if you pair a model with the wrong tokenizer?",
            ["The model receives ids that mean different tokens, so output is garbage", "Nothing", "It retrains itself", "It throws an error every time"],
            0,
            "Token ids are vocabulary-specific. Mismatched ids fail silently, which is worse than an error.",
          ],
        },
        {
          term: "Trainer API",
          slug: "trainer-api",
          parent: "hf-5",
          plain:
            "The training loop as a class: `TrainingArguments` plus `Trainer` give batching, evaluation, checkpointing and logging without a hand-written loop. Fine for most fine-tuning jobs; drop to PyTorch for custom logic.",
          code: TRAINER + 'trainer = Trainer(model=model, args=args, train_dataset=ds_train, eval_dataset=ds_val)\ntrainer.train()\ntrainer.save_model("my-model")',
          quiz: [
            "When should you stop using `Trainer`?",
            ["When the training step needs custom logic, like a second loss or a GAN", "When you have a GPU", "When the dataset is large", "Never"],
            0,
            "`Trainer` covers standard supervised fine-tuning; anything unusual is easier in a plain PyTorch loop.",
          ],
        },
        {
          term: "Datasets library",
          slug: "datasets-library",
          parent: "hf-6",
          plain:
            "Memory-mapped datasets with `.map()`, `.filter()`, `.select()` and streaming, so a multi-GB file does not have to fit in RAM. The data half of the Hugging Face stack.",
          code: TOK + 'from datasets import load_dataset\n\nds = load_dataset("imdb", split="train[:1000]")\nds = ds.map(lambda r: tok(r["text"], truncation=True, padding="max_length"), batched=True)',
          quiz: [
            "Why does `datasets` memory-map instead of loading everything?",
            ["You can work with datasets larger than RAM", "It is required by Trainer", "It removes duplicates", "It tokenizes for you"],
            0,
            "Rows are read from disk on demand and cached, so `.map()` over 5 GB is fine on a laptop.",
          ],
        },
        {
          term: "LoRA (low-rank adaptation)",
          slug: "lora",
          parent: "hf-5",
          plain:
            "Freeze the pretrained weights and train small low-rank matrices added to them. Under 1% of the parameters to train, most of the quality, and the adapters are tiny files you can swap at load time.",
          code: LORA + 'from peft import LoraConfig, get_peft_model\n\ncfg = LoraConfig(r=8, lora_alpha=16, target_modules=["q_proj", "v_proj"])\nmodel = get_peft_model(model, cfg)\nmodel.print_trainable_parameters()      # a fraction of the total',
          quiz: [
            "What does LoRA change during training?",
            ["Only small low-rank adapter matrices, not the base weights", "Every weight", "Only the tokenizer", "The dataset"],
            0,
            "Freezing the base keeps its knowledge intact and makes the artifact small enough to store per task.",
          ],
        },
        {
          term: "Prompt engineering",
          slug: "prompt-engineering",
          parent: "hf-4",
          plain:
            "Shaping the input — instructions, examples, output format — to steer a model you are not training. Cheap and immediate; it cannot add knowledge the model lacks, and results drift with model versions.",
          code: GEN + 'prompt = """Classify the review as POSITIVE or NEGATIVE.\nReview: the battery dies in an hour\nLabel:"""\nprint(gen(prompt, max_new_tokens=3)[0]["generated_text"])',
          quiz: [
            "What can prompt engineering not do?",
            ["Teach the model facts it never saw in training", "Specify an output format", "Provide examples", "Set a persona"],
            0,
            "Prompts steer existing capability. For new facts you need retrieval or fine-tuning.",
          ],
        },
        {
          term: "Gradio",
          slug: "gradio",
          parent: "hf-7",
          plain:
            "A Python UI library: wrap a function in an interface, get a web demo, no front-end code. It is how most model demos on the internet are built.",
          code: 'import gradio as gr\n\ndef greet(name):\n    return f"Hello {name}"\n\ngr.Interface(fn=greet, inputs="text", outputs="text").launch()',
          quiz: [
            "What does Gradio give you?",
            ["A web UI around a Python function, in a few lines", "A training loop", "A tokenizer", "A database"],
            0,
            "`Interface` maps inputs and outputs to widgets; `launch()` serves it.",
          ],
        },
        {
          term: "Hugging Face Spaces",
          slug: "spaces",
          parent: "hf-7",
          plain:
            "Hosted Gradio, Streamlit or Docker apps on the Hub — the standard way to publish a model demo with a URL and no server to manage. Free CPU is enough for a small model.",
          code: '# app.py on a Space, with requirements.txt next to it\nimport gradio as gr\nfrom transformers import pipeline\n\nclf = pipeline("sentiment-analysis")\ngr.Interface(lambda t: clf(t)[0], inputs="text", outputs="label").launch()',
          quiz: [
            "What do you need to deploy a Space?",
            ["An app file plus its dependencies — the Space builds and serves it", "A Kubernetes cluster", "A domain", "A database"],
            0,
            "Push `app.py` and `requirements.txt`; the Hub builds the container and gives you a public URL.",
          ],
        },
      ],
    },
  ],
};

export const HF_CONCEPTS = conceptSections(course, titles);
