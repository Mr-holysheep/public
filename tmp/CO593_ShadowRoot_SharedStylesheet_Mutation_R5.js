// Run in the DevTools Main World Console after loading Content CO593.
// Capture MAINWORLD's public CSSOM dirty-batch and Rule Identity bridge events.
console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Probe started.");

(async () => {
    let delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    let waitUntil = async (callback, timeout = 2800) => {
        let deadline = Date.now() + Math.min(timeout, 3000);
        while(Date.now() <= deadline) {
            let result = await callback();
            if(result) return result;
            await delay(40);
        }
        return null;
    };
    let progress = (stage, detail = null) => console.info("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Progress:", stage, detail);
    let report = {
        test: "CO593 ShadowRoot Shared Stylesheet Mutation Bridge Capture R5",
        stage: "build-handshake",
        pass: false,
        build: {},
        expectedBuild: {
            main: "LDM-MAIN-20261230-MA36",
            content: "LDM-CONTENT-20270102-CO593"
        },
        events: {
            ruleIdentitySnapshots: [],
            sheetDirtyBatches: []
        },
        checks: {},
        error: null
    };

    let requestId = "CO593-SHARED-MUTATION-R5-" + Date.now().toString(36);
    let mainBuild = null;
    let contentBuild = null;
    let mainHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) mainBuild = payload;
        } catch(error) {}
    };
    let contentHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) contentBuild = payload;
        } catch(error) {}
    };
    window.addEventListener("ldm-main-build-id-response-v1-event", mainHandler);
    window.addEventListener("ldm-content-build-id-response-v1-event", contentHandler);
    window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event", {
        detail: requestId,
        bubbles: false,
        composed: false
    }));
    window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
        detail: requestId,
        bubbles: false,
        composed: false
    }));
    let handshake = await waitUntil(() => mainBuild && contentBuild, 1500);
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentHandler);
    report.build = {
        main: mainBuild?.buildId || null,
        content: contentBuild?.buildId || null
    };
    if(!handshake ||
        report.build.main !== report.expectedBuild.main ||
        report.build.content !== report.expectedBuild.content) {
        let message = "LDM CO593 Mutation R5 Build mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Build mismatch. Probe stopped.", report);
        alert(message);
        return;
    }
    progress("build-handshake-passed", report.build);

    let suffix = Date.now().toString(36);
    let className = "ldm-co593-mutation-r5-" + suffix;
    let hostA = document.createElement("div");
    let hostB = document.createElement("div");
    let rootA = null;
    let rootB = null;
    let sourceSheet = null;
    let sharedOutputSheet = null;
    let nodeA = document.createElement("div");
    let nodeB = document.createElement("div");
    nodeA.className = className;
    nodeB.className = className;
    let getMarkerSheets = root => {
        let result = [];
        try {
            for(let sheet of root.adoptedStyleSheets || []) {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) result.push({sheet, marker});
            }
        } catch(error) {}
        return result;
    };
    let findTargetRule = sheet => {
        let found = null;
        let visit = rules => {
            for(let rule of rules || []) {
                if(!found && typeof rule.selectorText === "string" &&
                    rule.selectorText.includes("." + className) &&
                    rule.style?.getPropertyValue("color")) found = rule;
                if(rule.cssRules) visit(rule.cssRules);
            }
        };
        try { visit(sheet?.cssRules); } catch(error) {}
        return found;
    };
    let parseEvent = event => {
        if(event.target !== window ||
            event.currentTarget !== window ||
            typeof event.detail !== "string") return null;
        try { return JSON.parse(event.detail); } catch(error) { return null; }
    };
    let onRuleIdentity = event => {
        let payload = parseEvent(event);
        if(payload?.channel !== "ldm-rule-map-v1" ||
            payload.type !== "rule-identity-snapshot") return;
        report.events.ruleIdentitySnapshots.push({
            sheetID: payload.sheetID,
            generation: payload.generation,
            snapshotComplete: payload.snapshotComplete,
            ruleCount: Array.isArray(payload.rules) ? payload.rules.length : null,
            rules: Array.isArray(payload.rules) ? payload.rules.map(rule => ({
                ruleID: rule.ruleID,
                ruleIndex: rule.ruleIndex,
                rulePath: rule.rulePath,
                ownerIndex: rule.ownerIndex,
                parentWorldID: rule.parentWorldID
            })) : null
        });
    };
    let onSheetDirty = event => {
        let payload = parseEvent(event);
        if(payload?.channel !== "ldm-sheet-dirty-v1" ||
            payload.type !== "sheet-dirty-batch" ||
            !Array.isArray(payload.entries)) return;
        report.events.sheetDirtyBatches.push({
            requestId: payload.requestId,
            batchId: payload.batchId,
            entries: payload.entries.map(entry => ({
                sheetID: entry.sheetID,
                dirtyRevision: entry.dirtyRevision,
                identityGeneration: entry.identityGeneration,
                structureChanged: entry.structureChanged,
                fullReplacement: entry.fullReplacement,
                ruleMutations: entry.ruleMutations
            }))
        });
    };
    let cleanup = () => {
        window.removeEventListener("ldm-rule-map-v1-event", onRuleIdentity, true);
        window.removeEventListener("ldm-sheet-dirty-v1-event", onSheetDirty, true);
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };

    window.addEventListener("ldm-rule-map-v1-event", onRuleIdentity, true);
    window.addEventListener("ldm-sheet-dirty-v1-event", onSheetDirty, true);

    try {
        hostA.setAttribute("data-ldm-co593-mutation-r5", "a");
        hostB.setAttribute("data-ldm-co593-mutation-r5", "b");
        (document.body || document.documentElement).append(hostA, hostB);
        rootA = hostA.attachShadow({mode:"open"});
        rootB = hostB.attachShadow({mode:"open"});
        sourceSheet = new CSSStyleSheet();
        sourceSheet.replaceSync("." + className + " { color: rgb(240 20 40); background-color: rgb(230 40 60); }");
        rootA.append(nodeA);
        rootB.append(nodeB);
        rootA.adoptedStyleSheets = [sourceSheet];
        rootB.adoptedStyleSheets = [sourceSheet];
        globalThis.__LDM_CO593_SHADOWROOT_SHARED_STYLESHEET_MUTATION_R5__ = {
            report, cleanup, hostA, hostB, rootA, rootB, sourceSheet, nodeA, nodeB
        };

        let ready = await waitUntil(() => {
            let outputA = getMarkerSheets(rootA);
            let outputB = getMarkerSheets(rootB);
            if(outputA.length === 1 && outputB.length === 1 &&
                outputA[0].sheet === outputB[0].sheet) return {outputA, outputB};
            return null;
        }, 3000);
        if(!ready) {
            report.stage = "output-not-ready";
            report.error = "The two ShadowRoots did not receive one shared Output Sheet within 3 seconds.";
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Final report.", report);
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Final report JSON.", JSON.stringify(report));
            return;
        }

        sharedOutputSheet = ready.outputA[0].sheet;
        let sourceRule = sourceSheet.cssRules[0];
        let outputRule = findTargetRule(sharedOutputSheet);
        let initialSourceColor = sourceRule.style.getPropertyValue("color");
        let initialOutputColor = outputRule?.style?.getPropertyValue("color") || "";
        let initialComputedA = getComputedStyle(nodeA).color;
        let initialComputedB = getComputedStyle(nodeB).color;
        report.fixture = {
            className,
            outputMarker: ready.outputA[0].marker,
            sourceParentStyleSheetIsSource: sourceRule.parentStyleSheet === sourceSheet,
            sourceSheetOwnerRuleIsNull: sourceSheet.ownerRule === null,
            sourceAdoptedByBothRoots: rootA.adoptedStyleSheets.includes(sourceSheet) &&
                rootB.adoptedStyleSheets.includes(sourceSheet),
            initialSourceColor,
            initialOutputColor,
            initialComputedA,
            initialComputedB
        };
        report.checks.sharedOutputInitiallyShared =
            ready.outputA[0].sheet === ready.outputB[0].sheet;
        report.checks.sourceRuleParentIsExpectedSheet =
            report.fixture.sourceParentStyleSheetIsSource &&
            report.fixture.sourceSheetOwnerRuleIsNull;
        report.checks.sourceAdoptedByBothRoots = report.fixture.sourceAdoptedByBothRoots;
        report.checks.outputRuleAvailable = !!outputRule;

        if(!report.checks.sharedOutputInitiallyShared ||
            !report.checks.sourceRuleParentIsExpectedSheet ||
            !outputRule) {
            report.stage = "precondition-failed";
            report.error = "Shared Output or Source Rule precondition failed.";
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Final report.", report);
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Final report JSON.", JSON.stringify(report));
            return;
        }

        let startedAt = Date.now();
        sourceRule.style.setProperty("color", "rgb(20 180 80)");
        let sourceColorAfter = sourceRule.style.getPropertyValue("color");
        await waitUntil(() => report.events.sheetDirtyBatches.length > 0, 2800);
        await delay(120);

        let outputA = getMarkerSheets(rootA);
        let outputB = getMarkerSheets(rootB);
        let outputColorAfter = outputRule.style.getPropertyValue("color");
        let computedA = getComputedStyle(nodeA).color;
        let computedB = getComputedStyle(nodeB).color;
        let relevantDirtyEntries = report.events.sheetDirtyBatches.flatMap(batch =>
            batch.entries.map(entry => ({batchId: batch.batchId, ...entry}))
        );
        let dirtyEntriesWithRuleMutations = relevantDirtyEntries.filter(entry =>
            Array.isArray(entry.ruleMutations) && entry.ruleMutations.length > 0
        );
        let targetSheetID = dirtyEntriesWithRuleMutations[0]?.sheetID ??
            relevantDirtyEntries[0]?.sheetID ?? null;
        report.mutation = {
            startedAt,
            operation: "CSSStyleDeclaration.setProperty",
            initialSourceColor,
            sourceColorAfter,
            sourceChanged: sourceColorAfter !== initialSourceColor,
            initialOutputColor,
            outputColorAfter,
            outputRuleObjectPreserved: findTargetRule(sharedOutputSheet) === outputRule,
            computedColorA: computedA,
            computedColorB: computedB,
            outputSheetIdentityPreserved: outputA[0]?.sheet === sharedOutputSheet &&
                outputB[0]?.sheet === sharedOutputSheet,
            outputDisabled: sharedOutputSheet.disabled
        };
        report.eventSummary = {
            ruleIdentitySnapshotCount: report.events.ruleIdentitySnapshots.length,
            sheetDirtyBatchCount: report.events.sheetDirtyBatches.length,
            dirtyEntryCount: relevantDirtyEntries.length,
            dirtyEntriesWithRuleMutations: dirtyEntriesWithRuleMutations.length,
            targetSheetID,
            relevantDirtyEntries,
            identitySnapshotsForTargetSheet: report.events.ruleIdentitySnapshots.filter(item =>
                item.sheetID === targetSheetID
            )
        };
        report.checks.sourceChanged = sourceColorAfter !== initialSourceColor;
        report.checks.mainWorldEmittedDirtyBatch = report.events.sheetDirtyBatches.length > 0;
        report.checks.mainWorldEmittedRuleMutation =
            dirtyEntriesWithRuleMutations.some(entry =>
                entry.ruleMutations.some(mutation =>
                    mutation.kind === "declaration" && mutation.field === "style"
                )
            );
        report.checks.sharedOutputIdentityPreserved = report.mutation.outputSheetIdentityPreserved;
        report.checks.outputUpdated = outputColorAfter !== initialOutputColor;
        report.checks.bothRootsUpdated =
            computedA !== initialComputedA &&
            computedB !== initialComputedB &&
            computedA === computedB;
        report.checks.outputRemainsEnabled = sharedOutputSheet.disabled !== true;
        report.pass = report.checks.sourceChanged &&
            report.checks.mainWorldEmittedDirtyBatch &&
            report.checks.mainWorldEmittedRuleMutation &&
            report.checks.sharedOutputIdentityPreserved &&
            report.checks.outputUpdated &&
            report.checks.bothRootsUpdated &&
            report.checks.outputRemainsEnabled;
        report.stage = report.pass ? "completed" : "diagnostic-completed";
        report.error = report.pass ? null :
            "Inspect captured MAINWORLD dirty-batch payloads to determine whether the mutation record was emitted.";
        cleanup();
        progress("bridge-events-captured", {
            dirtyBatchCount: report.events.sheetDirtyBatches.length,
            identitySnapshotCount: report.events.ruleIdentitySnapshots.length,
            dirtyEntriesWithRuleMutations: dirtyEntriesWithRuleMutations.length,
            pass: report.pass
        });
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Final report.", report);
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Final report JSON.", JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Unhandled error.", error);
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Final report JSON.", JSON.stringify(report));
    }
})().catch(error => console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R5] Fatal error.", error));
