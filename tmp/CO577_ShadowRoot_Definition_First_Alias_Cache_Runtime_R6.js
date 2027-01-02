// Run in the DevTools Main World Console after loading Content CO587.
// ShadowRoot processing must be ON and the page must have been reloaded after changing the setting.
console.log("[LDM CO577 ShadowRoot R6] Definition-first Alias Cache probe started.");
let progress = (stage, detail = null) => console.info("[LDM CO577 ShadowRoot R6] Progress:", stage, detail);
(async () => {
    let delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    let waitUntil = async (callback, timeout = 2800) => {
        let deadline = Date.now() + Math.min(timeout, 3000);
        while(Date.now() <= deadline) {
            let result = await callback();
            if(result) return result;
            await delay(40);
        }
        return null;
    };
    let requestId = "CO577-SHADOW-R4-BUILD-" + Date.now().toString(36);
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
    progress("waiting-build-handshake");
    let handshake = await waitUntil(() => mainBuild && contentBuild, 1500);
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentHandler);
    let expectedBuild = {
        main: "LDM-MAIN-20261230-MA36",
        content: "LDM-CONTENT-20270102-CO587"
    };
    if(!handshake || mainBuild.buildId !== expectedBuild.main || contentBuild.buildId !== expectedBuild.content) {
        let mismatch = { expectedBuild, actualBuild: { main: mainBuild?.buildId || null, content: contentBuild?.buildId || null } };
        console.error("[LDM CO577 ShadowRoot R6] Build mismatch. Probe stopped.", mismatch);
        alert("LDM CO577 ShadowRoot R4 Build mismatch. Check console.");
        return;
    }
    progress("build-handshake-passed", { main: mainBuild.buildId, content: contentBuild.buildId });
    let report = {
        test: "CO577 ShadowRoot Definition-first Alias Cache Runtime R6",
        build: { main: mainBuild.buildId, content: contentBuild.buildId },
        expectedBuild,
        stage: "setup",
        mode: null,
        pass: false,
        checks: {},
        error: null
    };
    let suffix = Date.now().toString(36);
    let probeId = "co577-shadow-" + suffix;
    let baseProperty = "--co577-shadow-base-" + suffix;
    let toneProperty = "--co577-shadow-tone-" + suffix;
    let derivedProperty = "--co577-shadow-derived-" + suffix;
    let finalProperty = "--co577-shadow-final-" + suffix;
    let expectedNames = [baseProperty, toneProperty, derivedProperty, finalProperty];
    let selectorA = ".co577-shadow-host-a-" + suffix;
    let selectorB = ".co577-shadow-host-b-" + suffix;
    let selectorC = ".co577-shadow-consumer-c-" + suffix;
    let selectorD = ".co577-shadow-consumer-d-" + suffix;
    let host = document.createElement("div");
    host.id = probeId;
    host.setAttribute("data-ldm-co577-shadow-probe", probeId);
    let shadowRoot = null;
    try {
        shadowRoot = host.attachShadow({ mode: "open" });
    } catch(error) {
        report.stage = "failed";
        report.error = "ShadowRoot fixture creation failed: " + String(error);
        console.error("[LDM CO577 ShadowRoot R6] Final report.", report);
        console.error("[LDM CO577 ShadowRoot R6] Final report JSON.", JSON.stringify(report));
        return;
    }
    let styleA = document.createElement("style");
    let styleB = document.createElement("style");
    let styleC = document.createElement("style");
    let styleD = document.createElement("style");
    for(let [index, element] of [styleA, styleB, styleC, styleD].entries()) {
        element.setAttribute("data-ldm-co577-shadow-style", ["a", "b", "c", "d"][index]);
    }
    styleA.textContent = [
        selectorA + " {",
        "  " + baseProperty + ": rgb(29 50 71);",
        "  " + toneProperty + ": color-mix(in srgb, var(" + baseProperty + ") 35%, white);",
        "}"
    ].join("\n");
    styleB.textContent = [
        selectorB + " {",
        "  " + derivedProperty + ": var(" + toneProperty + ");",
        "  " + finalProperty + ": var(" + derivedProperty + ");",
        "}"
    ].join("\n");
    styleC.textContent = selectorC + " { color: rgb(1 2 3); background-color: rgb(4 5 6); }";
    styleD.textContent = selectorD + " { color: rgb(7 8 9); background-color: rgb(10 11 12); }";
    let nodeA = document.createElement("div");
    let nodeB = document.createElement("div");
    let consumerC = document.createElement("div");
    let consumerD = document.createElement("div");
    nodeA.className = selectorA.slice(1);
    nodeB.className = selectorB.slice(1);
    consumerC.className = selectorC.slice(1);
    consumerD.className = selectorD.slice(1);
    nodeA.append(nodeB);
    nodeB.append(consumerC, consumerD);
    shadowRoot.append(styleA, styleB, styleC, styleD, nodeA);
    (document.body || document.documentElement).append(host);
    let cleanup = () => host.remove();
    globalThis.__LDM_CO577_SHADOWROOT_ALIAS_CACHE_PROBE__ = {
        cleanup,
        report,
        host,
        shadowRoot,
        expectedNames
    };
    report.suffix = suffix;
    report.probeId = probeId;
    report.properties = { baseProperty, toneProperty, derivedProperty, finalProperty };
    let requestRuntimeDiagnostic = async (label, timeout = 400) => {
        let diagnosticRequestId = "CO577-SHADOW-RUNTIME-" + Date.now().toString(36) + "-" + label;
        let response = null;
        let handler = event => {
            if(event.target !== window || event.currentTarget !== window ||
                event.bubbles || event.composed || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === diagnosticRequestId) response = payload;
            } catch(error) {}
        };
        window.addEventListener("ldm-co563-runtime-diagnostic-response-v1-event", handler);
        window.dispatchEvent(new CustomEvent("ldm-co563-runtime-diagnostic-request-v1-event", {
            detail: JSON.stringify({ requestId: diagnosticRequestId, shadowRootProbeId: probeId }),
            bubbles: false,
            composed: false
        }));
        let result = await waitUntil(() => response, Math.min(timeout, 3000));
        window.removeEventListener("ldm-co563-runtime-diagnostic-response-v1-event", handler);
        return result;
    };
    let getProbeRoot = diagnostic => diagnostic?.shadowRoots?.find(item => item.probeId === probeId) || null;
    let waitForProbeRoot = async (predicate, label, timeout = 2800) => {
        let lastSnapshot = null;
        let attempts = 0;
        progress("wait-start", { label, timeout });
        let result = await waitUntil(async () => {
            let diagnostic = await requestRuntimeDiagnostic(label, 300);
            let root = getProbeRoot(diagnostic);
            if(diagnostic) lastSnapshot = { runtime: diagnostic.runtime, root };
            attempts++;
            if(attempts === 1 || attempts % 3 === 0) progress("wait-poll", {
                label,
                attempts,
                rootFound: !!root,
                mappingReady: root?.mappingReady ?? null,
                mutationRefreshContextDiagnostic: root?.mutationRefreshContextDiagnostic || null
            });
            return root && predicate(root, diagnostic) ? { diagnostic, root } : null;
        }, timeout);
        progress(result ? "wait-complete" : "wait-timeout", {
            label,
            attempts,
            mutationRefreshContextDiagnostic: lastSnapshot?.root?.mutationRefreshContextDiagnostic || null
        });
        return result ? { ...result, lastSnapshot } : { diagnostic: null, root: null, lastSnapshot };
    };
    let summarizeCache = cache => ({
        entryNames: cache?.entryNames || [],
        reused: cache?.reused === true,
        useSiteCount: cache?.useSiteCount || 0,
        hitNames: cache?.hitNames || [],
        missNames: cache?.missNames || [],
        cachedValueCount: cache?.cachedValueCount || 0,
        storedValueCount: cache?.storedValueCount || 0,
        valueReuseCount: cache?.valueReuseCount || 0,
        definitionReadCount: cache?.definitionReadCount || 0,
        definitionTransformCount: cache?.definitionTransformCount || 0
    });
    let summarizeRoot = root => root ? ({
        lifecycle: root.lifecycle,
        bridgeState: root.bridgeState,
        snapshotMappingState: root.snapshotMappingState,
        mappingReady: root.mappingReady,
        needsFullReconcile: root.needsFullReconcile,
        initializationError: root.initializationError,
        snapshot: root.snapshot,
        mapping: {
            ready: root.mapping?.ready,
            variableNames: root.mapping?.variableNames || [],
            colorAliases: root.mapping?.colorAliasByName || [],
            nonColorAliases: root.mapping?.nonColorAliasByName || [],
            definitions: root.mapping?.definitions || [],
            consumerUseSites: root.mapping?.consumerUseSites || [],
            cache: {
                color: summarizeCache(root.mapping?.cache?.color),
                nonColor: summarizeCache(root.mapping?.cache?.nonColor)
            }
        },
        output: root.output,
        mutationRefreshContextDiagnostic: root.mutationRefreshContextDiagnostic || null,
        sourceStyles: root.sourceStyles
    }) : null;
    let current = await requestRuntimeDiagnostic("preflight");
    report.mode = current?.runtime?.shadowRootProcessingEnabled === true ? "definition-first" : "shadowroot-disabled";
    report.checks.shadowRootProcessingEnabled = current?.runtime?.shadowRootProcessingEnabled === true;
    report.checks.runtimeEnabled = current?.runtime?.enabled === true;
    if(!report.checks.shadowRootProcessingEnabled || !report.checks.runtimeEnabled) {
        report.stage = "failed";
        report.error = "ShadowRoot processing is not ON for this page lifecycle. Set it ON in the UI and reload before running this probe.";
        report.preflight = current?.runtime || null;
        console.error("[LDM CO577 ShadowRoot R6] Final report.", report);
        console.error("[LDM CO577 ShadowRoot R6] Final report JSON.", JSON.stringify(report));
        return;
    }
    progress("waiting-initial-definition-first");
    let initialResult = await waitForProbeRoot(root =>
        root.mappingReady === true &&
        root.bridgeState === "ready" &&
        root.snapshotMappingState === "ready" &&
        root.mapping?.ready === true &&
        root.output?.definition?.status === "built" &&
        root.output.definition.mappingCurrent === true &&
        root.snapshot?.layerTreeComplete === true,
        "initial-definition-first"
    );
    if(!initialResult.root) {
        report.stage = "failed";
        report.error = "ShadowRoot initial Definition-first mapping/output did not settle within 3 seconds.";
        report.initialWaitSnapshot = initialResult.lastSnapshot;
        console.error("[LDM CO577 ShadowRoot R6] Final report.", report);
        console.error("[LDM CO577 ShadowRoot R6] Final report JSON.", JSON.stringify(report));
        return;
    }
    progress("initial-definition-first-ready");
    let initial = initialResult.root;
    let initialColorAliases = new Set((initial.mapping.colorAliasByName || []).map(entry => entry[0]));
    let initialNonColorAliases = new Set((initial.mapping.nonColorAliasByName || []).map(entry => entry[0]));
    let initialColorCache = new Set(initial.mapping.cache.color.entryNames);
    let initialNonColorCache = new Set(initial.mapping.cache.nonColor.entryNames);
    let initialSourceIDs = new Map((initial.sourceStyles || []).map(item => [item.sourceId, item.sheetID]));
    let definitionSourceIDs = [initialSourceIDs.get("a"), initialSourceIDs.get("b")].filter(Number.isSafeInteger);
    let getDefinitionMarkers = root => {
        let ids = new Set(definitionSourceIDs);
        return (root?.output?.definition?.sheets || [])
            .filter(item => ids.has(item.sheetID))
            .map(item => [item.sheetID, item.marker, item.built, item.adopted])
            .sort((a, b) => a[0] - b[0]);
    };
    let initialMarkers = getDefinitionMarkers(initial);
    let initialRuleCounts = {
        a: styleA.sheet?.cssRules?.length ?? null,
        b: styleB.sheet?.cssRules?.length ?? null,
        c: styleC.sheet?.cssRules?.length ?? null,
        d: styleD.sheet?.cssRules?.length ?? null
    };
    report.initial = {
        root: summarizeRoot(initial),
        definitionSourceIDs,
        definitionOutputMarkers: initialMarkers,
        sourceRuleCounts: initialRuleCounts,
        computed: {
            colorC: getComputedStyle(consumerC).color,
            backgroundC: getComputedStyle(consumerC).backgroundColor,
            colorD: getComputedStyle(consumerD).color,
            backgroundD: getComputedStyle(consumerD).backgroundColor
        }
    };
    report.checks.definitionAliasesExistBeforeUseSite =
        expectedNames.every(name => initialColorAliases.has(name) && initialNonColorAliases.has(name));
    report.checks.definitionCachesExistBeforeUseSite =
        expectedNames.every(name => initialColorCache.has(name) && initialNonColorCache.has(name));
    report.checks.definitionCacheValuesStoredBeforeUseSite =
        initial.mapping.cache.color.storedValueCount >= 4 &&
        initial.mapping.cache.nonColor.storedValueCount >= 4;
    report.checks.noFixtureUseSitesBeforeDemand = initial.mapping.consumerUseSites.length === 0;
    report.checks.definitionOutputBuiltBeforeUseSite =
        initial.output.definition.status === "built" &&
        initial.output.definition.mappingCurrent === true &&
        initial.output.definition.aliasDefinitionCount >= 4;
    report.checks.definitionOutputSheetsAdopted =
        definitionSourceIDs.length === 2 &&
        initialMarkers.length === 2 &&
        initialMarkers.every(item => item[1] && item[2] === true && item[3] === true);
    if(!Object.values(report.checks).every(Boolean)) {
        report.stage = "failed";
        report.error = "Initial ShadowRoot Definition-first assertions did not all pass.";
        console.error("[LDM CO577 ShadowRoot R6] Initial report.", report);
        console.error("[LDM CO577 ShadowRoot R6] Final report JSON.", JSON.stringify(report));
        return;
    }
    let consumerRuleC = Array.from(styleC.sheet?.cssRules || []).find(rule => rule?.selectorText === selectorC && rule.style);
    let consumerRuleD = Array.from(styleD.sheet?.cssRules || []).find(rule => rule?.selectorText === selectorD && rule.style);
    if(!consumerRuleC || !consumerRuleD) {
        report.stage = "failed";
        report.error = "Existing ShadowRoot consumer CSSStyleRule fixtures are unavailable.";
        console.error("[LDM CO577 ShadowRoot R6] Final report.", report);
        console.error("[LDM CO577 ShadowRoot R6] Final report JSON.", JSON.stringify(report));
        return;
    }
    let sourceRuleCountC = styleC.sheet.cssRules.length;
    let sourceRuleCountD = styleD.sheet.cssRules.length;
    progress("dispatch-first-use-site-mutation", { sheet: "c" });
    consumerRuleC.style.setProperty("color", "var(" + finalProperty + ")");
    consumerRuleC.style.setProperty("background-color", "color-mix(in srgb, var(" + finalProperty + "), white)");
    let firstResult = await waitForProbeRoot(root =>
        root.mapping?.consumerUseSites?.filter(item => item.rawValue?.includes(finalProperty)).length >= 2 &&
        root.mapping?.ready === true &&
        root.output?.definition?.status === "built" &&
        root.output.definition.mappingCurrent === true,
        "first-use-site-cache-reuse"
    );
    if(!firstResult.root) {
        report.stage = "failed";
        report.error = "First ShadowRoot Use-site Mutation did not settle within 3 seconds.";
        report.firstWaitSnapshot = firstResult.lastSnapshot;
        console.error("[LDM CO577 ShadowRoot R6] Final report.", report);
        console.error("[LDM CO577 ShadowRoot R6] Final report JSON.", JSON.stringify(report));
        return;
    }
    progress("first-use-site-mutation-ready");
    let first = firstResult.root;
    let firstMarkers = getDefinitionMarkers(first);
    let firstStats = first.mapping.cache;
    report.firstDemand = {
        root: summarizeRoot(first),
        definitionOutputMarkers: firstMarkers,
        computedColor: getComputedStyle(consumerC).color,
        computedBackgroundColor: getComputedStyle(consumerC).backgroundColor,
        sourceRuleCountBefore: sourceRuleCountC,
        sourceRuleCountAfter: styleC.sheet.cssRules.length
    };
    report.checks.firstDemandReusesColorCache =
        firstStats.color.reused === true &&
        Number(firstStats.color.useSiteCount) > 0 &&
        expectedNames.every(name => firstStats.color.hitNames.includes(name)) &&
        expectedNames.every(name => !firstStats.color.missNames.includes(name)) &&
        firstStats.color.valueReuseCount >= 4 &&
        firstStats.color.definitionReadCount === 0 &&
        firstStats.color.definitionTransformCount === 0;
    report.checks.firstDemandReusesNonColorCache =
        firstStats.nonColor.reused === true &&
        Number(firstStats.nonColor.useSiteCount) > 0 &&
        expectedNames.every(name => firstStats.nonColor.hitNames.includes(name)) &&
        expectedNames.every(name => !firstStats.nonColor.missNames.includes(name)) &&
        firstStats.nonColor.valueReuseCount >= 4 &&
        firstStats.nonColor.definitionReadCount === 0 &&
        firstStats.nonColor.definitionTransformCount === 0;
    report.checks.firstDemandKeepsDefinitionOutputSheets =
        initialMarkers.length === 2 &&
        firstMarkers.length === 2 &&
        initialMarkers.every(before => firstMarkers.some(after =>
            before[0] === after[0] && before[1] === after[1]
        ));
    report.checks.firstDemandKeepsDefinitionCacheValues =
        firstStats.color.storedValueCount === initial.mapping.cache.color.storedValueCount &&
        firstStats.nonColor.storedValueCount === initial.mapping.cache.nonColor.storedValueCount;
    report.checks.firstDemandKeepsSourceRuleCount =
        report.firstDemand.sourceRuleCountBefore === report.firstDemand.sourceRuleCountAfter;
    report.checks.firstDemandComputedValuesUpdated =
        report.firstDemand.computedColor !== "rgb(1, 2, 3)" &&
        report.firstDemand.computedBackgroundColor !== "rgb(4, 5, 6)";
    progress("dispatch-second-use-site-mutation", { sheet: "d" });
    consumerRuleD.style.setProperty("color", "var(" + finalProperty + ")");
    consumerRuleD.style.setProperty("background-color", "color-mix(in srgb, var(" + finalProperty + "), white)");
    let secondResult = await waitForProbeRoot(root =>
        root.mapping?.consumerUseSites?.filter(item => item.rawValue?.includes(finalProperty)).length >= 4 &&
        root.mapping?.ready === true &&
        root.output?.definition?.status === "built" &&
        root.output.definition.mappingCurrent === true,
        "second-use-site-cache-reuse"
    );
    if(!secondResult.root) {
        report.stage = "failed";
        report.error = "Second ShadowRoot Use-site Mutation did not settle within 3 seconds.";
        report.secondWaitSnapshot = secondResult.lastSnapshot;
        console.error("[LDM CO577 ShadowRoot R6] Final report.", report);
        console.error("[LDM CO577 ShadowRoot R6] Final report JSON.", JSON.stringify(report));
        return;
    }
    progress("second-use-site-mutation-ready");
    let second = secondResult.root;
    let secondMarkers = getDefinitionMarkers(second);
    let secondStats = second.mapping.cache;
    report.secondDemand = {
        root: summarizeRoot(second),
        definitionOutputMarkers: secondMarkers,
        computedColor: getComputedStyle(consumerD).color,
        computedBackgroundColor: getComputedStyle(consumerD).backgroundColor,
        sourceRuleCountBefore: sourceRuleCountD,
        sourceRuleCountAfter: styleD.sheet.cssRules.length
    };
    report.checks.secondDemandReusesColorCache =
        secondStats.color.reused === true &&
        Number(secondStats.color.useSiteCount) > 0 &&
        expectedNames.every(name => secondStats.color.hitNames.includes(name)) &&
        expectedNames.every(name => !secondStats.color.missNames.includes(name)) &&
        secondStats.color.valueReuseCount >= 4 &&
        secondStats.color.definitionReadCount === 0 &&
        secondStats.color.definitionTransformCount === 0;
    report.checks.secondDemandReusesNonColorCache =
        secondStats.nonColor.reused === true &&
        Number(secondStats.nonColor.useSiteCount) > 0 &&
        expectedNames.every(name => secondStats.nonColor.hitNames.includes(name)) &&
        expectedNames.every(name => !secondStats.nonColor.missNames.includes(name)) &&
        secondStats.nonColor.valueReuseCount >= 4 &&
        secondStats.nonColor.definitionReadCount === 0 &&
        secondStats.nonColor.definitionTransformCount === 0;
    report.checks.secondDemandKeepsDefinitionOutputSheets =
        firstMarkers.length === 2 &&
        secondMarkers.length === 2 &&
        firstMarkers.every(before => secondMarkers.some(after =>
            before[0] === after[0] && before[1] === after[1]
        ));
    report.checks.secondDemandKeepsDefinitionCacheValues =
        secondStats.color.storedValueCount === initial.mapping.cache.color.storedValueCount &&
        secondStats.nonColor.storedValueCount === initial.mapping.cache.nonColor.storedValueCount;
    report.checks.secondDemandKeepsSourceRuleCount =
        report.secondDemand.sourceRuleCountBefore === report.secondDemand.sourceRuleCountAfter;
    report.checks.secondDemandComputedValuesUpdated =
        report.secondDemand.computedColor !== "rgb(7, 8, 9)" &&
        report.secondDemand.computedBackgroundColor !== "rgb(10, 11, 12)";
    report.checks.shadowRootMappingCurrent =
        second.mapping.ready === true &&
        second.snapshotMappingState === "ready" &&
        second.snapshot.styleSheetsRevision === second.snapshot.styleSheetsMappedRevision &&
        second.snapshot.layerTreeComplete === true &&
        second.snapshot.layerTreeDirty === false;
    report.checks.shadowRootDefinitionOutputsComplete =
        second.output.definition.status === "built" &&
        second.output.definition.mappingCurrent === true &&
        second.output.definition.sheets.every(item => item.built && item.adopted);

    let baseRule = Array.from(styleA.sheet?.cssRules || []).find(rule =>
        rule?.selectorText === selectorA && rule.style
    );
    if(!baseRule) {
        report.stage = "failed";
        report.error = "Definition mutation fixture CSSStyleRule is unavailable.";
        console.log("[LDM CO577 ShadowRoot R6] Final report.", report);
        console.log("[LDM CO577 ShadowRoot R6] Final report JSON.", JSON.stringify(report));
        return;
    }
    let colorBeforeDefinitionMutation = getComputedStyle(consumerD).color;
    let backgroundBeforeDefinitionMutation = getComputedStyle(consumerD).backgroundColor;
    progress("dispatch-definition-mutation");
    baseRule.style.setProperty(baseProperty, "rgb(80 100 120)");
    let definitionMutationResult = await waitForProbeRoot(root =>
        root.mapping?.ready === true &&
        root.output?.definition?.status === "built" &&
        root.output.definition.mappingCurrent === true &&
        root.mapping?.definitions?.some(item =>
            item.property === baseProperty && item.rawValue?.includes("80 100 120")
        ) &&
        getComputedStyle(consumerD).color !== colorBeforeDefinitionMutation &&
        getComputedStyle(consumerD).backgroundColor !== backgroundBeforeDefinitionMutation,
        "definition-mutation-cache-invalidation"
    );
    if(!definitionMutationResult.root) {
        report.stage = "failed";
        report.error = "Definition mutation invalidation did not settle within 3 seconds.";
        report.definitionMutationWaitSnapshot = definitionMutationResult.lastSnapshot;
        console.log("[LDM CO577 ShadowRoot R6] Final report.", report);
        console.log("[LDM CO577 ShadowRoot R6] Final report JSON.", JSON.stringify(report));
        return;
    }
    progress("definition-mutation-ready");
    let afterDefinitionMutation = definitionMutationResult.root;
    let invalidatedColor = afterDefinitionMutation.mapping.cache.color;
    let invalidatedNonColor = afterDefinitionMutation.mapping.cache.nonColor;
    report.definitionMutation = {
        root: summarizeRoot(afterDefinitionMutation),
        computedColorBefore: colorBeforeDefinitionMutation,
        computedColorAfter: getComputedStyle(consumerD).color,
        computedBackgroundColorBefore: backgroundBeforeDefinitionMutation,
        computedBackgroundColorAfter: getComputedStyle(consumerD).backgroundColor
    };
    report.checks.definitionMutationRejectsPreviousColorCache =
        invalidatedColor.reused !== true &&
        invalidatedColor.definitionReadCount > 0 &&
        invalidatedColor.definitionTransformCount > 0;
    report.checks.definitionMutationRejectsPreviousNonColorCache =
        invalidatedNonColor.reused !== true &&
        invalidatedNonColor.definitionReadCount > 0 &&
        invalidatedNonColor.definitionTransformCount > 0;
    report.checks.definitionMutationUpdatesComputedValues =
        report.definitionMutation.computedColorAfter !== colorBeforeDefinitionMutation &&
        report.definitionMutation.computedBackgroundColorAfter !== backgroundBeforeDefinitionMutation;
    report.pass = Object.values(report.checks).every(Boolean);
    report.stage = report.pass ? "completed" : "failed";
    report.error = report.pass ? null : "One or more ShadowRoot Definition-first, Cache reuse, or Output identity assertions failed.";
    report.final = summarizeRoot(second);
    console.log("[LDM CO577 ShadowRoot R6] Final report.", report);
    console.log("[LDM CO577 ShadowRoot R6] Final report JSON.", JSON.stringify(report));
})().catch(error => {
    console.error("[LDM CO577 ShadowRoot R6] Unhandled error.", error);
});
