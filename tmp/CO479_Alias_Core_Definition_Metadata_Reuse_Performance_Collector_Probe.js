(async () => {
    let reportKey = "data-ldm-co479-perf-run";
    let expectedBuild = {
        content: "LDM-CONTENT-20261228-CO478R1",
        main: "LDM-MAIN-20261227-MA31"
    };
    let result = {
        test: "CO479 Previous Definition Metadata Reuse Performance Baseline Collector",
        expectedBuild,
        build: { content: null, main: null },
        executionContext: "unknown",
        stage: "waiting-for-runner",
        pass: false,
        error: null,
        scenarios: [],
        capturedMutationEvents: 0
    };
    let wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    let waitUntil = async (callback, timeout = 3000, interval = 20) => {
        let deadline = Date.now() + Math.min(Math.max(timeout, 0), 3000);
        while(Date.now() <= deadline) {
            let value = callback();
            if(value) return value;
            await wait(interval);
        }
        return null;
    };
    let queryBuildId = async (queryEventName, responseEventName, requestId) => {
        let response = null;
        let handler = event => {
            if(event.target !== window || event.currentTarget !== window ||
                typeof event.detail !== "string") return;
            let payload;
            try { payload = JSON.parse(event.detail); } catch(error) { return; }
            if(payload?.requestId === requestId) response = payload;
        };
        window.addEventListener(responseEventName, handler);
        window.dispatchEvent(new CustomEvent(queryEventName, {
            detail: requestId,
            bubbles: false,
            composed: false
        }));
        let found = await waitUntil(() => response, 1000);
        window.removeEventListener(responseEventName, handler);
        return found;
    };
    let median = values => {
        let sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
        if(!sorted.length) return null;
        let middle = Math.floor(sorted.length / 2);
        return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    };
    let instances = globalThis.__LDM_OUTPUT_LIFECYCLE_DIAG_INSTANCES__;
    result.executionContext = Array.isArray(instances)
        ? "content-isolated-world"
        : "page-or-other-world";
    if(!Array.isArray(instances)) {
        result.error = "content-diagnostic-context-unavailable";
        alert("CO479 Collector 必須在 LazyDarkMode Content Script 的 ISOLATED context 執行。");
        console.log("[LDM CO479 PERF COLLECTOR] RESULT", result);
        return result;
    }
    let requestId = "CO479-COLLECT-" + Date.now().toString(36);
    let [contentHandshake, mainHandshake] = await Promise.all([
        queryBuildId(
            "ldm-content-build-id-query-v1-event",
            "ldm-content-build-id-response-v1-event",
            requestId
        ),
        queryBuildId(
            "ldm-main-build-id-query-v1-event",
            "ldm-main-build-id-response-v1-event",
            requestId
        )
    ]);
    result.build = {
        content: contentHandshake?.buildId || null,
        main: mainHandshake?.buildId || null
    };
    if(result.build.content !== expectedBuild.content ||
        result.build.main !== expectedBuild.main) {
        result.error = "build-handshake-mismatch";
        alert(
            "CO479 Collector Build mismatch.\nExpected Content: " + expectedBuild.content +
            "\nActual Content: " + (result.build.content || "no response") +
            "\nExpected MAIN: " + expectedBuild.main +
            "\nActual MAIN: " + (result.build.main || "no response")
        );
        console.log("[LDM CO479 PERF COLLECTOR] RESULT", result);
        return result;
    }
    let diagnostic = [...instances].reverse().find(item =>
        item?.buildId === result.build.content
    );
    if(!diagnostic || !Array.isArray(diagnostic.events)) {
        result.error = "content-diagnostic-instance-unavailable";
        console.log("[LDM CO479 PERF COLLECTOR] RESULT", result);
        return result;
    }
    result.stage = "collecting";
    console.info(
        "[LDM CO479 PERF COLLECTOR] READY. Now run the Runner Probe in the DevTools page/top context.",
        { build: result.build }
    );
    let runReport = null;
    let runId = null;
    let captured = new Map();
    let startedAt = Date.now();
    let deadline = startedAt + 90000;
    let makeEventKey = item => [
        item.timestamp ?? "",
        item.batchId ?? "",
        item.stage ?? ""
    ].join("|");
    let captureEvents = () => {
        for(let item of diagnostic.events) {
            if(item?.stage !== "cssom-local-mutation-batch-processing-completed" ||
                !item.aliasRefresh) continue;
            let key = makeEventKey(item);
            if(!captured.has(key)) {
                captured.set(key, {
                    timestamp: item.timestamp ?? null,
                    batchId: item.batchId ?? null,
                    ok: item.ok === true,
                    aliasRefresh: {
                        ok: item.aliasRefresh.ok === true,
                        skipped: item.aliasRefresh.skipped === true,
                        reason: item.aliasRefresh.reason || null,
                        dependencyClosureReusedCount: item.aliasRefresh.dependencyClosureReusedCount ?? null,
                        dependencyClosureRecomputedCount: item.aliasRefresh.dependencyClosureRecomputedCount ?? null,
                        dependencyClosureRefreshTargetCount: item.aliasRefresh.dependencyClosureRefreshTargetCount ?? null,
                        dependencyClosureReuseEnabled: item.aliasRefresh.dependencyClosureReuseEnabled === true,
                        aliasPhaseTimings: item.aliasRefresh.aliasPhaseTimings || null,
                        dependencyClosureProfile: item.aliasRefresh.dependencyClosureProfile || null
                    }
                });
            }
        }
    };
    while(Date.now() < deadline) {
        captureEvents();
        let raw = document.documentElement?.getAttribute(reportKey);
        if(raw) {
            try {
                let parsed = JSON.parse(raw);
                if(parsed?.runId && (!runId || parsed.runId === runId)) {
                    runId = parsed.runId;
                    if(parsed.stage === "completed" || parsed.stage === "failed") {
                        runReport = parsed;
                        await wait(180);
                        captureEvents();
                        break;
                    }
                    runReport = parsed;
                }
            } catch(error) {}
        }
        await wait(12);
    }
    if(!runReport) {
        result.error = "runner-report-not-found-or-timeout";
        result.stage = "failed";
        console.log("[LDM CO479 PERF COLLECTOR] RESULT", result);
        return result;
    }
    result.runId = runId;
    result.runner = {
        pass: runReport.pass === true,
        error: runReport.error || null,
        startedAt: runReport.startedAt,
        finishedAt: runReport.finishedAt,
        scenarios: runReport.scenarios.map(item => ({
            name: item.name,
            topology: item.topology,
            consumers: item.consumers,
            chainDepth: item.chainDepth,
            samples: item.samples || [],
            outputIntegrity: item.outputIntegrity === true,
            pass: item.pass === true,
            error: item.error || null
        }))
    };
    let events = [...captured.values()].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    result.capturedMutationEvents = events.length;
    for(let scenario of runReport.scenarios || []) {
        let scenarioResult = {
            name: scenario.name,
            topology: scenario.topology,
            consumers: scenario.consumers,
            chainDepth: scenario.chainDepth,
            samples: [],
            validSampleCount: 0,
            pass: false,
            error: null
        };
        let usedKeys = new Set();
        for(let sample of scenario.samples || []) {
            let expectedReuseMinimum = scenario.consumers - 1;
            let candidates = events.filter(event =>
                !usedKeys.has(makeEventKey(event)) &&
                Number.isFinite(event.timestamp) &&
                event.timestamp >= sample.mutationStartedAt - 100 &&
                event.timestamp <= sample.outputSettledAt + 500 &&
                (!sample.mainDirtyBatchId || event.batchId === sample.mainDirtyBatchId) &&
                event.aliasRefresh.dependencyClosureReuseEnabled === true &&
                event.aliasRefresh.dependencyClosureRefreshTargetCount === 1
            );
            candidates.sort((a, b) =>
                Math.abs(a.timestamp - sample.outputSettledAt) -
                Math.abs(b.timestamp - sample.outputSettledAt)
            );
            let event = candidates[0] || null;
            let refresh = event?.aliasRefresh || null;
            let colorDependencyMs = refresh?.aliasPhaseTimings?.["root-alias-color-dependency"];
            let nonColorDependencyMs = refresh?.aliasPhaseTimings?.["root-alias-non-color-dependency"];
            let item = {
                round: sample.round,
                kind: sample.kind,
                mutationStartedAt: sample.mutationStartedAt,
                outputSettledAt: sample.outputSettledAt,
                batchId: event?.batchId ?? null,
                refreshOk: refresh?.ok === true && event?.ok === true,
                refreshTargetCount: refresh?.dependencyClosureRefreshTargetCount ?? null,
                reuseEnabled: refresh?.dependencyClosureReuseEnabled === true,
                reusedCount: refresh?.dependencyClosureReusedCount ?? null,
                recomputedCount: refresh?.dependencyClosureRecomputedCount ?? null,
                expectedReuseMinimum,
                fixtureDefinitionRefVisitEstimateMinimum:
                    expectedReuseMinimum * (scenario.chainDepth + 2),
                colorDependencyMs: Number.isFinite(colorDependencyMs) ? colorDependencyMs : null,
                nonColorDependencyMs: Number.isFinite(nonColorDependencyMs) ? nonColorDependencyMs : null,
                dependencyClosureProfile: refresh?.dependencyClosureProfile || null,
                outputChanged: sample.targetOutputChanged === true,
                outputIntegrity: sample.outputIntegrity === true,
                valid: !!event && refresh?.ok === true && event.ok === true &&
                    refresh.dependencyClosureReuseEnabled === true &&
                    refresh.dependencyClosureRefreshTargetCount === 1 &&
                    Number.isFinite(refresh.dependencyClosureReusedCount) &&
                    refresh.dependencyClosureReusedCount >= expectedReuseMinimum &&
                    Number.isFinite(colorDependencyMs) &&
                    sample.targetOutputChanged === true &&
                    sample.outputIntegrity === true
            };
            if(event) usedKeys.add(makeEventKey(event));
            scenarioResult.samples.push(item);
        }
        let measured = scenarioResult.samples.filter(item =>
            item.kind === "measured" && item.valid
        );
        scenarioResult.validSampleCount = measured.length;
        scenarioResult.summary = {
            colorDependencyMedianMs: median(measured.map(item => item.colorDependencyMs)),
            nonColorDependencyMedianMs: median(measured.map(item => item.nonColorDependencyMs)),
            combinedDependencyMedianMs: median(measured.map(item =>
                item.colorDependencyMs + (item.nonColorDependencyMs || 0)
            )),
            reusedCountMedian: median(measured.map(item => item.reusedCount)),
            recomputedCountMedian: median(measured.map(item => item.recomputedCount)),
            refreshTargetCountMedian: median(measured.map(item => item.refreshTargetCount)),
            fixtureDefinitionRefVisitEstimateMinimum:
                (scenarioResult.consumers - 1) * (scenarioResult.chainDepth + 2)
        };
        scenarioResult.pass = measured.length === runReport.method.measuredRounds &&
            scenarioResult.samples.length === runReport.method.warmupRounds + runReport.method.measuredRounds &&
            scenarioResult.samples.every(item => item.valid);
        if(!scenarioResult.pass) {
            scenarioResult.error = "one-or-more-mutation-events-did-not-match-the-expected-reuse-profile";
        }
        result.scenarios.push(scenarioResult);
    }
    result.pass = runReport.pass === true &&
        result.scenarios.length === runReport.method.scenarios.length &&
        result.scenarios.every(item => item.pass === true);
    result.stage = result.pass ? "completed" : "failed";
    if(!result.pass) result.error = "runner-or-collected-mutation-profile-failed-validation";
    console.log("[LDM CO479 PERF BASELINE COLLECTED]", result);
    return result;
})();