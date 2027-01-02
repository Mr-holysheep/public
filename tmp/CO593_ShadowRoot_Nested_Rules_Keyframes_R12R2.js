// Run in the DevTools Main World Console after loading Content CO593 and MAIN MA38.
// Verify nested grouping/style-rule structure and CSS keyframes mutations across two roots sharing one Output Sheet.
console.log("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12R2] Probe started.");

let runProbe = async () => {
    let delay = ms => new Promise(resolve => setTimeout(resolve,ms));
    let waitUntil = async (callback,timeout = 900) => {
        let deadline = Date.now() + Math.min(timeout,3000);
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
    let progress = (stage,detail = null) => console.log("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12R2] Progress:",stage,detail);
    let report = {
        test:"CO593 ShadowRoot Shared Output Nested Grouping Style Rule and Keyframes R12",
        stage:"build-handshake",
        pass:false,
        build:{},
        expectedBuild:{main:"LDM-MAIN-20270102-MA38",content:"LDM-CONTENT-20270102-CO593"},
        events:{ruleIdentitySnapshots:[],sheetDirtyBatches:[]},
        capabilities:{},
        phases:[],
        checks:{},
        error:null
    };
    let requestId = "CO593-NESTED-KEYFRAMES-R12R2-" + Date.now().toString(36);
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
        let message = "LDM CO593 R12 Build mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12R2] Build mismatch. Probe stopped.",report);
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
    let suffix = Date.now().toString(36);
    let groupClass = "ldm-co593-r12-group-" + suffix;
    let parentClass = "ldm-co593-r12-parent-" + suffix;
    let childClass = "ldm-co593-r12-child-" + suffix;
    let animationClass = "ldm-co593-r12-animation-" + suffix;
    let keyframesName = "ldmCo593R12_" + suffix;
    let groupNodeA = document.createElement("div");
    let groupNodeB = document.createElement("div");
    let parentNodeA = document.createElement("div");
    let parentNodeB = document.createElement("div");
    let nestedNodeA = document.createElement("div");
    let nestedNodeB = document.createElement("div");
    let animatedNodeA = document.createElement("div");
    let animatedNodeB = document.createElement("div");
    for(let node of [groupNodeA,groupNodeB]) node.className = groupClass;
    for(let node of [parentNodeA,parentNodeB]) node.className = parentClass;
    for(let node of [nestedNodeA,nestedNodeB]) node.className = childClass;
    for(let node of [animatedNodeA,animatedNodeB]) node.className = animationClass;
    groupNodeA.setAttribute("data-r12-group-target","");
    groupNodeB.setAttribute("data-r12-group-target","");
    groupNodeA.setAttribute("data-r12-added","");
    groupNodeB.setAttribute("data-r12-added","");
    parentNodeA.append(nestedNodeA);
    parentNodeB.append(nestedNodeB);
    let sharedOutputSheet = null;
    let sourceMediaRule = null;
    let sourceParentRule = null;
    let sourceKeyframesRule = null;
    let outputMediaRule = null;
    let outputParentRule = null;
    let outputKeyframesRule = null;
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
    let findStyleRule = (sheet,selector) => findRule(sheet,rule =>
        typeof rule.selectorText === "string" &&
        rule.selectorText.includes(selector)
    );
    let findKeyframesRule = sheet => findRule(sheet,rule =>
        typeof rule.name === "string" && rule.name === keyframesName &&
        typeof rule.appendRule === "function" &&
        typeof rule.deleteRule === "function"
    );
    let isSharedOutputPreserved = () => {
        let a = getMarkerSheets(rootA);
        let b = getMarkerSheets(rootB);
        return a.length === 1 && b.length === 1 &&
            a[0].sheet === sharedOutputSheet &&
            b[0].sheet === sharedOutputSheet;
    };
    let readBackgrounds = () => ({
        groupA:getComputedStyle(groupNodeA).backgroundColor,
        groupB:getComputedStyle(groupNodeB).backgroundColor,
        nestedA:getComputedStyle(nestedNodeA).backgroundColor,
        nestedB:getComputedStyle(nestedNodeB).backgroundColor
    });
    let setAnimationTimes = () => {
        for(let node of [animatedNodeA,animatedNodeB]) {
            let animation = node.getAnimations()[0];
            if(animation) {
                animation.pause();
                animation.currentTime = 5000;
            }
        }
    };
    let readAnimatedColors = () => ({
        a:getComputedStyle(animatedNodeA).color,
        b:getComputedStyle(animatedNodeB).color
    });
    let cleanup = () => {
        window.removeEventListener("ldm-rule-map-v1-event",onRuleIdentity,true);
        window.removeEventListener("ldm-sheet-dirty-v1-event",onSheetDirty,true);
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };
    let addCheck = (key,value) => { report.checks[key] = value === true; };

    try {
        progress("before-untracked-replaceSync");
        sourceSheet.replaceSync(
            "@media all { ." + groupClass + " { color: rgb(240 20 40); } }\n" +
            "." + parentClass + " { color: rgb(230 40 60); }\n" +
            "@keyframes " + keyframesName + " { from { color: rgb(240 20 40); } to { color: rgb(20 180 80); } }\n" +
            "." + animationClass + " { animation: " + keyframesName + " 10000ms linear both; }"
        );
        await waitFrames(2);
        report.preAdoption = {
            dirtyBatchCount:report.events.sheetDirtyBatches.length,
            identitySnapshotCount:report.events.ruleIdentitySnapshots.length
        };
        progress("pre-adoption-flush-completed",report.preAdoption);

        (document.body || document.documentElement).append(hostA,hostB);
        rootA = hostA.attachShadow({mode:"open"});
        rootB = hostB.attachShadow({mode:"open"});
        rootA.append(groupNodeA,parentNodeA,animatedNodeA);
        rootB.append(groupNodeB,parentNodeB,animatedNodeB);
        rootA.adoptedStyleSheets = [sourceSheet];
        rootB.adoptedStyleSheets = [sourceSheet];
        progress("source-adopted-by-both-roots");

        let ready = await waitUntil(() => {
            let a = getMarkerSheets(rootA);
            let b = getMarkerSheets(rootB);
            if(a.length === 1 && b.length === 1 && a[0].sheet === b[0].sheet) return {a:a[0],b:b[0]};
            return null;
        },3000);
        if(!ready) throw new Error("shared-output-not-ready");
        sharedOutputSheet = ready.a.sheet;
        sourceMediaRule = sourceSheet.cssRules[0];
        sourceParentRule = sourceSheet.cssRules[1];
        sourceKeyframesRule = sourceSheet.cssRules[2];
        outputMediaRule = findRule(sharedOutputSheet,rule =>
            rule.constructor?.name === "CSSMediaRule" ||
            typeof rule.conditionText === "string"
        );
        outputParentRule = findStyleRule(sharedOutputSheet,"." + parentClass);
        outputKeyframesRule = findKeyframesRule(sharedOutputSheet);
        report.initialContext = {
            sourceRules:{
                mediaFound:!!sourceMediaRule,
                mediaConstructor:sourceMediaRule?.constructor?.name || null,
                parentFound:!!sourceParentRule,
                parentSelector:sourceParentRule?.selectorText || null,
                keyframesFound:!!sourceKeyframesRule,
                keyframesName:sourceKeyframesRule?.name || null
            },
            outputRules:{
                mediaFound:!!outputMediaRule,
                mediaConstructor:outputMediaRule?.constructor?.name || null,
                mediaCondition:outputMediaRule?.conditionText || null,
                parentFound:!!outputParentRule,
                parentSelector:outputParentRule?.selectorText || null,
                keyframesFound:!!outputKeyframesRule,
                keyframesName:outputKeyframesRule?.name || null
            }
        };
        progress("initial-rule-context-resolved",report.initialContext);
        if(!sourceMediaRule || !sourceParentRule || !sourceKeyframesRule ||
            !outputMediaRule || !outputParentRule || !outputKeyframesRule) {
            throw new Error("initial-source-or-output-rule-context-unavailable:" + JSON.stringify(report.initialContext));
        }
        report.capabilities = {
            groupingInsertRule:typeof sourceMediaRule.insertRule === "function",
            groupingDeleteRule:typeof sourceMediaRule.deleteRule === "function",
            nestedStyleInsertRule:typeof sourceParentRule.insertRule === "function",
            nestedStyleDeleteRule:typeof sourceParentRule.deleteRule === "function",
            keyframesAppendRule:typeof sourceKeyframesRule.appendRule === "function",
            keyframesDeleteRule:typeof sourceKeyframesRule.deleteRule === "function"
        };
        if(!Object.values(report.capabilities).every(value => value === true)) {
            throw new Error("required-nested-or-keyframes-cssom-method-unavailable");
        }

        await waitFrames(2);
        setAnimationTimes();
        await waitFrames(2);
        report.fixture = {
            classNames:{groupClass,parentClass,childClass,animationClass,keyframesName},
            sourceAdoptedByBothRoots:
                rootA.adoptedStyleSheets.includes(sourceSheet) &&
                rootB.adoptedStyleSheets.includes(sourceSheet),
            sharedOutputIdentity:ready.a.sheet === ready.b.sheet,
            sourceRuleCounts:{
                topLevel:sourceSheet.cssRules.length,
                media:sourceMediaRule.cssRules.length,
                parent:sourceParentRule.cssRules.length,
                keyframes:sourceKeyframesRule.cssRules.length
            },
            outputMarker:ready.a.marker,
            outputRuleCounts:{
                topLevel:sharedOutputSheet.cssRules.length,
                media:outputMediaRule.cssRules?.length ?? null,
                parent:outputParentRule.cssRules?.length ?? null,
                keyframes:outputKeyframesRule.cssRules?.length ?? null
            },
            initialBackgrounds:readBackgrounds(),
            initialAnimatedColors:readAnimatedColors(),
            animationAvailable:!!animatedNodeA.getAnimations()[0] && !!animatedNodeB.getAnimations()[0]
        };
        progress("shared-output-ready",report.fixture);
        if(!report.fixture.animationAvailable) throw new Error("css-animation-not-ready");

        let runPhase = async (name,mutate,verify,expectedGenerationCount = null) => {
            let batchStart = report.events.sheetDirtyBatches.length;
            let snapshotStart = report.events.ruleIdentitySnapshots.length;
            let startedAt = Date.now();
            let phase = {name,startedAt,dirtyBatches:[],entries:[],identitySnapshots:[],checks:{},error:null};
            try {
                mutate();
                let batchObserved = await waitUntil(() =>
                    report.events.sheetDirtyBatches.length > batchStart,1200
                );
                let verified = batchObserved ? await waitUntil(() => verify(),2500) : null;
                await delay(120);
                phase.dirtyBatches = report.events.sheetDirtyBatches.slice(batchStart);
                phase.entries = phase.dirtyBatches.flatMap(batch => batch.entries);
                phase.identitySnapshots = report.events.ruleIdentitySnapshots.slice(snapshotStart);
                phase.verifiedOutput = verified || null;
                let entry = phase.entries.length === 1 ? phase.entries[0] : null;
                let matchingSnapshot = entry
                    ? phase.identitySnapshots.find(snapshot =>
                        snapshot.sheetID === entry.sheetID &&
                        snapshot.generation === entry.identityGeneration &&
                        snapshot.snapshotComplete === true
                    )
                    : null;
                phase.checks = {
                    exactlyOneDirtyBatch:phase.dirtyBatches.length === 1,
                    exactlyOneSheetEntry:phase.entries.length === 1,
                    entryIsStructural:
                        entry?.structureChanged === true &&
                        entry?.fullReplacement === false,
                    identitySnapshotComplete:!!matchingSnapshot,
                    sharedOutputSheetIdentityPreserved:isSharedOutputPreserved(),
                    mutationOutputVerified:!!verified
                };
            } catch(error) {
                phase.error = String(error);
                phase.checks = {
                    exactlyOneDirtyBatch:false,
                    exactlyOneSheetEntry:false,
                    entryIsStructural:false,
                    identitySnapshotComplete:false,
                    sharedOutputSheetIdentityPreserved:isSharedOutputPreserved(),
                    mutationOutputVerified:false
                };
            }
            report.phases.push(phase);
            for(let [key,value] of Object.entries(phase.checks)) addCheck(name + "_" + key,value);
            progress("phase-completed",{
                name,
                checks:phase.checks,
                entry:phase.entries[0] || null,
                snapshotCount:phase.identitySnapshots.length,
                verifiedOutput:phase.verifiedOutput,
                error:phase.error
            });
            return phase;
        };

        let initialGroupBackgrounds = readBackgrounds();
        let groupInsertIndex = sourceMediaRule.cssRules.length;
        let groupInsertPhase = await runPhase(
            "grouping_insert",
            () => sourceMediaRule.insertRule(
                "." + groupClass + "[data-r12-added] { background-color: rgb(40 140 200); }",
                groupInsertIndex
            ),
            () => {
                let outputRule = findStyleRule(sharedOutputSheet,"[data-r12-added]");
                let backgrounds = readBackgrounds();
                return outputRule &&
                    backgrounds.groupA !== initialGroupBackgrounds.groupA &&
                    backgrounds.groupB !== initialGroupBackgrounds.groupB &&
                    backgrounds.groupA === backgrounds.groupB
                    ? {outputRule:outputRule.cssText,backgrounds}
                    : null;
            }
        );
        addCheck("grouping_insert_sourceRuleCountCorrect",sourceMediaRule.cssRules.length === groupInsertIndex + 1);
        let groupDeleteIndex = Array.from(sourceMediaRule.cssRules).findIndex(rule =>
            rule.selectorText?.includes("[data-r12-added]")
        );
        let groupDeletePhase = await runPhase(
            "grouping_delete",
            () => {
                if(groupDeleteIndex < 0) throw new Error("inserted-grouping-rule-index-missing");
                sourceMediaRule.deleteRule(groupDeleteIndex);
            },
            () => {
                let outputRule = findStyleRule(sharedOutputSheet,"[data-r12-added]");
                let backgrounds = readBackgrounds();
                return !outputRule &&
                    backgrounds.groupA === initialGroupBackgrounds.groupA &&
                    backgrounds.groupB === initialGroupBackgrounds.groupB
                    ? {outputRuleRemoved:!outputRule,backgrounds}
                    : null;
            }
        );
        addCheck("grouping_delete_sourceRuleCountRestored",sourceMediaRule.cssRules.length === groupInsertIndex);

        let initialNestedBackgrounds = readBackgrounds();
        let nestedInsertIndex = sourceParentRule.cssRules.length;
        let nestedInsertPhase = await runPhase(
            "nested_style_insert",
            () => sourceParentRule.insertRule(
                "& > ." + childClass + " { background-color: rgb(40 140 200); }",
                nestedInsertIndex
            ),
            () => {
                let outputRule = findStyleRule(sharedOutputSheet,"." + childClass);
                let backgrounds = readBackgrounds();
                return outputRule &&
                    backgrounds.nestedA !== initialNestedBackgrounds.nestedA &&
                    backgrounds.nestedB !== initialNestedBackgrounds.nestedB &&
                    backgrounds.nestedA === backgrounds.nestedB
                    ? {outputRule:outputRule.cssText,backgrounds}
                    : null;
            }
        );
        addCheck("nested_style_insert_sourceRuleCountCorrect",sourceParentRule.cssRules.length === nestedInsertIndex + 1);
        let nestedDeleteIndex = Array.from(sourceParentRule.cssRules).findIndex(rule =>
            rule.selectorText?.includes("." + childClass)
        );
        let nestedDeletePhase = await runPhase(
            "nested_style_delete",
            () => {
                if(nestedDeleteIndex < 0) throw new Error("inserted-nested-rule-index-missing");
                sourceParentRule.deleteRule(nestedDeleteIndex);
            },
            () => {
                let outputRule = findStyleRule(sharedOutputSheet,"." + childClass);
                let backgrounds = readBackgrounds();
                return !outputRule &&
                    backgrounds.nestedA === initialNestedBackgrounds.nestedA &&
                    backgrounds.nestedB === initialNestedBackgrounds.nestedB
                    ? {outputRuleRemoved:!outputRule,backgrounds}
                    : null;
            }
        );
        addCheck("nested_style_delete_sourceRuleCountRestored",sourceParentRule.cssRules.length === nestedInsertIndex);

        let initialAnimatedColors = readAnimatedColors();
        let animationInsertPhase = await runPhase(
            "keyframes_append",
            () => sourceKeyframesRule.appendRule("50% { color: rgb(0 0 255); }"),
            async () => {
                setAnimationTimes();
                await waitFrames(2);
                let outputKeyframes = findKeyframesRule(sharedOutputSheet);
                let outputFrame = Array.from(outputKeyframes?.cssRules || []).find(rule =>
                    rule.keyText?.split(",").some(key => key.trim() === "50%")
                );
                let animatedColors = readAnimatedColors();
                return outputFrame &&
                    !!outputFrame.style?.getPropertyValue("color") &&
                    animatedColors.a !== initialAnimatedColors.a &&
                    animatedColors.b !== initialAnimatedColors.b &&
                    animatedColors.a === animatedColors.b
                    ? {outputFrame:outputFrame.cssText,animatedColors}
                    : null;
            }
        );
        addCheck("keyframes_append_sourceRuleCountCorrect",sourceKeyframesRule.cssRules.length === 3);
        let animationDeletePhase = await runPhase(
            "keyframes_delete",
            () => sourceKeyframesRule.deleteRule("50%"),
            async () => {
                setAnimationTimes();
                await waitFrames(2);
                let outputKeyframes = findKeyframesRule(sharedOutputSheet);
                let outputFrame = Array.from(outputKeyframes?.cssRules || []).find(rule =>
                    rule.keyText?.split(",").some(key => key.trim() === "50%")
                );
                let animatedColors = readAnimatedColors();
                return !outputFrame &&
                    animatedColors.a === initialAnimatedColors.a &&
                    animatedColors.b === initialAnimatedColors.b &&
                    animatedColors.a === animatedColors.b
                    ? {outputFrameRemoved:!outputFrame,animatedColors}
                    : null;
            }
        );
        addCheck("keyframes_delete_sourceRuleCountRestored",sourceKeyframesRule.cssRules.length === 2);

        addCheck("mainBuildCorrect",report.build.main === report.expectedBuild.main);
        addCheck("contentBuildCorrect",report.build.content === report.expectedBuild.content);
        addCheck("preAdoptionReplaceSyncProducedNoDirtyBatch",report.preAdoption.dirtyBatchCount === 0);
        addCheck("preAdoptionReplaceSyncProducedNoIdentitySnapshot",report.preAdoption.identitySnapshotCount === 0);
        addCheck("sourceAdoptedByBothRoots",report.fixture.sourceAdoptedByBothRoots);
        addCheck("sharedOutputInitiallyShared",report.fixture.sharedOutputIdentity);
        addCheck("cssomCapabilitiesAvailable",Object.values(report.capabilities).every(value => value === true));
        addCheck("animationAvailable",report.fixture.animationAvailable);
        addCheck("sharedOutputSheetIdentityPreservedAtEnd",isSharedOutputPreserved());
        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = report.pass ? "completed" : "diagnostic-completed";
        report.error = report.pass ? null :
            "Inspect each phase's structural batch, identity snapshot, and two-root output verification.";
        cleanup();
        progress("probe-completed",{
            phaseCount:report.phases.length,
            phasePassCount:report.phases.filter(phase =>
                Object.values(phase.checks).every(value => value === true)
            ).length,
            pass:report.pass
        });
        console.log("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12R2] Final report.",report);
        console.log("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12R2] Final report JSON.",JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12R2] Unhandled error.",error);
        console.error("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12R2] Final report JSON.",JSON.stringify(report));
    }
};
void runProbe().catch(error => console.error("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12R2] Fatal error.",error));