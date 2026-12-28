(async () => {
    let waitUntil = async (callback, timeout = 3000, interval = 35) => {
        let deadline = Date.now() + Math.min(Math.max(timeout, 0), 3000);
        while(Date.now() <= deadline) {
            let value = callback();
            if(value) return value;
            await new Promise(resolve => setTimeout(resolve, interval));
        }
        return null;
    };
    let waitUntilStable = async (callback, timeout = 3000, quietMs = 220) => {
        let deadline = Date.now() + Math.min(Math.max(timeout, 0), 3000);
        let previous = null;
        let stableSince = 0;
        while(Date.now() <= deadline) {
            let current = callback();
            if(!current) {
                previous = null;
                stableSince = 0;
            } else if(previous && current.signature === previous.signature) {
                if(Date.now() - stableSince >= quietMs) return current;
            } else {
                previous = current;
                stableSince = Date.now();
            }
            await new Promise(resolve => setTimeout(resolve, 35));
        }
        return null;
    };
    let suffix = Date.now().toString(36);
    let expectedBuild = {
        content: "LDM-CONTENT-20261228-CO478R1",
        main: "LDM-MAIN-20261227-MA31"
    };
    let report = {
        test: "CO479 Previous Definition Metadata Reuse Performance Baseline",
        runRole: "CO478R1-before-CO479",
        expectedBuild,
        build: { content: null, main: null },
        executionContext: "unknown",
        stage: "build-handshake",
        pass: false,
        error: null,
        method: {
            warmupRounds: 2,
            measuredRounds: 7,
            timeoutMs: 3000,
            scenarios: [
                { name: "small-shared", consumers: 4, chainDepth: 8, topology: "shared" },
                { name: "large-shared", consumers: 32, chainDepth: 18, topology: "shared" },
                { name: "large-disjoint", consumers: 32, chainDepth: 18, topology: "disjoint" }
            ],
            mutation: "Toggle only consumer[0].color between two branch variables; all other Use-sites remain unchanged.",
            primaryMetric: "median root-alias-color-dependency phase duration",
            secondaryMetrics: [
                "root-alias-non-color-dependency phase duration",
                "dependencyClosureReusedCount / dependencyClosureRecomputedCount",
                "dependencyClosureRefreshTargetCount",
                "dependencyClosureProfile"
            ]
        },
        scenarios: [],
        coverageNotes: [
            "This probe does not modify LazyDarkMode source code.",
            "The shared scenarios make many distinct Use-sites reach the same Definition chain; the disjoint scenario keeps the per-Use-site chain depth but gives each Use-site its own Definitions.",
            "reuseDefinitionRefVisitEstimate is derived from the controlled fixture topology, not an internal runtime counter.",
            "Phase timing is the enclosing Dependency Mapping duration, not an isolated timer around reuseDefinitionClosure()."
        ]
    };
    let previousProbe = globalThis.__LDM_CO479_PERF_BASELINE_PROBE__;
    if(typeof previousProbe?.cleanup === "function") previousProbe.cleanup();
    let probeState = {
        report,
        status: "running",
        startedAt: Date.now(),
        cleanup: () => {
            for(let fixture of probeState.fixtures || []) {
                fixture.style?.remove();
                fixture.container?.remove();
            }
            probeState.status = "cleaned";
        },
        fixtures: []
    };
    globalThis.__LDM_CO479_PERF_BASELINE_PROBE__ = probeState;
    let finish = () => {
        report.finishedAt = Date.now();
        report.durationMs = report.finishedAt - probeState.startedAt;
        report.pass = report.scenarios.length === report.method.scenarios.length &&
            report.scenarios.every(item => item.pass === true);
        report.stage = "completed";
        probeState.status = report.pass ? "passed" : "failed";
        probeState.cleanup();
        console.log("[LDM CO479 PERF BASELINE] RESULT", report);
        return report;
    };
    let diagnostic = null;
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
        let result = await waitUntil(() => response, 1000);
        window.removeEventListener(responseEventName, handler);
        return result;
    };
    let getLatestMutationEvent = () => {
        let events = diagnostic?.events;
        if(!Array.isArray(events)) return null;
        for(let index = events.length - 1; index >= 0; index--) {
            if(events[index]?.stage === "cssom-local-mutation-batch-processing-completed") {
                return events[index];
            }
        }
        return null;
    };
    let getOutputSheets = () => {
        let result = [];
        let seen = new Set();
        let candidates = [];
        try { candidates.push(...Array.from(document.styleSheets || [])); } catch(error) {}
        try { candidates.push(...Array.from(document.adoptedStyleSheets || [])); } catch(error) {}
        for(let sheet of candidates) {
            if(seen.has(sheet)) continue;
            seen.add(sheet);
            try {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) result.push(sheet);
            } catch(error) {}
        }
        return result;
    };
    let collectRules = (rules, output = []) => {
        for(let rule of Array.from(rules || [])) {
            output.push(rule);
            let nested = null;
            try { nested = rule.cssRules || null; } catch(error) {}
            if(nested?.length) collectRules(nested, output);
        }
        return output;
    };
    let readOutputValues = selectors => {
        let values = new Map(selectors.map(selector => [selector, ""]));
        for(let sheet of getOutputSheets()) {
            let rules = [];
            try { rules = collectRules(sheet.cssRules || []); } catch(error) {}
            for(let rule of rules) {
                if(values.has(rule?.selectorText) && rule?.style) {
                    values.set(rule.selectorText, rule.style.getPropertyValue("color").trim());
                }
            }
        }
        return values;
    };
    let containsAlias = value =>
        typeof value === "string" &&
        /--ldm-[a-z0-9]+(?:-nc)?-v[1-9][0-9]*/i.test(value);
    let median = values => {
        let sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
        if(!sorted.length) return null;
        let middle = Math.floor(sorted.length / 2);
        return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    };
    let buildScenarioFixture = scenario => {
        let style = document.createElement("style");
        let container = document.createElement("div");
        let declarations = [];
        let rules = [];
        let selectors = [];
        let branchNames = [];
        let altName = "--co479-" + suffix + "-" + scenario.name + "-branch-alt";
        let prefix = "--co479-" + suffix + "-" + scenario.name;
        if(scenario.topology === "shared") {
            for(let depth = 0; depth <= scenario.chainDepth; depth++) {
                let name = prefix + "-shared-" + depth;
                let value = depth === 0
                    ? "31 63 95"
                    : "var(" + prefix + "-shared-" + (depth - 1) + ")";
                declarations.push(name + ": " + value + ";");
            }
        }
        for(let index = 0; index < scenario.consumers; index++) {
            let branchName = prefix + "-branch-" + index;
            branchNames.push(branchName);
            let dependencyName = scenario.topology === "shared"
                ? prefix + "-shared-" + scenario.chainDepth
                : prefix + "-private-" + index + "-" + scenario.chainDepth;
            if(scenario.topology === "disjoint") {
                for(let depth = 0; depth <= scenario.chainDepth; depth++) {
                    let name = prefix + "-private-" + index + "-" + depth;
                    let value = depth === 0
                        ? "31 63 95"
                        : "var(" + prefix + "-private-" + index + "-" + (depth - 1) + ")";
                    declarations.push(name + ": " + value + ";");
                }
            }
            declarations.push(branchName + ": rgb(var(" + dependencyName + "));");
            let selector = ".co479-" + suffix + "-" + scenario.name + "-consumer-" + index;
            selectors.push(selector);
            rules.push(selector + " { color: var(" + branchName + "); }");
            let element = document.createElement("div");
            element.className = selector.slice(1);
            element.textContent = scenario.name + " consumer " + index;
            container.append(element);
        }
        if(scenario.topology === "shared") {
            declarations.push(altName + ": rgb(var(" + prefix + "-shared-" + scenario.chainDepth + "));");
        } else {
            for(let depth = 0; depth <= scenario.chainDepth; depth++) {
                let name = prefix + "-private-alt-" + depth;
                let value = depth === 0
                    ? "31 63 95"
                    : "var(" + prefix + "-private-alt-" + (depth - 1) + ")";
                declarations.push(name + ": " + value + ";");
            }
            declarations.push(altName + ": rgb(var(" + prefix + "-private-alt-" + scenario.chainDepth + "));");
        }
        let targetRuleIndex = 0;
        let targetBranchName = branchNames[0];
        rules[targetRuleIndex] = selectors[0] + " { color: var(" + targetBranchName + "); }";
        style.id = "co479-perf-" + suffix + "-" + scenario.name;
        style.textContent = ":root { " + declarations.join(" ") + " }\n" + rules.join("\n");
        container.id = "co479-fixture-" + suffix + "-" + scenario.name;
        document.head.append(style);
        document.body.append(container);
        let targetRule = Array.from(style.sheet?.cssRules || [])
            .find(rule => rule?.selectorText === selectors[0]) || null;
        return {
            style,
            container,
            selectors,
            targetRule,
            targetBranchName,
            altName,
            chainDepth: scenario.chainDepth,
            consumers: scenario.consumers
        };
    };
    let runScenario = async scenario => {
        let result = {
            name: scenario.name,
            topology: scenario.topology,
            consumers: scenario.consumers,
            chainDepth: scenario.chainDepth,
            warmupRounds: report.method.warmupRounds,
            measuredRounds: report.method.measuredRounds,
            samples: [],
            validSampleCount: 0,
            outputIntegrity: false,
            pass: false,
            error: null
        };
        let fixture = null;
        try {
            fixture = buildScenarioFixture(scenario);
            probeState.fixtures.push(fixture);
            if(!fixture.style.sheet || !fixture.targetRule ||
                fixture.style.sheet.cssRules.length !== scenario.consumers + 1) {
                throw new Error("Fixture stylesheet did not create the expected root and consumer rules.");
            }
            let settled = await waitUntilStable(() => {
                let output = readOutputValues(fixture.selectors);
                if(!fixture.selectors.every(selector => containsAlias(output.get(selector)))) return null;
                return {
                    signature: fixture.selectors.map(selector => output.get(selector)).join("|"),
                    output
                };
            }, 3000, 220);
            if(!settled) throw new Error("Initial Alias Output did not settle for " + scenario.name + ".");

            let expectedReuseMinimum = scenario.consumers - 1;
            let altTurn = false;
            let sampleCount = report.method.warmupRounds + report.method.measuredRounds;
            for(let index = 0; index < sampleCount; index++) {
                let previousEvent = getLatestMutationEvent();
                altTurn = !altTurn;
                let nextName = altTurn ? fixture.altName : fixture.targetBranchName;
                fixture.targetRule.style.setProperty("color", "var(" + nextName + ")");
                let event = await waitUntil(() => {
                    let current = getLatestMutationEvent();
                    if(!current || current === previousEvent) return null;
                    let refresh = current.aliasRefresh;
                    if(!refresh || refresh.skipped === true) return null;
                    if(!Number.isFinite(refresh.dependencyClosureReusedCount) ||
                        !Number.isFinite(refresh.dependencyClosureRecomputedCount)) return null;
                    return current;
                }, 3000);
                if(!event) throw new Error("No completed Alias Mutation Profile was recorded for " + scenario.name + " sample " + index + ".");

                let refresh = event.aliasRefresh;
                let timings = refresh.aliasPhaseTimings || {};
                let colorDependencyMs = timings["root-alias-color-dependency"];
                let nonColorDependencyMs = timings["root-alias-non-color-dependency"];
                let sample = {
                    round: index + 1,
                    kind: index < report.method.warmupRounds ? "warmup" : "measured",
                    batchId: event.batchId ?? null,
                    timestamp: event.timestamp ?? null,
                    refreshOk: refresh.ok === true,
                    reuseEnabled: refresh.dependencyClosureReuseEnabled === true,
                    refreshTargetCount: refresh.dependencyClosureRefreshTargetCount ?? null,
                    reusedCount: refresh.dependencyClosureReusedCount,
                    recomputedCount: refresh.dependencyClosureRecomputedCount,
                    expectedFixtureReuseMinimum: expectedReuseMinimum,
                    fixtureDefinitionRefVisitEstimateMinimum:
                        expectedReuseMinimum * (scenario.chainDepth + 2),
                    colorDependencyMs: Number.isFinite(colorDependencyMs) ? colorDependencyMs : null,
                    nonColorDependencyMs: Number.isFinite(nonColorDependencyMs) ? nonColorDependencyMs : null,
                    dependencyClosureProfile: refresh.dependencyClosureProfile || null
                };
                sample.valid = sample.refreshOk &&
                    sample.reuseEnabled &&
                    sample.refreshTargetCount === 1 &&
                    sample.reusedCount >= expectedReuseMinimum &&
                    Number.isFinite(sample.colorDependencyMs);
                result.samples.push(sample);
                if(!sample.valid) throw new Error(
                    "Mutation did not produce the expected reuse shape for " + scenario.name +
                    ": " + JSON.stringify({
                        refreshTargetCount: sample.refreshTargetCount,
                        reusedCount: sample.reusedCount,
                        expectedReuseMinimum,
                        reuseEnabled: sample.reuseEnabled,
                        refreshOk: sample.refreshOk
                    })
                );
            }

            let measured = result.samples.filter(item => item.kind === "measured" && item.valid);
            result.validSampleCount = measured.length;
            result.summary = {
                colorDependencyMedianMs: median(measured.map(item => item.colorDependencyMs)),
                nonColorDependencyMedianMs: median(measured.map(item => item.nonColorDependencyMs)),
                combinedDependencyMedianMs: median(measured
                    .map(item => item.colorDependencyMs + (item.nonColorDependencyMs || 0))),
                reusedCountMedian: median(measured.map(item => item.reusedCount)),
                recomputedCountMedian: median(measured.map(item => item.recomputedCount)),
                refreshTargetCountMedian: median(measured.map(item => item.refreshTargetCount)),
                fixtureDefinitionRefVisitEstimateMinimum:
                    expectedReuseMinimum * (scenario.chainDepth + 2)
            };
            let finalOutput = readOutputValues(fixture.selectors);
            result.outputIntegrity = fixture.selectors.every(selector =>
                containsAlias(finalOutput.get(selector))
            );
            result.pass = result.validSampleCount === report.method.measuredRounds &&
                result.outputIntegrity;
        } catch(error) {
            result.error = String(error?.stack || error);
        } finally {
            if(fixture) {
                fixture.style.remove();
                fixture.container.remove();
                await waitUntil(() => fixture.selectors.every(selector =>
                    !containsAlias(readOutputValues([selector]).get(selector))
                ), 3000);
            }
        }
        return result;
    };

    try {
        let requestId = "CO479-PERF-" + suffix;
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
        report.build = {
            content: contentHandshake?.buildId || null,
            main: mainHandshake?.buildId || null
        };
        if(report.build.content !== expectedBuild.content ||
            report.build.main !== expectedBuild.main) {
            report.error = "build-handshake-mismatch";
            alert(
                "[LDM CO479 PERF] Build handshake mismatch.\n" +
                "Expected Content: " + expectedBuild.content + "\n" +
                "Actual Content: " + (report.build.content || "no response") + "\n" +
                "Expected MAIN: " + expectedBuild.main + "\n" +
                "Actual MAIN: " + (report.build.main || "no response")
            );
            return finish();
        }

        let instances = globalThis.__LDM_OUTPUT_LIFECYCLE_DIAG_INSTANCES__;
        report.executionContext = Array.isArray(instances)
            ? "content-isolated-world"
            : "page-or-other-world";
        if(!Array.isArray(instances)) {
            report.error = "content-diagnostic-context-unavailable";
            alert(
                "Build handshake PASS: Content CO478R1 / MAIN MA31.\n" +
                "請在 DevTools 的 LazyDarkMode Content Script ISOLATED Console 執行 Probe。"
            );
            return finish();
        }
        diagnostic = [...instances].reverse().find(item =>
            item?.buildId === report.build.content
        );
        if(!diagnostic) {
            report.error = "content-diagnostic-instance-unavailable";
            alert("Build handshake PASS，但找不到對應的 CO478R1 Diagnostic Instance。");
            return finish();
        }
        if(!document.head || !document.body) {
            report.error = "document-head-or-body-unavailable";
            return finish();
        }

        report.stage = "benchmarking";
        for(let scenario of report.method.scenarios) {
            let result = await runScenario(scenario);
            report.scenarios.push(result);
            if(!result.pass) break;
        }
        return finish();
    } catch(error) {
        report.error = String(error?.stack || error);
        report.stage = "failed";
        probeState.status = "failed";
        probeState.cleanup();
        console.log("[LDM CO479 PERF BASELINE] RESULT", report);
        return report;
    }
})();