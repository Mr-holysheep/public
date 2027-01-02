// Run in the DevTools Main World Console after the page and LDM have settled.
// Each setting change requires a page reload before running this probe again.
console.log("[LDM CO577 R8] Demand-first / Definition-first Alias Cache probe started.");
(async () => {
    let delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    let waitUntil = async (callback, timeout = 2600) => {
        let deadline = Date.now() + Math.min(timeout, 3000);
        while(Date.now() <= deadline) {
            let result = callback();
            if(result) return result;
            await delay(40);
        }
        return null;
    };
    let requestId = "CO577-R8-BUILD-" + Date.now().toString(36);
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
    let handshake = await waitUntil(() => mainBuild && contentBuild, 1500);
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentHandler);
    let expectedMain = "LDM-MAIN-20261230-MA36";
    let expectedContent = "LDM-CONTENT-20270102-CO580";
    let report = {
        test: "CO577 R8 Demand-first Alias Cache under reload-only page preference",
        build: {
            main: mainBuild?.buildId || "(no response)",
            content: contentBuild?.buildId || "(no response)"
        },
        expectedBuild: { main: expectedMain, content: expectedContent },
        stage: "build-handshake",
        mode: null,
        pass: false,
        checks: {},
        error: null
    };
    if(!handshake || report.build.main !== expectedMain || report.build.content !== expectedContent) {
        report.stage = "failed";
        report.error = "Build ID mismatch.";
        console.log("[LDM CO577 R8] Build handshake report JSON.", JSON.stringify(report));
        console.error("[LDM CO577 R8] Build handshake failed.", report);
        alert(
            "[LDM CO577] Build ID mismatch.\n" +
            "Expected MAIN: " + expectedMain + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Expected Content: " + expectedContent + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        return;
    }
    if(!document.head || !document.body || !Array.isArray(document.adoptedStyleSheets)) {
        report.stage = "failed";
        report.error = "Document fixture host unavailable.";
        console.error("[LDM CO577 R8] Fixture host unavailable.", report);
        return;
    }
    let previousProbe = globalThis.__LDM_CO577_DEMAND_FIRST_ALIAS_CACHE_PROBE__;
    try { previousProbe?.cleanup?.(); } catch(error) {}
    let suffix = Date.now().toString(36);
    let baseProperty = "--co562-base-" + suffix;
    let toneProperty = "--co562-tone-" + suffix;
    let derivedProperty = "--co562-derived-" + suffix;
    let finalProperty = "--co562-final-" + suffix;
    let plainProperty = "--co562-plain-" + suffix;
    let idleProperties = Array.from({ length: 24 }, (_, index) =>
        "--co562-idle-" + suffix + "-" + index
    );
    let selectorA = ".co562-demand-host-a-" + suffix;
    let selectorB = ".co562-demand-host-b-" + suffix;
    let selectorC = ".co562-demand-consumer-c-" + suffix;
    let selectorD = ".co562-demand-consumer-d-" + suffix;
    let styleA = document.createElement("style");
    let styleB = document.createElement("style");
    let styleC = document.createElement("style");
    let styleD = document.createElement("style");
    for(let [index, element] of [styleA, styleB, styleC, styleD].entries()) {
        element.setAttribute("data-ldm-co562-probe", ["a", "b", "c", "d"][index] + "-" + suffix);
    }
    styleA.textContent = [
        selectorA + " {",
        "  " + baseProperty + ": rgb(29 50 71);",
        "  " + toneProperty + ": color-mix(in srgb, var(" + baseProperty + ") 35%, white);",
        "  " + plainProperty + ": rgb(82 93 104);",
        ...idleProperties.map((name, index) =>
            "  " + name + ": rgb(" + (30 + index) + " " + (60 + index) + " " + (90 + index) + ");"
        ),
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
    let hostA = document.createElement("div");
    let hostB = document.createElement("div");
    let consumerC = document.createElement("div");
    let consumerD = document.createElement("div");
    hostA.className = selectorA.slice(1);
    hostB.className = selectorB.slice(1);
    consumerC.className = selectorC.slice(1);
    consumerD.className = selectorD.slice(1);
    hostA.append(hostB);
    hostB.append(consumerC, consumerD);
    let cleanup = () => {
        styleA.remove();
        styleB.remove();
        styleC.remove();
        styleD.remove();
        hostA.remove();
    };
    globalThis.__LDM_CO577_DEMAND_FIRST_ALIAS_CACHE_PROBE__ = {
        cleanup,
        report,
        properties: { baseProperty, toneProperty, derivedProperty, finalProperty, plainProperty, idleProperties }
    };
    report.suffix = suffix;
    report.properties = { baseProperty, toneProperty, derivedProperty, finalProperty, plainProperty, idleProperties };
    let requestRuntimeDiagnostic = async (label, timeout = 550) => {
        let diagnosticRequestId = "CO577-RUNTIME-" + Date.now().toString(36) + "-" + label;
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
            detail: JSON.stringify({ requestId: diagnosticRequestId }),
            bubbles: false,
            composed: false
        }));
        let result = await waitUntil(() => response, Math.min(timeout, 3000));
        window.removeEventListener("ldm-co563-runtime-diagnostic-response-v1-event", handler);
        return result;
    };
    let lastWaitSnapshot = null;
    let summarizeDiagnostic = diagnostic => {
        let root = diagnostic?.root || {};
        let mapping = diagnostic?.aliasMappingDiagnostic || {};
        return {
            runtime: {
                enabled: diagnostic?.runtime?.enabled === true,
                processStyleScanCount: diagnostic?.runtime?.processStyleScanCount ?? null,
                processStyleRunning: diagnostic?.runtime?.processStyleRunning === true,
                processStyleRerunRequested: diagnostic?.runtime?.processStyleRerunRequested === true,
                processScheduled: diagnostic?.runtime?.processScheduled === true,
                pendingParserRequestCount: diagnostic?.runtime?.pendingParserRequestCount ?? null
            },
            root: {
                readyState: root.readyState || null,
                documentSnapshotRevision: root.documentSnapshotRevision ?? null,
                mappedRevision: root.mappedRevision ?? null,
                documentSheetCount: root.documentSheetCount ?? null,
                numericSourceSheetCount: root.numericSourceSheetCount ?? null,
                documentSourceSheetCount: root.documentSourceSheetCount ?? null,
                sourceStatusCounts: root.sourceStatusCounts || {},
                layerTreeComplete: root.layerTreeComplete === true,
                layerTreeSnapshotRevision: root.layerTreeSnapshotRevision ?? null,
                outputBuildStatus: root.outputBuildStatus || null,
                outputBuildSnapshotRevision: root.outputBuildSnapshotRevision ?? null,
                outputBuildSourceSheetCount: root.outputBuildSourceSheetCount ?? null,
                outputBuildSheetCount: root.outputBuildSheetCount ?? null,
                adoptedOutputSheetCount: root.adoptedOutputSheetCount ?? null,
                missingOutputSheetCount: root.missingOutputSheetIDs?.length ?? null,
                addedSourceSheetCount: root.sourceSheetIDsAddedAfterBuild?.length ?? null,
                pendingSourceSheetCount: root.sourceSheetIDsPendingAfterBuild?.length ?? null
            },
            sourceStyles: (diagnostic?.sourceStyles || []).map(item => ({
                probeId: item.probeId,
                connected: item.connected === true,
                sheetAvailable: item.sheetAvailable === true,
                ruleCount: item.ruleCount ?? null
            })),
            events: (diagnostic?.events || []).slice(-12).map(item => ({
                stage: item.stage || null,
                reason: item.reason || null,
                source: item.source || null,
                scanId: item.scanId ?? null,
                discoveredSheets: item.discoveredSheets ?? null,
                queuedStylesheets: item.queuedStylesheets ?? null,
                durationMs: item.durationMs ?? null,
                error: item.error ?? null
            })),
            consumerUseSiteCount: mapping.consumerUseSites?.length ?? null,
            colorAliasNameCount: mapping.colorAliasByName?.length ?? null,
            nonColorAliasNameCount: mapping.nonColorAliasByName?.length ?? null
        };
    };
    let isDocumentOutputSettled = diagnostic => {
        let root = diagnostic?.root;
        return root?.outputBuildStatus === "built" &&
            Number.isFinite(root.documentSnapshotRevision) &&
            root.outputBuildSnapshotRevision === root.documentSnapshotRevision &&
            root.missingOutputSheetIDs?.length === 0 &&
            root.sourceSheetIDsAddedAfterBuild?.length === 0 &&
            root.sourceSheetIDsPendingAfterBuild?.length === 0;
    };
    let isDocumentMappingSettled = diagnostic => {
        let root = diagnostic?.root;
        return isDocumentOutputSettled(diagnostic) &&
            root.documentSnapshotRevision === root.mappedRevision;
    };
    let waitForDiagnostic = async (predicate, label, timeout = 3000) => {
        let deadline = Date.now() + Math.min(timeout, 3000);
        lastWaitSnapshot = null;
        while(Date.now() <= deadline) {
            let remaining = deadline - Date.now();
            if(remaining <= 0) break;
            let diagnostic = await requestRuntimeDiagnostic(label, Math.min(520, remaining));
            if(diagnostic) {
                lastWaitSnapshot = summarizeDiagnostic(diagnostic);
                if(predicate(diagnostic)) return diagnostic;
            }
            await delay(Math.min(55, Math.max(0, deadline - Date.now())));
        }
        return null;
    };
    let isOutputSheet = sheet => {
        try {
            let selector = sheet.cssRules?.[0]?.selectorText;
            return typeof selector === "string" &&
                selector.startsWith(':not(*)[data-ldm-output-sheet="ldm-output-sheet-v1-');
        } catch(error) {
            return false;
        }
    };
    let getOutputSheets = () => Array.from(document.adoptedStyleSheets || []).filter(isOutputSheet);
    let visitOutputRules = (selector, sheets = getOutputSheets()) => {
        let matches = [];
        let visit = rules => {
            for(let rule of Array.from(rules || [])) {
                if(rule?.selectorText === selector && rule.style) {
                    let properties = new Map();
                    for(let index = 0; index < rule.style.length; index++) {
                        let name = rule.style.item(index);
                        properties.set(name, rule.style.getPropertyValue(name).trim());
                    }
                    matches.push({ rule, properties });
                }
                if(rule?.cssRules) visit(rule.cssRules);
            }
        };
        for(let sheet of sheets) {
            try { visit(sheet.cssRules); } catch(error) {}
        }
        return matches;
    };
    let findOutputSheet = selector => getOutputSheets().find(sheet =>
        visitOutputRules(selector, [sheet]).length > 0
    ) || null;
    let findRuleProperty = (selector, property) => {
        if(typeof property !== "string") return "";
        for(let entry of visitOutputRules(selector)) {
            if(entry.properties.has(property)) return entry.properties.get(property);
        }
        return "";
    };
    let findAliasName = (entries, property) =>
        entries?.find(entry => entry?.[0] === property)?.[1] || null;
    let expectedNames = [baseProperty, toneProperty, derivedProperty, finalProperty];
    let summarizeCacheStats = (stats, names) => {
        let colorEntries = new Set(stats?.definitionAliasCacheEntryNames || []);
        let colorHits = new Set(stats?.definitionAliasCacheHitNames || []);
        let colorMisses = new Set(stats?.definitionAliasCacheMissNames || []);
        let nonColorHits = new Set(stats?.nonColorDefinitionAliasCacheHitNames || []);
        let nonColorMisses = new Set(stats?.nonColorDefinitionAliasCacheMissNames || []);
        return {
            color: {
                entryNames: names.filter(name => colorEntries.has(name)),
                hitNames: names.filter(name => colorHits.has(name)),
                missNames: names.filter(name => colorMisses.has(name)),
                cachedValueCount: Number(stats?.cachedDefinitionValueCount || 0),
                reused: stats?.definitionAliasCacheReused === true,
                useSiteCount: Number(stats?.definitionAliasCacheUseSiteCount || 0)
            },
            nonColor: {
                ready: stats?.nonColorDefinitionAliasCacheReady === true,
                entryCount: Number(stats?.nonColorDefinitionAliasCacheEntryCount || 0),
                hitNames: names.filter(name => nonColorHits.has(name)),
                missNames: names.filter(name => nonColorMisses.has(name)),
                cachedValueCount: Number(stats?.nonColorCachedDefinitionValueCount || 0),
                reused: stats?.nonColorDefinitionAliasCacheReused === true,
                useSiteCount: Number(stats?.nonColorDefinitionAliasCacheUseSiteCount || 0)
            },
            globalEntryCounts: {
                color: Number(stats?.definitionAliasCacheEntryCount || 0),
                nonColor: Number(stats?.nonColorDefinitionAliasCacheEntryCount || 0)
            }
        };
    };
    try {
        document.head.append(styleA, styleB, styleC, styleD);
        document.body.append(hostA);
        report.stage = "fixture-mapping-wait";
        let initialDiagnostic = await waitForDiagnostic(diagnostic =>
            diagnostic.runtime?.enabled === true &&
            isDocumentOutputSettled(diagnostic) &&
            diagnostic.sourceStyles?.filter(item =>
                item.connected && item.sheetAvailable && item.ruleCount === 1
            ).length >= 4 &&
            visitOutputRules(selectorC).length > 0 &&
            visitOutputRules(selectorD).length > 0 &&
            !!diagnostic.aliasMappingDiagnostic,
            "initial-fixtures",
            3000
        );
        if(!initialDiagnostic?.aliasMappingDiagnostic) {
            report.stage = "failed";
            report.error = "Initial fixture Output baseline did not settle within 3 seconds.";
            report.initialWaitSnapshot = lastWaitSnapshot;
            console.error("[LDM CO577 R8] Initial fixture mapping failed.", report);
            console.log("[LDM CO577 R8] Final report JSON.", JSON.stringify(report));
            return;
        }
        let initialMapping = initialDiagnostic.aliasMappingDiagnostic;
        let initialStats = initialMapping.cacheStats || {};
        let definitionFirstEnabled = initialMapping.definitionFirstAliasEnabled === true;
        report.mode = definitionFirstEnabled ? "definition-first" : "demand-first";
        report.initial = {
            outputSheetCount: getOutputSheets().length,
            sourceRuleCounts: [styleA, styleB, styleC, styleD].map(element => element.sheet?.cssRules?.length ?? -1),
            revision: summarizeDiagnostic(initialDiagnostic),
            fixtureOutputRuleCounts: [selectorA, selectorB, selectorC, selectorD].map(selector => visitOutputRules(selector).length),
            initialDefinitionHostOutputsAbsent: visitOutputRules(selectorA).length === 0 && visitOutputRules(selectorB).length === 0
        };
        let initialColorNames = new Set((initialMapping.colorAliasByName || []).map(entry => entry[0]));
        let initialNonColorNames = new Set((initialMapping.nonColorAliasByName || []).map(entry => entry[0]));
        let initialCacheNames = new Set(initialStats.definitionAliasCacheEntryNames || []);
        let fixtureNames = [...expectedNames, plainProperty, ...idleProperties];
        let initialFixtureAliases = fixtureNames.filter(name =>
            initialColorNames.has(name) || initialNonColorNames.has(name)
        );
        let initialUnusedCacheEntries = [plainProperty, ...idleProperties].filter(name =>
            initialCacheNames.has(name)
        );
        if(definitionFirstEnabled) {
            report.checks.definitionFirstAliasesExistBeforeDemand =
                [baseProperty, toneProperty, derivedProperty, finalProperty]
                    .every(name => initialColorNames.has(name) && initialNonColorNames.has(name));
            report.checks.definitionFirstUnusedColorDefinitionsAreStillIncluded =
                [...idleProperties, plainProperty].every(name => initialColorNames.has(name));
        } else {
            report.checks.noDefinitionAliasesBeforeDemand = initialFixtureAliases.length === 0;
            report.checks.noUnusedDefinitionsPreprocessed = initialUnusedCacheEntries.length === 0;
        }
        report.initial.aliases = {
            colorTone: findAliasName(initialMapping.colorAliasByName, toneProperty),
            nonColorTone: findAliasName(initialMapping.nonColorAliasByName, toneProperty),
            colorFinal: findAliasName(initialMapping.colorAliasByName, finalProperty),
            nonColorFinal: findAliasName(initialMapping.nonColorAliasByName, finalProperty)
        };
        report.initial.unusedAliasCount = initialFixtureAliases.filter(name =>
            name === plainProperty || idleProperties.includes(name)
        ).length;
        report.initial.unusedCacheEntryNames = initialUnusedCacheEntries;
        report.initial.cacheStats = summarizeCacheStats(initialStats, expectedNames);
        let consumerRuleC = Array.from(styleC.sheet?.cssRules || []).find(rule =>
            rule?.selectorText === selectorC && rule.style
        );
        let consumerRuleD = Array.from(styleD.sheet?.cssRules || []).find(rule =>
            rule?.selectorText === selectorD && rule.style
        );
        if(!consumerRuleC || !consumerRuleD) {
            report.stage = "failed";
            report.error = "Existing Consumer CSSStyleRule fixtures unavailable.";
            console.error("[LDM CO577 R8] Consumer fixture rules missing.", report);
            return;
        }
        let sourceRuleCountC = styleC.sheet.cssRules.length;
        let sourceRuleCountD = styleD.sheet.cssRules.length;
        consumerRuleC.style.setProperty("color", "var(" + finalProperty + ")");
        consumerRuleC.style.setProperty("background-color", "var(" + finalProperty + ")");
        report.stage = "first-demand-cache-create-wait";
        let firstDiagnostic = await waitForDiagnostic(diagnostic => {
            let mapping = diagnostic.aliasMappingDiagnostic;
            let stats = mapping?.cacheStats || {};
            let consumers = mapping?.consumerUseSites || [];
            let colorEntries = new Set(stats.definitionAliasCacheEntryNames || []);
            return isDocumentMappingSettled(diagnostic) &&
                consumers.filter(item => item.rawValue?.includes(finalProperty)).length >= 2 &&
                expectedNames.every(name => findAliasName(mapping.colorAliasByName, name)) &&
                expectedNames.every(name => findAliasName(mapping.nonColorAliasByName, name)) &&
                expectedNames.every(name => colorEntries.has(name)) &&
                stats.nonColorDefinitionAliasCacheReady === true &&
                Number(stats.nonColorDefinitionAliasCacheEntryCount || 0) >= 4 &&
                Number(stats.nonColorCachedDefinitionValueCount || 0) >= 4 &&
                Number(stats.cachedDefinitionValueCount || 0) >= 4 &&
                findRuleProperty(selectorC, "color").includes("var(") &&
                findRuleProperty(selectorC, "background-color").includes("var(");
        }, "first-demand", 3000);
        if(!firstDiagnostic?.aliasMappingDiagnostic) {
            report.stage = "failed";
            report.error = "First demand did not produce a settled Alias mapping within 3 seconds.";
            report.firstWaitSnapshot = lastWaitSnapshot;
            console.error("[LDM CO577 R8] First demand mapping failed.", report);
            console.log("[LDM CO577 R8] Final report JSON.", JSON.stringify(report));
            return;
        }
        let firstMapping = firstDiagnostic.aliasMappingDiagnostic;
        let firstStats = firstMapping.cacheStats || {};
        let firstColorAlias = findAliasName(firstMapping.colorAliasByName, finalProperty);
        let firstNonColorAlias = findAliasName(firstMapping.nonColorAliasByName, finalProperty);
        let firstColorNames = new Set(firstStats.definitionAliasCacheEntryNames || []);
        let firstColorHitNames = new Set(firstStats.definitionAliasCacheHitNames || []);
        let firstColorMissNames = new Set(firstStats.definitionAliasCacheMissNames || []);
        let firstNonColorHitNames = new Set(firstStats.nonColorDefinitionAliasCacheHitNames || []);
        let firstNonColorMissNames = new Set(firstStats.nonColorDefinitionAliasCacheMissNames || []);
        report.firstDemand = {
            colorAlias: firstColorAlias,
            nonColorAlias: firstNonColorAlias,
            cacheStats: summarizeCacheStats(firstStats, expectedNames),
            revision: summarizeDiagnostic(firstDiagnostic),
            colorFinalValue: firstColorAlias ? findRuleProperty(selectorB, firstColorAlias) : "",
            nonColorFinalValue: firstNonColorAlias ? findRuleProperty(selectorB, firstNonColorAlias) : "",
            computedColor: getComputedStyle(consumerC).color,
            computedBackgroundColor: getComputedStyle(consumerC).backgroundColor,
            sourceRuleCountBefore: sourceRuleCountC,
            sourceRuleCountAfter: styleC.sheet.cssRules.length
        };
        report.checks.firstDemandHasBothPhaseAliases =
            !!firstColorAlias && !!firstNonColorAlias && firstColorAlias !== firstNonColorAlias;
        report.checks.firstDemandCreatesColorCache =
            expectedNames.every(name => firstColorNames.has(name)) &&
            Number(firstStats.cachedDefinitionValueCount || 0) >= 4;
        report.checks.firstDemandCreatesNonColorCache =
            firstStats.nonColorDefinitionAliasCacheReady === true &&
            Number(firstStats.nonColorDefinitionAliasCacheEntryCount || 0) >= 4 &&
            Number(firstStats.nonColorCachedDefinitionValueCount || 0) >= 4;
        report.checks.firstDemandUsesCorrectReuseMode = definitionFirstEnabled
            ? firstStats.definitionAliasCacheReused === true &&
                firstStats.nonColorDefinitionAliasCacheReused === true
            : expectedNames.every(name => !initialCacheNames.has(name)) &&
                expectedNames.every(name => !firstColorHitNames.has(name)) &&
                expectedNames.every(name => !firstNonColorHitNames.has(name)) &&
                firstColorMissNames.has(finalProperty) &&
                firstNonColorMissNames.has(finalProperty);
        report.checks.firstDemandKeepsSourceRuleCount =
            report.firstDemand.sourceRuleCountBefore === report.firstDemand.sourceRuleCountAfter;
        report.checks.firstDemandComputedValuesUpdated =
            report.firstDemand.computedColor !== "rgb(1, 2, 3)" &&
            report.firstDemand.computedBackgroundColor !== "rgb(4, 5, 6)";
        if(!definitionFirstEnabled) {
            report.checks.demandFirstCacheExcludesUnusedDefinitions =
                ![plainProperty, ...idleProperties].some(name => firstColorNames.has(name));
        }
        let definitionValuesAfterFirst = {
            colorTone: findRuleProperty(selectorA, findAliasName(firstMapping.colorAliasByName, toneProperty)),
            nonColorTone: findRuleProperty(selectorA, findAliasName(firstMapping.nonColorAliasByName, toneProperty)),
            colorFinal: firstColorAlias ? findRuleProperty(selectorB, firstColorAlias) : "",
            nonColorFinal: firstNonColorAlias ? findRuleProperty(selectorB, firstNonColorAlias) : ""
        };
        let outputSheetAAfterFirst = findOutputSheet(selectorA);
        let outputSheetBAfterFirst = findOutputSheet(selectorB);
        consumerRuleD.style.setProperty("color", "var(" + finalProperty + ")");
        consumerRuleD.style.setProperty("background-color", "var(" + finalProperty + ")");
        report.stage = "second-demand-cache-hit-wait";
        let secondDiagnostic = await waitForDiagnostic(diagnostic => {
            let mapping = diagnostic.aliasMappingDiagnostic;
            let stats = mapping?.cacheStats || {};
            let consumers = mapping?.consumerUseSites || [];
            let colorHits = new Set(stats.definitionAliasCacheHitNames || []);
            let nonColorHits = new Set(stats.nonColorDefinitionAliasCacheHitNames || []);
            return isDocumentMappingSettled(diagnostic) &&
                consumers.filter(item => item.rawValue?.includes(finalProperty)).length >= 4 &&
                expectedNames.every(name => findAliasName(mapping.colorAliasByName, name)) &&
                expectedNames.every(name => findAliasName(mapping.nonColorAliasByName, name)) &&
                stats.definitionAliasCacheReused === true &&
                stats.nonColorDefinitionAliasCacheReused === true &&
                Number(stats.definitionAliasCacheUseSiteCount || 0) > 0 &&
                Number(stats.nonColorDefinitionAliasCacheUseSiteCount || 0) > 0 &&
                expectedNames.every(name => colorHits.has(name)) &&
                expectedNames.every(name => nonColorHits.has(name)) &&
                findRuleProperty(selectorD, "color").includes("var(") &&
                findRuleProperty(selectorD, "background-color").includes("var(");
        }, "second-demand", 3000);
        if(!secondDiagnostic?.aliasMappingDiagnostic) {
            report.stage = "failed";
            report.error = "Second demand did not produce a settled Alias mapping within 3 seconds.";
            report.secondWaitSnapshot = lastWaitSnapshot;
            console.error("[LDM CO577 R8] Second demand mapping failed.", report);
            console.log("[LDM CO577 R8] Final report JSON.", JSON.stringify(report));
            return;
        }
        let secondMapping = secondDiagnostic.aliasMappingDiagnostic;
        let secondStats = secondMapping.cacheStats || {};
        let secondColorAlias = findAliasName(secondMapping.colorAliasByName, finalProperty);
        let secondNonColorAlias = findAliasName(secondMapping.nonColorAliasByName, finalProperty);
        let secondColorHitNames = new Set(secondStats.definitionAliasCacheHitNames || []);
        let secondColorMissNames = new Set(secondStats.definitionAliasCacheMissNames || []);
        let secondNonColorHitNames = new Set(secondStats.nonColorDefinitionAliasCacheHitNames || []);
        let secondNonColorMissNames = new Set(secondStats.nonColorDefinitionAliasCacheMissNames || []);
        let definitionValuesAfterSecond = {
            colorTone: findRuleProperty(selectorA, findAliasName(secondMapping.colorAliasByName, toneProperty)),
            nonColorTone: findRuleProperty(selectorA, findAliasName(secondMapping.nonColorAliasByName, toneProperty)),
            colorFinal: secondColorAlias ? findRuleProperty(selectorB, secondColorAlias) : "",
            nonColorFinal: secondNonColorAlias ? findRuleProperty(selectorB, secondNonColorAlias) : ""
        };
        let secondOutputSheetA = findOutputSheet(selectorA);
        let secondOutputSheetB = findOutputSheet(selectorB);
        let readOutputProperty = (selector, property) =>
            visitOutputRules(selector).find(entry => entry.properties.has(property))?.properties.get(property) || "";
        report.secondDemand = {
            colorAlias: secondColorAlias,
            nonColorAlias: secondNonColorAlias,
            cacheStats: summarizeCacheStats(secondStats, expectedNames),
            revision: summarizeDiagnostic(secondDiagnostic),
            computedColor: getComputedStyle(consumerD).color,
            computedBackgroundColor: getComputedStyle(consumerD).backgroundColor,
            sourceRuleCountBefore: sourceRuleCountD,
            sourceRuleCountAfter: styleD.sheet.cssRules.length,
            consumerCColor: readOutputProperty(selectorC, "color"),
            consumerCBackgroundColor: readOutputProperty(selectorC, "background-color"),
            consumerDColor: readOutputProperty(selectorD, "color"),
            consumerDBackgroundColor: readOutputProperty(selectorD, "background-color"),
            consumerCOutputRuleCount: visitOutputRules(selectorC).length,
            consumerDOutputRuleCount: visitOutputRules(selectorD).length
        };
        report.cacheDiagnostics = {
            first: summarizeCacheStats(firstStats, expectedNames),
            second: summarizeCacheStats(secondStats, expectedNames),
            expectedNames
        };
        report.checks.secondDemandReusesColorCache =
            secondStats.definitionAliasCacheReused === true &&
            Number(secondStats.definitionAliasCacheUseSiteCount || 0) > 0 &&
            expectedNames.every(name => secondColorHitNames.has(name)) &&
            expectedNames.every(name => !secondColorMissNames.has(name));
        report.checks.secondDemandReusesNonColorCache =
            secondStats.nonColorDefinitionAliasCacheReused === true &&
            Number(secondStats.nonColorDefinitionAliasCacheUseSiteCount || 0) > 0 &&
            expectedNames.every(name => secondNonColorHitNames.has(name)) &&
            expectedNames.every(name => !secondNonColorMissNames.has(name));
        report.checks.secondDemandDefinitionValuesStable =
            Object.entries(definitionValuesAfterFirst).every(([key, value]) =>
                value === definitionValuesAfterSecond[key] && value !== ""
            );
        report.definitionOutputSheets = {
            afterFirstDemand: {
                a: outputSheetAAfterFirst?.cssRules?.[0]?.selectorText || null,
                b: outputSheetBAfterFirst?.cssRules?.[0]?.selectorText || null
            },
            afterSecondDemand: {
                a: secondOutputSheetA?.cssRules?.[0]?.selectorText || null,
                b: secondOutputSheetB?.cssRules?.[0]?.selectorText || null
            }
        };
        report.checks.definitionOutputSheetsNotRebuilt =
            !!outputSheetAAfterFirst && !!outputSheetBAfterFirst &&
            secondOutputSheetA === outputSheetAAfterFirst &&
            secondOutputSheetB === outputSheetBAfterFirst;
        report.checks.secondDemandKeepsSourceRuleCount =
            report.secondDemand.sourceRuleCountBefore === report.secondDemand.sourceRuleCountAfter;
        report.checks.secondDemandUsesPhaseSpecificAliases =
            !!secondColorAlias && !!secondNonColorAlias &&
            report.secondDemand.consumerDColor.includes("var(" + secondColorAlias + ")") &&
            report.secondDemand.consumerDBackgroundColor.includes("var(" + secondNonColorAlias + ")");
        report.checks.secondDemandComputedValuesUpdated =
            report.secondDemand.computedColor !== "rgb(7, 8, 9)" &&
            report.secondDemand.computedBackgroundColor !== "rgb(10, 11, 12)";
        report.checks.documentMappingCurrent =
            Number.isFinite(secondDiagnostic.root?.documentSnapshotRevision) &&
            secondDiagnostic.root.documentSnapshotRevision === secondDiagnostic.root.mappedRevision;
        report.checks.outputSheetsComplete =
            secondDiagnostic.root?.outputBuildStatus === "built" &&
            secondDiagnostic.root?.missingOutputSheetIDs?.length === 0 &&
            secondDiagnostic.root?.sourceSheetIDsPendingAfterBuild?.length === 0;
        report.pass = Object.values(report.checks).every(Boolean);
        report.stage = report.pass ? "completed" : "failed";
        report.error = report.pass ? null : "One or more strategy, demand, output, or Cache assertions failed.";
        report.finalRevision = summarizeDiagnostic(secondDiagnostic);
        console.log("[LDM CO577 R8] Final report.", report);
        console.log("[LDM CO577 R8] Final report JSON.", JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        report.stack = error?.stack || null;
        console.error("[LDM CO577 R8] Probe exception.", report);
        console.log("[LDM CO577 R8] Final report JSON.", JSON.stringify(report));
    }
})();