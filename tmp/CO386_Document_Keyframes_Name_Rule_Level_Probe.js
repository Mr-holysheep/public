// Run in the DevTools Main World Console with Content CO386 and MAIN MA19.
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
        test: "CO386 Document CSSKeyframesRule name Rule-level Update",
        build: { main: null, content: null },
        expectedBuild: {
            main: "LDM-MAIN-20261224-MA24",
            content: "LDM-CONTENT-20261223-CO386"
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
    let finish = () => {
        if(dirtyBatchListenerInstalled) {
            window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
            dirtyBatchListenerInstalled = false;
        }
        report.finishedAt = Date.now();
        console.log("[LDM CO386 DOCUMENT KEYFRAMES NAME RULE UPDATE]", report);
        console.log(report.pass
            ? "[LDM CO386 DOCUMENT KEYFRAMES NAME RULE UPDATE] ALL PASS"
            : "[LDM CO386 DOCUMENT KEYFRAMES NAME RULE UPDATE] HAS FAILURES");
        return report;
    };

    let requestId = "CO386-DOCUMENT-KEYFRAMES-NAME-" + Date.now();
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
            "[LDM CO386 Keyframes name] Build ID mismatch.\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        return finish();
    }
    if(!document.head || typeof CSSKeyframeRule !== "function" ||
        typeof CSSKeyframesRule !== "function") {
        report.stage = "fixture-support";
        report.error = "Document head or CSSKeyframeRule / CSSKeyframesRule support unavailable";
        return finish();
    }

    let previous = globalThis.__LDM_CO386_DOCUMENT_KEYFRAMES_NAME__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let oldName = "co349-old-" + suffix;
    let newName = "co349-new-" + suffix;
    let siblingSelector = ".co349-sibling-" + suffix;
    let styleElement = document.createElement("style");
    styleElement.id = "co349-keyframes-source-" + suffix;
    let sourceSheet = null;
    let sourceKeyframesRule = null;
    let sourceFirstRule = null;
    let sourceLastRule = null;
    let sourceSiblingRule = null;
    let cleanup = () => styleElement.remove();
    let state = {
        styleElement, sourceSheet, sourceKeyframesRule,
        sourceFirstRule, sourceLastRule, sourceSiblingRule, report, cleanup
    };
    globalThis.__LDM_CO386_DOCUMENT_KEYFRAMES_NAME__ = state;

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
    let getOutputKeyframesContainer = name => {
        let matches = getOutputRules().filter(rule =>
            rule?.name === name &&
            typeof rule.appendRule === "function" &&
            typeof rule.deleteRule === "function"
        );
        return matches.length === 1 ? matches[0] : null;
    };
    let getOutputKeyframeRule = (keyText, container) => {
        if(!container) return null;
        let matches = Array.from(container.cssRules || []).filter(rule =>
            typeof rule?.keyText === "string" && rule.keyText === keyText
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
    let collectSnapshot = name => {
        let container = getOutputKeyframesContainer(name);
        let firstRule = getOutputKeyframeRule("0%", container);
        let lastRule = getOutputKeyframeRule("100%", container);
        let siblingRule = getOutputSiblingRule();
        let sheets = getOutputSheets();
        if(!container || !firstRule || !lastRule || !siblingRule) return null;
        return {
            container,
            rules: [firstRule, lastRule],
            sheets,
            ruleTexts: [firstRule.cssText, lastRule.cssText],
            colors: [
                firstRule.style.getPropertyValue("color"),
                lastRule.style.getPropertyValue("color")
            ],
            siblingRule,
            siblingCssText: siblingRule.cssText
        };
    };

    try {
        report.stage = "fixture-setup";
        styleElement.textContent =
            "@keyframes " + oldName + " {" +
                "0% { color: rgb(25, 70, 115); }" +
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
        sourceLastRule = sourceKeyframesRule?.cssRules?.[1] || null;
        if(!(sourceKeyframesRule instanceof CSSKeyframesRule) ||
            !(sourceFirstRule instanceof CSSKeyframeRule) ||
            !(sourceLastRule instanceof CSSKeyframeRule) ||
            typeof sourceSiblingRule?.selectorText !== "string") {
            throw new Error("Fixture CSSKeyframesRule / CSSKeyframeRule / sibling structure was not created.");
        }
        state.sourceKeyframesRule = sourceKeyframesRule;
        state.sourceFirstRule = sourceFirstRule;
        state.sourceLastRule = sourceLastRule;
        state.sourceSiblingRule = sourceSiblingRule;

        let nameDescriptor = null;
        let nameSetterSource = "";
        try {
            nameDescriptor = Object.getOwnPropertyDescriptor(CSSKeyframesRule.prototype, "name");
            nameSetterSource = nameDescriptor?.set
                ? Function.prototype.toString.call(nameDescriptor.set)
                : "";
        } catch(error) {}
        report.nameMutationWrapper = {
            ownDescriptorFound: !!nameDescriptor,
            getterFound: typeof nameDescriptor?.get === "function",
            setterFound: typeof nameDescriptor?.set === "function",
            wrapperDetected: nameSetterSource.includes("ensureRuleIdentityForMutation") &&
                nameSetterSource.includes("recordRuleContentMutation"),
            setterSource: nameSetterSource.slice(0, 700)
        };
        if(!report.nameMutationWrapper.wrapperDetected) {
            throw new Error("CSSKeyframesRule.name mutation wrapper was not detected.");
        }

        report.stage = "stylesheet-insertion";
        if(!Array.from(document.styleSheets || []).includes(sourceSheet)) {
            throw new Error("Fixture CSSStyleSheet was not registered in document.styleSheets.");
        }
        report.stage = "initial-output";
        let initialReady = await waitUntil(() => {
            let snapshot = collectSnapshot(oldName);
            return snapshot &&
                Array.from(document.styleSheets || []).includes(sourceSheet) &&
                snapshot.colors.every(Boolean)
                ? snapshot : null;
        }, 3000);
        if(!initialReady) throw new Error("Initial @keyframes Output did not appear.");
        let initial = await waitUntilStable(() => collectSnapshot(oldName), 3000, 350);
        if(!initial) throw new Error("Initial Keyframes Output identities did not remain stable.");

        let firstOutputRuleBefore = initial.rules[0];
        let lastOutputRuleBefore = initial.rules[1];
        let outputKeyframesRuleBefore = initial.container;
        let outputSheetsBefore = initial.sheets;
        let firstCssTextBefore = initial.ruleTexts[0];
        let lastCssTextBefore = initial.ruleTexts[1];
        let siblingOutputRuleBefore = initial.siblingRule;
        let siblingCssTextBefore = initial.siblingCssText;
        let outputKeyframesSheetBefore = outputKeyframesRuleBefore.parentStyleSheet;
        let siblingOutputSheetBefore = siblingOutputRuleBefore.parentStyleSheet;
        let colorsBefore = initial.colors;

        report.initial = {
            outputSheetCount: initial.sheets.length,
            outputKeyframesRuleText: initial.container.cssText,
            outputKeyframeRuleTexts: initial.ruleTexts,
            outputColors: initial.colors,
            siblingOutputRuleText: siblingCssTextBefore,
            identityStableForMs: initial.stableForMs,
            identityStableSampleCount: initial.stableSampleCount,
            sourceKeyframesRuleIdentityCaptured: sourceKeyframesRule === sourceSheet.cssRules[0],
            sourceFirstRuleIdentityCaptured: sourceFirstRule === sourceKeyframesRule.cssRules[0],
            sourceLastRuleIdentityCaptured: sourceLastRule === sourceKeyframesRule.cssRules[1]
        };

        report.stage = "keyframes-name-mutation";
        dirtyBatchPayloads.length = 0;
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
        dirtyBatchListenerInstalled = true;
        sourceKeyframesRule.name = newName;
        let renamed = await waitUntil(() => {
            let current = collectSnapshot(newName);
            if(!current || getOutputKeyframesContainer(oldName) !== null ||
                sourceKeyframesRule.name !== newName) return null;
            return current;
        }, 3000);
        if(!renamed) throw new Error("Keyframes container name did not update in Output.");
        let finalStable = await waitUntilStable(() => collectSnapshot(newName), 3000, 300);
        if(!finalStable) throw new Error("Renamed Keyframes Output identities did not remain stable.");

        let matchingMutations = dirtyBatchPayloads.flatMap(payload =>
            (payload.entries || []).flatMap(entry =>
                (entry.ruleMutations || []).map(mutation => ({
                    ...mutation,
                    sheetID: entry.sheetID,
                    structureChanged: entry.structureChanged === true,
                    fullReplacement: entry.fullReplacement === true
                }))
            )
        );
        let nameMutations = matchingMutations.filter(mutation =>
            mutation.kind === "metadata" && mutation.field === "name"
        );

        report.nameMutation = {
            sourceKeyframesNameUpdated: sourceKeyframesRule.name === newName,
            sourceKeyframesRuleIdentityPreserved: sourceKeyframesRule === sourceSheet.cssRules[0],
            sourceFirstRuleIdentityPreserved: sourceFirstRule === sourceKeyframesRule.cssRules[0],
            sourceLastRuleIdentityPreserved: sourceLastRule === sourceKeyframesRule.cssRules[1],
            outputKeyframesNameUpdated: finalStable.container.name === newName,
            outputOldNameRemoved: getOutputKeyframesContainer(oldName) === null,
            exactlyOneOutputKeyframesContainer: getOutputRules().filter(rule =>
                rule?.name === newName &&
                typeof rule.appendRule === "function" &&
                typeof rule.deleteRule === "function"
            ).length === 1,
            outputKeyframesRuleIdentityPreserved: finalStable.container === outputKeyframesRuleBefore,
            firstOutputKeyframeRuleIdentityPreserved: finalStable.rules[0] === firstOutputRuleBefore,
            lastOutputKeyframeRuleIdentityPreserved: finalStable.rules[1] === lastOutputRuleBefore,
            firstOutputKeyframeCssTextPreserved: finalStable.ruleTexts[0] === firstCssTextBefore,
            lastOutputKeyframeCssTextPreserved: finalStable.ruleTexts[1] === lastCssTextBefore,
            outputColorsPreserved: finalStable.colors.every((value, index) => value === colorsBefore[index]),
            siblingOutputRuleIdentityPreserved: finalStable.siblingRule === siblingOutputRuleBefore,
            siblingOutputRuleCssTextPreserved: finalStable.siblingCssText === siblingCssTextBefore,
            keyframesOutputSheetIdentityPreserved:
                finalStable.container.parentStyleSheet === outputKeyframesSheetBefore,
            firstOutputKeyframeSheetIdentityPreserved:
                finalStable.rules[0].parentStyleSheet === outputKeyframesSheetBefore,
            lastOutputKeyframeSheetIdentityPreserved:
                finalStable.rules[1].parentStyleSheet === outputKeyframesSheetBefore,
            siblingOutputSheetIdentityPreserved:
                finalStable.siblingRule.parentStyleSheet === siblingOutputSheetBefore,
            outputSheetCollectionIdentityPreserved:
                finalStable.sheets.length === outputSheetsBefore.length &&
                outputSheetsBefore.every((sheet, index) => finalStable.sheets[index] === sheet),
            outputNameMutationReceived: nameMutations.length >= 1,
            nameMutationsAreNonStructural: nameMutations.length >= 1 &&
                nameMutations.every(mutation =>
                    mutation.structureChanged === false && mutation.fullReplacement === false
                ),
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

        report.checks = {
            buildIdsMatch:
                report.build.main === report.expectedBuild.main &&
                report.build.content === report.expectedBuild.content,
            cssKeyframesNameWrapperDetected: report.nameMutationWrapper.wrapperDetected,
            sourceStyleSheetPresent: Array.from(document.styleSheets || []).includes(sourceSheet),
            sourceKeyframesNameUpdated: report.nameMutation.sourceKeyframesNameUpdated,
            sourceKeyframesRuleIdentityPreserved: report.nameMutation.sourceKeyframesRuleIdentityPreserved,
            sourceFirstRuleIdentityPreserved: report.nameMutation.sourceFirstRuleIdentityPreserved,
            sourceLastRuleIdentityPreserved: report.nameMutation.sourceLastRuleIdentityPreserved,
            outputKeyframesNameUpdated: report.nameMutation.outputKeyframesNameUpdated,
            outputOldNameRemoved: report.nameMutation.outputOldNameRemoved,
            exactlyOneOutputKeyframesContainer: report.nameMutation.exactlyOneOutputKeyframesContainer,
            outputKeyframesRuleIdentityPreserved: report.nameMutation.outputKeyframesRuleIdentityPreserved,
            firstOutputKeyframeRuleIdentityPreserved: report.nameMutation.firstOutputKeyframeRuleIdentityPreserved,
            lastOutputKeyframeRuleIdentityPreserved: report.nameMutation.lastOutputKeyframeRuleIdentityPreserved,
            firstOutputKeyframeCssTextPreserved: report.nameMutation.firstOutputKeyframeCssTextPreserved,
            lastOutputKeyframeCssTextPreserved: report.nameMutation.lastOutputKeyframeCssTextPreserved,
            outputColorsPreserved: report.nameMutation.outputColorsPreserved,
            siblingOutputRuleIdentityPreserved: report.nameMutation.siblingOutputRuleIdentityPreserved,
            siblingOutputRuleCssTextPreserved: report.nameMutation.siblingOutputRuleCssTextPreserved,
            keyframesOutputSheetIdentityPreserved: report.nameMutation.keyframesOutputSheetIdentityPreserved,
            firstOutputKeyframeSheetIdentityPreserved: report.nameMutation.firstOutputKeyframeSheetIdentityPreserved,
            lastOutputKeyframeSheetIdentityPreserved: report.nameMutation.lastOutputKeyframeSheetIdentityPreserved,
            siblingOutputSheetIdentityPreserved: report.nameMutation.siblingOutputSheetIdentityPreserved,
            outputSheetCollectionIdentityPreserved: report.nameMutation.outputSheetCollectionIdentityPreserved,
            outputNameMutationReceived: report.nameMutation.outputNameMutationReceived,
            nameMutationsAreNonStructural: report.nameMutation.nameMutationsAreNonStructural
        };
        report.stage = Object.values(report.checks).every(Boolean) ? "completed" : "failed";
        report.pass = report.stage === "completed";
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2400) : null
        };
        report.failureSnapshot = {
            sourceKeyframesName: sourceKeyframesRule?.name || null,
            sourceKeyframesRuleIdentityPreserved: sourceKeyframesRule === sourceSheet?.cssRules?.[0],
            outputOldNameRules: getOutputRules().filter(rule =>
                rule?.name === oldName ||
                rule?.parentRule?.name === oldName
            ).map(rule => rule.cssText || rule.name || rule.keyText),
            outputNewNameRules: getOutputRules().filter(rule =>
                rule?.name === newName ||
                rule?.parentRule?.name === newName
            ).map(rule => rule.cssText || rule.name || rule.keyText),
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