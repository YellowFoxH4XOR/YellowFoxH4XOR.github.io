---
title: "Designing an AI Developer Platform for 200+ Engineers"
date: "2026-12-16"
excerpt: "A vendor-neutral design discussion for a few hundred engineers: model gateway, governed tool access, agent workspaces, and telemetry tied to evals."
tags: ["ai", "llm", "agents", "mcp", "architecture", "platform-engineering"]
---

> **Scope.** This is a design discussion built from public documentation, research and general
> engineering practice. It does not describe any employer's systems, vendors, policies or usage
> numbers, and nothing in it should be read as endorsed by, or speaking for, an employer. "A few
> hundred engineers" is a sizing assumption chosen so the trade-offs have a realistic scale.
> Product names appear only as examples of public documentation.

Once a few hundred engineers want to use AI coding agents, the default outcome is that everyone
adopts their own: a personal API key here, a locally installed tool server there, a different
model per team, and nobody able to answer "what is this costing us?" or "did it help?" The
interesting design question isn't which agent is best. It's **what shared infrastructure makes
many agents safe, affordable and measurable** without becoming a bottleneck.

Here is the design I'd start from, and the reasoning.

## Why build anything at all

Two pieces of public evidence argue for restraint and for measurement.

DORA's 2025 research on AI-assisted software development reports that AI's primary role is as
an **amplifier**, magnifying an organization's existing strengths and weaknesses, and that the
greatest returns come "not from the tools themselves" but from the underlying organizational
system ([DORA 2025 report](https://dora.dev/research/2025/dora-report/)). A platform can't fix a
slow review process, but it can make a good one faster, and it can make a bad one worse.

And METR's randomized trial found that 16 experienced open-source developers took **19% longer**
on tasks where early-2025 AI tools were allowed
([METR, July 2025](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/)).
That's a small study of a specific setting, and METR says it's a snapshot (it has since published
newer data on late-2025 tools). The lesson for platform design isn't "AI is slow". It's that
**perceived and measured productivity can diverge**, so a platform should ship with measurement,
not just access.

The framing I'd borrow from Team Topologies is the
[thinnest viable platform](https://teamtopologies.com/key-concepts): just enough capability to
make the teams using it faster, without creating dependencies they must manage. Everything below
is an attempt to stay that thin.

## A sizing exercise (illustrative numbers)

Capacity assumptions drive architecture, so make them explicit, then replace them with real
telemetry as soon as you have any. These numbers are invented for the exercise:

- 250 engineers; 40% have an agent session active in a peak hour, so **100 sessions**.
- An agent loop makes one model call roughly every 20 seconds, so **5 requests per second**,
  or 300 per minute.
- Each call carries about 30,000 input tokens of instructions, tool definitions, files and
  history, so about **9 million input tokens per minute** before any caching.

Two conclusions follow, and neither depends on the exact figures.

**Provider limits become a shared resource.** Model APIs meter requests and tokens per minute.
Anthropic's documentation, for one, describes limits in requests per minute and input and output
tokens per minute, with 429 responses and a `retry-after` header when you exceed them
([rate limits](https://platform.claude.com/docs/en/api/rate-limits)). If 250 people each hold a
personal key, each hits their own ceiling at their own time; a central quota can be shaped.

**Cache hit rate is a capacity feature.** The same documentation says the default input-token
limits count only *uncached* input tokens: tokens read from a prompt cache don't count toward
them. Prompt caching also has its own, lower pricing for cache hits
([prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)).
Cached prefixes are covered in order — tools, then system prompt, then messages. That has a design
consequence: **the platform must not mutate the front of the prompt per request**. A gateway
that injects a timestamp, a user name or a reordered tool list into the system prompt quietly
destroys cache hits for everyone. It's the platform-scale version of what I wrote about in
[context engineering](/blog/context-engineering): what sits in the window, and in what order, is
a design decision.

## Four planes and what each one owns

```text
 engineers ──▶ agent workspaces (laptop or sandbox)
                  │         │
        model calls         tool calls
                  ▼         ▼
            model gateway   tool plane (MCP servers, registry)
                  │         │
                  └────┬────┘
                       ▼
        identity + policy  ·  telemetry + evals (cross-cutting)
```

| Plane | Owns | First version | Defer |
| --- | --- | --- | --- |
| Model gateway | One endpoint, per-user attribution, budgets, rate limits, fallback | Pass-through with keys and spend tracking | Fancy routing, prompt rewriting |
| Tool plane | Which tools agents can reach, and with whose authority | A short registry of vetted servers | A marketplace for anything |
| Agent workspace | Where agents run, what they can touch | Sensible defaults plus layered settings | A custom agent framework |
| Telemetry and evals | Who used what, cost, outcomes, regressions | Standard spans plus a small golden set | A dashboard for every metric |

### Model gateway: thin, attributable, fail-aware

A gateway gives engineers one OpenAI-compatible endpoint and gives the platform one place to
attribute and bound usage. Open-source gateways show the feature set that matters: LiteLLM's
documentation, for example, describes one endpoint for many providers, a **virtual key per
user, team or project with its own models, budgets and rate limits**, and spend tracking per
request ([LiteLLM docs](https://docs.litellm.ai/docs/simple_proxy)). I'm not recommending a
product; I'm pointing at the shape.

Design choices worth deciding on purpose:

- **Attribution on every call.** Identity from your existing SSO, mapped to a key or header the
  gateway records. This is a one-way door: retrofitting attribution later means asking everyone to
  change their setup.
- **Budgets as circuit breakers, not just reports.** A runaway agent loop is a cost incident at
  machine speed. Per-key budgets and a maximum iteration count turn it into a failed run.
- **Say what happens when the gateway is down.** Fail closed (nothing works, nothing leaks) or
  open (fall back to something)? Either is defensible. Choosing by accident isn't.
- **Keep it thin.** Every transformation the gateway makes is latency, a bug surface, and a
  potential cache-buster. Route and meter; don't rewrite.

### Tool plane: MCP, with a trust model

Tools are where an agent stops talking and starts doing, so this is where governance matters
most. The [Model Context Protocol](https://modelcontextprotocol.io/specification/latest/basic/transports)
defines two standard transports, stdio (a client-launched subprocess) and Streamable HTTP, and
an [authorization model](https://modelcontextprotocol.io/specification/latest/basic/authorization)
built on OAuth 2.1 where a protected MCP server acts as an OAuth resource server. Four design
rules follow from the spec and its security guidance:

1. **Prefer remote servers that you operate for shared tools, and treat local ones as code
   execution.** The spec's security best-practices page has a section on local MCP server
   compromise: a malicious startup command in a client configuration, a malicious payload inside
   a server, or an insecure local server reached through DNS rebinding. A platform can offer an
   approved distribution channel for the few local servers it supports.
2. **Never pass tokens through.** The same page calls "token passthrough" an anti-pattern: a
   server that accepts tokens not issued *to it* and forwards them downstream breaks the
   audience boundary. Each server validates tokens meant for it and uses its own credentials
   downstream.
3. **Keep the tool surface small and non-open-ended.** OWASP's guidance on excessive agency says
   to minimise the extensions an agent can call, minimise each one's functionality, and avoid
   open-ended extensions such as "run a shell command" or "fetch a URL" in favour of granular ones
   ([LLM06:2025](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/)). Anthropic's
   [guide to writing tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents)
   makes the same point from the quality side: choose the right tools to implement, and return
   meaningful, token-efficient results. I go deeper in
   [MCP in practice](/blog/mcp-in-practice).
4. **Classify tools by blast radius.** Read-only, reversible write, and irreversible or
   externally visible write need different defaults. The last class gets a human approval step
   that the platform enforces, not a sentence in a prompt.

One more rule deserves its own mention because it survives all the others. Simon Willison's
["lethal trifecta"](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/) is the
combination of access to private data, exposure to untrusted content, and the ability to
communicate externally. An agent with all three can be steered into exfiltrating data, and
OWASP lists prompt injection as its first risk, noting that injected content doesn't have to be
visible to a human ([LLM01:2025](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)).
Platform-level policy can't make a model robust to injection. It *can* refuse to give any single
workspace all three capabilities at once.

### Agent workspace: defaults over rules

Where agents run matters as much as what they can call. Two options, both legitimate: on the
developer's machine, or in an ephemeral remote sandbox. Remote sandboxes make it easier to
control the network, filesystem and credentials, at the cost of setup and latency. Whichever you
pick:

- **Use the tool's own policy layering.** Claude Code, for example, documents user, shared
  project, project-local and organization-managed settings, and permission rules to allow, ask or
  deny actions ([settings](https://code.claude.com/docs/en/settings)). A platform should deliver
  org-level defaults through a mechanism like that instead of building around it.
- **Keep secrets out of the workspace.** Agents get short-lived, narrowly scoped credentials
  brokered by something else, never a long-lived token in an environment file.
- **Match autonomy to the task.** Anthropic's [building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
  distinguishes *workflows* (LLMs and tools orchestrated through predefined code paths) from
  *agents* (the model directs its own process) and recommends the simplest solution that works.
  For well-defined chores like dependency bumps or test generation, a workflow with a small
  tool set is easier to bound, evaluate and cost than a free-roaming agent. This is the same
  instinct as [letting the model interpret and code decide](/blog/deterministic-ai).

### Telemetry and evals: standard spans, content off by default

If the platform can't answer "who, which model, how many tokens, which tools, did it work", it
can't be improved or defended. Don't invent a schema. OpenTelemetry's GenAI semantic conventions
cover inference calls, tool execution, agent invocation, evaluation and MCP, and they're
currently at **Development** stability, so expect change and isolate your use of them
([repository](https://github.com/open-telemetry/semantic-conventions-genai)).

The part I'd copy verbatim is the privacy default. The conventions say model instructions, user
messages and outputs are considered sensitive, that instrumentations should **not capture them by
default**, and that in production you should consider storing content externally and recording
only references on the spans, so it can sit behind different access controls
([capturing content](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/README.md)).
For a platform whose users are engineers working on proprietary code, "metadata by default, content
by exception" is the right stance.

Telemetry tells you what happened; evals tell you whether it was good. The loop I'd close is the
one in [evals as CI](/blog/evals-as-ci): a small golden set of real task types, run against
every gateway-visible model or prompt change, with thresholds that block regressions. The
platform's own components deserve evals too: does the tool description still lead the model to
the right tool after a change?

## Metrics that don't lie to you

Adoption numbers (active users, accepted suggestions) show that people *used* it. They don't show
it *helped*. Pair them with the delivery measures DORA uses, throughput and instability (for
example lead time, change failure rate and deployment rework rate)
([DORA metrics](https://dora.dev/guides/dora-metrics/)), and with team-level surveys. Watch the
instability side in particular: an assistant that speeds up code production while increasing
rework has not made delivery faster. METR's result is the reason to run a measured pilot first and
resist generalising from anecdotes, including favourable ones.

## What I'd leave out of version one

- **Hosting your own models.** Revisit when gateway data shows a workload where it pays off.
- **A proprietary agent framework.** The agents will keep changing; the gateway, identity and tool
  contracts are what last.
- **Prompt rewriting in the gateway.** It breaks cache hits and hides behaviour.
- **A tool marketplace.** Start with five vetted servers; add on demand with a review path.
- **Dashboards before questions.** Collect spans from day one; build views when someone asks
  something specific.

## Failure modes to design for up front

- **A provider changes or retires a model.** Pin versions in config, route through the gateway,
  and keep the eval set ready to compare.
- **A tool server leaks a token or accepts one it shouldn't.** Audience validation, short-lived
  credentials and per-server audit logs limit the blast radius.
- **Costs spike.** Budgets, iteration limits and per-team attribution make it a conversation about
  one workload rather than a surprise invoice.
- **Nobody trusts the numbers.** Publish how metrics are computed and what they exclude.

## Takeaways

- Build the shared parts that make many agents *safe, affordable and measurable*; leave the
  choice of agent to teams.
- Identity attribution, wire format and telemetry schema are one-way doors. Models and agent UIs
  are two-way doors.
- Treat tool access as the primary security surface: small tools, audience-bound tokens,
  blast-radius classes, and never all three of the lethal trifecta in one workspace.
- Keep prompts prefix-stable so the cache works for everyone.
- Ship measurement with the platform, because the research says intuition isn't enough.

If you want the pieces in more depth, the related posts here are
[MCP in practice](/blog/mcp-in-practice),
[evals as CI](/blog/evals-as-ci) and
[how I split work between two coding agents](/blog/ai-coding-agents-workflow).
