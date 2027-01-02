// Run in the DevTools Main World Console after loading Content CO593.
// Separate CSSStyleDeclaration method-wrapper and CSSRule.style Proxy mutation paths.
console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R6A] Probe started.");

let runProbe = async () => {
    let delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    let waitUntil = async (callback, timeout = 900) => {
        let deadline = Date.now() + Math.min(timeout, 3000);
        while(Date.now() <= deadline) {
            let result = await callback();
            if(result) return result;
            await delay(40);
        }
        return null;
    };
    let progress = (stage, detail = null) => console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R6A] Progress:", stage, detail);
    let report = {
        test: "CO593 ShadowRoot Shared Stylesheet Mutation Path Split R6A",
        stage: "build-handshake",
        pass: false,
        build: {},
        expectedBuild: {
            main: "LDM-MAIN-20261230-MA36",
            content: "LDM-CONTENT-20270102-CO593"
        },
        wrapperDiagnostic: null,
        events: {
            ruleIdentitySnapshots: [],
            sheetDirtyBatches: []
        },
        steps: [],
        checks: {},
        error: null
    };

    let requestId = "CO593-SHARED-MUTATION-R6-" + Date.now().toString(36);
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
        let message = "LDM CO593 Mutation R6A Build mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R6A] Build mismatch. Probe stopped.", report);
        alert(message);
        return;
    }
    progress("build-handshake-passed", report.build);

    let diagnosticRequestId = "CO593-R6A-WRAPPER-" + Date.now().toString(36);
    let diagnosticHandler = event => {
        if(event.target !== window || event.currentTarget !== window ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === diagnosticRequestId) report.wrapperDiagnostic = payload;
        } catch(error) {}
    };
    let onRuleIdentity = event => {
        if(event.target !== window || event.currentTarget !== window ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.channel !== "ldm-rule-map-v1" ||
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
        } catch(error) {}
    };
    let onSheetDirty = event => {
        if(event.target !== window || event.currentTarget !== window ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.channel !== "ldm-sheet-dirty-v1" ||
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
        } catch(error) {}
    };
    window.addEventListener("ldm-cssom-wrapper-diagnostic-v1-event", diagnosticHandler, true);
    window.addEventListener("ldm-rule-map-v1-event", onRuleIdentity, true);
    window.addEventListener("ldm-sheet-dirty-v1-event", onSheetDirty, true);
    window.dispatchEvent(new CustomEvent("ldm-cssom-wrapper-diagnostic-v1-query-event", {
        detail: JSON.stringify({
            channel: "ldm-cssom-wrapper-diagnostic-v1",
            protocol: 1,
            type: "snapshot-request",
            requestId: diagnosticRequestId
        }),
        bubbles: false,
        composed: false
    }));
    let wrapperDiagnosticReady = await waitUntil(() => report.wrapperDiagnostic, 800);
    progress(wrapperDiagnosticReady ? "wrapper-diagnostic-received" : "wrapper-diagnostic-timeout", {
        available: !!report.wrapperDiagnostic
    });

    let suffix = Date.now().toString(36);
    let className = "ldm-co593-mutation-r6-" + suffix;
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
    let cleanup = () => {
        window.removeEventListener("ldm-cssom-wrapper-diagnostic-v1-event", diagnosticHandler, true);
        window.removeEventListener("ldm-rule-map-v1-event", onRuleIdentity, true);
        window.removeEventListener("ldm-sheet-dirty-v1-event", onSheetDirty, true);
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };

    try {
        hostA.setAttribute("data-ldm-co593-mutation-r6", "a");
        hostB.setAttribute("data-ldm-co593-mutation-r6", "b");
        progress("before-host-append");
        (document.body || document.documentElement).append(hostA, hostB);
        progress("after-host-append");
        rootA = hostA.attachShadow({mode:"open"});
        rootB = hostB.attachShadow({mode:"open"});
        progress("after-shadowroot-attach");
        sourceSheet = new CSSStyleSheet();
        sourceSheet.replaceSync("." + className + " { color: rgb(240 20 40); background-color: rgb(230 40 60); }");
        rootA.append(nodeA);
        rootB.append(nodeB);
        rootA.adoptedStyleSheets = [sourceSheet];
        progress("after-root-a-adoption");
        rootB.adoptedStyleSheets = [sourceSheet];
        progress("after-root-b-adoption");
        globalThis.__LDM_CO593_SHADOWROOT_SHARED_STYLESHEET_MUTATION_R6__ = {
            report, cleanup, hostA, hostB, rootA, rootB, sourceSheet, nodeA, nodeB
        };

        let ready = await waitUntil(() => {
            let outputA = getMarkerSheets(rootA);
            let outputB = getMarkerSheets(rootB);
            if(outputA.length === 1 && outputB.length === 1 &&
                outputA[0].sheet === outputB[0].sheet) return {outputA, outputB};
            return null;
        }, 3000);
        progress(ready ? "shared-output-ready" : "shared-output-timeout", {
            markerSheetCountA: getMarkerSheets(rootA).length,
            markerSheetCountB: getMarkerSheets(rootB).length
        });
        if(!ready) {
            report.stage = "output-not-ready";
            report.error = "The two ShadowRoots did not receive one shared Output Sheet within 3 seconds.";
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R6A] Final report JSON.", JSON.stringify(report));
            return;
        }

        sharedOutputSheet = ready.outputA[0].sheet;
        let sourceRule = sourceSheet.cssRules[0];
        let sourceStyle = sourceRule.style;
        let outputRule = findTargetRule(sharedOutputSheet);
        let initialSourceColor = sourceStyle.getPropertyValue("color");
        let initialOutputColor = outputRule?.style?.getPropertyValue("color") || "";
        let initialComputedA = getComputedStyle(nodeA).color;
        let initialComputedB = getComputedStyle(nodeB).color;
        let rafCount = 0;
        requestAnimationFrame(() => rafCount++);
        await delay(120);
        progress("fixture-snapshot-ready", {requestAnimationFrameCallbacks: rafCount});
        report.fixture = {
            className,
            outputMarker: ready.outputA[0].marker,
            sourceParentStyleSheetIsSource: sourceRule.parentStyleSheet === sourceSheet,
            sourceSheetOwnerRuleIsNull: sourceSheet.ownerRule === null,
            sourceAdoptedByBothRoots: rootA.adoptedStyleSheets.includes(sourceSheet) &&
                rootB.adoptedStyleSheets.includes(sourceSheet),
            sourceRuleIsCSSStyleRule: typeof CSSStyleRule === "function" && sourceRule instanceof CSSStyleRule,
            sourceStyleIsCSSStyleDeclaration: typeof CSSStyleDeclaration === "function" &&
                sourceStyle instanceof CSSStyleDeclaration,
            sourceStylePrototypeName: Object.getPrototypeOf(sourceStyle)?.constructor?.name || null,
            repeatedStyleReadIsSameObject: sourceRule.style === sourceStyle,
            initialSourceColor,
            initialOutputColor,
            initialComputedA,
            initialComputedB,
            requestAnimationFrameCallbacks: rafCount
        };
        report.checks = {
            sharedOutputInitiallyShared: ready.outputA[0].sheet === ready.outputB[0].sheet,
            sourceRuleParentIsExpectedSheet: report.fixture.sourceParentStyleSheetIsSource &&
                report.fixture.sourceSheetOwnerRuleIsNull,
            sourceAdoptedByBothRoots: report.fixture.sourceAdoptedByBothRoots,
            outputRuleAvailable: !!outputRule,
            wrapperDiagnosticAvailable: !!report.wrapperDiagnostic,
            mainWorldInitialized: report.wrapperDiagnostic?.mainWorldInitialized === true,
            mainWorldEnabled: report.wrapperDiagnostic?.mainWorldEnabled === true,
            cssRuleStyleProxyInstalled: report.wrapperDiagnostic?.installResult?.stylePrototypes?.CSSStyleRule === true,
            declarationSetPropertyWrapperInstalled:
                report.wrapperDiagnostic?.installResult?.declarationMethods?.setProperty === true,
            diagnosticSetPropertyHasOwnerLookup:
                report.wrapperDiagnostic?.current?.setProperty?.hasDeclarationOwnerLookup === true,
            animationFrameRuns: rafCount > 0
        };
        if(!report.checks.sharedOutputInitiallyShared ||
            !report.checks.sourceRuleParentIsExpectedSheet ||
            !report.checks.sourceAdoptedByBothRoots ||
            !report.checks.outputRuleAvailable) {
            report.stage = "precondition-failed";
            report.error = "Shared Output or Source Rule precondition failed.";
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R6A] Final report JSON.", JSON.stringify(report));
            return;
        }

        await delay(180);
        report.events.ruleIdentitySnapshots = [];
        report.events.sheetDirtyBatches = [];

        let runMutationStep = async (name, mutate, expectedColor) => {
            let dirtyStart = report.events.sheetDirtyBatches.length;
            let identityStart = report.events.ruleIdentitySnapshots.length;
            let initialOutputRule = findTargetRule(sharedOutputSheet);
            let outputBefore = initialOutputRule?.style?.getPropertyValue("color") || "";
            let computedBeforeA = getComputedStyle(nodeA).color;
            let computedBeforeB = getComputedStyle(nodeB).color;
            let startedAt = Date.now();
            progress("mutation-before", {name});
            mutate();
            progress("mutation-returned", {name});
            let sourceColorAfter = sourceStyle.getPropertyValue("color");
            await waitUntil(() => report.events.sheetDirtyBatches.length > dirtyStart, 900);
            await delay(100);
            progress("mutation-step-finished", {name, dirtyBatchCount: report.events.sheetDirtyBatches.length - dirtyStart});
            let currentOutputRule = findTargetRule(sharedOutputSheet);
            let dirtyBatches = report.events.sheetDirtyBatches.slice(dirtyStart);
            let mutationEntries = dirtyBatches.flatMap(batch => batch.entries.map(entry => ({
                batchId: batch.batchId,
                sheetID: entry.sheetID,
                dirtyRevision: entry.dirtyRevision,
                identityGeneration: entry.identityGeneration,
                ruleMutations: entry.ruleMutations
            })));
            report.steps.push({
                name,
                startedAt,
                expectedColor,
                sourceColorAfter,
                sourceChanged: sourceColorAfter === expectedColor,
                identitySnapshotsDuringStep: report.events.ruleIdentitySnapshots.slice(identityStart),
                dirtyBatches,
                dirtyEntryCount: mutationEntries.length,
                declarationStyleMutationCount: mutationEntries.reduce((count, entry) =>
                    count + (entry.ruleMutations || []).filter(item =>
                        item.kind === "declaration" && item.field === "style"
                    ).length, 0),
                outputColorBefore: outputBefore,
                outputColorAfter: currentOutputRule?.style?.getPropertyValue("color") || "",
                outputRuleObjectPreserved: currentOutputRule === initialOutputRule,
                computedBeforeA,
                computedAfterA: getComputedStyle(nodeA).color,
                computedBeforeB,
                computedAfterB: getComputedStyle(nodeB).color,
                outputSheetIdentityPreserved: getMarkerSheets(rootA)[0]?.sheet === sharedOutputSheet &&
                    getMarkerSheets(rootB)[0]?.sheet === sharedOutputSheet
            });
        };

        await runMutationStep("CSSRule.style Proxy direct property assignment", () => {
            sourceStyle.color = "rgb(40 140 200)";
        }, "rgb(40, 140, 200)");
        await runMutationStep("CSSStyleDeclaration.setProperty method wrapper", () => {
            sourceStyle.setProperty("color", "rgb(20 180 80)");
        }, "rgb(20, 180, 80)");

        report.checks.directAssignmentSourceChanged = report.steps[0]?.sourceChanged === true;
        report.checks.directAssignmentEmittedDirtyBatch = (report.steps[0]?.dirtyEntryCount || 0) > 0;
        report.checks.directAssignmentEmittedDeclarationMutation =
            (report.steps[0]?.declarationStyleMutationCount || 0) > 0;
        report.checks.setPropertySourceChanged = report.steps[1]?.sourceChanged === true;
        report.checks.setPropertyEmittedDirtyBatch = (report.steps[1]?.dirtyEntryCount || 0) > 0;
        report.checks.setPropertyEmittedDeclarationMutation =
            (report.steps[1]?.declarationStyleMutationCount || 0) > 0;
        report.checks.sharedOutputIdentityPreserved = report.steps.every(step =>
            step.outputSheetIdentityPreserved
        );
        report.checks.animationFrameRuns = rafCount > 0;
        report.pass = report.checks.wrapperDiagnosticAvailable &&
            report.checks.mainWorldInitialized &&
            report.checks.mainWorldEnabled &&
            report.checks.cssRuleStyleProxyInstalled &&
            report.checks.declarationSetPropertyWrapperInstalled &&
            report.checks.directAssignmentSourceChanged &&
            report.checks.directAssignmentEmittedDeclarationMutation &&
            report.checks.setPropertySourceChanged &&
            report.checks.setPropertyEmittedDeclarationMutation &&
            report.checks.sharedOutputIdentityPreserved &&
            report.checks.animationFrameRuns;
        report.stage = report.pass ? "completed" : "diagnostic-completed";
        report.error = report.pass ? null :
            "Compare direct Proxy assignment and setProperty wrapper results to locate the missing mutation-capture stage.";
        cleanup();
        progress("mutation-paths-compared", {
            directAssignmentDirtyEntries: report.steps[0]?.dirtyEntryCount || 0,
            directAssignmentMutationRecords: report.steps[0]?.declarationStyleMutationCount || 0,
            setPropertyDirtyEntries: report.steps[1]?.dirtyEntryCount || 0,
            setPropertyMutationRecords: report.steps[1]?.declarationStyleMutationCount || 0,
            mainWorldEnabled: report.checks.mainWorldEnabled,
            animationFrameRuns: report.checks.animationFrameRuns,
            pass: report.pass
        });
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R6A] Final report.", report);
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R6A] Final report JSON.", JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R6A] Unhandled error.", error);
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R6A] Final report JSON.", JSON.stringify(report));
    }
};
void runProbe().catch(error => console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R6A] Fatal error.", error));