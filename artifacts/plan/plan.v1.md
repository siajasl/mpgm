---
id: mpgm-plan
version: 1
schema: plan
schemaVersion: 1
tracesTo:
  - PLN-1
  - PLN-2
  - PLN-3
producedBy:
  task: T2.2.7
  role: operator
  model: (hand-authored)
  runId: bootstrap
supersedes: null
egress: internal
data:
  summary: The remaining mpgm plan (P3-P5) as an executable task graph. Task
    traces cite REQUIREMENTS and DESIGN ids, which are not yet artifacts of this
    project — that migration is T3.1.8 — so they resolve against the documents
    rather than against the trace index for now.
  risks:
    - id: R5
      assumption: Worktree-parallel implementation with merge-gated CI works at useful
        throughput.
      validatedBy:
        - M3.1
    - id: R7
      assumption: Tool-boundary secret brokering (no secrets in session env) is
        implementable against the SDK.
      validatedBy:
        - M3.1
  phases:
    - id: P3
      title: Build Loop
      intent: Implement and Test phases, and the point at which mpgm begins executing
        its own plan.
      milestones:
        - id: M3.1
          title: Implement loop
          verification: mpgm implements, reviews and merges a real task of its own backlog
            end to end with green CI, with the task journey visible live on the
            scrum board.
          validatesRisk: R5
          tasks:
            - id: T3.1.1
              title: Worktree manager
              completionCriteria:
                - Parallel tasks touch the same repository without conflict
                  (test).
              dependsOn: []
              tracesTo:
                - ADR-5
                - IMP-1
            - id: T3.1.2a
              title: ci.checks contract and GitHub Actions integration
              completionCriteria:
                - A red CI run blocks the merge.
              dependsOn: []
              tracesTo:
                - IMP-2
                - SAF-5
            - id: T3.1.2b
              title: Repair loop with bounded retry and one tier escalation
              completionCriteria:
                - An induced CI failure is repaired within budget.
                - The tier-escalation retry is exercised.
                - Budget exhaustion escalates to the operator.
              dependsOn:
                - T3.1.2a
              tracesTo:
                - IMP-2
                - NFR-1
            - id: T3.1.3
              title: Review flow with an independent reviewer
              completionCriteria:
                - An authored change merges only after an independent review
                  event.
              dependsOn:
                - T3.1.1
                - T3.1.2a
              tracesTo:
                - IMP-3
            - id: T3.1.4
              title: Convention enforcement in the review rubric
              completionCriteria:
                - A planted deviation is flagged (test).
              dependsOn:
                - T3.1.3
              tracesTo:
                - IMP-4
                - CTX-1
            - id: T3.1.5
              title: Secret broker proxy
              completionCriteria:
                - A printenv-style leak test shows no secret in the transcript.
              dependsOn: []
              tracesTo:
                - ADR-6
                - SAF-2
            - id: T3.1.6
              title: Destructive-operation guard
              completionCriteria:
                - A destructive call without a prior dry run and confirmation
                  event is blocked (test).
              dependsOn: []
              tracesTo:
                - SAF-4
            - id: T3.1.7
              title: PM projector and pm.github contract
              completionCriteria:
                - A board is bootstrapped from the gated Plan.
                - A task state change is reflected on the board (test).
                - Re-bootstrapping converges without duplicates.
              dependsOn: []
              tracesTo:
                - PMG-1
                - PMG-2
                - PMG-4
            - id: T3.1.8
              title: Switchover to self-hosting
              completionCriteria:
                - mpgm dispatches and merges its first self-task.
              dependsOn:
                - T3.1.1
                - T3.1.2b
                - T3.1.3
                - T3.1.4
                - T3.1.5
                - T3.1.6
                - T3.1.7
              tracesTo:
                - IMP-1
                - AGT-6
            - id: T3.1.9
              title: Bootstrap attestation
              completionCriteria:
                - An attested task counts as done for scheduling.
                - An attested task is never reported as a session mpgm ran
                  (test).
              dependsOn:
                - T3.1.8
              tracesTo:
                - ORC-3
                - HIL-5
        - id: M3.2
          title: Test phase and dashboard
          verification: "A Test phase run over mpgm itself: a coverage report, one
            adversarially found defect round-tripped to a fix, and the sample
            service ready for P4."
          validatesRisk: null
          tasks:
            - id: T3.2.1
              title: test.nfr contract and runner
              completionCriteria:
                - The coverage report lists verified and unverified requirements.
              dependsOn: []
              tracesTo:
                - TST-2
                - TST-3
            - id: T3.2.2
              title: Adversarial test role
              completionCriteria:
                - A planted bug is caught by generated tests on the sample
                  project.
              dependsOn: []
              tracesTo:
                - TST-4
            - id: T3.2.3
              title: Flaky detection and quarantine ledger
              completionCriteria:
                - A flaky test is auto-quarantined.
                - Coverage drops accordingly rather than silently holding.
              dependsOn:
                - T3.2.1
              tracesTo:
                - TST-6
                - TST-2
            - id: T3.2.4
              title: Defect artifacts and routing
              completionCriteria:
                - A defect round-trips through fix and re-test.
              dependsOn: []
              tracesTo:
                - TST-5
                - ORC-1
            - id: T3.2.5a
              title: "Dashboard backend: read-only projection API"
              completionCriteria:
                - The API serves live run data (test).
              dependsOn: []
              tracesTo:
                - OBS-3
            - id: T3.2.5b
              title: Dashboard UI over the projection API
              completionCriteria:
                - The dashboard renders a live run.
              dependsOn:
                - T3.2.5a
              tracesTo:
                - OBS-3
            - id: T3.2.6
              title: Sample service as a deployable web service
              completionCriteria:
                - The service builds and its tests are green in its own
                  repository and CI.
              dependsOn: []
              tracesTo:
                - IMP-1
                - IMP-2
    - id: P4
      title: Delivery
      intent: Deploy pipeline and the observability projections over real runs.
      milestones:
        - id: M4.1
          title: Deploy pipeline
          verification: The sample service is deployed to staging and promoted; a second
            release with an induced fault auto-rolls back with the outcome
            recorded.
          validatesRisk: null
          tasks:
            - id: T4.1.1
              title: env.provision contract and IaC for test and staging
              completionCriteria:
                - An environment comes up and down from repository config alone.
              dependsOn: []
              tracesTo:
                - DEP-1
                - DEP-4
            - id: T4.1.2
              title: release.deliver contract and CD delegation
              completionCriteria:
                - A staged release with a tested rollback path on the sample
                  service.
              dependsOn:
                - T4.1.1
              tracesTo:
                - DEP-2
                - DEP-3
            - id: T4.1.3
              title: Health verification and promote/rollback decisions
              completionCriteria:
                - An induced regression auto-rolls back and the outcome is
                  recorded.
              dependsOn:
                - T4.1.2
              tracesTo:
                - DEP-2
                - DEP-5
            - id: T4.1.4a
              title: Approval gate on the release path
              completionCriteria:
                - A release delivered to an environment the project marks as
                  requiring approval is impossible without an approval event.
                - Which environments require approval is read from project
                  configuration, never from a hardcoded name.
              dependsOn:
                - T4.1.3
              tracesTo:
                - HIL-2
            - id: T4.1.4b
              title: Approval gate on the environment path, and declaring production
              completionCriteria:
                - Every env.provision operation that can change what a gated
                  environment serves is gated, bringing it down included.
                - production is declared, once nothing can reach it unapproved.
              dependsOn:
                - T4.1.4a
              tracesTo:
                - HIL-2
                - DEP-4
            - id: T4.1.4c
              title: Single-use confirmation for a state that can recur
              completionCriteria:
                - A confirmation of a no-image up, or of a down, given against
                  an environment reporting nothing is spent when that call
                  proceeds, so an identical later call asks for a fresh one.
                - Confirmations of a repository, environment and digest are
                  untouched, which is what a rollback firing in a different run
                  than its deliver depends on.
                - The change says whether a confirmation is spent on the gated
                  call being entered or on its returning, and why that choice
                  fails closed.
                - DESIGN section 9's acceptance of the recurring empty-state
                  identity is withdrawn in the same change.
              dependsOn:
                - T4.1.4b
              tracesTo:
                - HIL-2
                - DEP-2
            - id: T4.1.5
              title: The rollback verb
              completionCriteria:
                - An operator can roll back a declared environment from the CLI;
                  for an environment the project marks as requiring approval,
                  gated only when the digest was never confirmed for that
                  environment.
                - A rollback that reaches the environment is recorded in the
                  event log as having reached it, even when it then fails, and
                  that record exists before the provider is called — the way
                  every other side effect in this kernel is recorded
                  (EffectIntended, src/effect/journal.ts, DESIGN section 6) — so
                  a rollback killed mid-call is not lost.
                - Two rollbacks that fail with the identical error type, one
                  thrown before the environment is touched and one thrown after
                  it has been recreated on the restored digest, are recorded
                  differently (test).
                - "Every refusal this verb can reach before the environment is
                  touched is enumerated in the change and tested to leave no
                  record of a rollback: an environment the manifest does not
                  declare, an absent or unreadable repository, a malformed
                  target release, and a gate refusal. Each records the refusal
                  itself, so an operator who tried is in the log either way
                  (HIL-5). The automatic DEP-2 path, which records a
                  rollback-failed outcome for every throw, is unchanged."
                - A rollback whose provider returns with the environment not up
                  is reported to the operator as a failure and exits non-zero.
                - The failure message says whether the environment may already
                  be serving the restored digest, and what was recorded,
                  alongside the provider's own message (CONV-3).
              dependsOn:
                - T4.1.4b
              tracesTo:
                - DEP-2
                - HIL-5
            - id: T4.1.6
              title: Release outcome artifacts
              completionCriteria:
                - A deploy outcome is written as a versioned artifact and
                  survives the run that produced it.
              dependsOn:
                - T4.1.3
              tracesTo:
                - DEP-5
        - id: M4.2
          title: Observability projections
          verification: Spend and quality dashboards populated from real self-hosted runs;
            kernel overhead measured under 10% of run wall-clock; a
            clean-machine install reaches a gated Definition artifact within one
            hour, timed; a redirection issued while a task is in flight changes
            what its next non-review session is told (narrowed by T4.3.27); a
            coverage run over this repository's own history names every commit
            whose trace claim it could not read, and names none.
          validatesRisk: null
          tasks:
            - id: T4.2.1
              title: Metrics projections per phase, role and run
              completionCriteria:
                - mpgm status --metrics reports cost, latency, retries and
                  success rates.
              dependsOn: []
              tracesTo:
                - OBS-2
                - NFR-3
            - id: T4.2.2a
              title: Gate rejection and rework rates, per run and in order
              completionCriteria:
                - "Two rejection rates, not one, because this kernel calls two
                  different things a gate: the phase gate an operator approves
                  or rejects (GateApproved, GateRejected, HIL-1) and the merge
                  gate that refuses a change (decideMerge,
                  src/implement/merge.ts, whose MergeRefusal names
                  checks-not-green, no-review, undeclared-deviation and the
                  rest). They are reported separately rather than summed: an
                  operator refusing a phase artifact and CI refusing a merge are
                  different failures with different remedies."
                - Each rate says what it divides by. The phase-gate rate divides
                  GateRejected by the gates that were decided (GateApproved plus
                  GateRejected), not by the gates presented — a gate still
                  waiting on an operator is not a rejection that has yet to
                  happen.
                - "The merge gate logs no refusal. decideMerge returns a
                  MergeDecision and nothing writes it to the log, so this rate
                  is reconstructed from what is written: ChecksReported,
                  ChangeReviewed, and BudgetExceeded for a task out of repair or
                  review rounds. The change says which events it reconstructed
                  from and which MergeRefusal cases it cannot see, rather than
                  implying the taxonomy is fully observable."
                - "The rework rate is not the retry count T4.2.1 already
                  reports. AggregateMetric.retries (src/state/metrics.ts) folds
                  validation retries, CI repair rounds and review rework rounds
                  into one figure. Rework here counts the review rounds that
                  sent a change back to its author: a ChangeReviewed with
                  approved false, and one with approved true whose
                  undeclaredDeviations is not empty — src/implement/loop.ts
                  dispatches a fresh session on both, and the second is the
                  round T4.2.4 spent twelve sessions and $29.52 on. Two tests: a
                  run holding a task repaired for CI and never reworked shows
                  retries and rework differ; a run holding an approving review
                  that carries an undeclared deviation shows the rework rate
                  counts it, so a rate reading approved alone fails."
                - Longitudinal means ordered, not merely three. The report gives
                  each rate per run in the order the log holds them, and a test
                  whose three runs carry deliberately different rates reads
                  three different figures — a report that averages them into
                  one, or that emits a constant, fails that test (CONV-6).
                - The surface is stated rather than assumed. mpgm status
                  --metrics with no --run already prints a metrics block for
                  every run (src/cli/commands.ts), in map-iteration order and
                  with no series across them; whatever this adds — a flag on
                  status or a verb of its own — says which it is and refuses the
                  arguments it cannot honour, the way every other verb does.
                - "The rates are computed from the log as it already stands:
                  this task adds no event, and nothing in src/implement keeps a
                  tally. OBS-4 is a report over history, and a counter kept
                  alongside the loop would be a second source of truth for what
                  the log already holds (ADR-2)."
              dependsOn:
                - T4.2.1
              tracesTo:
                - OBS-4
            - id: T4.2.2b
              title: The escaped-defect rate, over defects nothing has filed yet
              completionCriteria:
                - The rate is read from the Defect artifacts
                  (src/test/defect.ts) through the artifact store. The event
                  catalog has no defect event and this task adds none.
                - A defect is escaped when the ChangeMerged for the task its
                  route names precedes the TaskCompleted that filed the defect
                  artifact. TaskCompleted.artifactRefs and the event's own
                  timestamp are the only dating available, because a Defect
                  history entry carries none. A defect whose route names a task
                  that merged afterwards is the fix, not an escape — counting it
                  would make the rate climb with every defect closed.
                - "The rate divides escaped defects by the tasks that merged,
                  not by the defects filed. A defect still open carries no route
                  and so names no task: it is reported beside the rate as a
                  count no rate can attribute, so a run with five unrouted
                  defects does not read as a run with none."
                - The change says which run a defect belongs to — the run that
                  found it (producedBy.runId on the artifact) or the run that
                  merged the task its route names — since those differ and the
                  report is per run.
                - No run has filed a defect. Nothing outside the tests calls
                  fileDefect, so the rate over this repository's own log reads
                  as no defects filed and not as 0%; a report that cannot tell
                  those two apart fails (test). The test builds its defects
                  through the real transitions — fileDefect, routeDefect,
                  recordFix, retestDefect — never by hand-writing a Defect
                  literal, which can hold a shape the lifecycle never produces.
                - The figure joins the report T4.2.2a delivers rather than
                  arriving on a surface of its own.
              dependsOn:
                - T4.2.2a
              tracesTo:
                - OBS-4
                - TST-5
            - id: T4.2.3
              title: Progress output from a running verb
              completionCriteria:
                - A long-running verb reports each session as it starts and
                  finishes, on the terminal that started it, before the run
                  ends.
              dependsOn: []
              tracesTo:
                - OBS-3
                - NFR-2
            - id: T4.2.4
              title: An operator's control of a running task reaches it
              completionCriteria:
                - "A redirection names the task it is aimed at, requeues it, and
                  a planted instruction in the note is demonstrably obeyed by
                  that task's next session. (Narrowed by T4.3.27: a review
                  session is never told a note addressed to the implementer, and
                  a note is spent by the first non-review session that reads
                  it.)"
                - Pause and kill likewise stop the implement loop, which reads
                  none of the three today.
              dependsOn: []
              tracesTo:
                - HIL-3
                - HIL-5
            - id: T4.2.5
              title: A trace claim a commit makes is read, or reported unread
              completionCriteria:
                - "The Traces trailer is read as a traces-to-kind link, which is
                  what the P1 bootstrap commits spell their claims with and what
                  the index does not read today. The set of keys counted as
                  verifying is unchanged: Verifies remains the only one, so
                  nothing this task adds can raise a coverage figure (test)."
                - A trailer value that is not id-shaped puts no node in the
                  graph — it is reported, never indexed; this history carries
                  values like DESIGN section 4.1 and PLAN M1.3 verification
                  alongside the ids. A value that is id-shaped only once
                  trailing punctuation is stripped resolves to that id and never
                  becomes a second node beside it (test).
                - An unrecognised trailer whose values are id-shaped is reported
                  by key and commit, so the next spelling somebody invents is
                  visible rather than discarded. One whose values are not —
                  Co-Authored-By, Signed-off-by — is not reported, and a commit
                  carrying only those produces no output (test).
                - "The tests stand on a repository the test builds, not on this
                  repository's own history: CI checks out at depth one, so a
                  test that counts commits here finds nothing dropped and passes
                  while the defect is live."
                - The keys the index reads are written down where a commit
                  author looks, not only in the module that reads them. The
                  vocabulary was invented around rather than followed because
                  nothing outside that module states it.
                - The change says which requirements move from untraced to
                  traced once these trailers are read. T3.2.1 delivered the
                  coverage report and was accepted against an index that
                  discarded them, so the report changes under a milestone
                  already signed off.
              dependsOn: []
              tracesTo:
                - ADR-4
                - TST-2
            - id: T4.2.6
              title: The dashboard carries the run's own figures
              completionCriteria:
                - The run page carries the per-phase and per-role breakdown,
                  latency, retries, success rate and the quality rates — the
                  figures T3.2.5a and T3.2.5b did not deliver. Run-level spend
                  already renders (src/dashboard/render.ts) and is not what is
                  missing. M4.2 is verified on spend and quality dashboards
                  populated from real runs, and computeRunMetrics
                  (src/state/metrics.ts) is reached today only from
                  src/cli/commands.ts.
                - The figures come from the run's events and the artifact store,
                  not from its folded state. runProjection
                  (src/dashboard/projection.ts) takes a RunState, which carries
                  run-level spend correctly but folds away which phase was
                  current at dispatch and how long a task took.
                - The per-task spend the page shows today is wrong, and this
                  change corrects it. reduce.ts resets a task's usage to zero on
                  every TaskDispatched, so the column in src/dashboard/render.ts
                  reports a repaired or reworked task's last session alone. That
                  column reads the figure computeRunMetrics computes, or the
                  panel is a second wrong answer standing beside a right one.
                - A figure with nothing to say renders as having nothing to say.
                  computeRunMetrics already returns null rather than 0 for
                  successRate and avgLatencyMs, for exactly this reason; a panel
                  printing 0% for a run where no task has finished reports total
                  failure (test).
                - The test asserts the figures the page shows, not the headings
                  above them. A panel that renders its labels and no data
                  satisfies any test that only looks for the section, which is
                  how a promised panel can appear to exist (CONV-6).
                - DashboardServer (src/dashboard/server.ts) takes a projector
                  and a trace index today; the event log and artifact store
                  these figures need are plumbed through serve
                  (src/cli/commands.ts), which already holds the root and the
                  schemas.
              dependsOn:
                - T4.2.2b
              tracesTo:
                - OBS-2
                - OBS-3
            - id: T4.2.7
              title: A completed task names the artifacts it produced
              completionCriteria:
                - "TaskCompleted carries artifactRefs naming the artifacts the
                  task produced, in place of the artifactRefs: [] SessionRunner
                  emits unconditionally today (src/agent/runner.ts, its one
                  append site). Nothing downstream changes to read them:
                  artifactRefSchema is already in the catalog
                  (src/event/catalog.ts), reduce.ts already folds the field onto
                  task state, and mpgm elicit (src/cli/commands.ts) already
                  populates it. src/demo/workload.ts emits a populated
                  TaskCompleted too, but it is a fixture generator rather than
                  the task path. This is a producer gap on the task path alone."
                - "The change says where the refs come from without breaking the
                  implement loop. SessionRunner appends TaskCompleted inside
                  runTask and holds no artifact store, and runTask has two
                  production callers: src/phase/runner.ts, which writes the
                  artifact only after runTask has returned, so the artifact does
                  not exist when the event is written today; and
                  src/implement/loop.ts, which has no artifact store and no
                  declared output at all. Moving the append into the phase
                  runner would leave every implement, review and rework session
                  with no TaskCompleted — reduce.ts never marks those tasks
                  completed and completedTasks (src/plan/apply.ts) empties,
                  which stops self-hosting. A test covers an implement-loop
                  session as well as a phase session and fails if either stops
                  completing."
                - The test drives a real phase run and asserts the refs against
                  the artifacts the store holds afterwards, by id, path and
                  version. A test asserting only that artifactRefs is non-empty
                  passes on one hard-coded ref, which is the shape of a
                  criterion satisfied by a no-op (CONV-6).
                - "src/state/escaped-defect-rate.ts is corrected. Its doc says
                  TaskCompleted.artifactRefs and the event timestamp are the
                  only dating available for when a defect was filed, and
                  T4.2.2b's criterion above says the same — that is the
                  statement being corrected, not a second opinion standing
                  beside it. Artifact producedBy.task names the task that wrote
                  that version, so the fallback dating is the lowest-version
                  Defect record — the version fileDefect wrote — and that task's
                  TaskCompleted timestamp. Not the latest version: the module
                  reduces to latestPerId before it counts anything, and for a
                  routed or verified defect the latest provenance is
                  routeDefect's or retestDefect's task, whose completion falls
                  after the merge and would flip a fix into an escape — the
                  defect commit 0f5d0cf already fixed once from the artifactRefs
                  side."
                - That fallback is tested on a defect handed in at all four
                  lifecycle versions, not one. A single-version fixture cannot
                  tell the lowest-version provenance from the latest, so it
                  passes with the misdating live (CONV-6). The test asserts that
                  a fix landing — the named task merging after the defect was
                  filed — still reads as not escaped when artifactRefs is empty
                  and only the fallback is available.
                - "undated keeps a case some input can still reach, and the
                  change names it. A task still running is not it: the phase
                  runner writes the artifact only after the session completed,
                  so the artifact strictly post-dates the event. The production
                  case is the panel tally — src/playbook/graph.ts gives a tally
                  step the produces of the node it closes, src/phase/runner.ts
                  writes that artifact, and a tally emits VoteTallied and never
                  TaskCompleted because it runs no session. A tally-produced
                  artifact is datable by neither route, and that is what undated
                  reports."
                - This task files no defect and does not make the rate non-zero.
                  phases/ holds definition, scope, design and plan playbooks and
                  no test playbook, and fileDefect has no call site outside the
                  export list in src/index.ts, so nothing yet writes a Defect
                  artifact. Nothing reads TaskState.artifactRefs either — every
                  production reader of artifactRefs today is on GateState. The
                  refs are for OBS-1 run reconstruction; the rate still reads as
                  no defects filed rather than 0%, and the change says so rather
                  than reporting something it has made measurable in principle
                  only.
              dependsOn:
                - T4.2.2b
              tracesTo:
                - OBS-1
                - OBS-4
            - id: T4.2.8
              title: A session's own duration is recorded
              completionCriteria:
                - "The log records how long a session took. Nothing does today:
                  SessionResult (src/agent/session.ts) carries termination,
                  structured output, usage, turns, denials and an error message
                  and no duration, and src/agent/claude-provider.ts maps only
                  total_cost_usd, usage, num_turns and permission_denials off
                  the SDK result. Without this there is no overhead figure to
                  compute (T4.2.9), only task span, which is what metrics.ts
                  already reports as latency."
                - The SDK reports more than one duration and the change says
                  which it took and why. duration_ms is the whole CLI session,
                  and this harness's own work runs inside it — the PreToolUse
                  policy gate, secret substitution, and the ToolCallLogged
                  append the gate makes on every tool call, which is most of the
                  events in this repository's log. Subtracting the whole session
                  as model time would charge the harness's in-session cost to
                  the model and understate exactly the figure NFR-3 bounds. The
                  API time is the narrower reading; recording both is the option
                  that lets T4.2.9 report the difference rather than pick blind.
                - "CONV-7 is followed as written, not paraphrased: add a field,
                  bump the registered version, and carry older payloads forward
                  with an upcaster (kb/conventions.md). EventRegistry.validate
                  throws when a required field is absent at v1, so an added
                  required field without the bump breaks replay of every run
                  already on disk. The precedent in this repository is
                  operatorIntervened v1 to v2 with upcastOperatorIntervenedV1
                  (src/event/catalog.ts). A run from before this task must
                  replay, and must read as unmeasured rather than as a session
                  that took no time."
                - Every construction site of a SessionResult is covered, not
                  just the live provider. runWithWallClock (src/agent/budget.ts)
                  builds a synthetic result when a wall-clock budget trips, and
                  the scripted provider builds them for tests; a duration that
                  is present on one path and absent on the others produces a
                  figure that silently changes meaning with how the session
                  ended.
                - A test replays a log written before the field existed and one
                  written after, and the two fold without error to different
                  readings. A test that only checks the new field round-trips
                  passes while the upcaster is missing (CONV-6).
              dependsOn: []
              tracesTo:
                - OBS-1
                - NFR-3
            - id: T4.2.9
              title: Harness overhead, against a denominator that means something
              completionCriteria:
                - The numerator is stated as a formula before anything is
                  reported. NFR-3 bounds scheduling, context assembly and
                  validation; the change says which spans it subtracts from
                  which, names any of the three it cannot see, and does not
                  report a single figure that implies all three. Context
                  assembly is measurable at both its call sites —
                  assembleContext in src/phase/runner.ts and again in
                  src/implement/loop.ts, which is the path every mpgm implement
                  uses — and both are outside runTask, so neither falls inside
                  the span a session duration covers.
                - "The denominator is not the raw span of a run, and the change
                  says what it used instead. A run id defaults to run-1
                  (src/cli/main.ts) and every verb appends RunStarted only if
                  the run does not already exist, so one run accumulates across
                  weeks of separate CLI invocations: this repository's own log
                  holds a single run of 11,735 events spanning 27 August to 15
                  September 2026, almost all of which is the operator not being
                  at the keyboard. RunState.startedAt to the last event would
                  put nineteen days under the division and report overhead near
                  100%, which measures operator absence and not the harness."
                - Summing task spans is not the alternative. Over that same log
                  the first TaskDispatched to TaskCompleted spans sum to more
                  than twice the run span, because runPhase schedules to a
                  concurrency of four and because separate CLI invocations
                  overlap within one run id. A numerator built that way goes
                  negative. The change states its idle rule and shows the figure
                  moving when that rule changes.
                - T4.2.1 already claims NFR-3 and does not measure it. Its
                  tracesTo carries NFR-3 while its criterion reads that mpgm
                  status --metrics reports cost, latency, retries and success
                  rates — latency is task span, not overhead. The change says
                  so, so the trace index does not show NFR-3 covered twice with
                  one of them false.
                - Two runs at deliberately different ratios read different
                  figures, and a run whose sessions carry no recorded duration
                  reads as unmeasured rather than 0% — the null discipline
                  computeRunMetrics holds for successRate and avgLatencyMs and
                  computeGateRates holds for a gate nobody decided. A constant,
                  or a figure whose two sides come from the same span, passes a
                  test that only checks a number came back (CONV-6).
                - The measured figure is reported against the 10% threshold over
                  a real self-hosted run, and DESIGN ADR-1 is cited either way.
                  That is the only place DESIGN mentions NFR-3, and it asserts
                  the harness is I/O-bound around model calls and that NFR-3 is
                  trivially met — a measurement over the threshold would
                  contradict a stated ADR rationale, which is a finding and not
                  an implementation detail.
              dependsOn:
                - T4.2.8
                - T4.2.6
              tracesTo:
                - NFR-3
                - OBS-2
            - id: T4.2.10
              title: A first gated Definition artifact, from a clean install and timed
              completionCriteria:
                - The elapsed time from a fresh clone to an approved Definition
                  gate is measured and reported. NFR-6 is a threshold — within
                  one hour — so improving the path without timing a real walk of
                  it verifies nothing, and an estimate is not a measurement.
                - The walk includes the step that makes the phase runnable at
                  all. phases/definition.yaml declares definition-elicitation at
                  optional false, produced by mpgm chat definition before the
                  phase runs, and src/phase/runner.ts returns blocked with a
                  missing required input before dispatching anything without it.
                  That interactive dialogue is the unbounded term inside the
                  hour NFR-6 bounds, and a quick start that omits it documents a
                  second command that blocks.
                - "The path is written where a newcomer looks. README.md is 36
                  lines, its quick start is npm install and npm run check, and
                  it names no mpgm verb, no credentials and no phase; its status
                  line still says the kernel begins at T1.1.2, wrong since
                  self-hosting began at T3.1.8; and its account of npm run check
                  omits the secret scan and the milestone demos, four of which
                  need Docker. DESIGN section 4.4 does enumerate the verbs, so
                  they are not undocumented — but a design document is not a
                  quick start, and mpgm is not on PATH: package.json is private
                  and the invocation is node ./bin/mpgm.mjs."
                - What is new here is the timing and the documentation, and the
                  change says so rather than rebuilding M1.3.
                  scripts/demo/definition-phase.mjs already creates a clean
                  workspace, runs chat definition then run definition, asserts
                  the gate was presented and not auto-approved, approves it and
                  replays. Its operator answers are scripted, so timing it
                  measures a scripted operator rather than the competent
                  engineer NFR-6 describes; the change says which of the two it
                  timed.
                - "The measurement is taken from a clean environment and the
                  change says how it got one. A node_modules, a dist or a .mpgm
                  directory carried over from a machine that has already built
                  this repository hides exactly the setup cost NFR-6 is about,
                  and the build is required: bin/mpgm.mjs imports from dist."
                - It is operator-run rather than in CI, with the other demos
                  that make real model calls. A timing taken without credentials
                  would be measuring the failure path.
                - The measured time is the finding, whatever it is. If the walk
                  takes longer than an hour, or cannot be completed without
                  opening a source file, that is reported rather than worked
                  around by moving where the walk starts or stops.
              dependsOn: []
              tracesTo:
                - NFR-6
            - id: T4.2.11
              title: A sentence that starts with a trailer key is not a trace claim
              completionCriteria:
                - "A Key: value line inside a prose paragraph is not read as a
                  trailer. extractCommitLinks (src/trace/links.ts) scans every
                  line of a commit body, so the wrapped sentence \"verifies:
                  tracesTo, which extractArtifactLinks turned into verifies\" —
                  carried mid-paragraph by two commits in this history — is read
                  as a verifies claim with two comma-separated values. T4.2.5's
                  id-shape filter refuses those values, so today the cost is
                  four NOTE lines rather than four graph edges; but the key that
                  got through is Verifies, the only one TraceIndexStore.coverage
                  counts, and a prose line reading \"Verifies: ORC-1, because
                  ...\" would raise a coverage figure."
                - "Git's own trailer parsing is not the fix and the change does
                  not reach for it. git log --format=%(trailers) reads only the
                  last paragraph of a message, and on this repository it returns
                  a trailer for none of the 24 commits carrying Traces: — those
                  commits put Traces: in its own paragraph above
                  Co-Authored-By:, so git never sees it. Delegating to git would
                  silently discard every claim T4.2.5 just made readable."
                - "The rule is measured against this history before it is
                  adopted. Over main today, 62 recognised-key trailer lines sit
                  in paragraphs whose every line is Key: value shaped, and
                  exactly 2 sit inside prose — the two above. A rule requiring
                  the containing paragraph to be entirely trailer-shaped
                  therefore drops both false positives and keeps all 62 real
                  claims. The change reports those two counts for whatever rule
                  it picks, and a rule that drops any of the 62 is not the
                  rule."
                - "A test carries a commit whose body has a prose line beginning
                  Verifies: and asserts no verifying link is created, and a
                  second commit whose trailer paragraph is well formed and
                  asserts the link is. Without the second half the test passes
                  on a parser that reads no trailers at all (CONV-6)."
                - The test builds its own repository rather than walking this
                  one. CI checks this repository out at depth one, so a test
                  reading its history finds neither offending commit and passes
                  while the defect is live — the same trap T4.2.5 named.
                - Where a trailer must sit is written where a commit author
                  looks. T4.2.5 put the vocabulary in CLAUDE.md; an author who
                  knows the keys but not the placement rule can still write a
                  claim that is not read, or a sentence that is.
                - The two commits are not rewritten. Their messages are the
                  history; what changes is that the parser stops misreading
                  them, and the four NOTE lines mpgm trace prints for them stop
                  appearing.
              dependsOn:
                - T4.2.5
              tracesTo:
                - ADR-4
                - TST-2
            - id: T4.2.12
              title: ChangeMerged names a commit no clone can resolve
              completionCriteria:
                - "The sha ChangeMerged carries exists where a reader will look
                  for it. mergeBranch (src/implement/merge.ts) merges the task
                  branch into the local trunk --no-ff and records git rev-parse
                  HEAD, and the kernel pushes the task branch alone
                  (src/cli/commands.ts) and never the trunk — so the recorded
                  commit stays on the operator machine while the pull request's
                  own merge commit, the one every clone has, is recorded
                  nowhere. Four events already name a commit absent from
                  origin/main: T4.2.2b 24d396e, T4.2.5 d3a0e6b, T4.2.6 887610f
                  and T4.2.7 6f0affd."
                - "The change picks between pushing the trunk after the local
                  merge and recording the sha the pull request's merge produced,
                  and says which and why. The two are different claims about
                  where truth lives: pushing makes the kernel's merge the fact
                  and the pull request closing a consequence; reading back makes
                  GitHub the fact and the local merge a rehearsal. A change
                  recording both says which one a consumer is to believe."
                - The resume path still answers. gitMergeContract.check resolves
                  by merge-base --is-ancestor tip into against the local
                  repository (src/implement/merge.ts), so a merge that comes to
                  depend on a push says what check answers when the merge landed
                  and the push did not, and fails closed toward a merge redone
                  rather than a merge lost.
                - What the existing four events cost is reported rather than
                  assumed. They are not rewritten — the log is append-only
                  (DESIGN section 6). The escaped-defect rate reads a
                  ChangeMerged's ts and taskId and never its commit
                  (src/state/escaped-defect-rate.ts), so no figure is wrong
                  today; what is lost is reconstruction from a fresh clone
                  (OBS-1), and the change names every consumer that reads the
                  field at all.
                - The operator ritual this removes is named. Local main diverges
                  from origin/main after every pull request merge, because the
                  loop merged locally too, and is reset to origin/main by hand —
                  three times in this history (T4.2.5, T4.2.6, T4.2.7). A fix
                  that leaves the reset in place has not finished.
                - The test builds a repository with a remote and asserts the
                  recorded sha is reachable from that remote's trunk. A test
                  asserting only that some sha was recorded passes against the
                  defect (CONV-6), which is why it is not the test.
              dependsOn: []
              tracesTo:
                - OBS-1
                - IMP-1
            - id: T4.2.13
              title: The last rework round does not escalate the model, the way the last
                repair round does
              completionCriteria:
                - A review-rework round escalates one model tier on the final
                  attempt, or the change says why review differs from CI repair.
                  repairUntilGreen already escalates its last attempt (isFinal
                  && canEscalate(options.model), src/implement/repair.ts), which
                  is what T3.1.2b delivered and what PLAN section 3 promises
                  post-switchover. The rework dispatch (track('rework', round,
                  ...) in src/implement/loop.ts) passes no model at all, so
                  every round runs on the implementer role's frozen
                  claude-sonnet-5.
                - "T4.2.9 is the case the change is measured against: three
                  rework rounds, required checks green at every one, three
                  rejections, blocked on BudgetExceeded kind=reviews, and no
                  tier ever moved — on a task PLAN section 3 assigns to Opus 5."
                - Which round escalates is stated and defended. The last is
                  T3.1.2b's choice for CI; escalating every round spends the
                  stronger model on rounds the weaker one closes; escalating
                  none is the behaviour today.
                - The PLAN Model column is not quietly made binding.
                  planTaskSchema (src/schemas.ts) carries no model field, so the
                  gated Plan artifact never holds one and no code path can read
                  it; PLAN section 3 says the column is advisory and hands
                  routing to T5.2.3. A change that does make a per-task model
                  reach dispatch says so and revises section 3 and T5.2.3's
                  scope in the same commit; one that does not says the
                  escalation is role-relative and the column stays
                  documentation.
                - The escalated round is legible in the log afterwards.
                  TaskDispatched records model, so a reader can tell which round
                  ran on which, and the test asserts it there rather than on a
                  return value.
                - "The cost budget is addressed rather than assumed. A stronger
                  tier costs more per round against a task ledger measured in
                  dollars (AGT-4), so the change says what happens when the
                  escalated round would exhaust what is left: refusing is a
                  decision, silently dropping back a tier is not."
                - The test rejects every round and asserts the final rework was
                  dispatched one tier up, and that a task approved on round one
                  never escalates. Without the second half the test passes on an
                  implementation that escalates unconditionally (CONV-6).
              dependsOn: []
              tracesTo:
                - AGT-5
                - IMP-3
            - id: T4.2.14
              title: A review's findings are a count in the log, so a refusal cannot be
                reconstructed
              completionCriteria:
                - A blocked task's refusal can be read back from the log alone.
                  The review output schema carries findings as an array of
                  {file, line?, concern, remedy, severity} (src/schemas.ts);
                  ChangeReviewed stores findings as a number
                  (src/event/catalog.ts). The implementing session sees the
                  detail in its rework prompt and nothing else ever does,
                  because transcripts are deliberately not an interface — so
                  once a task blocks, why it was refused exists nowhere an
                  operator or a later session can read.
                - 'T4.2.10 is the case the change is measured against: its third
                  review ends "Two smaller inaccuracies and one assertion gap
                  follow" and the log holds findings: 4, so the operator
                  redirecting that task could carry only what the prose summary
                  happened to name.'
                - "The precedent in the same payload is cited rather than
                  rediscovered: deviations, declaredDeviations and
                  undeclaredDeviations are all kept as arrays precisely so a
                  reader need not infer them. This is OBS-1 — a log sufficient
                  for full run reconstruction — failing on the event that
                  decides whether work merges."
                - "CONV-7 followed: a payload only grows, so this is a version
                  bump with an upcaster carrying older events, with SessionUsage
                  v1 to v2 (T4.2.8) as the worked example."
                - Inline or behind a blobRef is the change's call and it
                  justifies the one it makes against a review returning thirty
                  findings on a large diff; ToolCallLogged.outputBlob is the
                  existing pattern for payload text that can be big.
                - Redaction at log-write is checked against whatever the new
                  field carries rather than assumed to cover it, since findings
                  quote file paths and code.
                - The test blocks a task, replays the log alone, and reads back
                  every finding's severity and remedy. Asserting a non-zero
                  count is what the code already does (CONV-6).
              dependsOn: []
              tracesTo:
                - OBS-1
                - IMP-3
            - id: T4.2.15
              title: A merge the operator performs by hand leaves the task blocked in the log
                forever
              completionCriteria:
                - "A task whose change reached the trunk is recorded as merged
                  whoever performed the merge. ChangeMerged is appended by
                  mergeBranch (src/implement/merge.ts) and nowhere else, so a
                  task the loop abandons and an operator then merges on GitHub
                  never gets one. M4.2 is the case and it is measured, not
                  asserted: 13 of its 15 tasks carry a ChangeMerged and T4.2.9
                  and T4.2.10 do not, both having ended on BudgetExceeded
                  kind=reviews limit=3 (T4.2.9 three times) before being merged
                  by hand as pull requests 134 and 135."
                - "What the gap costs is named rather than left to inference,
                  because every figure below is wrong today and reads plausible:
                  folded state reports both tasks blocked while their code is on
                  main; the dashboard shows 3 blocked on a run whose work is
                  done; the implementer success rate counts them as failures;
                  and the escaped-defect rate divides by the tasks that merged
                  (src/state/escaped-defect-rate.ts), which is 28 where the
                  truth is 30. This is OBS-1 — a log sufficient for full run
                  reconstruction — failing in the milestone that delivers
                  observability, the same shape as T4.2.12 (a sha no clone could
                  resolve) and T4.2.14 (a refusal that could not be read back)."
                - "TaskAttested is not the answer and the change says why rather
                  than reaching for it: the catalog defines it as a plan task
                  completed **outside the harness** (src/event/catalog.ts) and
                  reduce.ts sets status 'attested', which is false here — the
                  sessions ran inside the harness and their cost is already in
                  the ledger; only the merge happened outside. Attesting would
                  also leave ChangeMerged absent, so the merged-tasks
                  denominator stays wrong. The 10 genuinely attested tasks
                  (T3.1.1 to T3.1.9) are the contrast."
                - "The change picks between a verb the operator runs when they
                  merge by hand and the kernel observing the trunk, says which
                  and why, and does not let a claim go unchecked: an operator
                  asserting a merge that never landed would put a sha in the log
                  that no clone resolves, which is the defect T4.2.12 just
                  closed. Whatever it records is verified against the repository
                  the way gitMergeContract.check already does, and fails closed
                  toward refusing the record rather than writing an unverifiable
                  one."
                - "A task reaching this path was abandoned on a budget, so the
                  change says what the recorded event claims about review: the
                  last ChangeReviewed for T4.2.9 and T4.2.10 rejected, and a
                  merge recorded as though the gate passed would make the
                  merge-gate refusal rate read better than the run's history.
                  Recording that the operator overrode a refusal is a different
                  fact from recording that no refusal happened (HIL-5)."
                - "T4.2.9 and T4.2.10 are brought into the log by the change or
                  the cost of leaving them out is stated: their events are not
                  rewritten — the log is append-only (DESIGN section 6) — so
                  anything recorded now is appended with its own later
                  timestamp, and the change says what that does to any figure
                  that reads ts ordering, the escaped-defect rate above all.
                  T4.2.9 also carries a redirection note whose only purpose is
                  to tell a future session the task is already done; the change
                  says whether that note is now retired."
                - The test drives a task to BudgetExceeded, records the
                  operator's merge, and asserts from the log alone that the task
                  reads merged, that the recorded sha is reachable from the
                  trunk, and that the merged-tasks denominator moved. A test
                  asserting only that an event was appended passes against a
                  record nothing verified (CONV-6).
              dependsOn: []
              tracesTo:
                - OBS-1
                - OBS-4
                - HIL-5
            - id: T4.2.16
              title: Seven ADR citations and one convention resolve to nothing, so the
                dangling report has a permanent floor
              completionCriteria:
                - "Every id a commit trailer or an artifact cites resolves to a
                  node in the trace index, or the report states which do not and
                  why that is deliberate. Measured, not asserted: mpgm trace
                  --dangling names eight citations today — ADR-4 from commits
                  65e0f32, 73bd2db and e5a8212 and from plan tasks T4.2.11 and
                  T4.2.5, ADR-5 from T3.1.1, ADR-6 from T3.1.5, and CONV-6 from
                  commit 7b09783 — against an index holding 268 commit nodes,
                  150 element nodes, 2 artifact nodes and no node whose id
                  begins ADR- or CONV-."
                - "The cause is named rather than guessed at: an element node
                  exists only where an artifact's data declares an id
                  (extractArtifactLinks, src/trace/links.ts), which is why the
                  84 requirement ids resolve at all — T4.3.1 filed the Scope
                  artifact that declares them. ADR-1 to ADR-7 live in DESIGN.md
                  and the conventions in kb/conventions.md, and neither document
                  is an artifact, so nothing declares those ids anywhere the
                  index reads. This is T4.3.1's own finding one document over,
                  and the same OBS-1 shape as T4.2.12 and T4.2.14: a claim
                  written in good faith that cannot be read back."
                - This is what M4.2's own verification asks for and does not get
                  — a coverage run over this repository's history that names
                  every commit whose trace claim it could not read and names
                  none. It names eight, so the milestone cannot be signed off on
                  that leg until the count is zero or the remainder is a stated,
                  deliberate exclusion.
                - "The design schema already fits the citations rather than
                  needing to be bent to them: adrSchema's id is ^ADR-[0-9]+$,
                  exactly the form the eight citations use, and 'design' is
                  registered in projectArtifactSchemas. But designSchema also
                  requires components, interfaces, dataModel, technologies and
                  crossCutting at min(1) each, with a refine over every concern
                  DSG-2 names, so filing DESIGN.md is more than transcribing its
                  ADRs. What the change carried and what it left out is stated,
                  rather than design elements being invented to satisfy min(1) —
                  an artifact padded to pass its own schema is a worse source of
                  truth than the prose it replaced."
                - "CONV-6 is decided explicitly rather than left to fall out:
                  conventions live in kb/conventions.md, which no registered
                  schema covers. Either they become declarable somewhere the
                  index reads, or the change states that CONV- citations are
                  deliberately unresolvable and what that costs — a report with
                  a permanent non-zero floor is one nobody reads, which is how
                  these eight survived this long."
                - Ids carry across unchanged — ADR-1 to ADR-7 as DESIGN.md
                  already spells them — since three foundation documents and the
                  commit trailers cite them that way and renumbering would
                  dangle the citations it was meant to resolve.
                - The test asserts the dangling report over this repository's
                  own history is empty, or contains exactly the exclusions the
                  change stated and nothing else. A test over a synthetic
                  fixture passes while the real history still dangles, which is
                  the reading CONV-6 refuses.
              dependsOn: []
              tracesTo:
                - ART-2
                - TST-2
                - OBS-1
        - id: M4.3
          title: The Test phase runs
          verification: "A Test phase run over mpgm itself, which is what M3.2 named and
            never performed: a requirement-coverage report over a Scope artifact
            that exists, an adversarial suite that catches a planted defect,
            that defect filed as a Defect artifact and round-tripped through
            route, fix and re-test, and a Test gate presented over what was
            found rather than over an empty set. Carried from M4.2, whose
            verification these two legs did not meet: a coverage run over this
            repository own history names every commit whose trace claim it could
            not read on a warm index and not only on a cold one; and no task the
            gated Plan artifact has stopped declaring is counted as a failure or
            shown in flight. And a rework round escalated to a stronger tier is
            funded or refused before it starts, with work a budget kill
            interrupts never left where only a local worktree can see it. And a
            branch that conflicts with the trunk reaches something that resolves
            it rather than ending the run. And no task a reviewer approved is
            recorded as one a reviewer refused. And the requirement coverage
            this milestone reports measures what is checked rather than how
            often a trailer was written."
          validatesRisk: null
          tasks:
            - id: T4.3.1
              title: mpgm has no Scope artifact, so its coverage report is empty
              completionCriteria:
                - mpgm's own requirements exist as a scope artifact. artifacts/
                  holds two files today — artifacts/demo/brief.md and
                  artifacts/plan/plan.v1.md — and the requirement list a
                  coverage report is computed over is assembled from artifacts
                  stored under the scope schema (src/cli/commands.ts).
                  REQUIREMENTS.md is hand-authored from the P1 bootstrap and is
                  not one, so requirementCoverageReport (src/test/nfr.ts)
                  returns zero rows over this repository.
                - The gate consequence is stated, because it is the reason this
                  task comes first. The Test gate REQUIREMENTS states reads all
                  Must-have requirements verified; over an empty requirement set
                  that is vacuously true, so a Test phase run today would report
                  0 of 0 verified and a met gate. That is the no-op reading
                  T4.2.2b was written to refuse, one milestone later.
                - The artifact is derived from REQUIREMENTS.md rather than
                  invented beside it, and the change says what it did with
                  anything that would not fit. Ids are carried across unchanged
                  — ORC-1, TST-5, OBS-4 — because every trace claim in three
                  foundation documents, the commit trailers and the artifact
                  frontmatter already spells them that way (ART-2). An id that
                  changes spelling here silently unverifies whatever cited it.
                - The quantified thresholds SCP-1 requires are carried or their
                  absence is reported per requirement. NfrRequirement
                  (src/test/nfr.ts) needs a threshold to judge a run against,
                  and nfrCoverage reports not-run and below-threshold as
                  different problems; a requirement arriving with no threshold
                  must read as one the suite cannot judge rather than one it
                  passed.
                - A test asserts the coverage report over this artifact names
                  both verified and unverified requirements — not that it
                  returns rows. A report of n rows all reading unverified is as
                  uninformative as zero rows and passes any test that counts
                  them (CONV-6).
              dependsOn: []
              tracesTo:
                - SCP-1
                - TST-2
            - id: T4.3.2
              title: A phase's work can be code, and the Test phase says which of it is
              completionCriteria:
                - "The Test phase can execute the suites M3.2 delivered. It
                  cannot today: every step a playbook expands to is a session or
                  a panel tally (GraphStep is SessionStep | TallyStep,
                  src/playbook/graph.ts), so nothing a playbook declares can
                  call runAdversarialSuite, nodeTestExecutor, adversarialVerdict
                  (src/test/adversarial.ts), runNfrSuite, nfrCoverage or
                  requirementCoverageReport (src/test/nfr.ts). An agent session
                  can emit an AdversarialSuite; nothing can then run it."
                - "The change picks between a step kind that invokes a bound
                  capability contract and a verb that drives the phase as mpgm
                  implement already does, and says which and why. Both exist as
                  precedent in this codebase and they are not equivalent: a step
                  kind keeps the phase declarative and its evidence inside
                  GateEvidence, a verb keeps the playbook mechanism untouched
                  and puts the sequencing in code."
                - test.nfr is bound to something that runs. runNfrSuite takes an
                  injected callback — typically invoke on a bound contract — and
                  testNfrContract (src/test/nfr.ts) is a ContractSpec with no
                  provider, no binding and no invocation anywhere outside the
                  export list in src/index.ts. contracts/test.nfr.md is prose.
                  Without a provider the NFR half of the phase has no executor
                  at all.
                - The test runs a real suite and a real NFR run end to end, not
                  a stubbed executor standing in for both. A provider that
                  returns a fixed passing result satisfies any test asserting
                  the phase completed, and is the shape that let a defect
                  round-trip be accepted as an in-process unit test in T3.2.4
                  (CONV-6).
                - Where the adversarial suite executes is stated.
                  nodeTestExecutor writes agent-authored JavaScript into a
                  project directory and runs node --test there, and
                  src/test/adversarial.ts says plainly that the subject
                  restriction is not a confinement boundary and that a case
                  reaches whatever the harness reaches. Running it over this
                  repository is a decision, not a default.
              dependsOn: []
              tracesTo:
                - TST-1
                - TST-3
                - EXT-3
            - id: T4.3.3
              title: The Test phase has a playbook, schemas and a gate
              completionCriteria:
                - "phases/test.yaml exists and mpgm run test executes it. The
                  phase itself needs no code registration:
                  PlaybookRegistry.fromDirectory scans phases/, the run verb
                  looks the phase up by name (src/cli/commands.ts), and a
                  playbook's phase field is a free identifier — no enum, no
                  phase-ordering constraint. phases/ holds definition, scope,
                  design and plan and nothing else."
                - Every artifact the playbook declares is registered as an
                  artifact schema, and the change says which were not.
                  adversarial-suite is in projectOutputSchemas (src/schemas.ts)
                  and not in projectArtifactSchemas, and ArtifactStore validates
                  at write while the playbook loader never consults the registry
                  — so a playbook declaring it today loads and then fails at
                  write. RequirementCoverageReport (src/test/nfr.ts) is a
                  TypeScript interface and not a zod schema at all, so it is in
                  neither registry.
                - "defect is not among them and no step declares one.
                  src/schemas.ts states why it is an artifact schema and
                  deliberately not an output schema: a Defect is built by the
                  round trip in src/test/defect.ts from evidence and a routing
                  decision, not asserted whole by a session. A step asking a
                  session to emit a Defect would make TST-5 a matter of what an
                  agent chose to say."
                - "The gate reads the defects the phase filed, or the change
                  states that it cannot and what that costs. Two facts combine
                  here: none of the four criterion kinds (artifact-exists,
                  agent-assertion, vote-carried, traces-resolve —
                  src/playbook/definition.ts) reads a Defect artifact or a
                  coverage figure, and GateEvidence (src/phase/runner.ts) is
                  filled only from step.produces, so defects written outside
                  that mechanism (T4.3.4) are invisible even to artifact-exists.
                  A criterion kind that reads them has TraceIndexStore.coverage
                  (src/trace/index-store.ts) already available for the coverage
                  half."
                - An agent-assertion is not a free fallback, and the change does
                  not present it as one. It requires a boolean field on a named
                  task's registered output schema (src/gate/manager.ts treats an
                  absent or non-boolean field as unmet), and no Test-phase
                  output schema has one — adversarial-suite is subject, summary
                  and cases. Resting the gate there means a new output schema
                  and a role to emit it, which is a role-freeze edit (see
                  T4.3.4).
                - The gate is exercised in both directions. A test presents it
                  over a run with an open high-severity defect and over one
                  without, and the two decisions differ. A gate asserted only on
                  the clean case passes while it is incapable of refusing
                  (CONV-6).
              dependsOn:
                - T4.3.2
              tracesTo:
                - TST-1
                - TST-2
                - EXT-3
            - id: T4.3.4
              title: A defect is filed by the phase, not by a test
              completionCriteria:
                - A failing adversarial case and a below-threshold NFR row each
                  become a Defect artifact on disk. src/test/defect.ts names
                  these two as the producers already in this codebase, and
                  fileDefect has no call site outside the export list in
                  src/index.ts today.
                - "The adversarial producer is completed before it can file
                  anything, and the change does that work rather than assuming
                  it done. fileDefect requires tracesTo non-empty — TST-5 files
                  a defect traced to requirements, and src/test/defect.ts
                  explains that a defect naming no requirement gives the phase
                  it is routed to nothing to check the fix against. No
                  requirement id exists anywhere in the adversarial substrate:
                  not on adversarialCaseSchema (id, kind, about, defect, body),
                  not on AdversarialSuite, not on AdversarialCaseResult, and
                  roles/adversarial-tester.md never asks for one. The NFR
                  producer has it — NfrCoverageRow carries the requirement id —
                  and the adversarial one does not."
                - Editing that role means editing roles/freeze.json in the same
                  commit, with who approved it and why. adversarial-tester is
                  carried in that manifest by digest and a role that moves
                  without it fails CI. This is stated because the work above
                  forces the edit, and because any new role this task introduces
                  needs the same.
                - severity, title and an evidence detail that is not empty are
                  supplied rather than assumed. Neither producer carries a
                  severity or a title, and both can hand back an empty detail —
                  AdversarialExecution allows it explicitly and nfrRunOutput's
                  evidence defaults to the empty string — while
                  defectEvidenceSchema requires a non-empty one. A filing path
                  that passes those through throws instead of filing, on exactly
                  the runs that found something.
                - "The defects are written outside the playbook produces
                  mechanism, under artifacts/defect, and the change says where
                  that code lives. A step writes exactly one declared artifact
                  at one fixed basePath (src/phase/runner.ts) and a fan-out's
                  workers get no produces at all — only its collect step does
                  (src/playbook/graph.ts) — so seven failures cannot be seven
                  declared artifacts, and seven versions of one would be
                  collapsed to one by latestPerId
                  (src/state/escaped-defect-rate.ts). The path is not free
                  either: mpgm status --rates lists artifacts/defect, so a
                  defect written elsewhere is invisible to the rate."
                - "The round trip is driven by the phase rather than by a test
                  asserting it. routeDefect, recordFix and retestDefect already
                  refuse any call that skips an edge, so what is missing is a
                  caller: the change says which component routes a filed defect
                  and on what evidence — src/test/defect.ts leaves that
                  judgement to a person or an agent under ORC-1, so the answer
                  is a role or an operator prompt and not an inference from the
                  evidence — and a test drives a planted failure from filed to
                  verified through the real artifact store, reading each version
                  back off disk."
                - "What this does and does not do to the escaped-defect rate is
                  stated correctly. Filing a defect during a Test run does not
                  make the rate read a figure: it divides by the run's own
                  ChangeMerged events, and a Test phase run emits none, so the
                  rate stays null for that run. The rate becomes readable for a
                  run that both merges and files, and it needs the artifact
                  dating T4.2.7 delivers. A criterion claiming otherwise would
                  be met with a hand-built event fixture."
              dependsOn:
                - T4.3.3
              tracesTo:
                - TST-5
                - ORC-1
                - TST-4
            - id: T4.3.5
              title: M3.2's verification, run
              completionCriteria:
                - "A demo under scripts/demo/ runs the Test phase over a real
                  subject and shows the two legs of M3.2 that never ran: a
                  requirement-coverage report, and one adversarially found
                  defect round-tripped to a fix. M3.2 has three legs and the
                  third — the sample service ready for P4 — did happen; P4 was
                  built on it. T3.2.4 was accepted on the criterion that a
                  defect round-trips through fix and re-test, which an
                  in-process unit test satisfies, and the milestone closed on
                  its tasks rather than on the run."
                - "The demo is operator-run rather than in CI, and the change
                  knows what marks it so. Nothing in package.json annotates a
                  demo as operator-run: every one is listed identically, and the
                  only marker is absence from the check script and from the CI
                  workflow. This demo makes real model calls, which puts it with
                  demo:agent, demo:definition, demo:scope, demo:design and
                  demo:plan — a verification that silently skipped itself would
                  be worse than none."
                - The defect it round-trips is planted, and the demo fails if
                  the adversarial suite does not catch it. A demo reporting
                  success because the suite found nothing proves the phase ran,
                  not that it works, which is the whole difference between M3.2
                  being verified and M3.2 having tasks that closed.
                - "The demo asserts the artifacts on disk and the event log
                  after the run, never a session transcript: a Defect artifact
                  at verified, a coverage report naming verified and unverified
                  requirements, and the gate decision in the log. Artifacts are
                  the only interface between phases and gate truth lives in the
                  log, so a demo reading a transcript asserts against the one
                  thing DESIGN says is not the interface."
                - The subject the suite attacks is stated and is not this
                  working tree by default. nodeTestExecutor runs agent-authored
                  JavaScript with node --test in the project directory it is
                  given, and the subject restriction is documented as not being
                  a confinement boundary.
                - The change reports what the run found about M3.2 rather than
                  quietly closing it. If the phase cannot meet the gate
                  REQUIREMENTS states — all Must-have requirements verified, no
                  open critical or high defects, NFR results within the Scope
                  thresholds — that is the finding, reported rather than worked
                  around by weakening the gate.
              dependsOn:
                - T4.3.1
                - T4.3.4
              tracesTo:
                - TST-1
                - TST-2
                - TST-5
            - id: T4.3.6
              title: An unread trace claim is named once and never again
              completionCriteria:
                - "A trace claim the index could not read is named on every
                  invocation, not only on the one that first read it. Measured
                  rather than asserted: over this repository, mpgm trace
                  --dangling against the working index prints no NOTE line,
                  while the same command against a full rebuild prints 17,
                  naming 16 commits whose Traces: value is a section number
                  rather than an id (DESIGN §4.7, DESIGN §6, PLAN M1.1
                  verification and twelve more). Neither report is wrong about
                  the history; they disagree because one was asked to read it
                  and the other was not."
                - The cause is named rather than guessed. The unread claims are
                  the per-call return of TraceIndexer.update() —
                  unrecognisedTrailers and unindexedTrailerValues, printed by
                  trace() in src/cli/commands.ts ahead of whichever mode was
                  asked for — and nothing persists them. When the recorded
                  commit equals HEAD the method returns both arrays empty
                  (src/trace/indexer.ts), and on the incremental path it
                  accumulates reports only for commits in from..head, so a claim
                  read at T4.2.5 is never mentioned again. trace_nodes,
                  trace_links and trace_meta hold no row for an unread claim.
                - "This is the M4.2 verification leg that does not hold. That
                  milestone asks for a coverage run over this repository's own
                  history that names every commit whose trace claim it could not
                  read, and names none dangling. The dangling half holds
                  identically cold and warm — no citation resolves to nothing,
                  one stated CONV-6 exclusion (T4.2.16) — and the naming half
                  holds only on a first index. The same OBS-1 shape as T4.2.12,
                  T4.2.14 and T4.2.16: a claim written in good faith that cannot
                  be read back."
                - "The change picks between persisting the unread claims as rows
                  keyed by the source commit that carried them and recomputing
                  the report over full history on every trace invocation, says
                  which and why, and prices the one it refused: recomputing
                  walks the whole history on a command that is otherwise
                  incremental, and persisting adds a derived table that must be
                  forgotten when its source is. Keying by source is what
                  CLAUDE.md already requires of this index and is what makes an
                  incremental update equal a full rebuild, so a persisted row
                  inherits the forget path update() already reports as forgotten
                  rather than outliving a rewritten history."
                - Nothing here raises a coverage figure. An unread claim is
                  reported precisely because it was not indexed, and T4.2.5
                  already settled that a value which is not id-shaped is
                  reported rather than indexed; making the report durable must
                  not quietly make the claim count. The 16 commits are not
                  rewritten — the history is what it is, and the section numbers
                  they cite are true sentences that simply do not resolve to a
                  node.
                - The test indexes a repository the test builds, indexes it
                  again with no new commits, and asserts the second call still
                  names every unread claim the first did. A test that rebuilds
                  from an empty index passes today and is the test this defect
                  survived.
              dependsOn: []
              tracesTo:
                - ADR-4
                - TST-2
                - OBS-1
            - id: T4.3.7
              title: A task the plan no longer declares reads blocked forever
              completionCriteria:
                - "A task id the gated Plan artifact no longer declares is
                  reported as superseded rather than counted as a failure.
                  Measured rather than asserted: folded state holds T4.1.4 at
                  status blocked with blocked true, and T4.1.4-review-2 at
                  dispatched, while PLAN.md and the Plan artifact declare
                  T4.1.4a, T4.1.4b and T4.1.4c and no T4.1.4 at all. The split
                  was a PLN-4 adjustment — that requirement names splitting
                  tasks within a milestone as the autonomous, logged case —
                  applied as a document revision, and nothing told the log."
                - "What that costs is named rather than inferred, because every
                  figure below is wrong today and reads plausible. The dashboard
                  shows blocked 1 on a run whose work is done. The run success
                  rate reads 99% (116/117) and the implementer rate 97% (33/34),
                  where in both cases T4.1.4 is the sole failure — aggregate()
                  settles a task as completed plus blocked
                  (src/state/metrics.ts), so a superseded id is a permanent
                  denominator entry that can never complete. The 19 sessions it
                  spent, $50.84, stay in the ledger and should: the work was
                  really done and its successors carry it."
                - The two shapes are distinguished rather than fixed as one.
                  T4.1.4 ended on TaskBlocked after BudgetExceeded steps
                  (max_turns, 2026-09-06), which is a terminal event about a
                  task that no longer exists. T4.1.4-review-2 was dispatched at
                  2026-09-06T15:27:55Z and has no terminal event at all, so it
                  reads dispatched three weeks later — a fold with no way to
                  close it, counted in tasks 128 and excluded from the success
                  denominator. A change closing only the first leaves the
                  dashboard listing a task in flight that is not.
                - "T4.2.15's record-merge is not the answer and the change says
                  why rather than reaching for it: there is no merge to record,
                  verifyOperatorMerge would rightly refuse a sha, and T4.1.4's
                  work landed under three other ids. TaskAttested is equally
                  wrong — the catalog defines it as a plan task completed
                  outside the harness, and these sessions ran inside it.
                  Whatever verb or rule this adds is a third thing and is named
                  as such."
                - "The change picks between an operator verb and the kernel
                  noticing a folded task id the gated Plan artifact does not
                  declare, says which and why, and fails closed. A task id
                  absent from the plan is equally the signature of a mistyped
                  dispatch or a plan regression, so a rule that silently retires
                  anything it cannot find would hide the defect it is meant to
                  surface: what is recorded says which was decided and on whose
                  authority (HIL-5)."
                - The events of T4.1.4 and T4.1.4-review-2 are not rewritten
                  (§6). Anything recorded now is appended with its own later
                  timestamp, and the change says what that does to any figure
                  reading ts ordering.
                - The test folds a run holding a blocked task and a dispatched
                  task under ids the Plan artifact does not declare, and asserts
                  from the log alone that both read superseded, that the blocked
                  count falls to zero, and that the success denominator moves. A
                  test asserting only that an event was appended passes against
                  a record nothing checked.
              dependsOn: []
              tracesTo:
                - PLN-4
                - OBS-1
                - OBS-4
            - id: T4.3.8
              title: The escalated rework round is the one least able to afford itself
              completionCriteria:
                - "A round dispatched on a stronger tier is either funded or
                  refused before it starts, never started and killed part-way.
                  Measured rather than asserted: T4.3.2 blocked on
                  BudgetExceeded kind=cost limit=8 observed=8.0142675, in the
                  rework session dispatched on claude-opus-5 at
                  2026-09-17T15:08:22Z. Its two Sonnet rounds cost $5.64 and
                  $1.06; the Opus round cost $8.01 against the implementer
                  role's costUsd: 8 and was terminated at the cap."
                - "T4.2.13's premise is what fails, and the change says so
                  rather than treating the cap as the defect. That task argued
                  escalation costs nothing beyond the round that was going to be
                  spent regardless -- true of the round count and false of the
                  money, since the same round on a stronger tier cost roughly
                  eight times its predecessors against an unchanged allowance.
                  The escalation itself is not in question: it fires at round
                  === attempts - 1 of 3 and is what T4.2.13 delivered."
                - 'The guard that was supposed to prevent this is named
                  precisely. src/implement/loop.ts states that no separate cost
                  check guards the escalated round because a round exceeding
                  what is left "is refused there" by SessionRunner. It is not
                  refused: src/agent/runner.ts refuses only when
                  remainingCostUsd <= 0, and otherwise dispatches with
                  maxBudgetUsd: ledger.remainingCostUsd. Nothing asks whether
                  what remains can fund the tier about to run, so a round with
                  the full allowance left always starts and is truncated at the
                  cap. The comment is corrected in whichever direction the
                  change settles.'
                - What the kill actually cost is stated, because it is not the
                  round. The Opus session had already committed twice -- 663ff50
                  and e9dcb4b in .mpgm/worktrees/T4.3.2, 1,278 insertions over
                  16 files, answering all three of the second review's blocking
                  findings and passing the full check at 1315 tests -- and was
                  killed before it pushed. So a budget kill this late strands
                  finished work outside the branch, where no review and no CI
                  can see it and only the local worktree holds it. Whether the
                  loop pushes what a killed session committed, or reports it and
                  leaves it, is part of this change and not a separate one.
                - 'The budget being spent is per dispatch, not per task, and the
                  change says which it means. BudgetLedger is constructed inside
                  runTask, so its "one ledger per task: retries share the
                  budget" is about the validation retries inside one dispatch;
                  every review round is a fresh call and a fresh allowance.
                  T4.3.2 spent $21.62 over five sessions -- $14.71 implementer,
                  $6.91 reviewer -- against a role budget of $8, and no figure
                  anywhere was breached. A change that reads the cap as a task
                  bound would be wrong about every task in this log.'
                - "The change picks among guarding escalation on an estimate of
                  what the stronger tier needs, making the allowance
                  tier-relative, and refusing the escalated round outright when
                  the budget is sized for the weaker tier -- and says which and
                  why. An estimate is measured from this log rather than
                  invented. A tier-relative allowance means editing
                  roles/freeze.json in the same commit with who approved it and
                  why. A refusal is logged as a decision: T4.2.13 already
                  forbids silently dropping back a tier, and a refusal nobody
                  can read is the same thing with extra steps. Raising 8 to a
                  number that happens to fit T4.3.2 is not one of the three."
                - The test drives a task to its final rework round with an
                  allowance that cannot fund the escalated tier, and asserts
                  from the log that the outcome distinguishes a round refused
                  before dispatch from a round killed part-way, and that work a
                  killed session committed is not left where only the worktree
                  can see it. A test asserting only that BudgetExceeded was
                  appended passes against today.
              dependsOn: []
              tracesTo:
                - AGT-4
                - AGT-5
                - OBS-1
                - IMP-3
            - id: T4.3.9
              title: A merge conflict is called an agent task and given to nobody
              completionCriteria:
                - "A conflict between a task branch and the trunk reaches
                  something that can resolve it, or is refused with the reason
                  it cannot be. Measured rather than asserted: T4.3.2's run
                  ended with \"'mpgm/T4.3.2' is behind 'main' and merging it
                  conflicts in PLAN.md. Resolving it is a change somebody has to
                  make; until it is made, a pull request for this branch cannot
                  report checks at all.\" The operator resolved it by hand and
                  re-ran the task."
                - The gap is what the code already says rather than an omission
                  nobody had considered. src/implement/merge.ts aborts the merge
                  and throws, and its own comment says the conflict "is a task
                  for an agent, not a state for the kernel to sit in" -- but no
                  path anywhere dispatches that agent. The intent is written
                  down and unimplemented, which is why the run simply stops.
                - "The collision is structural, not bad luck, and the change
                  says so. CLAUDE.md requires a substantive document revision to
                  bump its Status header and update downstream Upstream: refs,
                  so a task that revises DESIGN edits PLAN.md's header, and
                  every filing commit edits that same header. Both land in the
                  same two lines. T4.3.2 was cut from 7202c0b and conflicted on
                  exactly that: main had moved PLAN.md's Status line to v0.22
                  filing T4.3.8, while the branch had moved the next line's
                  DESIGN reference to v0.36 when its own rework bumped that
                  document. Both edits were wanted and neither superseded the
                  other."
                - What it cost is named. The refused run dispatched nothing and
                  merged nothing; the branch could not report checks at all
                  until a human merged the trunk in, and the re-run that
                  followed spent a fresh implement and review cycle on work that
                  had already passed both. Two filings landed on main during
                  this one task's life, so the window is not narrow.
                - The change picks among bringing the trunk into the branch and
                  retrying before refusing, dispatching the rework session with
                  the conflict as the comment already claims happens, and
                  holding filing commits while a branch is live -- and says
                  which and why. The last is a process rule rather than code,
                  and a change choosing it says so instead of implying the
                  kernel enforces it.
                - Auto-resolution by preferring one side is refused and the
                  change says why. Taking the trunk header would have silently
                  dropped the branch's DESIGN v0.36 bump, which is a true claim
                  about a document that branch changed, and IMP-4 requires a
                  deviation to be flagged rather than silently introduced. A
                  conflict outside a document header -- two tasks editing one
                  function -- is not resolvable by any rule this task could
                  state, and must still refuse.
                - The test builds a branch and a trunk that both edit the same
                  document header and asserts the loop reaches a merge with both
                  edits surviving, and a second test puts the conflict in code
                  and asserts it still refuses. A test asserting only that
                  MergeError was thrown passes against today.
              dependsOn: []
              tracesTo:
                - IMP-1
                - IMP-4
                - OBS-1
            - id: T4.3.10
              title: A change two reviewers approved is recorded as one they refused
              completionCriteria:
                - 'A task that runs out of declaration rounds is recorded as
                  what it is, not as a refusal. Measured rather than asserted:
                  T4.3.3 ended on TaskBlocked reading "the review still refuses
                  the change after 4 attempt(s): the change departs from
                  CONV-5", while the two ChangeReviewed events it ended on both
                  carry approved: true. No reviewer refused it. Eight sessions
                  and $16.84 close on a sentence that is false.'
                - "The mechanism is named and the bound is not what is in
                  question. earnsDeclarationRound
                  (src/implement/late-deviation.ts) grants a round when a review
                  approves and every refusal it carries is undeclared-deviation,
                  and src/implement/loop.ts adds that round once per task
                  (extensionSpent). T4.3.3 spent it: review 3 approved with the
                  trace-trailer deviation undeclared, a $0.21 session declared
                  it, and review 4 approved and named a fresh one, CONV-5. The
                  loop comment already argues why that is bounded -- a reviewer
                  reporting a fresh deviation every round would extend the
                  budget forever -- and this task does not reopen it."
                - "What is wrong is the exit. Both the refusal path and the
                  out-of-declaration-rounds path leave through the same
                  stop(\"the review still refuses the change after N attempt(s):
                  \" + decision.reasons) in src/implement/loop.ts, so a change
                  the reviewer passed is reported in the reviewer's name as
                  refused. That sentence is what the CLI prints, what
                  TaskBlocked stores and what the dashboard shows, and an
                  operator deciding what to do next reads it first. A change
                  approved and held for want of a declaration is a different
                  fact from a change the gate refused, the same distinction
                  T4.2.15 drew for an operator override (HIL-5)."
                - 'The merge-gate refusal rate is **not** the defect and the
                  change says so rather than "fixing" it. gate-rates.ts counts a
                  review as a refusal on !approved ||
                  undeclaredDeviations.length > 0, and the comment above it
                  states the reason: the loop dispatches a fresh session on
                  both, so both are refusals the change was sent back for.
                  BudgetExceeded adds no count of its own there. A change that
                  alters those counts is changing a decision T4.2.2a made
                  deliberately and must say why.'
                - Whether blocking is the right outcome at all is answered
                  rather than assumed. IMP-4 requires a deviation to be flagged
                  rather than silently introduced, so merging a change with one
                  outstanding is not obviously available; but the change says
                  whether an approved change with an undeclared deviation
                  blocks, merges with the deviation recorded against it, or goes
                  to the operator, and defends the choice. Recording it
                  accurately is required either way, which is why that is the
                  first criterion and this is not.
                - The test drives a task to an approval carrying an undeclared
                  deviation, spends the declaration round, gets a second
                  approval naming a different one, and asserts from the log
                  alone that the recorded outcome does not say the review
                  refused the change. A test asserting only that TaskBlocked was
                  appended passes against today.
              dependsOn: []
              tracesTo:
                - IMP-3
                - IMP-4
                - OBS-1
                - HIL-5
            - id: T4.3.11
              title: Three commits in 337 claim to verify anything
              completionCriteria:
                - "Requirement coverage reflects what this repository actually
                  checks, or says plainly why it cannot. Measured rather than
                  asserted: over main, 50 commits carry Traces: and exactly 3
                  carry Verifies:, the only key TraceIndexStore.coverage counts
                  (CLAUDE.md, Documents). Coverage therefore reads 2 of 84 --
                  NFR-6 from 0f374ab, TST-3 from 90752e0 and d39639a -- across a
                  repository with 1,323 passing tests. The figure is not
                  measuring how much is verified; it is measuring how often
                  somebody wrote one word."
                - "T4.3.3's own delivery is the worked case and is named rather
                  than generalised from. 3ce931b, the commit introducing
                  phases/test.yaml, the no-open-defects criterion kind and
                  roles/nfr-scoper.md, carries no trace trailer at all and
                  resolves to no trace node. c22812c and 26e7467 carry Traces:
                  TST-1, TST-2, EXT-3 where the work they add is what checks
                  TST-1 and TST-5. So the phase that computes requirement
                  coverage landed on main verifying nothing, and TST-1 and TST-5
                  still read UNVERIFIED."
                - The review did see it, four times, and a declaration is why it
                  merged anyway. Every one of T4.3.3's last four reviews
                  approved while naming the trailer convention as an undeclared
                  deviation, each in different words; each was declared rather
                  than fixed, which IMP-4 permits, until a reviewer stopped
                  rephrasing it. That is the mechanism T4.3.10 describes, and
                  this task is what it let through rather than a second report
                  of it.
                - The Test gate is **not** broken by this and the change says so
                  rather than "fixing" it. phases/test.yaml states in its own
                  description that "all Must-have requirements verified" (TST-2)
                  is deliberately not among the criteria it checks, because
                  requirementCoverageReport needs a quarantine ledger and the
                  whole Scope list no nfr node supplies, and it checks the
                  narrower nfr-coverage rows instead. Nothing in the gate reads
                  the 2-of-84 figure today. A change asserting the gate is wrong
                  has misread it.
                - "The change picks among requiring Verifies: of the implementer
                  role, having artifacts declare verification, and accepting
                  coverage as forward-only from a stated commit -- and says
                  which and why. The second is already available:
                  extractArtifactLinks reads a verifies key off artifact data
                  (src/trace/links.ts), so an artifact can make the claim a
                  commit did not. The third is what the append-only history
                  forces if neither of the others reaches backwards: 337 commits
                  are not rewritten, so a change claiming to raise coverage over
                  past work says how. Requiring the trailer is not free either,
                  and the change says what an implementing session is supposed
                  to know: whether its work verifies a requirement or merely
                  serves one is a judgement the role was asked for four times in
                  one task and did not give."
                - "The test asserts coverage over this repository own history,
                  not over a fixture: that the figure rises above 2, or that the
                  report states the exclusion it is reporting under. A test over
                  a synthetic repository passes while the real coverage still
                  reads 2 of 84, which is the test this defect survived."
              dependsOn: []
              tracesTo:
                - TST-2
                - ADR-4
                - IMP-4
                - OBS-1
            - id: T4.3.12
              title: A verification claim cannot be withdrawn once written
              completionCriteria:
                - "A Verifies: claim its own author has retracted stops counting
                  as coverage, or the coverage report names the claim source so
                  a reader can judge it. Measured rather than asserted: commit
                  627e6cd (T4.3.5) carries Verifies: TST-1, TST-2, TST-5 while
                  that same change reports, in its demo's section 2 finding and
                  in CLAUDE.md, that the Test phase cannot report TST-2
                  requirement coverage at all. 6b80e01 retracted the two wrong
                  ids in the log, which is all the log can do;
                  extractCommitLinks still reads 627e6cd as verifying them,
                  links are keyed by the source commit that wrote them, and
                  TraceIndexStore.coverage marks a requirement verified on
                  verifiedBy.length > 0 (src/trace/index-store.ts). So the index
                  reads TST-1 and TST-2 verified off a commit whose change says
                  they are not, and no later commit can say otherwise."
                - This is not T4.3.11 restated and the change says why. T4.3.11
                  is that too few commits claim to verify anything, so the
                  figure reads 2 of 84 and understates what is checked; this is
                  the opposite error, a claim that is wrong and cannot be
                  withdrawn, so the figure overstates it. A change that only
                  raises coverage makes this worse, because every claim it adds
                  is equally final.
                - Nothing is deleted from history and the change does not
                  pretend otherwise. The index is derived from commit trailers
                  and artifact frontmatter and is rebuildable (CLAUDE.md,
                  Architecture invariants), so a retraction is a row read out of
                  a later commit or artifact, never an edit to an earlier one,
                  and it must survive a full rebuild identically to an
                  incremental update.
                - The change picks between a trailer the indexer reads as
                  withdrawing a named claim by its source commit and a coverage
                  report that names each verifying source so a reader judges it,
                  says which and why, and prices the one it refused. A
                  retraction that anyone can write is also a way to launder a
                  figure downward, so what is recorded says who withdrew the
                  claim and why (HIL-5), the same standard an operator override
                  already meets.
                - "The test indexes a history where one commit claims Verifies:
                  X and a later one withdraws it, and asserts coverage reports X
                  unverified with the withdrawal named in the report. A test
                  over a fixture where the claim was never written passes
                  against today and is the test this defect survived."
              dependsOn: []
              tracesTo:
                - TST-2
                - ADR-4
                - OBS-1
                - HIL-5
            - id: T4.3.13
              title: A convention only CLAUDE.md states cannot be declared
              completionCriteria:
                - A deviation the reviewer reports can be declared by the author
                  whatever document states the rule, or the reviewer cannot
                  report a rule the author had no way to name. Today neither
                  holds. undeclaredDeviations (src/context/conventions.ts) keys
                  a declaration against a finding by conventionIdOf(entry) ??
                  entry.trim(), and conventionIdOf reads a leading id of the
                  shape CONV-1. kb/conventions.md registers CONV-1 to CONV-7 and
                  nothing else, so a rule stated only in CLAUDE.md has no id,
                  the key falls back to the reviewer prose, and the author
                  writes its declaration before the review exists and so cannot
                  reproduce that prose. The declaration is unwritable, not
                  merely unwritten.
                - "Measured, not asserted: T4.3.5 was blocked twice on this,
                  across 16 sessions and $37.12. Both TaskBlocked reasons quote
                  CLAUDE.md, Documents rules -- the trace-trailer paragraph rule
                  and the Verifies: semantics -- and four of the eight
                  ChangeReviewed events carry approved: true. The CONV-N
                  findings in those same review lists were declarable and were
                  closed; only the id-less ones survived every round to exhaust
                  the budget."
                - "The declaration round makes it terminal rather than merely
                  awkward. earnsDeclarationRound grants one extra round per task
                  and implement/loop.ts spends it once (extensionSpent), so a
                  finding that cannot be matched returns unchanged in the next
                  round with no round left to answer it in: BudgetExceeded{kind:
                  reviews, limit: 4} fired on both runs with the change
                  approved. The grace is deliberately not elastic and must not
                  become so; the fix belongs where the key is computed or where
                  the rule is defined, not in the budget."
                - IMP-4 says conventions are defined in the knowledge base and
                  that deviations MUST be flagged rather than silently
                  introduced. A rule the reviewer enforces from CLAUDE.md is
                  enforced from outside the place IMP-4 names, against a
                  flagging mechanism keyed to that place's ids. So the change
                  decides where the binding conventions live and makes one
                  answer true, rather than leaving two documents both binding
                  and only one nameable.
                - "This is not T4.3.10 restated. T4.3.10 is that
                  computeGateRates counts an approving review carrying an
                  undeclared deviation as a refusal, which that module does
                  deliberately and says why; it is a figure being read
                  correctly. This is a task nobody can unblock: the change is
                  approved, the remedy the loop asks for cannot be written, and
                  the work stops. A change that only corrected the rate would
                  leave T4.3.5 exactly as stuck."
                - The change picks between giving the CLAUDE.md rules ids in the
                  knowledge base so they are declarable, constraining the
                  reviewer to cite only registered conventions, and having the
                  loop treat a finding repeated unchanged after a declaration
                  round as declared. It says which and why, and prices the ones
                  it refused. The third alone would let any undeclared deviation
                  through on repetition, which is the elasticity the grace is
                  deliberately not, so a change that takes it says what stops
                  that.
                - The test drives a review that reports an id-less rule with the
                  author declaring it, and asserts decideMerge does not refuse
                  for undeclared-deviation. A test where the reviewer cites
                  CONV-N passes against today and is the test this defect
                  survived.
              dependsOn: []
              tracesTo:
                - IMP-4
                - IMP-3
            - id: T4.3.14
              title: A transient network failure while polling CI kills the run rather than
                being retried
              completionCriteria:
                - A transport failure asking CI for a verdict is retried with
                  backoff and, on exhaustion, becomes a refusal that names the
                  branch and its worktree. Today it ends the process. ghCli
                  (implement/github-checks.ts) wraps every execFile rejection as
                  GitHubChecksError; fetchCheckRuns does not catch it;
                  awaitChecks (implement/checks.ts) calls options.poll() at the
                  top of an unguarded for(;;) with no try around it; and no
                  caller anywhere outside that module catches GitHubChecksError
                  -- implementTask does not, and cli/commands.ts's implement
                  wraps the call in try/finally with no catch. The rejection
                  escapes to the top and Node prints a stack trace. There is no
                  retry or backoff on this path at all.
                - 'NFR-1 already requires the fix: "a failed model/tool call
                  MUST retry with backoff and escalate on exhaustion, never
                  silently drop a task". A CI poll is a tool call, one TLS
                  handshake timeout drops the task, and nothing escalates. This
                  is not a gap in the requirements, it is a path that never met
                  them.'
                - "Measured on a live run, not supposed. T4.3.9 crashed with
                  GitHubChecksError: gh api --paginate --slurp
                  repos/siajasl/mpgm/commits/e886d5f/check-runs failed:
                  net/http: TLS handshake timeout, thrown from ghCli through
                  fetchCheckRuns, awaitChecks, repairUntilGreen and
                  implementTask to bin/mpgm.mjs. It cost only a re-invoked round
                  because the rework had already committed and pushed; the same
                  timeout during that session would have ended the run with the
                  work in the worktree alone, which is the T4.3.2 shape the
                  escalation guard was built to stop and does not cover, because
                  this is not a budget."
                - The distinction is already drawn sixty lines away and not
                  applied here. checkRunLog catches its own api rejection with
                  the comment that a log which "has expired or been redacted is
                  not a reason to abandon the repair", while the poll that
                  decides whether anything merges does not. The change makes the
                  same judgement in the place it matters more, rather than
                  inventing a new one.
                - 'It must not weaken "absence is not success" (IMP-2,
                  implement/checks.ts). A check that failed, is pending, was
                  skipped or was never configured all still block. What this
                  task separates is the absence of a check from the absence of
                  an answer: a transport error is not a verdict of any kind, and
                  retrying it is not retrying a red one. A change that made a
                  red verdict retryable has done the opposite of what is asked.'
                - "The observed failure exited non-zero with stdout \"[]\", so a
                  shape that parses was on hand and discarded. The change must
                  not start reading a failed command's stdout as an answer: an
                  empty array here is indistinguishable from a repository with
                  no checks, which awaitChecks' grace period would then settle
                  as no-checks and the gate would refuse a branch whose CI was
                  green. Say why whatever is read is safe to read."
                - The change picks between a bounded retry inside the poll
                  provider, tolerating N consecutive poll rejections inside
                  awaitChecks against its existing deadline, and catching at
                  implementTask so any provider rejection becomes a blocked
                  result. It says which and prices the ones it refused; the
                  third alone would turn a one-second blip into an abandoned
                  task, which is the outcome this task exists to stop, so a
                  change that takes it says what retries first. Whichever is
                  chosen, the retries are bounded and the exhaustion is logged
                  (OBS-1), not swallowed.
                - "The test drives a poll that rejects once and then answers,
                  and asserts the run continues to the real verdict; and a poll
                  that rejects past the retry bound, asserting a blocked result
                  naming the branch rather than a rejected promise. Both fail
                  against today: the first because the rejection escapes the
                  loop, the second because nothing on this path produces a
                  blocked result. A test that only asserts a green poll merges
                  is the test this defect has always passed."
              dependsOn: []
              tracesTo:
                - NFR-1
                - IMP-2
                - ORC-5
            - id: T4.3.15
              title: Cache token counts are dropped, so the reported token figure is not what
                the run was billed for
              completionCriteria:
                - A session's cache-read and cache-creation input tokens are
                  recorded and reported alongside its uncached input. Today they
                  are discarded. usageOf (agent/claude-provider.ts:237)
                  destructures only input_tokens and output_tokens off the SDK
                  result's usage object; cache_read_input_tokens and
                  cache_creation_input_tokens are present on it and are read by
                  nothing. TokenUsage carries three fields, BudgetLedger sums
                  inputTokens + outputTokens (agent/budget.ts:61), and
                  SessionUsage persists that sum, so no consumer can see a cache
                  hit even in principle.
                - 'OBS-2 already requires the fix: "the harness MUST track and
                  report cost (tokens, spend), latency, and success/retry rates
                  per phase, per agent role, and per run". A cache-read token is
                  an input token that was billed at a different rate, so a
                  figure that omits the class entirely does not report tokens --
                  it reports one of three kinds and calls that the total. This
                  is not a gap in the requirements, it is a path that never met
                  them.'
                - "Measured, not supposed. e3e91a8 reordered assembled context
                  so the project-stable sections lead, specifically to earn a
                  prefix cache hit across a task's own implement, review, rework
                  and repair rounds, and its own commit body states the revert
                  condition: \"the honest check is cache_read_input_tokens
                  across a rework round, and if it does not move this should be
                  reverted\". Nothing records that field, so the condition
                  cannot be evaluated either way. T4.3.14 ran nine sessions on
                  one task at $11.42 with no way to say whether any of it was a
                  cache hit."
                - "The change must not restate the sum it replaces. BudgetLedger
                  enforces a token budget (AGT-4) and a cache-read token is
                  cheaper than an uncached one, so folding cache reads into the
                  same total silently tightens every budget in the project
                  against tokens the run was barely charged for. The change says
                  whether the budget counts them, and prices what it chose: a
                  budget that ignores cache reads understates real context size,
                  one that counts them at face value overstates spend. Either is
                  defensible, neither silently."
                - The existing cost figure must not move. costUsd comes from the
                  SDK's total_cost_usd and already prices cache reads at their
                  own rate, so spend is correct today and only the token
                  breakdown is wrong. A change that starts computing cost from
                  token counts has replaced a billed number with an estimate,
                  which is worse than the gap it closes.
                - mpgm status --metrics reports the new fields per phase, role
                  and run, the way it already reports inputTokens and
                  outputTokens (OBS-2 names all three scopes). A change that
                  records the fields in the event log and leaves them unreadable
                  by the operator has moved the gap rather than closed it.
                - Older SessionUsage events have no cache fields and must stay
                  readable. The log is append-only and the projector folds every
                  event ever written, so the absent fields read as unknown
                  rather than as zero -- a run that predates this change had
                  cache reads nobody recorded, and reporting them as zero would
                  assert something false about it. Say which of the two the
                  schema version means.
                - "The test asserts a provider result carrying
                  cache_read_input_tokens reaches SessionUsage with that value
                  intact, and that a pre-change event lacking the fields still
                  folds. Both fail against today: the first because usageOf
                  drops the field, the second because there is no field to omit.
                  A test that only asserts the existing two counts still
                  round-trip is the test this defect has always passed."
              dependsOn: []
              tracesTo:
                - OBS-2
                - NFR-2
            - id: T4.3.16
              title: An advisory published after a branch is cut blocks it, so every task pays
                for dependency drift it did not cause
              completionCriteria:
                - A dependency advisory a branch did not introduce does not
                  block that branch, or it blocks it as an identified drift
                  refusal that names the advisory and says the branch is not its
                  author. Today it is indistinguishable from a finding the
                  change caused. The CI scan job runs `npm audit
                  --audit-level=high` (.github/workflows, "Dependency audit",
                  SAF-5) against the whole dependency tree with no floor on
                  advisory age and no comparison against the merge base, and
                  checks.ts maps `^scan\b` to the scan kind, so the gate reads
                  one refusal with no way to tell drift from a regression.
                - Measured twice in two weeks, both times on a branch that
                  touched no dependency. 9809a24 (T4.3.14) is a repair round
                  inside a task about CI polling that bumped hono, ip-address,
                  proxy-addr, qs and source-map-js across seven advisories --
                  $0.62 and 35 minutes of a session spent on work the task did
                  not ask for. 94e660d did the same for GHSA-6qxp-vccf-f47h
                  against @modelcontextprotocol/sdk, which reaches this project
                  transitively through @anthropic-ai/claude-agent-sdk and
                  blocked two unrelated PRs at once. Neither branch declared the
                  package it was made to bump.
                - "SAF-5 is not weakened. It requires agent-generated code to
                  pass dependency audit before every merge, and it must keep
                  doing so: a change that lets a branch merge with a known
                  high-severity advisory unfixed has broken the requirement
                  rather than the drift. What this task separates is **who the
                  finding is about** -- an advisory against a package the branch
                  added or whose version it moved is the branch's, and one
                  published against a version the merge base already had is the
                  project's. Both still have to be fixed; only one is the
                  running task's business."
                - It must not become a way to merge past a real finding. The
                  merge base is a moving reference an agent could advance, so
                  whatever is compared against is read from the trunk rather
                  than from the branch under review, and a branch that edits
                  package.json or package-lock.json gets no exemption at all --
                  that is the diff that introduces a dependency finding. Say how
                  a branch is prevented from widening its own exemption.
                - "The drift still gets fixed, and by something. A refusal
                  nobody acts on is a red trunk that every later branch
                  inherits, which is the state this task starts from. The change
                  says what closes a drift finding -- a task the harness files
                  against itself, a scheduled job, or the next session that
                  touches dependencies deliberately -- and prices the ones it
                  refused. Doing nothing is not one of them: both measured
                  instances were fixed only because an operator or a repair
                  round noticed."
                - The repair round must stop being the place this lands.
                  repairUntilGreen dispatches a session per red kind, and a
                  drift refusal sends an implementer to read an advisory about a
                  package its task never mentions -- the T4.3.14 shape, where
                  the session correctly diagnosed "none introduced by this
                  task's diff" and then fixed it anyway because that was the
                  only way to go green. A change that leaves the repair round
                  funding this has moved nothing.
                - The test indexes a branch whose diff touches no manifest
                  against a trunk carrying a high-severity advisory, and asserts
                  the branch is not refused as its author; and a branch that
                  adds a dependency carrying one, asserting it is refused. Both
                  fail against today, the first because the audit reports the
                  same refusal either way, the second because there is nothing
                  that distinguishes it. A test that only asserts a clean tree
                  passes the audit is the test this defect has always passed.
              dependsOn: []
              tracesTo:
                - SAF-5
                - IMP-2
            - id: T4.3.17
              title: A task re-invoked after it blocks gets a fresh review budget, resetting
                the guards that blocked it
              completionCriteria:
                - A task's review budget, its declared deviations and its
                  one-time declaration extension survive re-invocation, or the
                  loop says plainly that it is starting a new attempt and why
                  that is allowed. Today all three reset silently. implementTask
                  (implement/loop.ts) initialises declaredSoFar, extensionSpent
                  and attempts as locals at the top of the review loop, and
                  nothing reads prior rounds from the event log to seed them.
                - 'The code already states the property it does not hold. The
                  comment above those three declarations reads: "Both live
                  outside the loop because both are facts about the task, not
                  about a round." They live outside the round loop and inside
                  the invocation, so they are facts about the invocation. The
                  fix is to make the comment true, not to delete it.'
                - "Measured, not supposed, five times in one session. T4.3.16
                  merged only because three successive invocations each granted
                  a fresh budget of three rounds: invocation 1 ended at
                  BudgetExceeded{kind:'escalation'} refusing a $22.28 opus
                  round; invocation 2 ended when its session died; invocation 3
                  merged on its own review 3. Within any single invocation the
                  task would have blocked. T4.3.9 was restarted after an
                  accidental kill and came back as T4.3.9-review rather than
                  -review-3. The reset is load-bearing today, which is the
                  uncomfortable part and the reason to decide it deliberately."
                - It defeats T4.3.8 by accident, which is the sharpest
                  consequence. The escalation guard refuses a final-round model
                  escalation whose estimated cost exceeds the role budget,
                  before dispatch, because T4.3.2 lost two finished commits to a
                  mid-round cap. A re-invocation makes round 1 not-final, so the
                  guard does not fire and the same work proceeds on the cheaper
                  model with a full budget again. Nothing records that a guard
                  was bypassed, because from the loop's point of view nothing
                  was.
                - "The declaration state loses accumulated work rather than
                  merely resetting a count. Measured on T4.3.16: invocation 2
                  review 2 approved with CONV-1 and CONV-9 declared and CONV-5
                  outstanding; invocation 3 review 1 approved with CONV-5
                  declared and CONV-1 and CONV-9 back to undeclared. The branch
                  had not changed. A declaration an earlier invocation paid a
                  round for was discarded, and a round was spent re-earning it."
                - "The change does not make a blocked task permanently
                  unstartable. An operator must be able to resume a task after
                  fixing what blocked it -- raising a role budget, fixing CI,
                  amending a document -- and ORC-5 requires resume after a crash
                  to lose nothing. What this task asks is that continuing be
                  distinguishable from starting over: a resumed task says which
                  round it is on, and a deliberately restarted one says an
                  operator asked for that. A change that simply refuses the
                  second invocation has broken resume and must say why that is
                  right."
                - The budget is recoverable from the log, so the change does not
                  need new state. ChangeReviewed is appended once per round
                  under the task id, and implement/loop.ts already folds
                  SessionUsage and ChangeReviewed for round cost accounting --
                  the same read seeds the round number, the declared set and
                  whether the extension was spent. A change that adds a second
                  store for this has made the event log not authoritative
                  (ADR-4).
                - The test drives two invocations of the same task against one
                  log, the first exhausting its rounds, and asserts the second
                  does not start from round 1 with an unspent extension and an
                  empty declared set. It fails against today in all three
                  respects. A test that only asserts one invocation counts its
                  own rounds correctly is the test this defect has always
                  passed.
              dependsOn: []
              tracesTo:
                - IMP-3
                - ORC-5
                - OBS-1
            - id: T4.3.18
              title: A drift exemption is granted at the fork point, so an advisory the trunk
                has already fixed is answered by nobody
              completionCriteria:
                - An advisory exempted from blocking a branch is one something
                  else will actually answer for. Today one class is answered by
                  nothing. classifyAudit compares against the fork point --
                  resolveBase derives it with git merge-base and
                  trunkAdvisories(baseSha) materialises that commit's manifests
                  (implement/audit-drift.ts, scripts/audit-drift.mjs) -- while
                  the scheduled trunk job audits the trunk tip. An advisory
                  present at the fork point and already fixed on the tip is
                  therefore exempted on the branch and absent from the trunk
                  job's report.
                - "DESIGN already records this as accepted rather than absent,
                  which is what makes it a task and not a finding: §9 decision
                  16 states the hole, says it is narrow because a merge
                  ordinarily picks up the trunk's fixed lockfile, and defers it.
                  SAF-5 as amended says the merge check answers for what a
                  change introduces and a standing check for what it inherits;
                  this class is inherited and answered by neither, so the
                  requirement is not met for it."
                - "The fix must not become \"compare against the tip\". The fork
                  point is deliberate: comparing against a moving tip makes the
                  exemption depend on trunk traffic rather than on the branch,
                  which is the defect T4.3.16's second review reproduced and the
                  merge-base derivation exists to stop. A change that
                  reintroduces it has traded this hole for that one and must say
                  so if it means to."
                - "It must not weaken what the exemption already refuses. A
                  manifest-touching branch still gets no exemption, an
                  unmakeable comparison still grants none, and the floor is
                  still clamped so a workflow can only lower it. The containment
                  check against the hardcoded TRUNK_REF stays: whatever is
                  compared must still be unreachable from the branch's own
                  diff."
                - The change picks between narrowing the exemption to advisories
                  present at both the fork point and the tip, having the trunk
                  job audit the fork points of open pull requests as well as the
                  tip, and reporting the difference so a human sees what fell
                  between. It says which and prices the ones it refused -- the
                  first is the smallest and costs a second audit per run; the
                  second makes a scheduled job depend on open pull requests,
                  which is a new coupling.
                - The test builds a trunk whose tip has fixed an advisory its
                  earlier commit carried, branches from that earlier commit
                  without touching a manifest, and asserts the advisory does not
                  pass unanswered -- either it blocks the branch or it appears
                  in what the trunk side reports. It fails against today, where
                  the branch exits 0 and the trunk audit is clean. A test over
                  an advisory present at both commits is the test this hole has
                  always passed.
              dependsOn: []
              tracesTo:
                - SAF-5
                - IMP-2
            - id: T4.3.19
              title: Only the dependency audit distinguishes drift; static analysis and secret
                scanning still refuse the next branch
              completionCriteria:
                - Every leg of SAF-5 attributes a finding before refusing a
                  branch for it, or the legs that do not say why they need not.
                  T4.3.16 fixed one of three. SAF-5 names static analysis,
                  dependency audit and secret scanning; scripts/audit-drift.mjs
                  covers the second, and the other two compare nothing against
                  the trunk.
                - Measured for static analysis, not supposed. The CodeQL alert
                  js/unnecessary-use-of-cat against src/role/freeze.test.ts:239
                  has been open on refs/heads/main since 2026-08-24 -- six weeks
                  at the time of filing -- and is carried by no branch's own
                  diff. The `CodeQL` check reports "new alerts in code changed
                  by this pull request", so a pre-existing alert does not block
                  today; what is unestablished is whether that holds for every
                  shape of finding, and nothing in this repository asserts it.
                  The task starts by measuring which of the two legs actually
                  drift and says so, rather than assuming both do.
                - Secret scanning is the opposite shape and must be read
                  correctly. scripts/scan-secrets.mjs walks `git ls-files` --
                  every tracked file, not a diff -- so a secret committed on the
                  trunk fails the scan on every branch cut after it, none of
                  which introduced it. That is drift with no attribution at all,
                  unlike CodeQL, which has one. The two legs therefore need
                  different answers and the change says which each gets.
                - "A secret must not become exempt because it is old. This is
                  where the dependency-audit analogy breaks and the change must
                  say so: an unpatched advisory on the trunk is a known risk
                  being tracked, while a committed credential is already
                  disclosed and the remedy is rotation, not a scheduled ticket.
                  A change that gives secret scanning the same drift exemption
                  the dependency audit got has made the worst leg the most
                  permissive."
                - It must not weaken T4.3.16's own guarantees or duplicate its
                  machinery. Whatever is compared against is read from the trunk
                  and not from anything the branch's diff can edit, the
                  comparison fails closed, and a branch that touches the files a
                  leg scans gets no exemption for that leg. If the attribution
                  belongs in one place for all three legs, the change says so
                  and moves it rather than writing a third copy.
                - The test drives a branch whose diff introduces no finding
                  against a trunk carrying one in each leg under examination,
                  and asserts the stated outcome per leg -- exempt-and-reported,
                  or blocking with the reason naming the trunk as its source. It
                  fails against today for any leg the change says should
                  attribute and does not. A test that only exercises the
                  dependency audit is the test T4.3.16 already passes.
              dependsOn: []
              tracesTo:
                - SAF-5
                - IMP-2
            - id: T4.3.20
              title: probe:sdk fails on the design schema, so the cheap canary CLAUDE.md says
                to run first is red
              completionCriteria:
                - npm run probe:sdk passes for every registered output schema,
                  or the one it cannot satisfy is named in the script's own
                  output as a known gap with the reason. Today the design schema
                  fails and the run reports FAIL, so the first thing CLAUDE.md
                  tells a session to run when a live demo fails in the SDK layer
                  is itself failing, and a real regression would be
                  indistinguishable from the standing failure.
                - 'The failure is content, not wiring, and the task must not be
                  read as an SDK problem. designSchema (src/schemas.ts) refines
                  on crossCutting covering every concern DSG-2 names, refusing
                  with "the design must address every cross-cutting concern
                  DSG-2 names: ..." (authn among them). A minimal probe session
                  does not produce a design addressing all of them, so the
                  schema rejects a response the session was never asked to make
                  complete.'
                - Measured rather than supposed, twice in one session, and the
                  same run billed real calls across the other schemas
                  successfully -- so this is one schema's refinement against one
                  minimal prompt, not auth, not transport, and not the Agent SDK
                  wiring CLAUDE.md lists above it.
                - The change picks between giving the design probe a prompt that
                  can satisfy the refinement, probing the design schema with a
                  fixture rather than a live call, and recording it as a known
                  exclusion the script reports as such. It says which and prices
                  the ones it refused. The third is a real option and the
                  cheapest, but a probe that excludes a schema proves nothing
                  about it, so a change that takes it says what then covers the
                  design path.
                - It must stay cheap. The probe exists because it is seconds and
                  cents against a whole milestone demo, and that is why
                  CLAUDE.md puts it first. A change that makes the design probe
                  a full design generation has replaced the canary with the
                  thing the canary was for.
                - The test asserts the probe reports no failure for a schema it
                  claims to cover, and names any it excludes. It fails against
                  today because the run reports FAIL for design with nothing
                  recording that as expected. A test that only asserts the probe
                  runs is the test this has always passed.
              dependsOn: []
              tracesTo:
                - TST-1
                - OBS-1
            - id: T4.3.21
              title: A verification demo breaks on runner drift and the next branch to run is
                the one that goes red for it
              completionCriteria:
                - A check in a milestone verification demo that fails for a
                  reason no branch introduced is attributed to something other
                  than the branch that happened to run next, or the demos say
                  why they need no such attribution. This is the same class
                  SAF-5 and T4.3.16 settled for dependency advisories -- the
                  merge check answers for what a change introduces, a standing
                  check over the trunk answers for what it inherits -- and demo
                  checks have the merge limb with nothing on the other side.
                - "Measured on this session, not supposed. demo:release step 6
                  asserted that re-assembling an unchanged tree reproduces its
                  digest, which docker build does not promise. The assertion's
                  own comment said so, and so do contracts/release.deliver.md
                  and releaseDeliverContract. main's CI last ran green on
                  2026-10-07; nothing pushed to main for 27 days; the first
                  branch to run CI after that was a lockfile-only dependency fix
                  (#177), and it went red on the test kind for a demo it did not
                  touch. The repair landed as #178. The cost was not the fix but
                  the diagnosis: a red test on a branch is indistinguishable
                  from a real regression until someone reads the log."
                - "The trunk side is the gap, and the fix is not to run less.
                  ci.yml fires on push to main and on pull_request, so a trunk
                  whose last push was 27 days ago is a trunk nothing has
                  verified for 27 days, while the environment the demos run
                  against (ubuntu-latest, its docker, its daemon behaviour)
                  moves weekly. T4.3.16 built exactly this backstop for one leg:
                  a scheduled trunk-only audit that raises a tracked work item
                  (dependency-audit-trunk.yml), which fired unattended for four
                  weeks and filed issue #176. Nothing equivalent watches whether
                  the demos still pass on an untouched trunk."
                - The change picks between a scheduled trunk run of the
                  verification demos that raises a tracked work item the way
                  T4.3.16 does, having the loop distinguish a check that also
                  fails on the merge base from one the branch introduced, and
                  declaring that demo checks need no attribution because a demo
                  must hold on any runner at any time. It says which and prices
                  the ones it refused. The third is a real position and the
                  cheapest, but it is a claim about every existing demo, so a
                  change that takes it says what makes that true rather than
                  asserting it.
                - "It must not make a red check cheaper to ignore. A demo
                  failure that is drift still has to be answered by something --
                  the trunk job, a filed task, a human reading a failed run --
                  and a change that merely exempts the branch and logs the rest
                  has moved the defect, not fixed it, which is the hole T4.3.18
                  already names on the dependency leg. Absence is not success
                  (IMP-2): a demo that is skipped, quarantined or made
                  conditional on the runner reports nothing, and a verification
                  that silently skipped itself is worse than none."
                - "The second, narrower leg is why nobody caught it: three
                  places in the repository stated the guarantee correctly and
                  the assertion contradicted all three, one of them the comment
                  directly above it. Nothing cross-checks what a demo asserts
                  against the contract it verifies, and this defect was found by
                  a branch going red rather than by a reader. The change says
                  whether that is in scope and, if not, what would have caught
                  it."
                - "The test drives a verification demo whose failure the branch
                  did not cause -- the merge base fails the same check -- and
                  asserts the outcome the change states: either the branch is
                  not the thing blamed for it, or the failure is raised against
                  the trunk as well. It fails against today, where the branch
                  alone goes red and the trunk is never asked. A test that only
                  asserts a demo passes on a clean tree is the test this has
                  always passed."
              dependsOn: []
              tracesTo:
                - TST-1
                - IMP-2
                - MNT-1
            - id: T4.3.22
              title: A task whose last allowed round cleared review but did not merge can
                never be resumed
              completionCriteria:
                - "A task whose final allowed review round approved with nothing
                  undeclared, but which did not merge, can be carried to a merge
                  by re-running it once whatever stopped the merge is fixed, or
                  the loop says what will carry it and that thing works. Today
                  it cannot. T4.3.17 seeds the review budget from the log, and
                  its guard in src/implement/loop.ts refuses any invocation
                  whose budget is spent unless an operator redirect authorizes
                  one more round, but continuationAuthorized is gated on
                  !priorBudget.lastRoundAllowed. So a task whose last allowed
                  round cleared review is refused on every later invocation: a
                  redirect cannot reopen it, and fixing the merge-side cause --
                  a dirty or diverged trunk, a failed fetch, a real content
                  conflict -- and re-running refuses again, forever. The refusal
                  message names mpgm record-merge, which only fits a change an
                  operator has already merged by hand; for one nobody has merged
                  there is no lever at all."
                - "Found by the reviewer of T4.3.17 itself, in both of its
                  approving rounds, not supposed. Its first approving review
                  inverted both halves of the lastRoundAllowed branch (the gate
                  and the message selector) and all 83 tests in rework.test.ts
                  and review-budget.test.ts still passed: lastRoundAllowed is
                  asserted only as a field of priorReviewBudgetOf, and nothing
                  drives implementTask into the state where the guard picks that
                  arm."
                - The misclassification makes it worse, and the change must
                  account for it rather than inherit it. review-budget.ts
                  documents that a round decideMerge refused as review-is-stale
                  is appended to the log as approved with nothing undeclared,
                  and the replay cannot tell it from a round decideMerge
                  actually allowed, because the tip it compared against is never
                  logged. So a stale-ref round that happens to be a task's last
                  allowed round reads as lastRoundAllowed, and the resumed
                  invocation tells the operator review has nothing left to do
                  when review is exactly what is missing -- and refuses the
                  redirect that would have bought it.
                - "The change picks between letting a re-run whose last round
                  cleared review retry the merge alone -- re-reading checks and
                  the gate against the current tip, with no new review session
                  -- letting an operator redirect reopen such a task for one
                  round the way it reopens an exhausted one, and logging what
                  decideMerge decided per round so the replay stops guessing. It
                  says which and prices the ones it refused. The first is
                  cheapest, but it must merge only what a reviewer approved: if
                  the branch tip is not the commit the approving round reviewed
                  (namesCommit, not string equality), it is not a merge retry.
                  The third closes the stale-ref gap at its source but adds an
                  event or field, which is a schema change and says so."
                - "It must not weaken T4.3.17. A spent review budget still
                  refuses a new review round without a redirect, one redirect
                  still buys exactly one round, the declaration grace is still
                  withheld from a redirect-granted round, and nothing here
                  becomes a way to merge a change no reviewer approved at the
                  commit being merged. Absence is not success (IMP-2): a retried
                  merge re-reads the required checks rather than reusing the
                  verdict the earlier round saw."
                - "The tests drive implementTask through the loop, not the
                  budget function. One: a task whose last allowed round approved
                  and whose merge was refused for a merge-side cause is re-run
                  after that cause is cleared, and reaches the outcome the
                  change states -- merged, or reopened by a redirect -- where
                  today it is refused. Two: the same state with the branch tip
                  moved past the approved commit does not merge. Each fails if
                  the lastRoundAllowed gate or its message selector is inverted,
                  which today breaks nothing. A test that only asserts the
                  refusal message names record-merge is the test this has always
                  passed."
              dependsOn: []
              tracesTo:
                - ORC-5
                - IMP-3
                - IMP-2
            - id: T4.3.23
              title: Cache token counts reach status --metrics and no other surface, so the
                dashboard and the status headline still report the partial
                figure
              completionCriteria:
                - Every surface that reports a token figure at a scope OBS-2
                  names -- run, phase, role -- reports cache-read and
                  cache-creation tokens beside it, or says at that surface, in
                  code a reader will hit, that it deliberately does not and why.
                  T4.3.15 made `mpgm status --metrics` do this and stopped
                  there. Its fourth review approved the change and named the
                  surfaces it left behind; this files them. None changes what is
                  recorded or what is billed -- costUsd is untouched and stays
                  the only spend figure -- only what each surface shows.
                - The dashboard disagrees with the CLI about the same bucket.
                  src/dashboard/render.ts renders tokens as inputTokens +
                  outputTokens in metricRow, for exactly the run, phase and role
                  scopes, and again in the run total line, though
                  AggregateMetric already carries both cache fields. The
                  out-of-scope note T4.3.15 added sits on taskRow and argues
                  only the per-task granularity gap, so it does not cover these
                  rows. An operator comparing the HTML dashboard with status
                  --metrics reads two different stories about one bucket.
                - The headline mpgm status, without --metrics, still prints one
                  tokens figure per run as input + output (src/cli/commands.ts,
                  the run summary line) -- the shape T4.3.15's own statement
                  named as the defect, and the first number an operator sees
                  (tokens 12095579 on this project's log). Unlike the
                  dashboard's task table, nothing says this is a decision, so
                  the next reader cannot tell it from an oversight.
                - "The annotation form only passes the demo because of the
                  fixture. status --metrics renders a partly measured bucket as
                  `cache-read 4200 (1 sessions unrecorded)`: always plural, and
                  nested inside the `tokens N (cache-read ... cache-creation
                  ...)` group, so a mixed bucket reads with parentheses inside
                  parentheses on the very line an operator reads to judge
                  e3e91a8's revert condition. scripts/demo/cli-e2e.mjs pins
                  `cache-read \\S+ {2}cache-creation \\S+`, which matches only
                  the unannotated form; the demo holds today because
                  src/demo/workload.ts writes 0 for both fields, so a fixture
                  that ever carried a null cache field would fail the demo on
                  formatting rather than substance. Pluralise on the count, use
                  a form that does not nest, and widen the pinned shape so it is
                  not fixture-dependent -- without loosening it to `.*`, which
                  T4.3.15's first review found and removed."
                - "Narrower and optional, and the change says whether it takes
                  it: one Usage type (src/state/kernel-state.ts) carries two
                  opposite meanings for null -- from addUsage, at least one
                  session in the fold was unrecorded; from runProjection's
                  byTaskUsage, no session recorded it, with a non-null value
                  possibly a partial sum. d36bd24 documents this where a reader
                  will hit it, and the operator directed the aggregation itself,
                  which this task must not change; the concern is that the type
                  does not encode which discipline a value holds. If the change
                  leaves it, it says so; if it splits the type, no fold's
                  behaviour moves."
                - "It must not weaken what T4.3.15 holds: null still means
                  unrecorded, never zero; the AGT-4 budget bound still excludes
                  cache tokens and its two tests still fail if they are folded
                  in; no figure is derived from token counts as if it were cost.
                  The tests render each named surface over a run whose sessions
                  mix recorded and unrecorded cache fields and assert the cache
                  figures and the unrecorded count appear in the stated form --
                  or that the surface names its omission -- and the cli-e2e
                  check passes over a fixture carrying a null cache field. They
                  fail against today, where the dashboard rows show input +
                  output alone and the demo regex rejects the annotated form; a
                  test over a fixture of zeros is the test this has always
                  passed."
              dependsOn: []
              tracesTo:
                - OBS-2
                - NFR-2
            - id: T4.3.24
              title: probe:sdk is still red on plan, intermittently, and what its exit code
                means is untested
              completionCriteria:
                - "`npm run probe:sdk` reports no failure for a schema it claims
                  to cover on a run where nothing is broken, on every run rather
                  than on most, and the decision it rests on -- which outcomes
                  count as failures, what the exit code is, what the operator
                  line says -- is asserted offline. T4.3.20 removed the standing
                  failure on design and its second review approved it with three
                  minor findings; this files those together with the failure
                  T4.3.20 left on plan, because they are the same canary and the
                  same promise: CLAUDE.md tells a session to run the probe first
                  when a live demo fails in the SDK layer, and a probe that is
                  red without a regression cannot keep that promise."
                - "Plan fails the same way design did, but only sometimes.
                  Measured, not supposed: on this repository's runs the plan
                  probe failed before 2026-11-13, passed on 2026-11-13, and
                  failed again on 2026-11-23 with `every risk must be validated
                  by a milestone the plan declares (PLN-2)` -- the refine on
                  `planSchema` in src/schemas.ts. The cause has design's shape,
                  a content refine a minimal connectivity prompt has no reason
                  to satisfy, with one difference that makes it worse: a failure
                  that alternates with passes is the hardest kind to tell from a
                  real regression, because the operator has seen the same line
                  come and go. The change picks between a plan prompt that
                  satisfies PLN-2 every time while staying minimal, T4.3.20's
                  named exclusion with a fixture parse and `demo:plan` named as
                  the live cover, and narrowing what the probe asks of content
                  refines in general so the next schema with one does not repeat
                  this -- it says which and prices the ones it refused. The
                  third is the only one that stops a fourth instance; the second
                  is proven but is a claim about plan alone."
                - The behaviour T4.3.20's acceptance rests on lives only in the
                  untested script. scripts/demo/probe-sdk.mjs decides that an
                  excluded outcome is not counted in `failures`, that the
                  exclusion's reason reaches stdout, and that the exit status
                  follows `failures` alone; src/agent/probe.test.ts asserts the
                  outcome objects and nothing offline asserts any of those
                  three. Move that decision into src/agent/probe.ts, the way
                  T4.3.20 moved the branching there so vitest could reach it,
                  and test it there; the script keeps only the printing and the
                  exit.
                - The operator line's verb table is a hand-kept copy of a type.
                  `failVerbs` in the script restates the `ProbeFailStage` union
                  from src/agent/probe.ts in an untyped .mjs with a `??
                  'failed'` fallback, so a stage added to the union silently
                  degrades the line to `failed` with nothing reporting it; and
                  `ProbeFailStage` is not exported from src/index.ts though
                  `ProbeOutcome`, whose `stage` field it types, is. Make the
                  mapping exhaustive where the type lives -- a
                  `Record<ProbeFailStage, string>` the compiler checks -- and
                  export the type.
                - "The `Design` doc comment in src/schemas.ts still asserts a
                  house pattern the file does not have: it says the type is
                  named for the same reason every other schema in this file gets
                  one, but `Design` is the only `z.infer` export there, and the
                  precedent runs the other way -- `Plan` is inferred from
                  `planSchema` in its consumer, src/pm/projection.ts. T4.3.20's
                  rework corrected the comment's consumer and kept this half.
                  State the actual reason and drop the claim."
                - "It must not weaken what T4.3.20 holds or the probe's reason
                  for existing: an excluded schema is still named with its
                  reason and its live cover, an exclusion keyed by an
                  unregistered id still fails loudly, every schema the probe
                  does not exclude still gets a live round-trip, and no prompt
                  grows into a generation -- the probe is seconds and cents,
                  which is why CLAUDE.md runs it first. The tests assert that a
                  run whose outcomes are all ok or excluded exits 0 and one with
                  a failure exits non-zero, that the exclusion reason is in the
                  output, that every `ProbeFailStage` has a verb, and that the
                  plan probe -- live prompt or fixture, whichever the change
                  chose -- is satisfied by what it is checked against. They fail
                  against today, where none of the three script decisions is
                  asserted and the plan probe can fail on content; a test that
                  only asserts the probe runs is the test this has always
                  passed."
              dependsOn: []
              tracesTo:
                - TST-1
                - OBS-1
            - id: T4.3.25
              title: Nothing rebuilds dist/ after the loop merges, so the next invocation runs
                the code the merge replaced
              completionCriteria:
                - The code `mpgm implement` runs is the code on the trunk it
                  reads its plan from, or the command says it is not before it
                  spends a session. Today nothing connects the two. bin/mpgm.mjs
                  imports `../dist/index.js`; `dist/` is written only by `npm
                  run build` (and by `check`/`check:fast`, which build first);
                  `mergeChange` (src/implement/merge.ts) fetches, merges and
                  pushes the trunk but never builds; and nothing compares what
                  `dist/` was built from with what HEAD now is. So once the loop
                  merges a change to the loop, the next invocation in the same
                  checkout runs the loop the merge replaced, and says nothing.
                  The same holds for every script that loads `dist/` --
                  scripts/plan-artifact.mjs, which generates the gated Plan
                  artifact, scripts/audit-drift.mjs,
                  scripts/gen-scope-requirements.mjs and
                  scripts/demo/probe-sdk.mjs.
                - "Measured, not supposed. On 2026-11-23, five days after
                  T4.3.20 merged as 8338e58, `npm run probe:sdk` died with
                  `SyntaxError: The requested module '../../dist/index.js' does
                  not provide an export named 'defaultProbeExclusions'`, because
                  `dist/` predated the merge, and `mpgm implement T4.3.22` was
                  about to run from the same `dist/`. That case was loud only
                  because an export had been added. Where a merge changes
                  behaviour without changing exports, the old behaviour runs
                  silently: had nobody built after T4.3.17 merged, the next
                  blocked task would have been re-invoked with T4.3.17's defect
                  -- a fresh review budget -- still in force. That is the
                  sharper cost in a self-hosting harness whose tasks change the
                  loop: the first real check that a merged loop fix works is the
                  next run, and the next run is the old loop."
                - "The change picks between having the loop build after it
                  merges, having every entry point that loads `dist/` refuse or
                  warn when what `dist/` was built from is not what the checkout
                  now holds, and running from source so there is no build to go
                  stale -- it says which and prices the ones it refused. The
                  first keeps the operator out of it but couples merge to build:
                  a build that fails after a merge has landed needs an answer,
                  and rebuilding under the process that is running from `dist/`
                  needs one too. The second is cheapest and also catches a
                  checkout someone pulled by hand, but only reports; a refusal
                  must name `npm run build` as the fix (CONV-3). The third
                  collides with what CLAUDE.md records -- Node strips types but
                  will not resolve a `.js` specifier to a `.ts` file, which is
                  why fixtures run against `dist/` -- and says what it does
                  about that."
                - It must fail closed. Whatever records what `dist/` was built
                  from, a missing or unreadable record means stale, not fresh --
                  absence is not success (IMP-2) -- and a check that cannot run
                  must not wave the command through. It must not slow every
                  invocation by rebuilding unconditionally without saying what
                  that costs, and it must not disturb CI, where build precedes
                  test precisely so the subprocess fixtures run against a
                  `dist/` built from the commit under test.
                - The test builds, then moves the checkout to a commit whose
                  source differs, then invokes an entry point that loads
                  `dist/`, and asserts the outcome the change states -- rebuilt
                  before running, or refused with the fix named. A second case
                  removes the build record and asserts it is treated as stale.
                  They fail against today, where the entry point runs the old
                  build and reports nothing; a test that only asserts `npm run
                  build` produces `dist/` is the test this has always passed.
              dependsOn: []
              tracesTo:
                - ORC-2
                - MNT-4
            - id: T4.3.26
              title: The loop asks CI about whatever ref the implementing session wrote, so a
                ref in prose blocks the task as if CI were down
              completionCriteria:
                - The commit the loop asks CI about, and every commit it acts on
                  for a change, is one it read from the worktree, not one a
                  session claims; or a claim that does not name the worktree's
                  tip blocks with a reason that says exactly that. Today the
                  implementing session's `ref` is used as written.
                  `changeSchema` (src/schemas.ts) accepts any non-empty string,
                  and src/implement/loop.ts passes `change.data.ref` -- and
                  after a repair, `fixed.data.ref` -- through `latest.ref` into
                  `repairUntilGreen`, whose `checks(ref)` asks GitHub's
                  check-runs API about it. The tip the merge request eventually
                  uses (`options.worktrees.head`) is read only after that, and
                  the reviewer's ref is reconciled against it (`reconcileRef`),
                  but the implementer's never is.
                - "Measured on this project's run, not supposed. On 2026-11-23
                  T4.3.22's implementing session reported `ref` as `5925262
                  (branch mpgm/T4.3.22) -- \"Let a task retry the merge alone
                  once its last allowed round cleared review\"`. The commit was
                  pushed, its pull request (#186) opened and its CI ran; the
                  loop asked `gh api repos/siajasl/mpgm/commits/<that whole
                  string>/check-runs`, was told `No commit found for SHA` (HTTP
                  422) six times, and blocked with `CI could not be reached` --
                  the wrong cause, sending the operator to look at CI when CI
                  was fine. No earlier ref on this project's log contains a
                  space, so this is the first instance, but nothing stops the
                  next: the field is free text a model fills in, and it was a
                  model's own phrasing that broke it."
                - "The change picks between taking the change's ref from the
                  worktree's tip and treating the session's `ref` as a claim to
                  compare against it, reconciling the session's ref against the
                  tip the way the reviewer's is (`reconcileRef`,
                  src/implement/commit-ref.ts), and tightening `changeSchema` so
                  `ref` must be a hex object name -- it says which and prices
                  the ones it refused. The schema alone is not enough: a
                  well-formed sha that names some other commit passes it, and
                  the reviewer's path already shows why the loop must not trust
                  a ref it can check. Whichever it picks, a claim that names a
                  commit the branch is not on blocks, and says the session
                  reported a ref that is not the branch tip, naming both -- it
                  does not quietly substitute the tip, because a session that
                  describes a different commit than the one it left is evidence
                  the review must not lose (the same reasoning `reconcileRef`'s
                  doc gives)."
                - "It must not weaken the CI oracle or the merge gate: absence
                  is not success (IMP-2), so a ref that cannot be placed still
                  blocks, only with a reason that names the cause; the error
                  that does mean CI is unreachable still reads that way and
                  still retries; and the merge still lands only on a commit CI
                  and the reviewer both answered for. The tests drive the loop
                  with an implementing session that reports its ref with
                  surrounding prose, and with one that reports a well-formed sha
                  of another commit, and assert the outcome the change states
                  for each; they fail against today, where the first reaches the
                  CI provider with the prose and blocks as unreachable. A test
                  whose session reports a bare sha is the test this has always
                  passed."
              dependsOn: []
              tracesTo:
                - IMP-2
                - IMP-1
            - id: T4.3.27
              title: An operator redirect's note never expires, so a note meant for one
                session steers every later session of the task, reviewers
                included
              completionCriteria:
                - An operator's redirect note reaches the sessions the operator
                  meant it for and no others, or the loop says, in what every
                  later session and the operator can see, which note is still in
                  force and since when. Today a note is forever. The fold in
                  src/state/reduce.ts keeps the latest `OperatorIntervened`
                  redirect detail per task in `run.redirects[taskId]` and never
                  clears it, and `track` in src/implement/loop.ts appends it
                  under `## An operator redirected this task` to the prompt of
                  every session dispatched under that task -- implementing,
                  repair, review and rework alike -- for the rest of the run.
                  T4.3.17 bounded what a redirect *buys* to one round
                  (`redirectAuthorizesContinuation`, consumed against the next
                  `TaskDispatched`); nothing bounds what its note *says*, or to
                  whom.
                - "Measured on this project's run, not supposed. On 2026-11-23
                  the operator redirected T4.3.22 after a block that was not the
                  implementer's fault (T4.3.26): the note told the next
                  implementing session to keep its commit, make no other change
                  and only re-report its ref as a bare sha. That session did,
                  and the review then rejected the commit with a blocker and two
                  majors. The rework round that followed read the same note --
                  \"make no other change\" -- and made none: three shell calls,
                  $0.14, no commit. Review 2 re-reviewed the unchanged commit
                  for $3.23 and rejected it again, and the final round was only
                  saved by a second, superseding redirect written by hand. The
                  note was also in both reviewers' prompts, where an instruction
                  addressed to an implementer has no business being. One note,
                  written for one session, cost a round and a review and moved
                  the task onto its last round."
                - The change picks between consuming a note with the session
                  that first reads it (as T4.3.17 consumes the round), scoping a
                  note to a session kind or to the next N dispatches the
                  operator names when redirecting, and keeping notes standing
                  but showing each later session the note's age and the
                  dispatches that have already read it, with a way to withdraw
                  it -- it says which and prices the ones it refused. Consuming
                  on first read is simplest and matches the round it buys, but
                  loses a note an operator meant as standing guidance for the
                  rest of the task; a scope is more to type at the command line
                  and more to get wrong. Whichever it picks, a reviewer must not
                  be shown an instruction addressed to the implementer as if it
                  bound the review, and `mpgm redirect` says what lifetime the
                  note it records will have.
                - "It must not weaken what redirects already do: a redirect
                  still reaches the very next session whatever its kind, which
                  is the property `track`'s comment says the operator relies on
                  (T4.2.4, HIL-3); one redirect still buys exactly one
                  continuation round (T4.3.17); the note stays on the log as an
                  `OperatorIntervened` event, append-only, so who said what and
                  when is still reconstructable (OBS-1). The tests record a
                  redirect, dispatch the next session and then two more for the
                  same task, and assert which of them see the note -- per the
                  lifetime the change states -- and that a review session is
                  never shown an implementer-addressed note as binding; they
                  fail against today, where all three see it unchanged. A test
                  that only asserts the next session sees the note is the test
                  this has always passed."
              dependsOn: []
              tracesTo:
                - HIL-3
                - IMP-3
            - id: T4.3.28
              title: mergeChange records a merge it did not make whenever the merge is a
                no-op, and a failed push on the merge-only retry has no lever
              completionCriteria:
                - A `ChangeMerged` names a merge commit this call made and whose
                  second parent is the task's tip, or the merge is refused with
                  a reason naming what happened and `mpgm record-merge` where a
                  merge somebody else made is what exists; and a task whose
                  merge landed locally but failed to push can be carried to the
                  remote by re-running it once the push can succeed. Today
                  neither holds. src/implement/merge.ts's `perform` runs `git
                  merge --no-ff`, which exits 0 with "Already up to date" and
                  makes no commit when the tip is already in the trunk, then
                  records `git rev-parse HEAD` as the merge. T4.3.22's
                  hand-written fix (e1bfb0e) closed one shape of that -- a
                  branch only the remote contains, brought in by the catch-up
                  fetch -- and deliberately kept every containment the local
                  trunk already had, so the rest stays open on the regular merge
                  path (`attemptMerge` in src/implement/loop.ts), which has no
                  containment check of its own.
                - "Measured by an independent review of T4.3.22's fixes on
                  2026-11-23, with a bare remote and a second clone, not
                  supposed. (A) A branch with no commits of its own, with the
                  remote moved ahead: `merged: true`, `commit` an unrelated
                  task's merge. (B) A branch merged on GitHub and then pulled
                  into the local trunk before the loop merged: `merged: true`,
                  `commit` the remote's unrelated head. (D) A branch merged
                  locally by hand and not pushed: the loop pushes the operator's
                  merge and records it as its own, where T4.2.15 records a hand
                  merge as `ChangeMergedByOperator` with who made it. Case A is
                  the one T4.3.22's comment kept on purpose, and the only thing
                  that relies on it is test fixtures: refusing every containment
                  fails 25 loop tests whose scripted sessions commit nothing."
                - "The failed-push half. No production caller passes an effect
                  journal to `mergeChange` (both calls in src/implement/loop.ts
                  omit it), so the redo `gitMergeContract`'s doc describes --
                  re-run `perform`, re-merge nothing, push again -- is reachable
                  only from merge.test.ts. After a push fails on the merge-only
                  retry T4.3.22 added, re-running reaches that retry's local
                  containment check first, which finds the tip in the local
                  trunk and nothing recorded, and sends the operator to `mpgm
                  record-merge`; `verifyOperatorMerge` checks against the
                  fetched remote trunk, where the merge is not, and refuses. A
                  transient push failure on a task's last allowed round
                  therefore ends where T4.3.22 exists to stop tasks ending:
                  nothing a re-run or the named command can move."
                - "The change decides from what the merge produced rather than
                  from what moved the trunk: after `git merge --no-ff`, HEAD
                  must have moved and `HEAD^2` must be the tip; the only
                  already-present merge it may accept is this task's own --
                  recognisable because `mergeMessage` writes `Closes-Task:
                  <taskId>` into it and its second parent is the tip -- and only
                  when the remote lacks it, which is the redo; everything else
                  is refused. It says what it does about a task whose branch has
                  no commits of its own: refused explicitly as a change with
                  nothing to merge, or recorded as such without a `ChangeMerged`
                  claiming a commit, and why; and it gives the 25 fixtures real
                  commits rather than keeping the no-op merge alive for them. It
                  either passes a journal from the loop or lets the merge-only
                  retry reach `mergeChange` for its own unpushed merge, says
                  which, and prices the other."
                - "It must not weaken what already holds: a real first-time
                  merge still merges and pushes; the remote-only refusal T4.3.22
                  added still refuses; a hand merge is still recorded only
                  through `mpgm record-merge` after `verifyOperatorMerge` agrees
                  (CONV-4); a failed push still never produces a `ChangeMerged`
                  (T4.2.12). The tests cover A, B and D on the regular merge
                  path, each asserting no `ChangeMerged` and a reason naming the
                  case, and a loop-level test in which a push fails on the
                  merge-only retry and a re-run after the remote accepts pushes
                  lands that same merge on the remote with one `ChangeMerged`.
                  They fail against today, where A, B and D return `merged:
                  true` naming the wrong commit and the re-run is refused; a
                  test over a branch with real commits that has never been
                  merged anywhere is the test this has always passed."
              dependsOn: []
              tracesTo:
                - IMP-1
                - ORC-5
                - OBS-1
            - id: T4.3.29
              title: "`mpgm status` cannot tell a live redirect note from a spent one, and a
                conflict-resolver session can spend a note written for the
                implementer"
              completionCriteria:
                - "`mpgm status` says, for each recorded redirect, whether its
                  note is still standing or already read, and by which dispatch,
                  computed with the same `redirectNoteIsLive` the loop uses
                  rather than a second rule. Today it prints `redirected: <task>
                  — <note> (seq N)` identically either way
                  (src/cli/commands.ts), while the comment above that block
                  still says it exists so an operator can tell a note delivered
                  from one still waiting -- which, since T4.3.27 made notes
                  expire on first read, it no longer does. Found by the
                  independent review that approved T4.3.27 (c82bf27), not
                  supposed."
                - "The change decides whether the trunk conflict resolver
                  (`${taskId}-catchup`, `-catchup-2`) spends a note, and says
                  why. Today it does: `redirectNoteIsLive` counts every
                  non-review dispatch under the task's id as a read, and on a
                  re-run whose catch-up conflicts the resolver is dispatched
                  (src/implement/loop.ts, `catchUpAndResolve('catchup')`) before
                  the implementing session, so a note an operator wrote for the
                  implementer is read by a session resolving a merge and gone
                  before the implementer starts, with no signal anywhere. Either
                  the resolver does not consume it and the note waits for the
                  implementing session, or it does and `status` names the
                  resolver as the reader; a test covers a redirect followed by a
                  re-run whose catch-up conflicts and asserts which session the
                  note reaches, failing against today if the resolver is meant
                  not to consume it."
                - "`redirectNoteIsLive`'s doc, or the commit that changes it,
                  names the lifetime T4.3.27 refused without saying so: a note
                  scoped by the operator to a session kind, or to the next N
                  dispatches, at the command line -- and prices it (more to
                  type, more to get wrong, a new flag to validate), so the
                  refusal stands on record beside the choice, as T4.3.27 was
                  asked to do and did for the standing-note option only."
                - "It must not weaken what T4.3.27 and T4.3.17 hold: a review
                  session is still never told an implementer-addressed note; one
                  redirect still buys exactly one round; `OperatorIntervened`
                  and its payload are unchanged (OBS-1, CONV-7)."
              dependsOn: []
              tracesTo:
                - HIL-3
                - OBS-3
            - id: T4.3.30
              title: The loop's own trunk catch-up merge carries no trace trailer, so an
                approved change is held for a CONV-8 departure its author never
                made
              completionCriteria:
                - "Every commit the loop itself writes onto a task branch
                  carries a trace trailer, or the review does not count a commit
                  the loop made as the author's departure, and the change says
                  which and why. Today neither holds: `catchUp`
                  (src/implement/worktree.ts) runs `git merge --no-edit
                  <trunk>`, which writes git's default \"Merge branch 'main'
                  into mpgm/<task>\" message with no trailer, and the conflict
                  resolver is told to conclude with `git commit --no-edit`
                  (src/implement/conflict.ts), which does the same. CONV-8
                  (kb/conventions.md) says every commit carries at least one
                  trace trailer, so a reviewer who checks it reports a departure
                  on any branch the loop caught up. Measured, not supposed:
                  T4.3.26's review 4 (seq 26755, 2026-11-24) approved f00fc20
                  and the task was held anyway for an undeclared CONV-8
                  departure; the only trailer-less commit on the branch was
                  d296a87, the loop's own catch-up merge, and every authored
                  commit carried trailers. Releasing it cost an operator
                  redirect and a further session and review."
                - "If the merge gets a trailer, it names the task the way the
                  loop already names it on the task's own merge (`mergeMessage`
                  writes `Closes-Task: <taskId>`) or with a key the trace index
                  reads (CONV-8, ADR-4), in a paragraph of its own, for both the
                  clean catch-up and the merge a conflict resolver concludes; a
                  test reads the trailers of each and fails against today. If
                  instead the review excludes loop-made merges, the exclusion is
                  decided by the kernel from what the loop recorded about the
                  merge it made, not left to a reviewer to notice, and a test
                  shows an approved change whose only trailer-less commit is a
                  catch-up merge is not held."
                - "Review 4 of T4.3.26 (seq 26755) also left four minors,
                  carried here: the comment above the stranded-rework comparison
                  in src/implement/loop.ts still says the implementer's ref \"is
                  never run through `reconcileRef`\", which T4.3.26 made untrue;
                  the prose-ref and wrong-sha tests in
                  src/implement/loop-implementer-ref.test.ts fail against the
                  old code by exhausting the scripted provider rather than on
                  their own assertions, and should script the follow-on review
                  so they fail on `checksCalls` and the reason text; the `tip
                  === undefined` arm of `UnplacedRefError`
                  (src/implement/commit-ref.ts) and its refusal have no test;
                  and two `publish` call sites still pass a session's claimed
                  ref rather than the tip read from the worktree, or the
                  `publish` option's doc should say its ref is informational."
                - "It must not weaken what holds: a catch-up merge still never
                  moves the tip a reviewer approved without being re-reviewed or
                  re-checked as today; trailers stay readable only in a
                  paragraph of their own (T4.2.11); a commit an author writes
                  without a trailer is still reported."
              dependsOn: []
              tracesTo:
                - IMP-1
                - OBS-1
            - id: T4.3.31
              title: An exempt control verb can be killed by its own stale-dist warning, and a
                failed build leaves a record the freshness guard trusts
              completionCriteria:
                - "`mpgm pause`, `kill`, `redirect` and `status` run on a stale
                  `dist/` whatever the shape of stderr. Today the exempt-verb
                  path in bin/dist-freshness.mjs writes its warning with
                  `writeSync(2, ...)` and does not catch it; `writeSync` on a
                  non-blocking pipe can throw `EAGAIN`, and the uncaught throw
                  in the module body kills the very invocation the exemption
                  exists to let through (HIL-3). The same throw on the refusal
                  path still exits non-zero but loses the named fix (CONV-3). A
                  failed write changes neither verdict: the exempt verb still
                  runs, the refusal still exits 1. Found by the review that
                  approved T4.3.25 (seq 27355, d32ad55), not supposed."
                - A build that does not reach the recorder leaves a record the
                  guard treats as stale. Today `tsc` emits even when it reports
                  errors and the `build` script's `&&` skips
                  scripts/write-build-info.mjs, so a failed build leaves `dist/`
                  half-updated while `dist/build-info.json` still names the
                  previous fingerprint; moving the checkout back to that state
                  (a revert, a branch switch) makes the guard call a
                  half-written `dist/` fresh -- a silent fail-open of the kind
                  T4.3.25 exists to remove. Invalidating the record before
                  compiling, rather than only writing it after, is one way; a
                  test drives a failing build and asserts the guard then
                  refuses.
                - The wiring test (src/implement/dist-freshness-wiring.test.ts)
                  either also finds entry points that load `dist/` through a
                  dynamic `import(` or `require(` specifier containing `/dist/`,
                  or its doc says only static top-level imports are detected and
                  other forms must be guarded by hand; and the exempt-verb case
                  in src/implement/dist-freshness.test.ts asserts the warning
                  names `npm run build`, as every refusal case does.
                - T4.3.26's refusal states only what it checked. The guard in
                  src/implement/loop.ts refuses a reported ref that does not
                  name the worktree's tip, which includes an older commit on the
                  branch (a session that committed twice and reported the
                  first), but the message then says the ref "named a commit the
                  branch is not on" -- false in exactly that case. It says the
                  ref is not the tip, and, if worth the git call, tells an older
                  commit on this branch from one not on it at all. Found by the
                  review that approved T4.3.26 (seq 26827, 77cdc35).
                - "It must not weaken what holds: every non-exempt verb and
                  every guarded script still refuses on a stale `dist/`; the
                  exemption still applies only to the four verbs through
                  bin/mpgm.mjs; a ref that does not name the tip is still
                  refused before CI is asked (IMP-2)."
              dependsOn: []
              tracesTo:
                - MNT-4
                - HIL-3
                - IMP-2
            - id: T4.3.32
              title: The trace index never reads a merge commit, so CONV-8 on the loop's own
                merges is a formality and a task's Closes-Task merge links
                nothing
              completionCriteria:
                - "A trailer on a merge commit either reaches the trace index or
                  is no longer required by CONV-8, and the change says which and
                  why. Today `readCommits` (src/trace/git-history.ts) runs `git
                  log --no-merges`, so no merge commit reaches the indexer: not
                  the catch-up merge T4.3.30 gave a `Traces-To:` trailer, and
                  not the merge `mergeMessage` writes with `Closes-Task:
                  <taskId>` for every task the loop lands. CONV-8
                  (kb/conventions.md) still says every commit carries a trace
                  trailer, and T4.3.26's review 4 (seq 26755) held an approved
                  change for a trailer on a loop-made merge that no index would
                  ever have read. Found by the reviews of T4.3.30 (seq 27552 and
                  27610), not supposed. If the index starts reading merges, the
                  change says what that does to link counts and coverage (a
                  merge repeats its branch's claims) and a test shows a
                  `Closes-Task` merge resolving to its task node. If CONV-8
                  instead exempts merge commits, that edit to kb/conventions.md
                  carries the operator's approval in its commit, since it
                  changes a convention every reviewer checks."
                - The guarantee that a conflict-resolved catch-up merge carries
                  its trailer is kernel-deep or says it is prompt-deep. Today it
                  holds only because the resolver runs exactly `git commit
                  --no-edit` (src/implement/conflict.ts), keeping the message
                  git stored in `MERGE_MSG`; a resolver that concludes with `git
                  commit -m ...` or an amend drops it and nothing checks the
                  merge commit before review. Either the loop reads the resolved
                  merge commit and refuses or reports one without a trailer
                  paragraph, or the call site says the guarantee rests on the
                  prompt.
                - 'Three small corrections the same reviews named: the
                  stranded-rework comment in src/implement/loop.ts points to
                  `reconcileRef` "a few hundred lines below" when the call is
                  about 320 lines above; `catchUpMergeMessage`
                  (src/implement/worktree.ts) is exported with a stated second
                  caller that does not exist -- either the tests assert against
                  it instead of a hand-written regex, or it becomes
                  module-private with its doc saying the message reaches the
                  resolver through `MERGE_MSG`; and the conflict test in
                  src/implement/loop-conflict.test.ts anchors on a newline after
                  the trailer that exists only because git kept its `#
                  Conflicts:` block, so it tolerates the trailer being last, as
                  the sibling test in worktree.test.ts already does.'
                - "It must not weaken what holds: a catch-up merge still carries
                  a trailer and still never moves a reviewed tip; trailers stay
                  readable only in a paragraph of their own (T4.2.11); a commit
                  an author writes without a trailer is still reported."
              dependsOn: []
              tracesTo:
                - ART-2
                - IMP-1
            - id: T4.3.33
              title: mergeChange's refusal names a record-merge that will refuse a local-only
                merge, and its remote-containment check still permits on a git
                failure
              completionCriteria:
                - A refusal from `mergeChange` that sends the operator to `mpgm
                  record-merge` names every step that command needs. Today the
                  case B/D refusal in src/implement/merge.ts says to run `mpgm
                  record-merge <task> --commit <head> --by <who>`, but when the
                  merge exists only locally -- the state T4.3.28's own case-D
                  test builds -- `verifyOperatorMerge` checks against the
                  fetched remote trunk and refuses ("not reachable from
                  'origin/main' after fetching it"). The message says the merge
                  must be on `<remote>/<into>` first, and a test asserts it
                  does. Found by the review that approved T4.3.28 (seq 27970,
                  29d7ae0), which reproduced the refusal, not supposed.
                - "`mergeChange`'s check of whether the remote already has this
                  task's own merge refuses when git cannot answer, rather than
                  reading a failure as \"no\". Today `remoteAlreadyHasIt` uses
                  `isAncestor`, which maps every git failure (a bad object, a
                  lock, the out-of-memory git failures this host produces) to
                  false, so a merge the remote already carries looks unpushed
                  and a second `ChangeMerged` is emitted for it -- the
                  permit-on-ambiguity T4.3.28's own rework argued against for
                  the pre-merge check (CONV-4). Either this comparison tells
                  \"not an ancestor\" from \"could not answer\" and refuses on
                  the latter, or the error propagates into the surrounding
                  `MergeError`; a test drives a failing comparison and asserts
                  no second `ChangeMerged`. Whether `isAncestor`'s other callers
                  need the same treatment is said, not left implicit."
                - In `perform`, the inner `const head` holding the trunk's
                  commit sha is renamed (e.g. `trunkHead`) so it no longer
                  shadows the outer `head` that holds the current branch name.
                - "It must not weaken what T4.3.28 holds: cases A, B and D still
                  refuse with no `ChangeMerged`; a merge is still recorded only
                  when HEAD moved and `HEAD^2` is the tip; a failed push is
                  still carried to the remote by a re-run with exactly one
                  `ChangeMerged`; a hand merge is still recorded only through
                  `mpgm record-merge` after `verifyOperatorMerge` agrees."
              dependsOn: []
              tracesTo:
                - IMP-1
                - ORC-5
                - OBS-1
            - id: T4.3.34
              title: Test fixtures inherit the operator's commit signing, so the suite fails
                and a review session runs out of wall clock on a host that signs
                commits
              completionCriteria:
                - "No test that creates a git repository depends on the git
                  configuration of whoever runs it. Today ten test files commit
                  into fixture repositories without turning signing off --
                  src/trace/index.test.ts and, under src/implement/,
                  loop-control, merge, loop-conflict, audit-drift-script,
                  loop-implementer-ref, rework, loop-checks-poll, worktree and
                  loop-progress -- so on a host with a global
                  `commit.gpgsign=true` every fixture commit goes through gpg.
                  Under load gpg fails with \"gpg: signing failed: Cannot
                  allocate memory\". The reviews of T4.3.28 (seq 27825: 6
                  failures inside `newRepo()`) and T4.3.31 (seq 28247: 16
                  failures) each spent effort proving those failures
                  environmental, and T4.3.31's second review exhausted its 1800s
                  wall-clock budget (seq 28280) re-running the suite without
                  giving a verdict. Found by those runs, not supposed. Five
                  files already isolate themselves, two different ways (`git
                  config commit.gpgsign false`, or
                  `GIT_CONFIG_GLOBAL`/`GIT_CONFIG_SYSTEM` set to /dev/null); the
                  change picks one, says why, and applies it to every fixture
                  that commits."
                - "The isolation is enforced rather than remembered: a test
                  fails when a fixture repository would inherit signing (or
                  global configuration at all), so the next test file to call
                  `git commit` cannot reintroduce the dependency unnoticed. That
                  test is shown to fail with the isolation removed (CONV-6)."
                - "It must not weaken what holds: no test is skipped, retried or
                  loosened to get past a signing failure; the operator's own git
                  configuration is never written by the suite; and commits the
                  loop makes in real worktrees still follow the operator's
                  configuration -- only fixtures are isolated."
              dependsOn: []
              tracesTo:
                - TST-1
                - TST-6
            - id: T4.3.35
              title: The refusal's 'not on the branch at all' rests on a second copy of
                commit-ref's abbreviation limits, and the stderr writer ignores
                a short write
              completionCriteria:
                - "Whether a reported ref is long enough to compare is decided
                  in one place. Today `isAncestorRef` (src/implement/loop.ts)
                  tests `USABLE_ABBREVIATION`, a literal `/^[0-9a-f]{7,40}$/i`
                  restating `MIN_ABBREVIATION` and `SHA_LENGTH` from
                  src/implement/commit-ref.ts. Its false/undefined split is
                  honest only while the two agree: if the floor in commit-ref.ts
                  rose to 8, a 7-hex ref would be refused by `namesCommit` yet
                  pass `USABLE_ABBREVIATION`, and the refusal would again claim
                  \"a commit not on '<branch>' at all\" on evidence that says
                  only \"not comparable\" -- the unchecked claim T4.3.31
                  removed, brought back by an edit to another file.
                  commit-ref.ts exports the predicate, built from its own
                  constants, and loop.ts calls it. Found by the review that
                  approved T4.3.31 (seq 28470, 9dded25), not supposed."
                - "`writeStderr` (bin/stderr-writer.mjs) delivers the whole
                  message or says it may not. Today it treats any `writeSync`
                  that does not throw as a complete write and ignores the byte
                  count returned, so a short write would truncate the diagnostic
                  the module exists to deliver, contradicting its own doc. Both
                  current messages are well under PIPE_BUF, where a non-blocking
                  pipe write is all-or-EAGAIN, so either the loop writes the
                  remainder until the budget is spent, or the doc states the
                  PIPE_BUF limit its guarantee depends on."
                - "Two small corrections the same review named: the comment in
                  src/implement/dist-freshness-wiring.test.ts claims the import
                  assertion fails when either call site reverts to a raw
                  `writeSync(2, ...)`, when one reverted site leaves the import
                  alive and is caught only by the fd-2 scan -- it says what
                  holds; and the fixture helper in
                  src/implement/build-invalidation.test.ts copies files by
                  spawning `cp` where its sibling in dist-freshness.test.ts uses
                  `copyFileSync` -- it uses the same idiom, or both share one
                  helper."
                - "It must not weaken what T4.3.31 holds: a failed write to fd 2
                  still changes neither verdict; the build still invalidates its
                  record before compiling; the wiring suite still fails on a raw
                  fd-2 write at any entry point; the refusal still asks CI
                  nothing and still names an ancestor as one."
              dependsOn: []
              tracesTo:
                - IMP-2
                - HIL-3
                - MNT-4
            - id: T4.3.36
              title: The demo scripts still commit through the operator's signing, and the
                suite documents two fixture isolation mechanisms where T4.3.34
                chose one
              completionCriteria:
                - 'No verification demo that creates a git repository depends on
                  the git configuration of whoever runs it. T4.3.34 isolated the
                  vitest suite through a setupFiles entry, but the demo scripts
                  CI and `npm run check` run still `git init` and `git commit`
                  into fixture workspaces with no isolation:
                  scripts/demo/cli-e2e.mjs (four sites), trace-queries.mjs,
                  switchover.mjs (two sites) and the four *-phase.mjs scripts.
                  On a host with a global `commit.gpgsign=true` those commits
                  still go through gpg and can fail with "Cannot allocate
                  memory" under load. The demos pass GIT_CONFIG_GLOBAL and
                  GIT_CONFIG_SYSTEM as /dev/null to their fixture git calls
                  through one shared helper. Found by the review that approved
                  T4.3.34 (seq 28634, 9d3ccd1), not supposed.'
                - One fixture isolation mechanism is documented as the one to
                  copy. The per-fixture `git config commit.gpgsign false` calls
                  and their comments in src/implement/dist-freshness.test.ts,
                  src/plan/declared-history.test.ts, src/cli/commands.test.ts
                  (two sites) and src/test/nfr-provider.test.ts still describe
                  themselves as how the suite stays host-independent; they are
                  removed, or their comments point at
                  src/test/setup/disable-global-git-config.ts as the standard
                  and say why they remain.
                - "The test-only setup module is not shipped:
                  src/test/setup/disable-global-git-config.ts rewrites its
                  importer's GIT_CONFIG_GLOBAL and GIT_CONFIG_SYSTEM on import,
                  and tsconfig.build.json excludes only *.test.ts, so it is
                  emitted to dist/. It is excluded from the build, or its doc
                  says why shipping it is acceptable. And the negative case in
                  src/test/git-fixture-isolation.test.ts no longer depends on
                  the temp directory permitting execution: it asserts git's own
                  wording, or reports an unusable environment rather than a
                  product failure."
                - "It must not weaken what T4.3.34 holds: every vitest fixture
                  stays isolated from global git configuration; the isolation
                  test still fails when the isolation is removed; the operator's
                  own git configuration is never written; commits the loop makes
                  in real worktrees still follow it."
              dependsOn: []
              tracesTo:
                - TST-1
                - TST-6
            - id: T4.3.37
              title: mergeChange's refusal names a record-merge that refuses on a non-main
                trunk, and isAncestor's caller list misses the caller added
                beside it
              completionCriteria:
                - A refusal from `mergeChange` that names `mpgm record-merge`
                  names it for the trunk this merge targets. Today the case B/D
                  refusal in src/implement/merge.ts names `mpgm record-merge
                  <task> --commit <sha> --by <who>` with no `--into`, though
                  `into` is operator-settable (`mpgm implement --into <x>`,
                  src/cli/main.ts) and `recordMerge` defaults it to 'main'
                  (src/cli/commands.ts) before `verifyOperatorMerge` checks
                  reachability from `<remote>/<into>`. On a non-main trunk the
                  operator is sent to a command that refuses with "not reachable
                  from 'origin/main' after fetching it" -- the defect T4.3.33
                  closed, in the configuration it did not test. The named
                  invocation carries `--into <into>` when it is not the default,
                  and a test drives a non-main trunk. Found by the review that
                  approved T4.3.33 (seq 28762, afe1cc4), not supposed.
                - "`isAncestor`'s doc in src/implement/merge.ts accounts for
                  every caller. It enumerates three callers plus
                  `remoteAlreadyHasIt`, saying which can read `false` as
                  permission, but omits `onRemote`, added in the same commit.
                  The enumeration names it and why a permissive `false` is
                  tolerable there: it only adds push advice to a refusal that
                  happens either way, and that push is a no-op if the remote
                  already has the commit."
                - "It must not weaken what T4.3.33 holds: the local-only refusal
                  still names the push before `record-merge`;
                  `remoteAlreadyHasIt` still refuses when git cannot answer;
                  cases A, B and D still refuse with no `ChangeMerged`."
              dependsOn: []
              tracesTo:
                - IMP-1
                - ORC-5
                - OBS-1
            - id: T4.3.38
              title: The resolver's exemption from spending a redirect note rests on two
                literal suffixes, and status calls an inert note on a merged
                task standing
              completionCriteria:
                - Whether a dispatch is a trunk catch-up resolver is decided
                  from one source. Today `isResolveConflictDispatchId`
                  (src/implement/review-budget.ts) matches two literals,
                  `${taskId}-catchup` and `${taskId}-catchup-2`, while
                  `catchUpAndResolve` (src/implement/loop.ts) takes any
                  `resolveSuffix` and builds `${task.id}-${resolveSuffix}`. A
                  third call site or a renamed suffix silently brings back what
                  T4.3.29 closed -- the resolver spending an implementer's note
                  -- and no test fails. src/state/overhead.ts already uses the
                  broader `-catchup(-\d+)?$`, so the codebase holds two notions
                  of a catch-up dispatch id. The suffixes and the predicate come
                  from one definition, or a test asserts every suffix
                  `catchUpAndResolve` is called with is matched. Found by the
                  review that approved T4.3.29 (seq 28927, 9ef94f7), not
                  supposed.
                - "`mpgm status` does not call a note standing when nothing will
                  read it. Today 'note still standing' (src/cli/commands.ts) is
                  printed for any redirect no eligible dispatch has followed,
                  including one on a task the run has already merged, where
                  `changeMergedByOperator`'s own doc (src/event/catalog.ts) says
                  the note is inert. Either the line says only what is known
                  (\"not yet read\"), or a third state reports the note inert
                  when its task has merged."
                - "`redirectNoteReader` (src/implement/review-budget.ts) states
                  that it needs events in seq order, or selects the lowest-seq
                  match rather than the first encountered, so the dispatch id
                  status prints stays right for the next caller."
                - "It must not weaken what T4.3.29 holds: the catch-up resolver
                  still never spends a note; review sessions still never read
                  one; the loop's dispatch guard and `mpgm status` still read
                  the same rule."
              dependsOn: []
              tracesTo:
                - HIL-3
                - OBS-3
            - id: T4.3.40
              title: The merge gate does not wait for GitHub's CodeQL check, so a change
                adding a high-severity alert can merge before that check reports
                or when it never appears
              completionCriteria:
                - "GitHub's native `CodeQL` check-run is mapped into the
                  required `scan` kind (`{ pattern: '^CodeQL$', covers: ['scan']
                  }` in `DEFAULT_CHECK_MAPPING`, src/implement/checks.ts), and a
                  kind with more than one mapping entry is satisfied only when
                  every one of its entries is matched by a check-run that
                  passed: an entry no check-run matched leaves its kind
                  `uncovered`, so a `CodeQL` that never appears blocks instead
                  of being outvoted by `scan` and `scan (codeql)` passing. Kinds
                  with a single entry behave exactly as before. Today a
                  completed, failing `CodeQL` already blocks, through the rule
                  that any failing check-run blocks whether mapped or not
                  (`mergeVerdict`); what does not block is a `CodeQL` that is
                  pending or absent, because an unmapped check is not waited
                  for, and GitHub creates it only once `scan (codeql)` uploads
                  its results, so the loop can read every required kind green
                  before it exists. Observed: on 559a69a (T4.3.19, PR #214)
                  `CodeQL` failed with one new high-severity
                  `js/clear-text-logging` alert at scripts/scan-secrets.mjs:102;
                  it was created at 12:35:13Z and `test` ran until 12:36:56Z, so
                  a faster test job would have let a poll merge it (the loop
                  never polled that head). `scan (codeql)` itself never fails on
                  an alert: alert #6 has been open on `refs/heads/main` since
                  2026-08-24 with that job green throughout. An alert already on
                  the trunk needs no attribution of its own, unlike decision 16:
                  the native check fails only on new alerts in code the pull
                  request changes, so alert #6 does not fail it. The severity
                  floor at which it fails lives in the repository's GitHub
                  code-scanning settings, not in repository files, and
                  contracts/ci.checks.md says so. The operator chose this
                  mechanism on 2026-12-31 over failing the `codeql` job on new
                  alerts, which would re-implement both GitHub's diff
                  restriction and decision 16's attribution; DESIGN §9 decision
                  17's statement that the native check is not what the merge
                  gate reads is corrected to match. A test asserts that a
                  pending `CodeQL` and a missing `CodeQL` each leave `scan`
                  blocking while every other check passes, and that a failing
                  one still blocks."
                - The `NOT_CONTAINED` cause in `describeTrunkResolutionFailure`
                  (scripts/scan-secrets.mjs) is tested. It is reachable --
                  `SECRET_SCAN_BASE_REF=HEAD~1` makes the fork point a branch
                  commit that `resolveBase` rejects -- and it is the case a
                  bypass attempt produces, yet only `HEAD_IS_TRUNK` and
                  `UNRESOLVABLE` are asserted. A test runs the scanner with that
                  override against a two-commit feature fixture and asserts exit
                  1, no 'already on the trunk' label, and the not-contained
                  cause. Found by review round 4 of T4.3.19.
                - "The environment-derived ref reaches the log through neither
                  the script nor git. `git()` in scripts/trunk-ref.mjs calls
                  `execFileSync` without a `stdio` option, so git's own stderr
                  (for example `fatal: Not a valid object name <ref>`) is
                  inherited and prints the candidate ref the fallback was
                  written not to interpolate, while `TRUNK_RESOLUTION_REASON`'s
                  doc claims the opposite. Either that call path captures git's
                  stderr, or the doc says the guarantee covers only the script's
                  own output. Found by review round 4 of T4.3.19."
                - "It must not weaken what T4.3.19 holds: secret scanning still
                  blocks every finding unconditionally; absence of a check is
                  still not success; a check that fails, is pending, was skipped
                  or was never configured still blocks."
              dependsOn: []
              tracesTo:
                - SAF-5
                - IMP-2
    - id: P5
      title: Maintain and Self-Improvement
      intent: "Close the lifecycle loop: signals in, incidents handled, roles
        improved."
      milestones:
        - id: M5.1
          title: Maintain integration
          verification: A synthetic alert becomes a prioritised work item; a simulated
            incident runs detect, operator-approved mitigation, remediation and
            postmortem; an injected CVE advisory yields a severity-prioritised
            upgrade task.
          validatesRisk: null
          tasks:
            - id: T5.1.1
              title: Signal ingestors and the triage role
              completionCriteria:
                - A synthetic alert becomes a prioritised task.
                - An operator-filed GitHub issue becomes a prioritised task.
              dependsOn: []
              tracesTo:
                - MNT-1
                - PMG-3
            - id: T5.1.2
              title: Incident state machine and postmortem playbook
              completionCriteria:
                - A simulated incident runs detect, approve, remediate,
                  postmortem.
              dependsOn:
                - T5.1.1
              tracesTo:
                - MNT-2
            - id: T5.1.3
              title: Dependency upgrade tasks with severity priority
              completionCriteria:
                - An injected CVE advisory yields a severity-prioritised upgrade
                  task.
              dependsOn:
                - T5.1.1
              tracesTo:
                - MNT-3
            - id: T5.1.4
              title: Drift audit tasks
              completionCriteria:
                - Planted drift is detected and a reconciliation task is raised.
              dependsOn: []
              tracesTo:
                - MNT-4
        - id: M5.2
          title: Evals and the improvement loop
          verification: The full eight-phase lifecycle runs on the sample project under
            mpgm, and mpgm's own backlog is maintained by mpgm; every
            REQUIREMENTS MUST maps to a passing verification or a filed defect.
          validatesRisk: null
          tasks:
            - id: T5.2.1a
              title: Eval harness core and the adoption gate
              completionCriteria:
                - A role change without a green eval is blocked.
                - The section 1 role freeze is lifted.
              dependsOn: []
              tracesTo:
                - AGT-6
            - id: T5.2.1b
              title: Per-role eval suites for every shipped role
              completionCriteria:
                - Every shipped role has a green baseline suite.
              dependsOn:
                - T5.2.1a
              tracesTo:
                - AGT-6
            - id: T5.2.2
              title: Feedback miner
              completionCriteria:
                - "One adopted refinement lands via the full loop: miner, diff,
                  review, eval, adopt."
              dependsOn:
                - T5.2.1a
              tracesTo:
                - AGT-7
            - id: T5.2.3
              title: Model routing table
              completionCriteria:
                - The routing table is honoured per task class (test).
              dependsOn: []
              tracesTo:
                - AGT-5
---

# mpgm-plan

## summary

The remaining mpgm plan (P3-P5) as an executable task graph. Task traces cite REQUIREMENTS and DESIGN ids, which are not yet artifacts of this project — that migration is T3.1.8 — so they resolve against the documents rather than against the trace index for now.

## risks

- {"id":"R5","assumption":"Worktree-parallel implementation with merge-gated CI works at useful throughput.","validatedBy":["M3.1"]}
- {"id":"R7","assumption":"Tool-boundary secret brokering (no secrets in session env) is implementable against the SDK.","validatedBy":["M3.1"]}

## phases

- {"id":"P3","title":"Build Loop","intent":"Implement and Test phases, and the point at which mpgm begins executing its own plan.","milestones":[{"id":"M3.1","title":"Implement loop","verification":"mpgm implements, reviews and merges a real task of its own backlog end to end with green CI, with the task journey visible live on the scrum board.","validatesRisk":"R5","tasks":[{"id":"T3.1.1","title":"Worktree manager","completionCriteria":["Parallel tasks touch the same repository without conflict (test)."],"dependsOn":[],"tracesTo":["ADR-5","IMP-1"]},{"id":"T3.1.2a","title":"ci.checks contract and GitHub Actions integration","completionCriteria":["A red CI run blocks the merge."],"dependsOn":[],"tracesTo":["IMP-2","SAF-5"]},{"id":"T3.1.2b","title":"Repair loop with bounded retry and one tier escalation","completionCriteria":["An induced CI failure is repaired within budget.","The tier-escalation retry is exercised.","Budget exhaustion escalates to the operator."],"dependsOn":["T3.1.2a"],"tracesTo":["IMP-2","NFR-1"]},{"id":"T3.1.3","title":"Review flow with an independent reviewer","completionCriteria":["An authored change merges only after an independent review event."],"dependsOn":["T3.1.1","T3.1.2a"],"tracesTo":["IMP-3"]},{"id":"T3.1.4","title":"Convention enforcement in the review rubric","completionCriteria":["A planted deviation is flagged (test)."],"dependsOn":["T3.1.3"],"tracesTo":["IMP-4","CTX-1"]},{"id":"T3.1.5","title":"Secret broker proxy","completionCriteria":["A printenv-style leak test shows no secret in the transcript."],"dependsOn":[],"tracesTo":["ADR-6","SAF-2"]},{"id":"T3.1.6","title":"Destructive-operation guard","completionCriteria":["A destructive call without a prior dry run and confirmation event is blocked (test)."],"dependsOn":[],"tracesTo":["SAF-4"]},{"id":"T3.1.7","title":"PM projector and pm.github contract","completionCriteria":["A board is bootstrapped from the gated Plan.","A task state change is reflected on the board (test).","Re-bootstrapping converges without duplicates."],"dependsOn":[],"tracesTo":["PMG-1","PMG-2","PMG-4"]},{"id":"T3.1.8","title":"Switchover to self-hosting","completionCriteria":["mpgm dispatches and merges its first self-task."],"dependsOn":["T3.1.1","T3.1.2b","T3.1.3","T3.1.4","T3.1.5","T3.1.6","T3.1.7"],"tracesTo":["IMP-1","AGT-6"]},{"id":"T3.1.9","title":"Bootstrap attestation","completionCriteria":["An attested task counts as done for scheduling.","An attested task is never reported as a session mpgm ran (test)."],"dependsOn":["T3.1.8"],"tracesTo":["ORC-3","HIL-5"]}]},{"id":"M3.2","title":"Test phase and dashboard","verification":"A Test phase run over mpgm itself: a coverage report, one adversarially found defect round-tripped to a fix, and the sample service ready for P4.","validatesRisk":null,"tasks":[{"id":"T3.2.1","title":"test.nfr contract and runner","completionCriteria":["The coverage report lists verified and unverified requirements."],"dependsOn":[],"tracesTo":["TST-2","TST-3"]},{"id":"T3.2.2","title":"Adversarial test role","completionCriteria":["A planted bug is caught by generated tests on the sample project."],"dependsOn":[],"tracesTo":["TST-4"]},{"id":"T3.2.3","title":"Flaky detection and quarantine ledger","completionCriteria":["A flaky test is auto-quarantined.","Coverage drops accordingly rather than silently holding."],"dependsOn":["T3.2.1"],"tracesTo":["TST-6","TST-2"]},{"id":"T3.2.4","title":"Defect artifacts and routing","completionCriteria":["A defect round-trips through fix and re-test."],"dependsOn":[],"tracesTo":["TST-5","ORC-1"]},{"id":"T3.2.5a","title":"Dashboard backend: read-only projection API","completionCriteria":["The API serves live run data (test)."],"dependsOn":[],"tracesTo":["OBS-3"]},{"id":"T3.2.5b","title":"Dashboard UI over the projection API","completionCriteria":["The dashboard renders a live run."],"dependsOn":["T3.2.5a"],"tracesTo":["OBS-3"]},{"id":"T3.2.6","title":"Sample service as a deployable web service","completionCriteria":["The service builds and its tests are green in its own repository and CI."],"dependsOn":[],"tracesTo":["IMP-1","IMP-2"]}]}]}
- {"id":"P4","title":"Delivery","intent":"Deploy pipeline and the observability projections over real runs.","milestones":[{"id":"M4.1","title":"Deploy pipeline","verification":"The sample service is deployed to staging and promoted; a second release with an induced fault auto-rolls back with the outcome recorded.","validatesRisk":null,"tasks":[{"id":"T4.1.1","title":"env.provision contract and IaC for test and staging","completionCriteria":["An environment comes up and down from repository config alone."],"dependsOn":[],"tracesTo":["DEP-1","DEP-4"]},{"id":"T4.1.2","title":"release.deliver contract and CD delegation","completionCriteria":["A staged release with a tested rollback path on the sample service."],"dependsOn":["T4.1.1"],"tracesTo":["DEP-2","DEP-3"]},{"id":"T4.1.3","title":"Health verification and promote/rollback decisions","completionCriteria":["An induced regression auto-rolls back and the outcome is recorded."],"dependsOn":["T4.1.2"],"tracesTo":["DEP-2","DEP-5"]},{"id":"T4.1.4a","title":"Approval gate on the release path","completionCriteria":["A release delivered to an environment the project marks as requiring approval is impossible without an approval event.","Which environments require approval is read from project configuration, never from a hardcoded name."],"dependsOn":["T4.1.3"],"tracesTo":["HIL-2"]},{"id":"T4.1.4b","title":"Approval gate on the environment path, and declaring production","completionCriteria":["Every env.provision operation that can change what a gated environment serves is gated, bringing it down included.","production is declared, once nothing can reach it unapproved."],"dependsOn":["T4.1.4a"],"tracesTo":["HIL-2","DEP-4"]},{"id":"T4.1.4c","title":"Single-use confirmation for a state that can recur","completionCriteria":["A confirmation of a no-image up, or of a down, given against an environment reporting nothing is spent when that call proceeds, so an identical later call asks for a fresh one.","Confirmations of a repository, environment and digest are untouched, which is what a rollback firing in a different run than its deliver depends on.","The change says whether a confirmation is spent on the gated call being entered or on its returning, and why that choice fails closed.","DESIGN section 9's acceptance of the recurring empty-state identity is withdrawn in the same change."],"dependsOn":["T4.1.4b"],"tracesTo":["HIL-2","DEP-2"]},{"id":"T4.1.5","title":"The rollback verb","completionCriteria":["An operator can roll back a declared environment from the CLI; for an environment the project marks as requiring approval, gated only when the digest was never confirmed for that environment.","A rollback that reaches the environment is recorded in the event log as having reached it, even when it then fails, and that record exists before the provider is called — the way every other side effect in this kernel is recorded (EffectIntended, src/effect/journal.ts, DESIGN section 6) — so a rollback killed mid-call is not lost.","Two rollbacks that fail with the identical error type, one thrown before the environment is touched and one thrown after it has been recreated on the restored digest, are recorded differently (test).","Every refusal this verb can reach before the environment is touched is enumerated in the change and tested to leave no record of a rollback: an environment the manifest does not declare, an absent or unreadable repository, a malformed target release, and a gate refusal. Each records the refusal itself, so an operator who tried is in the log either way (HIL-5). The automatic DEP-2 path, which records a rollback-failed outcome for every throw, is unchanged.","A rollback whose provider returns with the environment not up is reported to the operator as a failure and exits non-zero.","The failure message says whether the environment may already be serving the restored digest, and what was recorded, alongside the provider's own message (CONV-3)."],"dependsOn":["T4.1.4b"],"tracesTo":["DEP-2","HIL-5"]},{"id":"T4.1.6","title":"Release outcome artifacts","completionCriteria":["A deploy outcome is written as a versioned artifact and survives the run that produced it."],"dependsOn":["T4.1.3"],"tracesTo":["DEP-5"]}]},{"id":"M4.2","title":"Observability projections","verification":"Spend and quality dashboards populated from real self-hosted runs; kernel overhead measured under 10% of run wall-clock; a clean-machine install reaches a gated Definition artifact within one hour, timed; a redirection issued while a task is in flight changes what its next non-review session is told (narrowed by T4.3.27); a coverage run over this repository's own history names every commit whose trace claim it could not read, and names none.","validatesRisk":null,"tasks":[{"id":"T4.2.1","title":"Metrics projections per phase, role and run","completionCriteria":["mpgm status --metrics reports cost, latency, retries and success rates."],"dependsOn":[],"tracesTo":["OBS-2","NFR-3"]},{"id":"T4.2.2a","title":"Gate rejection and rework rates, per run and in order","completionCriteria":["Two rejection rates, not one, because this kernel calls two different things a gate: the phase gate an operator approves or rejects (GateApproved, GateRejected, HIL-1) and the merge gate that refuses a change (decideMerge, src/implement/merge.ts, whose MergeRefusal names checks-not-green, no-review, undeclared-deviation and the rest). They are reported separately rather than summed: an operator refusing a phase artifact and CI refusing a merge are different failures with different remedies.","Each rate says what it divides by. The phase-gate rate divides GateRejected by the gates that were decided (GateApproved plus GateRejected), not by the gates presented — a gate still waiting on an operator is not a rejection that has yet to happen.","The merge gate logs no refusal. decideMerge returns a MergeDecision and nothing writes it to the log, so this rate is reconstructed from what is written: ChecksReported, ChangeReviewed, and BudgetExceeded for a task out of repair or review rounds. The change says which events it reconstructed from and which MergeRefusal cases it cannot see, rather than implying the taxonomy is fully observable.","The rework rate is not the retry count T4.2.1 already reports. AggregateMetric.retries (src/state/metrics.ts) folds validation retries, CI repair rounds and review rework rounds into one figure. Rework here counts the review rounds that sent a change back to its author: a ChangeReviewed with approved false, and one with approved true whose undeclaredDeviations is not empty — src/implement/loop.ts dispatches a fresh session on both, and the second is the round T4.2.4 spent twelve sessions and $29.52 on. Two tests: a run holding a task repaired for CI and never reworked shows retries and rework differ; a run holding an approving review that carries an undeclared deviation shows the rework rate counts it, so a rate reading approved alone fails.","Longitudinal means ordered, not merely three. The report gives each rate per run in the order the log holds them, and a test whose three runs carry deliberately different rates reads three different figures — a report that averages them into one, or that emits a constant, fails that test (CONV-6).","The surface is stated rather than assumed. mpgm status --metrics with no --run already prints a metrics block for every run (src/cli/commands.ts), in map-iteration order and with no series across them; whatever this adds — a flag on status or a verb of its own — says which it is and refuses the arguments it cannot honour, the way every other verb does.","The rates are computed from the log as it already stands: this task adds no event, and nothing in src/implement keeps a tally. OBS-4 is a report over history, and a counter kept alongside the loop would be a second source of truth for what the log already holds (ADR-2)."],"dependsOn":["T4.2.1"],"tracesTo":["OBS-4"]},{"id":"T4.2.2b","title":"The escaped-defect rate, over defects nothing has filed yet","completionCriteria":["The rate is read from the Defect artifacts (src/test/defect.ts) through the artifact store. The event catalog has no defect event and this task adds none.","A defect is escaped when the ChangeMerged for the task its route names precedes the TaskCompleted that filed the defect artifact. TaskCompleted.artifactRefs and the event's own timestamp are the only dating available, because a Defect history entry carries none. A defect whose route names a task that merged afterwards is the fix, not an escape — counting it would make the rate climb with every defect closed.","The rate divides escaped defects by the tasks that merged, not by the defects filed. A defect still open carries no route and so names no task: it is reported beside the rate as a count no rate can attribute, so a run with five unrouted defects does not read as a run with none.","The change says which run a defect belongs to — the run that found it (producedBy.runId on the artifact) or the run that merged the task its route names — since those differ and the report is per run.","No run has filed a defect. Nothing outside the tests calls fileDefect, so the rate over this repository's own log reads as no defects filed and not as 0%; a report that cannot tell those two apart fails (test). The test builds its defects through the real transitions — fileDefect, routeDefect, recordFix, retestDefect — never by hand-writing a Defect literal, which can hold a shape the lifecycle never produces.","The figure joins the report T4.2.2a delivers rather than arriving on a surface of its own."],"dependsOn":["T4.2.2a"],"tracesTo":["OBS-4","TST-5"]},{"id":"T4.2.3","title":"Progress output from a running verb","completionCriteria":["A long-running verb reports each session as it starts and finishes, on the terminal that started it, before the run ends."],"dependsOn":[],"tracesTo":["OBS-3","NFR-2"]},{"id":"T4.2.4","title":"An operator's control of a running task reaches it","completionCriteria":["A redirection names the task it is aimed at, requeues it, and a planted instruction in the note is demonstrably obeyed by that task's next session. (Narrowed by T4.3.27: a review session is never told a note addressed to the implementer, and a note is spent by the first non-review session that reads it.)","Pause and kill likewise stop the implement loop, which reads none of the three today."],"dependsOn":[],"tracesTo":["HIL-3","HIL-5"]},{"id":"T4.2.5","title":"A trace claim a commit makes is read, or reported unread","completionCriteria":["The Traces trailer is read as a traces-to-kind link, which is what the P1 bootstrap commits spell their claims with and what the index does not read today. The set of keys counted as verifying is unchanged: Verifies remains the only one, so nothing this task adds can raise a coverage figure (test).","A trailer value that is not id-shaped puts no node in the graph — it is reported, never indexed; this history carries values like DESIGN section 4.1 and PLAN M1.3 verification alongside the ids. A value that is id-shaped only once trailing punctuation is stripped resolves to that id and never becomes a second node beside it (test).","An unrecognised trailer whose values are id-shaped is reported by key and commit, so the next spelling somebody invents is visible rather than discarded. One whose values are not — Co-Authored-By, Signed-off-by — is not reported, and a commit carrying only those produces no output (test).","The tests stand on a repository the test builds, not on this repository's own history: CI checks out at depth one, so a test that counts commits here finds nothing dropped and passes while the defect is live.","The keys the index reads are written down where a commit author looks, not only in the module that reads them. The vocabulary was invented around rather than followed because nothing outside that module states it.","The change says which requirements move from untraced to traced once these trailers are read. T3.2.1 delivered the coverage report and was accepted against an index that discarded them, so the report changes under a milestone already signed off."],"dependsOn":[],"tracesTo":["ADR-4","TST-2"]},{"id":"T4.2.6","title":"The dashboard carries the run's own figures","completionCriteria":["The run page carries the per-phase and per-role breakdown, latency, retries, success rate and the quality rates — the figures T3.2.5a and T3.2.5b did not deliver. Run-level spend already renders (src/dashboard/render.ts) and is not what is missing. M4.2 is verified on spend and quality dashboards populated from real runs, and computeRunMetrics (src/state/metrics.ts) is reached today only from src/cli/commands.ts.","The figures come from the run's events and the artifact store, not from its folded state. runProjection (src/dashboard/projection.ts) takes a RunState, which carries run-level spend correctly but folds away which phase was current at dispatch and how long a task took.","The per-task spend the page shows today is wrong, and this change corrects it. reduce.ts resets a task's usage to zero on every TaskDispatched, so the column in src/dashboard/render.ts reports a repaired or reworked task's last session alone. That column reads the figure computeRunMetrics computes, or the panel is a second wrong answer standing beside a right one.","A figure with nothing to say renders as having nothing to say. computeRunMetrics already returns null rather than 0 for successRate and avgLatencyMs, for exactly this reason; a panel printing 0% for a run where no task has finished reports total failure (test).","The test asserts the figures the page shows, not the headings above them. A panel that renders its labels and no data satisfies any test that only looks for the section, which is how a promised panel can appear to exist (CONV-6).","DashboardServer (src/dashboard/server.ts) takes a projector and a trace index today; the event log and artifact store these figures need are plumbed through serve (src/cli/commands.ts), which already holds the root and the schemas."],"dependsOn":["T4.2.2b"],"tracesTo":["OBS-2","OBS-3"]},{"id":"T4.2.7","title":"A completed task names the artifacts it produced","completionCriteria":["TaskCompleted carries artifactRefs naming the artifacts the task produced, in place of the artifactRefs: [] SessionRunner emits unconditionally today (src/agent/runner.ts, its one append site). Nothing downstream changes to read them: artifactRefSchema is already in the catalog (src/event/catalog.ts), reduce.ts already folds the field onto task state, and mpgm elicit (src/cli/commands.ts) already populates it. src/demo/workload.ts emits a populated TaskCompleted too, but it is a fixture generator rather than the task path. This is a producer gap on the task path alone.","The change says where the refs come from without breaking the implement loop. SessionRunner appends TaskCompleted inside runTask and holds no artifact store, and runTask has two production callers: src/phase/runner.ts, which writes the artifact only after runTask has returned, so the artifact does not exist when the event is written today; and src/implement/loop.ts, which has no artifact store and no declared output at all. Moving the append into the phase runner would leave every implement, review and rework session with no TaskCompleted — reduce.ts never marks those tasks completed and completedTasks (src/plan/apply.ts) empties, which stops self-hosting. A test covers an implement-loop session as well as a phase session and fails if either stops completing.","The test drives a real phase run and asserts the refs against the artifacts the store holds afterwards, by id, path and version. A test asserting only that artifactRefs is non-empty passes on one hard-coded ref, which is the shape of a criterion satisfied by a no-op (CONV-6).","src/state/escaped-defect-rate.ts is corrected. Its doc says TaskCompleted.artifactRefs and the event timestamp are the only dating available for when a defect was filed, and T4.2.2b's criterion above says the same — that is the statement being corrected, not a second opinion standing beside it. Artifact producedBy.task names the task that wrote that version, so the fallback dating is the lowest-version Defect record — the version fileDefect wrote — and that task's TaskCompleted timestamp. Not the latest version: the module reduces to latestPerId before it counts anything, and for a routed or verified defect the latest provenance is routeDefect's or retestDefect's task, whose completion falls after the merge and would flip a fix into an escape — the defect commit 0f5d0cf already fixed once from the artifactRefs side.","That fallback is tested on a defect handed in at all four lifecycle versions, not one. A single-version fixture cannot tell the lowest-version provenance from the latest, so it passes with the misdating live (CONV-6). The test asserts that a fix landing — the named task merging after the defect was filed — still reads as not escaped when artifactRefs is empty and only the fallback is available.","undated keeps a case some input can still reach, and the change names it. A task still running is not it: the phase runner writes the artifact only after the session completed, so the artifact strictly post-dates the event. The production case is the panel tally — src/playbook/graph.ts gives a tally step the produces of the node it closes, src/phase/runner.ts writes that artifact, and a tally emits VoteTallied and never TaskCompleted because it runs no session. A tally-produced artifact is datable by neither route, and that is what undated reports.","This task files no defect and does not make the rate non-zero. phases/ holds definition, scope, design and plan playbooks and no test playbook, and fileDefect has no call site outside the export list in src/index.ts, so nothing yet writes a Defect artifact. Nothing reads TaskState.artifactRefs either — every production reader of artifactRefs today is on GateState. The refs are for OBS-1 run reconstruction; the rate still reads as no defects filed rather than 0%, and the change says so rather than reporting something it has made measurable in principle only."],"dependsOn":["T4.2.2b"],"tracesTo":["OBS-1","OBS-4"]},{"id":"T4.2.8","title":"A session's own duration is recorded","completionCriteria":["The log records how long a session took. Nothing does today: SessionResult (src/agent/session.ts) carries termination, structured output, usage, turns, denials and an error message and no duration, and src/agent/claude-provider.ts maps only total_cost_usd, usage, num_turns and permission_denials off the SDK result. Without this there is no overhead figure to compute (T4.2.9), only task span, which is what metrics.ts already reports as latency.","The SDK reports more than one duration and the change says which it took and why. duration_ms is the whole CLI session, and this harness's own work runs inside it — the PreToolUse policy gate, secret substitution, and the ToolCallLogged append the gate makes on every tool call, which is most of the events in this repository's log. Subtracting the whole session as model time would charge the harness's in-session cost to the model and understate exactly the figure NFR-3 bounds. The API time is the narrower reading; recording both is the option that lets T4.2.9 report the difference rather than pick blind.","CONV-7 is followed as written, not paraphrased: add a field, bump the registered version, and carry older payloads forward with an upcaster (kb/conventions.md). EventRegistry.validate throws when a required field is absent at v1, so an added required field without the bump breaks replay of every run already on disk. The precedent in this repository is operatorIntervened v1 to v2 with upcastOperatorIntervenedV1 (src/event/catalog.ts). A run from before this task must replay, and must read as unmeasured rather than as a session that took no time.","Every construction site of a SessionResult is covered, not just the live provider. runWithWallClock (src/agent/budget.ts) builds a synthetic result when a wall-clock budget trips, and the scripted provider builds them for tests; a duration that is present on one path and absent on the others produces a figure that silently changes meaning with how the session ended.","A test replays a log written before the field existed and one written after, and the two fold without error to different readings. A test that only checks the new field round-trips passes while the upcaster is missing (CONV-6)."],"dependsOn":[],"tracesTo":["OBS-1","NFR-3"]},{"id":"T4.2.9","title":"Harness overhead, against a denominator that means something","completionCriteria":["The numerator is stated as a formula before anything is reported. NFR-3 bounds scheduling, context assembly and validation; the change says which spans it subtracts from which, names any of the three it cannot see, and does not report a single figure that implies all three. Context assembly is measurable at both its call sites — assembleContext in src/phase/runner.ts and again in src/implement/loop.ts, which is the path every mpgm implement uses — and both are outside runTask, so neither falls inside the span a session duration covers.","The denominator is not the raw span of a run, and the change says what it used instead. A run id defaults to run-1 (src/cli/main.ts) and every verb appends RunStarted only if the run does not already exist, so one run accumulates across weeks of separate CLI invocations: this repository's own log holds a single run of 11,735 events spanning 27 August to 15 September 2026, almost all of which is the operator not being at the keyboard. RunState.startedAt to the last event would put nineteen days under the division and report overhead near 100%, which measures operator absence and not the harness.","Summing task spans is not the alternative. Over that same log the first TaskDispatched to TaskCompleted spans sum to more than twice the run span, because runPhase schedules to a concurrency of four and because separate CLI invocations overlap within one run id. A numerator built that way goes negative. The change states its idle rule and shows the figure moving when that rule changes.","T4.2.1 already claims NFR-3 and does not measure it. Its tracesTo carries NFR-3 while its criterion reads that mpgm status --metrics reports cost, latency, retries and success rates — latency is task span, not overhead. The change says so, so the trace index does not show NFR-3 covered twice with one of them false.","Two runs at deliberately different ratios read different figures, and a run whose sessions carry no recorded duration reads as unmeasured rather than 0% — the null discipline computeRunMetrics holds for successRate and avgLatencyMs and computeGateRates holds for a gate nobody decided. A constant, or a figure whose two sides come from the same span, passes a test that only checks a number came back (CONV-6).","The measured figure is reported against the 10% threshold over a real self-hosted run, and DESIGN ADR-1 is cited either way. That is the only place DESIGN mentions NFR-3, and it asserts the harness is I/O-bound around model calls and that NFR-3 is trivially met — a measurement over the threshold would contradict a stated ADR rationale, which is a finding and not an implementation detail."],"dependsOn":["T4.2.8","T4.2.6"],"tracesTo":["NFR-3","OBS-2"]},{"id":"T4.2.10","title":"A first gated Definition artifact, from a clean install and timed","completionCriteria":["The elapsed time from a fresh clone to an approved Definition gate is measured and reported. NFR-6 is a threshold — within one hour — so improving the path without timing a real walk of it verifies nothing, and an estimate is not a measurement.","The walk includes the step that makes the phase runnable at all. phases/definition.yaml declares definition-elicitation at optional false, produced by mpgm chat definition before the phase runs, and src/phase/runner.ts returns blocked with a missing required input before dispatching anything without it. That interactive dialogue is the unbounded term inside the hour NFR-6 bounds, and a quick start that omits it documents a second command that blocks.","The path is written where a newcomer looks. README.md is 36 lines, its quick start is npm install and npm run check, and it names no mpgm verb, no credentials and no phase; its status line still says the kernel begins at T1.1.2, wrong since self-hosting began at T3.1.8; and its account of npm run check omits the secret scan and the milestone demos, four of which need Docker. DESIGN section 4.4 does enumerate the verbs, so they are not undocumented — but a design document is not a quick start, and mpgm is not on PATH: package.json is private and the invocation is node ./bin/mpgm.mjs.","What is new here is the timing and the documentation, and the change says so rather than rebuilding M1.3. scripts/demo/definition-phase.mjs already creates a clean workspace, runs chat definition then run definition, asserts the gate was presented and not auto-approved, approves it and replays. Its operator answers are scripted, so timing it measures a scripted operator rather than the competent engineer NFR-6 describes; the change says which of the two it timed.","The measurement is taken from a clean environment and the change says how it got one. A node_modules, a dist or a .mpgm directory carried over from a machine that has already built this repository hides exactly the setup cost NFR-6 is about, and the build is required: bin/mpgm.mjs imports from dist.","It is operator-run rather than in CI, with the other demos that make real model calls. A timing taken without credentials would be measuring the failure path.","The measured time is the finding, whatever it is. If the walk takes longer than an hour, or cannot be completed without opening a source file, that is reported rather than worked around by moving where the walk starts or stops."],"dependsOn":[],"tracesTo":["NFR-6"]},{"id":"T4.2.11","title":"A sentence that starts with a trailer key is not a trace claim","completionCriteria":["A Key: value line inside a prose paragraph is not read as a trailer. extractCommitLinks (src/trace/links.ts) scans every line of a commit body, so the wrapped sentence \"verifies: tracesTo, which extractArtifactLinks turned into verifies\" — carried mid-paragraph by two commits in this history — is read as a verifies claim with two comma-separated values. T4.2.5's id-shape filter refuses those values, so today the cost is four NOTE lines rather than four graph edges; but the key that got through is Verifies, the only one TraceIndexStore.coverage counts, and a prose line reading \"Verifies: ORC-1, because ...\" would raise a coverage figure.","Git's own trailer parsing is not the fix and the change does not reach for it. git log --format=%(trailers) reads only the last paragraph of a message, and on this repository it returns a trailer for none of the 24 commits carrying Traces: — those commits put Traces: in its own paragraph above Co-Authored-By:, so git never sees it. Delegating to git would silently discard every claim T4.2.5 just made readable.","The rule is measured against this history before it is adopted. Over main today, 62 recognised-key trailer lines sit in paragraphs whose every line is Key: value shaped, and exactly 2 sit inside prose — the two above. A rule requiring the containing paragraph to be entirely trailer-shaped therefore drops both false positives and keeps all 62 real claims. The change reports those two counts for whatever rule it picks, and a rule that drops any of the 62 is not the rule.","A test carries a commit whose body has a prose line beginning Verifies: and asserts no verifying link is created, and a second commit whose trailer paragraph is well formed and asserts the link is. Without the second half the test passes on a parser that reads no trailers at all (CONV-6).","The test builds its own repository rather than walking this one. CI checks this repository out at depth one, so a test reading its history finds neither offending commit and passes while the defect is live — the same trap T4.2.5 named.","Where a trailer must sit is written where a commit author looks. T4.2.5 put the vocabulary in CLAUDE.md; an author who knows the keys but not the placement rule can still write a claim that is not read, or a sentence that is.","The two commits are not rewritten. Their messages are the history; what changes is that the parser stops misreading them, and the four NOTE lines mpgm trace prints for them stop appearing."],"dependsOn":["T4.2.5"],"tracesTo":["ADR-4","TST-2"]},{"id":"T4.2.12","title":"ChangeMerged names a commit no clone can resolve","completionCriteria":["The sha ChangeMerged carries exists where a reader will look for it. mergeBranch (src/implement/merge.ts) merges the task branch into the local trunk --no-ff and records git rev-parse HEAD, and the kernel pushes the task branch alone (src/cli/commands.ts) and never the trunk — so the recorded commit stays on the operator machine while the pull request's own merge commit, the one every clone has, is recorded nowhere. Four events already name a commit absent from origin/main: T4.2.2b 24d396e, T4.2.5 d3a0e6b, T4.2.6 887610f and T4.2.7 6f0affd.","The change picks between pushing the trunk after the local merge and recording the sha the pull request's merge produced, and says which and why. The two are different claims about where truth lives: pushing makes the kernel's merge the fact and the pull request closing a consequence; reading back makes GitHub the fact and the local merge a rehearsal. A change recording both says which one a consumer is to believe.","The resume path still answers. gitMergeContract.check resolves by merge-base --is-ancestor tip into against the local repository (src/implement/merge.ts), so a merge that comes to depend on a push says what check answers when the merge landed and the push did not, and fails closed toward a merge redone rather than a merge lost.","What the existing four events cost is reported rather than assumed. They are not rewritten — the log is append-only (DESIGN section 6). The escaped-defect rate reads a ChangeMerged's ts and taskId and never its commit (src/state/escaped-defect-rate.ts), so no figure is wrong today; what is lost is reconstruction from a fresh clone (OBS-1), and the change names every consumer that reads the field at all.","The operator ritual this removes is named. Local main diverges from origin/main after every pull request merge, because the loop merged locally too, and is reset to origin/main by hand — three times in this history (T4.2.5, T4.2.6, T4.2.7). A fix that leaves the reset in place has not finished.","The test builds a repository with a remote and asserts the recorded sha is reachable from that remote's trunk. A test asserting only that some sha was recorded passes against the defect (CONV-6), which is why it is not the test."],"dependsOn":[],"tracesTo":["OBS-1","IMP-1"]},{"id":"T4.2.13","title":"The last rework round does not escalate the model, the way the last repair round does","completionCriteria":["A review-rework round escalates one model tier on the final attempt, or the change says why review differs from CI repair. repairUntilGreen already escalates its last attempt (isFinal && canEscalate(options.model), src/implement/repair.ts), which is what T3.1.2b delivered and what PLAN section 3 promises post-switchover. The rework dispatch (track('rework', round, ...) in src/implement/loop.ts) passes no model at all, so every round runs on the implementer role's frozen claude-sonnet-5.","T4.2.9 is the case the change is measured against: three rework rounds, required checks green at every one, three rejections, blocked on BudgetExceeded kind=reviews, and no tier ever moved — on a task PLAN section 3 assigns to Opus 5.","Which round escalates is stated and defended. The last is T3.1.2b's choice for CI; escalating every round spends the stronger model on rounds the weaker one closes; escalating none is the behaviour today.","The PLAN Model column is not quietly made binding. planTaskSchema (src/schemas.ts) carries no model field, so the gated Plan artifact never holds one and no code path can read it; PLAN section 3 says the column is advisory and hands routing to T5.2.3. A change that does make a per-task model reach dispatch says so and revises section 3 and T5.2.3's scope in the same commit; one that does not says the escalation is role-relative and the column stays documentation.","The escalated round is legible in the log afterwards. TaskDispatched records model, so a reader can tell which round ran on which, and the test asserts it there rather than on a return value.","The cost budget is addressed rather than assumed. A stronger tier costs more per round against a task ledger measured in dollars (AGT-4), so the change says what happens when the escalated round would exhaust what is left: refusing is a decision, silently dropping back a tier is not.","The test rejects every round and asserts the final rework was dispatched one tier up, and that a task approved on round one never escalates. Without the second half the test passes on an implementation that escalates unconditionally (CONV-6)."],"dependsOn":[],"tracesTo":["AGT-5","IMP-3"]},{"id":"T4.2.14","title":"A review's findings are a count in the log, so a refusal cannot be reconstructed","completionCriteria":["A blocked task's refusal can be read back from the log alone. The review output schema carries findings as an array of {file, line?, concern, remedy, severity} (src/schemas.ts); ChangeReviewed stores findings as a number (src/event/catalog.ts). The implementing session sees the detail in its rework prompt and nothing else ever does, because transcripts are deliberately not an interface — so once a task blocks, why it was refused exists nowhere an operator or a later session can read.","T4.2.10 is the case the change is measured against: its third review ends \"Two smaller inaccuracies and one assertion gap follow\" and the log holds findings: 4, so the operator redirecting that task could carry only what the prose summary happened to name.","The precedent in the same payload is cited rather than rediscovered: deviations, declaredDeviations and undeclaredDeviations are all kept as arrays precisely so a reader need not infer them. This is OBS-1 — a log sufficient for full run reconstruction — failing on the event that decides whether work merges.","CONV-7 followed: a payload only grows, so this is a version bump with an upcaster carrying older events, with SessionUsage v1 to v2 (T4.2.8) as the worked example.","Inline or behind a blobRef is the change's call and it justifies the one it makes against a review returning thirty findings on a large diff; ToolCallLogged.outputBlob is the existing pattern for payload text that can be big.","Redaction at log-write is checked against whatever the new field carries rather than assumed to cover it, since findings quote file paths and code.","The test blocks a task, replays the log alone, and reads back every finding's severity and remedy. Asserting a non-zero count is what the code already does (CONV-6)."],"dependsOn":[],"tracesTo":["OBS-1","IMP-3"]},{"id":"T4.2.15","title":"A merge the operator performs by hand leaves the task blocked in the log forever","completionCriteria":["A task whose change reached the trunk is recorded as merged whoever performed the merge. ChangeMerged is appended by mergeBranch (src/implement/merge.ts) and nowhere else, so a task the loop abandons and an operator then merges on GitHub never gets one. M4.2 is the case and it is measured, not asserted: 13 of its 15 tasks carry a ChangeMerged and T4.2.9 and T4.2.10 do not, both having ended on BudgetExceeded kind=reviews limit=3 (T4.2.9 three times) before being merged by hand as pull requests 134 and 135.","What the gap costs is named rather than left to inference, because every figure below is wrong today and reads plausible: folded state reports both tasks blocked while their code is on main; the dashboard shows 3 blocked on a run whose work is done; the implementer success rate counts them as failures; and the escaped-defect rate divides by the tasks that merged (src/state/escaped-defect-rate.ts), which is 28 where the truth is 30. This is OBS-1 — a log sufficient for full run reconstruction — failing in the milestone that delivers observability, the same shape as T4.2.12 (a sha no clone could resolve) and T4.2.14 (a refusal that could not be read back).","TaskAttested is not the answer and the change says why rather than reaching for it: the catalog defines it as a plan task completed **outside the harness** (src/event/catalog.ts) and reduce.ts sets status 'attested', which is false here — the sessions ran inside the harness and their cost is already in the ledger; only the merge happened outside. Attesting would also leave ChangeMerged absent, so the merged-tasks denominator stays wrong. The 10 genuinely attested tasks (T3.1.1 to T3.1.9) are the contrast.","The change picks between a verb the operator runs when they merge by hand and the kernel observing the trunk, says which and why, and does not let a claim go unchecked: an operator asserting a merge that never landed would put a sha in the log that no clone resolves, which is the defect T4.2.12 just closed. Whatever it records is verified against the repository the way gitMergeContract.check already does, and fails closed toward refusing the record rather than writing an unverifiable one.","A task reaching this path was abandoned on a budget, so the change says what the recorded event claims about review: the last ChangeReviewed for T4.2.9 and T4.2.10 rejected, and a merge recorded as though the gate passed would make the merge-gate refusal rate read better than the run's history. Recording that the operator overrode a refusal is a different fact from recording that no refusal happened (HIL-5).","T4.2.9 and T4.2.10 are brought into the log by the change or the cost of leaving them out is stated: their events are not rewritten — the log is append-only (DESIGN section 6) — so anything recorded now is appended with its own later timestamp, and the change says what that does to any figure that reads ts ordering, the escaped-defect rate above all. T4.2.9 also carries a redirection note whose only purpose is to tell a future session the task is already done; the change says whether that note is now retired.","The test drives a task to BudgetExceeded, records the operator's merge, and asserts from the log alone that the task reads merged, that the recorded sha is reachable from the trunk, and that the merged-tasks denominator moved. A test asserting only that an event was appended passes against a record nothing verified (CONV-6)."],"dependsOn":[],"tracesTo":["OBS-1","OBS-4","HIL-5"]},{"id":"T4.2.16","title":"Seven ADR citations and one convention resolve to nothing, so the dangling report has a permanent floor","completionCriteria":["Every id a commit trailer or an artifact cites resolves to a node in the trace index, or the report states which do not and why that is deliberate. Measured, not asserted: mpgm trace --dangling names eight citations today — ADR-4 from commits 65e0f32, 73bd2db and e5a8212 and from plan tasks T4.2.11 and T4.2.5, ADR-5 from T3.1.1, ADR-6 from T3.1.5, and CONV-6 from commit 7b09783 — against an index holding 268 commit nodes, 150 element nodes, 2 artifact nodes and no node whose id begins ADR- or CONV-.","The cause is named rather than guessed at: an element node exists only where an artifact's data declares an id (extractArtifactLinks, src/trace/links.ts), which is why the 84 requirement ids resolve at all — T4.3.1 filed the Scope artifact that declares them. ADR-1 to ADR-7 live in DESIGN.md and the conventions in kb/conventions.md, and neither document is an artifact, so nothing declares those ids anywhere the index reads. This is T4.3.1's own finding one document over, and the same OBS-1 shape as T4.2.12 and T4.2.14: a claim written in good faith that cannot be read back.","This is what M4.2's own verification asks for and does not get — a coverage run over this repository's history that names every commit whose trace claim it could not read and names none. It names eight, so the milestone cannot be signed off on that leg until the count is zero or the remainder is a stated, deliberate exclusion.","The design schema already fits the citations rather than needing to be bent to them: adrSchema's id is ^ADR-[0-9]+$, exactly the form the eight citations use, and 'design' is registered in projectArtifactSchemas. But designSchema also requires components, interfaces, dataModel, technologies and crossCutting at min(1) each, with a refine over every concern DSG-2 names, so filing DESIGN.md is more than transcribing its ADRs. What the change carried and what it left out is stated, rather than design elements being invented to satisfy min(1) — an artifact padded to pass its own schema is a worse source of truth than the prose it replaced.","CONV-6 is decided explicitly rather than left to fall out: conventions live in kb/conventions.md, which no registered schema covers. Either they become declarable somewhere the index reads, or the change states that CONV- citations are deliberately unresolvable and what that costs — a report with a permanent non-zero floor is one nobody reads, which is how these eight survived this long.","Ids carry across unchanged — ADR-1 to ADR-7 as DESIGN.md already spells them — since three foundation documents and the commit trailers cite them that way and renumbering would dangle the citations it was meant to resolve.","The test asserts the dangling report over this repository's own history is empty, or contains exactly the exclusions the change stated and nothing else. A test over a synthetic fixture passes while the real history still dangles, which is the reading CONV-6 refuses."],"dependsOn":[],"tracesTo":["ART-2","TST-2","OBS-1"]}]},{"id":"M4.3","title":"The Test phase runs","verification":"A Test phase run over mpgm itself, which is what M3.2 named and never performed: a requirement-coverage report over a Scope artifact that exists, an adversarial suite that catches a planted defect, that defect filed as a Defect artifact and round-tripped through route, fix and re-test, and a Test gate presented over what was found rather than over an empty set. Carried from M4.2, whose verification these two legs did not meet: a coverage run over this repository own history names every commit whose trace claim it could not read on a warm index and not only on a cold one; and no task the gated Plan artifact has stopped declaring is counted as a failure or shown in flight. And a rework round escalated to a stronger tier is funded or refused before it starts, with work a budget kill interrupts never left where only a local worktree can see it. And a branch that conflicts with the trunk reaches something that resolves it rather than ending the run. And no task a reviewer approved is recorded as one a reviewer refused. And the requirement coverage this milestone reports measures what is checked rather than how often a trailer was written.","validatesRisk":null,"tasks":[{"id":"T4.3.1","title":"mpgm has no Scope artifact, so its coverage report is empty","completionCriteria":["mpgm's own requirements exist as a scope artifact. artifacts/ holds two files today — artifacts/demo/brief.md and artifacts/plan/plan.v1.md — and the requirement list a coverage report is computed over is assembled from artifacts stored under the scope schema (src/cli/commands.ts). REQUIREMENTS.md is hand-authored from the P1 bootstrap and is not one, so requirementCoverageReport (src/test/nfr.ts) returns zero rows over this repository.","The gate consequence is stated, because it is the reason this task comes first. The Test gate REQUIREMENTS states reads all Must-have requirements verified; over an empty requirement set that is vacuously true, so a Test phase run today would report 0 of 0 verified and a met gate. That is the no-op reading T4.2.2b was written to refuse, one milestone later.","The artifact is derived from REQUIREMENTS.md rather than invented beside it, and the change says what it did with anything that would not fit. Ids are carried across unchanged — ORC-1, TST-5, OBS-4 — because every trace claim in three foundation documents, the commit trailers and the artifact frontmatter already spells them that way (ART-2). An id that changes spelling here silently unverifies whatever cited it.","The quantified thresholds SCP-1 requires are carried or their absence is reported per requirement. NfrRequirement (src/test/nfr.ts) needs a threshold to judge a run against, and nfrCoverage reports not-run and below-threshold as different problems; a requirement arriving with no threshold must read as one the suite cannot judge rather than one it passed.","A test asserts the coverage report over this artifact names both verified and unverified requirements — not that it returns rows. A report of n rows all reading unverified is as uninformative as zero rows and passes any test that counts them (CONV-6)."],"dependsOn":[],"tracesTo":["SCP-1","TST-2"]},{"id":"T4.3.2","title":"A phase's work can be code, and the Test phase says which of it is","completionCriteria":["The Test phase can execute the suites M3.2 delivered. It cannot today: every step a playbook expands to is a session or a panel tally (GraphStep is SessionStep | TallyStep, src/playbook/graph.ts), so nothing a playbook declares can call runAdversarialSuite, nodeTestExecutor, adversarialVerdict (src/test/adversarial.ts), runNfrSuite, nfrCoverage or requirementCoverageReport (src/test/nfr.ts). An agent session can emit an AdversarialSuite; nothing can then run it.","The change picks between a step kind that invokes a bound capability contract and a verb that drives the phase as mpgm implement already does, and says which and why. Both exist as precedent in this codebase and they are not equivalent: a step kind keeps the phase declarative and its evidence inside GateEvidence, a verb keeps the playbook mechanism untouched and puts the sequencing in code.","test.nfr is bound to something that runs. runNfrSuite takes an injected callback — typically invoke on a bound contract — and testNfrContract (src/test/nfr.ts) is a ContractSpec with no provider, no binding and no invocation anywhere outside the export list in src/index.ts. contracts/test.nfr.md is prose. Without a provider the NFR half of the phase has no executor at all.","The test runs a real suite and a real NFR run end to end, not a stubbed executor standing in for both. A provider that returns a fixed passing result satisfies any test asserting the phase completed, and is the shape that let a defect round-trip be accepted as an in-process unit test in T3.2.4 (CONV-6).","Where the adversarial suite executes is stated. nodeTestExecutor writes agent-authored JavaScript into a project directory and runs node --test there, and src/test/adversarial.ts says plainly that the subject restriction is not a confinement boundary and that a case reaches whatever the harness reaches. Running it over this repository is a decision, not a default."],"dependsOn":[],"tracesTo":["TST-1","TST-3","EXT-3"]},{"id":"T4.3.3","title":"The Test phase has a playbook, schemas and a gate","completionCriteria":["phases/test.yaml exists and mpgm run test executes it. The phase itself needs no code registration: PlaybookRegistry.fromDirectory scans phases/, the run verb looks the phase up by name (src/cli/commands.ts), and a playbook's phase field is a free identifier — no enum, no phase-ordering constraint. phases/ holds definition, scope, design and plan and nothing else.","Every artifact the playbook declares is registered as an artifact schema, and the change says which were not. adversarial-suite is in projectOutputSchemas (src/schemas.ts) and not in projectArtifactSchemas, and ArtifactStore validates at write while the playbook loader never consults the registry — so a playbook declaring it today loads and then fails at write. RequirementCoverageReport (src/test/nfr.ts) is a TypeScript interface and not a zod schema at all, so it is in neither registry.","defect is not among them and no step declares one. src/schemas.ts states why it is an artifact schema and deliberately not an output schema: a Defect is built by the round trip in src/test/defect.ts from evidence and a routing decision, not asserted whole by a session. A step asking a session to emit a Defect would make TST-5 a matter of what an agent chose to say.","The gate reads the defects the phase filed, or the change states that it cannot and what that costs. Two facts combine here: none of the four criterion kinds (artifact-exists, agent-assertion, vote-carried, traces-resolve — src/playbook/definition.ts) reads a Defect artifact or a coverage figure, and GateEvidence (src/phase/runner.ts) is filled only from step.produces, so defects written outside that mechanism (T4.3.4) are invisible even to artifact-exists. A criterion kind that reads them has TraceIndexStore.coverage (src/trace/index-store.ts) already available for the coverage half.","An agent-assertion is not a free fallback, and the change does not present it as one. It requires a boolean field on a named task's registered output schema (src/gate/manager.ts treats an absent or non-boolean field as unmet), and no Test-phase output schema has one — adversarial-suite is subject, summary and cases. Resting the gate there means a new output schema and a role to emit it, which is a role-freeze edit (see T4.3.4).","The gate is exercised in both directions. A test presents it over a run with an open high-severity defect and over one without, and the two decisions differ. A gate asserted only on the clean case passes while it is incapable of refusing (CONV-6)."],"dependsOn":["T4.3.2"],"tracesTo":["TST-1","TST-2","EXT-3"]},{"id":"T4.3.4","title":"A defect is filed by the phase, not by a test","completionCriteria":["A failing adversarial case and a below-threshold NFR row each become a Defect artifact on disk. src/test/defect.ts names these two as the producers already in this codebase, and fileDefect has no call site outside the export list in src/index.ts today.","The adversarial producer is completed before it can file anything, and the change does that work rather than assuming it done. fileDefect requires tracesTo non-empty — TST-5 files a defect traced to requirements, and src/test/defect.ts explains that a defect naming no requirement gives the phase it is routed to nothing to check the fix against. No requirement id exists anywhere in the adversarial substrate: not on adversarialCaseSchema (id, kind, about, defect, body), not on AdversarialSuite, not on AdversarialCaseResult, and roles/adversarial-tester.md never asks for one. The NFR producer has it — NfrCoverageRow carries the requirement id — and the adversarial one does not.","Editing that role means editing roles/freeze.json in the same commit, with who approved it and why. adversarial-tester is carried in that manifest by digest and a role that moves without it fails CI. This is stated because the work above forces the edit, and because any new role this task introduces needs the same.","severity, title and an evidence detail that is not empty are supplied rather than assumed. Neither producer carries a severity or a title, and both can hand back an empty detail — AdversarialExecution allows it explicitly and nfrRunOutput's evidence defaults to the empty string — while defectEvidenceSchema requires a non-empty one. A filing path that passes those through throws instead of filing, on exactly the runs that found something.","The defects are written outside the playbook produces mechanism, under artifacts/defect, and the change says where that code lives. A step writes exactly one declared artifact at one fixed basePath (src/phase/runner.ts) and a fan-out's workers get no produces at all — only its collect step does (src/playbook/graph.ts) — so seven failures cannot be seven declared artifacts, and seven versions of one would be collapsed to one by latestPerId (src/state/escaped-defect-rate.ts). The path is not free either: mpgm status --rates lists artifacts/defect, so a defect written elsewhere is invisible to the rate.","The round trip is driven by the phase rather than by a test asserting it. routeDefect, recordFix and retestDefect already refuse any call that skips an edge, so what is missing is a caller: the change says which component routes a filed defect and on what evidence — src/test/defect.ts leaves that judgement to a person or an agent under ORC-1, so the answer is a role or an operator prompt and not an inference from the evidence — and a test drives a planted failure from filed to verified through the real artifact store, reading each version back off disk.","What this does and does not do to the escaped-defect rate is stated correctly. Filing a defect during a Test run does not make the rate read a figure: it divides by the run's own ChangeMerged events, and a Test phase run emits none, so the rate stays null for that run. The rate becomes readable for a run that both merges and files, and it needs the artifact dating T4.2.7 delivers. A criterion claiming otherwise would be met with a hand-built event fixture."],"dependsOn":["T4.3.3"],"tracesTo":["TST-5","ORC-1","TST-4"]},{"id":"T4.3.5","title":"M3.2's verification, run","completionCriteria":["A demo under scripts/demo/ runs the Test phase over a real subject and shows the two legs of M3.2 that never ran: a requirement-coverage report, and one adversarially found defect round-tripped to a fix. M3.2 has three legs and the third — the sample service ready for P4 — did happen; P4 was built on it. T3.2.4 was accepted on the criterion that a defect round-trips through fix and re-test, which an in-process unit test satisfies, and the milestone closed on its tasks rather than on the run.","The demo is operator-run rather than in CI, and the change knows what marks it so. Nothing in package.json annotates a demo as operator-run: every one is listed identically, and the only marker is absence from the check script and from the CI workflow. This demo makes real model calls, which puts it with demo:agent, demo:definition, demo:scope, demo:design and demo:plan — a verification that silently skipped itself would be worse than none.","The defect it round-trips is planted, and the demo fails if the adversarial suite does not catch it. A demo reporting success because the suite found nothing proves the phase ran, not that it works, which is the whole difference between M3.2 being verified and M3.2 having tasks that closed.","The demo asserts the artifacts on disk and the event log after the run, never a session transcript: a Defect artifact at verified, a coverage report naming verified and unverified requirements, and the gate decision in the log. Artifacts are the only interface between phases and gate truth lives in the log, so a demo reading a transcript asserts against the one thing DESIGN says is not the interface.","The subject the suite attacks is stated and is not this working tree by default. nodeTestExecutor runs agent-authored JavaScript with node --test in the project directory it is given, and the subject restriction is documented as not being a confinement boundary.","The change reports what the run found about M3.2 rather than quietly closing it. If the phase cannot meet the gate REQUIREMENTS states — all Must-have requirements verified, no open critical or high defects, NFR results within the Scope thresholds — that is the finding, reported rather than worked around by weakening the gate."],"dependsOn":["T4.3.1","T4.3.4"],"tracesTo":["TST-1","TST-2","TST-5"]},{"id":"T4.3.6","title":"An unread trace claim is named once and never again","completionCriteria":["A trace claim the index could not read is named on every invocation, not only on the one that first read it. Measured rather than asserted: over this repository, mpgm trace --dangling against the working index prints no NOTE line, while the same command against a full rebuild prints 17, naming 16 commits whose Traces: value is a section number rather than an id (DESIGN §4.7, DESIGN §6, PLAN M1.1 verification and twelve more). Neither report is wrong about the history; they disagree because one was asked to read it and the other was not.","The cause is named rather than guessed. The unread claims are the per-call return of TraceIndexer.update() — unrecognisedTrailers and unindexedTrailerValues, printed by trace() in src/cli/commands.ts ahead of whichever mode was asked for — and nothing persists them. When the recorded commit equals HEAD the method returns both arrays empty (src/trace/indexer.ts), and on the incremental path it accumulates reports only for commits in from..head, so a claim read at T4.2.5 is never mentioned again. trace_nodes, trace_links and trace_meta hold no row for an unread claim.","This is the M4.2 verification leg that does not hold. That milestone asks for a coverage run over this repository's own history that names every commit whose trace claim it could not read, and names none dangling. The dangling half holds identically cold and warm — no citation resolves to nothing, one stated CONV-6 exclusion (T4.2.16) — and the naming half holds only on a first index. The same OBS-1 shape as T4.2.12, T4.2.14 and T4.2.16: a claim written in good faith that cannot be read back.","The change picks between persisting the unread claims as rows keyed by the source commit that carried them and recomputing the report over full history on every trace invocation, says which and why, and prices the one it refused: recomputing walks the whole history on a command that is otherwise incremental, and persisting adds a derived table that must be forgotten when its source is. Keying by source is what CLAUDE.md already requires of this index and is what makes an incremental update equal a full rebuild, so a persisted row inherits the forget path update() already reports as forgotten rather than outliving a rewritten history.","Nothing here raises a coverage figure. An unread claim is reported precisely because it was not indexed, and T4.2.5 already settled that a value which is not id-shaped is reported rather than indexed; making the report durable must not quietly make the claim count. The 16 commits are not rewritten — the history is what it is, and the section numbers they cite are true sentences that simply do not resolve to a node.","The test indexes a repository the test builds, indexes it again with no new commits, and asserts the second call still names every unread claim the first did. A test that rebuilds from an empty index passes today and is the test this defect survived."],"dependsOn":[],"tracesTo":["ADR-4","TST-2","OBS-1"]},{"id":"T4.3.7","title":"A task the plan no longer declares reads blocked forever","completionCriteria":["A task id the gated Plan artifact no longer declares is reported as superseded rather than counted as a failure. Measured rather than asserted: folded state holds T4.1.4 at status blocked with blocked true, and T4.1.4-review-2 at dispatched, while PLAN.md and the Plan artifact declare T4.1.4a, T4.1.4b and T4.1.4c and no T4.1.4 at all. The split was a PLN-4 adjustment — that requirement names splitting tasks within a milestone as the autonomous, logged case — applied as a document revision, and nothing told the log.","What that costs is named rather than inferred, because every figure below is wrong today and reads plausible. The dashboard shows blocked 1 on a run whose work is done. The run success rate reads 99% (116/117) and the implementer rate 97% (33/34), where in both cases T4.1.4 is the sole failure — aggregate() settles a task as completed plus blocked (src/state/metrics.ts), so a superseded id is a permanent denominator entry that can never complete. The 19 sessions it spent, $50.84, stay in the ledger and should: the work was really done and its successors carry it.","The two shapes are distinguished rather than fixed as one. T4.1.4 ended on TaskBlocked after BudgetExceeded steps (max_turns, 2026-09-06), which is a terminal event about a task that no longer exists. T4.1.4-review-2 was dispatched at 2026-09-06T15:27:55Z and has no terminal event at all, so it reads dispatched three weeks later — a fold with no way to close it, counted in tasks 128 and excluded from the success denominator. A change closing only the first leaves the dashboard listing a task in flight that is not.","T4.2.15's record-merge is not the answer and the change says why rather than reaching for it: there is no merge to record, verifyOperatorMerge would rightly refuse a sha, and T4.1.4's work landed under three other ids. TaskAttested is equally wrong — the catalog defines it as a plan task completed outside the harness, and these sessions ran inside it. Whatever verb or rule this adds is a third thing and is named as such.","The change picks between an operator verb and the kernel noticing a folded task id the gated Plan artifact does not declare, says which and why, and fails closed. A task id absent from the plan is equally the signature of a mistyped dispatch or a plan regression, so a rule that silently retires anything it cannot find would hide the defect it is meant to surface: what is recorded says which was decided and on whose authority (HIL-5).","The events of T4.1.4 and T4.1.4-review-2 are not rewritten (§6). Anything recorded now is appended with its own later timestamp, and the change says what that does to any figure reading ts ordering.","The test folds a run holding a blocked task and a dispatched task under ids the Plan artifact does not declare, and asserts from the log alone that both read superseded, that the blocked count falls to zero, and that the success denominator moves. A test asserting only that an event was appended passes against a record nothing checked."],"dependsOn":[],"tracesTo":["PLN-4","OBS-1","OBS-4"]},{"id":"T4.3.8","title":"The escalated rework round is the one least able to afford itself","completionCriteria":["A round dispatched on a stronger tier is either funded or refused before it starts, never started and killed part-way. Measured rather than asserted: T4.3.2 blocked on BudgetExceeded kind=cost limit=8 observed=8.0142675, in the rework session dispatched on claude-opus-5 at 2026-09-17T15:08:22Z. Its two Sonnet rounds cost $5.64 and $1.06; the Opus round cost $8.01 against the implementer role's costUsd: 8 and was terminated at the cap.","T4.2.13's premise is what fails, and the change says so rather than treating the cap as the defect. That task argued escalation costs nothing beyond the round that was going to be spent regardless -- true of the round count and false of the money, since the same round on a stronger tier cost roughly eight times its predecessors against an unchanged allowance. The escalation itself is not in question: it fires at round === attempts - 1 of 3 and is what T4.2.13 delivered.","The guard that was supposed to prevent this is named precisely. src/implement/loop.ts states that no separate cost check guards the escalated round because a round exceeding what is left \"is refused there\" by SessionRunner. It is not refused: src/agent/runner.ts refuses only when remainingCostUsd <= 0, and otherwise dispatches with maxBudgetUsd: ledger.remainingCostUsd. Nothing asks whether what remains can fund the tier about to run, so a round with the full allowance left always starts and is truncated at the cap. The comment is corrected in whichever direction the change settles.","What the kill actually cost is stated, because it is not the round. The Opus session had already committed twice -- 663ff50 and e9dcb4b in .mpgm/worktrees/T4.3.2, 1,278 insertions over 16 files, answering all three of the second review's blocking findings and passing the full check at 1315 tests -- and was killed before it pushed. So a budget kill this late strands finished work outside the branch, where no review and no CI can see it and only the local worktree holds it. Whether the loop pushes what a killed session committed, or reports it and leaves it, is part of this change and not a separate one.","The budget being spent is per dispatch, not per task, and the change says which it means. BudgetLedger is constructed inside runTask, so its \"one ledger per task: retries share the budget\" is about the validation retries inside one dispatch; every review round is a fresh call and a fresh allowance. T4.3.2 spent $21.62 over five sessions -- $14.71 implementer, $6.91 reviewer -- against a role budget of $8, and no figure anywhere was breached. A change that reads the cap as a task bound would be wrong about every task in this log.","The change picks among guarding escalation on an estimate of what the stronger tier needs, making the allowance tier-relative, and refusing the escalated round outright when the budget is sized for the weaker tier -- and says which and why. An estimate is measured from this log rather than invented. A tier-relative allowance means editing roles/freeze.json in the same commit with who approved it and why. A refusal is logged as a decision: T4.2.13 already forbids silently dropping back a tier, and a refusal nobody can read is the same thing with extra steps. Raising 8 to a number that happens to fit T4.3.2 is not one of the three.","The test drives a task to its final rework round with an allowance that cannot fund the escalated tier, and asserts from the log that the outcome distinguishes a round refused before dispatch from a round killed part-way, and that work a killed session committed is not left where only the worktree can see it. A test asserting only that BudgetExceeded was appended passes against today."],"dependsOn":[],"tracesTo":["AGT-4","AGT-5","OBS-1","IMP-3"]},{"id":"T4.3.9","title":"A merge conflict is called an agent task and given to nobody","completionCriteria":["A conflict between a task branch and the trunk reaches something that can resolve it, or is refused with the reason it cannot be. Measured rather than asserted: T4.3.2's run ended with \"'mpgm/T4.3.2' is behind 'main' and merging it conflicts in PLAN.md. Resolving it is a change somebody has to make; until it is made, a pull request for this branch cannot report checks at all.\" The operator resolved it by hand and re-ran the task.","The gap is what the code already says rather than an omission nobody had considered. src/implement/merge.ts aborts the merge and throws, and its own comment says the conflict \"is a task for an agent, not a state for the kernel to sit in\" -- but no path anywhere dispatches that agent. The intent is written down and unimplemented, which is why the run simply stops.","The collision is structural, not bad luck, and the change says so. CLAUDE.md requires a substantive document revision to bump its Status header and update downstream Upstream: refs, so a task that revises DESIGN edits PLAN.md's header, and every filing commit edits that same header. Both land in the same two lines. T4.3.2 was cut from 7202c0b and conflicted on exactly that: main had moved PLAN.md's Status line to v0.22 filing T4.3.8, while the branch had moved the next line's DESIGN reference to v0.36 when its own rework bumped that document. Both edits were wanted and neither superseded the other.","What it cost is named. The refused run dispatched nothing and merged nothing; the branch could not report checks at all until a human merged the trunk in, and the re-run that followed spent a fresh implement and review cycle on work that had already passed both. Two filings landed on main during this one task's life, so the window is not narrow.","The change picks among bringing the trunk into the branch and retrying before refusing, dispatching the rework session with the conflict as the comment already claims happens, and holding filing commits while a branch is live -- and says which and why. The last is a process rule rather than code, and a change choosing it says so instead of implying the kernel enforces it.","Auto-resolution by preferring one side is refused and the change says why. Taking the trunk header would have silently dropped the branch's DESIGN v0.36 bump, which is a true claim about a document that branch changed, and IMP-4 requires a deviation to be flagged rather than silently introduced. A conflict outside a document header -- two tasks editing one function -- is not resolvable by any rule this task could state, and must still refuse.","The test builds a branch and a trunk that both edit the same document header and asserts the loop reaches a merge with both edits surviving, and a second test puts the conflict in code and asserts it still refuses. A test asserting only that MergeError was thrown passes against today."],"dependsOn":[],"tracesTo":["IMP-1","IMP-4","OBS-1"]},{"id":"T4.3.10","title":"A change two reviewers approved is recorded as one they refused","completionCriteria":["A task that runs out of declaration rounds is recorded as what it is, not as a refusal. Measured rather than asserted: T4.3.3 ended on TaskBlocked reading \"the review still refuses the change after 4 attempt(s): the change departs from CONV-5\", while the two ChangeReviewed events it ended on both carry approved: true. No reviewer refused it. Eight sessions and $16.84 close on a sentence that is false.","The mechanism is named and the bound is not what is in question. earnsDeclarationRound (src/implement/late-deviation.ts) grants a round when a review approves and every refusal it carries is undeclared-deviation, and src/implement/loop.ts adds that round once per task (extensionSpent). T4.3.3 spent it: review 3 approved with the trace-trailer deviation undeclared, a $0.21 session declared it, and review 4 approved and named a fresh one, CONV-5. The loop comment already argues why that is bounded -- a reviewer reporting a fresh deviation every round would extend the budget forever -- and this task does not reopen it.","What is wrong is the exit. Both the refusal path and the out-of-declaration-rounds path leave through the same stop(\"the review still refuses the change after N attempt(s): \" + decision.reasons) in src/implement/loop.ts, so a change the reviewer passed is reported in the reviewer's name as refused. That sentence is what the CLI prints, what TaskBlocked stores and what the dashboard shows, and an operator deciding what to do next reads it first. A change approved and held for want of a declaration is a different fact from a change the gate refused, the same distinction T4.2.15 drew for an operator override (HIL-5).","The merge-gate refusal rate is **not** the defect and the change says so rather than \"fixing\" it. gate-rates.ts counts a review as a refusal on !approved || undeclaredDeviations.length > 0, and the comment above it states the reason: the loop dispatches a fresh session on both, so both are refusals the change was sent back for. BudgetExceeded adds no count of its own there. A change that alters those counts is changing a decision T4.2.2a made deliberately and must say why.","Whether blocking is the right outcome at all is answered rather than assumed. IMP-4 requires a deviation to be flagged rather than silently introduced, so merging a change with one outstanding is not obviously available; but the change says whether an approved change with an undeclared deviation blocks, merges with the deviation recorded against it, or goes to the operator, and defends the choice. Recording it accurately is required either way, which is why that is the first criterion and this is not.","The test drives a task to an approval carrying an undeclared deviation, spends the declaration round, gets a second approval naming a different one, and asserts from the log alone that the recorded outcome does not say the review refused the change. A test asserting only that TaskBlocked was appended passes against today."],"dependsOn":[],"tracesTo":["IMP-3","IMP-4","OBS-1","HIL-5"]},{"id":"T4.3.11","title":"Three commits in 337 claim to verify anything","completionCriteria":["Requirement coverage reflects what this repository actually checks, or says plainly why it cannot. Measured rather than asserted: over main, 50 commits carry Traces: and exactly 3 carry Verifies:, the only key TraceIndexStore.coverage counts (CLAUDE.md, Documents). Coverage therefore reads 2 of 84 -- NFR-6 from 0f374ab, TST-3 from 90752e0 and d39639a -- across a repository with 1,323 passing tests. The figure is not measuring how much is verified; it is measuring how often somebody wrote one word.","T4.3.3's own delivery is the worked case and is named rather than generalised from. 3ce931b, the commit introducing phases/test.yaml, the no-open-defects criterion kind and roles/nfr-scoper.md, carries no trace trailer at all and resolves to no trace node. c22812c and 26e7467 carry Traces: TST-1, TST-2, EXT-3 where the work they add is what checks TST-1 and TST-5. So the phase that computes requirement coverage landed on main verifying nothing, and TST-1 and TST-5 still read UNVERIFIED.","The review did see it, four times, and a declaration is why it merged anyway. Every one of T4.3.3's last four reviews approved while naming the trailer convention as an undeclared deviation, each in different words; each was declared rather than fixed, which IMP-4 permits, until a reviewer stopped rephrasing it. That is the mechanism T4.3.10 describes, and this task is what it let through rather than a second report of it.","The Test gate is **not** broken by this and the change says so rather than \"fixing\" it. phases/test.yaml states in its own description that \"all Must-have requirements verified\" (TST-2) is deliberately not among the criteria it checks, because requirementCoverageReport needs a quarantine ledger and the whole Scope list no nfr node supplies, and it checks the narrower nfr-coverage rows instead. Nothing in the gate reads the 2-of-84 figure today. A change asserting the gate is wrong has misread it.","The change picks among requiring Verifies: of the implementer role, having artifacts declare verification, and accepting coverage as forward-only from a stated commit -- and says which and why. The second is already available: extractArtifactLinks reads a verifies key off artifact data (src/trace/links.ts), so an artifact can make the claim a commit did not. The third is what the append-only history forces if neither of the others reaches backwards: 337 commits are not rewritten, so a change claiming to raise coverage over past work says how. Requiring the trailer is not free either, and the change says what an implementing session is supposed to know: whether its work verifies a requirement or merely serves one is a judgement the role was asked for four times in one task and did not give.","The test asserts coverage over this repository own history, not over a fixture: that the figure rises above 2, or that the report states the exclusion it is reporting under. A test over a synthetic repository passes while the real coverage still reads 2 of 84, which is the test this defect survived."],"dependsOn":[],"tracesTo":["TST-2","ADR-4","IMP-4","OBS-1"]},{"id":"T4.3.12","title":"A verification claim cannot be withdrawn once written","completionCriteria":["A Verifies: claim its own author has retracted stops counting as coverage, or the coverage report names the claim source so a reader can judge it. Measured rather than asserted: commit 627e6cd (T4.3.5) carries Verifies: TST-1, TST-2, TST-5 while that same change reports, in its demo's section 2 finding and in CLAUDE.md, that the Test phase cannot report TST-2 requirement coverage at all. 6b80e01 retracted the two wrong ids in the log, which is all the log can do; extractCommitLinks still reads 627e6cd as verifying them, links are keyed by the source commit that wrote them, and TraceIndexStore.coverage marks a requirement verified on verifiedBy.length > 0 (src/trace/index-store.ts). So the index reads TST-1 and TST-2 verified off a commit whose change says they are not, and no later commit can say otherwise.","This is not T4.3.11 restated and the change says why. T4.3.11 is that too few commits claim to verify anything, so the figure reads 2 of 84 and understates what is checked; this is the opposite error, a claim that is wrong and cannot be withdrawn, so the figure overstates it. A change that only raises coverage makes this worse, because every claim it adds is equally final.","Nothing is deleted from history and the change does not pretend otherwise. The index is derived from commit trailers and artifact frontmatter and is rebuildable (CLAUDE.md, Architecture invariants), so a retraction is a row read out of a later commit or artifact, never an edit to an earlier one, and it must survive a full rebuild identically to an incremental update.","The change picks between a trailer the indexer reads as withdrawing a named claim by its source commit and a coverage report that names each verifying source so a reader judges it, says which and why, and prices the one it refused. A retraction that anyone can write is also a way to launder a figure downward, so what is recorded says who withdrew the claim and why (HIL-5), the same standard an operator override already meets.","The test indexes a history where one commit claims Verifies: X and a later one withdraws it, and asserts coverage reports X unverified with the withdrawal named in the report. A test over a fixture where the claim was never written passes against today and is the test this defect survived."],"dependsOn":[],"tracesTo":["TST-2","ADR-4","OBS-1","HIL-5"]},{"id":"T4.3.13","title":"A convention only CLAUDE.md states cannot be declared","completionCriteria":["A deviation the reviewer reports can be declared by the author whatever document states the rule, or the reviewer cannot report a rule the author had no way to name. Today neither holds. undeclaredDeviations (src/context/conventions.ts) keys a declaration against a finding by conventionIdOf(entry) ?? entry.trim(), and conventionIdOf reads a leading id of the shape CONV-1. kb/conventions.md registers CONV-1 to CONV-7 and nothing else, so a rule stated only in CLAUDE.md has no id, the key falls back to the reviewer prose, and the author writes its declaration before the review exists and so cannot reproduce that prose. The declaration is unwritable, not merely unwritten.","Measured, not asserted: T4.3.5 was blocked twice on this, across 16 sessions and $37.12. Both TaskBlocked reasons quote CLAUDE.md, Documents rules -- the trace-trailer paragraph rule and the Verifies: semantics -- and four of the eight ChangeReviewed events carry approved: true. The CONV-N findings in those same review lists were declarable and were closed; only the id-less ones survived every round to exhaust the budget.","The declaration round makes it terminal rather than merely awkward. earnsDeclarationRound grants one extra round per task and implement/loop.ts spends it once (extensionSpent), so a finding that cannot be matched returns unchanged in the next round with no round left to answer it in: BudgetExceeded{kind: reviews, limit: 4} fired on both runs with the change approved. The grace is deliberately not elastic and must not become so; the fix belongs where the key is computed or where the rule is defined, not in the budget.","IMP-4 says conventions are defined in the knowledge base and that deviations MUST be flagged rather than silently introduced. A rule the reviewer enforces from CLAUDE.md is enforced from outside the place IMP-4 names, against a flagging mechanism keyed to that place's ids. So the change decides where the binding conventions live and makes one answer true, rather than leaving two documents both binding and only one nameable.","This is not T4.3.10 restated. T4.3.10 is that computeGateRates counts an approving review carrying an undeclared deviation as a refusal, which that module does deliberately and says why; it is a figure being read correctly. This is a task nobody can unblock: the change is approved, the remedy the loop asks for cannot be written, and the work stops. A change that only corrected the rate would leave T4.3.5 exactly as stuck.","The change picks between giving the CLAUDE.md rules ids in the knowledge base so they are declarable, constraining the reviewer to cite only registered conventions, and having the loop treat a finding repeated unchanged after a declaration round as declared. It says which and why, and prices the ones it refused. The third alone would let any undeclared deviation through on repetition, which is the elasticity the grace is deliberately not, so a change that takes it says what stops that.","The test drives a review that reports an id-less rule with the author declaring it, and asserts decideMerge does not refuse for undeclared-deviation. A test where the reviewer cites CONV-N passes against today and is the test this defect survived."],"dependsOn":[],"tracesTo":["IMP-4","IMP-3"]},{"id":"T4.3.14","title":"A transient network failure while polling CI kills the run rather than being retried","completionCriteria":["A transport failure asking CI for a verdict is retried with backoff and, on exhaustion, becomes a refusal that names the branch and its worktree. Today it ends the process. ghCli (implement/github-checks.ts) wraps every execFile rejection as GitHubChecksError; fetchCheckRuns does not catch it; awaitChecks (implement/checks.ts) calls options.poll() at the top of an unguarded for(;;) with no try around it; and no caller anywhere outside that module catches GitHubChecksError -- implementTask does not, and cli/commands.ts's implement wraps the call in try/finally with no catch. The rejection escapes to the top and Node prints a stack trace. There is no retry or backoff on this path at all.","NFR-1 already requires the fix: \"a failed model/tool call MUST retry with backoff and escalate on exhaustion, never silently drop a task\". A CI poll is a tool call, one TLS handshake timeout drops the task, and nothing escalates. This is not a gap in the requirements, it is a path that never met them.","Measured on a live run, not supposed. T4.3.9 crashed with GitHubChecksError: gh api --paginate --slurp repos/siajasl/mpgm/commits/e886d5f/check-runs failed: net/http: TLS handshake timeout, thrown from ghCli through fetchCheckRuns, awaitChecks, repairUntilGreen and implementTask to bin/mpgm.mjs. It cost only a re-invoked round because the rework had already committed and pushed; the same timeout during that session would have ended the run with the work in the worktree alone, which is the T4.3.2 shape the escalation guard was built to stop and does not cover, because this is not a budget.","The distinction is already drawn sixty lines away and not applied here. checkRunLog catches its own api rejection with the comment that a log which \"has expired or been redacted is not a reason to abandon the repair\", while the poll that decides whether anything merges does not. The change makes the same judgement in the place it matters more, rather than inventing a new one.","It must not weaken \"absence is not success\" (IMP-2, implement/checks.ts). A check that failed, is pending, was skipped or was never configured all still block. What this task separates is the absence of a check from the absence of an answer: a transport error is not a verdict of any kind, and retrying it is not retrying a red one. A change that made a red verdict retryable has done the opposite of what is asked.","The observed failure exited non-zero with stdout \"[]\", so a shape that parses was on hand and discarded. The change must not start reading a failed command's stdout as an answer: an empty array here is indistinguishable from a repository with no checks, which awaitChecks' grace period would then settle as no-checks and the gate would refuse a branch whose CI was green. Say why whatever is read is safe to read.","The change picks between a bounded retry inside the poll provider, tolerating N consecutive poll rejections inside awaitChecks against its existing deadline, and catching at implementTask so any provider rejection becomes a blocked result. It says which and prices the ones it refused; the third alone would turn a one-second blip into an abandoned task, which is the outcome this task exists to stop, so a change that takes it says what retries first. Whichever is chosen, the retries are bounded and the exhaustion is logged (OBS-1), not swallowed.","The test drives a poll that rejects once and then answers, and asserts the run continues to the real verdict; and a poll that rejects past the retry bound, asserting a blocked result naming the branch rather than a rejected promise. Both fail against today: the first because the rejection escapes the loop, the second because nothing on this path produces a blocked result. A test that only asserts a green poll merges is the test this defect has always passed."],"dependsOn":[],"tracesTo":["NFR-1","IMP-2","ORC-5"]},{"id":"T4.3.15","title":"Cache token counts are dropped, so the reported token figure is not what the run was billed for","completionCriteria":["A session's cache-read and cache-creation input tokens are recorded and reported alongside its uncached input. Today they are discarded. usageOf (agent/claude-provider.ts:237) destructures only input_tokens and output_tokens off the SDK result's usage object; cache_read_input_tokens and cache_creation_input_tokens are present on it and are read by nothing. TokenUsage carries three fields, BudgetLedger sums inputTokens + outputTokens (agent/budget.ts:61), and SessionUsage persists that sum, so no consumer can see a cache hit even in principle.","OBS-2 already requires the fix: \"the harness MUST track and report cost (tokens, spend), latency, and success/retry rates per phase, per agent role, and per run\". A cache-read token is an input token that was billed at a different rate, so a figure that omits the class entirely does not report tokens -- it reports one of three kinds and calls that the total. This is not a gap in the requirements, it is a path that never met them.","Measured, not supposed. e3e91a8 reordered assembled context so the project-stable sections lead, specifically to earn a prefix cache hit across a task's own implement, review, rework and repair rounds, and its own commit body states the revert condition: \"the honest check is cache_read_input_tokens across a rework round, and if it does not move this should be reverted\". Nothing records that field, so the condition cannot be evaluated either way. T4.3.14 ran nine sessions on one task at $11.42 with no way to say whether any of it was a cache hit.","The change must not restate the sum it replaces. BudgetLedger enforces a token budget (AGT-4) and a cache-read token is cheaper than an uncached one, so folding cache reads into the same total silently tightens every budget in the project against tokens the run was barely charged for. The change says whether the budget counts them, and prices what it chose: a budget that ignores cache reads understates real context size, one that counts them at face value overstates spend. Either is defensible, neither silently.","The existing cost figure must not move. costUsd comes from the SDK's total_cost_usd and already prices cache reads at their own rate, so spend is correct today and only the token breakdown is wrong. A change that starts computing cost from token counts has replaced a billed number with an estimate, which is worse than the gap it closes.","mpgm status --metrics reports the new fields per phase, role and run, the way it already reports inputTokens and outputTokens (OBS-2 names all three scopes). A change that records the fields in the event log and leaves them unreadable by the operator has moved the gap rather than closed it.","Older SessionUsage events have no cache fields and must stay readable. The log is append-only and the projector folds every event ever written, so the absent fields read as unknown rather than as zero -- a run that predates this change had cache reads nobody recorded, and reporting them as zero would assert something false about it. Say which of the two the schema version means.","The test asserts a provider result carrying cache_read_input_tokens reaches SessionUsage with that value intact, and that a pre-change event lacking the fields still folds. Both fail against today: the first because usageOf drops the field, the second because there is no field to omit. A test that only asserts the existing two counts still round-trip is the test this defect has always passed."],"dependsOn":[],"tracesTo":["OBS-2","NFR-2"]},{"id":"T4.3.16","title":"An advisory published after a branch is cut blocks it, so every task pays for dependency drift it did not cause","completionCriteria":["A dependency advisory a branch did not introduce does not block that branch, or it blocks it as an identified drift refusal that names the advisory and says the branch is not its author. Today it is indistinguishable from a finding the change caused. The CI scan job runs `npm audit --audit-level=high` (.github/workflows, \"Dependency audit\", SAF-5) against the whole dependency tree with no floor on advisory age and no comparison against the merge base, and checks.ts maps `^scan\\b` to the scan kind, so the gate reads one refusal with no way to tell drift from a regression.","Measured twice in two weeks, both times on a branch that touched no dependency. 9809a24 (T4.3.14) is a repair round inside a task about CI polling that bumped hono, ip-address, proxy-addr, qs and source-map-js across seven advisories -- $0.62 and 35 minutes of a session spent on work the task did not ask for. 94e660d did the same for GHSA-6qxp-vccf-f47h against @modelcontextprotocol/sdk, which reaches this project transitively through @anthropic-ai/claude-agent-sdk and blocked two unrelated PRs at once. Neither branch declared the package it was made to bump.","SAF-5 is not weakened. It requires agent-generated code to pass dependency audit before every merge, and it must keep doing so: a change that lets a branch merge with a known high-severity advisory unfixed has broken the requirement rather than the drift. What this task separates is **who the finding is about** -- an advisory against a package the branch added or whose version it moved is the branch's, and one published against a version the merge base already had is the project's. Both still have to be fixed; only one is the running task's business.","It must not become a way to merge past a real finding. The merge base is a moving reference an agent could advance, so whatever is compared against is read from the trunk rather than from the branch under review, and a branch that edits package.json or package-lock.json gets no exemption at all -- that is the diff that introduces a dependency finding. Say how a branch is prevented from widening its own exemption.","The drift still gets fixed, and by something. A refusal nobody acts on is a red trunk that every later branch inherits, which is the state this task starts from. The change says what closes a drift finding -- a task the harness files against itself, a scheduled job, or the next session that touches dependencies deliberately -- and prices the ones it refused. Doing nothing is not one of them: both measured instances were fixed only because an operator or a repair round noticed.","The repair round must stop being the place this lands. repairUntilGreen dispatches a session per red kind, and a drift refusal sends an implementer to read an advisory about a package its task never mentions -- the T4.3.14 shape, where the session correctly diagnosed \"none introduced by this task's diff\" and then fixed it anyway because that was the only way to go green. A change that leaves the repair round funding this has moved nothing.","The test indexes a branch whose diff touches no manifest against a trunk carrying a high-severity advisory, and asserts the branch is not refused as its author; and a branch that adds a dependency carrying one, asserting it is refused. Both fail against today, the first because the audit reports the same refusal either way, the second because there is nothing that distinguishes it. A test that only asserts a clean tree passes the audit is the test this defect has always passed."],"dependsOn":[],"tracesTo":["SAF-5","IMP-2"]},{"id":"T4.3.17","title":"A task re-invoked after it blocks gets a fresh review budget, resetting the guards that blocked it","completionCriteria":["A task's review budget, its declared deviations and its one-time declaration extension survive re-invocation, or the loop says plainly that it is starting a new attempt and why that is allowed. Today all three reset silently. implementTask (implement/loop.ts) initialises declaredSoFar, extensionSpent and attempts as locals at the top of the review loop, and nothing reads prior rounds from the event log to seed them.","The code already states the property it does not hold. The comment above those three declarations reads: \"Both live outside the loop because both are facts about the task, not about a round.\" They live outside the round loop and inside the invocation, so they are facts about the invocation. The fix is to make the comment true, not to delete it.","Measured, not supposed, five times in one session. T4.3.16 merged only because three successive invocations each granted a fresh budget of three rounds: invocation 1 ended at BudgetExceeded{kind:'escalation'} refusing a $22.28 opus round; invocation 2 ended when its session died; invocation 3 merged on its own review 3. Within any single invocation the task would have blocked. T4.3.9 was restarted after an accidental kill and came back as T4.3.9-review rather than -review-3. The reset is load-bearing today, which is the uncomfortable part and the reason to decide it deliberately.","It defeats T4.3.8 by accident, which is the sharpest consequence. The escalation guard refuses a final-round model escalation whose estimated cost exceeds the role budget, before dispatch, because T4.3.2 lost two finished commits to a mid-round cap. A re-invocation makes round 1 not-final, so the guard does not fire and the same work proceeds on the cheaper model with a full budget again. Nothing records that a guard was bypassed, because from the loop's point of view nothing was.","The declaration state loses accumulated work rather than merely resetting a count. Measured on T4.3.16: invocation 2 review 2 approved with CONV-1 and CONV-9 declared and CONV-5 outstanding; invocation 3 review 1 approved with CONV-5 declared and CONV-1 and CONV-9 back to undeclared. The branch had not changed. A declaration an earlier invocation paid a round for was discarded, and a round was spent re-earning it.","The change does not make a blocked task permanently unstartable. An operator must be able to resume a task after fixing what blocked it -- raising a role budget, fixing CI, amending a document -- and ORC-5 requires resume after a crash to lose nothing. What this task asks is that continuing be distinguishable from starting over: a resumed task says which round it is on, and a deliberately restarted one says an operator asked for that. A change that simply refuses the second invocation has broken resume and must say why that is right.","The budget is recoverable from the log, so the change does not need new state. ChangeReviewed is appended once per round under the task id, and implement/loop.ts already folds SessionUsage and ChangeReviewed for round cost accounting -- the same read seeds the round number, the declared set and whether the extension was spent. A change that adds a second store for this has made the event log not authoritative (ADR-4).","The test drives two invocations of the same task against one log, the first exhausting its rounds, and asserts the second does not start from round 1 with an unspent extension and an empty declared set. It fails against today in all three respects. A test that only asserts one invocation counts its own rounds correctly is the test this defect has always passed."],"dependsOn":[],"tracesTo":["IMP-3","ORC-5","OBS-1"]},{"id":"T4.3.18","title":"A drift exemption is granted at the fork point, so an advisory the trunk has already fixed is answered by nobody","completionCriteria":["An advisory exempted from blocking a branch is one something else will actually answer for. Today one class is answered by nothing. classifyAudit compares against the fork point -- resolveBase derives it with git merge-base and trunkAdvisories(baseSha) materialises that commit's manifests (implement/audit-drift.ts, scripts/audit-drift.mjs) -- while the scheduled trunk job audits the trunk tip. An advisory present at the fork point and already fixed on the tip is therefore exempted on the branch and absent from the trunk job's report.","DESIGN already records this as accepted rather than absent, which is what makes it a task and not a finding: §9 decision 16 states the hole, says it is narrow because a merge ordinarily picks up the trunk's fixed lockfile, and defers it. SAF-5 as amended says the merge check answers for what a change introduces and a standing check for what it inherits; this class is inherited and answered by neither, so the requirement is not met for it.","The fix must not become \"compare against the tip\". The fork point is deliberate: comparing against a moving tip makes the exemption depend on trunk traffic rather than on the branch, which is the defect T4.3.16's second review reproduced and the merge-base derivation exists to stop. A change that reintroduces it has traded this hole for that one and must say so if it means to.","It must not weaken what the exemption already refuses. A manifest-touching branch still gets no exemption, an unmakeable comparison still grants none, and the floor is still clamped so a workflow can only lower it. The containment check against the hardcoded TRUNK_REF stays: whatever is compared must still be unreachable from the branch's own diff.","The change picks between narrowing the exemption to advisories present at both the fork point and the tip, having the trunk job audit the fork points of open pull requests as well as the tip, and reporting the difference so a human sees what fell between. It says which and prices the ones it refused -- the first is the smallest and costs a second audit per run; the second makes a scheduled job depend on open pull requests, which is a new coupling.","The test builds a trunk whose tip has fixed an advisory its earlier commit carried, branches from that earlier commit without touching a manifest, and asserts the advisory does not pass unanswered -- either it blocks the branch or it appears in what the trunk side reports. It fails against today, where the branch exits 0 and the trunk audit is clean. A test over an advisory present at both commits is the test this hole has always passed."],"dependsOn":[],"tracesTo":["SAF-5","IMP-2"]},{"id":"T4.3.19","title":"Only the dependency audit distinguishes drift; static analysis and secret scanning still refuse the next branch","completionCriteria":["Every leg of SAF-5 attributes a finding before refusing a branch for it, or the legs that do not say why they need not. T4.3.16 fixed one of three. SAF-5 names static analysis, dependency audit and secret scanning; scripts/audit-drift.mjs covers the second, and the other two compare nothing against the trunk.","Measured for static analysis, not supposed. The CodeQL alert js/unnecessary-use-of-cat against src/role/freeze.test.ts:239 has been open on refs/heads/main since 2026-08-24 -- six weeks at the time of filing -- and is carried by no branch's own diff. The `CodeQL` check reports \"new alerts in code changed by this pull request\", so a pre-existing alert does not block today; what is unestablished is whether that holds for every shape of finding, and nothing in this repository asserts it. The task starts by measuring which of the two legs actually drift and says so, rather than assuming both do.","Secret scanning is the opposite shape and must be read correctly. scripts/scan-secrets.mjs walks `git ls-files` -- every tracked file, not a diff -- so a secret committed on the trunk fails the scan on every branch cut after it, none of which introduced it. That is drift with no attribution at all, unlike CodeQL, which has one. The two legs therefore need different answers and the change says which each gets.","A secret must not become exempt because it is old. This is where the dependency-audit analogy breaks and the change must say so: an unpatched advisory on the trunk is a known risk being tracked, while a committed credential is already disclosed and the remedy is rotation, not a scheduled ticket. A change that gives secret scanning the same drift exemption the dependency audit got has made the worst leg the most permissive.","It must not weaken T4.3.16's own guarantees or duplicate its machinery. Whatever is compared against is read from the trunk and not from anything the branch's diff can edit, the comparison fails closed, and a branch that touches the files a leg scans gets no exemption for that leg. If the attribution belongs in one place for all three legs, the change says so and moves it rather than writing a third copy.","The test drives a branch whose diff introduces no finding against a trunk carrying one in each leg under examination, and asserts the stated outcome per leg -- exempt-and-reported, or blocking with the reason naming the trunk as its source. It fails against today for any leg the change says should attribute and does not. A test that only exercises the dependency audit is the test T4.3.16 already passes."],"dependsOn":[],"tracesTo":["SAF-5","IMP-2"]},{"id":"T4.3.20","title":"probe:sdk fails on the design schema, so the cheap canary CLAUDE.md says to run first is red","completionCriteria":["npm run probe:sdk passes for every registered output schema, or the one it cannot satisfy is named in the script's own output as a known gap with the reason. Today the design schema fails and the run reports FAIL, so the first thing CLAUDE.md tells a session to run when a live demo fails in the SDK layer is itself failing, and a real regression would be indistinguishable from the standing failure.","The failure is content, not wiring, and the task must not be read as an SDK problem. designSchema (src/schemas.ts) refines on crossCutting covering every concern DSG-2 names, refusing with \"the design must address every cross-cutting concern DSG-2 names: ...\" (authn among them). A minimal probe session does not produce a design addressing all of them, so the schema rejects a response the session was never asked to make complete.","Measured rather than supposed, twice in one session, and the same run billed real calls across the other schemas successfully -- so this is one schema's refinement against one minimal prompt, not auth, not transport, and not the Agent SDK wiring CLAUDE.md lists above it.","The change picks between giving the design probe a prompt that can satisfy the refinement, probing the design schema with a fixture rather than a live call, and recording it as a known exclusion the script reports as such. It says which and prices the ones it refused. The third is a real option and the cheapest, but a probe that excludes a schema proves nothing about it, so a change that takes it says what then covers the design path.","It must stay cheap. The probe exists because it is seconds and cents against a whole milestone demo, and that is why CLAUDE.md puts it first. A change that makes the design probe a full design generation has replaced the canary with the thing the canary was for.","The test asserts the probe reports no failure for a schema it claims to cover, and names any it excludes. It fails against today because the run reports FAIL for design with nothing recording that as expected. A test that only asserts the probe runs is the test this has always passed."],"dependsOn":[],"tracesTo":["TST-1","OBS-1"]},{"id":"T4.3.21","title":"A verification demo breaks on runner drift and the next branch to run is the one that goes red for it","completionCriteria":["A check in a milestone verification demo that fails for a reason no branch introduced is attributed to something other than the branch that happened to run next, or the demos say why they need no such attribution. This is the same class SAF-5 and T4.3.16 settled for dependency advisories -- the merge check answers for what a change introduces, a standing check over the trunk answers for what it inherits -- and demo checks have the merge limb with nothing on the other side.","Measured on this session, not supposed. demo:release step 6 asserted that re-assembling an unchanged tree reproduces its digest, which docker build does not promise. The assertion's own comment said so, and so do contracts/release.deliver.md and releaseDeliverContract. main's CI last ran green on 2026-10-07; nothing pushed to main for 27 days; the first branch to run CI after that was a lockfile-only dependency fix (#177), and it went red on the test kind for a demo it did not touch. The repair landed as #178. The cost was not the fix but the diagnosis: a red test on a branch is indistinguishable from a real regression until someone reads the log.","The trunk side is the gap, and the fix is not to run less. ci.yml fires on push to main and on pull_request, so a trunk whose last push was 27 days ago is a trunk nothing has verified for 27 days, while the environment the demos run against (ubuntu-latest, its docker, its daemon behaviour) moves weekly. T4.3.16 built exactly this backstop for one leg: a scheduled trunk-only audit that raises a tracked work item (dependency-audit-trunk.yml), which fired unattended for four weeks and filed issue #176. Nothing equivalent watches whether the demos still pass on an untouched trunk.","The change picks between a scheduled trunk run of the verification demos that raises a tracked work item the way T4.3.16 does, having the loop distinguish a check that also fails on the merge base from one the branch introduced, and declaring that demo checks need no attribution because a demo must hold on any runner at any time. It says which and prices the ones it refused. The third is a real position and the cheapest, but it is a claim about every existing demo, so a change that takes it says what makes that true rather than asserting it.","It must not make a red check cheaper to ignore. A demo failure that is drift still has to be answered by something -- the trunk job, a filed task, a human reading a failed run -- and a change that merely exempts the branch and logs the rest has moved the defect, not fixed it, which is the hole T4.3.18 already names on the dependency leg. Absence is not success (IMP-2): a demo that is skipped, quarantined or made conditional on the runner reports nothing, and a verification that silently skipped itself is worse than none.","The second, narrower leg is why nobody caught it: three places in the repository stated the guarantee correctly and the assertion contradicted all three, one of them the comment directly above it. Nothing cross-checks what a demo asserts against the contract it verifies, and this defect was found by a branch going red rather than by a reader. The change says whether that is in scope and, if not, what would have caught it.","The test drives a verification demo whose failure the branch did not cause -- the merge base fails the same check -- and asserts the outcome the change states: either the branch is not the thing blamed for it, or the failure is raised against the trunk as well. It fails against today, where the branch alone goes red and the trunk is never asked. A test that only asserts a demo passes on a clean tree is the test this has always passed."],"dependsOn":[],"tracesTo":["TST-1","IMP-2","MNT-1"]},{"id":"T4.3.22","title":"A task whose last allowed round cleared review but did not merge can never be resumed","completionCriteria":["A task whose final allowed review round approved with nothing undeclared, but which did not merge, can be carried to a merge by re-running it once whatever stopped the merge is fixed, or the loop says what will carry it and that thing works. Today it cannot. T4.3.17 seeds the review budget from the log, and its guard in src/implement/loop.ts refuses any invocation whose budget is spent unless an operator redirect authorizes one more round, but continuationAuthorized is gated on !priorBudget.lastRoundAllowed. So a task whose last allowed round cleared review is refused on every later invocation: a redirect cannot reopen it, and fixing the merge-side cause -- a dirty or diverged trunk, a failed fetch, a real content conflict -- and re-running refuses again, forever. The refusal message names mpgm record-merge, which only fits a change an operator has already merged by hand; for one nobody has merged there is no lever at all.","Found by the reviewer of T4.3.17 itself, in both of its approving rounds, not supposed. Its first approving review inverted both halves of the lastRoundAllowed branch (the gate and the message selector) and all 83 tests in rework.test.ts and review-budget.test.ts still passed: lastRoundAllowed is asserted only as a field of priorReviewBudgetOf, and nothing drives implementTask into the state where the guard picks that arm.","The misclassification makes it worse, and the change must account for it rather than inherit it. review-budget.ts documents that a round decideMerge refused as review-is-stale is appended to the log as approved with nothing undeclared, and the replay cannot tell it from a round decideMerge actually allowed, because the tip it compared against is never logged. So a stale-ref round that happens to be a task's last allowed round reads as lastRoundAllowed, and the resumed invocation tells the operator review has nothing left to do when review is exactly what is missing -- and refuses the redirect that would have bought it.","The change picks between letting a re-run whose last round cleared review retry the merge alone -- re-reading checks and the gate against the current tip, with no new review session -- letting an operator redirect reopen such a task for one round the way it reopens an exhausted one, and logging what decideMerge decided per round so the replay stops guessing. It says which and prices the ones it refused. The first is cheapest, but it must merge only what a reviewer approved: if the branch tip is not the commit the approving round reviewed (namesCommit, not string equality), it is not a merge retry. The third closes the stale-ref gap at its source but adds an event or field, which is a schema change and says so.","It must not weaken T4.3.17. A spent review budget still refuses a new review round without a redirect, one redirect still buys exactly one round, the declaration grace is still withheld from a redirect-granted round, and nothing here becomes a way to merge a change no reviewer approved at the commit being merged. Absence is not success (IMP-2): a retried merge re-reads the required checks rather than reusing the verdict the earlier round saw.","The tests drive implementTask through the loop, not the budget function. One: a task whose last allowed round approved and whose merge was refused for a merge-side cause is re-run after that cause is cleared, and reaches the outcome the change states -- merged, or reopened by a redirect -- where today it is refused. Two: the same state with the branch tip moved past the approved commit does not merge. Each fails if the lastRoundAllowed gate or its message selector is inverted, which today breaks nothing. A test that only asserts the refusal message names record-merge is the test this has always passed."],"dependsOn":[],"tracesTo":["ORC-5","IMP-3","IMP-2"]},{"id":"T4.3.23","title":"Cache token counts reach status --metrics and no other surface, so the dashboard and the status headline still report the partial figure","completionCriteria":["Every surface that reports a token figure at a scope OBS-2 names -- run, phase, role -- reports cache-read and cache-creation tokens beside it, or says at that surface, in code a reader will hit, that it deliberately does not and why. T4.3.15 made `mpgm status --metrics` do this and stopped there. Its fourth review approved the change and named the surfaces it left behind; this files them. None changes what is recorded or what is billed -- costUsd is untouched and stays the only spend figure -- only what each surface shows.","The dashboard disagrees with the CLI about the same bucket. src/dashboard/render.ts renders tokens as inputTokens + outputTokens in metricRow, for exactly the run, phase and role scopes, and again in the run total line, though AggregateMetric already carries both cache fields. The out-of-scope note T4.3.15 added sits on taskRow and argues only the per-task granularity gap, so it does not cover these rows. An operator comparing the HTML dashboard with status --metrics reads two different stories about one bucket.","The headline mpgm status, without --metrics, still prints one tokens figure per run as input + output (src/cli/commands.ts, the run summary line) -- the shape T4.3.15's own statement named as the defect, and the first number an operator sees (tokens 12095579 on this project's log). Unlike the dashboard's task table, nothing says this is a decision, so the next reader cannot tell it from an oversight.","The annotation form only passes the demo because of the fixture. status --metrics renders a partly measured bucket as `cache-read 4200 (1 sessions unrecorded)`: always plural, and nested inside the `tokens N (cache-read ... cache-creation ...)` group, so a mixed bucket reads with parentheses inside parentheses on the very line an operator reads to judge e3e91a8's revert condition. scripts/demo/cli-e2e.mjs pins `cache-read \\S+ {2}cache-creation \\S+`, which matches only the unannotated form; the demo holds today because src/demo/workload.ts writes 0 for both fields, so a fixture that ever carried a null cache field would fail the demo on formatting rather than substance. Pluralise on the count, use a form that does not nest, and widen the pinned shape so it is not fixture-dependent -- without loosening it to `.*`, which T4.3.15's first review found and removed.","Narrower and optional, and the change says whether it takes it: one Usage type (src/state/kernel-state.ts) carries two opposite meanings for null -- from addUsage, at least one session in the fold was unrecorded; from runProjection's byTaskUsage, no session recorded it, with a non-null value possibly a partial sum. d36bd24 documents this where a reader will hit it, and the operator directed the aggregation itself, which this task must not change; the concern is that the type does not encode which discipline a value holds. If the change leaves it, it says so; if it splits the type, no fold's behaviour moves.","It must not weaken what T4.3.15 holds: null still means unrecorded, never zero; the AGT-4 budget bound still excludes cache tokens and its two tests still fail if they are folded in; no figure is derived from token counts as if it were cost. The tests render each named surface over a run whose sessions mix recorded and unrecorded cache fields and assert the cache figures and the unrecorded count appear in the stated form -- or that the surface names its omission -- and the cli-e2e check passes over a fixture carrying a null cache field. They fail against today, where the dashboard rows show input + output alone and the demo regex rejects the annotated form; a test over a fixture of zeros is the test this has always passed."],"dependsOn":[],"tracesTo":["OBS-2","NFR-2"]},{"id":"T4.3.24","title":"probe:sdk is still red on plan, intermittently, and what its exit code means is untested","completionCriteria":["`npm run probe:sdk` reports no failure for a schema it claims to cover on a run where nothing is broken, on every run rather than on most, and the decision it rests on -- which outcomes count as failures, what the exit code is, what the operator line says -- is asserted offline. T4.3.20 removed the standing failure on design and its second review approved it with three minor findings; this files those together with the failure T4.3.20 left on plan, because they are the same canary and the same promise: CLAUDE.md tells a session to run the probe first when a live demo fails in the SDK layer, and a probe that is red without a regression cannot keep that promise.","Plan fails the same way design did, but only sometimes. Measured, not supposed: on this repository's runs the plan probe failed before 2026-11-13, passed on 2026-11-13, and failed again on 2026-11-23 with `every risk must be validated by a milestone the plan declares (PLN-2)` -- the refine on `planSchema` in src/schemas.ts. The cause has design's shape, a content refine a minimal connectivity prompt has no reason to satisfy, with one difference that makes it worse: a failure that alternates with passes is the hardest kind to tell from a real regression, because the operator has seen the same line come and go. The change picks between a plan prompt that satisfies PLN-2 every time while staying minimal, T4.3.20's named exclusion with a fixture parse and `demo:plan` named as the live cover, and narrowing what the probe asks of content refines in general so the next schema with one does not repeat this -- it says which and prices the ones it refused. The third is the only one that stops a fourth instance; the second is proven but is a claim about plan alone.","The behaviour T4.3.20's acceptance rests on lives only in the untested script. scripts/demo/probe-sdk.mjs decides that an excluded outcome is not counted in `failures`, that the exclusion's reason reaches stdout, and that the exit status follows `failures` alone; src/agent/probe.test.ts asserts the outcome objects and nothing offline asserts any of those three. Move that decision into src/agent/probe.ts, the way T4.3.20 moved the branching there so vitest could reach it, and test it there; the script keeps only the printing and the exit.","The operator line's verb table is a hand-kept copy of a type. `failVerbs` in the script restates the `ProbeFailStage` union from src/agent/probe.ts in an untyped .mjs with a `?? 'failed'` fallback, so a stage added to the union silently degrades the line to `failed` with nothing reporting it; and `ProbeFailStage` is not exported from src/index.ts though `ProbeOutcome`, whose `stage` field it types, is. Make the mapping exhaustive where the type lives -- a `Record<ProbeFailStage, string>` the compiler checks -- and export the type.","The `Design` doc comment in src/schemas.ts still asserts a house pattern the file does not have: it says the type is named for the same reason every other schema in this file gets one, but `Design` is the only `z.infer` export there, and the precedent runs the other way -- `Plan` is inferred from `planSchema` in its consumer, src/pm/projection.ts. T4.3.20's rework corrected the comment's consumer and kept this half. State the actual reason and drop the claim.","It must not weaken what T4.3.20 holds or the probe's reason for existing: an excluded schema is still named with its reason and its live cover, an exclusion keyed by an unregistered id still fails loudly, every schema the probe does not exclude still gets a live round-trip, and no prompt grows into a generation -- the probe is seconds and cents, which is why CLAUDE.md runs it first. The tests assert that a run whose outcomes are all ok or excluded exits 0 and one with a failure exits non-zero, that the exclusion reason is in the output, that every `ProbeFailStage` has a verb, and that the plan probe -- live prompt or fixture, whichever the change chose -- is satisfied by what it is checked against. They fail against today, where none of the three script decisions is asserted and the plan probe can fail on content; a test that only asserts the probe runs is the test this has always passed."],"dependsOn":[],"tracesTo":["TST-1","OBS-1"]},{"id":"T4.3.25","title":"Nothing rebuilds dist/ after the loop merges, so the next invocation runs the code the merge replaced","completionCriteria":["The code `mpgm implement` runs is the code on the trunk it reads its plan from, or the command says it is not before it spends a session. Today nothing connects the two. bin/mpgm.mjs imports `../dist/index.js`; `dist/` is written only by `npm run build` (and by `check`/`check:fast`, which build first); `mergeChange` (src/implement/merge.ts) fetches, merges and pushes the trunk but never builds; and nothing compares what `dist/` was built from with what HEAD now is. So once the loop merges a change to the loop, the next invocation in the same checkout runs the loop the merge replaced, and says nothing. The same holds for every script that loads `dist/` -- scripts/plan-artifact.mjs, which generates the gated Plan artifact, scripts/audit-drift.mjs, scripts/gen-scope-requirements.mjs and scripts/demo/probe-sdk.mjs.","Measured, not supposed. On 2026-11-23, five days after T4.3.20 merged as 8338e58, `npm run probe:sdk` died with `SyntaxError: The requested module '../../dist/index.js' does not provide an export named 'defaultProbeExclusions'`, because `dist/` predated the merge, and `mpgm implement T4.3.22` was about to run from the same `dist/`. That case was loud only because an export had been added. Where a merge changes behaviour without changing exports, the old behaviour runs silently: had nobody built after T4.3.17 merged, the next blocked task would have been re-invoked with T4.3.17's defect -- a fresh review budget -- still in force. That is the sharper cost in a self-hosting harness whose tasks change the loop: the first real check that a merged loop fix works is the next run, and the next run is the old loop.","The change picks between having the loop build after it merges, having every entry point that loads `dist/` refuse or warn when what `dist/` was built from is not what the checkout now holds, and running from source so there is no build to go stale -- it says which and prices the ones it refused. The first keeps the operator out of it but couples merge to build: a build that fails after a merge has landed needs an answer, and rebuilding under the process that is running from `dist/` needs one too. The second is cheapest and also catches a checkout someone pulled by hand, but only reports; a refusal must name `npm run build` as the fix (CONV-3). The third collides with what CLAUDE.md records -- Node strips types but will not resolve a `.js` specifier to a `.ts` file, which is why fixtures run against `dist/` -- and says what it does about that.","It must fail closed. Whatever records what `dist/` was built from, a missing or unreadable record means stale, not fresh -- absence is not success (IMP-2) -- and a check that cannot run must not wave the command through. It must not slow every invocation by rebuilding unconditionally without saying what that costs, and it must not disturb CI, where build precedes test precisely so the subprocess fixtures run against a `dist/` built from the commit under test.","The test builds, then moves the checkout to a commit whose source differs, then invokes an entry point that loads `dist/`, and asserts the outcome the change states -- rebuilt before running, or refused with the fix named. A second case removes the build record and asserts it is treated as stale. They fail against today, where the entry point runs the old build and reports nothing; a test that only asserts `npm run build` produces `dist/` is the test this has always passed."],"dependsOn":[],"tracesTo":["ORC-2","MNT-4"]},{"id":"T4.3.26","title":"The loop asks CI about whatever ref the implementing session wrote, so a ref in prose blocks the task as if CI were down","completionCriteria":["The commit the loop asks CI about, and every commit it acts on for a change, is one it read from the worktree, not one a session claims; or a claim that does not name the worktree's tip blocks with a reason that says exactly that. Today the implementing session's `ref` is used as written. `changeSchema` (src/schemas.ts) accepts any non-empty string, and src/implement/loop.ts passes `change.data.ref` -- and after a repair, `fixed.data.ref` -- through `latest.ref` into `repairUntilGreen`, whose `checks(ref)` asks GitHub's check-runs API about it. The tip the merge request eventually uses (`options.worktrees.head`) is read only after that, and the reviewer's ref is reconciled against it (`reconcileRef`), but the implementer's never is.","Measured on this project's run, not supposed. On 2026-11-23 T4.3.22's implementing session reported `ref` as `5925262 (branch mpgm/T4.3.22) -- \"Let a task retry the merge alone once its last allowed round cleared review\"`. The commit was pushed, its pull request (#186) opened and its CI ran; the loop asked `gh api repos/siajasl/mpgm/commits/<that whole string>/check-runs`, was told `No commit found for SHA` (HTTP 422) six times, and blocked with `CI could not be reached` -- the wrong cause, sending the operator to look at CI when CI was fine. No earlier ref on this project's log contains a space, so this is the first instance, but nothing stops the next: the field is free text a model fills in, and it was a model's own phrasing that broke it.","The change picks between taking the change's ref from the worktree's tip and treating the session's `ref` as a claim to compare against it, reconciling the session's ref against the tip the way the reviewer's is (`reconcileRef`, src/implement/commit-ref.ts), and tightening `changeSchema` so `ref` must be a hex object name -- it says which and prices the ones it refused. The schema alone is not enough: a well-formed sha that names some other commit passes it, and the reviewer's path already shows why the loop must not trust a ref it can check. Whichever it picks, a claim that names a commit the branch is not on blocks, and says the session reported a ref that is not the branch tip, naming both -- it does not quietly substitute the tip, because a session that describes a different commit than the one it left is evidence the review must not lose (the same reasoning `reconcileRef`'s doc gives).","It must not weaken the CI oracle or the merge gate: absence is not success (IMP-2), so a ref that cannot be placed still blocks, only with a reason that names the cause; the error that does mean CI is unreachable still reads that way and still retries; and the merge still lands only on a commit CI and the reviewer both answered for. The tests drive the loop with an implementing session that reports its ref with surrounding prose, and with one that reports a well-formed sha of another commit, and assert the outcome the change states for each; they fail against today, where the first reaches the CI provider with the prose and blocks as unreachable. A test whose session reports a bare sha is the test this has always passed."],"dependsOn":[],"tracesTo":["IMP-2","IMP-1"]},{"id":"T4.3.27","title":"An operator redirect's note never expires, so a note meant for one session steers every later session of the task, reviewers included","completionCriteria":["An operator's redirect note reaches the sessions the operator meant it for and no others, or the loop says, in what every later session and the operator can see, which note is still in force and since when. Today a note is forever. The fold in src/state/reduce.ts keeps the latest `OperatorIntervened` redirect detail per task in `run.redirects[taskId]` and never clears it, and `track` in src/implement/loop.ts appends it under `## An operator redirected this task` to the prompt of every session dispatched under that task -- implementing, repair, review and rework alike -- for the rest of the run. T4.3.17 bounded what a redirect *buys* to one round (`redirectAuthorizesContinuation`, consumed against the next `TaskDispatched`); nothing bounds what its note *says*, or to whom.","Measured on this project's run, not supposed. On 2026-11-23 the operator redirected T4.3.22 after a block that was not the implementer's fault (T4.3.26): the note told the next implementing session to keep its commit, make no other change and only re-report its ref as a bare sha. That session did, and the review then rejected the commit with a blocker and two majors. The rework round that followed read the same note -- \"make no other change\" -- and made none: three shell calls, $0.14, no commit. Review 2 re-reviewed the unchanged commit for $3.23 and rejected it again, and the final round was only saved by a second, superseding redirect written by hand. The note was also in both reviewers' prompts, where an instruction addressed to an implementer has no business being. One note, written for one session, cost a round and a review and moved the task onto its last round.","The change picks between consuming a note with the session that first reads it (as T4.3.17 consumes the round), scoping a note to a session kind or to the next N dispatches the operator names when redirecting, and keeping notes standing but showing each later session the note's age and the dispatches that have already read it, with a way to withdraw it -- it says which and prices the ones it refused. Consuming on first read is simplest and matches the round it buys, but loses a note an operator meant as standing guidance for the rest of the task; a scope is more to type at the command line and more to get wrong. Whichever it picks, a reviewer must not be shown an instruction addressed to the implementer as if it bound the review, and `mpgm redirect` says what lifetime the note it records will have.","It must not weaken what redirects already do: a redirect still reaches the very next session whatever its kind, which is the property `track`'s comment says the operator relies on (T4.2.4, HIL-3); one redirect still buys exactly one continuation round (T4.3.17); the note stays on the log as an `OperatorIntervened` event, append-only, so who said what and when is still reconstructable (OBS-1). The tests record a redirect, dispatch the next session and then two more for the same task, and assert which of them see the note -- per the lifetime the change states -- and that a review session is never shown an implementer-addressed note as binding; they fail against today, where all three see it unchanged. A test that only asserts the next session sees the note is the test this has always passed."],"dependsOn":[],"tracesTo":["HIL-3","IMP-3"]},{"id":"T4.3.28","title":"mergeChange records a merge it did not make whenever the merge is a no-op, and a failed push on the merge-only retry has no lever","completionCriteria":["A `ChangeMerged` names a merge commit this call made and whose second parent is the task's tip, or the merge is refused with a reason naming what happened and `mpgm record-merge` where a merge somebody else made is what exists; and a task whose merge landed locally but failed to push can be carried to the remote by re-running it once the push can succeed. Today neither holds. src/implement/merge.ts's `perform` runs `git merge --no-ff`, which exits 0 with \"Already up to date\" and makes no commit when the tip is already in the trunk, then records `git rev-parse HEAD` as the merge. T4.3.22's hand-written fix (e1bfb0e) closed one shape of that -- a branch only the remote contains, brought in by the catch-up fetch -- and deliberately kept every containment the local trunk already had, so the rest stays open on the regular merge path (`attemptMerge` in src/implement/loop.ts), which has no containment check of its own.","Measured by an independent review of T4.3.22's fixes on 2026-11-23, with a bare remote and a second clone, not supposed. (A) A branch with no commits of its own, with the remote moved ahead: `merged: true`, `commit` an unrelated task's merge. (B) A branch merged on GitHub and then pulled into the local trunk before the loop merged: `merged: true`, `commit` the remote's unrelated head. (D) A branch merged locally by hand and not pushed: the loop pushes the operator's merge and records it as its own, where T4.2.15 records a hand merge as `ChangeMergedByOperator` with who made it. Case A is the one T4.3.22's comment kept on purpose, and the only thing that relies on it is test fixtures: refusing every containment fails 25 loop tests whose scripted sessions commit nothing.","The failed-push half. No production caller passes an effect journal to `mergeChange` (both calls in src/implement/loop.ts omit it), so the redo `gitMergeContract`'s doc describes -- re-run `perform`, re-merge nothing, push again -- is reachable only from merge.test.ts. After a push fails on the merge-only retry T4.3.22 added, re-running reaches that retry's local containment check first, which finds the tip in the local trunk and nothing recorded, and sends the operator to `mpgm record-merge`; `verifyOperatorMerge` checks against the fetched remote trunk, where the merge is not, and refuses. A transient push failure on a task's last allowed round therefore ends where T4.3.22 exists to stop tasks ending: nothing a re-run or the named command can move.","The change decides from what the merge produced rather than from what moved the trunk: after `git merge --no-ff`, HEAD must have moved and `HEAD^2` must be the tip; the only already-present merge it may accept is this task's own -- recognisable because `mergeMessage` writes `Closes-Task: <taskId>` into it and its second parent is the tip -- and only when the remote lacks it, which is the redo; everything else is refused. It says what it does about a task whose branch has no commits of its own: refused explicitly as a change with nothing to merge, or recorded as such without a `ChangeMerged` claiming a commit, and why; and it gives the 25 fixtures real commits rather than keeping the no-op merge alive for them. It either passes a journal from the loop or lets the merge-only retry reach `mergeChange` for its own unpushed merge, says which, and prices the other.","It must not weaken what already holds: a real first-time merge still merges and pushes; the remote-only refusal T4.3.22 added still refuses; a hand merge is still recorded only through `mpgm record-merge` after `verifyOperatorMerge` agrees (CONV-4); a failed push still never produces a `ChangeMerged` (T4.2.12). The tests cover A, B and D on the regular merge path, each asserting no `ChangeMerged` and a reason naming the case, and a loop-level test in which a push fails on the merge-only retry and a re-run after the remote accepts pushes lands that same merge on the remote with one `ChangeMerged`. They fail against today, where A, B and D return `merged: true` naming the wrong commit and the re-run is refused; a test over a branch with real commits that has never been merged anywhere is the test this has always passed."],"dependsOn":[],"tracesTo":["IMP-1","ORC-5","OBS-1"]},{"id":"T4.3.29","title":"`mpgm status` cannot tell a live redirect note from a spent one, and a conflict-resolver session can spend a note written for the implementer","completionCriteria":["`mpgm status` says, for each recorded redirect, whether its note is still standing or already read, and by which dispatch, computed with the same `redirectNoteIsLive` the loop uses rather than a second rule. Today it prints `redirected: <task> — <note> (seq N)` identically either way (src/cli/commands.ts), while the comment above that block still says it exists so an operator can tell a note delivered from one still waiting -- which, since T4.3.27 made notes expire on first read, it no longer does. Found by the independent review that approved T4.3.27 (c82bf27), not supposed.","The change decides whether the trunk conflict resolver (`${taskId}-catchup`, `-catchup-2`) spends a note, and says why. Today it does: `redirectNoteIsLive` counts every non-review dispatch under the task's id as a read, and on a re-run whose catch-up conflicts the resolver is dispatched (src/implement/loop.ts, `catchUpAndResolve('catchup')`) before the implementing session, so a note an operator wrote for the implementer is read by a session resolving a merge and gone before the implementer starts, with no signal anywhere. Either the resolver does not consume it and the note waits for the implementing session, or it does and `status` names the resolver as the reader; a test covers a redirect followed by a re-run whose catch-up conflicts and asserts which session the note reaches, failing against today if the resolver is meant not to consume it.","`redirectNoteIsLive`'s doc, or the commit that changes it, names the lifetime T4.3.27 refused without saying so: a note scoped by the operator to a session kind, or to the next N dispatches, at the command line -- and prices it (more to type, more to get wrong, a new flag to validate), so the refusal stands on record beside the choice, as T4.3.27 was asked to do and did for the standing-note option only.","It must not weaken what T4.3.27 and T4.3.17 hold: a review session is still never told an implementer-addressed note; one redirect still buys exactly one round; `OperatorIntervened` and its payload are unchanged (OBS-1, CONV-7)."],"dependsOn":[],"tracesTo":["HIL-3","OBS-3"]},{"id":"T4.3.30","title":"The loop's own trunk catch-up merge carries no trace trailer, so an approved change is held for a CONV-8 departure its author never made","completionCriteria":["Every commit the loop itself writes onto a task branch carries a trace trailer, or the review does not count a commit the loop made as the author's departure, and the change says which and why. Today neither holds: `catchUp` (src/implement/worktree.ts) runs `git merge --no-edit <trunk>`, which writes git's default \"Merge branch 'main' into mpgm/<task>\" message with no trailer, and the conflict resolver is told to conclude with `git commit --no-edit` (src/implement/conflict.ts), which does the same. CONV-8 (kb/conventions.md) says every commit carries at least one trace trailer, so a reviewer who checks it reports a departure on any branch the loop caught up. Measured, not supposed: T4.3.26's review 4 (seq 26755, 2026-11-24) approved f00fc20 and the task was held anyway for an undeclared CONV-8 departure; the only trailer-less commit on the branch was d296a87, the loop's own catch-up merge, and every authored commit carried trailers. Releasing it cost an operator redirect and a further session and review.","If the merge gets a trailer, it names the task the way the loop already names it on the task's own merge (`mergeMessage` writes `Closes-Task: <taskId>`) or with a key the trace index reads (CONV-8, ADR-4), in a paragraph of its own, for both the clean catch-up and the merge a conflict resolver concludes; a test reads the trailers of each and fails against today. If instead the review excludes loop-made merges, the exclusion is decided by the kernel from what the loop recorded about the merge it made, not left to a reviewer to notice, and a test shows an approved change whose only trailer-less commit is a catch-up merge is not held.","Review 4 of T4.3.26 (seq 26755) also left four minors, carried here: the comment above the stranded-rework comparison in src/implement/loop.ts still says the implementer's ref \"is never run through `reconcileRef`\", which T4.3.26 made untrue; the prose-ref and wrong-sha tests in src/implement/loop-implementer-ref.test.ts fail against the old code by exhausting the scripted provider rather than on their own assertions, and should script the follow-on review so they fail on `checksCalls` and the reason text; the `tip === undefined` arm of `UnplacedRefError` (src/implement/commit-ref.ts) and its refusal have no test; and two `publish` call sites still pass a session's claimed ref rather than the tip read from the worktree, or the `publish` option's doc should say its ref is informational.","It must not weaken what holds: a catch-up merge still never moves the tip a reviewer approved without being re-reviewed or re-checked as today; trailers stay readable only in a paragraph of their own (T4.2.11); a commit an author writes without a trailer is still reported."],"dependsOn":[],"tracesTo":["IMP-1","OBS-1"]},{"id":"T4.3.31","title":"An exempt control verb can be killed by its own stale-dist warning, and a failed build leaves a record the freshness guard trusts","completionCriteria":["`mpgm pause`, `kill`, `redirect` and `status` run on a stale `dist/` whatever the shape of stderr. Today the exempt-verb path in bin/dist-freshness.mjs writes its warning with `writeSync(2, ...)` and does not catch it; `writeSync` on a non-blocking pipe can throw `EAGAIN`, and the uncaught throw in the module body kills the very invocation the exemption exists to let through (HIL-3). The same throw on the refusal path still exits non-zero but loses the named fix (CONV-3). A failed write changes neither verdict: the exempt verb still runs, the refusal still exits 1. Found by the review that approved T4.3.25 (seq 27355, d32ad55), not supposed.","A build that does not reach the recorder leaves a record the guard treats as stale. Today `tsc` emits even when it reports errors and the `build` script's `&&` skips scripts/write-build-info.mjs, so a failed build leaves `dist/` half-updated while `dist/build-info.json` still names the previous fingerprint; moving the checkout back to that state (a revert, a branch switch) makes the guard call a half-written `dist/` fresh -- a silent fail-open of the kind T4.3.25 exists to remove. Invalidating the record before compiling, rather than only writing it after, is one way; a test drives a failing build and asserts the guard then refuses.","The wiring test (src/implement/dist-freshness-wiring.test.ts) either also finds entry points that load `dist/` through a dynamic `import(` or `require(` specifier containing `/dist/`, or its doc says only static top-level imports are detected and other forms must be guarded by hand; and the exempt-verb case in src/implement/dist-freshness.test.ts asserts the warning names `npm run build`, as every refusal case does.","T4.3.26's refusal states only what it checked. The guard in src/implement/loop.ts refuses a reported ref that does not name the worktree's tip, which includes an older commit on the branch (a session that committed twice and reported the first), but the message then says the ref \"named a commit the branch is not on\" -- false in exactly that case. It says the ref is not the tip, and, if worth the git call, tells an older commit on this branch from one not on it at all. Found by the review that approved T4.3.26 (seq 26827, 77cdc35).","It must not weaken what holds: every non-exempt verb and every guarded script still refuses on a stale `dist/`; the exemption still applies only to the four verbs through bin/mpgm.mjs; a ref that does not name the tip is still refused before CI is asked (IMP-2)."],"dependsOn":[],"tracesTo":["MNT-4","HIL-3","IMP-2"]},{"id":"T4.3.32","title":"The trace index never reads a merge commit, so CONV-8 on the loop's own merges is a formality and a task's Closes-Task merge links nothing","completionCriteria":["A trailer on a merge commit either reaches the trace index or is no longer required by CONV-8, and the change says which and why. Today `readCommits` (src/trace/git-history.ts) runs `git log --no-merges`, so no merge commit reaches the indexer: not the catch-up merge T4.3.30 gave a `Traces-To:` trailer, and not the merge `mergeMessage` writes with `Closes-Task: <taskId>` for every task the loop lands. CONV-8 (kb/conventions.md) still says every commit carries a trace trailer, and T4.3.26's review 4 (seq 26755) held an approved change for a trailer on a loop-made merge that no index would ever have read. Found by the reviews of T4.3.30 (seq 27552 and 27610), not supposed. If the index starts reading merges, the change says what that does to link counts and coverage (a merge repeats its branch's claims) and a test shows a `Closes-Task` merge resolving to its task node. If CONV-8 instead exempts merge commits, that edit to kb/conventions.md carries the operator's approval in its commit, since it changes a convention every reviewer checks.","The guarantee that a conflict-resolved catch-up merge carries its trailer is kernel-deep or says it is prompt-deep. Today it holds only because the resolver runs exactly `git commit --no-edit` (src/implement/conflict.ts), keeping the message git stored in `MERGE_MSG`; a resolver that concludes with `git commit -m ...` or an amend drops it and nothing checks the merge commit before review. Either the loop reads the resolved merge commit and refuses or reports one without a trailer paragraph, or the call site says the guarantee rests on the prompt.","Three small corrections the same reviews named: the stranded-rework comment in src/implement/loop.ts points to `reconcileRef` \"a few hundred lines below\" when the call is about 320 lines above; `catchUpMergeMessage` (src/implement/worktree.ts) is exported with a stated second caller that does not exist -- either the tests assert against it instead of a hand-written regex, or it becomes module-private with its doc saying the message reaches the resolver through `MERGE_MSG`; and the conflict test in src/implement/loop-conflict.test.ts anchors on a newline after the trailer that exists only because git kept its `# Conflicts:` block, so it tolerates the trailer being last, as the sibling test in worktree.test.ts already does.","It must not weaken what holds: a catch-up merge still carries a trailer and still never moves a reviewed tip; trailers stay readable only in a paragraph of their own (T4.2.11); a commit an author writes without a trailer is still reported."],"dependsOn":[],"tracesTo":["ART-2","IMP-1"]},{"id":"T4.3.33","title":"mergeChange's refusal names a record-merge that will refuse a local-only merge, and its remote-containment check still permits on a git failure","completionCriteria":["A refusal from `mergeChange` that sends the operator to `mpgm record-merge` names every step that command needs. Today the case B/D refusal in src/implement/merge.ts says to run `mpgm record-merge <task> --commit <head> --by <who>`, but when the merge exists only locally -- the state T4.3.28's own case-D test builds -- `verifyOperatorMerge` checks against the fetched remote trunk and refuses (\"not reachable from 'origin/main' after fetching it\"). The message says the merge must be on `<remote>/<into>` first, and a test asserts it does. Found by the review that approved T4.3.28 (seq 27970, 29d7ae0), which reproduced the refusal, not supposed.","`mergeChange`'s check of whether the remote already has this task's own merge refuses when git cannot answer, rather than reading a failure as \"no\". Today `remoteAlreadyHasIt` uses `isAncestor`, which maps every git failure (a bad object, a lock, the out-of-memory git failures this host produces) to false, so a merge the remote already carries looks unpushed and a second `ChangeMerged` is emitted for it -- the permit-on-ambiguity T4.3.28's own rework argued against for the pre-merge check (CONV-4). Either this comparison tells \"not an ancestor\" from \"could not answer\" and refuses on the latter, or the error propagates into the surrounding `MergeError`; a test drives a failing comparison and asserts no second `ChangeMerged`. Whether `isAncestor`'s other callers need the same treatment is said, not left implicit.","In `perform`, the inner `const head` holding the trunk's commit sha is renamed (e.g. `trunkHead`) so it no longer shadows the outer `head` that holds the current branch name.","It must not weaken what T4.3.28 holds: cases A, B and D still refuse with no `ChangeMerged`; a merge is still recorded only when HEAD moved and `HEAD^2` is the tip; a failed push is still carried to the remote by a re-run with exactly one `ChangeMerged`; a hand merge is still recorded only through `mpgm record-merge` after `verifyOperatorMerge` agrees."],"dependsOn":[],"tracesTo":["IMP-1","ORC-5","OBS-1"]},{"id":"T4.3.34","title":"Test fixtures inherit the operator's commit signing, so the suite fails and a review session runs out of wall clock on a host that signs commits","completionCriteria":["No test that creates a git repository depends on the git configuration of whoever runs it. Today ten test files commit into fixture repositories without turning signing off -- src/trace/index.test.ts and, under src/implement/, loop-control, merge, loop-conflict, audit-drift-script, loop-implementer-ref, rework, loop-checks-poll, worktree and loop-progress -- so on a host with a global `commit.gpgsign=true` every fixture commit goes through gpg. Under load gpg fails with \"gpg: signing failed: Cannot allocate memory\". The reviews of T4.3.28 (seq 27825: 6 failures inside `newRepo()`) and T4.3.31 (seq 28247: 16 failures) each spent effort proving those failures environmental, and T4.3.31's second review exhausted its 1800s wall-clock budget (seq 28280) re-running the suite without giving a verdict. Found by those runs, not supposed. Five files already isolate themselves, two different ways (`git config commit.gpgsign false`, or `GIT_CONFIG_GLOBAL`/`GIT_CONFIG_SYSTEM` set to /dev/null); the change picks one, says why, and applies it to every fixture that commits.","The isolation is enforced rather than remembered: a test fails when a fixture repository would inherit signing (or global configuration at all), so the next test file to call `git commit` cannot reintroduce the dependency unnoticed. That test is shown to fail with the isolation removed (CONV-6).","It must not weaken what holds: no test is skipped, retried or loosened to get past a signing failure; the operator's own git configuration is never written by the suite; and commits the loop makes in real worktrees still follow the operator's configuration -- only fixtures are isolated."],"dependsOn":[],"tracesTo":["TST-1","TST-6"]},{"id":"T4.3.35","title":"The refusal's 'not on the branch at all' rests on a second copy of commit-ref's abbreviation limits, and the stderr writer ignores a short write","completionCriteria":["Whether a reported ref is long enough to compare is decided in one place. Today `isAncestorRef` (src/implement/loop.ts) tests `USABLE_ABBREVIATION`, a literal `/^[0-9a-f]{7,40}$/i` restating `MIN_ABBREVIATION` and `SHA_LENGTH` from src/implement/commit-ref.ts. Its false/undefined split is honest only while the two agree: if the floor in commit-ref.ts rose to 8, a 7-hex ref would be refused by `namesCommit` yet pass `USABLE_ABBREVIATION`, and the refusal would again claim \"a commit not on '<branch>' at all\" on evidence that says only \"not comparable\" -- the unchecked claim T4.3.31 removed, brought back by an edit to another file. commit-ref.ts exports the predicate, built from its own constants, and loop.ts calls it. Found by the review that approved T4.3.31 (seq 28470, 9dded25), not supposed.","`writeStderr` (bin/stderr-writer.mjs) delivers the whole message or says it may not. Today it treats any `writeSync` that does not throw as a complete write and ignores the byte count returned, so a short write would truncate the diagnostic the module exists to deliver, contradicting its own doc. Both current messages are well under PIPE_BUF, where a non-blocking pipe write is all-or-EAGAIN, so either the loop writes the remainder until the budget is spent, or the doc states the PIPE_BUF limit its guarantee depends on.","Two small corrections the same review named: the comment in src/implement/dist-freshness-wiring.test.ts claims the import assertion fails when either call site reverts to a raw `writeSync(2, ...)`, when one reverted site leaves the import alive and is caught only by the fd-2 scan -- it says what holds; and the fixture helper in src/implement/build-invalidation.test.ts copies files by spawning `cp` where its sibling in dist-freshness.test.ts uses `copyFileSync` -- it uses the same idiom, or both share one helper.","It must not weaken what T4.3.31 holds: a failed write to fd 2 still changes neither verdict; the build still invalidates its record before compiling; the wiring suite still fails on a raw fd-2 write at any entry point; the refusal still asks CI nothing and still names an ancestor as one."],"dependsOn":[],"tracesTo":["IMP-2","HIL-3","MNT-4"]},{"id":"T4.3.36","title":"The demo scripts still commit through the operator's signing, and the suite documents two fixture isolation mechanisms where T4.3.34 chose one","completionCriteria":["No verification demo that creates a git repository depends on the git configuration of whoever runs it. T4.3.34 isolated the vitest suite through a setupFiles entry, but the demo scripts CI and `npm run check` run still `git init` and `git commit` into fixture workspaces with no isolation: scripts/demo/cli-e2e.mjs (four sites), trace-queries.mjs, switchover.mjs (two sites) and the four *-phase.mjs scripts. On a host with a global `commit.gpgsign=true` those commits still go through gpg and can fail with \"Cannot allocate memory\" under load. The demos pass GIT_CONFIG_GLOBAL and GIT_CONFIG_SYSTEM as /dev/null to their fixture git calls through one shared helper. Found by the review that approved T4.3.34 (seq 28634, 9d3ccd1), not supposed.","One fixture isolation mechanism is documented as the one to copy. The per-fixture `git config commit.gpgsign false` calls and their comments in src/implement/dist-freshness.test.ts, src/plan/declared-history.test.ts, src/cli/commands.test.ts (two sites) and src/test/nfr-provider.test.ts still describe themselves as how the suite stays host-independent; they are removed, or their comments point at src/test/setup/disable-global-git-config.ts as the standard and say why they remain.","The test-only setup module is not shipped: src/test/setup/disable-global-git-config.ts rewrites its importer's GIT_CONFIG_GLOBAL and GIT_CONFIG_SYSTEM on import, and tsconfig.build.json excludes only *.test.ts, so it is emitted to dist/. It is excluded from the build, or its doc says why shipping it is acceptable. And the negative case in src/test/git-fixture-isolation.test.ts no longer depends on the temp directory permitting execution: it asserts git's own wording, or reports an unusable environment rather than a product failure.","It must not weaken what T4.3.34 holds: every vitest fixture stays isolated from global git configuration; the isolation test still fails when the isolation is removed; the operator's own git configuration is never written; commits the loop makes in real worktrees still follow it."],"dependsOn":[],"tracesTo":["TST-1","TST-6"]},{"id":"T4.3.37","title":"mergeChange's refusal names a record-merge that refuses on a non-main trunk, and isAncestor's caller list misses the caller added beside it","completionCriteria":["A refusal from `mergeChange` that names `mpgm record-merge` names it for the trunk this merge targets. Today the case B/D refusal in src/implement/merge.ts names `mpgm record-merge <task> --commit <sha> --by <who>` with no `--into`, though `into` is operator-settable (`mpgm implement --into <x>`, src/cli/main.ts) and `recordMerge` defaults it to 'main' (src/cli/commands.ts) before `verifyOperatorMerge` checks reachability from `<remote>/<into>`. On a non-main trunk the operator is sent to a command that refuses with \"not reachable from 'origin/main' after fetching it\" -- the defect T4.3.33 closed, in the configuration it did not test. The named invocation carries `--into <into>` when it is not the default, and a test drives a non-main trunk. Found by the review that approved T4.3.33 (seq 28762, afe1cc4), not supposed.","`isAncestor`'s doc in src/implement/merge.ts accounts for every caller. It enumerates three callers plus `remoteAlreadyHasIt`, saying which can read `false` as permission, but omits `onRemote`, added in the same commit. The enumeration names it and why a permissive `false` is tolerable there: it only adds push advice to a refusal that happens either way, and that push is a no-op if the remote already has the commit.","It must not weaken what T4.3.33 holds: the local-only refusal still names the push before `record-merge`; `remoteAlreadyHasIt` still refuses when git cannot answer; cases A, B and D still refuse with no `ChangeMerged`."],"dependsOn":[],"tracesTo":["IMP-1","ORC-5","OBS-1"]},{"id":"T4.3.38","title":"The resolver's exemption from spending a redirect note rests on two literal suffixes, and status calls an inert note on a merged task standing","completionCriteria":["Whether a dispatch is a trunk catch-up resolver is decided from one source. Today `isResolveConflictDispatchId` (src/implement/review-budget.ts) matches two literals, `${taskId}-catchup` and `${taskId}-catchup-2`, while `catchUpAndResolve` (src/implement/loop.ts) takes any `resolveSuffix` and builds `${task.id}-${resolveSuffix}`. A third call site or a renamed suffix silently brings back what T4.3.29 closed -- the resolver spending an implementer's note -- and no test fails. src/state/overhead.ts already uses the broader `-catchup(-\\d+)?$`, so the codebase holds two notions of a catch-up dispatch id. The suffixes and the predicate come from one definition, or a test asserts every suffix `catchUpAndResolve` is called with is matched. Found by the review that approved T4.3.29 (seq 28927, 9ef94f7), not supposed.","`mpgm status` does not call a note standing when nothing will read it. Today 'note still standing' (src/cli/commands.ts) is printed for any redirect no eligible dispatch has followed, including one on a task the run has already merged, where `changeMergedByOperator`'s own doc (src/event/catalog.ts) says the note is inert. Either the line says only what is known (\"not yet read\"), or a third state reports the note inert when its task has merged.","`redirectNoteReader` (src/implement/review-budget.ts) states that it needs events in seq order, or selects the lowest-seq match rather than the first encountered, so the dispatch id status prints stays right for the next caller.","It must not weaken what T4.3.29 holds: the catch-up resolver still never spends a note; review sessions still never read one; the loop's dispatch guard and `mpgm status` still read the same rule."],"dependsOn":[],"tracesTo":["HIL-3","OBS-3"]},{"id":"T4.3.40","title":"The merge gate does not wait for GitHub's CodeQL check, so a change adding a high-severity alert can merge before that check reports or when it never appears","completionCriteria":["GitHub's native `CodeQL` check-run is mapped into the required `scan` kind (`{ pattern: '^CodeQL$', covers: ['scan'] }` in `DEFAULT_CHECK_MAPPING`, src/implement/checks.ts), and a kind with more than one mapping entry is satisfied only when every one of its entries is matched by a check-run that passed: an entry no check-run matched leaves its kind `uncovered`, so a `CodeQL` that never appears blocks instead of being outvoted by `scan` and `scan (codeql)` passing. Kinds with a single entry behave exactly as before. Today a completed, failing `CodeQL` already blocks, through the rule that any failing check-run blocks whether mapped or not (`mergeVerdict`); what does not block is a `CodeQL` that is pending or absent, because an unmapped check is not waited for, and GitHub creates it only once `scan (codeql)` uploads its results, so the loop can read every required kind green before it exists. Observed: on 559a69a (T4.3.19, PR #214) `CodeQL` failed with one new high-severity `js/clear-text-logging` alert at scripts/scan-secrets.mjs:102; it was created at 12:35:13Z and `test` ran until 12:36:56Z, so a faster test job would have let a poll merge it (the loop never polled that head). `scan (codeql)` itself never fails on an alert: alert #6 has been open on `refs/heads/main` since 2026-08-24 with that job green throughout. An alert already on the trunk needs no attribution of its own, unlike decision 16: the native check fails only on new alerts in code the pull request changes, so alert #6 does not fail it. The severity floor at which it fails lives in the repository's GitHub code-scanning settings, not in repository files, and contracts/ci.checks.md says so. The operator chose this mechanism on 2026-12-31 over failing the `codeql` job on new alerts, which would re-implement both GitHub's diff restriction and decision 16's attribution; DESIGN §9 decision 17's statement that the native check is not what the merge gate reads is corrected to match. A test asserts that a pending `CodeQL` and a missing `CodeQL` each leave `scan` blocking while every other check passes, and that a failing one still blocks.","The `NOT_CONTAINED` cause in `describeTrunkResolutionFailure` (scripts/scan-secrets.mjs) is tested. It is reachable -- `SECRET_SCAN_BASE_REF=HEAD~1` makes the fork point a branch commit that `resolveBase` rejects -- and it is the case a bypass attempt produces, yet only `HEAD_IS_TRUNK` and `UNRESOLVABLE` are asserted. A test runs the scanner with that override against a two-commit feature fixture and asserts exit 1, no 'already on the trunk' label, and the not-contained cause. Found by review round 4 of T4.3.19.","The environment-derived ref reaches the log through neither the script nor git. `git()` in scripts/trunk-ref.mjs calls `execFileSync` without a `stdio` option, so git's own stderr (for example `fatal: Not a valid object name <ref>`) is inherited and prints the candidate ref the fallback was written not to interpolate, while `TRUNK_RESOLUTION_REASON`'s doc claims the opposite. Either that call path captures git's stderr, or the doc says the guarantee covers only the script's own output. Found by review round 4 of T4.3.19.","It must not weaken what T4.3.19 holds: secret scanning still blocks every finding unconditionally; absence of a check is still not success; a check that fails, is pending, was skipped or was never configured still blocks."],"dependsOn":[],"tracesTo":["SAF-5","IMP-2"]}]}]}
- {"id":"P5","title":"Maintain and Self-Improvement","intent":"Close the lifecycle loop: signals in, incidents handled, roles improved.","milestones":[{"id":"M5.1","title":"Maintain integration","verification":"A synthetic alert becomes a prioritised work item; a simulated incident runs detect, operator-approved mitigation, remediation and postmortem; an injected CVE advisory yields a severity-prioritised upgrade task.","validatesRisk":null,"tasks":[{"id":"T5.1.1","title":"Signal ingestors and the triage role","completionCriteria":["A synthetic alert becomes a prioritised task.","An operator-filed GitHub issue becomes a prioritised task."],"dependsOn":[],"tracesTo":["MNT-1","PMG-3"]},{"id":"T5.1.2","title":"Incident state machine and postmortem playbook","completionCriteria":["A simulated incident runs detect, approve, remediate, postmortem."],"dependsOn":["T5.1.1"],"tracesTo":["MNT-2"]},{"id":"T5.1.3","title":"Dependency upgrade tasks with severity priority","completionCriteria":["An injected CVE advisory yields a severity-prioritised upgrade task."],"dependsOn":["T5.1.1"],"tracesTo":["MNT-3"]},{"id":"T5.1.4","title":"Drift audit tasks","completionCriteria":["Planted drift is detected and a reconciliation task is raised."],"dependsOn":[],"tracesTo":["MNT-4"]}]},{"id":"M5.2","title":"Evals and the improvement loop","verification":"The full eight-phase lifecycle runs on the sample project under mpgm, and mpgm's own backlog is maintained by mpgm; every REQUIREMENTS MUST maps to a passing verification or a filed defect.","validatesRisk":null,"tasks":[{"id":"T5.2.1a","title":"Eval harness core and the adoption gate","completionCriteria":["A role change without a green eval is blocked.","The section 1 role freeze is lifted."],"dependsOn":[],"tracesTo":["AGT-6"]},{"id":"T5.2.1b","title":"Per-role eval suites for every shipped role","completionCriteria":["Every shipped role has a green baseline suite."],"dependsOn":["T5.2.1a"],"tracesTo":["AGT-6"]},{"id":"T5.2.2","title":"Feedback miner","completionCriteria":["One adopted refinement lands via the full loop: miner, diff, review, eval, adopt."],"dependsOn":["T5.2.1a"],"tracesTo":["AGT-7"]},{"id":"T5.2.3","title":"Model routing table","completionCriteria":["The routing table is honoured per task class (test)."],"dependsOn":[],"tracesTo":["AGT-5"]}]}]}
