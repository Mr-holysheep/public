// Run in the DevTools Main World Console after loading Content CO593 and MAIN MA38.
// Verify two declaration changes in one frame are coalesced into one shared-sheet batch.
console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R9] Probe started.");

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
    let progress = (stage, detail = null) => console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R9] Progress:", stage, detail);
    let report = {
        test: "CO593 ShadowRoot Shared Output Same-Frame Declaration Batch R9",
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

    let requestId = "CO593-SHARED-MUTATION-R9-" + Date.now().toString(36);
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
        let message = "LDM CO593 Mutation R9 Build mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R9] Build mismatch. Probe stopped.",report);
        alert(message);
        return;
    }
    progress("build-handshake-passed",report.build);

    let onRuleIdentity = event => {
        if(event.target !== window || event.currentTarget !== window ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.channel !== "ldm-rule-map-v1" ||
                payload.type !== "rule-identity-snapshot") return;
            report.events.ruleIdentitySnapshots.push({
                sheetID:payload.sheetID,
                generation:payload.generation,
                snapshotComplete:payload.snapshotComplete,
                rules:Array.isArray(payload.rules) ? payload.rules.map(rule => ({
                    ruleID:rule.ruleID,
                    ruleIndex:rule.ruleIndex,
                    rulePath:rule.rulePath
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
                requestId:payload.requestId,
                batchId:payload.batchId,
                entries:payload.entries.map(entry => ({
                    sheetID:entry.sheetID,
                    dirtyRevision:entry.dirtyRevision,
                    identityGeneration:entry.identityGeneration,
                    structureChanged:entry.structureChanged,
                    fullReplacement:entry.fullReplacement,
                    ruleMutations:entry.ruleMutations
                }))
            });
        } catch(error) {}
    };
    window.addEventListener("ldm-rule-map-v1-event",onRuleIdentity,true);
    window.addEventListener("ldm-sheet-dirty-v1-event",onSheetDirty,true);

    let hostA = document.createElement("div");
    let hostB = document.createElement("div");
    let rootA = null;
    let rootB = null;
    let sourceSheet = new CSSStyleSheet();
    let nodeA = document.createElement("div");
    let nodeB = document.createElement("div");
    let suffix = Date.now().toString(36);
    let className = "ldm-co593-mutation-r9-" + suffix;
    nodeA.className = className;
    nodeB.className = className;
    nodeA.setAttribute("data-ldm-r9-accent","");
    nodeB.setAttribute("data-ldm-r9-accent","");
    let sharedOutputSheet = null;
    let sourceColorRule = null;
    let sourceBackgroundRule = null;
    let outputColorRule = null;
    let outputBackgroundRule = null;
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
    let findRule = (sheet,predicate) => {
        let found = null;
        let visit = rules => {
            for(let rule of rules || []) {
                if(!found && predicate(rule)) found = rule;
                if(rule.cssRules) visit(rule.cssRules);
            }
        };
        try { visit(sheet?.cssRules); } catch(error) {}
        return found;
    };
    let cleanup = () => {
        window.removeEventListener("ldm-rule-map-v1-event",onRuleIdentity,true);
        window.removeEventListener("ldm-sheet-dirty-v1-event",onSheetDirty,true);
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };

    try {
        progress("before-untracked-replaceSync");
        sourceSheet.replaceSync(
            "." + className + " { color: rgb(240 20 40); }\n" +
            "." + className + "[data-ldm-r9-accent] { background-color: rgb(230 40 60); }"
        );
        progress("after-untracked-replaceSync",{sourceRuleCount:sourceSheet.cssRules.length});
        await waitFrames(2);
        report.preAdoption = {
            dirtyBatchCount:report.events.sheetDirtyBatches.length,
            identitySnapshotCount:report.events.ruleIdentitySnapshots.length
        };
        progress("pre-adoption-flush-completed",report.preAdoption);

        hostA.setAttribute("data-ldm-co593-mutation-r9","a");
        hostB.setAttribute("data-ldm-co593-mutation-r9","b");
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
        if(!ready) throw new Error("shared-output-not-ready");

        sharedOutputSheet = ready.outputA[0].sheet;
        sourceColorRule = sourceSheet.cssRules[0];
        sourceBackgroundRule = sourceSheet.cssRules[1];
        outputColorRule = findRule(sharedOutputSheet,rule =>
            typeof rule.selectorText === "string" &&
            rule.selectorText.includes("." + className) &&
            !!rule.style?.getPropertyValue("color")
        );
        outputBackgroundRule = findRule(sharedOutputSheet,rule =>
            typeof rule.selectorText === "string" &&
            rule.selectorText.includes("[data-ldm-r9-accent]") &&
            !!rule.style?.getPropertyValue("background-color")
        );
        if(!outputColorRule || !outputBackgroundRule) throw new Error("initial-output-rules-unavailable");

        let initial = {
            sourceColor:sourceColorRule.style.getPropertyValue("color"),
            sourceBackgroundColor:sourceBackgroundRule.style.getPropertyValue("background-color"),
            outputColor:outputColorRule.style.getPropertyValue("color"),
            outputBackgroundColor:outputBackgroundRule.style.getPropertyValue("background-color"),
            computedA:{
                color:getComputedStyle(nodeA).color,
                backgroundColor:getComputedStyle(nodeA).backgroundColor
            },
            computedB:{
                color:getComputedStyle(nodeB).color,
                backgroundColor:getComputedStyle(nodeB).backgroundColor
            }
        };
        report.fixture = {
            className,
            outputMarker:ready.outputA[0].marker,
            sourceRuleCount:sourceSheet.cssRules.length,
            sourceAdoptedByBothRoots:
                rootA.adoptedStyleSheets.includes(sourceSheet) &&
                rootB.adoptedStyleSheets.includes(sourceSheet),
            sharedOutputIdentity:ready.outputA[0].sheet === ready.outputB[0].sheet,
            initial
        };
        progress("shared-output-ready",report.fixture);

        let dirtyStart = report.events.sheetDirtyBatches.length;
        let identityStart = report.events.ruleIdentitySnapshots.length;
        let startedAt = Date.now();
        progress("before-first-declaration-mutation");
        sourceColorRule.style.setProperty("color","rgb(20 180 80)");
        sourceBackgroundRule.style.setProperty("background-color","rgb(40 140 200)");
        progress("both-declaration-mutations-returned",{
            color:sourceColorRule.style.getPropertyValue("color"),
            backgroundColor:sourceBackgroundRule.style.getPropertyValue("background-color")
        });
        await waitUntil(() => report.events.sheetDirtyBatches.length > dirtyStart,1200);
        await delay(180);

        let batches = report.events.sheetDirtyBatches.slice(dirtyStart);
        let entries = batches.flatMap(batch => batch.entries.map(entry => ({
            batchId:batch.batchId,
            ...entry
        })));
        let entry = entries.length === 1 ? entries[0] : null;
        let mutationRecords = entry?.ruleMutations || [];
        let uniqueRuleIDs = [...new Set(mutationRecords.map(item => item.ruleID))];
        let outputColorRuleAfter = findRule(sharedOutputSheet,rule =>
            typeof rule.selectorText === "string" &&
            rule.selectorText.includes("." + className) &&
            !!rule.style?.getPropertyValue("color")
        );
        let outputBackgroundRuleAfter = findRule(sharedOutputSheet,rule =>
            typeof rule.selectorText === "string" &&
            rule.selectorText.includes("[data-ldm-r9-accent]") &&
            !!rule.style?.getPropertyValue("background-color")
        );
        let final = {
            sourceColor:sourceColorRule.style.getPropertyValue("color"),
            sourceBackgroundColor:sourceBackgroundRule.style.getPropertyValue("background-color"),
            outputColor:outputColorRuleAfter?.style?.getPropertyValue("color") || "",
            outputBackgroundColor:outputBackgroundRuleAfter?.style?.getPropertyValue("background-color") || "",
            computedA:{
                color:getComputedStyle(nodeA).color,
                backgroundColor:getComputedStyle(nodeA).backgroundColor
            },
            computedB:{
                color:getComputedStyle(nodeB).color,
                backgroundColor:getComputedStyle(nodeB).backgroundColor
            }
        };
        report.mutation = {
            startedAt,
            operation:"two CSSStyleDeclaration.setProperty calls in one synchronous task",
            dirtyBatches:batches,
            dirtyBatchCount:batches.length,
            totalEntryCount:entries.length,
            entry,
            mutationRecordCount:mutationRecords.length,
            mutationRecords,
            uniqueRuleIDs,
            uniqueRuleCount:uniqueRuleIDs.length,
            outputColorRuleObjectPreserved:outputColorRuleAfter === outputColorRule,
            outputBackgroundRuleObjectPreserved:outputBackgroundRuleAfter === outputBackgroundRule,
            outputSheetIdentityPreserved:
                getMarkerSheets(rootA)[0]?.sheet === sharedOutputSheet &&
                getMarkerSheets(rootB)[0]?.sheet === sharedOutputSheet,
            initial,
            final
        };
        report.eventSummary = {
            preAdoption:report.preAdoption,
            identitySnapshotsDuringMutation:report.events.ruleIdentitySnapshots.slice(identityStart),
            totalDirtyBatchCount:report.events.sheetDirtyBatches.length
        };
        report.checks = {
            mainBuildCorrect:report.build.main === report.expectedBuild.main,
            contentBuildCorrect:report.build.content === report.expectedBuild.content,
            preAdoptionReplaceSyncProducedNoDirtyBatch:report.preAdoption.dirtyBatchCount === 0,
            sourceAdoptedByBothRoots:report.fixture.sourceAdoptedByBothRoots,
            sharedOutputInitiallyShared:report.fixture.sharedOutputIdentity,
            exactlyOneDirtyBatch:batches.length === 1,
            exactlyOneSheetEntry:entries.length === 1,
            dirtyRevisionIncludesBothMutations:entry?.dirtyRevision === 2,
            entryIsNonStructural:
                entry?.structureChanged === false &&
                entry?.fullReplacement === false,
            exactlyTwoMutationRecords:mutationRecords.length === 2,
            mutationSequencesAreOrdered:
                mutationRecords.length === 2 &&
                mutationRecords[0].sequence === 1 &&
                mutationRecords[1].sequence === 2,
            twoDifferentSourceRulesMapped:
                uniqueRuleIDs.length === 2 &&
                mutationRecords.every(item =>
                    item.kind === "declaration" && item.field === "style"
                ),
            outputColorRuleIdentityPreserved:outputColorRuleAfter === outputColorRule,
            outputBackgroundRuleIdentityPreserved:outputBackgroundRuleAfter === outputBackgroundRule,
            outputSheetIdentityPreserved:report.mutation.outputSheetIdentityPreserved,
            outputColorUpdated:final.outputColor !== initial.outputColor,
            outputBackgroundColorUpdated:
                final.outputBackgroundColor !== initial.outputBackgroundColor,
            bothRootsColorUpdated:
                final.computedA.color !== initial.computedA.color &&
                final.computedB.color !== initial.computedB.color &&
                final.computedA.color === final.computedB.color,
            bothRootsBackgroundUpdated:
                final.computedA.backgroundColor !== initial.computedA.backgroundColor &&
                final.computedB.backgroundColor !== initial.computedB.backgroundColor &&
                final.computedA.backgroundColor === final.computedB.backgroundColor
        };
        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = report.pass ? "completed" : "diagnostic-completed";
        report.error = report.pass ? null :
            "Compare the same-frame Source declaration changes, Dirty Batch coalescing, and shared Output Rule identity.";
        cleanup();
        progress("probe-completed",{
            dirtyBatchCount:batches.length,
            entryCount:entries.length,
            mutationRecordCount:mutationRecords.length,
            uniqueRuleCount:uniqueRuleIDs.length,
            pass:report.pass
        });
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R9] Final report.",report);
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R9] Final report JSON.",JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R9] Unhandled error.",error);
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R9] Final report JSON.",JSON.stringify(report));
    }
};
void runProbe().catch(error => console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R9] Fatal error.",error));