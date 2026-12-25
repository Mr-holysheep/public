// Run in the DevTools Main World Console after loading MAIN CO400 and the updated Content source.
(async () => {
    let waitUntil = async (callback, timeout = 3000) => {
        timeout = Math.min(Math.max(timeout, 0), 3000);
        let deadline = Date.now() + timeout;
        while(Date.now() <= deadline) {
            let result = callback();
            if(result) return result;
            await new Promise(resolve => setTimeout(resolve, 30));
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
                current.sheet === previous.sheet &&
                current.mediaRule === previous.mediaRule &&
                current.targetRule === previous.targetRule &&
                current.peerRule === previous.peerRule &&
                current.importantRule === previous.importantRule &&
                current.siblingRule === previous.siblingRule &&
                current.mediaText === previous.mediaText &&
                current.targetCssText === previous.targetCssText &&
                current.peerCssText === previous.peerCssText &&
                current.importantCssText === previous.importantCssText &&
                current.siblingCssText === previous.siblingCssText &&
                current.targetColor === previous.targetColor &&
                current.peerColor === previous.peerColor &&
                current.importantColor === previous.importantColor &&
                current.siblingColor === previous.siblingColor &&
                current.normalSheet === previous.normalSheet &&
                current.importantSheet === previous.importantSheet &&
                current.normalMedia === previous.normalMedia &&
                current.importantMedia === previous.importantMedia &&
                current.normalLayer === previous.normalLayer &&
                current.importantLayer === previous.importantLayer &&
                current.normalRule === previous.normalRule &&
                current.importantRule === previous.importantRule &&
                current.normalMediaText === previous.normalMediaText &&
                current.importantMediaText === previous.importantMediaText &&
                current.normalCssText === previous.normalCssText &&
                current.importantCssText === previous.importantCssText &&
                current.normalColor === previous.normalColor &&
                current.importantColor === previous.importantColor) {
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
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    let report = {
        test: "LDM CSSMediaRule MediaList mutation Rule-level Output",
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
    let dirtyBatches = [];
    let activationEvents = [];
    let dirtyBatchListenerInstalled = false;
    let activationListenerInstalled = false;
    let styleElement = null;
    let targetElement = null;
    let peerElement = null;
    let siblingElement = null;
    let importantElement = null;
    let nestedStyleElement = null;
    let nestedNormalElement = null;
    let nestedImportantElement = null;
    let nestedSourceMediaRule = null;
    let nestedSourceMediaList = null;
    let nestedInitial = null;
    let sourceMediaRule = null;
    let sourceMediaList = null;
    let initial = null;
    let cleanup = () => {
        if(dirtyBatchListenerInstalled) {
            window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
            dirtyBatchListenerInstalled = false;
        }
        if(activationListenerInstalled) {
            window.removeEventListener("ldm-sheet-activation-v1-event", activationListener);
            activationListenerInstalled = false;
        }
        styleElement?.remove();
        targetElement?.remove();
        peerElement?.remove();
        siblingElement?.remove();
        importantElement?.remove();
        nestedStyleElement?.remove();
        nestedNormalElement?.remove();
        nestedImportantElement?.remove();
    };
    let finish = () => {
        cleanup();
        report.finishedAt = Date.now();
        console.log("[LDM CO400 CSSMEDIA RULE-LEVEL MUTATION]", report);
        console.log(report.pass
            ? "[LDM CO400 CSSMEDIA RULE-LEVEL MUTATION] COMPLETE"
            : "[LDM CO400 CSSMEDIA RULE-LEVEL MUTATION] FAILED");
        return report;
    };
    let dirtyBatchListener = event => {
        if(event.target !== window || event.bubbles || event.composed ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.channel === "ldm-sheet-dirty-v1" &&
                payload.type === "sheet-dirty-batch") dirtyBatches.push(payload);
        } catch(error) {}
    };
    let activationListener = event => {
        if(event.target !== window || event.bubbles || event.composed ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.channel === "ldm-sheet-activation-v1" &&
                payload.type === "activation-changed") activationEvents.push(payload);
        } catch(error) {}
    };
    let findDescriptor = (prototype, property) => {
        let current = prototype;
        while(current) {
            let descriptor = Object.getOwnPropertyDescriptor(current, property);
            if(descriptor) return { owner: current, descriptor };
            current = Object.getPrototypeOf(current);
        }
        return null;
    };
    let getFunctionSource = fn => {
        if(typeof fn !== "function") return "";
        try { return Function.prototype.toString.call(fn); } catch(error) { return ""; }
    };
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
    let collectRuleRecords = (rules, ancestors = [], output = []) => {
        for(let rule of Array.from(rules || [])) {
            output.push({ rule, ancestors });
            let nestedRules = null;
            try { nestedRules = rule.cssRules || null; } catch(error) {}
            if(nestedRules?.length) {
                collectRuleRecords(nestedRules, [...ancestors, rule], output);
            }
        }
        return output;
    };
    let getOutputSnapshot = () => {
        let matches = [];
        for(let sheet of getOutputSheets()) {
            let records = collectRuleRecords(sheet.cssRules || []);
            let mediaRecords = records.filter(record =>
                record.rule?.constructor?.name === "CSSMediaRule"
            );
            for(let mediaRecord of mediaRecords) {
                let mediaRule = mediaRecord.rule;
                let childRecords = collectRuleRecords(
                    mediaRule.cssRules || [],
                    [...mediaRecord.ancestors, mediaRule]
                );
                let targetMatches = childRecords.filter(record =>
                    record.rule?.selectorText === targetSelector &&
                    record.rule?.style?.getPropertyValue("color") !== ""
                );
                let peerMatches = childRecords.filter(record =>
                    record.rule?.selectorText === peerSelector &&
                    record.rule?.style?.getPropertyValue("color") !== ""
                );
                let importantMatches = childRecords.filter(record =>
                    record.rule?.selectorText === importantSelector &&
                    record.rule?.style?.getPropertyValue("color") !== ""
                );
                if(targetMatches.length !== 1 || peerMatches.length !== 1 ||
                    importantMatches.length !== 1) continue;
                let siblingMatches = records.filter(record =>
                    record.rule?.selectorText === siblingSelector &&
                    record.rule?.style?.getPropertyValue("color") !== "" &&
                    !record.ancestors.includes(mediaRule)
                );
                if(siblingMatches.length !== 1) continue;
                let targetRule = targetMatches[0].rule;
                let peerRule = peerMatches[0].rule;
                let importantRule = importantMatches[0].rule;
                let siblingRule = siblingMatches[0].rule;
                matches.push({
                    sheet,
                    mediaRule,
                    targetRule,
                    peerRule,
                    importantRule,
                    siblingRule,
                    mediaText: mediaRule.media?.mediaText?.trim() || "",
                    targetCssText: targetRule.cssText,
                    peerCssText: peerRule.cssText,
                    importantCssText: importantRule.cssText,
                    siblingCssText: siblingRule.cssText,
                    targetColor: getComputedStyle(targetElement).color,
                    peerColor: getComputedStyle(peerElement).color,
                    importantColor: getComputedStyle(importantElement).color,
                    siblingColor: getComputedStyle(siblingElement).color
                });
            }
        }
        return matches.length === 1 ? matches[0] : null;
    };
    let inspectOutputIdentity = (reference, snapshot) => {
        let sheets = getOutputSheets();
        let allRecords = [];
        let sheetMarker = sheet => {
            try {
                return sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || null;
            } catch(error) {
                return null;
            }
        };
        let containsRule = (sheet, targetRule) => {
            try {
                return collectRuleRecords(sheet.cssRules || [])
                    .some(record => record.rule === targetRule);
            } catch(error) {
                return false;
            }
        };
        for(let sheet of sheets) {
            allRecords.push(...collectRuleRecords(sheet.cssRules || [])
                .map(record => ({ ...record, sheet })));
        }
        let countSelector = (records, selector, property) => records.filter(record =>
            record.rule?.selectorText === selector &&
            record.rule?.style?.getPropertyValue(property) !== ""
        );
        let mediaRecords = allRecords.filter(record =>
            record.rule?.constructor?.name === "CSSMediaRule"
        );
        let matchingContexts = [];
        for(let mediaRecord of mediaRecords) {
            let mediaRule = mediaRecord.rule;
            let childRecords = collectRuleRecords(
                mediaRule.cssRules || [],
                [...mediaRecord.ancestors, mediaRule]
            );
            let targetMatches = countSelector(childRecords, targetSelector, "color");
            let peerMatches = countSelector(childRecords, peerSelector, "color");
            let importantMatches = countSelector(childRecords, importantSelector, "color");
            let siblingMatches = countSelector(allRecords.filter(record =>
                !record.ancestors.includes(mediaRule)
            ), siblingSelector, "color");
            if(targetMatches.length === 1 && peerMatches.length === 1 &&
                importantMatches.length === 1 && siblingMatches.length === 1) {
                matchingContexts.push({
                    sheet: mediaRecord.sheet,
                    mediaRule,
                    targetRule: targetMatches[0].rule,
                    peerRule: peerMatches[0].rule,
                    importantRule: importantMatches[0].rule,
                    siblingRule: siblingMatches[0].rule
                });
            }
        }
        let uniqueContext = matchingContexts.length === 1
            ? matchingContexts[0]
            : null;
        let originalSheetRules = reference.sheet
            ? collectRuleRecords(reference.sheet.cssRules || [])
            : [];
        return {
            snapshotAvailable: !!snapshot,
            outputSheetCount: sheets.length,
            originalSheetStillListed: sheets.includes(reference.sheet),
            originalSheetMarker: sheetMarker(reference.sheet),
            originalRulesStillPresent: {
                mediaRule: originalSheetRules.some(record => record.rule === reference.mediaRule),
                targetRule: originalSheetRules.some(record => record.rule === reference.targetRule),
                peerRule: originalSheetRules.some(record => record.rule === reference.peerRule),
                importantRule: originalSheetRules.some(record => record.rule === reference.importantRule),
                siblingRule: originalSheetRules.some(record => record.rule === reference.siblingRule)
            },
            candidateCounts: {
                mediaRules: mediaRecords.length,
                targetColorRules: countSelector(allRecords, targetSelector, "color").length,
                peerColorRules: countSelector(allRecords, peerSelector, "color").length,
                importantColorRules: countSelector(allRecords, importantSelector, "color").length,
                siblingColorRules: countSelector(allRecords, siblingSelector, "color").length,
                completeContexts: matchingContexts.length
            },
            matchingContextIdentity: uniqueContext ? {
                sheet: uniqueContext.sheet === reference.sheet,
                mediaRule: uniqueContext.mediaRule === reference.mediaRule,
                targetRule: uniqueContext.targetRule === reference.targetRule,
                peerRule: uniqueContext.peerRule === reference.peerRule,
                importantRule: uniqueContext.importantRule === reference.importantRule,
                siblingRule: uniqueContext.siblingRule === reference.siblingRule
            } : null,
            matchingContextSummary: matchingContexts.slice(0, 3).map(context => ({
                sheetMarker: sheetMarker(context.sheet),
                mediaText: context.mediaRule.media?.mediaText?.trim() || "",
                sheetIsInitial: context.sheet === reference.sheet
            }))
        };
    };

    let getNestedOutputSnapshot = () => {
        let normalMatches = [];
        let importantMatches = [];
        for(let sheet of getOutputSheets()) {
            let records = collectRuleRecords(sheet.cssRules || []);
            for(let record of records) {
                if(record.rule?.selectorText === nestedNormalSelector &&
                    record.rule?.style?.getPropertyValue("color") !== "") {
                    normalMatches.push({ sheet, record });
                }
                if(record.rule?.selectorText === nestedImportantSelector &&
                    record.rule?.style?.getPropertyValue("color") !== "") {
                    importantMatches.push({ sheet, record });
                }
            }
        }
        if(normalMatches.length !== 1 || importantMatches.length !== 1) return null;
        let normalRecord = normalMatches[0];
        let importantRecord = importantMatches[0];
        let normalMedia = normalRecord.record.ancestors
            .filter(rule => rule?.constructor?.name === "CSSMediaRule").at(-1) || null;
        let importantMedia = importantRecord.record.ancestors
            .filter(rule => rule?.constructor?.name === "CSSMediaRule").at(-1) || null;
        if(!normalMedia || !importantMedia) return null;
        return {
            normalSheet: normalRecord.sheet,
            importantSheet: importantRecord.sheet,
            normalMedia,
            importantMedia,
            normalLayer: normalMedia.parentRule || null,
            importantLayer: importantMedia.parentRule || null,
            normalRule: normalRecord.record.rule,
            importantRule: importantRecord.record.rule,
            normalMediaText: normalMedia.media?.mediaText?.trim() || "",
            importantMediaText: importantMedia.media?.mediaText?.trim() || "",
            normalCssText: normalRecord.record.rule.cssText,
            importantCssText: importantRecord.record.rule.cssText,
            normalColor: getComputedStyle(nestedNormalElement).color,
            importantColor: getComputedStyle(nestedImportantElement).color
        };
    };
    let findMediaTextBatch = startIndex => dirtyBatches.slice(startIndex).find(payload =>
        payload.entries?.some(entry =>
            entry.ruleMutations?.some(mutation =>
                mutation.kind === "metadata" && mutation.field === "mediaText"
            )
        )
    ) || null;

    let verifyMediaMutation = async mutation => {
        let dirtyBatchStart = dirtyBatches.length;
        let activationStart = activationEvents.length;
        mutation();
        let expectedMediaText = sourceMediaList.mediaText.trim();
        let mediaBatch = await waitUntil(() => findMediaTextBatch(dirtyBatchStart), 3000);
        let updated = await waitUntil(() => {
            let current = getOutputSnapshot();
            return current &&
                current.mediaText === expectedMediaText &&
                current.sheet === initial.sheet &&
                current.mediaRule === initial.mediaRule &&
                current.targetRule === initial.targetRule &&
                current.peerRule === initial.peerRule &&
                current.importantRule === initial.importantRule &&
                current.siblingRule === initial.siblingRule &&
                current.targetCssText === initial.targetCssText &&
                current.peerCssText === initial.peerCssText &&
                current.importantCssText === initial.importantCssText &&
                current.siblingCssText === initial.siblingCssText &&
                current.targetColor === initial.targetColor &&
                current.peerColor === initial.peerColor &&
                current.importantColor === initial.importantColor &&
                current.siblingColor === initial.siblingColor
                ? current : null;
        }, 3000);
        let mediaBatchEntries = mediaBatch?.entries?.filter(entry =>
            entry.ruleMutations?.some(item =>
                item.kind === "metadata" && item.field === "mediaText"
            )
        ) || [];
        return {
            expectedMediaText,
            mediaBatch,
            updated,
            mediaBatchEntries,
            checks: {
                sourceMediaConditionUpdated: sourceMediaList.mediaText.trim() === expectedMediaText,
                metadataMediaTextDirtyBatchObserved: !!mediaBatch,
                mediaConditionActivationFallbackNotUsed: activationEvents.length === activationStart,
                outputMediaConditionUpdated: !!updated,
                outputMediaContainerIdentityPreserved:
                    !!updated && updated.mediaRule === initial.mediaRule,
                outputTargetRuleIdentityPreserved:
                    !!updated && updated.targetRule === initial.targetRule,
                outputPeerRuleIdentityPreserved:
                    !!updated && updated.peerRule === initial.peerRule,
                outputImportantRuleIdentityPreserved:
                    !!updated && updated.importantRule === initial.importantRule,
                outputSiblingRuleIdentityPreserved:
                    !!updated && updated.siblingRule === initial.siblingRule,
                outputSheetIdentityPreserved:
                    !!updated && updated.sheet === initial.sheet,
                outputChildCssTextPreserved:
                    !!updated &&
                    updated.targetCssText === initial.targetCssText &&
                    updated.peerCssText === initial.peerCssText &&
                    updated.importantCssText === initial.importantCssText,
                outputSiblingCssTextPreserved:
                    !!updated && updated.siblingCssText === initial.siblingCssText,
                computedColorsPreserved:
                    !!updated &&
                    updated.targetColor === initial.targetColor &&
                    updated.peerColor === initial.peerColor &&
                    updated.importantColor === initial.importantColor &&
                    updated.siblingColor === initial.siblingColor,
                dirtyBatchNotStructural:
                    mediaBatchEntries.length > 0 &&
                    mediaBatchEntries.every(entry => entry.structureChanged === false),
                dirtyBatchNotFullReplacement:
                    mediaBatchEntries.length > 0 &&
                    mediaBatchEntries.every(entry => entry.fullReplacement === false)
            }
        };
    };

    let previous = window.__LDM_CO400_CSSMEDIA_PROBE__;
    previous?.cleanup?.();
    let suffix = Date.now().toString(36);
    let targetSelector = ".ldm-media-target-" + suffix;
    let peerSelector = ".ldm-media-peer-" + suffix;
    let siblingSelector = ".ldm-media-sibling-" + suffix;
    let importantSelector = ".ldm-media-important-" + suffix;
    let nestedLayerName = "ldm_media_layer_" + suffix.replace(/[^a-z0-9_-]/gi, "");
    let nestedNormalSelector = ".ldm-media-layer-normal-" + suffix;
    let nestedImportantSelector = ".ldm-media-layer-important-" + suffix;
    let originalMediaText = "screen";
    let nextMediaText = "screen and (min-width: 1px)";
    let nestedNextMediaText = "screen and (min-width: 2px)";
    styleElement = document.createElement("style");
    styleElement.id = "ldm-media-rule-probe-" + suffix;
    nestedStyleElement = document.createElement("style");
    nestedStyleElement.id = "ldm-media-layer-rule-probe-" + suffix;
    nestedStyleElement.textContent =
        "@layer " + nestedLayerName + " {" +
            "@media " + originalMediaText + " {" +
                nestedNormalSelector + " { color: rgb(67, 89, 101); }" +
                nestedImportantSelector + " { color: rgb(78, 90, 112) !important; }" +
            "}" +
        "}";
    styleElement.textContent =
        "@media " + originalMediaText + " {" +
            targetSelector + " { color: rgb(12, 34, 56); background-color: rgb(65, 87, 109); }" +
            peerSelector + " { color: rgb(23, 45, 67); }" +
            importantSelector + " { color: rgb(45, 67, 89) !important; background-color: rgb(87, 109, 131) !important; }" +
        "}" +
        siblingSelector + " { color: rgb(34, 56, 78); }";
    targetElement = document.createElement("div");
    peerElement = document.createElement("div");
    siblingElement = document.createElement("div");
    importantElement = document.createElement("div");
    nestedNormalElement = document.createElement("div");
    nestedImportantElement = document.createElement("div");
    targetElement.className = targetSelector.slice(1);
    peerElement.className = peerSelector.slice(1);
    siblingElement.className = siblingSelector.slice(1);
    importantElement.className = importantSelector.slice(1);
    nestedNormalElement.className = nestedNormalSelector.slice(1);
    nestedImportantElement.className = nestedImportantSelector.slice(1);
    targetElement.textContent = "Media target";
    peerElement.textContent = "Media peer";
    siblingElement.textContent = "Media sibling";
    importantElement.textContent = "Important media child";
    nestedNormalElement.textContent = "Layer nested normal";
    nestedImportantElement.textContent = "Layer nested important";
    for(let element of [
        targetElement,
        peerElement,
        siblingElement,
        importantElement,
        nestedNormalElement,
        nestedImportantElement
    ]) {
        element.style.cssText = "display:block; position:fixed; left:-10000px; top:0;";
    }

    let api = { promise: null, result: null, cleanup };
    window.__LDM_CO400_CSSMEDIA_PROBE__ = api;
    let requestId = "CO400-CSSMEDIA-RULE-LEVEL-" + Date.now();
    let mainResponse = null;
    let mainHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) mainResponse = payload;
        } catch(error) {}
    };
    window.addEventListener("ldm-main-build-id-response-v1-event", mainHandler);
    window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event", {
        detail: requestId,
        bubbles: false,
        composed: false
    }));
    let mainHandshake = await waitUntil(() => mainResponse, 1000);
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainHandler);
    report.build.main = mainResponse?.buildId || "(no response)";
    report.checks.mainBuildMatches = !!mainHandshake &&
        report.build.main === report.expectedBuild.main;
    if(!report.checks.mainBuildMatches) {
        report.error = "MAIN Build ID mismatch";
        alert(
            "[LDM CO400 CSSMedia Mutation] MAIN Build ID mismatch.\n" +
            "Expected: " + report.expectedBuild.main + "\n" +
            "Actual: " + report.build.main + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        api.result = report;
        return finish();
    }

    let contentRequestId = "CO400-CONTENT-BUILD-" + Date.now();
    let contentResponse = null;
    let contentHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === contentRequestId) contentResponse = payload;
        } catch(error) {}
    };
    window.addEventListener("ldm-content-build-id-response-v1-event", contentHandler);
    window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
        detail: contentRequestId,
        bubbles: false,
        composed: false
    }));
    let contentHandshake = await waitUntil(() => contentResponse, 1000);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentHandler);
    report.build.content = contentResponse?.buildId || "(no response)";
    report.checks.contentBuildMatches = !!contentHandshake &&
        report.build.content === report.expectedBuild.content;
    if(!report.checks.contentBuildMatches) {
        report.error = "Content Build ID mismatch";
        alert(
            "[LDM CO400 CSSMedia Mutation] Content Build ID mismatch.\n" +
            "Expected: " + report.expectedBuild.content + "\n" +
            "Actual: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        api.result = report;
        return finish();
    }

    try {
        report.stage = "fixture-setup";
        if(!document.head || !document.body ||
            typeof CSSMediaRule !== "function" ||
            typeof MediaList !== "function") {
            throw new Error("Document head/body or CSSMediaRule/MediaList support unavailable.");
        }

        let mediaGetterInfo = findDescriptor(CSSMediaRule.prototype, "media");
        let mediaGetterSource = getFunctionSource(mediaGetterInfo?.descriptor?.get);
        report.checks.cssMediaRuleMediaGetterWrapped =
            !!mediaGetterInfo?.descriptor?.get &&
            mediaGetterSource.includes("mediaListOwnerByObject");
        if(!report.checks.cssMediaRuleMediaGetterWrapped) {
            throw new Error("CSSMediaRule.media ownership getter wrapper is not installed.");
        }

        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
        dirtyBatchListenerInstalled = true;
        window.addEventListener("ldm-sheet-activation-v1-event", activationListener);
        activationListenerInstalled = true;
        document.head.append(styleElement, nestedStyleElement);
        document.body.append(
            targetElement,
            peerElement,
            siblingElement,
            importantElement,
            nestedNormalElement,
            nestedImportantElement
        );

        sourceMediaRule = styleElement.sheet?.cssRules?.[0] || null;
        sourceMediaList = sourceMediaRule?.media || null;
        report.checks.sourceMediaRuleAvailable =
            sourceMediaRule?.constructor?.name === "CSSMediaRule" &&
            sourceMediaList?.mediaText?.trim() === originalMediaText;
        report.checks.sourceMediaChildrenAvailable =
            sourceMediaRule?.cssRules?.length === 3 &&
            sourceMediaRule.cssRules[0]?.selectorText === targetSelector &&
            sourceMediaRule.cssRules[1]?.selectorText === peerSelector &&
            sourceMediaRule.cssRules[2]?.selectorText === importantSelector;
        nestedSourceMediaRule = nestedStyleElement.sheet?.cssRules?.[0]
            ?.cssRules?.[0] || null;
        nestedSourceMediaList = nestedSourceMediaRule?.media || null;
        report.checks.sourceNestedLayerAvailable =
            nestedStyleElement.sheet?.cssRules?.[0]?.constructor?.name === "CSSLayerBlockRule" &&
            nestedSourceMediaRule?.constructor?.name === "CSSMediaRule" &&
            nestedSourceMediaList?.mediaText?.trim() === originalMediaText;
        report.checks.sourceNestedMediaChildrenAvailable =
            nestedSourceMediaRule?.cssRules?.length === 2 &&
            nestedSourceMediaRule.cssRules[0]?.selectorText === nestedNormalSelector &&
            nestedSourceMediaRule.cssRules[1]?.selectorText === nestedImportantSelector;
        if(!report.checks.sourceMediaRuleAvailable ||
            !report.checks.sourceMediaChildrenAvailable ||
            !report.checks.sourceNestedLayerAvailable ||
            !report.checks.sourceNestedMediaChildrenAvailable) {
            throw new Error("Source CSSMediaRule fixture could not be created.");
        }

        report.stage = "initial-output";
        initial = await waitUntilStable(getOutputSnapshot, 3000, 350);
        report.checks.outputReady = !!initial;
        if(!initial) throw new Error("Output CSSMediaRule and its child/sibling Rules did not stabilize within 3000ms.");
        nestedInitial = await waitUntilStable(getNestedOutputSnapshot, 3000, 350);
        report.checks.nestedLayerMediaOutputReady = !!nestedInitial;
        report.checks.nestedLayerMediaContainersAreDistinct = !!nestedInitial &&
            nestedInitial.normalMedia !== nestedInitial.importantMedia;
        report.checks.nestedLayerParentsAreDistinct = !!nestedInitial &&
            nestedInitial.normalLayer &&
            nestedInitial.importantLayer &&
            nestedInitial.normalLayer !== nestedInitial.importantLayer;
        report.checks.nestedLayerMediaConditionsMatchSource = !!nestedInitial &&
            nestedInitial.normalMediaText === originalMediaText &&
            nestedInitial.importantMediaText === originalMediaText;
        if(!nestedInitial ||
            !report.checks.nestedLayerMediaContainersAreDistinct ||
            !report.checks.nestedLayerParentsAreDistinct ||
            !report.checks.nestedLayerMediaConditionsMatchSource) {
            throw new Error("Media nested inside @layer did not map to distinct normal/important output parent paths.");
        }
        report.initialNested = {
            layerName: nestedLayerName,
            normalMediaCssText: nestedInitial.normalMedia.cssText,
            importantMediaCssText: nestedInitial.importantMedia.cssText,
            normalLayerCssText: nestedInitial.normalLayer.cssText,
            importantLayerCssText: nestedInitial.importantLayer.cssText,
            normalChildCssText: nestedInitial.normalCssText,
            importantChildCssText: nestedInitial.importantCssText,
            sameOutputSheet: nestedInitial.normalSheet === nestedInitial.importantSheet,
            normalColor: nestedInitial.normalColor,
            importantColor: nestedInitial.importantColor
        };
        report.initial = {
            mediaText: initial.mediaText,
            mediaRuleCssText: initial.mediaRule.cssText,
            targetCssText: initial.targetCssText,
            peerCssText: initial.peerCssText,
            importantCssText: initial.importantCssText,
            siblingCssText: initial.siblingCssText,
            outputSheetCount: getOutputSheets().length,
            stableForMs: initial.stableForMs,
            stableSampleCount: initial.stableSampleCount
        };

        report.stage = "no-op-mediaText";
        let noOpDirtyCount = dirtyBatches.length;
        let noOpActivationCount = activationEvents.length;
        sourceMediaRule.media.mediaText = originalMediaText;
        await sleep(220);
        let noOpSnapshot = await waitUntilStable(getOutputSnapshot, 1000, 250);
        report.noOpIdentityDiagnostics = inspectOutputIdentity(initial, noOpSnapshot);
        report.checks.noOpProducesNoDirtyBatch = dirtyBatches.length === noOpDirtyCount;
        report.checks.noOpProducesNoActivationEvent = activationEvents.length === noOpActivationCount;
        report.checks.noOpPreservesOutputIdentity = !!noOpSnapshot &&
            noOpSnapshot.sheet === initial.sheet &&
            noOpSnapshot.mediaRule === initial.mediaRule &&
            noOpSnapshot.targetRule === initial.targetRule &&
            noOpSnapshot.peerRule === initial.peerRule &&
            noOpSnapshot.importantRule === initial.importantRule &&
            noOpSnapshot.siblingRule === initial.siblingRule;
        if(!report.checks.noOpProducesNoDirtyBatch ||
            !report.checks.noOpProducesNoActivationEvent ||
            !report.checks.noOpPreservesOutputIdentity) {
            throw new Error("Writing the existing MediaList.mediaText value caused an unexpected mutation or Output change.");
        }

        report.stage = "no-op-appendMedium";
        let appendNoOpDirtyStart = dirtyBatches.length;
        let appendNoOpActivationStart = activationEvents.length;
        sourceMediaList.appendMedium("screen");
        await sleep(180);
        let appendNoOpSnapshot = await waitUntilStable(getOutputSnapshot, 1000, 250);
        report.checks.duplicateAppendProducesNoDirtyBatch =
            dirtyBatches.length === appendNoOpDirtyStart;
        report.checks.duplicateAppendProducesNoActivationEvent =
            activationEvents.length === appendNoOpActivationStart;
        report.checks.duplicateAppendPreservesOutputIdentity =
            !!appendNoOpSnapshot &&
            appendNoOpSnapshot.sheet === initial.sheet &&
            appendNoOpSnapshot.mediaRule === initial.mediaRule &&
            appendNoOpSnapshot.targetRule === initial.targetRule &&
            appendNoOpSnapshot.peerRule === initial.peerRule &&
            appendNoOpSnapshot.importantRule === initial.importantRule &&
            appendNoOpSnapshot.siblingRule === initial.siblingRule;
        if(!report.checks.duplicateAppendProducesNoDirtyBatch ||
            !report.checks.duplicateAppendProducesNoActivationEvent ||
            !report.checks.duplicateAppendPreservesOutputIdentity) {
            throw new Error("Appending an existing media query caused an unexpected mutation.");
        }

        report.stage = "append-medium-mutation";
        let appendResult = await verifyMediaMutation(() => sourceMediaList.appendMedium("print"));
        for(let [key,value] of Object.entries(appendResult.checks)) {
            report.checks["appendMedium" + key[0].toUpperCase() + key.slice(1)] = value;
        }
        if(!Object.values(appendResult.checks).every(value => value === true)) {
            throw new Error("MediaList.appendMedium did not satisfy Rule-level Output invariants.");
        }

        report.stage = "delete-medium-mutation";
        let deleteResult = await verifyMediaMutation(() => sourceMediaList.deleteMedium("print"));
        for(let [key,value] of Object.entries(deleteResult.checks)) {
            report.checks["deleteMedium" + key[0].toUpperCase() + key.slice(1)] = value;
        }
        if(!Object.values(deleteResult.checks).every(value => value === true)) {
            throw new Error("MediaList.deleteMedium did not satisfy Rule-level Output invariants.");
        }

        report.stage = "delete-medium-no-match";
        let invalidDeleteDirtyStart = dirtyBatches.length;
        let invalidDeleteActivationStart = activationEvents.length;
        let invalidDeleteErrorName = null;
        try {
            sourceMediaList.deleteMedium("print");
        } catch(error) {
            invalidDeleteErrorName = error?.name || null;
        }
        await sleep(180);
        let invalidDeleteSnapshot = await waitUntilStable(getOutputSnapshot, 1000, 250);
        report.checks.invalidDeleteThrowsNotFoundError =
            invalidDeleteErrorName === "NotFoundError";
        report.checks.invalidDeleteProducesNoDirtyBatch =
            dirtyBatches.length === invalidDeleteDirtyStart;
        report.checks.invalidDeleteProducesNoActivationEvent =
            activationEvents.length === invalidDeleteActivationStart;
        report.checks.invalidDeletePreservesOutputIdentity =
            !!invalidDeleteSnapshot &&
            invalidDeleteSnapshot.sheet === initial.sheet &&
            invalidDeleteSnapshot.mediaRule === initial.mediaRule &&
            invalidDeleteSnapshot.targetRule === initial.targetRule &&
            invalidDeleteSnapshot.peerRule === initial.peerRule &&
            invalidDeleteSnapshot.importantRule === initial.importantRule &&
            invalidDeleteSnapshot.siblingRule === initial.siblingRule;
        if(!report.checks.invalidDeleteThrowsNotFoundError ||
            !report.checks.invalidDeleteProducesNoDirtyBatch ||
            !report.checks.invalidDeleteProducesNoActivationEvent ||
            !report.checks.invalidDeletePreservesOutputIdentity) {
            throw new Error("Deleting a missing media query did not preserve native failure semantics.");
        }

        report.stage = "media-condition-mutation";
        let setterResult = await verifyMediaMutation(() => {
            sourceMediaList.mediaText = nextMediaText;
        });
        for(let [key,value] of Object.entries(setterResult.checks)) {
            report.checks["mediaTextSetter" + key[0].toUpperCase() + key.slice(1)] = value;
        }
        if(!Object.values(setterResult.checks).every(value => value === true)) {
            throw new Error("MediaList.mediaText setter did not satisfy Rule-level Output invariants.");
        }

        report.stage = "layer-nested-media-condition-mutation";
        let nestedDirtyStart = dirtyBatches.length;
        let nestedActivationStart = activationEvents.length;
        nestedSourceMediaList.appendMedium("print");
        let nestedExpectedMediaText = nestedSourceMediaList.mediaText.trim();
        let nestedMediaBatch = await waitUntil(
            () => findMediaTextBatch(nestedDirtyStart),
            3000
        );
        let nestedUpdated = await waitUntil(() => {
            let current = getNestedOutputSnapshot();
            return current &&
                current.normalMediaText === nestedExpectedMediaText &&
                current.importantMediaText === nestedExpectedMediaText &&
                current.normalSheet === nestedInitial.normalSheet &&
                current.importantSheet === nestedInitial.importantSheet &&
                current.normalMedia === nestedInitial.normalMedia &&
                current.importantMedia === nestedInitial.importantMedia &&
                current.normalLayer === nestedInitial.normalLayer &&
                current.importantLayer === nestedInitial.importantLayer &&
                current.normalRule === nestedInitial.normalRule &&
                current.importantRule === nestedInitial.importantRule &&
                current.normalCssText === nestedInitial.normalCssText &&
                current.importantCssText === nestedInitial.importantCssText &&
                current.normalColor === nestedInitial.normalColor &&
                current.importantColor === nestedInitial.importantColor
                ? current : null;
        }, 3000);
        let nestedMediaBatchEntries = nestedMediaBatch?.entries?.filter(entry =>
            entry.ruleMutations?.some(mutation =>
                mutation.kind === "metadata" && mutation.field === "mediaText"
            )
        ) || [];
        report.checks.nestedSourceMediaConditionUpdated =
            nestedSourceMediaList.mediaText.trim() === nestedExpectedMediaText;
        report.checks.nestedMetadataMediaTextDirtyBatchObserved = !!nestedMediaBatch;
        report.checks.nestedMediaConditionActivationFallbackNotUsed =
            activationEvents.length === nestedActivationStart;
        report.checks.nestedNormalOutputMediaConditionUpdated = !!nestedUpdated &&
            nestedUpdated.normalMediaText === nestedExpectedMediaText;
        report.checks.nestedImportantOutputMediaConditionUpdated = !!nestedUpdated &&
            nestedUpdated.importantMediaText === nestedExpectedMediaText;
        report.checks.nestedNormalMediaContainerIdentityPreserved = !!nestedUpdated &&
            nestedUpdated.normalMedia === nestedInitial.normalMedia;
        report.checks.nestedImportantMediaContainerIdentityPreserved = !!nestedUpdated &&
            nestedUpdated.importantMedia === nestedInitial.importantMedia;
        report.checks.nestedNormalImportantMediaContainersRemainDistinct = !!nestedUpdated &&
            nestedUpdated.normalMedia !== nestedUpdated.importantMedia;
        report.checks.nestedNormalLayerIdentityPreserved = !!nestedUpdated &&
            nestedUpdated.normalLayer === nestedInitial.normalLayer;
        report.checks.nestedImportantLayerIdentityPreserved = !!nestedUpdated &&
            nestedUpdated.importantLayer === nestedInitial.importantLayer;
        report.checks.nestedNormalImportantParentsRemainDistinct = !!nestedUpdated &&
            nestedUpdated.normalLayer !== nestedUpdated.importantLayer;
        report.checks.nestedNormalChildRuleIdentityPreserved = !!nestedUpdated &&
            nestedUpdated.normalRule === nestedInitial.normalRule;
        report.checks.nestedImportantChildRuleIdentityPreserved = !!nestedUpdated &&
            nestedUpdated.importantRule === nestedInitial.importantRule;
        report.checks.nestedOutputSheetIdentityPreserved = !!nestedUpdated &&
            nestedUpdated.normalSheet === nestedInitial.normalSheet &&
            nestedUpdated.importantSheet === nestedInitial.importantSheet;
        report.checks.nestedChildCssTextPreserved = !!nestedUpdated &&
            nestedUpdated.normalCssText === nestedInitial.normalCssText &&
            nestedUpdated.importantCssText === nestedInitial.importantCssText;
        report.checks.nestedComputedColorsPreserved = !!nestedUpdated &&
            nestedUpdated.normalColor === nestedInitial.normalColor &&
            nestedUpdated.importantColor === nestedInitial.importantColor;
        report.checks.nestedDirtyBatchNotStructural =
            nestedMediaBatchEntries.length > 0 &&
            nestedMediaBatchEntries.every(entry => entry.structureChanged === false);
        report.checks.nestedDirtyBatchNotFullReplacement =
            nestedMediaBatchEntries.length > 0 &&
            nestedMediaBatchEntries.every(entry => entry.fullReplacement === false);
        if(!Object.entries(report.checks)
            .filter(([key]) => key.startsWith("nested"))
            .every(([,value]) => value === true)) {
            throw new Error("Media nested under @layer did not satisfy namespaced parent Rule-level update invariants.");
        }

        let mediaBatch = setterResult.mediaBatch;
        let updated = setterResult.updated;
        let mediaBatchEntries = setterResult.mediaBatchEntries;
        report.details = {
            styleId: styleElement.id,
            sourceMediaText: sourceMediaList.mediaText,
            appendMediumResult: { mediaText: appendResult.expectedMediaText, checks: appendResult.checks },
            deleteMediumResult: { mediaText: deleteResult.expectedMediaText, checks: deleteResult.checks },
            invalidDeleteErrorName,
            mediaTextSetterResult: { mediaText: setterResult.expectedMediaText, checks: setterResult.checks },
            nestedLayerMedia: {
                sourceLayer: nestedLayerName,
                sourceMediaText: nestedSourceMediaList.mediaText,
                normalOutputMediaText: nestedUpdated.normalMediaText,
                importantOutputMediaText: nestedUpdated.importantMediaText,
                normalOutputParentLayer: nestedUpdated.normalLayer.cssText,
                importantOutputParentLayer: nestedUpdated.importantLayer.cssText,
                dirtyBatchEntries: nestedMediaBatchEntries.map(entry => ({
                    sheetID: entry.sheetID,
                    structureChanged: entry.structureChanged === true,
                    fullReplacement: entry.fullReplacement === true,
                    ruleMutations: entry.ruleMutations || []
                }))
            },
            sourceConditionText: sourceMediaRule.conditionText,
            outputMediaText: updated.mediaText,
            outputMediaRuleCssText: updated.mediaRule.cssText,
            targetRuleCssText: updated.targetCssText,
            peerRuleCssText: updated.peerCssText,
            importantRuleCssText: updated.importantCssText,
            siblingRuleCssText: updated.siblingCssText,
            dirtyBatchSummaries: mediaBatchEntries.map(entry => ({
                sheetID: entry.sheetID,
                structureChanged: entry.structureChanged === true,
                fullReplacement: entry.fullReplacement === true,
                ruleMutations: entry.ruleMutations || []
            })),
            activationFallbackCount: activationEvents.length
        };
        report.stage = "completed";
        report.pass = true;
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2200) : null
        };
        report.failureSnapshot = {
            sourceMediaText: styleElement?.sheet?.cssRules?.[0]?.media?.mediaText || null,
            mediaListMethods: { appendMedium: typeof sourceMediaList?.appendMedium, deleteMedium: typeof sourceMediaList?.deleteMedium },
            sourceConditionText: styleElement?.sheet?.cssRules?.[0]?.conditionText || null,
            outputSnapshots: getOutputSheets().map(sheet => ({
                marker: sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || null,
                mediaRules: collectRuleRecords(sheet.cssRules || [])
                    .filter(record => record.rule?.constructor?.name === "CSSMediaRule")
                    .map(record => ({
                        mediaText: record.rule.media?.mediaText || null,
                        cssText: record.rule.cssText,
                        targetChildRules: collectRuleRecords(record.rule.cssRules || [])
                            .filter(item => item.rule?.selectorText === targetSelector)
                            .map(item => item.rule.cssText),
                        peerChildRules: collectRuleRecords(record.rule.cssRules || [])
                            .filter(item => item.rule?.selectorText === peerSelector)
                            .map(item => item.rule.cssText)
                    }))
            })),
            dirtyBatchCount: dirtyBatches.length,
            activationEventCount: activationEvents.length
        };
        report.stage = "failed";
        report.pass = false;
    }
    api.result = report;
    return finish();
})().catch(error => {
    console.error("[LDM CO400 CSSMEDIA RULE-LEVEL MUTATION] UNHANDLED", error);
});