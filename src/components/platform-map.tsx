// How the parts of the CBA platform connect. Every statement comes from the
// public resume in lib/content.ts; keep the two in step. The resume does not
// say tool calls pass through the gateway, so they have their own path here.
function Line({ from }: { from: "agents" | "gateway" | "agents-tools" | "tools" }) {
  return (
    <svg
      className={`map-line from-${from}`}
      viewBox="0 0 60 14"
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M4 7h52M50 1l6 6-6 6" />
    </svg>
  );
}

export function PlatformMap() {
  return (
    <div className="platform-map">
      <div className="map-part map-agents">
        <h3>Coding agents</h3>
        <ul>
          <li>Claude Code</li>
          <li>Codex</li>
          <li>Pi</li>
        </ul>
        <p>I added task routing and automated code review.</p>
      </div>
      <Line from="agents" />
      <div className="map-part map-gateway">
        <h3>Gateway</h3>
        <p>
          Puts agent requests into one format, so engineers don’t have to deal
          with each provider’s API changes. Built with Node.js and LiteLLM.
        </p>
      </div>
      <Line from="gateway" />
      <div className="map-part map-models">
        <h3>AWS Bedrock</h3>
        <p>Model endpoints</p>
      </div>
      <Line from="agents-tools" />
      <div className="map-part map-tools">
        <h3>MCP server</h3>
        <p>
          Gives agents four tools: read, write, search and validate. Engineers
          can change network settings without leaving their development setup.
        </p>
      </div>
      <Line from="tools" />
      <div className="map-part map-f5">
        <h3>F5</h3>
        <p>Load-balancer settings</p>
      </div>
      <div className="map-part map-measure">
        <h3>Measurement</h3>
        <p>Langfuse and HoneyHive track adoption, evaluation quality, cost and DORA metrics across teams.</p>
      </div>
    </div>
  );
}
