export type GrowthEvent = {
  visitor: string;
  user_id: string | null;
  workspace_id: string | null;
  event: string;
  channel: string;
  created_at: string;
  internal: number;
  mcp_connected?: string | null;
  mcp_used?: string | null;
};

export type GrowthStage = { event: string; count: number; dropoff: number; pending: number };
export type GrowthReport = ReturnType<typeof growthReport>;

const DAY = 86_400_000;
const KST = 9 * 3_600_000;
const FIRST_STEP_SKEW_MS = 2_000;
const localDay = (time: number) => Math.floor((time + KST) / DAY);
const localWeek = (day: number) => Math.floor((day + 3) / 7); // Monday in KST, epoch Thursday
const dateLabel = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
const guest = new Set(["landing_view", "pilot_view", "meeting_view", "meeting_preview", "meeting_start", "login_start", "demo_complete", "pilot_cta"]);
const work = new Set(["item_created", "daily_submitted", "board_saved"]);
const steps = new Set(["setup_purpose", "setup_workspace", "setup_goal", "setup_results", "setup_approach", "setup_review", "setup_tour"]);
const channels = new Set(["direct", "partner", "community", "linkedin", "search", "slack", "other"]);
type Hit = { row: GrowthEvent; time: number; day: number };

function journeys(events: GrowthEvent[], start: number, now: number, includeInternal: boolean) {
  const usersByVisitor = new Map<string, string | null>();
  const internalVisitors = new Set<string>();
  const internalUsers = new Set<string>();
  const hits: Hit[] = [];
  for (const row of events) {
    const time = Date.parse(row.created_at);
    if (!Number.isFinite(time) || time > now) continue;
    const { visitor, user_id: user } = row;
    if (!includeInternal && row.internal) {
      if (visitor) internalVisitors.add(visitor);
      if (user) internalUsers.add(user);
    }
    // Older flags can still exclude an internal account. Older visits never
    // create a journey or contribute conversions to this reporting period.
    if (time < start) continue;
    if (visitor && user) {
      // On shared devices keep the anonymous trail separate from both accounts.
      const previous = usersByVisitor.get(visitor);
      usersByVisitor.set(visitor, previous === undefined || previous === user ? user : null);
    }
    if (user || (visitor && guest.has(row.event))) hits.push({ row, time, day: localDay(time) });
  }

  const result = new Map<string, Hit[]>();
  for (const hit of hits.sort((a, b) => a.time - b.time)) {
    const { visitor, user_id: account } = hit.row;
    const user = account || usersByVisitor.get(visitor);
    if ((user && internalUsers.has(user)) || (!account && internalVisitors.has(visitor))) continue;
    const key = user ? "account:" + user : "guest:" + visitor;
    const history = result.get(key) ?? [];
    history.push(hit);
    result.set(key, history);
  }
  return result.values();
}

function stages(...names: string[]): GrowthStage[] {
  return names.map(event => ({ event, count: 0, dropoff: 0, pending: 0 }));
}

// Count the first observed transition, not the number of attempts. The last
// reached stage is still pending for 24 hours; later conversions replace it.
function countPath(path: GrowthStage[], now: number, ...marks: (Hit | undefined)[]) {
  for (let i = 0; i < path.length; i++) {
    const mark = marks[i];
    if (!mark) break;
    path[i].count++;
    if (i + 1 < path.length && !marks[i + 1]) {
      if (now - mark.time < DAY) path[i].pending++;
      else path[i].dropoff++;
    }
  }
}

type Teams = Map<string, Map<number, Set<string>>>;

function countWork(teams: Teams, { row, day }: Hit) {
  if (!row.workspace_id || !row.user_id) return;
  const weeks = teams.get(row.workspace_id) ?? new Map<number, Set<string>>();
  const week = localWeek(day);
  const users = weeks.get(week) ?? new Set<string>();
  users.add(row.user_id);
  weeks.set(week, users);
  teams.set(row.workspace_id, weeks);
}

function teamSummary(teams: Teams, today: number) {
  const currentWeek = localWeek(today);
  const result = { active: teams.size, engaged: 0, eligible: 0, repeat: 0 };
  for (const weeks of teams.values()) {
    const engaged = [...weeks].filter(([, users]) => users.size >= 2).map(([week]) => week);
    if (engaged.length) result.engaged++;
    if (engaged.some(week => week < currentWeek)) result.eligible++;
    if (engaged.some(week => (weeks.get(week + 1)?.size ?? 0) >= 2)) result.repeat++;
  }
  return result;
}

// Input timestamps are UTC ISO strings. Filter by first touch only after
// combining devices, so a direct return visit can convert the original channel.
export function growthReport(events: GrowthEvent[], days: number, now: number, channel?: string, includeInternal = false) {
  if (![7, 14, 30].includes(days)) throw new RangeError("Expected 7, 14 or 30 days");
  const today = localDay(now);
  const firstDay = today - days + 1;
  const funnel = stages("landing_view", "login_start", "workspace_open", "first_work", "return_work");
  const meeting = stages("meeting_view", "meeting_start", "first_work");
  const free = { preview: 0, task: 0, taskSaved: 0, ai: 0, mcpOpen: 0, mcpStart: 0, linked: 0, authenticated: 0 };
  const pilot = stages("pilot_view", "pilot_cta", "pilot_requested");
  const signals = {
    signedIn: 0, signups: 0, firstWork: 0, returnEligible: 0, returned: 0, invites: 0, joined: 0,
    feedback: 0, requests: 0, onboardingStarted: 0, onboardingCompleted: 0,
  };
  const sources = new Map<string, { channel: string; visitors: number; activated: number; requests: number }>();
  const exits = new Map<string, number>();
  const teams: Teams = new Map();
  let visitors = 0;
  let demoCompleted = 0;
  for (const history of journeys(events, firstDay * DAY - KST, now, includeInternal)) {
    const first = (event: string, after?: Hit) =>
      history.find(hit => hit.row.event === event && (!after || hit.time >= after.time));
    const entry = history.find(hit => hit.row.event === "landing_view" || hit.row.event === "pilot_view" || hit.row.event === "meeting_view");
    const name = (entry ?? history[0]).row.channel || "direct";
    const source = channels.has(name) ? name : "other";
    const contributions = history.filter(hit => work.has(hit.row.event));
    // Keep the channel comparison independent of the active filter. These
    // cohorts include people who bypassed an optional intermediate event.
    if (entry) {
      const bucket = sources.get(source) ?? { channel: source, visitors: 0, activated: 0, requests: 0 };
      bucket.visitors++;
      if (contributions.some(hit => hit.time >= entry.time)) bucket.activated++;
      if (first("pilot_requested", entry)) bucket.requests++;
      sources.set(source, bucket);
    }
    if (channel && channel !== "all" && channel !== source) continue;

    if (entry) visitors++;
    // Use the actual first hit, before identity stitching. An already signed-in
    // arrival can apply for a pilot without passing through the login screen.
    if (entry && !entry.row.user_id) {
      const login = first("login_start", entry);
      const open = login && first("workspace_open", login);
      const activation = open && contributions.find(hit => hit.time >= open.time);
      const repeat = activation && contributions.find(hit => hit.day > activation.day);
      countPath(funnel, now, entry, login, open, activation, repeat);
    }

    const demo = first("meeting_view");
    const begin = demo && first("meeting_start", demo);
    if (demo && first("meeting_preview", demo)) free.preview++;
    countPath(meeting, now, demo, begin, begin && contributions.find(h => h.time >= begin.time));
    const task = first("quick_task");
    if (task) {
      free.task++;
      if (history.some(hit => hit.row.event === "item_created" && hit.time >= task.time && hit.row.workspace_id === task.row.workspace_id)) free.taskSaved++;
    }
    if (first("quick_ai")) free.ai++;
    if (first("mcp_open")) free.mcpOpen++;
    if (first("mcp_start")) free.mcpStart++;
    // Only observed accounts and matching workspaces. No client claims of a successful connection.
    const observed = (field: "mcp_connected" | "mcp_used") => history.some(({row}) => {
      const date = row[field];
      if (!date || !row.user_id || !row.workspace_id) return false;
      const time = Date.parse(date);
      return time >= firstDay * DAY - KST && time <= now;
    });
    if (observed("mcp_connected")) free.linked++;
    if (observed("mcp_used")) free.authenticated++;
    const visit = first("pilot_view");
    if (visit && first("demo_complete", visit)) demoCompleted++;
    const cta = visit && first("pilot_cta", visit);
    countPath(pilot, now, visit, cta, cta && first("pilot_requested", cta));

    // Independent signed-in signals also cover existing users who open
    // the workspace directly and users who skip a step in the ordered path.
    if (first("workspace_open")) signals.signedIn++;
    if (first("signup")) signals.signups++;
    if (first("invite_created")) signals.invites++;
    if (first("member_joined")) signals.joined++;
    if (first("feedback_sent")) signals.feedback++;
    if (first("pilot_requested")) signals.requests++;
    if (contributions.length) {
      signals.firstWork++;
      if (contributions[0].day < today) signals.returnEligible++;
      if (contributions.some(hit => hit.day > contributions[0].day)) signals.returned++;
      for (const hit of contributions) countWork(teams, hit);
    }
    const started = first("onboarding_started");
    if (started) signals.onboardingStarted++;
    if (first("onboarding_complete")) signals.onboardingCompleted++;
    if (started && !first("onboarding_complete", started) && !first("quick_task", started) && !first("quick_ai", started)) {
      // Mount emits start and the initial step concurrently. Only allow a
      // near-simultaneous precursor, and always prefer a later step.
      const last = history.findLast(hit => hit.time >= started.time - FIRST_STEP_SKEW_MS && steps.has(hit.row.event));
      if (last) exits.set(last.row.event, (exits.get(last.row.event) ?? 0) + 1);
    }
  }
  return {
    from: dateLabel(firstDay), to: dateLabel(today), days, visitors, funnel, pilot, meeting, free, demoCompleted,
    signals, teams: teamSummary(teams, today),
    channels: [...sources.values()].sort((a, b) => b.visitors - a.visitors || a.channel.localeCompare(b.channel)),
    onboardingExit: [...exits].map(([event, count]) => ({ event, count })).sort((a, b) => b.count - a.count || a.event.localeCompare(b.event)),
  };
}
