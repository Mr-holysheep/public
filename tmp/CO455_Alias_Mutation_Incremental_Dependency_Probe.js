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
    let waitUntilStable = async (callback, timeout = 3000, quietMs = 250) => {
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
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let suffix = Date.now().toString(36);
    let selectors = [
        ".ldm-co458-target-mutated",
        ".ldm-co458-target-stable-1",
        ".ldm-co458-target-stable-2",
        ".ldm-co458-target-stable-3"
    ];
    let report = {
        test: "CO461 Alias Mutation Deferred Root Completion",
        expectedBuild: {
            content: "LDM-CONTENT-20261228-CO461",
            main: "LDM-MAIN-20261227-MA31"
        },
        build: { content: null, main: null },
        startedAt: Date.now(),
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let styleElement = document.createElement("style");
    let targetElements = selectors.map((selector,index) => {
        let element = document.createElement("div");
        element.className = selector.slice(1);
        element.textContent = "CO461 Alias Mutation target " + (index + 1);
        element.style.cssText = "display:block; position:fixed; left:-10000px; top:0;";
        return element;
    });
    let cleanup = () => {
        styleElement.remove();
        for(let element of targetElements) element.remove();
    };
    let prior = globalThis.__LDM_CO461_ALIAS_MUTATION_INCREMENTAL_PROBE__;
    if(typeof prior?.cleanup === "function") prior.cleanup();
    globalThis.__LDM_CO461_ALIAS_MUTATION_INCREMENTAL_PROBE__ = { report, cleanup };
    let finish = async () => {
        let getDiagnosticResponse = () => {
            let diagnosticRequestId = "CO461-DIAG-" + suffix + "-" + Date.now().toString(36);
            let diagnosticResponse = null;
            let diagnosticHandler = event => {
                if(event.target !== window || typeof event.detail !== "string") return;
                try {
                    let payload = JSON.parse(event.detail);
                    if(payload.requestId === diagnosticRequestId) diagnosticResponse = payload;
                } catch(error) {}
            };
            window.addEventListener("ldm-output-lifecycle-diagnostic-response-v1-event", diagnosticHandler);
            window.dispatchEvent(new CustomEvent("ldm-output-lifecycle-diagnostic-query-v1-event", {
                detail: diagnosticRequestId,
                bubbles: false,
                composed: false
            }));
            window.removeEventListener("ldm-output-lifecycle-diagnostic-response-v1-event", diagnosticHandler);
            return diagnosticResponse;
        };
        let awaitedDiagnostics = report.checks.buildIdsMatch
            ? await waitUntil(() => {
                let payload = getDiagnosticResponse();
                if(!payload) return null;
                let batchEvents = (payload.events || []).filter(item =>
                    item.stage === "cssom-local-mutation-batch-stage-completed" &&
                    item.batchStage === "shadow-root-fanout" &&
                    item.timestamp >= report.startedAt
                );
                if(batchEvents.length < 2) return null;
                let allBatchRoots = batchEvents.flatMap(item => item.rootResults || []);
                let deferredRootKeys = new Set(allBatchRoots
                    .filter(root => root.demand?.reason === "alias-source-sheet-not-complete")
                    .map(root => root.rootKey)
                    .filter(Boolean));
                if(!deferredRootKeys.size) {
                    return allBatchRoots.every(root =>
                        root.demand?.ok === true &&
                        root.demand?.skipped !== true &&
                        root.output?.attempted === true &&
                        root.output?.ok === true
                    ) ? payload : null;
                }
                let latestBatchTimestamp = Math.max(...batchEvents.map(item => item.timestamp));
                let followups = (payload.events || []).filter(item =>
                    item.stage === "shadow-root-alias-mutation-followup-scan-completed" &&
                    item.timestamp > latestBatchTimestamp
                );
                let settledRoots = new Map();
                for(let event of followups) {
                    for(let root of event.rootResults || []) settledRoots.set(root.rootKey,root);
                }
                return [...deferredRootKeys].every(key => settledRoots.get(key)?.complete === true)
                    ? payload
                    : null;
            }, 3000, 50)
            : null;
        let diagnosticResponse = awaitedDiagnostics || getDiagnosticResponse();
        let outputDiag = globalThis.__LDM_OUTPUT_LIFECYCLE_DIAG_INSTANCES__?.at(-1);
        let diagnosticEvents = diagnosticResponse?.events || outputDiag?.events || [];
        report.finishedAt = Date.now();
        report.diagnostic = {
            source: diagnosticResponse ? "content-isolated-world-bridge" : outputDiag ? "current-world" : "unavailable",
            buildId: diagnosticResponse?.buildId || outputDiag?.buildId || null,
            eventCount: diagnosticEvents.length,
            awaitedFollowupCompletion: !!awaitedDiagnostics
        };
        report.shadowRootTargetStates = diagnosticResponse?.shadowRootTargets || [];
        report.batchDiagnostics = diagnosticEvents
            .filter(item =>
                item.stage === "cssom-local-mutation-batch-processing-completed" ||
                item.stage === "cssom-local-mutation-batch-processing-failed" ||
                item.stage === "shadow-root-alias-mutation-followup-scan-completed" ||
                item.stage?.startsWith("cssom-local-mutation-batch-stage-")
            )
            .slice(-48)
            .map(item => ({
                stage: item.stage,
                phase: item.batchStage || null,
                timestamp: item.timestamp,
                batchId: item.batchId,
                sheetIDs: item.sheetIDs || null,
                ok: item.ok,
                skipped: item.skipped,
                reason: item.reason,
                failedStage: item.failedStage,
                documentOutputMutationFailed: item.documentOutputMutationFailed,
                dependencyClosureReuseEnabled: item.dependencyClosureReuseEnabled,
                dependencyClosureRefreshTargetCount: item.dependencyClosureRefreshTargetCount,
                shadowRootRefresh: item.shadowRootRefresh || null,
                targetRootCount: item.targetRootCount ?? null,
                deferredRootCount: item.deferredRootCount ?? null,
                demandRefreshedRootCount: item.demandRefreshedRootCount ?? null,
                demandSkippedRootCount: item.demandSkippedRootCount ?? null,
                outputAttemptedRootCount: item.outputAttemptedRootCount ?? null,
                outputSucceededRootCount: item.outputSucceededRootCount ?? null,
                outputFailedRootCount: item.outputFailedRootCount ?? null,
                outputNotAttemptedRootCount: item.outputNotAttemptedRootCount ?? null,
                ruleLevelOutputRootCount: item.ruleLevelOutputRootCount ?? null,
                rebuiltOutputRootCount: item.rebuiltOutputRootCount ?? null,
                orderedRebuiltRootCount: item.orderedRebuiltRootCount ?? null,
                outputUpdatedRuleCount: item.outputUpdatedRuleCount ?? null,
                outputInsertedRuleCount: item.outputInsertedRuleCount ?? null,
                outputRemovedRuleCount: item.outputRemovedRuleCount ?? null,
                outputBuiltSheetCount: item.outputBuiltSheetCount ?? null,
                outputRemovedSheetCount: item.outputRemovedSheetCount ?? null,
                inlineUpdatedElementCount: item.inlineUpdatedElementCount ?? null,
                inlineFailureCount: item.inlineFailureCount ?? null,
                rootResults: item.rootResults || null,
                failures: item.failures || null,
                aliasRefresh: item.aliasRefresh || null,
                error: item.error || null
            }));
        report.followupScanDiagnostics = report.batchDiagnostics.filter(item =>
            item.stage === "shadow-root-alias-mutation-followup-scan-completed" &&
            item.timestamp >= report.startedAt
        );
        let fanoutResults = report.batchDiagnostics.filter(item =>
            item.phase === "shadow-root-fanout" &&
            item.stage === "cssom-local-mutation-batch-stage-completed" &&
            item.timestamp >= report.startedAt
        );
        let distinctFanoutBatchCount = new Set(fanoutResults.map(item => item.batchId)).size;
        let targetRootResults = fanoutResults.flatMap(item => item.rootResults || []);
        let deferredRootKeys = new Set(targetRootResults
            .filter(root => root.demand?.reason === "alias-source-sheet-not-complete")
            .map(root => root.rootKey)
            .filter(Boolean));
        let finalRootStates = new Map();
        for(let event of report.followupScanDiagnostics) {
            for(let root of event.rootResults || []) finalRootStates.set(root.rootKey,root);
        }
        for(let state of report.shadowRootTargetStates) finalRootStates.set(state.rootKey,state);
        let allTargetRootsComplete = targetRootResults.length > 0 &&
            targetRootResults.every(root => {
                if(root.demand?.ok === true && root.demand?.skipped !== true &&
                    root.output?.attempted === true && root.output?.ok === true) return true;
                return root.demand?.reason === "alias-source-sheet-not-complete" &&
                    finalRootStates.get(root.rootKey)?.complete === true;
            });
        let allDeferredDemandsRefreshed = allTargetRootsComplete &&
            [...deferredRootKeys].every(rootKey => {
                let state = finalRootStates.get(rootKey);
                return state?.demand?.ok === true &&
                    state?.demand?.skipped !== true &&
                    state?.demandPublished === true;
            });
        let allDeferredOutputsCurrent = allTargetRootsComplete &&
            [...deferredRootKeys].every(rootKey => {
                let state = finalRootStates.get(rootKey);
                return state?.definition?.current === true &&
                    state?.useSite?.current === true &&
                    state?.ordered?.current === true;
            });
        let followupScanCompleted = allTargetRootsComplete &&
            [...deferredRootKeys].every(rootKey => finalRootStates.get(rootKey)?.complete === true);
        report.allTargetRootResults = targetRootResults;
        report.finalDeferredRootResults = [...finalRootStates.values()];
        report.shadowRootSummary = fanoutResults.map(item => ({
            batchId: item.batchId,
            targetRootCount: item.targetRootCount,
            demandRefreshedRootCount: item.demandRefreshedRootCount,
            demandSkippedRootCount: item.demandSkippedRootCount,
            outputAttemptedRootCount: item.outputAttemptedRootCount,
            outputSucceededRootCount: item.outputSucceededRootCount,
            outputFailedRootCount: item.outputFailedRootCount,
            outputNotAttemptedRootCount: item.outputNotAttemptedRootCount,
            outputUpdatedRuleCount: item.outputUpdatedRuleCount,
            rootResults: item.rootResults,
            failures: item.failures
        }));
        report.checks.contentWorldDiagnosticsRetrieved =
            report.diagnostic.source === "content-isolated-world-bridge" &&
            report.diagnostic.buildId === report.expectedBuild.content;
        report.checks.bothShadowRootFanoutBatchesCompleted =
            distinctFanoutBatchCount >= 2 &&
            fanoutResults.length >= 2 &&
            fanoutResults.every(item => item.ok === true && item.skipped !== true);
        report.checks.allTargetRootsEventuallySettled = allTargetRootsComplete;
        report.checks.allDeferredRootDemandsRefreshed = allDeferredDemandsRefreshed;
        report.checks.allDeferredRootOutputsCurrent = allDeferredOutputsCurrent;
        report.checks.followupScanCompleted = followupScanCompleted;
        report.pass = Object.values(report.checks).every(value => value === true);
        cleanup();
        console.log("[LDM CO461 ALIAS MUTATION INCREMENTAL]", report);
        console.log(report.pass
            ? "[LDM CO461 ALIAS MUTATION INCREMENTAL] ALL PASS"
            : "[LDM CO461 ALIAS MUTATION INCREMENTAL] HAS FAILURES");
        return report;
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
    let getOutputSnapshot = () => {
        let values = [];
        let outputSheets = getOutputSheets();
        for(let i=0;i<selectors.length;i++) {
            let matches = [];
            for(let sheet of outputSheets) {
                let rules = [];
                try { rules = collectRules(sheet.cssRules || []); } catch(error) {}
                for(let rule of rules) {
                    if(rule?.selectorText !== selectors[i] || !rule.style) continue;
                    let color = rule.style.getPropertyValue("color").trim();
                    if(color) matches.push({ sheet, rule, color, cssText: rule.cssText });
                }
            }
            if(!matches.length) return null;
            values.push({
                selector: selectors[i],
                matches,
                computedColor: getComputedStyle(targetElements[i]).color
            });
        }
        let signature = JSON.stringify(values.map(item => ({
            selector:item.selector,
            colors:item.matches.map(match=>match.color),
            computedColor:item.computedColor
        })));
        return { values, signature };
    };
    try {
        if(!document.head || !document.body) throw new Error("Document head or body is unavailable.");
        let requestId = "CO461-BUILD-" + suffix;
        let mainResponse = null;
        let contentResponse = null;
        let mainHandler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) mainResponse = payload;
            } catch(error) {}
        };
        let contentHandler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) contentResponse = payload;
            } catch(error) {}
        };
        window.addEventListener("ldm-main-build-id-response-v1-event", mainHandler);
        window.addEventListener("ldm-content-build-id-response-v1-event", contentHandler);
        window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event", {
            detail: requestId, bubbles: false, composed: false
        }));
        window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
            detail: requestId, bubbles: false, composed: false
        }));
        let handshake = await waitUntil(() => mainResponse && contentResponse, 1000);
        window.removeEventListener("ldm-main-build-id-response-v1-event", mainHandler);
        window.removeEventListener("ldm-content-build-id-response-v1-event", contentHandler);
        report.build = {
            main: mainResponse?.buildId || "(no response)",
            content: contentResponse?.buildId || "(no response)"
        };
        report.checks.buildIdsMatch = !!handshake &&
            report.build.main === report.expectedBuild.main &&
            report.build.content === report.expectedBuild.content;
        if(!report.checks.buildIdsMatch) {
            report.error = "Build ID mismatch";
            alert(
                "[LDM CO461 Alias Mutation] Build ID mismatch.\n" +
                "Expected Content: " + report.expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + report.expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main + "\n" +
                "Load Content CO461 and MAIN MA31, refresh the page, then run the probe again."
            );
            return finish();
        }

        report.stage = "fixture-setup";
        styleElement.id = "ldm-co458-alias-mutation-" + suffix;
        styleElement.textContent = `
            :root {
                --co458-base: rgb(36 74 112);
                --co458-other: rgb(190 80 40);
            }
            ${selectors[0]} { color: var(--co458-base); }
            ${selectors[1]} { color: var(--co458-base); }
            ${selectors[2]} { color: var(--co458-base); }
            ${selectors[3]} { color: var(--co458-base); }
        `;
        document.head.append(styleElement);
        document.body.append(...targetElements);
        if(!styleElement.sheet || styleElement.sheet.cssRules.length !== 5 ||
            styleElement.sheet.cssRules[1]?.selectorText !== selectors[0]) {
            throw new Error("Fixture did not create the expected root and four target StyleRules.");
        }
        let mutatedRule = styleElement.sheet.cssRules[1];
        report.stage = "initial-alias-output";
        let initial = await waitUntilStable(getOutputSnapshot, 3000, 250);
        if(!initial) throw new Error("Initial Output Rules for the four target selectors did not appear and stabilize.");
        report.initial = {
            colors: initial.values.map(item => item.computedColor),
            outputRuleColors: initial.values.map(item => item.matches.map(match => match.color)),
            outputRuleCounts: initial.values.map(item => item.matches.length)
        };

        report.stage = "single-use-site-mutation";
        let initialMutatedOutputColor = initial.values[0].matches[0].color;
        let initialMutatedComputedColor = initial.values[0].computedColor;
        let stableComputedColors = initial.values.slice(1).map(item => item.computedColor);
        mutatedRule.style.setProperty("color", "var(--co458-other)");
        let updated = await waitUntilStable(() => {
            let snapshot = getOutputSnapshot();
            if(!snapshot) return null;
            let nextOutputColor = snapshot.values[0].matches[0]?.color || "";
            if(nextOutputColor === initialMutatedOutputColor) return null;
            if(snapshot.values[0].computedColor === initialMutatedComputedColor) return null;
            if(snapshot.values.slice(1).some((item,index) =>
                item.computedColor !== stableComputedColors[index]
            )) return null;
            return snapshot;
        }, 3000, 250);
        if(!updated) throw new Error("The single Use-site mutation did not update only its target Output and computed color.");

        let outputColorsNoOriginalNames = updated.values.every(item =>
            item.matches.every(match =>
                !match.color.includes("--co458-base") &&
                !match.color.includes("--co458-other")
            )
        );
        report.useSiteMutation = {
            colors: updated.values.map(item => item.computedColor),
            outputRuleColors: updated.values.map(item => item.matches.map(match => match.color)),
            outputRuleCounts: updated.values.map(item => item.matches.length),
            mutatedOutputChanged: updated.values[0].matches[0].color !== initialMutatedOutputColor,
            stableOutputUnchanged: updated.values.slice(1).every((item,index) =>
                JSON.stringify(item.matches.map(match => match.color)) ===
                JSON.stringify(initial.values[index+1].matches.map(match => match.color))
            )
        };

        report.stage = "definition-mutation";
        let beforeDefinitionMutation = updated;
        let mutatedComputedColorBeforeDefinitionChange = updated.values[0].computedColor;
        let stableComputedColorsBeforeDefinitionChange = updated.values.slice(1).map(item => item.computedColor);
        let rootRule = styleElement.sheet.cssRules[0];
        rootRule.style.setProperty("--co458-base", "rgb(20 180 60)");
        let definitionUpdated = await waitUntilStable(() => {
            let snapshot = getOutputSnapshot();
            if(!snapshot) return null;
            if(snapshot.values[0].computedColor !== mutatedComputedColorBeforeDefinitionChange) return null;
            if(snapshot.values.slice(1).some((item,index) =>
                item.computedColor === stableComputedColorsBeforeDefinitionChange[index]
            )) return null;
            return snapshot;
        }, 3000, 250);
        if(!definitionUpdated) throw new Error("The Definition mutation did not update all dependent Use-sites while preserving the independent Use-site.");
        report.definitionMutation = {
            colors: definitionUpdated.values.map(item => item.computedColor),
            outputRuleColors: definitionUpdated.values.map(item => item.matches.map(match => match.color)),
            mutatedUseSiteUnchanged:
                definitionUpdated.values[0].computedColor === mutatedComputedColorBeforeDefinitionChange,
            allBaseUseSitesChanged: definitionUpdated.values.slice(1).every((item,index) =>
                item.computedColor !== stableComputedColorsBeforeDefinitionChange[index]
            )
        };
        report.checks = {
            ...report.checks,
            initialOutputCreated: initial.values.every(item => item.matches.length > 0),
            singleUseSiteOutputChanged: report.useSiteMutation.mutatedOutputChanged,
            onlyMutatedComputedColorChanged:
                updated.values[0].computedColor !== initialMutatedComputedColor &&
                updated.values.slice(1).every((item,index) =>
                    item.computedColor === stableComputedColors[index]
                ),
            untouchedOutputRulesPreserved: report.useSiteMutation.stableOutputUnchanged,
            definitionMutationUpdatesDependentUseSites: report.definitionMutation.allBaseUseSitesChanged,
            definitionMutationPreservesIndependentUseSite: report.definitionMutation.mutatedUseSiteUnchanged,
            outputValuesUseAliasNames: outputColorsNoOriginalNames,
            allComputedColorsResolved: definitionUpdated.values.every(item =>
                typeof item.computedColor === "string" && item.computedColor.length > 0
            )
        };
        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = "completed";
    } catch(error) {
        report.error = String(error?.stack || error);
    }
    return finish();
})();
