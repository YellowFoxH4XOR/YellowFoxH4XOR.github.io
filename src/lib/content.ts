// Static content for the resume + bookshelf pages. Kept as data so the pages
// stay presentational. Resume content follows the December 2026 resume and is
// newer than the downloadable akshat_katiyar_resume.pdf.

export const summary =
  "Backend and platform engineer with 7+ years, mostly in Python and Go. Most of that has been the path other engineers ship through: a developer workspace and self-service deploy platform used by 200+ engineers at CBA, the Kubernetes and Terraform underneath it, and the Grafana Cloud stack that tells us when it breaks. I stay with these systems past launch, so adoption matters to me as much as the design.";

export type JobSection = {
  heading?: string;
  /** Scale and setting, shown before the points. */
  context?: string;
  points: string[];
  stack?: string;
};

export type Job = {
  title: string;
  company: string;
  location: string;
  period: string;
  team?: string;
  intro: string;
  /** One result from the sections below, in plain words, for the homepage. */
  result: string;
  sections: JobSection[];
};

export const experience: Job[] = [
  {
    title: "Senior Software Engineer",
    company: "Commonwealth Bank of Australia (CBA India)",
    location: "Bengaluru",
    period: "May 2023 \u2013 Present",
    intro:
      "Own the internal developer platform that 200+ engineers work in, along with the telemetry and observability behind it. Backend work is Python and Go, with Rust where the data volume made it worth it.",
    result: "Own the developer platform and the telemetry behind it. Also work on workflow security and AI model hosting.",
    sections: [
      {
        heading: "Internal developer platform and AI tooling",
        points: [
          "Built an Electron-based AI developer workspace that unifies Claude Code, Codex and Pi behind shared task routing and automated pull-request review. 200+ engineers use it, and it has 140 internal GitHub stars.",
          "Built a self-service deployment platform on Ping OIDC and Vault-managed secrets, with Terraform, Ansible, GitHub Actions and Artifactory doing the work.",
          "Wrote the Node.js/LiteLLM compatibility gateway that normalizes coding-agent payloads for AWS Bedrock through the bank\u2019s LLM gateway, so a provider API change lands in one service instead of every engineer\u2019s client.",
          "Built a stateful LangGraph agent that runs multi-step troubleshooting.",
          "Wrote the F5 FastMCP server with four tools (read, write, search, validate), so engineers can inspect, change and verify load-balancer configuration without leaving the coding-agent workflow.",
          "Set up Langfuse and HoneyHive tracing and evals for agent and LLM behavior, with adoption, quality and cost tracked next to platform DORA metrics.",
          "Built Python and Go services for F5 operations: self-service views, Airflow-orchestrated automation, safety checks before and after deployment, and asynchronous PostgreSQL replication across two data centers.",
        ],
      },
      {
        heading: "Network observability and telemetry",
        context:
          "Telemetry platform across 3 EKS clusters (dev, staging, prod): 5 Alloy deployments (3 replicas each, autoscaling 1\u20135) and 6 trap receivers per environment, with 60+ repos maintained by about 10 core engineers.",
        points: [
          "Led the move from self-hosted Grafana and Mimir to Grafana Cloud across dev, staging and prod, one environment at a time so existing dashboard links kept working. Configuration lives in Terraform.",
          "Rewrote the network telemetry ingest pipeline in Rust, writing straight to ClickHouse. The 45-pod collector fleet (114 cores, 304 GiB) became one service, which freed about 40 cores and 285 GiB and removed the silent data drops the old pipeline hid.",
          "Carries over 1M NetFlow rows/s from about 3,900 device IPs in prod, with about 540k rows/s landing in ClickHouse (3 shards \u00d7 2 replicas, about 3.4 TiB disk): terabytes a day across about 45 tenant teams.",
        ],
        stack:
          "Kubernetes (AWS EKS), Argo CD, Helm, Grafana Cloud, Mimir, Prometheus/PromQL, Grafana Alloy, Alertmanager, ClickHouse, Rust, Python (FastAPI, Pydantic), Terraform, GitHub Actions",
      },
      {
        heading: "Temporal durable workflow orchestration",
        context:
          "180+ namespaces (35+ production, 145+ non-production), 750+ developers, 99.99% availability, and 462M workflow actions over five months at about $34 per million actions. Approved for highly protected data.",
        points: [
          "Built the payload encryption service, a Go Envoy ext_proc gRPC server that encrypts every workflow payload with AES-256-GCM under bank-held keys before it leaves the bank. That control is what made Temporal Cloud approvable for highly protected data. It streams request and response bodies and updates without an Envoy restart.",
          "Built API key rotation on Vault: workers fetch keys at runtime and workflows rotate them, so no static secrets sit in 100+ namespaces.",
        ],
      },
      {
        heading: "AI Factory: on-premise LLM inference platform",
        context:
          "168 NVIDIA GPUs across 21 servers, about 30 TB of NVMe model cache per inference server, models up to about 1.1T parameters and 1M context, and about 15 CAIO teams as consumers. Proof of concept today, with production sign-off targeted for March 2027.",
        points: [
          "Co-developed the GPU Kubernetes platform for highly protected inference on OpenStack: production and non-production clusters on Argo CD GitOps, the NVIDIA GPU Operator baked into the host image, GPU access under Calico default-deny with Security-owned egress allowlists, Vault secrets and Venafi certificates.",
          "Built the serving proof of concept for the bank\u2019s AI coding tools: gpt-oss-120b on vLLM behind a three-replica vllm-router, an Istio gateway with TLS, and a playground UI. Designed the move to NVIDIA Dynamo for per-model autoscaling, tensor parallelism, health probes, rollback and GPU out-of-memory recovery, and benchmarked it with NVIDIA AIPerf at worker, router and gateway.",
          "Exposed one OpenAI-compatible API for every model, picked per request so new models need no new API, reachable only through the bank\u2019s Portkey gateway, which enforces auth, budgets and allow-lists. Added per-tenant prefix-cache separation and metrics for time to first token, queue depth and KV-cache utilization.",
        ],
      },
    ],
  },
  {
    title: "Software Engineer III",
    company: "AppDynamics (Cisco)",
    location: "Bengaluru",
    period: "Nov 2022 \u2013 May 2023",
    intro:
      "Built agent lifecycle automation for the Python agent fleet across 1,000+ customer VMs, and worked on the Java core poller and Python telemetry collection behind Full Stack Observability.",
    result: "Cut deployment time by more than half across 1,000+ customer virtual machines.",
    sections: [
      {
        points: [
          "Built the ZeroMQ channel that carries agent telemetry into the wider monitoring pipeline.",
          "Contributed OpenTelemetry instrumentation to the Python Dynamic Language Agent.",
          "Wrote the Ansible role that installs, upgrades, rolls back and removes the Python agent across 1,000+ customer VMs, cloud and on-premise. Deployment time dropped by more than half.",
          "Worked on the core poller, the Java component on the Controller side that polls agents over the agent-to-Controller connection and pulls their metrics in.",
        ],
      },
    ],
  },
  {
    title: "Senior Software Engineer",
    company: "Societe Generale Solution Center",
    location: "Bengaluru",
    period: "Jan 2019 \u2013 Nov 2022",
    team: "Promoted from Intern (Jan 2019) to Software Engineer (Apr 2019) to Senior Software Engineer (Jul 2022)",
    intro: "Built network-operations tools for fault investigation, DNS automation and configuration management.",
    result: "Automated more than 80% of routine switch configuration tasks and cut manual DNS work by 70%.",
    sections: [
      {
        points: [
          "Built Alert Management, a fault-investigation app that classifies failure types with machine-learning models and shows the network context around the alert alongside it. It shortens mean time to resolution on critical incidents.",
          "Delivered Follow-the-Sun Portal end to end: an Angular front end over Flask REST APIs and PostgreSQL, giving support teams in six regions one ticket-escalation workflow that carries a case and its handoff history between them.",
          "Built Marley Automation: Ansible-backed REST APIs that turn a switch configuration request into a playbook run against Cisco switches. It automated more than 80% of routine configuration tasks, with Jenkins running the changes and Kibana dashboards over the results.",
          "Built HyperDNS to automate Infoblox DNS record creation through the WAPI, which cut manual processing time by 70%.",
          "Built a Standard Change Management tool that runs pre-approved, templated changes on AWX and Ansible to clear Netshot compliance findings on network devices.",
        ],
      },
    ],
  },
];

export type SkillGroup = { label: string; items: string[] };

export const skillGroups: SkillGroup[] = [
  {
    label: "Languages & APIs",
    items: ["Python", "Go", "Rust", "TypeScript/JavaScript", "SQL", "REST", "gRPC"],
  },
  {
    label: "Platform & Delivery",
    items: ["Kubernetes (AWS EKS)", "Helm", "Argo CD", "Terraform", "Docker", "GitHub Actions", "AWS", "Vault", "OIDC", "Ansible/AWX", "Kong", "Envoy", "Temporal"],
  },
  {
    label: "Observability",
    items: ["OpenTelemetry", "Prometheus/PromQL", "Grafana Cloud and self-hosted", "Mimir", "Grafana Alloy", "Alertmanager", "Langfuse"],
  },
  {
    label: "Data & Messaging",
    items: ["PostgreSQL", "ClickHouse", "MongoDB", "Redis", "RabbitMQ", "ZeroMQ"],
  },
  {
    label: "AI & LLM Infrastructure",
    items: ["Model Context Protocol (MCP)", "FastMCP", "LangGraph", "vLLM", "LiteLLM", "Portkey", "AWS Bedrock"],
  },
  {
    label: "AI Coding & Agent Tooling",
    items: ["Claude Code", "OpenAI Codex", "GitHub Copilot", "CodeRabbit", "OpenCode", "Pi"],
  },
];

export type Project = {
  name: string;
  stack: string;
  description: string;
  impact: string;
  url?: string;
  /** Merged pull requests, described by what each one changed. */
  patches?: { label: string; href: string }[];
};

// Open-source contributions and side projects, as listed on the PDF resume.
export const projects: Project[] = [
  {
    name: "vLLM",
    stack: "Python",
    description:
      "Bugfix for multimodal image-size handling in the vLLM inference engine.",
    impact: "Merged upstream.",
    url: "https://github.com/vllm-project/vllm/pull/45057",
  },
  {
    name: "Omnigent",
    stack: "Python, Google IAP",
    description:
      "Agent workspace attachments and Google IAP header authentication.",
    impact: "Merged upstream.",
    patches: [
      { label: "Attach workspace files to coding agents", href: "https://github.com/omnigent-ai/omnigent/pull/1038" },
      { label: "Accept Google IAP identity headers", href: "https://github.com/omnigent-ai/omnigent/pull/954" },
      { label: "Choose the sign-in header", href: "https://github.com/omnigent-ai/omnigent/pull/884" },
    ],
  },
  {
    name: "Deckle",
    stack: "Swift, SwiftUI, AppKit",
    description:
      "Notarized macOS menu-bar app, distributed through a Homebrew tap.",
    impact: "Shipped and notarized.",
    url: "https://kelvanic.com/products/deckle/",
  },
];

export type Education = { kind: "degree" | "certification"; degree: string; school: string; period: string };

export const education: Education[] = [
  {
    degree: "M.Tech, Software Engineering",
    kind: "degree",
    school: "BITS Pilani, Rajasthan",
    period: "Jul 2021 \u2013 Jun 2023",
  },
  {
    degree: "B.E., Computer Science",
    kind: "degree",
    school: "PSG College of Technology, Coimbatore",
    period: "Aug 2014 \u2013 May 2019",
  },
  {
    degree: "AWS Certified Solutions Architect \u2013 Associate",
    kind: "certification",
    school: "Amazon Web Services",
    period: "Credential",
  },
];

// Hosted PDF version of the resume (lives in /public). Empty hides the button.
export const resumePdfUrl = "/akshat_katiyar_resume.pdf";

export type Book = {
  title: string;
  author: string;
  cover: string;
  width: number;
  height: number;
  description: string;
};

export const books: Book[] = [
  {
    title: "Fooled by Randomness",
    author: "Nassim Nicholas Taleb",
    cover: "/images/fooled_by_randomness.jpeg",
    width: 181,
    height: 278,
    description:
      "An examination of the underestimated role of chance in life and the markets, challenging how we think about success and failure.",
  },
  {
    title: "The Psychology of Money",
    author: "Morgan Housel",
    cover: "/images/psychology_of_money.jpeg",
    width: 180,
    height: 279,
    description:
      "Exploring the complex relationship between money and human behavior through 19 short stories about wealth, greed, and happiness.",
  },
  {
    title: "Database Design and Implementation",
    author: "Edward Sciore",
    cover: "/images/database_design_and_implementation.jpeg",
    width: 182,
    height: 277,
    description:
      "A comprehensive guide to database system concepts, architecture, and implementation techniques.",
  },
  {
    title: "Designing Data-Intensive Applications",
    author: "Martin Kleppmann",
    cover: "/images/ddia.png",
    width: 196,
    height: 257,
    description:
      "A deep dive into building scalable, reliable, and maintainable data systems, exploring the principles and practices of modern data architecture.",
  },
  {
    title: "Understanding Distributed Systems",
    author: "Roberto Vitillo",
    cover: "/images/understanding_distributed_systems.jpeg",
    width: 183,
    height: 275,
    description:
      "A practical guide to the fundamental concepts and patterns behind modern distributed systems.",
  },
  {
    title: "Building a Career in Software",
    author: "Daniel Heller",
    cover: "/images/building_a_career_in_software.jpeg",
    width: 182,
    height: 277,
    description:
      "A practical handbook for software engineers navigating their career path, from technical growth to professional development.",
  },
];
