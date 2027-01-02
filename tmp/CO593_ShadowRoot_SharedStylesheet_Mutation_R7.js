// Run in the DevTools Main World Console after loading Content CO593.
// Compare setProperty as the first mutation against the same call after Proxy priming.
console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R7] Probe started.");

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
    let progress = (stage, detail = null) => console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R7] Progress:", stage, detail);
    let report = {
        test: "CO593 ShadowRoot Shared Stylesheet Mutation Cold vs Primed R7",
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
        fixtures: [],
        steps: [],
        checks: {},
        error: null
    };

    let requestId = "CO593-SHARED-MUTATION-R7-" + Date.now().toString(36);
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
        let message = "LDM CO593 Mutation R7 Build mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R7] Build mismatch. Probe stopped.", report);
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

    let fixtures = [];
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
    let findTargetRule = (sheet, className) => {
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
        for(let fixture of fixtures) {
            try { fixture.hostA.remove(); } catch(error) {}
            try { fixture.hostB.remove(); } catch(error) {}
        }
    };
    let createFixture = async label => {
        let suffix = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2,6);
        let className = "ldm-co593-mutation-r7-" + label + "-" + suffix;
        let hostA = document.createElement("div");
        let hostB = document.createElement("div");
        hostA.setAttribute("data-ldm-co593-mutation-r7", label + "-a");
        hostB.setAttribute("data-ldm-co593-mutation-r7", label + "-b");
        (document.body || document.documentElement).append(hostA, hostB);
        let rootA = hostA.attachShadow({mode:"open"});
        let rootB = hostB.attachShadow({mode:"open"});
        let nodeA = document.createElement("div");
        let nodeB = document.createElement("div");
        nodeA.className = className;
        nodeB.className = className;
        rootA.append(nodeA);
        rootB.append(nodeB);
        let sourceSheet = new CSSStyleSheet();
        sourceSheet.replaceSync("." + className + " { color: rgb(240 20 40); background-color: rgb(230 40 60); }");
        rootA.adoptedStyleSheets = [sourceSheet];
        rootB.adoptedStyleSheets = [sourceSheet];
        let fixture = {label,className,hostA,hostB,rootA,rootB,nodeA,nodeB,sourceSheet};
        fixtures.push(fixture);
        progress("fixture-created", {label});
        let ready = await waitUntil(() => {
            let outputA = getMarkerSheets(rootA);
            let outputB = getMarkerSheets(rootB);
            if(outputA.length === 1 && outputB.length === 1 &&
                outputA[0].sheet === outputB[0].sheet) return {outputA,outputB};
            return null;
        }, 3000);
        if(!ready) throw new Error("shared-output-not-ready:" + label);
        fixture.outputSheet = ready.outputA[0].sheet;
        fixture.sourceRule = sourceSheet.cssRules[0];
        fixture.sourceStyle = fixture.sourceRule.style;
        fixture.outputRule = findTargetRule(fixture.outputSheet, className);
        if(!fixture.outputRule) throw new Error("output-rule-unavailable:" + label);
        fixture.initial = {
            sourceColor: fixture.sourceStyle.getPropertyValue("color"),
            outputColor: fixture.outputRule.style.getPropertyValue("color"),
            computedA: getComputedStyle(nodeA).color,
            computedB: getComputedStyle(nodeB).color
        };
        report.fixtures.push({
            label,
            className,
            outputMarker: ready.outputA[0].marker,
            sharedOutputIdentity: ready.outputA[0].sheet === ready.outputB[0].sheet,
            sourceRuleParentIsExpectedSheet: fixture.sourceRule.parentStyleSheet === sourceSheet,
            sourceStyleRepeatedReadSameObject: fixture.sourceRule.style === fixture.sourceStyle,
            initial: fixture.initial
        });
        return fixture;
    };

    try {
        let coldRepeatedGetter = await createFixture("cold-repeated-getter");
        let coldCachedStyle = await createFixture("cold-cached-style");
        let primedStyle = await createFixture("primed-style");
        await delay(250);
        report.events.ruleIdentitySnapshots = [];
        report.events.sheetDirtyBatches = [];
        progress("all-fixtures-ready", {fixtureCount: fixtures.length});

        let runStep = async (name, fixture, mutate, expectedColor) => {
            let dirtyStart = report.events.sheetDirtyBatches.length;
            let identityStart = report.events.ruleIdentitySnapshots.length;
            let outputRuleBefore = findTargetRule(fixture.outputSheet, fixture.className);
            let outputColorBefore = outputRuleBefore?.style?.getPropertyValue("color") || "";
            let computedBeforeA = getComputedStyle(fixture.nodeA).color;
            let computedBeforeB = getComputedStyle(fixture.nodeB).color;
            progress("mutation-before", {name,label:fixture.label});
            mutate();
            progress("mutation-returned", {name,label:fixture.label});
            let sourceColorAfter = fixture.sourceStyle.getPropertyValue("color");
            await waitUntil(() => report.events.sheetDirtyBatches.length > dirtyStart, 900);
            await delay(100);
            let outputRuleAfter = findTargetRule(fixture.outputSheet, fixture.className);
            let dirtyBatches = report.events.sheetDirtyBatches.slice(dirtyStart);
            let mutationEntries = dirtyBatches.flatMap(batch => batch.entries.map(entry => ({
                batchId:batch.batchId,
                sheetID:entry.sheetID,
                dirtyRevision:entry.dirtyRevision,
                identityGeneration:entry.identityGeneration,
                ruleMutations:entry.ruleMutations
            })));
            let step = {
                name,
                label:fixture.label,
                expectedColor,
                sourceColorAfter,
                sourceChanged:sourceColorAfter === expectedColor,
                identitySnapshotsDuringStep:report.events.ruleIdentitySnapshots.slice(identityStart),
                dirtyBatches,
                dirtyEntryCount:mutationEntries.length,
                declarationStyleMutationCount:mutationEntries.reduce((count,entry) =>
                    count + (entry.ruleMutations || []).filter(item =>
                        item.kind === "declaration" && item.field === "style"
                    ).length,0),
                outputColorBefore,
                outputColorAfter:outputRuleAfter?.style?.getPropertyValue("color") || "",
                outputRuleObjectPreserved:outputRuleAfter === outputRuleBefore,
                computedBeforeA,
                computedAfterA:getComputedStyle(fixture.nodeA).color,
                computedBeforeB,
                computedAfterB:getComputedStyle(fixture.nodeB).color,
                outputSheetIdentityPreserved:getMarkerSheets(fixture.rootA)[0]?.sheet === fixture.outputSheet &&
                    getMarkerSheets(fixture.rootB)[0]?.sheet === fixture.outputSheet
            };
            report.steps.push(step);
            progress("mutation-step-finished", {
                name,
                label:fixture.label,
                dirtyEntryCount:step.dirtyEntryCount,
                mutationRecordCount:step.declarationStyleMutationCount,
                outputChanged:step.outputColorAfter !== outputColorBefore
            });
            return step;
        };

        let stepColdGetter = await runStep(
            "first mutation via repeated sourceRule.style getter",
            coldRepeatedGetter,
            () => coldRepeatedGetter.sourceRule.style.setProperty("color","rgb(20 180 80)"),
            "rgb(20, 180, 80)"
        );
        let stepColdCached = await runStep(
            "first mutation via cached sourceStyle",
            coldCachedStyle,
            () => coldCachedStyle.sourceStyle.setProperty("color","rgb(40 140 200)"),
            "rgb(40, 140, 200)"
        );
        let stepPrime = await runStep(
            "prime via CSSRule.style Proxy direct assignment",
            primedStyle,
            () => { primedStyle.sourceStyle.color = "rgb(160 80 30)"; },
            "rgb(160, 80, 30)"
        );
        let stepAfterPrime = await runStep(
            "setProperty after Proxy direct assignment",
            primedStyle,
            () => primedStyle.sourceStyle.setProperty("color","rgb(20 180 80)"),
            "rgb(20, 180, 80)"
        );

        let hasDeclarationRecord = step => step.declarationStyleMutationCount > 0;
        report.checks = {
            coldRepeatedGetterSourceChanged:stepColdGetter.sourceChanged,
            coldRepeatedGetterEmittedDeclarationMutation:hasDeclarationRecord(stepColdGetter),
            coldRepeatedGetterOutputUpdated:stepColdGetter.outputColorAfter !== stepColdGetter.outputColorBefore,
            coldRepeatedGetterBothRootsUpdated:
                stepColdGetter.computedAfterA !== stepColdGetter.computedBeforeA &&
                stepColdGetter.computedAfterB !== stepColdGetter.computedBeforeB,
            coldCachedStyleSourceChanged:stepColdCached.sourceChanged,
            coldCachedStyleEmittedDeclarationMutation:hasDeclarationRecord(stepColdCached),
            coldCachedStyleOutputUpdated:stepColdCached.outputColorAfter !== stepColdCached.outputColorBefore,
            primingAssignmentSourceChanged:stepPrime.sourceChanged,
            primingAssignmentEmittedDeclarationMutation:hasDeclarationRecord(stepPrime),
            primedSetPropertySourceChanged:stepAfterPrime.sourceChanged,
            primedSetPropertyEmittedDeclarationMutation:hasDeclarationRecord(stepAfterPrime),
            primedSetPropertyOutputUpdated:stepAfterPrime.outputColorAfter !== stepAfterPrime.outputColorBefore,
            sharedOutputIdentityPreserved:report.steps.every(step => step.outputSheetIdentityPreserved),
            outputRuleIdentityPreserved:report.steps.every(step => step.outputRuleObjectPreserved)
        };
        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = report.pass ? "completed" : "diagnostic-completed";
        report.error = report.pass ? null :
            "Compare cold setProperty calls with the call after Proxy direct assignment.";
        cleanup();
        progress("comparison-completed", {
            coldRepeatedGetterDirtyEntries:stepColdGetter.dirtyEntryCount,
            coldCachedStyleDirtyEntries:stepColdCached.dirtyEntryCount,
            primingAssignmentDirtyEntries:stepPrime.dirtyEntryCount,
            primedSetPropertyDirtyEntries:stepAfterPrime.dirtyEntryCount,
            pass:report.pass
        });
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R7] Final report.",report);
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R7] Final report JSON.",JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R7] Unhandled error.",error);
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R7] Final report JSON.",JSON.stringify(report));
    }
};
void runProbe().catch(error => console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R7] Fatal error.",error));