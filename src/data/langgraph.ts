// LangGraph track: state machines for agents, persistence, human review.
import type { SectionSeed } from "./course-types";

const py = (code: string) => "```python\n" + code + "\n```";
const sh = (code: string) => "```bash\n" + code + "\n```";

export const LANGGRAPH_CORE: SectionSeed = {
  id: "langgraph-core",
  title: "LangGraph core",
  lessons: [
    {
      id: "lg-1",
      title: "Why a graph instead of a chain",
      minutes: 8,
      md: `A chain runs steps forward. Real agents **loop, branch and pause**. LangGraph makes that explicit: you declare state, nodes and edges, and the runtime executes them.

${sh(`pip install langgraph`)}
${py(`from langgraph.graph import StateGraph, START, END
from typing import TypedDict

class State(TypedDict):
    question: str
    answer: str

def draft(state: State) -> dict:
    return {"answer": f"draft for: {state['question']}"}

builder = StateGraph(State)
builder.add_node("draft", draft)
builder.add_edge(START, "draft")
builder.add_edge("draft", END)

graph = builder.compile()
print(graph.invoke({"question": "what is RAG", "answer": ""}))`)}
Four objects and one idea:

| Piece | Meaning |
|---|---|
| **state** | a typed dict shared by every node |
| **node** | a function \`state -> partial update\` |
| **edge** | what runs next (fixed or conditional) |
| **compile** | validate, attach runtime options, get an invocable graph |

### What the graph buys you

- **Loops with an exit condition** — the agent pattern, without recursion in your own code.
- **Durability** — checkpoint each step and resume after a crash or a human delay.
- **Inspectability** — every transition is a node name you can log, trace and test.
- **Pause points** — stop before a dangerous tool and wait for approval.

**When not to use it:** a single prompt, or a fixed pipeline with no branching. Use a chain. A graph adds state and edges you then have to maintain.

LangChain's \`create_agent\` *is* a compiled graph; knowing the layer underneath is how you debug it.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What does compiling a graph do?",
          options: [
            "Validates the structure and returns an invocable object with runtime options like checkpointers attached",
            "Converts Python nodes into JavaScript",
            "Calls every node once to warm it up",
          ],
          answer: 0,
          explanation:
            "`compile()` checks the graph (e.g. unreachable nodes) and produces the runnable you invoke or stream. Nothing executes at compile time.",
        },
      ],
    },
    {
      id: "lg-2",
      title: "State and reducers: what actually merges",
      minutes: 9,
      md: `A node returns a **partial update**, not the whole state. LangGraph merges it into the current state using each key's **reducer**. The default reducer overwrites.

${py(`from typing import Annotated, TypedDict
from langgraph.graph.message import add_messages

class State(TypedDict):
    topic: str                                  # overwrite
    messages: Annotated[list, add_messages]     # append + merge by id

def first(state: State) -> dict:
    return {"topic": "rag", "messages": [("user", "hi")]}

def second(state: State) -> dict:
    return {"messages": [("assistant", "hello")]}`)}
After both nodes, \`messages\` holds **both** pairs. Without \`add_messages\` the second node would replace the list and silently lose history.

### Why \`add_messages\` is special

It does three things a plain \`+\` cannot:

- appends new messages;
- **updates** a message with an existing id (so an edit or a streamed completion replaces rather than duplicates);
- converts dicts/tuples into message objects.

### Writing your own reducer

${py(`def merge_dicts(left: dict, right: dict) -> dict:
    return {**left, **right}

class State(TypedDict):
    results: Annotated[dict, merge_dicts]
    steps: Annotated[int, lambda a, b: a + b]`)}
Useful for parallel branches that each contribute to one map, or a counter of tool calls.

**Constraint:** reducers must be pure and order-independent if nodes can run in parallel. A reducer that mutates its input causes bugs that appear only under concurrency.

Keep state **small and serialisable**. Every checkpoint writes the whole state; putting a database connection or a 5 MB PDF in it makes persistence slow and, with \`PostgresSaver\`, possibly broken.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Two nodes each return `{\"messages\": [new_message]}`. What makes both survive in `state[\"messages\"]`?",
          options: [
            "Declaring the key as `Annotated[list, add_messages]` so updates are appended instead of overwritten",
            "Naming the key `messages` — that name is special",
            "Returning the full message list from each node",
          ],
          answer: 0,
          explanation:
            "The reducer on the annotated key decides how updates combine. Without it, the default overwrite keeps only the last node's list.",
        },
      ],
    },
    {
      id: "lg-3",
      title: "Conditional edges, loops and Command",
      minutes: 10,
      md: `A router is a function of state that returns the **name of the next node**:

${py(`from langgraph.graph import StateGraph, START, END

def should_continue(state: State) -> str:
    last = state["messages"][-1]
    return "tools" if getattr(last, "tool_calls", None) else END

builder = StateGraph(State)
builder.add_node("agent", call_model)
builder.add_node("tools", run_tools)
builder.add_edge(START, "agent")
builder.add_conditional_edges("agent", should_continue, ["tools", END])
builder.add_edge("tools", "agent")          # the loop back
graph = builder.compile()`)}
\`tools → agent\` is the loop. \`should_continue\` is the exit. This is exactly the shape \`create_agent\` compiles for you.

### Routing with a map

Passing a dict makes the return values explicit and self-documenting:

${py(`builder.add_conditional_edges(
    "classify",
    lambda s: s["intent"],
    {"billing": "billing_agent", "tech": "tech_agent", "other": "fallback"},
)`)}
### Edges that carry an update: \`Command\`

${py(`from langgraph.types import Command

def triage(state: State) -> Command:
    if "refund" in state["question"]:
        return Command(goto="refund_flow", update={"priority": "high"})
    return Command(goto="answer")`)}
\`Command\` combines "go here" with "and update state" in one return — handy in multi-agent handoffs, where the handoff message *is* state.

### Loop safety

A graph that loops needs a bound. LangGraph enforces \`recursion_limit\` (default 25 super-steps) and raises \`GraphRecursionError\`. Handle it: return a partial answer plus "I could not finish" rather than a stack trace. Counting attempts in state and routing to \`END\` is clearer for users than a limit exception.

**Design rule:** every loop needs a **monotonic** reason to stop — a counter, a decreasing budget, a condition on the output. "The model will eventually stop" is not a reason.`,
      exercises: [
        {
          type: "mcq",
          prompt: "In the agent graph above, which edge makes the loop?",
          options: [
            "`tools → agent`",
            "`START → agent`",
            "`agent → tools`, because conditional edges loop by default",
          ],
          answer: 0,
          explanation:
            "The tool node feeds results back to the model node, which decides again. The conditional edge only chooses the exit.",
        },
      ],
    },
    {
      id: "lg-4",
      title: "Persistence: checkpointers, threads, time travel",
      minutes: 10,
      md: `A checkpointer writes the state after every step, keyed by \`thread_id\`.

${py(`from langgraph.checkpoint.memory import InMemorySaver
from langgraph.checkpoint.postgres import PostgresSaver

with PostgresSaver.from_conn_string(DB_URL) as saver:
    saver.setup()                      # creates its tables once
    graph = builder.compile(checkpointer=saver)`)}
${py(`config = {"configurable": {"thread_id": "user-42"}}
graph.invoke({"messages": [("user", "my order is late")]}, config)
graph.invoke({"messages": [("user", "where is it?")]}, config)   # same thread: history is there`)}
\`InMemorySaver\` is for tests; \`PostgresSaver\`/\`SqliteSaver\` for anything that must survive a restart.

### What persistence gives you

- **Conversation memory** — resuming a thread continues with its full state.
- **Crash recovery** — the run resumes from the last completed step, not from the beginning.
- **Time travel** — \`graph.get_state_history(config)\` lists checkpoints; you can replay a thread from an earlier one to debug "why did it do that?".
- **Human-in-the-loop** — pausing is only possible if state is durable.
- **Audit** — the sequence of states is the audit log.

### Two different kinds of memory

| | Checkpointer | Store |
|---|---|---|
| Scope | one thread | across threads, per user |
| Holds | full graph state | facts, preferences, documents |
| API | \`compile(checkpointer=...)\` | \`BaseStore\`, \`put\`/\`search\` |

A checkpointer accumulates; a store remembers. Chat history belongs in the checkpointer; "this user prefers metric units" belongs in the store — or you re-learn it every conversation.

### Tuning and hygiene

- \`graph.update_state(config, values)\` edits a thread's state (a correction, a manual reset).
- Trim or summarise long histories: the state is re-sent to the model each step, so an untrimmed thread is a growing bill.
- \`thread_id\` must be scoped to the user. A guessable thread id is an authorization bug, not a naming detail.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What is the difference between a checkpointer and a store?",
          options: [
            "A checkpointer saves graph state per thread; a store saves long-term data across threads",
            "They are the same thing with different names",
            "A checkpointer is for Postgres, a store is for Redis",
          ],
          answer: 0,
          explanation:
            "Checkpointers give durability and resume within a thread. Stores hold facts that outlive any single conversation.",
        },
      ],
    },
    {
      id: "lg-5",
      title: "Human in the loop with interrupt",
      minutes: 9,
      md: `\`interrupt()\` pauses the graph and hands a value to your UI. The run **stops there**; nothing after it executes until you resume.

${py(`from langgraph.types import interrupt, Command

def approve_refund(state: State) -> dict:
    decision = interrupt({
        "action": "refund",
        "amount_cents": state["amount_cents"],
        "order_id": state["order_id"],
    })
    if decision.get("approved"):
        return {"status": "approved"}
    return {"status": "rejected", "reason": decision.get("reason")}`)}
${py(`config = {"configurable": {"thread_id": "t-1"}}
out = graph.invoke({"order_id": "ORD-1042", "amount_cents": 4200}, config)
print(out["__interrupt__"])          # shown to a human

# later, from another request:
graph.invoke(Command(resume={"approved": True}), config)`)}
### Properties that matter

- **Resume re-executes the node from the top.** Everything before \`interrupt()\` in that node runs again. Keep that part side-effect free, or make the side effect idempotent.
- **State is durable**, so the pause can last minutes or days.
- **The payload is data** — the UI decides how to render and what to send back.
- You can also pause **before** a node with \`interrupt_before=["tools"]\` at compile time, which needs no code in the node.

### What deserves a pause

| Pause | Why |
|---|---|
| Money movement | irreversible, regulated |
| Sending external email | cannot be unsent |
| Deleting records | irreversible |
| Answering with low confidence | cheap to check, expensive to be wrong |

**Pattern:** the model proposes, the graph pauses, a human (or a policy service) decides, the graph continues. The decision is recorded in the checkpoint, so "who approved this" has an answer.

**Anti-pattern:** an interrupt for everything. If every step needs approval the agent saves no time; reserve it for the irreversible and the expensive.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Before `interrupt()` in a node, you increment a counter in a database. What happens on resume?",
          options: [
            "The node re-runs from the top, so the counter increments again — the side effect must be idempotent or moved after the interrupt",
            "The counter is restored from the checkpoint automatically",
            "The node resumes from the interrupt line, so nothing repeats",
          ],
          answer: 0,
          explanation:
            "Resume replays the node. LangGraph does not snapshot local Python variables; it replays the function so state stays consistent. Side effects before the pause must be safe to repeat.",
        },
      ],
    },
  ],
};

export const LANGGRAPH_PRO: SectionSeed = {
  id: "langgraph-pro",
  title: "Graphs in production",
  lessons: [
    {
      id: "lg-6",
      title: "Streaming: showing work while it happens",
      minutes: 8,
      md: `A graph can stream at three levels, and they answer different questions:

${py(`for mode, chunk in graph.stream(inputs, config, stream_mode=["updates", "messages"]):
    print(mode, chunk)`)}
| Mode | Emits | Use for |
|---|---|---|
| \`values\` | full state after each step | debugging, small states |
| \`updates\` | just the node's output | progress UI ("searched docs…") |
| \`messages\` | token chunks from inside nodes | chat output |
| \`custom\` | whatever you emit with \`get_stream_writer()\` | tool progress, percentages |

\`astream_events\`/\`stream_events\` gives a structured event stream (start/end per runnable) — what you want when the frontend shows a timeline of steps rather than text.

${py(`from langgraph.config import get_stream_writer

def search(state: State) -> dict:
    writer = get_stream_writer()
    writer({"status": "searching", "query": state["question"]})
    ...
`)}
### Rules

- **Stream the last mile.** Tokens matter in chat; a long tool call should stream status, not silence.
- **Do not stream partial structured output** to consumers who need valid JSON — assemble, validate, then emit.
- **Cancellation is a feature.** When a user closes the tab, stop the run; the checkpointer keeps the state so a resume is possible.
- **Backpressure.** Emitting every token over a slow socket is worse than batching a few.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which stream mode gives you token-level text from inside a node?",
          options: ["`messages`", "`updates`", "`values`"],
          answer: 0,
          explanation:
            "`updates` emits node outputs after each step and `values` emits the whole state; only `messages` streams the model's token chunks.",
        },
      ],
    },
    {
      id: "lg-7",
      title: "Subgraphs and multi-agent systems",
      minutes: 10,
      md: `A subgraph is a compiled graph used **as a node**. It is how you keep a graph readable when one branch becomes its own workflow.

${py(`research = research_builder.compile()
writer = writer_builder.compile()

builder = StateGraph(State)
builder.add_node("research", research)
builder.add_node("write", writer)`)}
Two ways to connect them:

- **Shared schema** — the subgraph reads and writes the same keys; state flows straight through.
- **Different schema** — pass a mapping: \`add_node("research", research, input_schema=Query, output_schema=Findings)\`. The parent calls the child with a projection and merges the result.

### Multi-agent patterns

| Pattern | Shape | Good for |
|---|---|---|
| **Supervisor** | a router node decides which agent runs next | distinct skills, one turn-taker |
| **Handoff** | agents pass control with \`Command(goto=..., update=...)\` | support → billing escalation |
| **Hierarchical** | supervisor of supervisors (subgraphs) | large systems, separate teams |
| **Network** | agents can call each other freely | research, but hard to debug |

${py(`def supervisor(state: State) -> Command:
    nxt = "researcher" if needs_sources(state) else "writer"
    return Command(goto=nxt, update={"steps": state["steps"] + 1})`)}
### The honest trade-off

Multi-agent is often **worse** than one agent with good tools. It adds handoffs that lose context, latency per hop, and cost per hop. Reach for it when:

- different agents need **different tools/prompts** that confuse one agent;
- steps must be **separately reviewable** (a human approves research before writing);
- subsystems are owned by different teams.

Otherwise: one agent, a clear system prompt, five good tools. Fewer moving parts is a feature.

**Constraint:** every handoff must pass enough context for the next agent to act. "The supervisor knows, the worker does not" is the classic multi-agent bug.`,
      exercises: [
        {
          type: "mcq",
          prompt: "When is a supervisor/multi-agent design justified?",
          options: [
            "When agents need genuinely different tools/prompts, or steps need separate review or ownership",
            "Whenever the task has more than two steps",
            "Always — it is the recommended production pattern",
          ],
          answer: 0,
          explanation:
            "Handoffs cost context, latency and money. A single agent with well-described tools is usually better until specialisation or review requirements force the split.",
        },
      ],
    },
    {
      id: "lg-8",
      title: "Testing and shipping a graph",
      minutes: 9,
      md: `### Test nodes as functions

A node is \`state -> partial update\`. Test it without a graph:

${py(`def test_router_prefers_tools():
    state = {"messages": [AIMessage("", tool_calls=[{"name": "search", "args": {}, "id": "1"}])]}
    assert should_continue(state) == "tools"`)}
### Test the graph with a fake model

${py(`from langchain_core.language_models.fake_chat_models import FakeMessagesListChatModel

fake = FakeMessagesListChatModel(responses=[
    AIMessage("", tool_calls=[{"name": "search", "args": {"q": "x"}, "id": "1"}]),
    AIMessage("done"),
])
graph = builder.compile(checkpointer=InMemorySaver())
out = graph.invoke({"messages": [("user", "hi")]}, {"configurable": {"thread_id": "t"}})
assert out["messages"][-1].text == "done"`)}
Deterministic tests for routing, interrupts and state merging. Keep one live-model test for the prompt, marked slow — prompt quality is not a unit test.

### Evaluate trajectories, not just answers

For agents the answer can be right for the wrong reasons. Record the sequence of nodes/tools per case and assert on it: "must call \`lookup_order\` before \`refund\`". That is what a grader, or a human, actually cares about.

### Deployment checklist

- **Durable checkpointer** in a database, with \`setup()\` run in a migration.
- **Bounded loops** — \`recursion_limit\`, step counters, token budgets per thread.
- **Timeouts and retries** around model and tool calls; a hung tool stalls the whole run.
- **Auth on threads** — a thread id is user data.
- **Observability** — LangSmith or OpenTelemetry spans per node, so a slow step is identifiable.
- **Versioning** — pin model names and prompt templates; store a graph version with each thread if you change state shape.
- **Cost ceiling** — alert on tokens per conversation, not per month.

Deploy the compiled graph behind an HTTP API (FastAPI) or on LangGraph's managed runtime. Either way the API surface is thin: \`invoke\`/\`stream\` with a \`thread_id\`, plus a route to resume interrupts.`,
      exercises: [
        {
          type: "build",
          prompt:
            "Make an existing agent graph production-safe: bounded, durable, tested and observable.",
          starterCode: `class State(TypedDict):
    messages: Annotated[list, add_messages]
    steps: int

# TODO: nodes, a bounded router, a durable checkpointer,
# and a handler that scopes the thread id to the user.
`,
          requirements: [
            "A checkpointer backed by Postgres with setup run as a migration, and thread ids scoped to the authenticated user",
            "An explicit step/token budget that routes to a graceful END instead of raising on recursion",
            "Node-level unit tests with a fake model covering routing, the tool loop and the interrupt resume path",
            "Traces (LangSmith or OTel) showing each node, and cost logged per conversation",
          ],
          hints: [
            "Count attempts in state and route to a `give_up` node when the budget is spent.",
            "`interrupt` resume is a `Command(resume=...)` invoked with the same `thread_id`.",
            "Assert on the trajectory (node/tool order), not only the final text.",
          ],
          solution: `class State(TypedDict):
    messages: Annotated[list, add_messages]
    steps: int

def budget_left(state: State) -> str:
    if state["steps"] >= MAX_STEPS:
        return "give_up"          # graceful exit, not an exception
    return should_continue(state)

builder = StateGraph(State)
builder.add_node("agent", call_model)
builder.add_node("tools", run_tools)
builder.add_node("give_up", explain_limit)
builder.add_edge(START, "agent")
builder.add_conditional_edges("agent", budget_left, ["tools", "give_up", END])
builder.add_edge("tools", "agent")

graph = builder.compile(checkpointer=saver)   # PostgresSaver.setup() in migrations

def handle(user_id: str, thread_id: str, message: str):
    config = {"configurable": {"thread_id": f"{user_id}:{thread_id}"}}
    return graph.invoke({"messages": [("user", message)], "steps": 0}, config)
`,
        },
      ],
    },
  ],
};
