// Run once in DevTools page Main World Console with Content CO489 and MAIN MA33.
// This probe intentionally creates no ShadowRoot fixtures to isolate Document CSSOM Use-site Removal.
(async () => {
    let waitUntil = async (callback, timeout = 3000, interval = 30) => {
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
            await new Promise(resolve => setTimeout(resolve, 30));
        }
        return null;
    };
    let suffix = Date.now().toString(36);
    let expectedBuild = {
        content: "LDM-CONTENT-20261229-CO489",
        main: "LDM-MAIN-20261228-MA33"
    };
    let report = {
        test: "CO490 Document CSSOM Use-site Removal Demand Isolation",
        expectedBuild,
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        details: {},
        notes: [
            "No ShadowRoot fixture is created by this probe.",
            "This isolates Document CSSOM removal from ShadowRoot fixture initialization and Demand publication.",
            "Output Lifecycle events are bridged from Content Isolated World into this one-run Page Main World probe.",
            "This probe captures exact stale-check reasons from existing active ShadowRoots; it does not create ShadowRoot fixtures."
        ],
        error: null
    };
    let style = document.createElement("style");
    let parent = document.createElement("div");
    let target = document.createElement("div");
    let selector = ".ldm-co484-cssom-use-" + suffix;
    let variable = "--co484-cssom-" + suffix;
    let dirtyBatches = [];
    let outputLifecycleEvents = [];
    let cleaned = false;
    let outputLifecycleHandler = event => {
        if(event.target !== window || event.currentTarget !== window ||
            event.bubbles || event.composed || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.buildId === expectedBuild.content &&
                payload.event && typeof payload.event.stage === "string") {
                outputLifecycleEvents.push(payload);
                if(outputLifecycleEvents.length > 240) outputLifecycleEvents.shift();
            }
        } catch(error) {}
    };
    let dirtyBatchHandler = event => {
        if(event.target !== window || event.bubbles || event.composed ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.channel !== "ldm-sheet-dirty-v1" ||
                payload.type !== "sheet-dirty-batch") return;
            dirtyBatches.push({
                batchId: payload.batchId || payload.requestId || null,
                entries: (payload.entries || []).map(entry => ({
                    sheetID: entry.sheetID ?? null,
                    structureChanged: entry.structureChanged === true,
                    fullReplacement: entry.fullReplacement === true,
                    ruleMutations: (entry.ruleMutations || []).map(item => ({
                        kind: item.kind ?? null,
                        field: item.field ?? null,
                        propertyName: item.propertyName ?? item.property ?? item.name ?? null
                    }))
                }))
            });
        } catch(error) {}
    };
    let cleanup = () => {
        if(cleaned) return;
        cleaned = true;
        window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyBatchHandler);
        window.removeEventListener("ldm-output-lifecycle-diagnostic-v1-event", outputLifecycleHandler);
        style.remove();
        parent.remove();
    };
    let previous = globalThis.__LDM_CO490_DOCUMENT_CSSOM_REMOVAL_PROBE__;
    if(typeof previous?.cleanup === "function") previous.cleanup();
    let probeState = {
        report,
        cleanup,
        status: "running",
        startedAt: Date.now()
    };
    globalThis.__LDM_CO490_DOCUMENT_CSSOM_REMOVAL_PROBE__ = probeState;
    let finish = () => {
        let targetBatchId = report.details.afterRemoval?.dirtyBatch?.batchId || null;
        let targetEvents = targetBatchId
            ? outputLifecycleEvents.filter(item => item.event?.batchId === targetBatchId)
            : [];
        let readyEvent = targetEvents.find(item =>
            item.event.stage === "cssom-local-mutation-batch-processing-ready"
        )?.event || null;
        let appliedEvent = targetEvents.find(item =>
            item.event.stage === "alias-mapping-use-site-removal-applied"
        )?.event || null;
        let rejectedEvent = targetEvents.find(item =>
            item.event.stage === "alias-mapping-use-site-removal-rejected"
        )?.event || null;
        let documentOutputSync = targetEvents.find(item =>
            item.event.stage === "cssom-local-mutation-batch-stage-completed" &&
            item.event.batchStage === "document-output-sync"
        )?.event || null;
        let fanoutDetails = targetEvents.find(item =>
            item.event.stage === "cssom-local-mutation-batch-shadow-root-fanout-details"
        )?.event || null;
        let batchCompleted = targetEvents.find(item =>
            item.event.stage === "cssom-local-mutation-batch-processing-completed"
        )?.event || null;
        report.outputLifecycleDiagnostics = {
            bridgeEventCount: outputLifecycleEvents.length,
            bridgeBuildIds: [...new Set(outputLifecycleEvents.map(item => item.buildId))],
            instanceStartedAt: outputLifecycleEvents[0]?.instanceStartedAt ?? null,
            targetBatchId,
            targetEventCount: targetEvents.length,
            events: targetEvents.map(item => item.event)
        };
        report.shadowRootAliasRefreshDiagnostics = targetEvents
            .filter(item => item.event.stage === "cssom-local-mutation-batch-shadow-root-alias-refresh-diagnostics")
            .map(item => item.event);
        report.fastPath = {
            status: appliedEvent ? "applied" : rejectedEvent ? "rejected" : "not-observed",
            ready: readyEvent,
            applied: appliedEvent,
            rejected: rejectedEvent,
            documentOutputSync,
            batchCompleted
        };
        report.shadowRootFanout = fanoutDetails ? {
            ok: fanoutDetails.ok,
            changedSheetCount: fanoutDetails.changedSheetCount,
            directlyAffectedRootCount: fanoutDetails.directlyAffectedRootCount,
            staleMappingRootCount: fanoutDetails.staleMappingRootCount,
            targetRootCount: fanoutDetails.targetRootCount,
            demandRefreshedRootCount: fanoutDetails.demandRefreshedRootCount,
            demandSkippedRootCount: fanoutDetails.demandSkippedRootCount,
            deferredRootCount: fanoutDetails.deferredRootCount,
            failures: fanoutDetails.failures || []
        } : null;
        report.checks.outputLifecycleBridgeObserved = outputLifecycleEvents.length > 0;
        report.checks.targetBatchReadyEventObserved = !!readyEvent;
        report.checks.fastPathApplied = !!appliedEvent && !rejectedEvent;
        report.checks.documentOutputSyncCompleted = documentOutputSync?.ok === true;
        report.checks.shadowRootFanoutDetailsObserved = !!fanoutDetails;
        report.checks.shadowRootFanoutSucceeded = fanoutDetails?.ok === true;
        report.checks.shadowRootInheritedSourceRevisionsCurrent =
            fanoutDetails?.targetRootCount > 0 &&
            report.shadowRootAliasRefreshDiagnostics.length === fanoutDetails.targetRootCount &&
            report.shadowRootAliasRefreshDiagnostics.every(item =>
                item.changedInheritedSourceDiagnostics?.some(detail =>
                    detail.sheetID === 13 &&
                    detail.inherited === true &&
                    detail.mappingMutationRevision === detail.currentMutationRevision &&
                    detail.mappingDeclarationTableCommitRevision === detail.currentDeclarationTableCommitRevision
                ) === true
            );
        report.checks.batchProcessingCompleted = batchCompleted?.ok === true;
        let documentCheckKeys = Object.keys(report.checks).filter(key =>
            key !== "batchProcessingCompleted" &&
            key !== "shadowRootFanoutDetailsObserved" &&
            key !== "shadowRootFanoutSucceeded" &&
            key !== "shadowRootInheritedSourceRevisionsCurrent"
        );
        report.documentPass = documentCheckKeys.every(key => report.checks[key] === true);
        report.batchPass = report.checks.batchProcessingCompleted;
        report.pass = report.documentPass && report.batchPass &&
            report.checks.shadowRootFanoutDetailsObserved &&
            report.checks.shadowRootFanoutSucceeded &&
            report.checks.shadowRootInheritedSourceRevisionsCurrent;
        report.finishedAt = Date.now();
        report.durationMs = report.finishedAt - probeState.startedAt;
        probeState.status = report.pass ? "passed" : "failed";
        cleanup();
        console.log("[LDM CO490 DOCUMENT CSSOM REMOVAL] RESULT", report);
        console.log(report.pass
            ? "[LDM CO490 DOCUMENT CSSOM REMOVAL] ALL PASS"
            : "[LDM CO490 DOCUMENT CSSOM REMOVAL] HAS FAILURES");
        return report;
    };
    let queryBuild = async (queryEventName, responseEventName, requestId) => {
        let response = null;
        let handler = event => {
            if(event.target !== window || event.currentTarget !== window ||
                typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) response = payload;
            } catch(error) {}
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
    let getOutputSheets = () => {
        let candidates = [];
        let result = [];
        let seen = new Set();
        try {
            candidates.push(...Array.from(document.styleSheets || []));
            candidates.push(...Array.from(document.adoptedStyleSheets || []));
        } catch(error) {}
        for(let sheet of candidates) {
            if(!sheet || seen.has(sheet)) continue;
            seen.add(sheet);
            try {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) result.push(sheet);
            } catch(error) {}
        }
        return result;
    };
    let collectRules = (rules, ancestors = [], output = []) => {
        for(let rule of Array.from(rules || [])) {
            output.push({ rule, ancestors });
            let nested = null;
            try { nested = rule.cssRules || null; } catch(error) {}
            if(nested?.length) collectRules(nested, [...ancestors, rule], output);
        }
        return output;
    };
    let extractAlias = value => {
        let match = String(value || "").match(/var\(\s*(--ldm-[a-z0-9_-]+)/i);
        return match?.[1] || null;
    };
    let getUseSites = () => {
        let matches = [];
        for(let sheet of getOutputSheets()) {
            let records = [];
            try { records = collectRules(sheet.cssRules || []); } catch(error) {}
            for(let record of records) {
                if(record.rule?.selectorText !== selector || !record.rule.style) continue;
                let value = record.rule.style.getPropertyValue("color").trim();
                let alias = extractAlias(value);
                if(alias) matches.push({
                    sheet,
                    rule: record.rule,
                    value,
                    alias
                });
            }
        }
        return matches;
    };
    let getDefinitions = alias => {
        if(!alias) return [];
        let entries = [];
        for(let sheet of getOutputSheets()) {
            let records = [];
            try { records = collectRules(sheet.cssRules || []); } catch(error) {}
            for(let record of records) {
                if(!record.rule?.style) continue;
                let value = record.rule.style.getPropertyValue(alias).trim();
                if(value) entries.push({
                    owner: sheet,
                    rule: record.rule,
                    value,
                    selector: record.rule.selectorText || null,
                    cssText: record.rule.cssText || ""
                });
            }
        }
        return entries;
    };
    let definitionSignature = entries => JSON.stringify(entries.map(item => ({
        selector: item.selector,
        value: item.value,
        cssText: item.cssText
    })));
    let sameDefinitionIdentity = (previousEntries, nextEntries) => {
        if(!previousEntries?.length || !nextEntries?.length) return false;
        return previousEntries.every(previousEntry => nextEntries.some(nextEntry =>
            nextEntry.owner === previousEntry.owner &&
            nextEntry.rule === previousEntry.rule &&
            nextEntry.value === previousEntry.value
        ));
    };
    let requestGeneralProcessStyle = async () => {
        let previousTitle = style.getAttribute("title");
        style.setAttribute("title", "ldm-co484-process-style-trigger-" + suffix);
        if(previousTitle === null) style.removeAttribute("title");
        else style.setAttribute("title", previousTitle);
        await new Promise(resolve => setTimeout(resolve, 40));
        return { requested: true };
    };
    try {
        let requestId = "CO490-BUILD-" + suffix;
        let [mainResponse, contentResponse] = await Promise.all([
            queryBuild("ldm-main-build-id-query-v1-event", "ldm-main-build-id-response-v1-event", requestId),
            queryBuild("ldm-content-build-id-query-v1-event", "ldm-content-build-id-response-v1-event", requestId)
        ]);
        report.build = {
            main: mainResponse?.buildId || "(no response)",
            content: contentResponse?.buildId || "(no response)"
        };
        report.checks.buildIdsMatch = report.build.main === expectedBuild.main &&
            report.build.content === expectedBuild.content;
        if(!report.checks.buildIdsMatch) {
            report.error = "Build ID mismatch";
            alert(
                "[LDM CO490 Document CSSOM Removal] Build ID mismatch.\n" +
                "Expected Content: " + expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main + "\n" +
                "Load the matching Content CO489 and MAIN MA33 builds, refresh, then rerun."
            );
            return finish();
        }
        if(!document.head || !document.body) throw new Error("Document head or body is unavailable.");
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchHandler);
        window.addEventListener("ldm-output-lifecycle-diagnostic-v1-event", outputLifecycleHandler);
        style.id = "ldm-co484-alias-removal-source-" + suffix;
        style.textContent = [
            selector.replace("-use-", "-parent-") + " { " + variable + ": rgb(39, 77, 113); }",
            selector + " { color: var(" + variable + "); }"
        ].join("\n");
        parent.className = selector.replace("-use-", "-parent-").slice(1);
        target.className = selector.slice(1);
        target.textContent = "Document CSSOM Use-site";
        parent.append(target);
        document.head.append(style);
        document.body.append(parent);
        report.stage = "initial-output";
        let initial = await waitUntilStable(() => {
            let use = getUseSites();
            if(!use.length) return null;
            let definitions = getDefinitions(use[0].alias);
            if(!definitions.length) return null;
            return {
                signature: use[0].alias + "|" + definitionSignature(definitions),
                use: use[0],
                definitions
            };
        }, 3000, 220);
        if(!initial) throw new Error("Document CSSOM fixture did not create stable Use-site and Definition Output.");
        report.initial = {
            alias: initial.use.alias,
            useSiteValue: initial.use.value,
            definitionCount: initial.definitions.length,
            definitionSelectors: initial.definitions.map(item => item.selector)
        };
        report.stage = "remove-use-site";
        let batchStart = dirtyBatches.length;
        let sourceRule = Array.from(style.sheet?.cssRules || [])
            .find(rule => rule.selectorText === selector);
        if(!sourceRule?.style) throw new Error("Source CSSStyleRule not found.");
        sourceRule.style.removeProperty("color");
        let dirtyBatch = await waitUntil(() => dirtyBatches.slice(batchStart).find(batch =>
            batch.entries.some(entry => entry.ruleMutations.some(mutation =>
                mutation.kind === "declaration"
            ))
        ), 3000);
        let postRemoval = await waitUntilStable(() => {
            let use = getUseSites();
            let definitions = getDefinitions(initial.use.alias);
            if(use.length || !definitions.length) return null;
            return {
                signature: definitionSignature(definitions),
                definitions
            };
        }, 3000, 250);
        report.checks.dirtyBatchObserved = !!dirtyBatch;
        report.checks.singleDeclarationMutation =
            dirtyBatch?.entries.some(entry =>
                entry.ruleMutations.length === 1 &&
                entry.ruleMutations[0].kind === "declaration"
            ) === true;
        report.checks.useSiteOutputRemoved = !!postRemoval;
        report.checks.definitionOutputRetained = !!postRemoval?.definitions?.length;
        report.checks.definitionOutputIdentityRetained =
            !!postRemoval && sameDefinitionIdentity(initial.definitions, postRemoval.definitions);
        report.details.afterRemoval = {
            dirtyBatch: dirtyBatch || null,
            useSiteMatches: getUseSites().map(item => ({ value: item.value })),
            definitionRecords: getDefinitions(initial.use.alias).map(item => ({
                selector: item.selector,
                value: item.value
            })),
            definitionCountBefore: initial.definitions.length,
            definitionCountAfterRemoval: postRemoval?.definitions?.length || 0
        };
        report.stage = "general-process-style";
        let trigger = await requestGeneralProcessStyle();
        let stable = await waitUntilStable(() => {
            let definitions = getDefinitions(initial.use.alias);
            let use = getUseSites();
            if(!definitions.length || use.length) return null;
            return {
                signature: definitionSignature(definitions) + "|" + use.length,
                definitions
            };
        }, 3000, 700);
        report.generalProcessStyle = trigger;
        report.checks.definitionSurvivesGeneralProcessStyle = !!stable?.definitions?.length;
        report.checks.definitionIdentitySurvivesGeneralProcessStyle =
            !!stable && sameDefinitionIdentity(initial.definitions, stable.definitions);
        report.checks.useSiteRemainsRemoved = !!stable && getUseSites().length === 0;
        report.details.afterGeneralProcessStyle = {
            definitionCount: stable?.definitions?.length || 0,
            useSiteCount: getUseSites().length,
            definitionRecords: getDefinitions(initial.use.alias).map(item => ({
                selector: item.selector,
                value: item.value
            }))
        };
        report.stage = "completed";
    } catch(error) {
        report.error = String(error?.message || error);
        report.errorDetails = {
            name: error?.name || "Error",
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 1800) : null
        };
        report.pass = false;
    }
    return finish();
})();
