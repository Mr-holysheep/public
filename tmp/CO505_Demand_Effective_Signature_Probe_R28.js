// Run in the DevTools Main World Console after loading Content CO507 and MAIN MA36.
// Verifies distinct ancestor-owned Inline Definition contributions, Publication-only
// descendant changes, and preservation of Root-local consumers during Demand removal.
// Build IDs are checked before fixture creation.
(async () => {
    let waitUntil = async (callback, timeout = 3000) => {
        timeout = Math.min(Math.max(timeout, 0), 3000);
        let deadline = Date.now() + timeout;
        while(Date.now() <= deadline) {
            let result = callback();
            if(result) return result;
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let report = {
        test: "CO507 Demand-effective Signature Boundary Correctness R28",
        expectedBuild: {
            content: "LDM-CONTENT-20261230-CO507",
            main: "LDM-MAIN-20261230-MA36"
        },
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let state = {
        parentHost: null,
        parentRoot: null,
        parentSheet: null,
        childA: null,
        childB: null,
        childBExtraSheet: null,
        childBExtraTarget: null,
        cleaned: false
    };
    let finish = () => {
        report.finishedAt = Date.now();
        report.pass = report.stage === "completed" &&
            Object.values(report.checks).every(Boolean);
        state.report = report;
        console.log("[LDM CO507 DEMAND EFFECTIVE SIGNATURE R28]", report);
        console.log(report.pass
            ? "[LDM CO507 DEMAND EFFECTIVE SIGNATURE R28] ALL PASS"
            : "[LDM CO507 DEMAND EFFECTIVE SIGNATURE R28] HAS FAILURES");
        return report;
    };
    let requestId = "CO507-DEMAND-EFFECTIVE-R28-" + Date.now();
    let contentResponse = null;
    let mainResponse = null;
    let buildHandler = event => {
        if(event.target !== window || event.currentTarget !== window ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId !== requestId) return;
            if(event.type === "ldm-content-build-id-response-v1-event") contentResponse = payload;
            if(event.type === "ldm-main-build-id-response-v1-event") mainResponse = payload;
        } catch(error) {}
    };
    window.addEventListener("ldm-content-build-id-response-v1-event", buildHandler);
    window.addEventListener("ldm-main-build-id-response-v1-event", buildHandler);
    window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
        detail: requestId,
        bubbles: false,
        composed: false
    }));
    window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event", {
        detail: requestId,
        bubbles: false,
        composed: false
    }));
    let handshake = await waitUntil(() => contentResponse && mainResponse, 1000);
    window.removeEventListener("ldm-content-build-id-response-v1-event", buildHandler);
    window.removeEventListener("ldm-main-build-id-response-v1-event", buildHandler);
    report.build = {
        content: contentResponse?.buildId || "(no response)",
        main: mainResponse?.buildId || "(no response)"
    };
    if(!handshake ||
        report.build.content !== report.expectedBuild.content ||
        report.build.main !== report.expectedBuild.main) {
        report.error = "Build ID mismatch";
        alert(
            "[LDM CO507 Demand-effective Signature R28] Build ID mismatch.\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Reload the extension and page, then run the probe again."
        );
        return finish();
    }

    let previous = globalThis.__LDM_CO507_DEMAND_EFFECTIVE_R28__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let propertyName = "--co507-demand-boundary-" + suffix;
    let parentLocalSelector = ".co507-demand-parent-local-" + suffix;
    let selectorA = ".co507-demand-child-a-" + suffix;
    let selectorB = ".co507-demand-child-b-" + suffix;
    let selectorB2 = ".co507-demand-child-b-extra-" + suffix;
    let colorParent = "rgb(44 96 148)";
    let colorA = "rgb(191 82 63)";
    let colorB = "rgb(53 151 112)";
    let parentLocal = document.createElement("span");
    parentLocal.className = parentLocalSelector.slice(1);
    let childA = null;
    let childB = null;

    let cleanup = () => {
        if(state.cleaned) return;
        state.cleaned = true;
        for(let child of [childA, childB]) {
            try {
                if(child?.host && child.readyHandler) {
                    child.host.removeEventListener("ldm-root-v1-root-ready", child.readyHandler);
                }
                child?.host?.remove();
            } catch(error) {}
        }
        try { state.parentHost?.remove(); } catch(error) {}
    };
    state.cleanup = cleanup;
    globalThis.__LDM_CO507_DEMAND_EFFECTIVE_R28__ = state;

    let isOutputSheet = sheet => {
        try {
            let marker = sheet.cssRules?.[0]?.style
                ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
            return marker.startsWith("ldm-output-sheet-v1-");
        } catch(error) {
            return false;
        }
    };
    let getOutputSheets = root => {
        let candidates = [];
        let result = [];
        let seen = new Set();
        try { candidates.push(...Array.from(root?.adoptedStyleSheets || [])); } catch(error) {}
        for(let sheet of candidates) {
            if(seen.has(sheet)) continue;
            seen.add(sheet);
            if(isOutputSheet(sheet)) result.push(sheet);
        }
        return result;
    };
    let collectStyleRules = (rules, target = []) => {
        for(let rule of Array.from(rules || [])) {
            if(rule?.style && typeof rule.selectorText === "string") target.push(rule);
            try {
                if(rule?.cssRules?.length) collectStyleRules(rule.cssRules, target);
            } catch(error) {}
        }
        return target;
    };
    let getOutputRules = root => getOutputSheets(root).flatMap(sheet => {
        try {
            return collectStyleRules(Array.from(sheet.cssRules || []).slice(1));
        } catch(error) {
            return [];
        }
    });
    let normalizeColorValue = value => {
        let match = String(value || "").trim().match(/^rgba?\((.*)\)$/i);
        if(!match) return String(value || "").trim().toLowerCase();
        let channels = match[1].replace(/,/g, " ").replace(/\s*\/\s*/g, " / ").trim().split(/\s+/);
        if(channels.length === 4 && !channels.includes("/")) channels.splice(3, 0, "/");
        return "rgb(" + channels.join(" ") + ")";
    };
    let inspectUseSite = (root, element, selector) => {
        let matches = getOutputRules(root).filter(rule =>
            rule.selectorText === selector &&
            rule.style.getPropertyValue("color").trim() !== ""
        );
        let outputValue = matches.length === 1
            ? matches[0].style.getPropertyValue("color").trim()
            : "";
        let aliasName = outputValue.match(/var\(\s*(--ldm-[\w-]+)/)?.[1] || null;
        let computedStyle = element ? getComputedStyle(element) : null;
        let aliasValue = aliasName && computedStyle
            ? computedStyle.getPropertyValue(aliasName).trim()
            : "";
        let computedValue = computedStyle?.getPropertyValue("color").trim() || "";
        return {
            selector,
            outputRuleCount: matches.length,
            outputValue,
            aliasName,
            aliasValue,
            computedValue,
            normalizedAliasValue: normalizeColorValue(aliasValue),
            normalizedComputedValue: normalizeColorValue(computedValue),
            resolved: matches.length === 1 &&
                !!aliasName &&
                aliasValue !== "" &&
                computedValue !== "" &&
                normalizeColorValue(computedValue) === normalizeColorValue(aliasValue)
        };
    };
    let getAliasDefinitionRules = (root, aliasName) => aliasName
        ? getOutputRules(root).filter(rule => rule.style.getPropertyValue(aliasName).trim() !== "")
        : [];
    let captureParentOutputIdentity = aliasName => ({
        sheets: getOutputSheets(state.parentRoot),
        definitionRules: getAliasDefinitionRules(state.parentRoot, aliasName)
    });
    let sameIdentityList = (previousList, nextList) =>
        previousList.length === nextList.length &&
        previousList.every((item, index) => item === nextList[index]);
    let createChildRoot = async (id, selector, target, definitionValue) => {
        let host = document.createElement("div");
        host.className = "co507-demand-host-" + id + "-" + suffix;
        host.style.setProperty(propertyName, definitionValue);
        let ready = false;
        let readyHandler = event => {
            if(event.target !== host || event.currentTarget !== host ||
                typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.kind === "root-ready" && payload.mode === "open") ready = true;
            } catch(error) {}
        };
        host.addEventListener("ldm-root-v1-root-ready", readyHandler);
        state.parentRoot.append(host);
        let root = host.attachShadow({ mode: "open" });
        let sheet = new CSSStyleSheet();
        sheet.replaceSync(selector + " { color: var(" + propertyName + "); }");
        root.append(target);
        root.adoptedStyleSheets = [...Array.from(root.adoptedStyleSheets || []), sheet];
        let child = {
            id,
            host,
            root,
            sheet,
            target,
            readyHandler,
            sourceRule: Array.from(sheet.cssRules || []).find(rule => rule?.selectorText === selector) || null,
            selector
        };
        if(id === "a") childA = child;
        else childB = child;
        let isReady = await waitUntil(() => ready, 3000);
        if(!isReady) throw new Error("Child " + id.toUpperCase() + " ShadowRoot did not become ready.");
        return child;
    };

    try {
        if(!document.body ||
            typeof CSSStyleSheet !== "function" ||
            !( "adoptedStyleSheets" in document)) {
            throw new Error("Document body / Constructed Stylesheet / adoptedStyleSheets unavailable.");
        }
        report.stage = "fixture-setup";
        state.parentHost = document.createElement("div");
        document.body.append(state.parentHost);
        let parentReady = false;
        let parentReadyHandler = event => {
            if(event.target !== state.parentHost || event.currentTarget !== state.parentHost ||
                typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.kind === "root-ready" && payload.mode === "open") parentReady = true;
            } catch(error) {}
        };
        state.parentHost.addEventListener("ldm-root-v1-root-ready", parentReadyHandler);
        state.parentRoot = state.parentHost.attachShadow({ mode: "open" });
        state.parentRoot.append(parentLocal);
        state.parentSheet = new CSSStyleSheet();
        state.parentSheet.replaceSync(
            ":host { " + propertyName + ": " + colorParent + "; }\n" +
            parentLocalSelector + " { color: var(" + propertyName + "); }"
        );
        state.parentRoot.adoptedStyleSheets = [
            ...Array.from(state.parentRoot.adoptedStyleSheets || []),
            state.parentSheet
        ];
        let parentReadyResult = await waitUntil(() => parentReady, 3000);
        state.parentHost.removeEventListener("ldm-root-v1-root-ready", parentReadyHandler);
        if(!parentReadyResult) throw new Error("Parent ShadowRoot did not become ready.");

        report.stage = "initial-demands";
        childA = await createChildRoot("a", selectorA, document.createElement("span"), colorA);
        childB = await createChildRoot("b", selectorB, document.createElement("span"), colorB);
        childA.target.className = selectorA.slice(1);
        childB.target.className = selectorB.slice(1);

        let initial = await waitUntil(() => {
            let localSite = inspectUseSite(state.parentRoot, parentLocal, parentLocalSelector);
            let siteA = inspectUseSite(childA.root, childA.target, selectorA);
            let siteB = inspectUseSite(childB.root, childB.target, selectorB);
            if(!localSite.resolved || !siteA.resolved || !siteB.resolved ||
                !localSite.aliasName || siteA.aliasName !== localSite.aliasName ||
                siteB.aliasName !== localSite.aliasName ||
                normalizeColorValue(getComputedStyle(childA.host).getPropertyValue(siteA.aliasName)) !== normalizeColorValue(colorA) ||
                normalizeColorValue(getComputedStyle(childB.host).getPropertyValue(siteB.aliasName)) !== normalizeColorValue(colorB) ||
                normalizeColorValue(localSite.normalizedAliasValue) !== normalizeColorValue(colorParent)) return null;
            return { localSite, siteA, siteB };
        }, 3000);
        if(!initial) throw new Error("Distinct inherited Inline Definitions or Parent-local Use-site did not resolve.");
        let sharedAliasName = initial.localSite.aliasName;
        let parentIdentityBeforePublication = captureParentOutputIdentity(sharedAliasName);
        report.initialDemands = {
            parentLocalSite: initial.localSite,
            siteA: initial.siteA,
            siteB: initial.siteB,
            hostAAliasValue: getComputedStyle(childA.host).getPropertyValue(sharedAliasName).trim(),
            hostBAliasValue: getComputedStyle(childB.host).getPropertyValue(sharedAliasName).trim(),
            parentDefinitionOutputValues: getAliasDefinitionRules(state.parentRoot, sharedAliasName)
                .map(rule => rule.style.getPropertyValue(sharedAliasName).trim())
        };

        report.stage = "publication-only-change";
        let targetB2 = document.createElement("span");
        targetB2.className = selectorB2.slice(1);
        state.childBExtraTarget = targetB2;
        let extraSheet = new CSSStyleSheet();
        extraSheet.replaceSync(selectorB2 + " { color: var(" + propertyName + "); }");
        state.childBExtraSheet = extraSheet;
        childB.root.append(targetB2);
        childB.root.adoptedStyleSheets = [
            ...Array.from(childB.root.adoptedStyleSheets || []),
            extraSheet
        ];
        let publicationOnly = await waitUntil(() => {
            let extraSite = inspectUseSite(childB.root, targetB2, selectorB2);
            let localSite = inspectUseSite(state.parentRoot, parentLocal, parentLocalSelector);
            if(!extraSite.resolved || extraSite.aliasName !== sharedAliasName ||
                !localSite.resolved ||
                normalizeColorValue(extraSite.normalizedAliasValue) !== normalizeColorValue(colorB)) return null;
            return { extraSite, localSite };
        }, 3000);
        if(!publicationOnly) throw new Error("Additional Child B Use-site did not resolve with the existing inherited Definition.");
        let parentIdentityAfterPublication = captureParentOutputIdentity(sharedAliasName);
        report.publicationOnlyChange = {
            extraSite: publicationOnly.extraSite,
            parentLocalSite: publicationOnly.localSite,
            parentDefinitionRuleIdentityPreserved: sameIdentityList(
                parentIdentityBeforePublication.definitionRules,
                parentIdentityAfterPublication.definitionRules
            ),
            parentOutputSheetIdentityPreserved: sameIdentityList(
                parentIdentityBeforePublication.sheets,
                parentIdentityAfterPublication.sheets
            ),
            parentDefinitionOutputValues: getAliasDefinitionRules(state.parentRoot, sharedAliasName)
                .map(rule => rule.style.getPropertyValue(sharedAliasName).trim())
        };

        report.stage = "remove-first-distinct-definition-demand";
        childA.sourceRule.style.removeProperty("color");
        let afterRemovingA = await waitUntil(() => {
            let siteA = inspectUseSite(childA.root, childA.target, selectorA);
            let siteB = inspectUseSite(childB.root, childB.target, selectorB);
            let siteB2 = inspectUseSite(childB.root, targetB2, selectorB2);
            let localSite = inspectUseSite(state.parentRoot, parentLocal, parentLocalSelector);
            let hostAAliasValue = getComputedStyle(childA.host).getPropertyValue(sharedAliasName).trim();
            let hostBAliasValue = getComputedStyle(childB.host).getPropertyValue(sharedAliasName).trim();
            if(siteA.resolved || !siteB.resolved || !siteB2.resolved || !localSite.resolved ||
                normalizeColorValue(hostAAliasValue) !== normalizeColorValue(colorParent) ||
                normalizeColorValue(hostBAliasValue) !== normalizeColorValue(colorB) ||
                normalizeColorValue(siteB.normalizedComputedValue) !== normalizeColorValue(colorB)) return null;
            return { siteA, siteB, siteB2, localSite, hostAAliasValue, hostBAliasValue };
        }, 3000);
        if(!afterRemovingA) throw new Error("Removing the first distinct Definition Demand damaged the remaining Child B or Parent-local context.");
        report.firstDemandRemoved = {
            siteA: afterRemovingA.siteA,
            siteB: afterRemovingA.siteB,
            siteB2: afterRemovingA.siteB2,
            parentLocalSite: afterRemovingA.localSite,
            hostAAliasValue: afterRemovingA.hostAAliasValue,
            hostBAliasValue: afterRemovingA.hostBAliasValue,
            parentDefinitionOutputValues: getAliasDefinitionRules(state.parentRoot, sharedAliasName)
                .map(rule => rule.style.getPropertyValue(sharedAliasName).trim())
        };

        report.stage = "remove-one-of-two-child-b-use-sites";
        childB.sourceRule.style.removeProperty("color");
        let oneBUseSiteRemains = await waitUntil(() => {
            let siteB = inspectUseSite(childB.root, childB.target, selectorB);
            let siteB2 = inspectUseSite(childB.root, targetB2, selectorB2);
            let localSite = inspectUseSite(state.parentRoot, parentLocal, parentLocalSelector);
            let hostBAliasValue = getComputedStyle(childB.host).getPropertyValue(sharedAliasName).trim();
            if(siteB.resolved || !siteB2.resolved || !localSite.resolved ||
                normalizeColorValue(siteB2.normalizedComputedValue) !== normalizeColorValue(colorB) ||
                normalizeColorValue(hostBAliasValue) !== normalizeColorValue(colorB)) return null;
            return { siteB, siteB2, localSite, hostBAliasValue };
        }, 3000);
        if(!oneBUseSiteRemains) throw new Error("Removing one Child B Use-site incorrectly removed the other Use-site or its Definition.");
        report.oneChildBUseSiteRemoved = oneBUseSiteRemains;

        report.stage = "remove-final-descendant-demand";
        let extraRule = Array.from(extraSheet.cssRules || [])
            .find(rule => rule?.selectorText === selectorB2) || null;
        if(!extraRule?.style) throw new Error("Additional Child B CSSStyleRule could not be located.");
        extraRule.style.removeProperty("color");
        let afterFinalDescendantDemand = await waitUntil(() => {
            let siteB2 = inspectUseSite(childB.root, targetB2, selectorB2);
            let localSite = inspectUseSite(state.parentRoot, parentLocal, parentLocalSelector);
            let hostBAliasValue = getComputedStyle(childB.host).getPropertyValue(sharedAliasName).trim();
            if(siteB2.resolved || !localSite.resolved ||
                normalizeColorValue(localSite.normalizedComputedValue) !== normalizeColorValue(colorParent) ||
                normalizeColorValue(hostBAliasValue) !== normalizeColorValue(colorParent)) return null;
            return { siteB2, localSite, hostBAliasValue };
        }, 3000);
        if(!afterFinalDescendantDemand) throw new Error("Removing the final descendant Demand damaged the Parent-local Definition or Use-site.");
        report.finalDescendantDemandRemoved = {
            siteB2: afterFinalDescendantDemand.siteB2,
            parentLocalSite: afterFinalDescendantDemand.localSite,
            hostBAliasValue: afterFinalDescendantDemand.hostBAliasValue,
            parentDefinitionOutputValues: getAliasDefinitionRules(state.parentRoot, sharedAliasName)
                .map(rule => rule.style.getPropertyValue(sharedAliasName).trim())
        };

        report.stage = "final-assertions";
        report.checks = {
            buildIdsMatch:
                report.build.content === report.expectedBuild.content &&
                report.build.main === report.expectedBuild.main,
            parentAndBothChildRootsReady:
                !!state.parentRoot && !!childA?.root && !!childB?.root,
            differentInheritedInlineDefinitionsResolvedWithDistinctValues:
                normalizeColorValue(report.initialDemands.hostAAliasValue) === normalizeColorValue(colorA) &&
                normalizeColorValue(report.initialDemands.hostBAliasValue) === normalizeColorValue(colorB) &&
                normalizeColorValue(report.initialDemands.hostAAliasValue) !==
                    normalizeColorValue(report.initialDemands.hostBAliasValue),
            sameVariableKeepsSharedAliasName:
                report.initialDemands.parentLocalSite.aliasName === report.initialDemands.siteA.aliasName &&
                report.initialDemands.siteA.aliasName === report.initialDemands.siteB.aliasName,
            publicationOnlyChangePreservedParentDefinitionRuleIdentity:
                report.publicationOnlyChange.parentDefinitionRuleIdentityPreserved,
            publicationOnlyChangePreservedParentOutputSheetIdentity:
                report.publicationOnlyChange.parentOutputSheetIdentityPreserved,
            publicationOnlyChangeKeptParentLocalConsumer:
                report.publicationOnlyChange.parentLocalSite.resolved,
            removingFirstDefinitionDemandPreservedSecondDefinitionAndLocalConsumer:
                !report.firstDemandRemoved.siteA.resolved &&
                report.firstDemandRemoved.siteB.resolved &&
                report.firstDemandRemoved.siteB2.resolved &&
                report.firstDemandRemoved.parentLocalSite.resolved &&
                normalizeColorValue(report.firstDemandRemoved.hostBAliasValue) === normalizeColorValue(colorB),
            removingOneChildUseSitePreservedOtherUseSite:
                !report.oneChildBUseSiteRemoved.siteB.resolved &&
                report.oneChildBUseSiteRemoved.siteB2.resolved &&
                report.oneChildBUseSiteRemoved.parentLocalSite.resolved,
            removingFinalDescendantDemandPreservedRootLocalDefinitionAndUseSite:
                !report.finalDescendantDemandRemoved.siteB2.resolved &&
                report.finalDescendantDemandRemoved.parentLocalSite.resolved &&
                normalizeColorValue(report.finalDescendantDemandRemoved.hostBAliasValue) === normalizeColorValue(colorParent)
        };
        report.corePass = Object.values(report.checks).every(Boolean);
        report.stage = report.corePass ? "completed" : "failed";
        if(!report.corePass) report.error = "One or more Demand-effective Signature boundary checks failed.";
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2400) : null
        };
        report.failureSnapshot = {
            parentOutputSheetCount: state.parentRoot ? getOutputSheets(state.parentRoot).length : 0,
            parentLocalSite: state.parentRoot ? inspectUseSite(state.parentRoot, parentLocal, parentLocalSelector) : null,
            childA: childA ? inspectUseSite(childA.root, childA.target, selectorA) : null,
            childB: childB ? inspectUseSite(childB.root, childB.target, selectorB) : null,
            childBExtra: childB && state.childBExtraTarget
                ? inspectUseSite(childB.root, state.childBExtraTarget, selectorB2)
                : null
        };
        report.stage = "failed";
        report.pass = false;
    } finally {
        if(state.cleaned !== true) cleanup();
    }
    return finish();
})();