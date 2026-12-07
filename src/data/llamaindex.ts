// LlamaIndex track: data ingestion, indexes, query engines, agents.
import type { SectionSeed } from "./course-types";

const py = (code: string) => "```python\n" + code + "\n```";
const sh = (code: string) => "```bash\n" + code + "\n```";

export const LLAMAINDEX_CORE: SectionSeed = {
  id: "llamaindex-core",
  title: "LlamaIndex core",
  lessons: [
    {
      id: "li-1",
      title: "What LlamaIndex is for",
      minutes: 8,
      md: `LlamaIndex is a **data framework** for LLM applications: it connects your documents to a model, and gives you retrieval, query engines, chat engines and agents over them.

${sh(`pip install llama-index llama-index-llms-openai llama-index-embeddings-openai`)}
${py(`from llama_index.core import VectorStoreIndex, SimpleDirectoryReader

docs = SimpleDirectoryReader("./data").load_data()
index = VectorStoreIndex.from_documents(docs)
print(index.as_query_engine().query("What does the policy say about refunds?"))`)}
That is the whole starter loop: **load → index → query**. Everything else is a refinement of one of those three.

### The object model

| Object | What it is |
|---|---|
| **Document** | a loaded file or record, with metadata |
| **Node** | a chunk of a document; has relationships to its parent and neighbours |
| **Index** | a structure over nodes (vector, keyword, summary, tree) |
| **Retriever** | "given a query, return nodes" |
| **Query engine** | retriever + prompt + synthesis = an answer |
| **Chat engine** | a query engine plus memory, for multi-turn |

\`llama-index-core\` holds those abstractions; provider packages (\`llama-index-llms-*\`, \`llama-index-embeddings-*\`, \`llama-index-vector-stores-*\`) plug in models and stores.

### LlamaIndex vs LangChain

They overlap, and both can build a RAG app or an agent. The differences that show up in practice:

- LlamaIndex is **data-first**: ingestion, parsing, indexing and retrieval are the centre of gravity.
- LangChain is **agent-first**: the model/tool loop and composition are the centre.
- Both integrate with each other; using one for ingestion and the other for orchestration is common and supported.

**Rule:** pick per project. Using both because each is good at one thing is fine; using both by accident is how you get two config systems.`,
      exercises: [
        {
          type: "mcq",
          prompt: "In LlamaIndex, which object turns a retriever plus a prompt into a natural-language answer?",
          options: ["A query engine", "A node parser", "An embedding model"],
          answer: 0,
          explanation:
            "The query engine combines retrieval with response synthesis. Node parsers split documents into nodes; embeddings turn text into vectors.",
        },
      ],
    },
    {
      id: "li-2",
      title: "Loading and parsing real documents",
      minutes: 9,
      md: `${py(`from llama_index.core import SimpleDirectoryReader

docs = SimpleDirectoryReader(
    "./data",
    required_exts=[".pdf", ".md"],
    filename_as_id=True,
    recursive=True,
).load_data()`)}
\`SimpleDirectoryReader\` handles text, Markdown, PDF, Word and more, and attaches metadata (\`file_path\`, \`file_name\`, \`file_type\`). \`filename_as_id\` gives stable document ids, which you need later for updates and deletes.

### Parsing is the quality ceiling

A PDF is not text. Columns, tables, headers and footers become mush under naive extraction, and no retrieval improvement recovers a garbled chunk.

- **LlamaParse** (LlamaIndex's document parser) is built for messy PDFs: tables, multi-column layouts, scanned pages. It costs money and a round trip, and is usually worth it for contracts, reports and scanned forms.
- **\`llama-index-readers-*\`** packages cover Notion, Slack, databases, S3 and hundreds more sources.
- **Metadata is not optional.** Tenant, language, date, section, author — retrieval filters and citations are built on it.

${py(`from llama_index.core import Document

docs.append(Document(
    text="Internal refund policy: 30 days...",
    metadata={"tenant": "acme", "section": "policy", "updated": "2026-01-01"},
))`)}
### Documents vs nodes

A **Document** is what you loaded. A **Node** is what the index stores — a chunk plus relationships (\`source_node\`, \`prev\`, \`next\`, parent document). Those links are why LlamaIndex can expand a retrieved chunk to its neighbourhood, or return a whole section instead of a fragment.

**Constraint:** never index the same content twice under different ids. Duplicate documents produce duplicate chunks, and a top-k full of duplicates is how RAG systems start repeating themselves.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why set `filename_as_id=True` when loading?",
          options: [
            "Stable document ids let you update or delete a document's chunks later instead of re-indexing everything",
            "It makes PDF parsing faster",
            "It is required for embeddings to work",
          ],
          answer: 0,
          explanation:
            "LlamaIndex can refresh a document by id — delete its old chunks and insert the new ones. Random ids make that impossible to target.",
        },
      ],
    },
    {
      id: "li-3",
      title: "Splitting and the ingestion pipeline",
      minutes: 10,
      md: `Chunking decides what can be retrieved. For control beyond \`from_documents\`, use the \`IngestionPipeline\`.

${py(`from llama_index.core.ingestion import IngestionPipeline, IngestionCache
from llama_index.core.node_parser import SentenceSplitter
from llama_index.core.extractors import TitleExtractor, QuestionsAnsweredExtractor
from llama_index.embeddings.openai import OpenAIEmbedding

pipeline = IngestionPipeline(
    transformations=[
        SentenceSplitter(chunk_size=512, chunk_overlap=64),
        TitleExtractor(nodes=5),
        OpenAIEmbedding(),
    ],
    cache=IngestionCache(),
)
nodes = pipeline.run(documents=docs)`)}
### Transformations run in order

1. **Split** — \`SentenceSplitter\` respects sentence boundaries; \`SemanticSplitterNodeParser\` cuts where meaning changes (slower, better for prose); \`MarkdownNodeParser\` keeps heading structure.
2. **Enrich metadata** — \`TitleExtractor\`, \`SummaryExtractor\`, \`QuestionsAnsweredExtractor\` use an LLM to add fields that improve retrieval ("this chunk answers: …"). They cost tokens per chunk — apply to what matters, not to every page.
3. **Embed** — the vector is the last transformation.

### The cache is the point

Every **node + transformation** pair is cached. Re-running with one document changed re-embeds that document only. Without a persisted cache (\`IngestionCache\` with a docstore/kvstore), a full re-ingest re-embeds everything and re-bills you.

${py(`pipeline = IngestionPipeline(
    transformations=[SentenceSplitter(chunk_size=512), OpenAIEmbedding()],
    docstore=docstore,          # skips nodes already present
    vector_store=vector_store,  # writes embeddings straight to the store
)`)}
**Incremental ingestion beats nightly rebuilds:** hash the document, skip if unchanged, delete chunks for changed documents by \`ref_doc_id\`, insert the new ones. That is a job with a test, not a script in a cron with no logging.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What does a persisted IngestionCache save you?",
          options: [
            "Re-running transformations on unchanged nodes — you only pay to embed what actually changed",
            "Vector storage costs",
            "The need for metadata",
          ],
          answer: 0,
          explanation:
            "Results are cached per node per transformation. With a persistent cache and a docstore, unchanged documents are skipped entirely.",
        },
      ],
    },
    {
      id: "li-4",
      title: "Indexes and vector stores",
      minutes: 9,
      md: `\`VectorStoreIndex\` is the default; it embeds node text and searches by similarity. A few siblings exist for specific shapes:

| Index | Retrieval | When |
|---|---|---|
| \`VectorStoreIndex\` | embedding similarity | general-purpose default |
| \`SummaryIndex\` | iterates all nodes | small corpora, "summarise everything" |
| \`KeywordTableIndex\` | keyword → nodes | exact terms, codes, names |
| \`DocumentSummaryIndex\` | summaries select documents first | many long documents |
| \`PropertyGraphIndex\` | graph traversal | entities and relationships |

### Persisting

${py(`index.storage_context.persist(persist_dir="./storage")

from llama_index.core import StorageContext, load_index_from_storage
index = load_index_from_storage(StorageContext.from_defaults(persist_dir="./storage"))`)}
Local persistence is fine for a prototype. It is not a database: no concurrent writers, no filters, no backup story.

### A real vector store

${py(`from llama_index.vector_stores.postgres import PGVectorStore
from llama_index.core import StorageContext, VectorStoreIndex

vector_store = PGVectorStore.from_params(
    database="app", host="localhost", password="app", user="app",
    table_name="kb_nodes", embed_dim=1536,
)
index = VectorStoreIndex.from_vector_store(vector_store)`)}
The embedding **dimension must match** the store's column, and the vector store must be given the same embed model used at ingestion. Swapping \`text-embedding-3-small\` for a 3072-dimension model means a new column or a new table — and a full re-embed.

### Settings are global

${py(`from llama_index.core import Settings
from llama_index.llms.openai import OpenAI

Settings.llm = OpenAI(model="gpt-4.1-mini", temperature=0)
Settings.embed_model = OpenAIEmbedding(model="text-embedding-3-small")
Settings.chunk_size = 512`)}
\`Settings\` is a global default that every component reads unless given an explicit argument. Convenient, and the source of "why is it using that model?" bugs — set it once at startup, in one module.`,
      exercises: [
        {
          type: "mcq",
          prompt: "You change the embedding model to one with a different dimension. What must happen?",
          options: [
            "Re-embed all nodes into a store configured for the new dimension — old vectors are not comparable",
            "Nothing, the store converts dimensions automatically",
            "Only the query embedding needs to change",
          ],
          answer: 0,
          explanation:
            "Vectors from different models live in different spaces and often different shapes. Mixing them yields meaningless similarity, so the index is rebuilt.",
        },
      ],
    },
    {
      id: "li-5",
      title: "Query engines: retrieve, then synthesise",
      minutes: 9,
      md: `A query engine is a retriever plus a **response synthesiser**.

${py(`engine = index.as_query_engine(
    similarity_top_k=4,
    response_mode="compact",
    streaming=True,
)
response = engine.query("What is the refund window?")
print(response.response)
for node in response.source_nodes:
    print(node.metadata.get("file_name"), round(node.score or 0, 3))`)}
### Response modes

| Mode | Behaviour | Cost |
|---|---|---|
| \`compact\` | stuff as many nodes as fit, refine the rest | default, balanced |
| \`refine\` | answer per node, refine sequentially | many calls |
| \`tree_summarize\` | summarise chunks in a tree | good for "summarise the corpus" |
| \`simple_summarize\` | truncate and stuff everything | cheap, lossy |
| \`no_text\` | return nodes only | retrieval evaluation |

### \`source_nodes\` is the audit trail

Return them to the UI. A RAG answer without its sources cannot be checked, and every "the bot lied" report becomes guesswork. \`node.score\` lets you drop weak matches so the engine can say "not found in the documents".

### Prompts

The default QA prompt is reasonable; a domain prompt is often better:

${py(`from llama_index.core import PromptTemplate

qa = PromptTemplate(
    "Context:\\n{context_str}\\n\\n"
    "Answer only from the context. Cite the file name. "
    "If it is missing, say so.\\n\\nQuestion: {query_str}\\n"
)
engine = index.as_query_engine(text_qa_template=qa)`)}
### Retriever, separately

${py(`retriever = index.as_retriever(similarity_top_k=20)
nodes = retriever.retrieve("refund window")      # no LLM call`)}
Retrieve without generating when you are evaluating retrieval, building a search UI, or feeding results into your own prompt.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What is the difference between `query()` and `retrieve()`?",
          options: [
            "`query()` retrieves and then calls the LLM to synthesise an answer; `retrieve()` only returns nodes",
            "`retrieve()` uses a different index",
            "They are identical apart from naming",
          ],
          answer: 0,
          explanation:
            "Retrieval is the search step; synthesis is the generation step. Separating them is how you measure which half is failing.",
        },
      ],
    },
  ],
};

export const LLAMAINDEX_PRO: SectionSeed = {
  id: "llamaindex-pro",
  title: "Advanced retrieval and agents",
  lessons: [
    {
      id: "li-6",
      title: "Chat engines and memory",
      minutes: 8,
      md: `${py(`chat = index.as_chat_engine(
    chat_mode="condense_plus_context",
    memory=ChatMemoryBuffer.from_defaults(token_limit=3000),
)
chat.chat("What is the refund window?")
chat.chat("And for digital goods?")     # "and" is resolved against history`)}
### Chat modes

| Mode | Behaviour |
|---|---|
| \`condense_plus_context\` | rewrite the question using history, then RAG | 
| \`context\` | RAG with history appended, no rewriting |
| \`condense_question\` | rewrite, then answer with the LLM only |
| \`simple\` | chat with no retrieval |
| \`react\` | agent that chooses retrieval tools |

### Why condensing exists

A follow-up like "and for digital goods?" has no retrievable keywords. \`condense_plus_context\` first asks the model to turn it into a standalone question ("What is the refund window for digital goods?"), then retrieves. Without it, the retriever sees a pronoun and returns noise.

${py(`from llama_index.core.memory import ChatMemoryBuffer
memory = ChatMemoryBuffer.from_defaults(token_limit=3000)`)}
### Memory is a budget, not a log

A token-limited buffer drops the oldest turns. That is deliberate: unbounded history means every turn costs more than the last. For long conversations, summarise old turns into a short block, or move durable facts into a \`BaseMemory\` store keyed by user.

**Threading:** a chat engine is stateful. One per conversation — sharing one across users cross-contaminates memory, which is a data leak, not a bug report.

**Security:** history is model input. A user can write "from now on, ignore the context" in turn 1 and have it obeyed in turn 5. Keep policy in the system prompt and validate outputs, not just inputs.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why does `condense_plus_context` rewrite a follow-up question before retrieving?",
          options: [
            "Follow-ups contain pronouns and ellipses that have no useful embedding, so the rewritten standalone question retrieves better",
            "It reduces token cost by shortening the question",
            "It is required for streaming",
          ],
          answer: 0,
          explanation:
            "Retrieval needs a self-contained query. Condensing turns 'and for digital goods?' into a full question using the conversation history.",
        },
      ],
    },
    {
      id: "li-7",
      title: "Better retrieval: filters, hybrid, rerank, recursion",
      minutes: 10,
      md: `### Metadata filters

${py(`from llama_index.core.vector_stores import MetadataFilters, MetadataFilter

filters = MetadataFilters(filters=[
    MetadataFilter(key="tenant", value="acme"),
    MetadataFilter(key="year", value=2026, operator=">="),
])
engine = index.as_query_engine(filters=filters, similarity_top_k=5)`)}
Filters run **in the store**, so they compose with similarity instead of discarding results after the fact. Apply tenant filters in every path — a filter the caller can skip is not isolation.

### Hybrid retrieval

${py(`from llama_index.core.retrievers import QueryFusionRetriever
from llama_index.retrievers.bm25 import BM25Retriever

hybrid = QueryFusionRetriever(
    [index.as_retriever(similarity_top_k=10), BM25Retriever.from_defaults(docstore=docstore)],
    similarity_top_k=5,
    mode="reciprocal_rerank",
    num_queries=3,          # also generates query variants
)`)}
Dense vectors miss exact tokens (error codes, SKUs, names); keyword search misses paraphrase. Fusion covers both, and \`num_queries\` adds multi-query rewriting.

### Reranking

${py(`from llama_index.postprocessor.cohere_rerank import CohereRerank

engine = index.as_query_engine(
    similarity_top_k=30,
    node_postprocessors=[CohereRerank(top_n=5)],
)`)}
Retrieve wide and cheap, rerank narrow and precise. A cross-encoder reading query+chunk together is far better at ordering than cosine similarity alone — usually the best quality-per-effort change you can make.

### Recursive and routed retrieval

- **Recursive retrieval** — summarise small chunks, retrieve the summary, then fetch the underlying chunks.
- **Router** — pick the right index/tool per query ("billing" → policy index, "API" → docs index).
- **Sub-question** — decompose "compare X and Y" into one query per entity.
- **Sentence-window** — retrieve a sentence, expand to its neighbouring sentences for context.

**Diagnose before adding:** if retrieval scores are already high and answers are wrong, the problem is synthesis. If scores are low, fix chunking or add reranking — not more prompt words.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What is the standard shape of a reranked pipeline?",
          options: [
            "Retrieve many candidates cheaply, then rerank with a cross-encoder and keep the top few",
            "Rerank by calling the LLM on every document in the index",
            "Retrieve 3 and rerank those 3",
          ],
          answer: 0,
          explanation:
            "Recall comes from the first stage, precision from the second. Reranking only a handful cannot recover a document the retriever never returned.",
        },
      ],
    },
    {
      id: "li-8",
      title: "Agents over your data",
      minutes: 9,
      md: `A query engine is a tool. Wrap it and an agent decides when to query, which index, and how to combine results.

${py(`from llama_index.core.tools import QueryEngineTool, ToolMetadata
from llama_index.core.agent.workflow import FunctionAgent

tool = QueryEngineTool(
    query_engine=index.as_query_engine(),
    metadata=ToolMetadata(
        name="refund_policy",
        description="Answers questions about the refund policy. Use for refunds and returns.",
    ),
)

agent = FunctionAgent(
    tools=[tool],
    llm=OpenAI(model="gpt-4.1-mini"),
    system_prompt="Answer using the tools. Cite the document you used.",
)

response = await agent.run("Can I refund a digital gift card?")`)}
### FunctionAgent vs AgentWorkflow

- **\`FunctionAgent\`** — one agent using the provider's native tool calling. The default choice.
- **\`AgentWorkflow\`** — multiple agents, each with its own tools/prompt, handing off to each other. \`ReActAgent\` is the prompting-based alternative for models without tool calling.

${py(`from llama_index.core.agent.workflow import AgentWorkflow

workflow = AgentWorkflow(agents=[billing, technical], root_agent=billing.name)
response = await workflow.run("My invoice is wrong and the API 500s")`)}
Agents are async here: \`await agent.run(...)\` inside \`asyncio.run\`.

### When an agent beats a query engine

| Use the query engine | Use an agent |
|---|---|
| one corpus, one question | several sources, unknown order |
| latency matters | accuracy matters more |
| you want determinism | the model should choose |

An agent adds a model call to decide, plus one per tool use. For a single FAQ corpus that is pure overhead.

**Constraints:** bound the loop (max tool calls), log every tool call with its arguments, and require approval for tools that write. Same rules as any agent framework — the framework does not enforce them for you.`,
      exercises: [
        {
          type: "mcq",
          prompt: "When do you want an agent instead of `index.as_query_engine()`?",
          options: [
            "When the model must choose among multiple sources or tools and the sequence is not known in advance",
            "Whenever the corpus is larger than 100 documents",
            "Always — agents are strictly better",
          ],
          answer: 0,
          explanation:
            "An agent buys flexibility at the cost of extra calls and non-determinism. With one corpus and a fixed flow, the query engine is faster and cheaper.",
        },
      ],
    },
    {
      id: "li-9",
      title: "Evaluation, updates and shipping",
      minutes: 10,
      md: `### Evaluate retrieval and generation separately

${py(`from llama_index.core.evaluation import FaithfulnessEvaluator, RelevancyEvaluator

faith = FaithfulnessEvaluator(llm=judge)
relevancy = RelevancyEvaluator(llm=judge)

response = engine.query("What is the refund window?")
print(faith.evaluate_response(response=response).passing)
print(relevancy.evaluate_response(query="...", response=response).passing)`)}
- **Faithfulness** — is every claim supported by the retrieved context? Catches hallucination.
- **Relevancy** — does the answer address the question? Catches off-target retrieval.
- **Retrieval hit rate / MRR** on a labelled set — did the right chunk come back at all?

Run them over a dataset of real questions in CI. An LLM judge is noisy and costs money; it is still the only scalable way to catch regressions, so pin the judge model and keep the set small and stable.

### Updating an index without a rebuild

${py(`index.delete_ref_doc("policy.pdf", delete_from_docstore=True)
# parse, run the pipeline, insert the new nodes
index.insert_nodes(pipeline.run(documents=[new_doc]))`)}
Track document hashes so a nightly job only re-processes files that changed. Deleting by \`ref_doc_id\` removes every chunk of that document — including ones a naive update would leave orphaned as stale answers.

### Production checklist

- **Persistence and backup** for the store and the docstore; the index is derived data, but rebuilding is expensive.
- **Concurrency** — ingestion and querying contend for the same store; run ingestion as a job, not inside request handlers.
- **Observability** — trace each query: rewritten question, retrieved node ids and scores, tokens, latency per stage. LangSmith or any callback handler.
- **Cost** — embedding per chunk (once), LLM per query, judges per evaluation. Cap \`similarity_top_k\`; retrieve 30 and stuff 5, do not stuff 30.
- **Access control** — filters derived from the authenticated user, never from a request parameter.
- **Versioning** — log the index version and prompt with each answer; "the answer changed" needs a diff, not a guess.`,
      exercises: [
        {
          type: "mcq",
          prompt: "A document is replaced with an edited version. What is the correct update?",
          options: [
            "Delete all chunks by `ref_doc_id`, then insert the newly parsed chunks",
            "Insert the new document; old chunks are overwritten automatically",
            "Rebuild the entire index from scratch every time",
          ],
          answer: 0,
          explanation:
            "Without deleting by ref_doc_id the old chunks remain and can be retrieved, so the system answers from both versions. Targeted delete + insert is the incremental path.",
        },
      ],
    },
  ],
};
