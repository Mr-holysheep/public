(async () => {
    let waitUntil = async (callback, timeout = 3000, interval = 20) => {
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
            await new Promise(resolve => setTimeout(resolve, 20));
        }
        return null;
    };
    let suffix = Date.now().toString(36);
    let runId = "CO479-" + suffix;
    let reportKey = "data-ldm-co479-perf-run";
    let expectedBuild = {
        content: "LDM-CONTENT-20261228-CO478R1",
        main: "LDM-MAIN-20261227-MA31"
    };
    let report = {
        test: "CO479 Previous Definition Metadata Reuse Performance Baseline",
        runRole: "CO478R1-before-CO479",
        runId,
        expectedBuild,
        build: { content: null, main: null },
        executionContext: "page-main-world",
        stage: "build-handshake",
        pass: false,
        error: null,
        startedAt: Date.now(),
        finishedAt: null,
        method: {
            warmupRounds: 2,
            measuredRounds: 7,
            timeoutMs: 3000,
            scenarios: [
                { name: "small-shared", consumers: 4, chainDepth: 8, topology: "shared" },
                { name: "large-shared", consumers: 32, chainDepth: 18, topology: "shared" },
                { name: "large-disjoint", consumers: 32, chainDepth: 18, topology: "disjoint" }
            ],
            mutation: "After a per-fixture Document Sheet Mapping commit, assign only consumer[0].style.color between two branch variables through the MAIN CSSRule style Proxy; all other Use-sites remain unchanged.",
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
            "Run this script in the DevTools page/top execution context so MAIN World CSSStyleDeclaration mutation wrappers are invoked.",
            "Run the companion Collector Probe in the LDM Content Script ISOLATED context at the same time; it captures the Content-only lifecycle event ring buffer before entries are evicted.",
            "This probe does not modify LazyDarkMode source code.",
            "A Use-site Alias identifier may remain stable; mutation validation instead requires a MAIN dirty-batch declaration record, changed Output stylesheet content, and changed target computed color while other consumers remain stable.",
            "Each dynamic fixture requests and awaits a Document Sheet Mapping commit before its first CSSOM mutation, ensuring MAIN has the fixture stylesheet ID.",
            "Phase timing is the enclosing Dependency Mapping duration, not an isolated timer around reuseDefinitionClosure().",
            "reuseDefinitionRefVisitEstimate is derived from fixture topology, not an internal runtime counter."
        ]
    };
    let fixtures = [];
    let dirtyBatchEvents = [];
    let dirtyBatchHandler = event => {
        if(typeof event.detail !== "string") return;
        let payload;
        try { payload = JSON.parse(event.detail); } catch(error) { return; }
        if(payload?.channel === "ldm-sheet-dirty-v1" &&
            payload.type === "sheet-dirty-batch") {
            dirtyBatchEvents.push({
                timestamp: Date.now(),
                batchId: payload.batchId || payload.requestId || null,
                entries: Array.isArray(payload.entries) ? payload.entries : []
            });
        }
    };
    let readMainMutationHookStatus = () => {
        let styleDescriptor = null;
        try { styleDescriptor = Object.getOwnPropertyDescriptor(CSSStyleRule.prototype, "style"); } catch(error) {}
        let styleGetterSource = typeof styleDescriptor?.get === "function"
            ? Function.prototype.toString.call(styleDescriptor.get)
            : "";
        let setPropertySource = typeof CSSStyleDeclaration?.prototype?.setProperty === "function"
            ? Function.prototype.toString.call(CSSStyleDeclaration.prototype.setProperty)
            : "";
        return {
            cssRuleStyleGetterWrapped: styleGetterSource.includes("getCSSRuleStyleProxy"),
            cssStyleDeclarationSetPropertyWrapped: setPropertySource.includes("declarationOwnerByObject"),
            styleGetterPreview: styleGetterSource.slice(0, 360),
            setPropertyPreview: setPropertySource.slice(0, 360)
        };
    };
    let readOutputSnapshotSignature = () => {
        let snapshots = [];
        for(let sheet of getOutputSheets()) {
            let marker = "";
            let rules = [];
            try {
                marker = sheet.cssRules?.[0]?.style?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                rules = collectRules(sheet.cssRules || []);
            } catch(error) {}
            snapshots.push(marker + "\\n" + rules.map(rule => rule.cssText || "").join("\\n"));
        }
        return snapshots.sort().join("\\n---\\n");
    };
    let readComputedColors = fixture => fixture.selectors.map(selector => {
        let element = fixture.container.querySelector(selector);
        return element ? getComputedStyle(element).color : null;
    });
    let publish = status => {
        report.stage = status;
        document.documentElement?.setAttribute(reportKey, JSON.stringify(report));
        window.dispatchEvent(new CustomEvent("ldm-co479-perf-run-v1-event", {
            detail: JSON.stringify({ runId, status, reportKey }),
            bubbles: false,
            composed: false
        }));
    };
    let cleanup = () => {
        for(let fixture of fixtures) {
            fixture.style.remove();
            fixture.container.remove();
        }
        fixtures = [];
    };
    let previousReport = document.documentElement?.getAttribute(reportKey);
    if(previousReport) {
        try {
            let previous = JSON.parse(previousReport);
            if(previous?.stage === "running") {
                report.error = "another-co479-run-is-still-active";
                report.stage = "failed";
                report.finishedAt = Date.now();
                publish("failed");
                console.log("[LDM CO479 PERF RUNNER] RESULT", report);
                return report;
            }
        } catch(error) {}
    }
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

    let requestDocumentMappingSync = async requestId => {
        let response = null;
        let handler = event => {
            if(event.target !== window || event.currentTarget !== window ||
                event.bubbles !== false || event.composed !== false ||
                typeof event.detail !== "string") return;
            let payload;
            try { payload = JSON.parse(event.detail); } catch(error) { return; }
            if(payload?.channel === "ldm-document-sheet-map-v1" &&
                payload.type === "document-map-committed" &&
                payload.requestId === requestId) response = payload;
        };
        window.addEventListener("ldm-document-sheet-map-v1-event", handler);
        window.dispatchEvent(new CustomEvent("ldm-document-sheet-map-v1-event", {
            detail: JSON.stringify({
                channel: "ldm-document-sheet-map-v1",
                protocol: 1,
                type: "document-map-start-request",
                requestId
            }),
            bubbles: false,
            composed: false
        }));
        let result = await waitUntil(() => response, 3000, 20);
        window.removeEventListener("ldm-document-sheet-map-v1-event", handler);
        return result;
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
            for(let depth = 0; depth <= scenario.chainDepth; depth++) {
                let name = prefix + "-shared-alt-" + depth;
                let value = depth === 0
                    ? "17 43 71"
                    : "var(" + prefix + "-shared-alt-" + (depth - 1) + ")";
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
        let altDependencyName = scenario.topology === "shared"
            ? prefix + "-shared-alt-" + scenario.chainDepth
            : prefix + "-private-alt-" + scenario.chainDepth;
        if(scenario.topology === "disjoint") {
            for(let depth = 0; depth <= scenario.chainDepth; depth++) {
                let name = prefix + "-private-alt-" + depth;
                let value = depth === 0
                    ? "17 43 71"
                    : "var(" + prefix + "-private-alt-" + (depth - 1) + ")";
                declarations.push(name + ": " + value + ";");
            }
        }
        declarations.push(altName + ": rgb(var(" + altDependencyName + "));");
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
            targetBranchName: branchNames[0],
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
            fixtures.push(fixture);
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

            let mappingRequestId = "CO479-MAP-" + suffix + "-" + scenario.name;
            let mappingSync = await requestDocumentMappingSync(mappingRequestId);
            result.documentMappingSync = mappingSync
                ? { ok: mappingSync.ok === true, reason: mappingSync.reason || null, snapshotRevision: mappingSync.snapshotRevision ?? null }
                : { ok: false, reason: "document-map-commit-timeout" };
            if(mappingSync?.ok !== true) {
                result.failureDiagnostics = {
                    reason: "fixture-stylesheet-main-mapping-not-committed",
                    documentMappingSync: mappingSync || null,
                    stylesheetCount: document.styleSheets.length,
                    fixtureStyleIndex: Array.from(document.styleSheets).indexOf(fixture.style.sheet),
                    fixtureStyleIsConnected: fixture.style.isConnected
                };
                throw new Error("Document Sheet Mapping did not commit for " + scenario.name + ".");
            }
            let previousTargetValue = settled.output.get(fixture.selectors[0]);
            let previousOutputSignature = readOutputSnapshotSignature();
            let previousComputedColors = readComputedColors(fixture);
            let expectedReuseMinimum = scenario.consumers - 1;
            let altTurn = false;
            let sampleCount = report.method.warmupRounds + report.method.measuredRounds;
            for(let index = 0; index < sampleCount; index++) {
                let nextName = altTurn ? fixture.targetBranchName : fixture.altName;
                altTurn = !altTurn;
                let mutationStartedAt = Date.now();
                let dirtyEventCountBefore = dirtyBatchEvents.length;
                let targetStyle = fixture.targetRule.style;
                let previousSourceCssText = targetStyle.cssText;
                let previousOutputSnapshot = previousOutputSignature;
                let previousColors = previousComputedColors;
                targetStyle.color = "var(" + nextName + ")";
                let nextSourceCssText = targetStyle.cssText;
                let dirtyEvent = await waitUntil(() =>
                    dirtyBatchEvents.length > dirtyEventCountBefore
                        ? dirtyBatchEvents[dirtyBatchEvents.length - 1]
                        : null,
                    3000,
                    20
                );
                if(previousSourceCssText === nextSourceCssText) {
                    throw new Error("Source CSSStyleDeclaration did not change for " +
                        scenario.name + " sample " + (index + 1) + ".");
                }
                let dirtyMutations = dirtyEvent?.entries?.flatMap(entry =>
                    (entry.ruleMutations || []).map(mutation => ({
                        sheetID: entry.sheetID,
                        ...mutation
                    }))
                ) || [];
                if(!dirtyEvent || !dirtyMutations.some(item =>
                    item.kind === "declaration" && item.field === "style"
                )) {
                    result.failureDiagnostics = {
                        reason: "main-world-dirty-batch-not-confirmed",
                        mainMutationHooks: report.mainMutationHooks,
                        dirtyEvent,
                        dirtyEventCountBefore,
                        dirtyEventCountAfter: dirtyBatchEvents.length,
                        source: {
                            cssTextBefore: previousSourceCssText,
                            cssTextAfter: nextSourceCssText,
                            selector: fixture.targetRule.selectorText,
                            ruleType: fixture.targetRule.type,
                            hasParentStyleSheet: !!fixture.targetRule.parentStyleSheet,
                            parentSheetMatchesFixture: fixture.targetRule.parentStyleSheet === fixture.style.sheet
                        }
                    };
                    throw new Error("MAIN World CSSStyleDeclaration mutation did not produce a tracked dirty-batch declaration event for " +
                        scenario.name + " sample " + (index + 1) + ".");
                }
                let stable = await waitUntilStable(() => {
                    let output = readOutputValues(fixture.selectors);
                    if(!fixture.selectors.every(selector => containsAlias(output.get(selector)))) return null;
                    let outputSignature = readOutputSnapshotSignature();
                    let computedColors = readComputedColors(fixture);
                    if(outputSignature === previousOutputSnapshot ||
                        computedColors[0] === previousColors[0] ||
                        computedColors.slice(1).some((value,index) => value !== previousColors[index + 1])) return null;
                    return {
                        signature: outputSignature + "\\n" + computedColors.join("|"),
                        output,
                        outputSignature,
                        computedColors
                    };
                }, 3000, 220);
                if(!stable) {
                    result.failureDiagnostics = {
                        reason: "tracked-mutation-did-not-produce-stable-output-change",
                        mainMutationHooks: report.mainMutationHooks,
                        dirtyEvent,
                        dirtyMutations,
                        source: {
                            cssTextBefore: previousSourceCssText,
                            cssTextAfter: nextSourceCssText,
                            selector: fixture.targetRule.selectorText
                        },
                        output: {
                            previousSignatureLength: previousOutputSnapshot.length,
                            currentSignatureLength: readOutputSnapshotSignature().length,
                            previousTargetAlias: previousTargetValue,
                            currentTargetAlias: readOutputValues(fixture.selectors).get(fixture.selectors[0]),
                            previousComputedColors: previousColors,
                            currentComputedColors: readComputedColors(fixture)
                        }
                    };
                    throw new Error("Tracked CSSOM mutation did not produce a stable Alias Output and computed-color update for " +
                        scenario.name + " sample " + (index + 1) + ".");
                }
                let sample = {
                    round: index + 1,
                    kind: index < report.method.warmupRounds ? "warmup" : "measured",
                    mutationStartedAt,
                    outputSettledAt: Date.now(),
                    previousTargetValue,
                    nextTargetValue: stable.output.get(fixture.selectors[0]),
                    previousSourceCssText,
                    nextSourceCssText,
                    previousComputedColor: previousColors[0],
                    nextComputedColor: stable.computedColors[0],
                    mainDirtyBatchId: dirtyEvent.batchId,
                    targetOutputChanged: stable.computedColors[0] !== previousColors[0] &&
                        stable.outputSignature !== previousOutputSnapshot,
                    expectedFixtureReuseMinimum: expectedReuseMinimum,
                    fixtureDefinitionRefVisitEstimateMinimum:
                        expectedReuseMinimum * (scenario.chainDepth + 2),
                    outputIntegrity: fixture.selectors.every(selector =>
                        containsAlias(stable.output.get(selector))
                    )
                };
                result.samples.push(sample);
                previousTargetValue = stable.output.get(fixture.selectors[0]);
                previousOutputSignature = stable.outputSignature;
                previousComputedColors = stable.computedColors;
                report.scenarios = [
                    ...report.scenarios.filter(item => item.name !== result.name),
                    result
                ];
                publish("running");
            }
            let finalOutput = readOutputValues(fixture.selectors);
            result.outputIntegrity = fixture.selectors.every(selector =>
                containsAlias(finalOutput.get(selector))
            );
            result.pass = result.samples.length === sampleCount && result.outputIntegrity;
            if(!result.pass) throw new Error("Output integrity check failed for " + scenario.name + ".");
        } catch(error) {
            result.error = String(error?.stack || error);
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
            report.finishedAt = Date.now();
            publish("failed");
            alert(
                "[LDM CO479 PERF] Build handshake mismatch.\n" +
                "Expected Content: " + expectedBuild.content + "\n" +
                "Actual Content: " + (report.build.content || "no response") + "\n" +
                "Expected MAIN: " + expectedBuild.main + "\n" +
                "Actual MAIN: " + (report.build.main || "no response")
            );
            console.log("[LDM CO479 PERF RUNNER] RESULT", report);
            return report;
        }
        if(!document.head || !document.body || !document.documentElement) {
            throw new Error("Document head, body or documentElement is unavailable.");
        }
        report.mainMutationHooks = readMainMutationHookStatus();
        if(!report.mainMutationHooks.cssRuleStyleGetterWrapped ||
            !report.mainMutationHooks.cssStyleDeclarationSetPropertyWrapped) {
            report.error = "main-world-css-rule-mutation-hooks-not-installed";
            report.finishedAt = Date.now();
            publish("failed");
            alert("[LDM CO479 PERF] MAIN CSSRule mutation hooks are not installed.\\n" +
                JSON.stringify(report.mainMutationHooks, null, 2));
            console.log("[LDM CO479 PERF RUNNER] RESULT", report);
            return report;
        }
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchHandler);
        publish("running");
        for(let scenario of report.method.scenarios) {
            let result = await runScenario(scenario);
            if(!report.scenarios.some(item => item.name === scenario.name)) {
                report.scenarios.push(result);
            }
            if(!result.pass) throw new Error(result.error || "Scenario failed: " + scenario.name);
        }
        report.finishedAt = Date.now();
        report.pass = report.scenarios.length === report.method.scenarios.length &&
            report.scenarios.every(item => item.pass === true);
        publish(report.pass ? "completed" : "failed");
        cleanup();
        window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyBatchHandler);
        report.cleanupCompleted = true;
        document.documentElement?.setAttribute(reportKey, JSON.stringify(report));
        console.log("[LDM CO479 PERF RUNNER] RESULT", report);
        return report;
    } catch(error) {
        report.error = String(error?.stack || error);
        report.finishedAt = Date.now();
        report.pass = false;
        publish("failed");
        cleanup();
        window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyBatchHandler);
        report.cleanupCompleted = true;
        document.documentElement?.setAttribute(reportKey, JSON.stringify(report));
        console.log("[LDM CO479 PERF RUNNER] RESULT", report);
        return report;
    }
})();