// Run in the DevTools Main World Console after loading Content CO593 and MAIN MA38.
// Verify one dirty batch containing multiple source sheets updates each shared Output once.
console.log("[LDM CO593 ShadowRoot Multi-Sheet Batch R11] Probe started.");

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
    let progress = (stage, detail = null) => console.log("[LDM CO593 ShadowRoot Multi-Sheet Batch R11] Progress:",stage,detail);
    let report = {
        test:"CO593 ShadowRoot Shared Output Multi-Sheet Same-Batch R11",
        stage:"build-handshake",
        pass:false,
        build:{},
        expectedBuild:{main:"LDM-MAIN-20270102-MA38",content:"LDM-CONTENT-20270102-CO593"},
        events:{ruleIdentitySnapshots:[],sheetDirtyBatches:[]},
        checks:{},
        error:null
    };
    let requestId = "CO593-MULTI-SHEET-R11-" + Date.now().toString(36);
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
    window.addEventListener("ldm-main-build-id-response-v1-event",mainHandler);
    window.addEventListener("ldm-content-build-id-response-v1-event",contentHandler);
    window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event",{detail:requestId}));
    window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event",{detail:requestId}));
    let handshake = await waitUntil(() => mainBuild && contentBuild,1500);
    window.removeEventListener("ldm-main-build-id-response-v1-event",mainHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event",contentHandler);
    report.build = {main:mainBuild?.buildId || null,content:contentBuild?.buildId || null};
    if(!handshake ||
        report.build.main !== report.expectedBuild.main ||
        report.build.content !== report.expectedBuild.content) {
        let message = "LDM CO593 Multi-Sheet R11 Build mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Multi-Sheet Batch R11] Build mismatch. Probe stopped.",report);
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
    let sourceSheetA = new CSSStyleSheet();
    let sourceSheetB = new CSSStyleSheet();
    let suffix = Date.now().toString(36);
    let classA = "ldm-co593-multisheet-a-" + suffix;
    let classB = "ldm-co593-multisheet-b-" + suffix;
    let nodeAColor = document.createElement("div");
    let nodeABackground = document.createElement("div");
    let nodeBColor = document.createElement("div");
    let nodeBBackground = document.createElement("div");
    for(let node of [nodeAColor,nodeBColor]) node.className = classA;
    for(let node of [nodeABackground,nodeBBackground]) node.className = classB;
    let sharedOutputA = null;
    let sharedOutputB = null;
    let sourceRuleA = null;
    let sourceRuleB = null;
    let outputRuleA = null;
    let outputRuleB = null;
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
    let findOutputForSelector = (root,selector) => {
        for(let item of getMarkerSheets(root)) {
            let rule = findRule(item.sheet,rule =>
                typeof rule.selectorText === "string" &&
                rule.selectorText.includes(selector)
            );
            if(rule) return {sheet:item.sheet,marker:item.marker,rule};
        }
        return null;
    };
    let readComputed = (colorNode,backgroundNode) => ({
        color:getComputedStyle(colorNode).color,
        backgroundColor:getComputedStyle(backgroundNode).backgroundColor
    });
    let cleanup = () => {
        window.removeEventListener("ldm-rule-map-v1-event",onRuleIdentity,true);
        window.removeEventListener("ldm-sheet-dirty-v1-event",onSheetDirty,true);
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };

    try {
        progress("before-untracked-replaceSync");
        sourceSheetA.replaceSync("." + classA + " { color: rgb(240 20 40); }");
        sourceSheetB.replaceSync("." + classB + " { background-color: rgb(230 40 60); }");
        await waitFrames(2);
        report.preAdoption = {
            dirtyBatchCount:report.events.sheetDirtyBatches.length,
            identitySnapshotCount:report.events.ruleIdentitySnapshots.length
        };
        progress("pre-adoption-flush-completed",report.preAdoption);

        (document.body || document.documentElement).append(hostA,hostB);
        rootA = hostA.attachShadow({mode:"open"});
        rootB = hostB.attachShadow({mode:"open"});
        rootA.append(nodeAColor,nodeABackground);
        rootB.append(nodeBColor,nodeBBackground);
        rootA.adoptedStyleSheets = [sourceSheetA,sourceSheetB];
        rootB.adoptedStyleSheets = [sourceSheetA,sourceSheetB];
        progress("two-source-sheets-adopted-by-both-roots");

        let ready = await waitUntil(() => {
            let a1 = findOutputForSelector(rootA,"." + classA);
            let a2 = findOutputForSelector(rootA,"." + classB);
            let b1 = findOutputForSelector(rootB,"." + classA);
            let b2 = findOutputForSelector(rootB,"." + classB);
            if(a1 && a2 && b1 && b2 &&
                a1.sheet === b1.sheet && a2.sheet === b2.sheet &&
                a1.sheet !== a2.sheet) return {a1,a2,b1,b2};
            return null;
        },3000);
        if(!ready) throw new Error("two-shared-output-sheets-not-ready");

        sharedOutputA = ready.a1.sheet;
        sharedOutputB = ready.a2.sheet;
        sourceRuleA = sourceSheetA.cssRules[0];
        sourceRuleB = sourceSheetB.cssRules[0];
        outputRuleA = ready.a1.rule;
        outputRuleB = ready.a2.rule;
        let initial = {
            sourceRuleCountA:sourceSheetA.cssRules.length,
            sourceRuleCountB:sourceSheetB.cssRules.length,
            outputMarkerA:ready.a1.marker,
            outputMarkerB:ready.a2.marker,
            sharedOutputAAcrossRoots:ready.a1.sheet === ready.b1.sheet,
            sharedOutputBAcrossRoots:ready.a2.sheet === ready.b2.sheet,
            distinctOutputSheets:ready.a1.sheet !== ready.a2.sheet,
            computedA:readComputed(nodeAColor,nodeABackground),
            computedB:readComputed(nodeBColor,nodeBBackground),
            outputColor:outputRuleA.style.getPropertyValue("color"),
            outputBackgroundColor:outputRuleB.style.getPropertyValue("background-color")
        };
        report.fixture = {
            classA,
            classB,
            sourceAdoptedByBothRoots:
                rootA.adoptedStyleSheets.includes(sourceSheetA) &&
                rootA.adoptedStyleSheets.includes(sourceSheetB) &&
                rootB.adoptedStyleSheets.includes(sourceSheetA) &&
                rootB.adoptedStyleSheets.includes(sourceSheetB),
            initial
        };
        progress("two-shared-output-sheets-ready",report.fixture);

        let batchStart = report.events.sheetDirtyBatches.length;
        let snapshotStart = report.events.ruleIdentitySnapshots.length;
        let startedAt = Date.now();
        progress("before-multi-sheet-declaration-mutations");
        sourceRuleA.style.setProperty("color","rgb(20 180 80)");
        sourceRuleB.style.setProperty("background-color","rgb(40 140 200)");
        progress("both-sheet-mutations-returned",{
            color:sourceRuleA.style.getPropertyValue("color"),
            backgroundColor:sourceRuleB.style.getPropertyValue("background-color")
        });
        await waitUntil(() => report.events.sheetDirtyBatches.length > batchStart,1200);
        await delay(200);

        let batches = report.events.sheetDirtyBatches.slice(batchStart);
        let entries = batches.flatMap(batch => batch.entries.map(entry => ({
            batchId:batch.batchId,
            ...entry
        })));
        let entryA = entries.find(entry => entry.sheetID === report.fixture.sheetIDA) || null;
        let entryB = entries.find(entry => entry.sheetID === report.fixture.sheetIDB) || null;
        let outputAAfter = findOutputForSelector(rootA,"." + classA);
        let outputBAfter = findOutputForSelector(rootA,"." + classB);
        let outputAAfterB = findOutputForSelector(rootB,"." + classA);
        let outputBAfterB = findOutputForSelector(rootB,"." + classB);
        let final = {
            sourceColor:sourceRuleA.style.getPropertyValue("color"),
            sourceBackgroundColor:sourceRuleB.style.getPropertyValue("background-color"),
            outputColor:outputAAfter?.rule?.style?.getPropertyValue("color") || "",
            outputBackgroundColor:outputBAfter?.rule?.style?.getPropertyValue("background-color") || "",
            computedA:readComputed(nodeAColor,nodeABackground),
            computedB:readComputed(nodeBColor,nodeBBackground),
            outputAIdentityAcrossRoots:outputAAfter?.sheet === outputAAfterB?.sheet,
            outputBIdentityAcrossRoots:outputBAfter?.sheet === outputBAfterB?.sheet,
            outputSheetsRemainDistinct:outputAAfter?.sheet !== outputBAfter?.sheet,
            outputSheetAIdentityPreserved:outputAAfter?.sheet === sharedOutputA,
            outputSheetBIdentityPreserved:outputBAfter?.sheet === sharedOutputB,
            outputRuleAIdentityPreserved:outputAAfter?.rule === outputRuleA,
            outputRuleBIdentityPreserved:outputBAfter?.rule === outputRuleB
        };
        report.mutation = {
            startedAt,
            operation:"two different Source CSSStyleSheets mutated in one synchronous task",
            dirtyBatches:batches,
            entries,
            entryCount:entries.length,
            uniqueSheetIDs:[...new Set(entries.map(entry => entry.sheetID))],
            ruleIdentitySnapshots:report.events.ruleIdentitySnapshots.slice(snapshotStart),
            final
        };
        report.checks = {
            mainBuildCorrect:report.build.main === report.expectedBuild.main,
            contentBuildCorrect:report.build.content === report.expectedBuild.content,
            preAdoptionReplaceSyncProducedNoDirtyBatch:report.preAdoption.dirtyBatchCount === 0,
            preAdoptionReplaceSyncProducedNoIdentitySnapshot:report.preAdoption.identitySnapshotCount === 0,
            bothSourceSheetsAdoptedByBothRoots:report.fixture.sourceAdoptedByBothRoots,
            twoDistinctSharedOutputsInitially:
                initial.sharedOutputAAcrossRoots &&
                initial.sharedOutputBAcrossRoots &&
                initial.distinctOutputSheets,
            exactlyOneDirtyBatch:batches.length === 1,
            exactlyTwoSheetEntries:entries.length === 2,
            entriesBelongToTwoDifferentSheets:
                new Set(entries.map(entry => entry.sheetID)).size === 2,
            eachEntryIsOneNonStructuralDeclaration:
                entries.length === 2 && entries.every(entry =>
                    entry.dirtyRevision === 1 &&
                    entry.structureChanged === false &&
                    entry.fullReplacement === false &&
                    entry.ruleMutations?.length === 1 &&
                    entry.ruleMutations[0].kind === "declaration" &&
                    entry.ruleMutations[0].field === "style"
                ),
            bothIdentitySnapshotsComplete:
                report.mutation.ruleIdentitySnapshots.length === 2 &&
                report.mutation.ruleIdentitySnapshots.every(snapshot =>
                    snapshot.snapshotComplete === true &&
                    snapshot.rules?.length === 1
                ),
            outputColorUpdated:final.outputColor !== initial.outputColor,
            outputBackgroundColorUpdated:final.outputBackgroundColor !== initial.outputBackgroundColor,
            bothRootsColorUpdated:
                final.computedA.color !== initial.computedA.color &&
                final.computedB.color !== initial.computedB.color &&
                final.computedA.color === final.computedB.color,
            bothRootsBackgroundUpdated:
                final.computedA.backgroundColor !== initial.computedA.backgroundColor &&
                final.computedB.backgroundColor !== initial.computedB.backgroundColor &&
                final.computedA.backgroundColor === final.computedB.backgroundColor,
            sharedOutputAIdentityPreserved:
                final.outputAIdentityAcrossRoots && final.outputSheetAIdentityPreserved,
            sharedOutputBIdentityPreserved:
                final.outputBIdentityAcrossRoots && final.outputSheetBIdentityPreserved,
            distinctSharedOutputsRemainDistinct:final.outputSheetsRemainDistinct,
            bothOutputRuleIdentitiesPreserved:
                final.outputRuleAIdentityPreserved && final.outputRuleBIdentityPreserved
        };
        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = report.pass ? "completed" : "diagnostic-completed";
        report.error = report.pass ? null :
            "Compare multi-sheet batch composition, per-sheet entries, and both shared Output updates.";
        cleanup();
        progress("probe-completed",{
            dirtyBatchCount:batches.length,
            sheetEntryCount:entries.length,
            uniqueSheetCount:report.mutation.uniqueSheetIDs.length,
            pass:report.pass
        });
        console.log("[LDM CO593 ShadowRoot Multi-Sheet Batch R11] Final report.",report);
        console.log("[LDM CO593 ShadowRoot Multi-Sheet Batch R11] Final report JSON.",JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Multi-Sheet Batch R11] Unhandled error.",error);
        console.error("[LDM CO593 ShadowRoot Multi-Sheet Batch R11] Final report JSON.",JSON.stringify(report));
    }
};
void runProbe().catch(error => console.error("[LDM CO593 ShadowRoot Multi-Sheet Batch R11] Fatal error.",error));