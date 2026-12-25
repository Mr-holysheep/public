// Requires Content CO398 and MAIN MA18. Run this probe in the DevTools Main World Console.
// Verifies a simple CSSStyleRule.selectorText mutation updates one existing Output Rule in place.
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
                current.targetRule === previous.targetRule &&
                current.siblingRule === previous.siblingRule &&
                current.targetSheet === previous.targetSheet &&
                current.siblingSheet === previous.siblingSheet &&
                current.targetRuleCssText === previous.targetRuleCssText &&
                current.siblingRuleCssText === previous.siblingRuleCssText &&
                current.targetColor === previous.targetColor &&
                current.siblingBorderColor === previous.siblingBorderColor) {
                stableSampleCount++;
                if(Date.now() - stableSince >= quietMs) {
                    return {
                        ...current,
                        stableForMs: Date.now() - stableSince,
                        stableSampleCount
                    };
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
        test: "CO398 Document CSSStyleRule selectorText Rule-level Update",
        build: { main: null, content: null },
        expectedBuild: {
            main: "LDM-MAIN-20261224-MA24",
            content: "LDM-CONTENT-20261225-CO394"
        },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let dirtyBatchPayloads = [];
    let dirtyBatchListenerInstalled = false;
    let dirtyBatchListener = event => {
        if(event.target !== window ||
            event.bubbles ||
            event.composed ||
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
        console.log("[LDM CO398 DOCUMENT SELECTOR METADATA]", report);
        console.log(report.pass
            ? "[LDM CO398 DOCUMENT SELECTOR METADATA] ALL PASS"
            : "[LDM CO398 DOCUMENT SELECTOR METADATA] HAS FAILURES");
        return report;
    };
    let requestId = "CO398-DOCUMENT-SELECTOR-METADATA-" + Date.now();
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
        detail: requestId,
        bubbles: false,
        composed: false
    }));
    window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
        detail: requestId,
        bubbles: false,
        composed: false
    }));
    let handshake = await waitUntil(() => mainResponse && contentResponse, 1000);
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentHandler);
    report.build = {
        main: mainResponse?.buildId || "(no response)",
        content: contentResponse?.buildId || "(no response)"
    };
    let selectorDescriptor = null;
    let selectorSetterSource = "";
    try {
        selectorDescriptor = Object.getOwnPropertyDescriptor(CSSStyleRule.prototype, "selectorText");
        selectorSetterSource = selectorDescriptor?.set
            ? Function.prototype.toString.call(selectorDescriptor.set)
            : "";
    } catch(error) {}
    let styleMethodDescriptor = null;
    let styleMethodSource = "";
    try {
        styleMethodDescriptor = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, "setProperty");
        styleMethodSource = styleMethodDescriptor?.value
            ? Function.prototype.toString.call(styleMethodDescriptor.value)
            : "";
    } catch(error) {}
    report.metadataSetter = {
        ownDescriptorFound: !!selectorDescriptor,
        getterFound: typeof selectorDescriptor?.get === "function",
        setterFound: typeof selectorDescriptor?.set === "function",
        wrapperDetected: selectorSetterSource.includes("ensureRuleIdentityForMutation") &&
            selectorSetterSource.includes("recordRuleContentMutation"),
        setterSource: selectorSetterSource.slice(0, 700)
    };
    report.styleMutationWrapper = {
        ownDescriptorFound: !!styleMethodDescriptor,
        methodFound: typeof styleMethodDescriptor?.value === "function",
        wrapperDetected: styleMethodSource.includes("declarationOwnerByObject") &&
            styleMethodSource.includes("recordRuleContentMutation"),
        methodSource: styleMethodSource.slice(0, 700)
    };
    if(!handshake ||
        report.build.main !== report.expectedBuild.main ||
        report.build.content !== report.expectedBuild.content) {
        report.error = "Build ID mismatch";
        alert(
            "[LDM CO398 Document Selector Metadata] Build ID mismatch.\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        return finish();
    }
    if(!document.body || typeof CSSStyleSheet !== "function") {
        report.stage = "fixture-support";
        report.error = "Document body or Constructable Stylesheet support unavailable";
        return finish();
    }

    let previous = globalThis.__LDM_CO398_DOCUMENT_SELECTOR_METADATA__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let oldSelector = ".co344-target-old-" + suffix;
    let newSelector = ".co344-target-new-" + suffix;
    let siblingSelector = ".co344-sibling-" + suffix;
    let target = document.createElement("div");
    let sibling = document.createElement("div");
    let sourceSheet = new CSSStyleSheet();
    let sourceRule = null;
    let targetOutputRuleBefore = null;
    let siblingOutputRuleBefore = null;
    let initialOutputSheets = [];
    let initialTargetColor = null;
    let initialSiblingBorderColor = null;
    target.className = oldSelector.slice(1);
    sibling.className = siblingSelector.slice(1);
    target.textContent = "CO398 target";
    sibling.textContent = "CO398 sibling";
    target.style.cssText = "display:block; padding:2px;";
    sibling.style.cssText = "display:block; padding:2px;";
    sourceSheet.replaceSync(
        oldSelector + " { color: rgb(35 100 165); }" +
        siblingSelector + " { border-top-color: rgb(45 155 100); border-top-style: solid; border-top-width: 2px; }"
    );
    sourceRule = sourceSheet.cssRules[0];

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
    let collectStyleRules = (rules, targetRules = []) => {
        for(let rule of Array.from(rules || [])) {
            if(rule?.style && typeof rule.selectorText === "string") targetRules.push(rule);
            if(rule?.cssRules) collectStyleRules(rule.cssRules, targetRules);
        }
        return targetRules;
    };
    let getOutputRules = () => getOutputSheets().flatMap(sheet => {
        try {
            return collectStyleRules(Array.from(sheet.cssRules || []).slice(1));
        } catch(error) {
            return [];
        }
    });
    let getSelectorRules = selector =>
        getOutputRules().filter(rule => rule.selectorText === selector);
    let getOneOutputRule = (selector, property) => {
        let rules = getSelectorRules(selector).filter(rule =>
            rule.style.getPropertyValue(property) !== ""
        );
        return rules.length === 1 ? rules[0] : null;
    };
    let sameIdentityOrder = (actual, expected) =>
        actual.length === expected.length && actual.every((item, index) => item === expected[index]);
    let cleanup = () => {
        try {
            document.adoptedStyleSheets = Array.from(document.adoptedStyleSheets || [])
                .filter(sheet => sheet !== sourceSheet);
        } catch(error) {}
        target.remove();
        sibling.remove();
    };
    let state = {
        suffix,
        target,
        sibling,
        sourceSheet,
        sourceRule,
        report,
        cleanup
    };
    globalThis.__LDM_CO398_DOCUMENT_SELECTOR_METADATA__ = state;

    try {
        report.stage = "fixture-setup";
        document.body.append(target, sibling);
        document.adoptedStyleSheets = [
            ...Array.from(document.adoptedStyleSheets || []),
            sourceSheet
        ];

        report.stage = "initial-output";
        let initialReady = await waitUntil(() => {
            let targetRule = getOneOutputRule(oldSelector, "color");
            let siblingRule = getOneOutputRule(siblingSelector, "border-top-color");
            let outputSheets = getOutputSheets();
            let targetColor = getComputedStyle(target).color;
            let siblingBorderColor = getComputedStyle(sibling).borderTopColor;
            if(!document.adoptedStyleSheets.includes(sourceSheet) ||
                !targetRule || !siblingRule ||
                !outputSheets.length ||
                !targetColor || !siblingBorderColor) return null;
            return true;
        }, 3000);
        if(!initialReady) throw new Error("Initial target / sibling Output Rules did not appear.");

        // replaceSync() above is itself tracked as a structural stylesheet replacement.
        // Wait for that one-time fixture setup mutation and its Output reconciliation to settle
        // before capturing the identity baseline for selectorText.
        let initial = await waitUntilStable(() => {
            let targetRule = getOneOutputRule(oldSelector, "color");
            let siblingRule = getOneOutputRule(siblingSelector, "border-top-color");
            let outputSheets = getOutputSheets();
            let targetSheet = targetRule?.parentStyleSheet || null;
            let siblingSheet = siblingRule?.parentStyleSheet || null;
            let targetColor = getComputedStyle(target).color;
            let siblingBorderColor = getComputedStyle(sibling).borderTopColor;
            if(!document.adoptedStyleSheets.includes(sourceSheet) ||
                !targetRule || !siblingRule ||
                !targetSheet || !siblingSheet ||
                !outputSheets.includes(targetSheet) ||
                !outputSheets.includes(siblingSheet) ||
                !targetColor || !siblingBorderColor) return null;
            return {
                targetRule,
                siblingRule,
                targetSheet,
                siblingSheet,
                outputSheets,
                targetRuleCssText: targetRule.cssText,
                siblingRuleCssText: siblingRule.cssText,
                targetColor,
                siblingBorderColor
            };
        }, 3000, 350);
        if(!initial) throw new Error("Initial Output identity did not remain stable after fixture reconciliation.");

        targetOutputRuleBefore = initial.targetRule;
        siblingOutputRuleBefore = initial.siblingRule;
        let targetOutputSheetBefore = initial.targetSheet;
        let siblingOutputSheetBefore = initial.siblingSheet;
        initialOutputSheets = initial.outputSheets;
        initialTargetColor = initial.targetColor;
        initialSiblingBorderColor = initial.siblingBorderColor;
        let siblingRuleCssTextBefore = initial.siblingRuleCssText;

        report.mainWorldSheetDiagnostics = {
            sourceRulePrototypeMatched: Object.getPrototypeOf(sourceRule) === CSSStyleRule.prototype,
            sourceRuleConstructor: sourceRule?.constructor?.name || null,
            sourceSheetOwnerRuleIsNull: sourceSheet.ownerRule === null,
            sourceSheetOwnerRuleType: sourceSheet.ownerRule === null ? "null" : typeof sourceSheet.ownerRule,
            sourceParentSheetMatched: sourceRule.parentStyleSheet === sourceSheet
        };

        // Use a normal Declaration mutation as a control to distinguish a missing
        // stylesheet dirty pipeline from a selector-metadata-specific failure.
        report.stage = "style-mutation-control";
        dirtyBatchPayloads.length = 0;
        let controlColor = "rgb(200 30 50)";
        sourceRule.style.setProperty("color", controlColor);
        let controlBatchReceived = await waitUntil(() => dirtyBatchPayloads.length > 0, 1200);
        let controlPayloads = dirtyBatchPayloads.map(payload => ({
            batchId: payload.batchId || null,
            entries: Array.isArray(payload.entries) ? payload.entries.map(entry => ({
                sheetID: entry.sheetID,
                structureChanged: entry.structureChanged === true,
                fullReplacement: entry.fullReplacement === true,
                ruleMutations: entry.ruleMutations || []
            })) : []
        }));
        sourceRule.style.setProperty("color", "rgb(35 100 165)");
        let restoreBatchReceived = controlBatchReceived
            ? await waitUntil(() => dirtyBatchPayloads.length > controlPayloads.length, 1200)
            : false;
        let restoredControl = await waitUntil(() => {
            let targetRule = getOneOutputRule(oldSelector, "color");
            return targetRule?.cssText === initial.targetRuleCssText;
        }, 1200);
        let stableAfterControl = await waitUntilStable(() => {
            let targetRule = getOneOutputRule(oldSelector, "color");
            let siblingRule = getOneOutputRule(siblingSelector, "border-top-color");
            let targetSheet = targetRule?.parentStyleSheet || null;
            let siblingSheet = siblingRule?.parentStyleSheet || null;
            if(!targetRule || !siblingRule || !targetSheet || !siblingSheet) return null;
            return {
                targetRule,
                siblingRule,
                targetSheet,
                siblingSheet,
                outputSheets: getOutputSheets(),
                targetRuleCssText: targetRule.cssText,
                siblingRuleCssText: siblingRule.cssText,
                targetColor: getComputedStyle(target).color,
                siblingBorderColor: getComputedStyle(sibling).borderTopColor
            };
        }, 1500, 350);
        report.styleMutationControl = {
            batchReceived: controlBatchReceived,
            restoreBatchReceived,
            payloads: controlPayloads,
            payloadCountAfterRestore: dirtyBatchPayloads.length,
            outputRestoredToInitialCssText: restoredControl,
            outputIdentityStableAfterControl: !!stableAfterControl &&
                stableAfterControl.targetRule === targetOutputRuleBefore &&
                stableAfterControl.siblingRule === siblingOutputRuleBefore &&
                stableAfterControl.targetSheet === targetOutputSheetBefore &&
                stableAfterControl.siblingSheet === siblingOutputSheetBefore,
            stableForMs: stableAfterControl?.stableForMs ?? null
        };
        if(stableAfterControl) {
            targetOutputRuleBefore = stableAfterControl.targetRule;
            siblingOutputRuleBefore = stableAfterControl.siblingRule;
            targetOutputSheetBefore = stableAfterControl.targetSheet;
            siblingOutputSheetBefore = stableAfterControl.siblingSheet;
            initialOutputSheets = stableAfterControl.outputSheets;
            initialTargetColor = stableAfterControl.targetColor;
            initialSiblingBorderColor = stableAfterControl.siblingBorderColor;
            siblingRuleCssTextBefore = stableAfterControl.siblingRuleCssText;
        }
        dirtyBatchPayloads.length = 0;

        report.initial = {
            targetOutputRule: initial.targetRuleCssText,
            siblingOutputRule: siblingRuleCssTextBefore,
            outputSheetCount: initialOutputSheets.length,
            targetOutputSheetCount: initialOutputSheets.filter(sheet => sheet === targetOutputSheetBefore).length,
            siblingOutputSheetCount: initialOutputSheets.filter(sheet => sheet === siblingOutputSheetBefore).length,
            computedTargetColor: initialTargetColor,
            computedSiblingBorderColor: initialSiblingBorderColor,
            identityStableForMs: initial.stableForMs,
            identityStableSampleCount: initial.stableSampleCount,
            sourceRuleIdentityCaptured: sourceRule === sourceSheet.cssRules[0]
        };

        report.stage = "selector-mutation";
        dirtyBatchPayloads.length = 0;
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
        dirtyBatchListenerInstalled = true;
        sourceRule.selectorText = newSelector;
        target.className = newSelector.slice(1);
        let updated = await waitUntil(() => {
            let targetRule = getOneOutputRule(newSelector, "color");
            let siblingRule = getOneOutputRule(siblingSelector, "border-top-color");
            let outputSheets = getOutputSheets();
            let targetColor = getComputedStyle(target).color;
            let siblingBorderColor = getComputedStyle(sibling).borderTopColor;
            if(!targetRule ||
                getSelectorRules(oldSelector).length !== 0 ||
                !siblingRule ||
                targetColor !== initialTargetColor ||
                siblingBorderColor !== initialSiblingBorderColor) return null;
            return {
                targetRule,
                siblingRule,
                outputSheets,
                targetColor,
                siblingBorderColor
            };
        }, 3000);
        if(!updated) throw new Error("Updated selector did not settle with the expected computed styles.");

        report.selectorMutation = {
            sourceSelectorAfter: sourceRule.selectorText,
            outputSelectorAfter: updated.targetRule.selectorText,
            outputRuleAfter: updated.targetRule.cssText,
            computedTargetColorBefore: initialTargetColor,
            computedTargetColorAfter: updated.targetColor,
            targetOutputRuleIdentityPreserved: updated.targetRule === targetOutputRuleBefore,
            siblingOutputRuleIdentityPreserved: updated.siblingRule === siblingOutputRuleBefore,
            siblingOutputRuleCssTextPreserved: updated.siblingRule.cssText === siblingRuleCssTextBefore,
            targetOutputSheetIdentityPreserved: updated.targetRule.parentStyleSheet === targetOutputSheetBefore,
            siblingOutputSheetIdentityPreserved: updated.siblingRule.parentStyleSheet === siblingOutputSheetBefore,
            outputSheetIdentityPreserved:
                updated.targetRule.parentStyleSheet === targetOutputSheetBefore &&
                updated.siblingRule.parentStyleSheet === siblingOutputSheetBefore,
            outputSheetCollectionIdentityPreserved: sameIdentityOrder(updated.outputSheets, initialOutputSheets),
            oldSelectorOutputRuleCount: getSelectorRules(oldSelector).length,
            newSelectorOutputRuleCount: getSelectorRules(newSelector).length,
            dirtyBatchPayloads: dirtyBatchPayloads.map(payload => ({
                batchId: payload.batchId || null,
                entries: Array.isArray(payload.entries) ? payload.entries.map(entry => ({
                    sheetID: entry.sheetID,
                    structureChanged: entry.structureChanged === true,
                    fullReplacement: entry.fullReplacement === true,
                    ruleMutations: entry.ruleMutations || []
                })) : []
            }))
        };

        report.stage = "final-assertions";
        report.checks = {
            buildIdsMatch:
                report.build.main === report.expectedBuild.main &&
                report.build.content === report.expectedBuild.content,
            sourceRuleIdentityPreserved: sourceRule === sourceSheet.cssRules[0],
            sourceSheetStillAdopted: document.adoptedStyleSheets.includes(sourceSheet),
            outputSelectorUpdated: updated.targetRule.selectorText === newSelector,
            oldSelectorOutputRemoved: getSelectorRules(oldSelector).length === 0,
            exactlyOneNewSelectorOutput: getSelectorRules(newSelector).length === 1,
            computedTargetColorPreserved: updated.targetColor === initialTargetColor,
            targetOutputRuleIdentityPreserved: updated.targetRule === targetOutputRuleBefore,
            siblingOutputRuleIdentityPreserved: updated.siblingRule === siblingOutputRuleBefore,
            siblingOutputRuleCssTextPreserved: updated.siblingRule.cssText === siblingRuleCssTextBefore,
            siblingComputedStylePreserved: updated.siblingBorderColor === initialSiblingBorderColor,
            targetOutputSheetIdentityPreserved: updated.targetRule.parentStyleSheet === targetOutputSheetBefore,
            siblingOutputSheetIdentityPreserved: updated.siblingRule.parentStyleSheet === siblingOutputSheetBefore,
            outputSheetIdentityPreserved:
                updated.targetRule.parentStyleSheet === targetOutputSheetBefore &&
                updated.siblingRule.parentStyleSheet === siblingOutputSheetBefore
        };
        report.stage = Object.values(report.checks).every(Boolean) ? "completed" : "failed";
        report.pass = report.stage === "completed";
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2200) : null
        };
        report.failureSnapshot = {
            sourceSelector: sourceRule?.selectorText || null,
            oldSelectorRules: getSelectorRules(oldSelector).map(rule => rule.cssText),
            newSelectorRules: getSelectorRules(newSelector).map(rule => rule.cssText),
            siblingRules: getSelectorRules(siblingSelector).map(rule => rule.cssText),
            targetComputedColor: target.isConnected ? getComputedStyle(target).color : null,
            siblingComputedBorderColor: sibling.isConnected ? getComputedStyle(sibling).borderTopColor : null,
            outputSheetCount: getOutputSheets().length,
            sourceRuleIdentityPreserved: sourceRule === sourceSheet.cssRules[0],
            sourceParentSheetMatched: sourceRule?.parentStyleSheet === sourceSheet,
            dirtyBatchPayloads: dirtyBatchPayloads.map(payload => ({
                batchId: payload.batchId || null,
                entries: Array.isArray(payload.entries) ? payload.entries.map(entry => ({
                    sheetID: entry.sheetID,
                    structureChanged: entry.structureChanged === true,
                    fullReplacement: entry.fullReplacement === true,
                    ruleMutations: entry.ruleMutations || []
                })) : []
            })),
            metadataSetter: report.metadataSetter
        };
        report.stage = "failed";
        report.pass = false;
    }
    cleanup();
    state.report = report;
    return finish();
})();