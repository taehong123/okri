import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

// This probe is read-only, including when explicitly pointed at production.
const endpoint = process.env.OKRI_MCP_URL || "http://localhost:3002/api/mcp";
const headers = process.env.OKRI_MCP_TOKEN ? { Authorization: `Bearer ${process.env.OKRI_MCP_TOKEN}` } : {};
const client = new Client({ name: "okri-readonly-smoke", version: "0.15.0" });
const transport = new StreamableHTTPClientTransport(new URL(endpoint), { requestInit: { headers } });
const required = ["bulk_upsert_metric_entries", "list_metric_entries", "correct_metric_entry", "cancel_metric_entry",
  "get_metric_summary", "get_metric_series", "get_metric_rollup_status", "get_project_contribution_schedule",
  "upsert_project_contribution_schedule", "list_project_operations", "update_project_operations",
  "list_kr_performance_changes", "preview_metric_recalculation", "recalculate_metric"];
try {
  await client.connect(transport);
  const listed = await client.listTools();
  for (const name of required) {
    const tool = listed.tools.find(tool => tool.name === name);
    assert.ok(tool, `Missing tool: ${name}`);
    assert.equal(tool.inputSchema.type, "object");
    assert.equal(tool.outputSchema?.type, "object", `Missing response schema: ${name}`);
  }
  const checked = [];
  const call = async (name, args) => {
    const reply = await client.callTool({ name, arguments: args });
    assert.ok(!reply.isError, `${name} failed: ${JSON.stringify(reply.content)}`);
    assert.ok(reply.structuredContent);
    checked.push(name);
  };
  if (process.env.OKRI_MCP_KEY_RESULT_ID) {
    const key_result_id = process.env.OKRI_MCP_KEY_RESULT_ID;
    for (const name of ["list_metric_entries", "get_metric_summary", "get_metric_series", "get_metric_rollup_status", "list_kr_performance_changes", "preview_metric_recalculation"])
      await call(name, { key_result_id });
  }
  if (process.env.OKRI_MCP_PROJECT_ID) for (const name of ["get_project_contribution_schedule", "list_project_operations"])
    await call(name, { project_id: process.env.OKRI_MCP_PROJECT_ID });
  console.log(JSON.stringify({ tools: listed.tools.length, requiredTools: required, checked, writes: 0 }));
} finally {
  await client.close();
}
