// Run in the DevTools Main World Console after loading Content CO593 and MAIN MA38.
// Verify structural insert/delete rebuilds shared Output contents without replacing the shared CSSStyleSheet.
console.log("[LDM CO593 ShadowRoot Shared Stylesheet Structure R10] Probe started.");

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
    let progress = (stage, detail = null) => console.log("[LDM CO593 ShadowRoot Shared Stylesheet Structure R10] Progress:", stage, detail);
    let report = {
        test: "CO593 ShadowRoot Shared Output Structural Insert Delete R10",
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

    let requestId = "CO593-SHARED-STRUCTURE-R10-" + Date.now().toString(36);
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
        let message = "LDM CO593 Structure R10 Build mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Structure R10] Build mismatch. Probe stopped.",report);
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
    let className = "ldm-co593-structure-r10-" + suffix;
    nodeA.className = className;
    nodeB.className = className;
    nodeA.setAttribute("data-ldm-r10-added","");
    nodeB.setAttribute("data-ldm-r10-added","");
    let sharedOutputSheet = null;
    let sourceBaseRule = null;
    let insertedSourceRule = null;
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
    let readComputed = node => ({
        color:getComputedStyle(node).color,
        backgroundColor:getComputedStyle(node).backgroundColor
    });
    let isSharedOutputPreserved = () => {
        let a = getMarkerSheets(rootA);
        let b = getMarkerSheets(rootB);
        return a.length === 1 && b.length === 1 &&
            a[0].sheet === sharedOutputSheet &&
            b[0].sheet === sharedOutputSheet;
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
            "." + className + " { color: rgb(240 20 40); }"
        );
        progress("after-untracked-replaceSync",{sourceRuleCount:sourceSheet.cssRules.length});
        await waitFrames(2);
        report.preAdoption = {
            dirtyBatchCount:report.events.sheetDirtyBatches.length,
            identitySnapshotCount:report.events.ruleIdentitySnapshots.length
        };
        progress("pre-adoption-flush-completed",report.preAdoption);

        hostA.setAttribute("data-ldm-co593-structure-r10","a");
        hostB.setAttribute("data-ldm-co593-structure-r10","b");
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
        sourceBaseRule = sourceSheet.cssRules[0];
        let initial = {
            sourceRuleCount:sourceSheet.cssRules.length,
            outputMarker:ready.outputA[0].marker,
            outputSheetRuleCount:sharedOutputSheet.cssRules.length,
            computedA:readComputed(nodeA),
            computedB:readComputed(nodeB),
            outputSheetIdentityShared:ready.outputA[0].sheet === ready.outputB[0].sheet
        };
        report.fixture = {
            className,
            sourceAdoptedByBothRoots:
                rootA.adoptedStyleSheets.includes(sourceSheet) &&
                rootB.adoptedStyleSheets.includes(sourceSheet),
            sharedOutputIdentity:initial.outputSheetIdentityShared,
            initial
        };
        progress("shared-output-ready",report.fixture);

        let insertDirtyStart = report.events.sheetDirtyBatches.length;
        let insertSnapshotStart = report.events.ruleIdentitySnapshots.length;
        let insertStartedAt = Date.now();
        let insertedIndex = sourceSheet.insertRule(
            "." + className + "[data-ldm-r10-added] { background-color: rgb(40 140 200); }",
            sourceSheet.cssRules.length
        );
        insertedSourceRule = sourceSheet.cssRules[insertedIndex];
        progress("structural-insert-returned",{
            insertedIndex,
            sourceRuleCount:sourceSheet.cssRules.length,
            insertedCssText:insertedSourceRule?.cssText || null
        });
        await waitUntil(() => report.events.sheetDirtyBatches.length > insertDirtyStart,1200);
        let insertUpdated = await waitUntil(() => {
            let outputRule = findRule(sharedOutputSheet,rule =>
                typeof rule.selectorText === "string" &&
                rule.selectorText.includes("[data-ldm-r10-added]") &&
                !!rule.style?.getPropertyValue("background-color")
            );
            let a = readComputed(nodeA);
            let b = readComputed(nodeB);
            return outputRule &&
                a.backgroundColor !== initial.computedA.backgroundColor &&
                b.backgroundColor !== initial.computedB.backgroundColor &&
                a.backgroundColor === b.backgroundColor
                ? {outputRule,a,b}
                : null;
        },2500);
        let insertBatches = report.events.sheetDirtyBatches.slice(insertDirtyStart);
        let insertEntries = insertBatches.flatMap(batch => batch.entries);
        let insertEntry = insertEntries.length === 1 ? insertEntries[0] : null;
        let insertSnapshots = report.events.ruleIdentitySnapshots.slice(insertSnapshotStart);
        let afterInsert = {
            sourceRuleCount:sourceSheet.cssRules.length,
            insertedRuleStillPresent:sourceSheet.cssRules[insertedIndex] === insertedSourceRule,
            outputRuleFound:!!insertUpdated,
            outputBackgroundColor:insertUpdated?.outputRule?.style?.getPropertyValue("background-color") || "",
            computedA:readComputed(nodeA),
            computedB:readComputed(nodeB),
            sharedOutputIdentityPreserved:isSharedOutputPreserved()
        };
        report.insert = {
            startedAt:insertStartedAt,
            dirtyBatches:insertBatches,
            entries:insertEntries,
            entry:insertEntry,
            identitySnapshots:insertSnapshots,
            final:afterInsert
        };
        progress("structural-insert-processed",report.insert);

        let deleteDirtyStart = report.events.sheetDirtyBatches.length;
        let deleteSnapshotStart = report.events.ruleIdentitySnapshots.length;
        let deleteStartedAt = Date.now();
        sourceSheet.deleteRule(insertedIndex);
        progress("structural-delete-returned",{sourceRuleCount:sourceSheet.cssRules.length});
        await waitUntil(() => report.events.sheetDirtyBatches.length > deleteDirtyStart,1200);
        let deleteUpdated = await waitUntil(() => {
            let outputRule = findRule(sharedOutputSheet,rule =>
                typeof rule.selectorText === "string" &&
                rule.selectorText.includes("[data-ldm-r10-added]") &&
                !!rule.style?.getPropertyValue("background-color")
            );
            let a = readComputed(nodeA);
            let b = readComputed(nodeB);
            return !outputRule &&
                a.backgroundColor === initial.computedA.backgroundColor &&
                b.backgroundColor === initial.computedB.backgroundColor
                ? {a,b}
                : null;
        },2500);
        let deleteBatches = report.events.sheetDirtyBatches.slice(deleteDirtyStart);
        let deleteEntries = deleteBatches.flatMap(batch => batch.entries);
        let deleteEntry = deleteEntries.length === 1 ? deleteEntries[0] : null;
        let deleteSnapshots = report.events.ruleIdentitySnapshots.slice(deleteSnapshotStart);
        let afterDelete = {
            sourceRuleCount:sourceSheet.cssRules.length,
            baseRuleIdentityPreserved:sourceSheet.cssRules[0] === sourceBaseRule,
            insertedOutputRuleRemoved:!!deleteUpdated,
            computedA:readComputed(nodeA),
            computedB:readComputed(nodeB),
            sharedOutputIdentityPreserved:isSharedOutputPreserved()
        };
        report.delete = {
            startedAt:deleteStartedAt,
            dirtyBatches:deleteBatches,
            entries:deleteEntries,
            entry:deleteEntry,
            identitySnapshots:deleteSnapshots,
            final:afterDelete
        };
        progress("structural-delete-processed",report.delete);

        let sourceSheetID = insertEntry?.sheetID || deleteEntry?.sheetID || null;
        report.eventSummary = {
            sourceSheetID,
            totalDirtyBatchCount:report.events.sheetDirtyBatches.length,
            totalIdentitySnapshotCount:report.events.ruleIdentitySnapshots.length
        };
        report.checks = {
            mainBuildCorrect:report.build.main === report.expectedBuild.main,
            contentBuildCorrect:report.build.content === report.expectedBuild.content,
            preAdoptionReplaceSyncProducedNoDirtyBatch:report.preAdoption.dirtyBatchCount === 0,
            preAdoptionReplaceSyncProducedNoIdentitySnapshot:report.preAdoption.identitySnapshotCount === 0,
            sourceAdoptedByBothRoots:report.fixture.sourceAdoptedByBothRoots,
            sharedOutputInitiallyShared:report.fixture.sharedOutputIdentity,
            insertSourceRuleCountCorrect:afterInsert.sourceRuleCount === 2,
            insertCreatedExactlyOneDirtyBatch:insertBatches.length === 1,
            insertCreatedExactlyOneSheetEntry:insertEntries.length === 1,
            insertEntryIsStructural:
                insertEntry?.structureChanged === true &&
                insertEntry?.fullReplacement === false,
            insertIdentitySnapshotHasTwoRules:insertSnapshots.some(snapshot =>
                snapshot.snapshotComplete === true &&
                snapshot.rules?.length === 2
            ),
            insertedOutputRuleCreated:afterInsert.outputRuleFound,
            bothRootsUpdatedAfterInsert:
                afterInsert.computedA.backgroundColor !== initial.computedA.backgroundColor &&
                afterInsert.computedB.backgroundColor !== initial.computedB.backgroundColor &&
                afterInsert.computedA.backgroundColor === afterInsert.computedB.backgroundColor,
            outputSheetIdentityPreservedAfterInsert:afterInsert.sharedOutputIdentityPreserved,
            deleteSourceRuleCountCorrect:afterDelete.sourceRuleCount === 1,
            deleteCreatedExactlyOneDirtyBatch:deleteBatches.length === 1,
            deleteCreatedExactlyOneSheetEntry:deleteEntries.length === 1,
            deleteEntryIsStructural:
                deleteEntry?.structureChanged === true &&
                deleteEntry?.fullReplacement === false,
            deleteIdentitySnapshotHasOneRule:deleteSnapshots.some(snapshot =>
                snapshot.snapshotComplete === true &&
                snapshot.rules?.length === 1
            ),
            insertedOutputRuleRemoved:afterDelete.insertedOutputRuleRemoved,
            bothRootsRestoredAfterDelete:
                afterDelete.computedA.backgroundColor === initial.computedA.backgroundColor &&
                afterDelete.computedB.backgroundColor === initial.computedB.backgroundColor,
            baseSourceRuleIdentityPreserved:afterDelete.baseRuleIdentityPreserved,
            outputSheetIdentityPreservedAfterDelete:afterDelete.sharedOutputIdentityPreserved
        };
        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = report.pass ? "completed" : "diagnostic-completed";
        report.error = report.pass ? null :
            "Compare structural Dirty Batch identity snapshots, shared Output rebuild, and both Root computed styles.";
        cleanup();
        progress("probe-completed",{
            insertBatchCount:insertBatches.length,
            deleteBatchCount:deleteBatches.length,
            pass:report.pass
        });
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Structure R10] Final report.",report);
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Structure R10] Final report JSON.",JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Structure R10] Unhandled error.",error);
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Structure R10] Final report JSON.",JSON.stringify(report));
    }
};
void runProbe().catch(error => console.error("[LDM CO593 ShadowRoot Shared Stylesheet Structure R10] Fatal error.",error));