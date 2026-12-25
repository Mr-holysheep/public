// Run in the DevTools Main World Console with Content CO391 and MAIN MA24.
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
    let waitUntilStable = async (callback, timeout = 3000, quietMs = 350) => {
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
                current.keyTexts.every((value, index) => value === previous.keyTexts[index]) &&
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
        test: "CO392 Document Keyframes Mixed Rule-level Output Integration",
        build: { main: null, content: null },
        expectedBuild: {
            main: "LDM-MAIN-20261224-MA24",
            content: "LDM-CONTENT-20261225-CO391"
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
    let styleElement = null;
    let cleanup = () => styleElement?.remove();
    let finish = () => {
        if(dirtyBatchListenerInstalled) {
            window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
            dirtyBatchListenerInstalled = false;
        }
        report.finishedAt = Date.now();
        console.log("[LDM CO392 DOCUMENT KEYFRAMES MIXED INTEGRATION]", report);
        console.log(report.pass
            ? "[LDM CO392 DOCUMENT KEYFRAMES MIXED INTEGRATION] ALL PASS"
            : "[LDM CO392 DOCUMENT KEYFRAMES MIXED INTEGRATION] HAS FAILURES");
        return report;
    };

    let requestId = "CO392-DOCUMENT-KEYFRAMES-MIXED-" + Date.now();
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
            "[LDM CO392 Keyframes mixed integration] Build ID mismatch.\n" +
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
        typeof CSSKeyframesRule.prototype.appendRule !== "function" ||
        typeof CSSKeyframesRule.prototype.deleteRule !== "function") {
        report.stage = "fixture-support";
        report.error = "Document head or CSSKeyframesRule / CSSKeyframeRule mutation support unavailable";
        return finish();
    }

    let previous = globalThis.__LDM_CO392_DOCUMENT_KEYFRAMES_MIXED__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let oldName = "co392-old-" + suffix;
    let newName = "co392-new-" + suffix;
    let siblingSelector = ".co392-sibling-" + suffix;
    styleElement = document.createElement("style");
    styleElement.id = "co392-keyframes-source-" + suffix;
    let sourceSheet = null;
    let sourceKeyframesRule = null;
    let sourceFirstRule = null;
    let sourceMiddleRule = null;
    let sourceDeletedRule = null;
    let sourceAppendedRule = null;
    let sourceSiblingRule = null;
    let state = {
        styleElement, sourceSheet, sourceKeyframesRule,
        sourceFirstRule, sourceMiddleRule, sourceDeletedRule, sourceAppendedRule,
        sourceSiblingRule, report, cleanup
    };
    globalThis.__LDM_CO392_DOCUMENT_KEYFRAMES_MIXED__ = state;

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
    let getOutputKeyframesContainers = name => getOutputRules().filter(rule =>
        rule?.name === name &&
        typeof rule.appendRule === "function" &&
        typeof rule.deleteRule === "function"
    );
    let getOutputKeyframesContainer = name => {
        let matches = getOutputKeyframesContainers(name);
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
    let collectSnapshot = name => {
        let container = getOutputKeyframesContainer(name);
        let rules = container ? Array.from(container.cssRules || []) : [];
        let siblingRule = getOutputSiblingRule();
        let sheets = getOutputSheets();
        if(!container || !siblingRule) return null;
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
            "@keyframes " + oldName + " {" +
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
        sourceMiddleRule = sourceKeyframesRule?.cssRules?.[1] || null;
        sourceDeletedRule = sourceKeyframesRule?.cssRules?.[2] || null;
        if(!(sourceKeyframesRule instanceof CSSKeyframesRule) ||
            !(sourceFirstRule instanceof CSSKeyframeRule) ||
            !(sourceMiddleRule instanceof CSSKeyframeRule) ||
            !(sourceDeletedRule instanceof CSSKeyframeRule) ||
            typeof sourceSiblingRule?.selectorText !== "string") {
            throw new Error("Fixture CSSKeyframesRule / CSSKeyframeRule / sibling structure was not created.");
        }
        state.sourceKeyframesRule = sourceKeyframesRule;
        state.sourceFirstRule = sourceFirstRule;
        state.sourceMiddleRule = sourceMiddleRule;
        state.sourceDeletedRule = sourceDeletedRule;
        state.sourceSiblingRule = sourceSiblingRule;

        let nameDescriptor = null;
        let keyTextDescriptor = null;
        try {
            nameDescriptor = Object.getOwnPropertyDescriptor(CSSKeyframesRule.prototype, "name");
            keyTextDescriptor = Object.getOwnPropertyDescriptor(CSSKeyframeRule.prototype, "keyText");
        } catch(error) {}
        report.wrapperSupport = {
            appendRuleAvailable: typeof CSSKeyframesRule.prototype.appendRule === "function",
            deleteRuleAvailable: typeof CSSKeyframesRule.prototype.deleteRule === "function",
            nameSetterAvailable: typeof nameDescriptor?.set === "function",
            keyTextSetterAvailable: typeof keyTextDescriptor?.set === "function"
        };
        if(!Object.values(report.wrapperSupport).every(Boolean)) {
            throw new Error("One or more Keyframes mutation entry points are unavailable.");
        }

        report.stage = "initial-output";
        let initial = await waitUntil(() => {
            let snapshot = collectSnapshot(oldName);
            return snapshot &&
                Array.from(document.styleSheets || []).includes(sourceSheet) &&
                snapshot.keyTexts.join(",") === "0%,50%,100%" &&
                snapshot.colors.length === 3 &&
                snapshot.colors.every(Boolean)
                ? snapshot : null;
        }, 3000);
        if(!initial) throw new Error("Initial three-rule Keyframes Output did not appear.");
        let initialStable = await waitUntilStable(() => collectSnapshot(oldName), 3000, 350);
        if(!initialStable || initialStable.keyTexts.join(",") !== "0%,50%,100%") {
            throw new Error("Initial Keyframes Output identities did not remain stable.");
        }

        let firstOutputRuleBefore = initialStable.rules[0];
        let middleOutputRuleBefore = initialStable.rules[1];
        let deletedOutputRuleBefore = initialStable.rules[2];
        let outputKeyframesRuleBefore = initialStable.container;
        let outputSheetsBefore = initialStable.sheets;
        let firstCssTextBefore = initialStable.ruleTexts[0];
        let middleCssTextBefore = initialStable.ruleTexts[1];
        let middleColorBefore = initialStable.colors[1];
        let firstColorBefore = initialStable.colors[0];
        let siblingOutputRuleBefore = initialStable.siblingRule;
        let siblingCssTextBefore = initialStable.siblingCssText;
        let outputSheetBefore = outputKeyframesRuleBefore.parentStyleSheet;

        report.initial = {
            outputSheetCount: initialStable.sheets.length,
            keyframeRuleTexts: initialStable.ruleTexts,
            outputColors: initialStable.colors,
            siblingOutputRuleText: siblingCssTextBefore,
            identityStableForMs: initialStable.stableForMs,
            identityStableSampleCount: initialStable.stableSampleCount,
            sourceKeyframesRuleIdentityCaptured: sourceKeyframesRule === sourceSheet.cssRules[0],
            sourceFirstRuleIdentityCaptured: sourceFirstRule === sourceKeyframesRule.cssRules[0],
            sourceMiddleRuleIdentityCaptured: sourceMiddleRule === sourceKeyframesRule.cssRules[1],
            sourceDeletedRuleIdentityCaptured: sourceDeletedRule === sourceKeyframesRule.cssRules[2]
        };
        state.initialOutputSnapshot = {
            container: outputKeyframesRuleBefore,
            rules: [firstOutputRuleBefore, middleOutputRuleBefore, deletedOutputRuleBefore],
            sheets: [...outputSheetsBefore],
            sheet: outputSheetBefore,
            ruleTexts: [firstCssTextBefore, middleCssTextBefore, deletedOutputRuleBefore.cssText],
            colors: [firstColorBefore, middleColorBefore, initialStable.colors[2]],
            siblingRule: siblingOutputRuleBefore,
            siblingCssText: siblingCssTextBefore
        };

        report.stage = "mixed-mutation";
        state.mutationStartedAt = Date.now();
        dirtyBatchPayloads.length = 0;
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
        dirtyBatchListenerInstalled = true;

        sourceFirstRule.style.setProperty("color", "rgb(35, 150, 220)");
        sourceMiddleRule.keyText = "60%";
        sourceKeyframesRule.appendRule("75% { color: rgb(35, 170, 90); }");
        sourceAppendedRule = sourceKeyframesRule.cssRules[3];
        state.sourceAppendedRule = sourceAppendedRule;
        sourceKeyframesRule.deleteRule("100%");
        sourceKeyframesRule.name = newName;

        if(sourceKeyframesRule.name !== newName ||
            sourceKeyframesRule.cssRules.length !== 3 ||
            sourceKeyframesRule.cssRules[0] !== sourceFirstRule ||
            sourceKeyframesRule.cssRules[1] !== sourceMiddleRule ||
            sourceKeyframesRule.cssRules[2] !== sourceAppendedRule ||
            sourceMiddleRule.keyText !== "60%" ||
            sourceAppendedRule.keyText !== "75%" ||
            Array.from(sourceKeyframesRule.cssRules).includes(sourceDeletedRule)) {
            throw new Error("Synchronous Source mixed mutations did not produce the expected final state.");
        }

        let appendedOutputCapture = await waitUntil(() => {
            let snapshot = collectSnapshot(newName);
            if(!snapshot || snapshot.keyTexts.join(",") !== "0%,60%,75%") return null;
            return {
                snapshot,
                appendedRule: snapshot.rules[2]
            };
        }, 3000);
        if(!appendedOutputCapture) {
            throw new Error("Mixed Output Keyframes state did not converge to renamed 0% / 60% / 75%.");
        }
        let finalStable = await waitUntilStable(() => collectSnapshot(newName), 3000, 350);
        if(!finalStable || finalStable.keyTexts.join(",") !== "0%,60%,75%") {
            throw new Error("Mixed Keyframes Output identities did not remain stable.");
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
        let contentMutations = dirtyEntries.flatMap(entry => entry.ruleMutations);
        let mutationKinds = contentMutations.map(item => item.kind + ":" + item.field);
        let initialSnapshot = state.initialOutputSnapshot;

        report.mutation = {
            sourceKeyframesNameUpdated: sourceKeyframesRule.name === newName,
            sourceKeyframesRuleIdentityPreserved: sourceKeyframesRule === sourceSheet.cssRules[0],
            sourceFirstRuleIdentityPreserved: sourceFirstRule === sourceKeyframesRule.cssRules[0],
            sourceMiddleRuleIdentityPreserved: sourceMiddleRule === sourceKeyframesRule.cssRules[1],
            sourceDeletedRuleNoLongerPresent:
                !Array.from(sourceKeyframesRule.cssRules || []).includes(sourceDeletedRule),
            sourceAppendedRuleIdentityPreserved:
                sourceKeyframesRule.cssRules[2] === sourceAppendedRule,
            sourceKeyTexts: Array.from(sourceKeyframesRule.cssRules || []).map(rule => rule.keyText),
            sourceRuleCount: sourceKeyframesRule.cssRules.length,
            outputKeyframesNameUpdated: finalStable.container.name === newName,
            outputOldNameRemoved: getOutputKeyframesContainer(oldName) === null,
            outputKeyframesRuleIdentityPreserved:
                finalStable.container === initialSnapshot.container,
            outputFirstRuleIdentityPreserved:
                finalStable.rules[0] === initialSnapshot.rules[0],
            outputMiddleRuleIdentityPreserved:
                finalStable.rules[1] === initialSnapshot.rules[1],
            outputDeletedRuleNoLongerPresent:
                !finalStable.rules.includes(initialSnapshot.rules[2]),
            outputAppendedRuleIdentityPreserved:
                finalStable.rules[2] === appendedOutputCapture.appendedRule,
            outputKeyTexts: finalStable.keyTexts,
            outputRuleCount: finalStable.rules.length,
            outputFirstRuleCssTextChanged:
                finalStable.ruleTexts[0] !== initialSnapshot.ruleTexts[0],
            outputFirstRuleColorChanged:
                finalStable.colors[0] !== initialSnapshot.colors[0],
            outputFirstRuleColorPresent: !!finalStable.colors[0],
            outputMiddleRuleCssTextHasUpdatedKeyText:
                finalStable.ruleTexts[1].includes("60%"),
            outputMiddleRuleStylePreserved:
                finalStable.colors[1] === initialSnapshot.colors[1],
            outputAppendedRuleColorPresent: !!finalStable.colors[2],
            outputSiblingRuleIdentityPreserved:
                finalStable.siblingRule === initialSnapshot.siblingRule,
            outputSiblingRuleCssTextPreserved:
                finalStable.siblingCssText === initialSnapshot.siblingCssText,
            outputSheetIdentityPreserved:
                finalStable.container.parentStyleSheet === initialSnapshot.sheet &&
                finalStable.rules.every(rule => rule.parentStyleSheet === initialSnapshot.sheet),
            outputSheetCollectionIdentityPreserved:
                finalStable.sheets.length === initialSnapshot.sheets.length &&
                initialSnapshot.sheets.every((sheet, index) => finalStable.sheets[index] === sheet),
            dirtyBatchCount: dirtyBatchPayloads.length,
            dirtyEntryCount: dirtyEntries.length,
            structuralEntryCount: structuralEntries.length,
            structuralMutationIsNotFullReplacement:
                structuralEntries.length === 1 &&
                structuralEntries.every(entry => entry.fullReplacement === false),
            contentMutationKinds: mutationKinds,
            styleMutationReceived:
                contentMutations.some(item => item.kind === "declaration" && item.field === "style"),
            keyTextMutationReceived:
                contentMutations.some(item => item.kind === "metadata" && item.field === "keyText"),
            nameMutationReceived:
                contentMutations.some(item => item.kind === "metadata" && item.field === "name"),
            dirtyEntries
        };

        report.checks = {
            buildIdsMatch:
                report.build.main === report.expectedBuild.main &&
                report.build.content === report.expectedBuild.content,
            appendRuleMethodAvailable: report.wrapperSupport.appendRuleAvailable,
            deleteRuleMethodAvailable: report.wrapperSupport.deleteRuleAvailable,
            nameSetterAvailable: report.wrapperSupport.nameSetterAvailable,
            keyTextSetterAvailable: report.wrapperSupport.keyTextSetterAvailable,
            sourceKeyframesNameUpdated: report.mutation.sourceKeyframesNameUpdated,
            sourceKeyframesRuleIdentityPreserved: report.mutation.sourceKeyframesRuleIdentityPreserved,
            sourceFirstRuleIdentityPreserved: report.mutation.sourceFirstRuleIdentityPreserved,
            sourceMiddleRuleIdentityPreserved: report.mutation.sourceMiddleRuleIdentityPreserved,
            sourceDeletedRuleNoLongerPresent: report.mutation.sourceDeletedRuleNoLongerPresent,
            sourceAppendedRuleIdentityPreserved: report.mutation.sourceAppendedRuleIdentityPreserved,
            sourceKeyTexts:
                JSON.stringify(report.mutation.sourceKeyTexts) === JSON.stringify(["0%", "60%", "75%"]),
            sourceRuleCount: report.mutation.sourceRuleCount === 3,
            outputKeyframesNameUpdated: report.mutation.outputKeyframesNameUpdated,
            outputOldNameRemoved: report.mutation.outputOldNameRemoved,
            outputKeyframesRuleIdentityPreserved: report.mutation.outputKeyframesRuleIdentityPreserved,
            outputFirstRuleIdentityPreserved: report.mutation.outputFirstRuleIdentityPreserved,
            outputMiddleRuleIdentityPreserved: report.mutation.outputMiddleRuleIdentityPreserved,
            outputDeletedRuleNoLongerPresent: report.mutation.outputDeletedRuleNoLongerPresent,
            outputAppendedRuleIdentityPreserved: report.mutation.outputAppendedRuleIdentityPreserved,
            outputKeyTexts:
                JSON.stringify(report.mutation.outputKeyTexts) === JSON.stringify(["0%", "60%", "75%"]),
            outputRuleCount: report.mutation.outputRuleCount === 3,
            outputFirstRuleCssTextChanged: report.mutation.outputFirstRuleCssTextChanged,
            outputFirstRuleColorChanged: report.mutation.outputFirstRuleColorChanged,
            outputFirstRuleColorPresent: report.mutation.outputFirstRuleColorPresent,
            outputMiddleRuleCssTextHasUpdatedKeyText: report.mutation.outputMiddleRuleCssTextHasUpdatedKeyText,
            outputMiddleRuleStylePreserved: report.mutation.outputMiddleRuleStylePreserved,
            outputAppendedRuleColorPresent: report.mutation.outputAppendedRuleColorPresent,
            outputSiblingRuleIdentityPreserved: report.mutation.outputSiblingRuleIdentityPreserved,
            outputSiblingRuleCssTextPreserved: report.mutation.outputSiblingRuleCssTextPreserved,
            outputSheetIdentityPreserved: report.mutation.outputSheetIdentityPreserved,
            outputSheetCollectionIdentityPreserved: report.mutation.outputSheetCollectionIdentityPreserved,
            singleDirtyBatch: report.mutation.dirtyBatchCount === 1 &&
                report.mutation.dirtyEntryCount === 1,
            singleStructuralEntry: report.mutation.structuralEntryCount === 1,
            structuralMutationIsNotFullReplacement:
                report.mutation.structuralMutationIsNotFullReplacement,
            styleMutationReceived: report.mutation.styleMutationReceived,
            keyTextMutationReceived: report.mutation.keyTextMutationReceived,
            nameMutationReceived: report.mutation.nameMutationReceived
        };
        report.stage = Object.values(report.checks).every(Boolean) ? "completed" : "failed";
        report.pass = report.stage === "completed";
        if(!report.pass) {
            report.error = "Mixed Output mutations completed, but one or more identity / content / batch assertions failed.";
        }
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2400) : null
        };
        let currentContainer = getOutputKeyframesContainer(newName) ||
            getOutputKeyframesContainer(oldName);
        let currentRules = Array.from(currentContainer?.cssRules || []);
        let initialSnapshot = state.initialOutputSnapshot || null;
        report.failureSnapshot = {
            sourceKeyframesName: sourceKeyframesRule?.name || null,
            sourceRuleTexts: Array.from(sourceKeyframesRule?.cssRules || []).map(rule => rule.cssText),
            outputKeyframesName: currentContainer?.name || null,
            outputKeyframeRuleTexts: currentRules.map(rule => rule.cssText),
            outputKeyframeRuleCount: currentRules.length,
            outputContainerIdentityPreserved:
                !!initialSnapshot && currentContainer === initialSnapshot.container,
            outputExistingFirstRuleIdentityPreserved:
                !!initialSnapshot && currentRules[0] === initialSnapshot.rules[0],
            outputExistingMiddleRuleIdentityPreserved:
                !!initialSnapshot && currentRules.includes(initialSnapshot.rules[1]),
            outputDeletedRuleNoLongerPresent:
                !!initialSnapshot && !currentRules.includes(initialSnapshot.rules[2]),
            outputSheetIdentityPreserved:
                !!initialSnapshot && currentContainer?.parentStyleSheet === initialSnapshot.sheet,
            outputSheetCollectionIdentityPreserved:
                !!initialSnapshot &&
                getOutputSheets().length === initialSnapshot.sheets.length &&
                initialSnapshot.sheets.every((sheet, index) => getOutputSheets()[index] === sheet),
            outputSiblingIdentityPreserved:
                !!initialSnapshot && getOutputSiblingRule() === initialSnapshot.siblingRule,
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