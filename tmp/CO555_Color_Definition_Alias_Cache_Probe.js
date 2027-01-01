// Run in the DevTools Main World Console after the page and LDM have settled.
console.log("[LDM CO555 Cache R5] Probe started.");
(async () => {
    let waitUntil = async (callback, timeout = 3000) => {
        let deadline = Date.now() + Math.min(timeout, 3000);
        while(Date.now() <= deadline) {
            let result = callback();
            if(result) return result;
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let requestId = "CO555-COLOR-ALIAS-CACHE-" + Date.now();
    let mainBuildResponse = null;
    let contentBuildResponse = null;
    let mainBuildHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) mainBuildResponse = payload;
        } catch(error) {}
    };
    let contentBuildHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) contentBuildResponse = payload;
        } catch(error) {}
    };
    window.addEventListener("ldm-main-build-id-response-v1-event", mainBuildHandler);
    window.addEventListener("ldm-content-build-id-response-v1-event", contentBuildHandler);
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
    console.log("[LDM CO555 Cache R5] Build ID queries dispatched.", { requestId });
    let handshakeReady = await waitUntil(() => mainBuildResponse && contentBuildResponse, 3000);
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainBuildHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentBuildHandler);
    let actualMainBuildId = mainBuildResponse?.buildId || "(no response)";
    let actualContentBuildId = contentBuildResponse?.buildId || "(no response)";
    let report = {
        test: "CO555 Color Definition Alias Cache: Use-site-only refresh bypasses Definition lookup",
        build: { main: actualMainBuildId, content: actualContentBuildId },
        expectedBuild: {
            main: "LDM-MAIN-20261230-MA36",
            content: "LDM-CONTENT-20270101-CO560"
        },
        stage: "build-handshake",
        pass: false,
        checks: {},
        aliases: {},
        computed: {},
        mutation: {},
        error: null
    };
    console.log("[LDM CO555 Cache R5] Build handshake response.", {
        handshakeReady,
        main: actualMainBuildId,
        content: actualContentBuildId
    });
    if(!handshakeReady ||
        actualMainBuildId !== report.expectedBuild.main ||
        actualContentBuildId !== report.expectedBuild.content) {
        report.error = "Build ID mismatch.";
        report.stage = "failed";
        console.log("[LDM CO555 Cache R5] Build guard failed.", report);
        alert(
            "[LDM CO555 Color Alias Cache] Build ID mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + actualMainBuildId + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + actualContentBuildId + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        return;
    }
    let fixtureHostStatus = {
        hasHead: !!document.head,
        hasBody: !!document.body,
        adoptedStyleSheetsAvailable: Array.isArray(document.adoptedStyleSheets),
        adoptedStyleSheetCount: Array.isArray(document.adoptedStyleSheets)
            ? document.adoptedStyleSheets.length
            : null
    };
    if(!fixtureHostStatus.hasHead ||
        !fixtureHostStatus.hasBody ||
        !fixtureHostStatus.adoptedStyleSheetsAvailable) {
        report.error = "Document fixture host unavailable.";
        report.stage = "failed";
        report.fixtureHost = fixtureHostStatus;
        console.log("[LDM CO555 Cache R5] Fixture host unavailable.", report);
        return;
    }
    let previousProbe = globalThis.__LDM_CO555_COLOR_ALIAS_CACHE_PROBE__;
    try { previousProbe?.cleanup?.(); } catch(error) {}
    let suffix = Date.now().toString(36);
    let propertyName = "--co555-cache-color-" + suffix;
    let hostSelector = ".co555-cache-host-" + suffix;
    let targetSelector = ".co555-cache-target-" + suffix;
    report.suffix = suffix;
    report.propertyName = propertyName;
    let style = document.createElement("style");
    style.setAttribute("data-ldm-co555-color-alias-cache", suffix);
    style.textContent = hostSelector + " { " + propertyName + ": rgb(37 58 79); }\n" +
        targetSelector + " { color: rgb(1 2 3); }";
    let host = document.createElement("div");
    host.className = hostSelector.slice(1);
    let target = document.createElement("div");
    target.className = targetSelector.slice(1);
    target.textContent = "CO555 Color Alias Cache target";
    host.append(target);
    let cleanup = () => {
        style.remove();
        host.remove();
    };
    globalThis.__LDM_CO555_COLOR_ALIAS_CACHE_PROBE__ = { cleanup, report };
    let encodeName = name => Array.from(name, character =>
        character.codePointAt(0).toString(16)
    ).join("-");
    let isOutputSheet = sheet => {
        try {
            let marker = sheet.cssRules?.[0];
            return typeof marker?.selectorText === "string" &&
                marker.selectorText.startsWith(':not(*)[data-ldm-output-sheet="ldm-output-sheet-v1-');
        } catch(error) {
            return false;
        }
    };
    let getOutputSheets = () => Array.from(document.adoptedStyleSheets || []).filter(isOutputSheet);
    let scanOutputSelector = selector => {
        let entries = [];
        let visit = (rules, sheet) => {
            for(let rule of Array.from(rules || [])) {
                if(rule?.selectorText === selector && rule.style) {
                    let properties = new Map();
                    for(let index = 0; index < rule.style.length; index++) {
                        let name = rule.style.item(index);
                        properties.set(name, rule.style.getPropertyValue(name));
                    }
                    entries.push({ rule, properties, sheet });
                }
                if(rule?.cssRules) visit(rule.cssRules, sheet);
            }
        };
        for(let sheet of getOutputSheets()) {
            try { visit(sheet.cssRules, sheet); } catch(error) {}
        }
        return entries;
    };
    let findColorAlias = () => {
        let tail = "-" + encodeName(propertyName);
        let names = new Set();
        for(let entry of scanOutputSelector(hostSelector)) {
            for(let name of entry.properties.keys()) {
                if(name.startsWith("--ldm-color-phase-") && name.endsWith(tail)) names.add(name);
            }
        }
        return [...names];
    };
    let beforeOutput = null;
    try {
        document.head.append(style);
        document.body.append(host);
        console.log("[LDM CO555 Cache R5] Definition-only fixture inserted.", {
            suffix,
            propertyName,
            hostSelector,
            targetSelector
        });
        beforeOutput = await waitUntil(() => {
            let aliases = findColorAlias();
            return aliases.length ? aliases : null;
        }, 3000);
        if(!beforeOutput?.length) {
            report.stage = "failed";
            report.error = "Timed out waiting for the Definition-only Color Alias Output.";
            report.outputDiagnostics = {
                outputSheetCount: getOutputSheets().length,
                hostRuleCount: scanOutputSelector(hostSelector).length
            };
            console.log("[LDM CO555 Cache R5] Initial Definition Output missing.", report);
            return;
        }
        let aliasName = beforeOutput[0];
        let definitionRule = scanOutputSelector(hostSelector).find(entry =>
            entry.properties.has(aliasName)
        );
        let initialAliasValue = definitionRule?.properties.get(aliasName)?.trim() || "";
        let initialSourceRuleCount = style.sheet?.cssRules?.length || 0;
        report.aliases.initialAliasName = aliasName;
        report.computed.initialAliasValue = initialAliasValue;
        report.checks.definitionOnlyAliasReadyBeforeUseSite = !!aliasName && !!initialAliasValue;
        console.log("[LDM CO555 Cache R5] Definition-only Alias ready.", {
            aliasName,
            initialAliasValue,
            initialSourceRuleCount,
            outputSheetCount: getOutputSheets().length
        });
        if(!style.sheet || !report.checks.definitionOnlyAliasReadyBeforeUseSite) {
            report.stage = "failed";
            report.error = "Definition-only Alias was not ready before adding a Use-site.";
            console.log("[LDM CO555 Cache R5] Initial cache prerequisite failed.", report);
            return;
        }
        let sourceTargetRule = Array.from(style.sheet.cssRules).find(rule =>
            rule?.selectorText === targetSelector && rule.style
        );
        if(!sourceTargetRule) {
            report.stage = "failed";
            report.error = "Existing target CSSStyleRule was not found before the Use-site mutation.";
            console.log("[LDM CO555 Cache R5] Existing target rule missing.", report);
            return;
        }
        let sourceRuleCountBeforeMutation = style.sheet.cssRules.length;
        let previousTargetColor = sourceTargetRule.style.getPropertyValue("color");
        let eventStartAt = Date.now();
        sourceTargetRule.style.setProperty("color", "var(" + propertyName + ")");
        let sourceRuleCountAfterMutation = style.sheet.cssRules.length;
        console.log("[LDM CO555 Cache R5] Existing declaration changed into a Use-site.", {
            previousTargetColor,
            currentTargetColor: sourceTargetRule.style.getPropertyValue("color"),
            sourceRuleCountBeforeMutation,
            sourceRuleCountAfterMutation,
            eventStartAt
        });
        let diagnosticRequestId = "CO555-CACHE-R5-" + Date.now().toString(36);
        let diagnosticResponseSeen = false;
        let diagnosticBridgeBuildId = null;
        let diagnosticTargetVariableCacheHit = false;
        let diagnosticTargetVariableCacheMiss = false;
        let diagnosticRecentEvents = [];
        let diagnosticLatestEvents = [];
        let refreshEvent = null;
        let diagnosticResponseHandler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            let payload;
            try { payload = JSON.parse(event.detail); } catch(error) { return; }
            if(payload?.protocol !== 1 || payload.requestId !== diagnosticRequestId) return;
            diagnosticResponseSeen = true;
            diagnosticBridgeBuildId = payload.buildId || null;
            diagnosticTargetVariableCacheHit = payload.targetVariableName === propertyName &&
                payload.targetVariableCacheHit === true;
            diagnosticTargetVariableCacheMiss = payload.targetVariableName === propertyName &&
                payload.targetVariableCacheMiss === true;
            diagnosticRecentEvents = Array.isArray(payload.recentEvents) ? payload.recentEvents : [];
            diagnosticLatestEvents = Array.isArray(payload.latestEvents) ? payload.latestEvents : [];
            if(payload.buildId === report.expectedBuild.content && payload.event) {
                refreshEvent = payload.event;
            }
        };
        window.addEventListener("ldm-output-lifecycle-probe-response-v1-event", diagnosticResponseHandler);
        let diagnosticDeadline = Date.now() + 3000;
        while(!refreshEvent && Date.now() <= diagnosticDeadline) {
            window.dispatchEvent(new CustomEvent("ldm-output-lifecycle-probe-query-v1-event", {
                detail: JSON.stringify({
                    protocol: 1,
                    requestId: diagnosticRequestId,
                    sinceTimestamp: eventStartAt,
                    targetVariableName: propertyName
                }),
                bubbles: false,
                composed: false
            }));
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        window.removeEventListener("ldm-output-lifecycle-probe-response-v1-event", diagnosticResponseHandler);
        if(!refreshEvent) {
            report.stage = "failed";
            report.error = diagnosticResponseSeen
                ? "Diagnostic bridge responded, but no Alias refresh completion event was found."
                : "Output Lifecycle diagnostic bridge did not respond.";
            report.mutation = {
                diagnosticBridgeResponseSeen: diagnosticResponseSeen,
                diagnosticBridgeBuildId: diagnosticBridgeBuildId,
                requestId: diagnosticRequestId,
                sinceTimestamp: eventStartAt,
                recentEvents: diagnosticRecentEvents,
                latestEvents: diagnosticLatestEvents
            };
            report.fixtureHost = fixtureHostStatus;
            console.log("[LDM CO555 Cache R5] Alias refresh event missing.", report);
            return;
        }
        let targetEntries = scanOutputSelector(targetSelector);
        let targetRule = targetEntries.find(entry =>
            (entry.properties.get("color") || "").includes("var(" + aliasName + ")")
        );
        let hostComputed = getComputedStyle(host);
        let targetComputed = getComputedStyle(target);
        let computedAliasValue = hostComputed.getPropertyValue(aliasName).trim();
        let computedTargetColor = targetComputed.color;
        let hitNames = refreshEvent.definitionAliasCacheHitNames || [];
        let missNames = refreshEvent.definitionAliasCacheMissNames || [];
        report.aliases = {
            initialAliasName: aliasName,
            outputAliasNameAfterUseSite: targetRule ? aliasName : null
        };
        report.computed = {
            initialAliasValue,
            computedAliasValue,
            computedTargetColor
        };
        report.mutation = {
            batchId: refreshEvent.batchId,
            ok: refreshEvent.ok === true,
            skipped: refreshEvent.skipped === true,
            dependencyClosureRefreshTargetCount: refreshEvent.dependencyClosureRefreshTargetCount || 0,
            dependencyClosureRecomputedCount: refreshEvent.dependencyClosureRecomputedCount || 0,
            dependencyClosureReusedCount: refreshEvent.dependencyClosureReusedCount || 0,
            definitionAliasCacheReused: refreshEvent.definitionAliasCacheReused === true,
            definitionAliasCacheEntryCount: refreshEvent.definitionAliasCacheEntryCount || 0,
            definitionAliasCacheUseSiteCount: refreshEvent.definitionAliasCacheUseSiteCount || 0,
            definitionAliasCacheNameHitCount: refreshEvent.definitionAliasCacheNameHitCount || 0,
            definitionAliasCacheNameMissCount: refreshEvent.definitionAliasCacheNameMissCount || 0,
            definitionAliasCacheHitNames: hitNames,
            definitionAliasCacheMissNames: missNames,
            targetVariableCacheHit: diagnosticTargetVariableCacheHit,
            targetVariableCacheMiss: diagnosticTargetVariableCacheMiss,
            cachedDefinitionValueCount: refreshEvent.cachedDefinitionValueCount || 0,
            outputUpdatedSheetIDs: refreshEvent.handledSheetIDs || [],
            rebuiltSheetIDs: refreshEvent.rebuiltSheetIDs || [],
            failedSheetIDs: refreshEvent.failedSheetIDs || []
        };
        report.checks = {
            definitionOnlyAliasReadyBeforeUseSite: report.checks.definitionOnlyAliasReadyBeforeUseSite === true,
            useSiteMutatedWithoutChangingRuleList: sourceRuleCountBeforeMutation === initialSourceRuleCount &&
                sourceRuleCountAfterMutation === initialSourceRuleCount &&
                sourceTargetRule.style.getPropertyValue("color").includes("var(" + propertyName + ")"),
            useSiteOutputReferencesCachedAlias: !!targetRule,
            cacheReusedDuringUseSiteOnlyRefresh: report.mutation.definitionAliasCacheReused,
            exactVariableNameHitCache: diagnosticTargetVariableCacheHit,
            exactVariableNameDidNotMissCache: !diagnosticTargetVariableCacheMiss,
            cachedDefinitionValuesWereAvailable: report.mutation.cachedDefinitionValueCount > 0,
            definitionOutputSheetWasNotRebuilt: !(refreshEvent.rebuiltSheetIDs || []).length,
            computedColorUsesInheritedAliasValue: !!computedAliasValue &&
                !!computedTargetColor &&
                computedAliasValue === computedTargetColor,
            aliasRefreshSucceeded: report.mutation.ok
        };
        report.outputDiagnostics = {
            outputSheetCount: getOutputSheets().length,
            hostRuleCount: scanOutputSelector(hostSelector).length,
            targetRuleCount: targetEntries.length,
            sourceRuleCountBeforeMutation,
            sourceRuleCountAfterMutation,
            eventStage: refreshEvent.stage,
            batchStage: refreshEvent.batchStage,
            diagnosticBridgeBuildId: diagnosticBridgeBuildId
        };
        report.fixtureHost = fixtureHostStatus;
        report.diagnosticRecentEvents = diagnosticRecentEvents;
        report.diagnosticLatestEvents = diagnosticLatestEvents;
        report.stage = "completed";
        report.pass = Object.values(report.checks).every(Boolean);
        console.log("[LDM CO555 Cache R5] Assertions complete.", report.checks);
        console.log("[LDM CO555 Cache R5] Final report.", report);
        console.log("[LDM CO555 Cache R5] Final report JSON.", JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        console.log("[LDM CO555 Cache R5] Probe failed.", report, error?.stack || "");
    } finally {
        cleanup();
    }
})().catch(error => {
    console.log("[LDM CO555 Cache R5] Uncaught Probe error.", String(error), error?.stack || "");
});
