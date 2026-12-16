import assert from "node:assert/strict";
import test from "node:test";
import { compile, read } from "./helpers/daily-report-fixture.mjs";

const { dayRange, shiftDay, dayMetric, changeFrom, pruneRemovedValues } = compile(await read("lib/iteration-table.ts"));
const { formatMetricValue } = compile(await read("lib/kr-metric-display-format.ts"));

test("day columns cross leap years and calendar boundaries, independent of local DST", () => {
  assert.deepEqual(dayRange("2024-03-01",3),["2024-02-28","2024-02-29","2024-03-01"]);
  assert.equal(shiftDay("2027-01-01",-1),"2026-12-31");
  assert.equal(shiftDay("2026-03-09",-1),"2026-03-08");
  assert.equal(dayRange("2026-12-05",30)[0],"2026-11-06");
});
test("zero is measured, gaps are not filled, and the target direction governs improvement", () => {
  assert.deepEqual(changeFrom(0, 3, "decrease"), { change:-3, tone:"better" });
  assert.deepEqual(changeFrom(3, 0, "decrease"), { change:3, tone:"worse" });
  assert.deepEqual(changeFrom(0, 0, "increase"), { change:0, tone:"flat" });
  assert.deepEqual(changeFrom(0, -4, "increase"), { change:4, tone:"better" });
  assert.equal(changeFrom(0, undefined, "increase"), null);
  assert.equal(changeFrom(undefined, 7, "decrease"), null);
});
test("display precision never changes the raw comparison or creates an observation", () => {
  const row = { kind:"manual", id:"saved", unit:"시간", direction:"increase" };
  const board = { days:{ "2026-01-01":{ values:{ saved:49.688095 } }, "2026-01-02":{ values:{ saved:49.8 } } } };
  const metric = dayMetric(board,row);
  const a = metric.at("2026-01-01"), b = metric.at("2026-01-02");
  assert.equal(formatMetricValue(a.value,metric.unit),"약 49.5시간");
  assert.equal(formatMetricValue(changeFrom(b.value,a.value,metric.direction).change,metric.unit),"0.5시간 미만");
  assert.equal(metric.at("2026-01-03"),undefined);
  assert.equal(a.value,49.688095);
  const source = { points:{ "2026-01-01":{ value:0,isEstimate:true } },direction:"decrease",unit:"건" };
  const linked = dayMetric(board,{kind:"key_result",id:"saved"},source);
  assert.deepEqual(linked.at("2026-01-01"),{value:0,isEstimate:true});
  assert.equal(linked.at("2026-01-02"),undefined);
});
test("only intentionally removed manual rows lose values, preserving action-only dates and source board", () => {
  const before = { rows:[{ id:"stay",kind:"manual" }], days:{
    "2026-01-01":{ action:"A",values:{remove:1} },
    "2026-01-02":{ note:"N",values:{stay:0,remove:2} },
    "2026-01-03":{ taskIds:["t"] },
    "2026-01-04":{ values:{remove:1} },
  }};
  const after = pruneRemovedValues(before);
  assert.equal(before.days["2026-01-01"].values.remove,1);
  assert.deepEqual(after.days,{"2026-01-01":{ action:"A",values:{} }, "2026-01-02":{note:"N",values:{stay:0}},
    "2026-01-03":{taskIds:["t"],values:{}}});
});
