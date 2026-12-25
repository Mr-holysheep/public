// Requires Content CO399 and MAIN MA18. Run in the DevTools Main World Console.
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
                current.rules.every((rule, index) => rule === previous.rules[index]) &&
                current.sheets.every((sheet, index) => sheet === previous.sheets[index]) &&
                current.ruleTexts.every((value, index) => value === previous.ruleTexts[index]) &&
                current.sheetRefs.every((sheet, index) => sheet === previous.sheetRefs[index]) &&
                current.computed.every((value, index) => value === previous.computed[index])) {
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
        test: "CO399 Document CSSStyleRule selectorText Owner Subtree Rule-level Update",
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
        console.log("[LDM CO399 DOCUMENT SELECTOR OWNER SUBTREE]", report);
        console.log(report.pass
            ? "[LDM CO399 DOCUMENT SELECTOR OWNER SUBTREE] ALL PASS"
            : "[LDM CO399 DOCUMENT SELECTOR OWNER SUBTREE] HAS FAILURES");
        return report;
    };
    let requestId = "CO399-DOCUMENT-SELECTOR-OWNER-SUBTREE-" + Date.now();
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
            "[LDM CO399 Owner Subtree] Build ID mismatch.\n" +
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

    let previous = globalThis.__LDM_CO399_DOCUMENT_SELECTOR_OWNER_SUBTREE__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let oldParentSelector = ".co345-parent-old-" + suffix;
    let newParentSelector = ".co345-parent-new-" + suffix;
    let childFragment = ".co345-child-" + suffix;
    let grandchildFragment = ".co345-grandchild-" + suffix;
    let externalSelector = ".co345-external-" + suffix;
    let siblingSelector = ".co345-sibling-" + suffix;
    let variableName = "--co345-accent-" + suffix;
    let target = document.createElement("div");
    let child = document.createElement("div");
    let grandchild = document.createElement("div");
    let external = document.createElement("div");
    let sibling = document.createElement("div");
    let sourceStyleElement = document.createElement("style");
    let dependentStyleElement = document.createElement("style");
    let sourceSheet = null;
    let dependentSheet = null;
    let sourceRule = null;
    let childSourceRule = null;
    let grandchildSourceRule = null;
    let cleanup = () => {
        sourceStyleElement.remove();
        dependentStyleElement.remove();
        target.remove();
        external.remove();
        sibling.remove();
    };
    let state = { target, child, grandchild, external, sibling, sourceSheet, dependentSheet, report, cleanup };
    globalThis.__LDM_CO399_DOCUMENT_SELECTOR_OWNER_SUBTREE__ = state;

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
    let collectStyleRules = (rules, output = []) => {
        for(let rule of Array.from(rules || [])) {
            if(rule?.style && typeof rule.selectorText === "string") output.push(rule);
            if(rule?.cssRules) collectStyleRules(rule.cssRules, output);
        }
        return output;
    };
    let getOutputRules = () => getOutputSheets().flatMap(sheet => {
        try {
            return collectStyleRules(Array.from(sheet.cssRules || []).slice(1));
        } catch(error) {
            return [];
        }
    });
    let getOneRule = (selector, property) => {
        let rules = getOutputRules().filter(rule =>
            rule.selectorText === selector &&
            rule.style.getPropertyValue(property) !== ""
        );
        return rules.length === 1 ? rules[0] : null;
    };
    let getOneRuleMatching = (predicate, property) => {
        let rules = getOutputRules().filter(rule =>
            predicate(rule.selectorText) &&
            rule.style.getPropertyValue(property) !== ""
        );
        return rules.length === 1 ? rules[0] : null;
    };
    let sameIdentitySet = (left, right) =>
        left.length === right.length && left.every(item => right.includes(item));
    let collectState = () => {
        let parentRule = getOneRule(oldParentSelector, "color");
        let childRule = getOneRuleMatching(selector =>
            selector.includes(oldParentSelector) && selector.includes(childFragment), "color");
        let grandchildRule = getOneRuleMatching(selector =>
            selector.includes(oldParentSelector) && selector.includes(grandchildFragment), "border-top-color");
        let externalRule = getOneRule(externalSelector, "color");
        let siblingRule = getOneRule(siblingSelector, "border-top-color");
        let rules = [parentRule, childRule, grandchildRule, externalRule, siblingRule];
        if(rules.some(rule => !rule)) return null;
        let subtreeRules = getOutputRules().filter(rule => rule.selectorText.includes(oldParentSelector));
        return {
            rules,
            subtreeRules,
            sheets: getOutputSheets(),
            ruleTexts: rules.map(rule => rule.cssText),
            sheetRefs: rules.map(rule => rule.parentStyleSheet),
            subtreeSelectors: subtreeRules.map(rule => rule.selectorText),
            subtreeCssTexts: subtreeRules.map(rule => rule.cssText),
            computed: [
                getComputedStyle(target).color,
                getComputedStyle(child).color,
                getComputedStyle(grandchild).borderTopColor,
                getComputedStyle(external).color,
                getComputedStyle(sibling).borderTopColor
            ]
        };
    };

    try {
        report.stage = "fixture-setup";
        target.className = oldParentSelector.slice(1);
        child.className = childFragment.slice(1);
        grandchild.className = grandchildFragment.slice(1);
        external.className = externalSelector.slice(1);
        sibling.className = siblingSelector.slice(1);
        target.style.cssText = "display:block; padding:2px;";
        child.style.cssText = "display:block; padding:2px;";
        grandchild.style.cssText = "display:block; padding:2px;";
        external.style.cssText = "display:block; padding:2px;";
        sibling.style.cssText = "display:block; padding:2px;";
        child.append(grandchild);
        target.append(child, external);
        document.body.append(target, sibling);

        sourceStyleElement.textContent =
            oldParentSelector + " {" +
                variableName + ": rgb(35 100 165);" +
                "color: var(" + variableName + ");" +
                "& " + childFragment + " {" +
                    "color: var(" + variableName + ");" +
                    "& " + grandchildFragment + " {" +
                        "border-top-color: rgb(45 155 100);" +
                        "border-top-style: solid;" +
                        "border-top-width: 2px;" +
                    "}" +
                "}" +
            "}";
        dependentStyleElement.textContent =
            externalSelector + " { color: var(" + variableName + "); }" +
            siblingSelector + " {" +
                "border-top-color: rgb(29 72 145);" +
                "border-top-style: solid;" +
                "border-top-width: 2px;" +
            "}";
        sourceStyleElement.id = "co345-owner-subtree-source-" + suffix;
        dependentStyleElement.id = "co345-owner-subtree-dependent-" + suffix;
        document.head.append(sourceStyleElement, dependentStyleElement);
        sourceSheet = sourceStyleElement.sheet;
        dependentSheet = dependentStyleElement.sheet;
        if(!sourceSheet || !dependentSheet) {
            throw new Error("Fixture Style elements did not create CSSStyleSheets.");
        }
        state.sourceSheet = sourceSheet;
        state.dependentSheet = dependentSheet;
        sourceRule = sourceSheet.cssRules[0];
        childSourceRule = sourceRule?.cssRules?.[0] || null;
        grandchildSourceRule = childSourceRule?.cssRules?.[0] || null;
        if(!sourceRule || !childSourceRule || !grandchildSourceRule) {
            throw new Error("Nested CSSStyleRule fixture was not parsed as expected.");
        }

        report.stage = "stylesheet-insertion";
        if(!Array.from(document.styleSheets || []).includes(sourceSheet) ||
            !Array.from(document.styleSheets || []).includes(dependentSheet)) {
            throw new Error("Fixture CSSStyleSheets were not registered in document.styleSheets.");
        }
        report.stage = "initial-output";
        let initialReady = await waitUntil(() => {
            let snapshot = collectState();
            return snapshot &&
                Array.from(document.styleSheets || []).includes(sourceSheet) &&
                Array.from(document.styleSheets || []).includes(dependentSheet) &&
                snapshot.computed.every(Boolean)
                ? snapshot : null;
        }, 3000);
        if(!initialReady) {
            throw new Error("Initial owner-subtree / external Alias Output did not appear.");
        }
        let initialAliasInheritanceMatches =
            initialReady.computed[0] === initialReady.computed[1] &&
            initialReady.computed[0] === initialReady.computed[3];
        if(!initialReady.computed.every(Boolean) || !initialAliasInheritanceMatches) {
            throw new Error("Initial CSS nesting / Alias inheritance Computed Styles were invalid: " +
                JSON.stringify(initialReady.computed));
        }
        let initial = await waitUntilStable(collectState, 3000, 350);
        if(!initial) throw new Error("Initial owner-subtree Output identities did not remain stable.");

        report.initial = {
            outputRuleCount: initial.rules.length,
            subtreeOutputRuleCount: initial.subtreeRules.length,
            selectors: initial.rules.map(rule => rule.selectorText),
            cssTexts: initial.rules.map(rule => rule.cssText),
            computed: initial.computed,
            identityStableForMs: initial.stableForMs,
            identityStableSampleCount: initial.stableSampleCount,
            nestedSourceRulesPresent: !!sourceRule.cssRules?.length &&
                !!childSourceRule.cssRules?.length,
            sourceRuleIdentityCaptured: sourceRule === sourceSheet.cssRules[0],
            childSourceRuleIdentityCaptured: childSourceRule === sourceRule.cssRules[0],
            grandchildSourceRuleIdentityCaptured: grandchildSourceRule === childSourceRule.cssRules[0]
        };
        let parentOutputRuleBefore = initial.rules[0];
        let childOutputRuleBefore = initial.rules[1];
        let grandchildOutputRuleBefore = initial.rules[2];
        let externalOutputRuleBefore = initial.rules[3];
        let siblingOutputRuleBefore = initial.rules[4];
        let parentOutputSheetBefore = parentOutputRuleBefore.parentStyleSheet;
        let childOutputSheetBefore = childOutputRuleBefore.parentStyleSheet;
        let grandchildOutputSheetBefore = grandchildOutputRuleBefore.parentStyleSheet;
        let externalOutputSheetBefore = externalOutputRuleBefore.parentStyleSheet;
        let siblingOutputSheetBefore = siblingOutputRuleBefore.parentStyleSheet;
        let initialOutputSheets = initial.sheets;
        let parentSelectorBefore = parentOutputRuleBefore.selectorText;
        let childSelectorBefore = childOutputRuleBefore.selectorText;
        let grandchildSelectorBefore = grandchildOutputRuleBefore.selectorText;
        let subtreeOutputRulesBefore = [...initial.subtreeRules];
        let subtreeRuleTextsBefore = [...initial.subtreeCssTexts];
        let subtreeSelectorsBefore = [...initial.subtreeSelectors];
        let externalRuleCssTextBefore = externalOutputRuleBefore.cssText;
        let siblingRuleCssTextBefore = siblingOutputRuleBefore.cssText;
        let computedBefore = [...initial.computed];

        report.sourceIdentityBefore = {
            sourceRulePrototypeMatched: Object.getPrototypeOf(sourceRule) === CSSStyleRule.prototype,
            sourceRuleParentSheetMatched: sourceRule.parentStyleSheet === sourceSheet,
            sourceSheetOwnerRuleIsNull: sourceSheet.ownerRule === null,
            childRuleIdentityCaptured: childSourceRule === sourceRule.cssRules[0],
            grandchildRuleIdentityCaptured: grandchildSourceRule === childSourceRule.cssRules[0]
        };

        report.stage = "selector-mutation";
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
        dirtyBatchListenerInstalled = true;
        sourceRule.selectorText = newParentSelector;
        target.className = newParentSelector.slice(1);

        let expectedChildSelector = childSelectorBefore.replace(oldParentSelector, newParentSelector);
        let expectedGrandchildSelector = grandchildSelectorBefore.replace(oldParentSelector, newParentSelector);
        let updated = await waitUntil(() => {
            let parentRule = getOneRule(newParentSelector, "color");
            let childRule = getOneRule(expectedChildSelector, "color");
            let grandchildRule = getOneRule(expectedGrandchildSelector, "border-top-color");
            let externalRule = getOneRule(externalSelector, "color");
            let siblingRule = getOneRule(siblingSelector, "border-top-color");
            if(!parentRule || !childRule || !grandchildRule || !externalRule || !siblingRule) return null;
            if(getOneRule(oldParentSelector, "color") ||
                getOutputRules().some(rule => rule.selectorText.includes(oldParentSelector))) return null;
            let computed = [
                getComputedStyle(target).color,
                getComputedStyle(child).color,
                getComputedStyle(grandchild).borderTopColor,
                getComputedStyle(external).color,
                getComputedStyle(sibling).borderTopColor
            ];
            if(computed.some((value, index) => value !== computedBefore[index])) return null;
            return { rules: [parentRule, childRule, grandchildRule, externalRule, siblingRule], computed };
        }, 3000);
        if(!updated) throw new Error("Owner-subtree selectors or Alias-dependent styles did not settle.");

        let subtreeOutputRulesAfter = getOutputRules().filter(rule => rule.selectorText.includes(newParentSelector));
        let expectedSubtreeSelectors = subtreeSelectorsBefore.map(selector =>
            selector.replace(oldParentSelector, newParentSelector)
        );
        let subtreeSelectorMappingPass = subtreeOutputRulesAfter.length === subtreeOutputRulesBefore.length &&
            subtreeOutputRulesBefore.every((rule, index) => {
                let expectedCssText = subtreeRuleTextsBefore[index].replace(oldParentSelector, newParentSelector);
                return subtreeOutputRulesAfter.includes(rule) &&
                    rule.selectorText === expectedSubtreeSelectors[index] &&
                    rule.cssText === expectedCssText;
            });
        let matchingMutations = dirtyBatchPayloads.flatMap(payload =>
            (payload.entries || []).flatMap(entry =>
                (entry.ruleMutations || []).map(mutation => ({
                    ...mutation,
                    sheetID: entry.sheetID,
                    structureChanged: entry.structureChanged === true,
                    fullReplacement: entry.fullReplacement === true
                }))
            )
        ).filter(mutation =>
            mutation.kind === "metadata" &&
            mutation.field === "selectorText"
        );

        report.selectorMutation = {
            sourceSelectorAfter: sourceRule.selectorText,
            sourceChildSelectorAfter: childSourceRule.selectorText,
            sourceGrandchildSelectorAfter: grandchildSourceRule.selectorText,
            outputSelectorsAfter: updated.rules.map(rule => rule.selectorText),
            expectedChildSelector,
            expectedGrandchildSelector,
            subtreeOutputRuleCountBefore: subtreeOutputRulesBefore.length,
            subtreeOutputRuleCountAfter: subtreeOutputRulesAfter.length,
            subtreeSelectorMappingPass,
            subtreeOutputRuleIdentityPreserved: sameIdentitySet(subtreeOutputRulesBefore, subtreeOutputRulesAfter),
            externalAliasOutputRuleIdentityPreserved: updated.rules[3] === externalOutputRuleBefore,
            externalAliasOutputRuleCssTextPreserved: updated.rules[3].cssText === externalRuleCssTextBefore,
            siblingOutputRuleIdentityPreserved: updated.rules[4] === siblingOutputRuleBefore,
            siblingOutputRuleCssTextPreserved: updated.rules[4].cssText === siblingRuleCssTextBefore,
            outputSheetIdentityPreserved: updated.rules.every((rule, index) =>
                rule.parentStyleSheet === [
                    parentOutputSheetBefore,
                    childOutputSheetBefore,
                    grandchildOutputSheetBefore,
                    externalOutputSheetBefore,
                    siblingOutputSheetBefore
                ][index]
            ),
            outputSheetCollectionIdentityPreserved:
                updated.rules.every((rule, index) => rule.parentStyleSheet === initialOutputSheets.find(sheet =>
                    sheet === [
                        parentOutputSheetBefore,
                        childOutputSheetBefore,
                        grandchildOutputSheetBefore,
                        externalOutputSheetBefore,
                        siblingOutputSheetBefore
                    ][index]
                )) &&
                getOutputSheets().length === initialOutputSheets.length &&
                initialOutputSheets.every((sheet, index) => getOutputSheets()[index] === sheet),
            oldParentSelectorOutputRemoved:
                !getOutputRules().some(rule => rule.selectorText.includes(oldParentSelector)),
            dirtyBatchPayloads: dirtyBatchPayloads.map(payload => ({
                batchId: payload.batchId || null,
                entries: (payload.entries || []).map(entry => ({
                    sheetID: entry.sheetID,
                    structureChanged: entry.structureChanged === true,
                    fullReplacement: entry.fullReplacement === true,
                    ruleMutations: entry.ruleMutations || []
                }))
            })),
            matchingMutations
        };

        report.stage = "final-assertions";
        report.checks = {
            buildIdsMatch:
                report.build.main === report.expectedBuild.main &&
                report.build.content === report.expectedBuild.content,
            sourceRuleIdentityPreserved: sourceRule === sourceSheet.cssRules[0],
            childSourceRuleIdentityPreserved: childSourceRule === sourceRule.cssRules[0],
            grandchildSourceRuleIdentityPreserved: grandchildSourceRule === childSourceRule.cssRules[0],
            bothSourceSheetsStillPresent:
                Array.from(document.styleSheets || []).includes(sourceSheet) &&
                Array.from(document.styleSheets || []).includes(dependentSheet),
            parentSelectorUpdated: updated.rules[0].selectorText === newParentSelector,
            childSelectorUpdated: updated.rules[1].selectorText === expectedChildSelector,
            grandchildSelectorUpdated: updated.rules[2].selectorText === expectedGrandchildSelector,
            oldParentSelectorOutputRemoved:
                !getOutputRules().some(rule => rule.selectorText.includes(oldParentSelector)),
            exactlyOneParentColorOutput: getOutputRules().filter(rule =>
                rule.selectorText === newParentSelector &&
                rule.style.getPropertyValue("color") !== ""
            ).length === 1,
            exactlyOneChildColorOutput: getOutputRules().filter(rule =>
                rule.selectorText === expectedChildSelector &&
                rule.style.getPropertyValue("color") !== ""
            ).length === 1,
            exactlyOneGrandchildBorderOutput: getOutputRules().filter(rule =>
                rule.selectorText === expectedGrandchildSelector &&
                rule.style.getPropertyValue("border-top-color") !== ""
            ).length === 1,
            subtreeOutputRuleIdentityPreserved:
                sameIdentitySet(subtreeOutputRulesBefore, subtreeOutputRulesAfter),
            subtreeSelectorMappingPass,
            externalAliasOutputRuleIdentityPreserved: updated.rules[3] === externalOutputRuleBefore,
            externalAliasOutputRuleCssTextPreserved: updated.rules[3].cssText === externalRuleCssTextBefore,
            siblingOutputRuleIdentityPreserved: updated.rules[4] === siblingOutputRuleBefore,
            siblingOutputRuleCssTextPreserved: updated.rules[4].cssText === siblingRuleCssTextBefore,
            outputSheetIdentityPreserved: updated.rules.every((rule, index) =>
                rule.parentStyleSheet === [
                    parentOutputSheetBefore,
                    childOutputSheetBefore,
                    grandchildOutputSheetBefore,
                    externalOutputSheetBefore,
                    siblingOutputSheetBefore
                ][index]
            ),
            outputSheetCollectionIdentityPreserved:
                getOutputSheets().length === initialOutputSheets.length &&
                initialOutputSheets.every((sheet, index) => getOutputSheets()[index] === sheet),
            initialComputedStylesCorrect:
                computedBefore.every(Boolean) &&
                computedBefore[0] === computedBefore[1] &&
                computedBefore[0] === computedBefore[3],
            computedStylesPreserved: updated.computed.every((value, index) => value === computedBefore[index]),
            selectorMetadataDirtyBatchReceived: matchingMutations.length === 1,
            selectorMetadataDirtyBatchIsNonStructural:
                matchingMutations.length === 1 &&
                matchingMutations[0].structureChanged === false &&
                matchingMutations[0].fullReplacement === false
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
            sourceChildSelector: childSourceRule?.selectorText || null,
            sourceGrandchildSelector: grandchildSourceRule?.selectorText || null,
            parentOutputRules: getOutputRules().filter(rule =>
                rule.selectorText.includes(oldParentSelector) ||
                rule.selectorText.includes(newParentSelector)
            ).map(rule => rule.cssText),
            externalOutputRules: getOutputRules().filter(rule =>
                rule.selectorText === externalSelector
            ).map(rule => rule.cssText),
            outputSheetCount: getOutputSheets().length,
            sourceRuleIdentityPreserved: sourceRule === sourceSheet.cssRules[0],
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
    cleanup();
    state.report = report;
    return finish();
})();