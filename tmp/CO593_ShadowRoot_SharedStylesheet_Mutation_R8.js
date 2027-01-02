// Run in the DevTools Main World Console after loading Content CO593 and MAIN MA38.
// Verify replaceSync before adoption does not contaminate the first managed declaration mutation.
console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R8] Probe started.");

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
    let waitFrames = count => new Promise(resolve => {
        let step = remaining => {
            if(remaining <= 0) return resolve();
            requestAnimationFrame(() => step(remaining - 1));
        };
        step(count);
    });
    let progress = (stage, detail = null) => console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R8] Progress:", stage, detail);
    let report = {
        test: "CO593 ShadowRoot Pre-Adoption replaceSync Dirty Flag Isolation R8",
        stage: "build-handshake",
        pass: false,
        build: {},
        expectedBuild: {
            main: "LDM-MAIN-20270102-MA38",
            content: "LDM-CONTENT-20270102-CO593"
        },
        events: {
            ruleIdentitySnapshots: [],
            sheetDirtyBatches: []
        },
        checks: {},
        error: null
    };

    let requestId = "CO593-SHARED-MUTATION-R8-" + Date.now().toString(36);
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
        let message = "LDM CO593 Mutation R8 Build mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R8] Build mismatch. Probe stopped.", report);
        alert(message);
        return;
    }
    progress("build-handshake-passed", report.build);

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
                    rulePath: rule.rulePath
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
    window.addEventListener("ldm-rule-map-v1-event", onRuleIdentity, true);
    window.addEventListener("ldm-sheet-dirty-v1-event", onSheetDirty, true);

    let hostA = document.createElement("div");
    let hostB = document.createElement("div");
    let rootA = null;
    let rootB = null;
    let sourceSheet = new CSSStyleSheet();
    let nodeA = document.createElement("div");
    let nodeB = document.createElement("div");
    let suffix = Date.now().toString(36);
    let className = "ldm-co593-mutation-r8-" + suffix;
    nodeA.className = className;
    nodeB.className = className;
    let sharedOutputSheet = null;
    let outputRule = null;
    let getMarkerSheets = root => {
        let result = [];
        try {
            for(let sheet of root.adoptedStyleSheets || []) {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) result.push({sheet,marker});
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
        window.removeEventListener("ldm-rule-map-v1-event", onRuleIdentity, true);
        window.removeEventListener("ldm-sheet-dirty-v1-event", onSheetDirty, true);
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };

    try {
        progress("before-untracked-replaceSync");
        sourceSheet.replaceSync("." + className + " { color: rgb(240 20 40); background-color: rgb(230 40 60); }");
        progress("after-untracked-replaceSync", {
            sourceRuleCount: sourceSheet.cssRules.length,
            sourceColor: sourceSheet.cssRules[0]?.style?.getPropertyValue("color") || ""
        });
        await waitFrames(2);
        report.preAdoption = {
            dirtyBatchCount: report.events.sheetDirtyBatches.length,
            identitySnapshotCount: report.events.ruleIdentitySnapshots.length
        };
        progress("pre-adoption-frame-flush-completed", report.preAdoption);

        hostA.setAttribute("data-ldm-co593-mutation-r8","a");
        hostB.setAttribute("data-ldm-co593-mutation-r8","b");
        (document.body || document.documentElement).append(hostA,hostB);
        rootA = hostA.attachShadow({mode:"open"});
        rootB = hostB.attachShadow({mode:"open"});
        rootA.append(nodeA);
        rootB.append(nodeB);
        rootA.adoptedStyleSheets = [sourceSheet];
        rootB.adoptedStyleSheets = [sourceSheet];
        progress("source-adopted-by-both-roots");

        let ready = await waitUntil(() => {
            let outputA = getMarkerSheets(rootA);
            let outputB = getMarkerSheets(rootB);
            if(outputA.length === 1 && outputB.length === 1 &&
                outputA[0].sheet === outputB[0].sheet) return {outputA,outputB};
            return null;
        },3000);
        if(!ready) {
            report.stage = "output-not-ready";
            report.error = "Shared Output was not ready within 3 seconds.";
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R8] Final report JSON.",JSON.stringify(report));
            return;
        }

        sharedOutputSheet = ready.outputA[0].sheet;
        let sourceRule = sourceSheet.cssRules[0];
        let sourceStyle = sourceRule.style;
        outputRule = findTargetRule(sharedOutputSheet);
        if(!outputRule) throw new Error("initial-output-rule-unavailable");
        let initialOutputColor = outputRule.style.getPropertyValue("color");
        let initialComputedA = getComputedStyle(nodeA).color;
        let initialComputedB = getComputedStyle(nodeB).color;
        report.fixture = {
            className,
            outputMarker: ready.outputA[0].marker,
            sourceRuleParentIsExpectedSheet: sourceRule.parentStyleSheet === sourceSheet,
            sourceSheetAdoptedByBothRoots:
                rootA.adoptedStyleSheets.includes(sourceSheet) &&
                rootB.adoptedStyleSheets.includes(sourceSheet),
            initialSourceColor: sourceStyle.getPropertyValue("color"),
            initialOutputColor,
            initialComputedA,
            initialComputedB
        };
        progress("shared-output-ready",report.fixture);
        let dirtyStart = report.events.sheetDirtyBatches.length;
        let identityStart = report.events.ruleIdentitySnapshots.length;
        let startedAt = Date.now();
        sourceStyle.setProperty("color","rgb(20 180 80)");
        let sourceColorAfter = sourceStyle.getPropertyValue("color");
        progress("first-managed-setProperty-returned",{sourceColorAfter});
        await waitUntil(() => report.events.sheetDirtyBatches.length > dirtyStart,1200);
        await delay(160);

        let dirtyBatches = report.events.sheetDirtyBatches.slice(dirtyStart);
        let entries = dirtyBatches.flatMap(batch => batch.entries.map(entry => ({
            batchId:batch.batchId,
            ...entry
        })));
        let matchingEntry = entries.find(entry =>
            Array.isArray(entry.ruleMutations) &&
            entry.ruleMutations.some(item => item.kind === "declaration" && item.field === "style")
        ) || null;
        let outputRuleAfter = findTargetRule(sharedOutputSheet);
        let outputColorAfter = outputRuleAfter?.style?.getPropertyValue("color") || "";
        let computedAfterA = getComputedStyle(nodeA).color;
        let computedAfterB = getComputedStyle(nodeB).color;
        report.mutation = {
            startedAt,
            operation:"first CSSStyleDeclaration.setProperty after Source Sheet adoption",
            sourceColorAfter,
            sourceChanged:sourceColorAfter === "rgb(20, 180, 80)",
            dirtyBatches,
            matchingEntry,
            outputColorBefore:initialOutputColor,
            outputColorAfter,
            outputRuleObjectPreserved:outputRuleAfter === outputRule,
            outputSheetIdentityPreserved:
                getMarkerSheets(rootA)[0]?.sheet === sharedOutputSheet &&
                getMarkerSheets(rootB)[0]?.sheet === sharedOutputSheet,
            computedBeforeA:initialComputedA,
            computedAfterA,
            computedBeforeB:initialComputedB,
            computedAfterB
        };
        report.eventSummary = {
            preAdoption:report.preAdoption,
            ruleIdentitySnapshotsDuringMutation:
                report.events.ruleIdentitySnapshots.slice(identityStart),
            totalDirtyBatchCount:report.events.sheetDirtyBatches.length,
            matchingEntryCount:matchingEntry ? 1 : 0
        };
        report.checks = {
            mainBuildCorrect:report.build.main === report.expectedBuild.main,
            contentBuildCorrect:report.build.content === report.expectedBuild.content,
            preAdoptionReplaceSyncSucceeded:sourceSheet.cssRules.length === 1,
            sourceAdoptedByBothRoots:report.fixture.sourceSheetAdoptedByBothRoots,
            sourceDeclarationChanged:report.mutation.sourceChanged,
            dirtyEntryAvailable:!!matchingEntry,
            firstManagedDirtyRevisionIsOne:matchingEntry?.dirtyRevision === 1,
            firstManagedMutationIsNonStructural:
                matchingEntry?.structureChanged === false &&
                matchingEntry?.fullReplacement === false,
            declarationMutationRecordValid:
                matchingEntry?.ruleMutations?.some(item =>
                    item.kind === "declaration" &&
                    item.field === "style" &&
                    item.ruleID === matchingEntry?.ruleMutations?.[0]?.ruleID
                ) === true,
            outputRuleObjectPreserved:report.mutation.outputRuleObjectPreserved,
            outputSheetIdentityPreserved:report.mutation.outputSheetIdentityPreserved,
            outputUpdated:outputColorAfter !== initialOutputColor,
            bothRootsUpdated:
                computedAfterA !== initialComputedA &&
                computedAfterB !== initialComputedB &&
                computedAfterA === computedAfterB
        };
        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = report.pass ? "completed" : "diagnostic-completed";
        report.error = report.pass ? null :
            "Check whether pre-adoption replaceSync left a structural/fullReplacement flag on the first managed declaration mutation.";
        cleanup();
        progress("probe-completed",{pass:report.pass,matchingEntry});
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R8] Final report.",report);
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R8] Final report JSON.",JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R8] Unhandled error.",error);
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R8] Final report JSON.",JSON.stringify(report));
    }
};
void runProbe().catch(error => console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R8] Fatal error.",error));