// Run in the DevTools Main World Console with Content CO395 and MAIN MA24.
(async () => {
    let waitUntil = async (callback, timeout = 3000) => {
        timeout = Math.min(Math.max(timeout, 0), 3000);
        let deadline = Date.now() + timeout;
        while(Date.now() <= deadline) {
            let result = callback();
            if(result) return result;
            await new Promise(resolve => setTimeout(resolve, 35));
        }
        return null;
    };
    let waitUntilStable = async (callback, timeout = 3000, quietMs = 300) => {
        timeout = Math.min(Math.max(timeout, 0), 3000);
        let deadline = Date.now() + timeout;
        let previous = null;
        let stableSince = 0;
        let stableSampleCount = 0;
        while(Date.now() <= deadline) {
            let current = callback();
            if(!current) {
                previous = null;
                stableSince = 0;
                stableSampleCount = 0;
            } else if(previous &&
                current.container === previous.container &&
                current.rules.length === previous.rules.length &&
                current.rules.every((rule, index) => rule === previous.rules[index]) &&
                current.sheets.length === previous.sheets.length &&
                current.sheets.every((sheet, index) => sheet === previous.sheets[index]) &&
                current.ruleTexts.every((value, index) => value === previous.ruleTexts[index]) &&
                current.colors.every((value, index) => value === previous.colors[index]) &&
                current.siblingRule === previous.siblingRule &&
                current.siblingCssText === previous.siblingCssText) {
                stableSampleCount++;
                if(Date.now() - stableSince >= quietMs) {
                    return { ...current, stableForMs: Date.now() - stableSince, stableSampleCount };
                }
            } else {
                previous = current;
                stableSince = Date.now();
                stableSampleCount = 1;
            }
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        return null;
    };

    let report = {
        test: "CO390 Document CSSKeyframesRule.deleteRule Rule-level Output Removal",
        build: { main: null, content: null },
        expectedBuild: {
            main: "LDM-MAIN-20261224-MA24",
            content: "LDM-CONTENT-20261225-CO395"
        },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let dirtyBatchPayloads = [];
    let dirtyBatchListenerInstalled = false;
    let dirtyBatchListener = event => {
        if(event.target !== window || event.bubbles || event.composed ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.channel === "ldm-sheet-dirty-v1" &&
                payload.type === "sheet-dirty-batch") dirtyBatchPayloads.push(payload);
        } catch(error) {}
    };
    let cleanup = () => styleElement?.remove();
    let finish = () => {
        if(dirtyBatchListenerInstalled) {
            window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
            dirtyBatchListenerInstalled = false;
        }
        report.finishedAt = Date.now();
        console.log("[LDM CO390 DOCUMENT KEYFRAMES DELETE RULE]", report);
        console.log(report.pass
            ? "[LDM CO390 DOCUMENT KEYFRAMES DELETE RULE] ALL PASS"
            : "[LDM CO390 DOCUMENT KEYFRAMES DELETE RULE] HAS FAILURES");
        return report;
    };

    let requestId = "CO390-DOCUMENT-KEYFRAMES-DELETE-" + Date.now();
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
    if(!handshake ||
        report.build.main !== report.expectedBuild.main ||
        report.build.content !== report.expectedBuild.content) {
        report.error = "Build ID mismatch";
        alert(
            "[LDM CO390 Keyframes deleteRule] Build ID mismatch.\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        return finish();
    }
    if(!document.head || typeof CSSKeyframeRule !== "function" ||
        typeof CSSKeyframesRule !== "function" ||
        typeof CSSKeyframesRule.prototype.deleteRule !== "function") {
        report.stage = "fixture-support";
        report.error = "CSSKeyframesRule.deleteRule support unavailable";
        return finish();
    }

    let previous = globalThis.__LDM_CO390_DOCUMENT_KEYFRAMES_DELETE__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let keyframesName = "co390-keyframes-" + suffix;
    let siblingSelector = ".co390-sibling-" + suffix;
    let styleElement = document.createElement("style");
    styleElement.id = "co390-keyframes-source-" + suffix;
    let sourceSheet = null;
    let sourceKeyframesRule = null;
    let sourceFirstRule = null;
    let sourceDeletedRule = null;
    let sourceLastRule = null;
    let sourceSiblingRule = null;
    let deletedOutputRuleBefore = null;
    let state = {
        styleElement, sourceSheet, sourceKeyframesRule,
        sourceFirstRule, sourceDeletedRule, sourceLastRule, sourceSiblingRule,
        report, cleanup
    };
    globalThis.__LDM_CO390_DOCUMENT_KEYFRAMES_DELETE__ = state;

    let getOutputSheets = () => {
        let sheets = [];
        let seen = new Set();
        let candidates = [];
        try {
            for(let sheet of Array.from(document.styleSheets || [])) candidates.push(sheet);
        } catch(error) {}
        try {
            for(let sheet of Array.from(document.adoptedStyleSheets || [])) candidates.push(sheet);
        } catch(error) {}
        for(let sheet of candidates) {
            if(seen.has(sheet)) continue;
            seen.add(sheet);
            try {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) sheets.push(sheet);
            } catch(error) {}
        }
        return sheets;
    };
    let collectRules = (rules, output = []) => {
        for(let rule of Array.from(rules || [])) {
            output.push(rule);
            if(rule?.cssRules) collectRules(rule.cssRules, output);
        }
        return output;
    };
    let getOutputRules = () => getOutputSheets().flatMap(sheet => {
        try {
            return collectRules(sheet.cssRules || []);
        } catch(error) {
            return [];
        }
    });
    let getOutputKeyframesContainer = () => {
        let matches = getOutputRules().filter(rule =>
            rule?.name === keyframesName &&
            typeof rule.appendRule === "function" &&
            typeof rule.deleteRule === "function"
        );
        return matches.length === 1 ? matches[0] : null;
    };
    let getOutputSiblingRule = () => {
        let matches = getOutputRules().filter(rule =>
            typeof rule?.selectorText === "string" &&
            rule.selectorText === siblingSelector &&
            rule.style?.getPropertyValue("border-top-color") !== ""
        );
        return matches.length === 1 ? matches[0] : null;
    };
    let collectSnapshot = () => {
        let container = getOutputKeyframesContainer();
        let rules = container ? Array.from(container.cssRules || []) : [];
        let siblingRule = getOutputSiblingRule();
        let sheets = getOutputSheets();
        if(!container || rules.length < 2 || !siblingRule) return null;
        return {
            container,
            rules,
            sheets,
            keyTexts: rules.map(rule => rule.keyText),
            ruleTexts: rules.map(rule => rule.cssText),
            colors: rules.map(rule => rule.style?.getPropertyValue("color") || ""),
            siblingRule,
            siblingCssText: siblingRule.cssText
        };
    };

    try {
        report.stage = "fixture-setup";
        styleElement.textContent =
            "@keyframes " + keyframesName + " {" +
                "0% { color: rgb(25, 70, 115); }" +
                "50% { color: rgb(85, 145, 205); }" +
                "100% { color: rgb(180, 130, 80); }" +
            "}" +
            siblingSelector + " { border-top-color: rgb(45, 155, 100); border-top-style: solid; border-top-width: 2px; }";
        document.head.append(styleElement);
        sourceSheet = styleElement.sheet;
        if(!sourceSheet) throw new Error("Fixture style element did not create a CSSStyleSheet.");
        state.sourceSheet = sourceSheet;
        sourceKeyframesRule = sourceSheet.cssRules[0];
        sourceSiblingRule = sourceSheet.cssRules[1];
        sourceFirstRule = sourceKeyframesRule?.cssRules?.[0] || null;
        sourceDeletedRule = sourceKeyframesRule?.cssRules?.[1] || null;
        sourceLastRule = sourceKeyframesRule?.cssRules?.[2] || null;
        if(!(sourceKeyframesRule instanceof CSSKeyframesRule) ||
            !(sourceFirstRule instanceof CSSKeyframeRule) ||
            !(sourceDeletedRule instanceof CSSKeyframeRule) ||
            !(sourceLastRule instanceof CSSKeyframeRule) ||
            sourceDeletedRule.keyText !== "50%" ||
            typeof sourceSiblingRule?.selectorText !== "string") {
            throw new Error("Fixture CSSKeyframesRule / CSSKeyframeRule / sibling structure was not created.");
        }
        state.sourceKeyframesRule = sourceKeyframesRule;
        state.sourceFirstRule = sourceFirstRule;
        state.sourceDeletedRule = sourceDeletedRule;
        state.sourceLastRule = sourceLastRule;
        state.sourceSiblingRule = sourceSiblingRule;

        report.stage = "initial-output";
        let initial = await waitUntil(() => {
            let snapshot = collectSnapshot();
            return snapshot &&
                Array.from(document.styleSheets || []).includes(sourceSheet) &&
                snapshot.keyTexts.join(",") === "0%,50%,100%" &&
                snapshot.colors.length === 3 &&
                snapshot.colors.every(Boolean)
                ? snapshot : null;
        }, 3000);
        if(!initial) throw new Error("Initial three-rule Keyframes Output did not appear.");
        let initialStable = await waitUntilStable(collectSnapshot, 3000, 300);
        if(!initialStable || initialStable.keyTexts.join(",") !== "0%,50%,100%") {
            throw new Error("Initial Keyframes Output identities did not remain stable.");
        }

        let firstOutputRuleBefore = initialStable.rules[0];
        deletedOutputRuleBefore = initialStable.rules[1];
        let lastOutputRuleBefore = initialStable.rules[2];
        let outputKeyframesRuleBefore = initialStable.container;
        let outputSheetsBefore = initialStable.sheets;
        let firstCssTextBefore = initialStable.ruleTexts[0];
        let deletedCssTextBefore = initialStable.ruleTexts[1];
        let lastCssTextBefore = initialStable.ruleTexts[2];
        let firstColorBefore = initialStable.colors[0];
        let deletedColorBefore = initialStable.colors[1];
        let lastColorBefore = initialStable.colors[2];
        let siblingOutputRuleBefore = initialStable.siblingRule;
        let siblingCssTextBefore = initialStable.siblingCssText;
        let outputSheetBefore = outputKeyframesRuleBefore.parentStyleSheet;

        report.initial = {
            outputSheetCount: initialStable.sheets.length,
            outputKeyTexts: initialStable.keyTexts,
            outputKeyframeRuleTexts: initialStable.ruleTexts,
            outputColors: initialStable.colors,
            siblingOutputRuleText: siblingCssTextBefore,
            identityStableForMs: initialStable.stableForMs,
            identityStableSampleCount: initialStable.stableSampleCount,
            sourceKeyframesRuleIdentityCaptured: sourceKeyframesRule === sourceSheet.cssRules[0],
            sourceFirstRuleIdentityCaptured: sourceFirstRule === sourceKeyframesRule.cssRules[0],
            sourceDeletedRuleIdentityCaptured: sourceDeletedRule === sourceKeyframesRule.cssRules[1],
            sourceLastRuleIdentityCaptured: sourceLastRule === sourceKeyframesRule.cssRules[2]
        };

        state.initialOutputSnapshot = {
            container: outputKeyframesRuleBefore,
            rules: [firstOutputRuleBefore, deletedOutputRuleBefore, lastOutputRuleBefore],
            sheets: [...outputSheetsBefore],
            sheet: outputSheetBefore,
            ruleTexts: [firstCssTextBefore, deletedCssTextBefore, lastCssTextBefore],
            colors: [firstColorBefore, deletedColorBefore, lastColorBefore],
            siblingRule: siblingOutputRuleBefore,
            siblingCssText: siblingCssTextBefore
        };
        report.stage = "delete-rule-mutation";
        state.mutationStartedAt = Date.now();
        dirtyBatchPayloads.length = 0;
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
        dirtyBatchListenerInstalled = true;
        sourceKeyframesRule.deleteRule("50%");

        let removed = await waitUntil(() => {
            let sourceRules = Array.from(sourceKeyframesRule.cssRules || []);
            let snapshot = collectSnapshot();
            return sourceRules.length === 2 &&
                sourceRules.every(rule => rule.keyText !== "50%") &&
                snapshot &&
                snapshot.rules.length === 2 &&
                snapshot.keyTexts.join(",") === "0%,100%"
                ? { sourceRules, snapshot } : null;
        }, 3000);
        if(!removed) throw new Error("Deleted 50% Keyframe Rule did not disappear from Output.");
        let finalStable = await waitUntilStable(collectSnapshot, 3000, 300);
        if(!finalStable || finalStable.keyTexts.join(",") !== "0%,100%") {
            throw new Error("Deleted Keyframes Output did not stabilize.");
        }

        let dirtyEntries = dirtyBatchPayloads.flatMap(payload =>
            (payload.entries || []).map(entry => ({
                batchId: payload.batchId || null,
                sheetID: entry.sheetID,
                structureChanged: entry.structureChanged === true,
                fullReplacement: entry.fullReplacement === true,
                ruleMutations: entry.ruleMutations || []
            }))
        );
        let structuralEntries = dirtyEntries.filter(entry => entry.structureChanged);
        let initialSnapshot = state.initialOutputSnapshot;

        report.mutation = {
            sourceKeyframesRuleIdentityPreserved: sourceKeyframesRule === sourceSheet.cssRules[0],
            sourceFirstRuleIdentityPreserved: sourceFirstRule === sourceKeyframesRule.cssRules[0],
            sourceLastRuleIdentityPreserved: sourceLastRule === sourceKeyframesRule.cssRules[1],
            sourceDeletedRuleNoLongerPresent:
                !Array.from(sourceKeyframesRule.cssRules || []).includes(sourceDeletedRule),
            sourceRuleCount: sourceKeyframesRule.cssRules.length,
            outputKeyframesRuleIdentityPreserved:
                finalStable.container === initialSnapshot.container,
            outputFirstRuleIdentityPreserved: finalStable.rules[0] === initialSnapshot.rules[0],
            outputLastRuleIdentityPreserved: finalStable.rules[1] === initialSnapshot.rules[2],
            outputDeletedRuleNoLongerPresent:
                !finalStable.rules.includes(deletedOutputRuleBefore),
            outputKeyTexts: finalStable.keyTexts,
            outputRuleCount: finalStable.rules.length,
            existingFirstRuleCssTextPreserved: finalStable.ruleTexts[0] === initialSnapshot.ruleTexts[0],
            existingLastRuleCssTextPreserved: finalStable.ruleTexts[1] === initialSnapshot.ruleTexts[2],
            existingColorsPreserved:
                finalStable.colors[0] === initialSnapshot.colors[0] &&
                finalStable.colors[1] === initialSnapshot.colors[2],
            siblingOutputRuleIdentityPreserved:
                finalStable.siblingRule === initialSnapshot.siblingRule,
            siblingOutputRuleCssTextPreserved:
                finalStable.siblingCssText === initialSnapshot.siblingCssText,
            outputSheetIdentityPreserved:
                finalStable.container.parentStyleSheet === initialSnapshot.sheet &&
                finalStable.rules.every(rule => rule.parentStyleSheet === initialSnapshot.sheet),
            outputSheetCollectionIdentityPreserved:
                finalStable.sheets.length === initialSnapshot.sheets.length &&
                initialSnapshot.sheets.every((sheet, index) => finalStable.sheets[index] === sheet),
            dirtyBatchCount: dirtyBatchPayloads.length,
            structuralEntryCount: structuralEntries.length,
            structuralMutationIsNotFullReplacement:
                structuralEntries.length === 1 &&
                structuralEntries.every(entry => entry.fullReplacement === false),
            dirtyEntries
        };

        report.checks = {
            buildIdsMatch:
                report.build.main === report.expectedBuild.main &&
                report.build.content === report.expectedBuild.content,
            sourceStyleSheetPresent: Array.from(document.styleSheets || []).includes(sourceSheet),
            deleteRuleMethodAvailable:
                typeof CSSKeyframesRule.prototype.deleteRule === "function",
            sourceKeyframesRuleIdentityPreserved:
                report.mutation.sourceKeyframesRuleIdentityPreserved,
            sourceFirstRuleIdentityPreserved:
                report.mutation.sourceFirstRuleIdentityPreserved,
            sourceLastRuleIdentityPreserved:
                report.mutation.sourceLastRuleIdentityPreserved,
            sourceDeletedRuleNoLongerPresent:
                report.mutation.sourceDeletedRuleNoLongerPresent,
            sourceRuleCount: report.mutation.sourceRuleCount === 2,
            outputKeyframesRuleIdentityPreserved:
                report.mutation.outputKeyframesRuleIdentityPreserved,
            outputFirstRuleIdentityPreserved:
                report.mutation.outputFirstRuleIdentityPreserved,
            outputLastRuleIdentityPreserved:
                report.mutation.outputLastRuleIdentityPreserved,
            outputDeletedRuleNoLongerPresent:
                report.mutation.outputDeletedRuleNoLongerPresent,
            outputKeyTexts:
                JSON.stringify(report.mutation.outputKeyTexts) === JSON.stringify(["0%", "100%"]),
            outputRuleCount: report.mutation.outputRuleCount === 2,
            existingFirstRuleCssTextPreserved:
                report.mutation.existingFirstRuleCssTextPreserved,
            existingLastRuleCssTextPreserved:
                report.mutation.existingLastRuleCssTextPreserved,
            existingColorsPreserved: report.mutation.existingColorsPreserved,
            siblingOutputRuleIdentityPreserved:
                report.mutation.siblingOutputRuleIdentityPreserved,
            siblingOutputRuleCssTextPreserved:
                report.mutation.siblingOutputRuleCssTextPreserved,
            outputSheetIdentityPreserved:
                report.mutation.outputSheetIdentityPreserved,
            outputSheetCollectionIdentityPreserved:
                report.mutation.outputSheetCollectionIdentityPreserved,
            dirtyBatchReceived: report.mutation.dirtyBatchCount === 1,
            structuralMutationReceived: report.mutation.structuralEntryCount === 1,
            structuralMutationIsNotFullReplacement:
                report.mutation.structuralMutationIsNotFullReplacement
        };
        report.stage = Object.values(report.checks).every(Boolean) ? "completed" : "failed";
        report.pass = report.stage === "completed";
        if(!report.pass) {
            report.error = "Output removal completed, but one or more identity / structural assertions failed.";
        }
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2200) : null
        };
        let currentContainer = getOutputKeyframesContainer();
        let currentRules = Array.from(currentContainer?.cssRules || []);
        let initialSnapshot = state.initialOutputSnapshot || null;
        report.failureSnapshot = {
            sourceKeyframesName: sourceKeyframesRule?.name || null,
            sourceRuleTexts: Array.from(sourceKeyframesRule?.cssRules || []).map(rule => rule.cssText),
            outputKeyframesRuleTexts: currentRules.map(rule => rule.cssText),
            outputKeyframesRuleCount: currentRules.length,
            outputContainerIdentityPreserved:
                !!initialSnapshot && currentContainer === initialSnapshot.container,
            outputExistingChildIdentitiesPreserved:
                !!initialSnapshot && [
                    initialSnapshot.rules[0],
                    initialSnapshot.rules[2]
                ].every(rule => currentRules.includes(rule)),
            outputSheetIdentityPreserved:
                !!initialSnapshot && currentContainer?.parentStyleSheet === initialSnapshot.sheet,
            outputSheetCollectionIdentityPreserved:
                !!initialSnapshot &&
                getOutputSheets().length === initialSnapshot.sheets.length &&
                initialSnapshot.sheets.every((sheet, index) => getOutputSheets()[index] === sheet),
            outputSiblingIdentityPreserved:
                !!initialSnapshot && getOutputSiblingRule() === initialSnapshot.siblingRule,
            outputSheetCount: getOutputSheets().length,
            dirtyBatchPayloads: dirtyBatchPayloads.map(payload => ({
                batchId: payload.batchId || null,
                entries: (payload.entries || []).map(entry => ({
                    sheetID: entry.sheetID,
                    structureChanged: entry.structureChanged === true,
                    fullReplacement: entry.fullReplacement === true,
                    ruleMutations: entry.ruleMutations || []
                }))
            }))
        };
        report.stage = "failed";
        report.pass = false;
    }
    state.report = report;
    return finish();
})();