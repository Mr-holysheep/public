// Run in the DevTools Main World Console after loading Content CO588.
// ShadowRoot processing must be ON and the page must have been reloaded after changing the setting.
console.log("[LDM CO588 ShadowRoot Inline R2] Inline Use-site Cache probe started.");
let progress = (stage, detail = null) => console.info("[LDM CO588 ShadowRoot Inline R2] Progress:", stage, detail);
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
        content: "LDM-CONTENT-20270102-CO588"
    };
    if(!handshake || mainBuild.buildId !== expectedBuild.main || contentBuild.buildId !== expectedBuild.content) {
        let mismatch = { expectedBuild, actualBuild: { main: mainBuild?.buildId || null, content: contentBuild?.buildId || null } };
        console.error("[LDM CO588 ShadowRoot Inline R2] Build mismatch. Probe stopped.", mismatch);
        alert("LDM CO588 ShadowRoot Inline R2 Build mismatch. Check console.");
        return;
    }
    progress("build-handshake-passed", { main: mainBuild.buildId, content: contentBuild.buildId });
    let report = {
        test: "CO588 ShadowRoot Inline Use-site Cache Runtime R2",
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
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report.", report);
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report JSON.", JSON.stringify(report));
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
    globalThis.__LDM_CO588_SHADOWROOT_INLINE_CACHE_PROBE__ = {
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
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report.", report);
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report JSON.", JSON.stringify(report));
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
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report.", report);
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report JSON.", JSON.stringify(report));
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
        console.error("[LDM CO588 ShadowRoot Inline R2] Initial report.", report);
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report JSON.", JSON.stringify(report));
        return;
    }

    let inlineConsumer = document.createElement("div");
    inlineConsumer.setAttribute("data-ldm-co588-inline-consumer",probeId);
    inlineConsumer.style.setProperty("color","var(" + finalProperty + ")");
    inlineConsumer.style.setProperty(
        "background-color",
        "color-mix(in srgb, var(" + finalProperty + "), white)"
    );
    nodeB.append(inlineConsumer);
    globalThis.__LDM_CO588_SHADOWROOT_INLINE_CACHE_PROBE__ = {
        cleanup,
        report,
        host,
        shadowRoot,
        inlineConsumer,
        expectedNames
    };
    progress("insert-inline-use-site-consumer");
    let inlineReadyResult = await waitForProbeRoot(root =>
        root.mapping?.consumerUseSites?.filter(item =>
            item.ref?.startsWith("inline:") &&
            item.rawValue?.includes(finalProperty)
        ).length >= 2 &&
        root.mapping?.ready === true &&
        root.output?.definition?.status === "built" &&
        root.output.definition.mappingCurrent === true &&
        root.output?.useSites?.status === "built",
        "inline-use-site-registration"
    );
    if(!inlineReadyResult.root) {
        report.stage = "failed";
        report.error = "New ShadowRoot Inline Use-site consumer did not enter a current mapping within 3 seconds.";
        report.inlineRegistrationWaitSnapshot = inlineReadyResult.lastSnapshot;
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report.",report);
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report JSON.",JSON.stringify(report));
        return;
    }
    let inlineReady = inlineReadyResult.root;
    let inlineMarkersBefore = getDefinitionMarkers(inlineReady);
    let inlineSourceRuleCountsBefore = {
        a: styleA.sheet?.cssRules?.length ?? null,
        b: styleB.sheet?.cssRules?.length ?? null,
        c: styleC.sheet?.cssRules?.length ?? null,
        d: styleD.sheet?.cssRules?.length ?? null
    };
    let inlineComputedBefore = {
        color: getComputedStyle(inlineConsumer).color,
        backgroundColor: getComputedStyle(inlineConsumer).backgroundColor
    };
    let inlineCacheBefore = inlineReady.mapping.cache;
    report.inlineRegistration = {
        root: summarizeRoot(inlineReady),
        inlineConsumerRefs: inlineReady.mapping.consumerUseSites
            .filter(item => item.ref?.startsWith("inline:")),
        definitionOutputMarkers: inlineMarkersBefore,
        sourceRuleCounts: inlineSourceRuleCountsBefore,
        computed: inlineComputedBefore
    };
    report.checks.inlineRegistrationContainsBothPhases =
        inlineReady.mapping.consumerUseSites.filter(item =>
            item.ref?.startsWith("inline:") &&
            item.property === "color" &&
            item.rawValue?.includes(finalProperty)
        ).length === 1 &&
        inlineReady.mapping.consumerUseSites.filter(item =>
            item.ref?.startsWith("inline:") &&
            item.property === "background-color" &&
            item.rawValue?.includes(finalProperty)
        ).length === 1;
    report.checks.inlineRegistrationDefinitionOutputCurrent =
        inlineReady.output.definition.status === "built" &&
        inlineReady.output.definition.mappingCurrent === true;
    if(!report.checks.inlineRegistrationContainsBothPhases ||
        !report.checks.inlineRegistrationDefinitionOutputCurrent) {
        report.stage = "failed";
        report.error = "Inline consumer registration assertions failed.";
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report.",report);
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report JSON.",JSON.stringify(report));
        return;
    }

    progress("dispatch-inline-use-site-mutation");
    inlineConsumer.style.setProperty("color","var(" + baseProperty + ")");
    inlineConsumer.style.setProperty(
        "background-color",
        "color-mix(in srgb, var(" + baseProperty + "), white)"
    );
    let inlineMutationResult = await waitForProbeRoot(root => {
        let inlineUseSites = root.mapping?.consumerUseSites?.filter(item =>
            item.ref?.startsWith("inline:") &&
            item.rawValue?.includes(baseProperty)
        ) || [];
        let colorCache = root.mapping?.cache?.color;
        let nonColorCache = root.mapping?.cache?.nonColor;
        return inlineUseSites.length >= 2 &&
            root.mapping?.ready === true &&
            root.output?.definition?.status === "built" &&
            root.output.definition.mappingCurrent === true &&
            root.output?.useSites?.status === "built" &&
            colorCache?.valueReuseCount >= 4 &&
            nonColorCache?.valueReuseCount >= 4 &&
            colorCache?.definitionReadCount === 0 &&
            nonColorCache?.definitionReadCount === 0;
    },"inline-use-site-cache-reuse");
    if(!inlineMutationResult.root) {
        report.stage = "failed";
        report.error = "ShadowRoot Inline Use-site Mutation did not complete with Definition Value Cache reuse within 3 seconds.";
        report.inlineMutationWaitSnapshot = inlineMutationResult.lastSnapshot;
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report.",report);
        console.error("[LDM CO588 ShadowRoot Inline R2] Final report JSON.",JSON.stringify(report));
        return;
    }
    progress("inline-use-site-mutation-ready");
    let afterInlineMutation = inlineMutationResult.root;
    let inlineCacheAfter = afterInlineMutation.mapping.cache;
    let inlineComputedAfter = {
        color: getComputedStyle(inlineConsumer).color,
        backgroundColor: getComputedStyle(inlineConsumer).backgroundColor
    };
    let inlineMarkersAfter = getDefinitionMarkers(afterInlineMutation);
    let inlineSourceRuleCountsAfter = {
        a: styleA.sheet?.cssRules?.length ?? null,
        b: styleB.sheet?.cssRules?.length ?? null,
        c: styleC.sheet?.cssRules?.length ?? null,
        d: styleD.sheet?.cssRules?.length ?? null
    };
    report.inlineMutation = {
        root: summarizeRoot(afterInlineMutation),
        inlineUseSites: afterInlineMutation.mapping.consumerUseSites.filter(item =>
            item.ref?.startsWith("inline:")
        ),
        definitionOutputMarkers: inlineMarkersAfter,
        computedBefore: inlineComputedBefore,
        computedAfter: inlineComputedAfter,
        sourceRuleCountsBefore: inlineSourceRuleCountsBefore,
        sourceRuleCountsAfter: inlineSourceRuleCountsAfter
    };
    report.checks.inlineMutationReusesColorCache =
        inlineCacheAfter.color.reused === true &&
        inlineCacheAfter.color.useSiteCount > 0 &&
        inlineCacheAfter.color.hitNames.length === 1 &&
        inlineCacheAfter.color.hitNames.includes(baseProperty) &&
        inlineCacheAfter.color.missNames.length === 0 &&
        inlineCacheAfter.color.valueReuseCount >= 4 &&
        inlineCacheAfter.color.definitionReadCount === 0 &&
        inlineCacheAfter.color.definitionTransformCount === 0;
    report.checks.inlineMutationReusesNonColorCache =
        inlineCacheAfter.nonColor.reused === true &&
        inlineCacheAfter.nonColor.useSiteCount > 0 &&
        inlineCacheAfter.nonColor.hitNames.length === 1 &&
        inlineCacheAfter.nonColor.hitNames.includes(baseProperty) &&
        inlineCacheAfter.nonColor.missNames.length === 0 &&
        inlineCacheAfter.nonColor.valueReuseCount >= 4 &&
        inlineCacheAfter.nonColor.definitionReadCount === 0 &&
        inlineCacheAfter.nonColor.definitionTransformCount === 0;
    report.checks.inlineMutationPreservesStoredDefinitionValues =
        inlineCacheAfter.color.storedValueCount === inlineCacheBefore.color.storedValueCount &&
        inlineCacheAfter.nonColor.storedValueCount === inlineCacheBefore.nonColor.storedValueCount;
    report.checks.inlineMutationPreservesDefinitionOutputSheets =
        inlineMarkersBefore.length === 2 &&
        inlineMarkersAfter.length === 2 &&
        inlineMarkersBefore.every(before => inlineMarkersAfter.some(after =>
            before[0] === after[0] && before[1] === after[1]
        ));
    report.checks.inlineMutationPreservesStylesheetSourceRuleCounts =
        inlineSourceRuleCountsBefore.a === inlineSourceRuleCountsAfter.a &&
        inlineSourceRuleCountsBefore.b === inlineSourceRuleCountsAfter.b &&
        inlineSourceRuleCountsBefore.c === inlineSourceRuleCountsAfter.c &&
        inlineSourceRuleCountsBefore.d === inlineSourceRuleCountsAfter.d;
    report.checks.inlineMutationUpdatesComputedValues =
        inlineComputedAfter.color !== inlineComputedBefore.color &&
        inlineComputedAfter.backgroundColor !== inlineComputedBefore.backgroundColor;
    report.checks.inlineMutationOutputMappingCurrent =
        afterInlineMutation.mapping.ready === true &&
        afterInlineMutation.output.definition.status === "built" &&
        afterInlineMutation.output.definition.mappingCurrent === true &&
        afterInlineMutation.output.useSites.status === "built";
    report.pass = Object.values(report.checks).every(Boolean);
    report.stage = report.pass ? "completed" : "failed";
    report.error = report.pass ? null :
        "One or more ShadowRoot Inline Use-site Cache reuse or Output identity assertions failed.";
    report.final = summarizeRoot(afterInlineMutation);
    console.log("[LDM CO588 ShadowRoot Inline R2] Final report.",report);
    console.log("[LDM CO588 ShadowRoot Inline R2] Final report JSON.",JSON.stringify(report));
})().catch(error => {
    console.error("[LDM CO588 ShadowRoot Inline R2] Unhandled error.",error);
});
