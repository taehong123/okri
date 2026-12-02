# Dated metric ledger

Web `/api/kr-performance`, external MCP and scheduled rollups use `lib/kr-performance.ts`.
Values stay exact. Presentation rounding is applied only after aggregation using the KR display settings.

## External MCP

The server advertises ledger import/list/correct/cancel, metric summary/series/status,
Project schedule get/upsert, Project operations list/update, audit, preview and recalculate tools.
All expose object response schemas. The legacy schedule names also route versioned KRs through
the performance service; read the current revision first and use a stable request ID.

`npm run test:mcp` is now read-only. Set `OKRI_MCP_URL`, optionally `OKRI_MCP_TOKEN`,
`OKRI_MCP_KEY_RESULT_ID` and `OKRI_MCP_PROJECT_ID` to verify an authenticated connection.
Never print tokens. If a host's cached tool catalog differs from the live `tools/list`,
refresh that connection's tool catalog. Server registration does not update an already-loaded host snapshot.

## Import and evidence

Use `sourceKey` for each stable source record, `sourceSystem`, `sourceUpdatedAt`, `occurredOn`,
`projectId`, unit, basis and evidence URL. Null occurrence dates remain unallocated.
Separate same-day work keeps separate source keys. Supply the same explicit `effectKey` only when
records describe the same effect (including across Projects). Confirmed measurements outrank estimates;
confirmed quantities with estimated factors remain estimates. A retry does not create another entry.
Use correction/cancellation with the current revision and reason; never overwrite audit history.

Ledger reads support Project, occurrence range, `isEstimate`, inclusion status and offset/limit.
Responses provide exact values, formatted MCP values, exclusion reason, range, calculation time,
and latest source update. No numeric contribution is required for a Project's operational state.

## Forecasts

A source-keyed entry with `purpose: "forecast"` is kept out of actual totals and charts.
The last forecast snapshot in the evaluation period wins; repeated snapshots are never summed.
Otherwise monthly sum/event Project metrics can project only their explicitly configured future
recurrences, including pauses, end dates and calendars. Actual throughput is not extrapolated.
The forecast is read-only and is never posted as earned performance. Unsupported forecast methods
return null. Show actual achievement and forecast achievement separately.
