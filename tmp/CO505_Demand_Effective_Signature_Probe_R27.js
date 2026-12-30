// Run in the DevTools Main World Console after loading Content CO505 and MAIN MA36.
// Verifies Mapping-effective Demand Signature behavior with two child ShadowRoots
// sharing one ancestor-owned Custom Property Definition.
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
        test: "CO505 Demand-effective Signature Correctness R27",
        expectedBuild: {
            content: "LDM-CONTENT-20261230-CO505",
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
        cleaned: false
    };
    let finish = () => {
        report.finishedAt = Date.now();
        report.pass = report.stage === "completed" &&
            Object.values(report.checks).every(Boolean);
        state.report = report;
        console.log("[LDM CO505 DEMAND EFFECTIVE SIGNATURE R27]", report);
        console.log(report.pass
            ? "[LDM CO505 DEMAND EFFECTIVE SIGNATURE R27] ALL PASS"
            : "[LDM CO505 DEMAND EFFECTIVE SIGNATURE R27] HAS FAILURES");
        return report;
    };
    let requestId = "CO505-DEMAND-EFFECTIVE-" + Date.now();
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
            "[LDM CO505 Demand-effective Signature] Build ID mismatch.\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Reload the extension and page, then run the probe again."
        );
        return finish();
    }

    let previous = globalThis.__LDM_CO505_DEMAND_EFFECTIVE_R27__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let propertyName = "--co505-demand-shared-" + suffix;
    let parentClass = "co505-demand-parent-" + suffix;
    let selectorA = ".co505-demand-consumer-a-" + suffix;
    let selectorB = ".co505-demand-consumer-b-" + suffix;
    let parentSelector = ".co505-demand-child-host-" + suffix;
    let targetA = document.createElement("span");
    let targetB = document.createElement("span");
    targetA.className = selectorA.slice(1);
    targetB.className = selectorB.slice(1);
    let parentRule = null;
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
    globalThis.__LDM_CO505_DEMAND_EFFECTIVE_R27__ = state;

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
    let getAliasDefinitionOutputCount = (root, aliasName) => aliasName
        ? getOutputRules(root).filter(rule =>
            rule.style.getPropertyValue(aliasName).trim() !== ""
        ).length
        : 0;
    let findStyleRule = (sheet, selector) =>
        Array.from(sheet?.cssRules || []).find(rule => rule?.selectorText === selector) || null;
    let createChildRoot = async (id, selector, target) => {
        let host = document.createElement("div");
        host.className = "co505-demand-child-host-" + suffix;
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
            sourceRule: findStyleRule(sheet, selector),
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
            !("adoptedStyleSheets" in document)) {
            throw new Error("Document body / Constructed Stylesheet / adoptedStyleSheets unavailable.");
        }
        report.stage = "fixture-setup";
        state.parentHost = document.createElement("div");
        state.parentHost.className = parentClass;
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
        state.parentSheet = new CSSStyleSheet();
        state.parentSheet.replaceSync(
            parentSelector + " { " + propertyName + ": rgb(52 108 172); }"
        );
        parentRule = findStyleRule(state.parentSheet, parentSelector);
        state.parentRoot.adoptedStyleSheets = [
            ...Array.from(state.parentRoot.adoptedStyleSheets || []),
            state.parentSheet
        ];
        let parentReadyResult = await waitUntil(() => parentReady, 3000);
        state.parentHost.removeEventListener("ldm-root-v1-root-ready", parentReadyHandler);
        if(!parentReadyResult) throw new Error("Parent ShadowRoot did not become ready.");

        report.stage = "first-child-demand";
        childA = await createChildRoot("a", selectorA, targetA);
        let initialA = await waitUntil(() => {
            let site = inspectUseSite(childA.root, childA.target, childA.selector);
            if(!site.resolved) return null;
            let definitionCount = getAliasDefinitionOutputCount(state.parentRoot, site.aliasName);
            return definitionCount === 1 ? { site, definitionCount } : null;
        }, 3000);
        if(!initialA) throw new Error("First Child Demand did not create one Parent-owned Definition Output.");
        report.firstChildDemand = {
            site: initialA.site,
            parentDefinitionOutputCount: initialA.definitionCount
        };
        let sharedAliasName = initialA.site.aliasName;
        let parentDefinitionRuleBefore = getOutputRules(state.parentRoot).find(rule =>
            rule.style.getPropertyValue(sharedAliasName).trim() !== ""
        ) || null;
        let parentOutputSheetsBefore = getOutputSheets(state.parentRoot);

        report.stage = "duplicate-child-demand";
        childB = await createChildRoot("b", selectorB, targetB);
        let duplicateDemand = await waitUntil(() => {
            let siteA = inspectUseSite(childA.root, childA.target, childA.selector);
            let siteB = inspectUseSite(childB.root, childB.target, childB.selector);
            let definitionCount = getAliasDefinitionOutputCount(state.parentRoot, sharedAliasName);
            if(!siteA.resolved || !siteB.resolved ||
                siteA.aliasName !== sharedAliasName ||
                siteB.aliasName !== sharedAliasName ||
                definitionCount !== 1) return null;
            return { siteA, siteB, definitionCount };
        }, 3000);
        if(!duplicateDemand) throw new Error("Second Child Demand did not share the existing Parent Definition Output.");
        let parentDefinitionRuleAfterDuplicate = getOutputRules(state.parentRoot).find(rule =>
            rule.style.getPropertyValue(sharedAliasName).trim() !== ""
        ) || null;
        let parentOutputSheetsAfterDuplicate = getOutputSheets(state.parentRoot);
        report.duplicateChildDemand = {
            siteA: duplicateDemand.siteA,
            siteB: duplicateDemand.siteB,
            parentDefinitionOutputCount: duplicateDemand.definitionCount,
            parentDefinitionRuleIdentityPreserved:
                !!parentDefinitionRuleBefore &&
                parentDefinitionRuleBefore === parentDefinitionRuleAfterDuplicate,
            parentOutputSheetIdentityPreserved:
                parentOutputSheetsBefore.length === parentOutputSheetsAfterDuplicate.length &&
                parentOutputSheetsBefore.every((sheet, index) =>
                    sheet === parentOutputSheetsAfterDuplicate[index]
                )
        };

        report.stage = "remove-one-demand";
        childA.sourceRule.style.removeProperty("color");
        let oneDemandRemains = await waitUntil(() => {
            let siteA = inspectUseSite(childA.root, childA.target, childA.selector);
            let siteB = inspectUseSite(childB.root, childB.target, childB.selector);
            let definitionCount = getAliasDefinitionOutputCount(state.parentRoot, sharedAliasName);
            if(siteA.resolved || !siteB.resolved || definitionCount !== 1) return null;
            return { siteA, siteB, definitionCount };
        }, 3000);
        if(!oneDemandRemains) throw new Error("Removing one Child Demand removed the still-demanded Parent Definition Output.");
        let parentDefinitionRuleAfterOneRemoval = getOutputRules(state.parentRoot).find(rule =>
            rule.style.getPropertyValue(sharedAliasName).trim() !== ""
        ) || null;
        report.oneDemandRemoved = {
            siteA: oneDemandRemains.siteA,
            siteB: oneDemandRemains.siteB,
            parentDefinitionOutputCount: oneDemandRemains.definitionCount,
            parentDefinitionRuleIdentityPreserved:
                !!parentDefinitionRuleAfterDuplicate &&
                parentDefinitionRuleAfterDuplicate === parentDefinitionRuleAfterOneRemoval
        };

        report.stage = "remove-final-demand";
        childB.sourceRule.style.removeProperty("color");
        let noDemandRemains = await waitUntil(() => {
            let siteB = inspectUseSite(childB.root, childB.target, childB.selector);
            let definitionCount = getAliasDefinitionOutputCount(state.parentRoot, sharedAliasName);
            if(siteB.resolved || definitionCount !== 0) return null;
            return { siteB, definitionCount };
        }, 3000);
        if(!noDemandRemains) throw new Error("Removing the final Child Demand did not remove the Parent Definition Output.");
        report.finalDemandRemoved = noDemandRemains;

        report.stage = "final-assertions";
        report.checks = {
            buildIdsMatch:
                report.build.content === report.expectedBuild.content &&
                report.build.main === report.expectedBuild.main,
            parentAndBothChildRootsReady:
                !!state.parentRoot && !!childA?.root && !!childB?.root,
            firstChildDemandCreatedParentDefinitionOutput:
                report.firstChildDemand.site.resolved &&
                report.firstChildDemand.parentDefinitionOutputCount === 1,
            duplicateChildDemandSharedSameAlias:
                report.duplicateChildDemand.siteA.aliasName ===
                    report.duplicateChildDemand.siteB.aliasName &&
                report.duplicateChildDemand.parentDefinitionOutputCount === 1,
            duplicateDemandKeptExistingParentOutputIdentity:
                report.duplicateChildDemand.parentDefinitionRuleIdentityPreserved &&
                report.duplicateChildDemand.parentOutputSheetIdentityPreserved,
            removingOneDemandPreservedOtherDemandAndParentOutput:
                !report.oneDemandRemoved.siteA.resolved &&
                report.oneDemandRemoved.siteB.resolved &&
                report.oneDemandRemoved.parentDefinitionOutputCount === 1 &&
                report.oneDemandRemoved.parentDefinitionRuleIdentityPreserved,
            removingFinalDemandRemovedParentDefinitionOutput:
                !report.finalDemandRemoved.siteB.resolved &&
                report.finalDemandRemoved.parentDefinitionOutputCount === 0
        };
        report.corePass = Object.values(report.checks).every(Boolean);
        report.stage = report.corePass ? "completed" : "failed";
        if(!report.corePass) report.error = "One or more Demand-effective Signature checks failed.";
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
            childA: childA ? inspectUseSite(childA.root, childA.target, childA.selector) : null,
            childB: childB ? inspectUseSite(childB.root, childB.target, childB.selector) : null,
            parentDefinitionOutputCount: state.parentRoot && report.firstChildDemand?.site?.aliasName
                ? getAliasDefinitionOutputCount(state.parentRoot, report.firstChildDemand.site.aliasName)
                : null
        };
        report.stage = "failed";
        report.pass = false;
    } finally {
        if(state.cleaned !== true) cleanup();
    }
    return finish();
})();
