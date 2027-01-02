// Run in the DevTools Main World Console after loading Content CO593.
// Captures Content lifecycle events to locate the missing shared Output mutation stage.
console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Probe started.");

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
    let progress = (stage, detail = null) => console.info("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Progress:", stage, detail);
    let report = {
        test: "CO593 ShadowRoot Shared Stylesheet Mutation Lifecycle R4",
        stage: "build-handshake",
        pass: false,
        build: {},
        expectedBuild: {
            main: "LDM-MAIN-20261230-MA36",
            content: "LDM-CONTENT-20270102-CO593"
        },
        checks: {},
        error: null
    };

    let requestId = "CO593-SHARED-MUTATION-R4-" + Date.now().toString(36);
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
    report.build = {
        main: mainBuild?.buildId || null,
        content: contentBuild?.buildId || null
    };
    if(!handshake ||
        report.build.main !== report.expectedBuild.main ||
        report.build.content !== report.expectedBuild.content) {
        let message = "LDM CO593 Mutation R4 Build mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Build mismatch. Probe stopped.", report);
        alert(message);
        return;
    }
    progress("build-handshake-passed", report.build);

    let diagnostic = globalThis.__LDM_OUTPUT_LIFECYCLE_DIAG_INSTANCES__?.at(-1) || null;
    report.diagnosticAvailable = !!diagnostic &&
        Array.isArray(diagnostic.events) &&
        diagnostic.buildId === report.expectedBuild.content;
    report.diagnosticBefore = diagnostic ? {
        buildId: diagnostic.buildId,
        eventCount: diagnostic.events?.length || 0,
        scanSequence: diagnostic.scanSequence,
        activeScanId: diagnostic.activeScanId,
        activeScans: diagnostic.activeScans
    } : null;

    let suffix = Date.now().toString(36);
    let className = "ldm-co593-mutation-r4-" + suffix;
    let hostA = document.createElement("div");
    let hostB = document.createElement("div");
    let rootA = null;
    let rootB = null;
    let sourceSheet = null;
    let sharedOutputSheet = null;
    let nodeA = document.createElement("div");
    let nodeB = document.createElement("div");
    nodeA.className = className;
    nodeB.className = className;
    let getMarkerSheets = root => {
        let result = [];
        try {
            for(let sheet of root.adoptedStyleSheets || []) {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) result.push({sheet, marker});
            }
        } catch(error) {}
        return result;
    };
    let findTargetRule = sheet => {
        let found = null;
        let visit = rules => {
            for(let rule of rules || []) {
                if(!found && typeof rule.selectorText === "string" &&
                    rule.selectorText.includes("." + className) &&
                    rule.style?.getPropertyValue("color")) found = rule;
                if(rule.cssRules) visit(rule.cssRules);
            }
        };
        try { visit(sheet?.cssRules); } catch(error) {}
        return found;
    };
    let cleanup = () => {
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };
    let captureLifecycle = startedAt => {
        if(!diagnostic || !Array.isArray(diagnostic.events)) return [];
        return diagnostic.events
            .filter(entry => entry && Number.isFinite(entry.timestamp) && entry.timestamp >= startedAt)
            .map(entry => ({
                stage: entry.stage,
                timestamp: entry.timestamp,
                details: Object.fromEntries(Object.entries(entry).filter(([key]) =>
                    key !== "stage" && key !== "timestamp"
                ))
            }));
    };

    try {
        hostA.setAttribute("data-ldm-co593-mutation-r4", "a");
        hostB.setAttribute("data-ldm-co593-mutation-r4", "b");
        (document.body || document.documentElement).append(hostA, hostB);
        rootA = hostA.attachShadow({mode:"open"});
        rootB = hostB.attachShadow({mode:"open"});
        sourceSheet = new CSSStyleSheet();
        sourceSheet.replaceSync("." + className + " { color: rgb(240 20 40); background-color: rgb(230 40 60); }");
        rootA.append(nodeA);
        rootB.append(nodeB);
        rootA.adoptedStyleSheets = [sourceSheet];
        rootB.adoptedStyleSheets = [sourceSheet];
        globalThis.__LDM_CO593_SHADOWROOT_SHARED_STYLESHEET_MUTATION_R4__ = {
            report, cleanup, hostA, hostB, rootA, rootB, sourceSheet, nodeA, nodeB
        };

        let ready = await waitUntil(() => {
            let outputA = getMarkerSheets(rootA);
            let outputB = getMarkerSheets(rootB);
            if(outputA.length === 1 && outputB.length === 1 &&
                outputA[0].sheet === outputB[0].sheet) return {outputA, outputB};
            return null;
        }, 3000);
        if(!ready) {
            report.stage = "output-not-ready";
            report.error = "The two ShadowRoots did not receive one shared Output Sheet within 3 seconds.";
            report.lifecycleEvents = captureLifecycle(diagnostic?.startedAt || Date.now());
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Final report.", report);
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Final report JSON.", JSON.stringify(report));
            return;
        }

        sharedOutputSheet = ready.outputA[0].sheet;
        let sourceRule = sourceSheet.cssRules[0];
        let outputRule = findTargetRule(sharedOutputSheet);
        let initialSourceColor = sourceRule.style.getPropertyValue("color");
        let initialOutputColor = outputRule?.style?.getPropertyValue("color") || "";
        let initialComputedA = getComputedStyle(nodeA).color;
        let initialComputedB = getComputedStyle(nodeB).color;
        report.fixture = {
            className,
            outputMarker: ready.outputA[0].marker,
            sourceRuleCount: sourceSheet.cssRules.length,
            outputRuleCount: sharedOutputSheet.cssRules.length,
            initialSourceColor,
            initialOutputColor,
            initialComputedA,
            initialComputedB
        };
        report.checks.sharedOutputInitiallyShared =
            ready.outputA[0].sheet === ready.outputB[0].sheet;
        report.checks.sourceAndOutputRulesAvailable = !!outputRule;

        if(!report.checks.sharedOutputInitiallyShared || !outputRule) {
            report.stage = "precondition-failed";
            report.error = "Shared Output or matching Output Rule is unavailable.";
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Final report.", report);
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Final report JSON.", JSON.stringify(report));
            return;
        }

        let startedAt = Date.now();
        let eventCountBefore = diagnostic?.events?.length || 0;
        sourceRule.style.setProperty("color", "rgb(20 180 80)");
        let sourceColorAfter = sourceRule.style.getPropertyValue("color");
        let changedOutput = await waitUntil(() => {
            let color = outputRule.style.getPropertyValue("color");
            let colorA = getComputedStyle(nodeA).color;
            let colorB = getComputedStyle(nodeB).color;
            return color !== initialOutputColor ||
                colorA !== initialComputedA ||
                colorB !== initialComputedB;
        }, 2800);

        let outputA = getMarkerSheets(rootA);
        let outputB = getMarkerSheets(rootB);
        let events = captureLifecycle(startedAt);
        report.mutation = {
            operation: "CSSStyleDeclaration.setProperty",
            initialSourceColor,
            sourceColorAfter,
            sourceChanged: sourceColorAfter !== initialSourceColor,
            initialOutputColor,
            outputColorAfter: outputRule.style.getPropertyValue("color"),
            outputRuleObjectPreserved: findTargetRule(sharedOutputSheet) === outputRule,
            computedColorA: getComputedStyle(nodeA).color,
            computedColorB: getComputedStyle(nodeB).color,
            outputSheetIdentityPreserved: outputA[0]?.sheet === sharedOutputSheet &&
                outputB[0]?.sheet === sharedOutputSheet,
            outputDisabled: sharedOutputSheet.disabled
        };
        report.lifecycle = {
            diagnosticAvailable: report.diagnosticAvailable,
            eventCountBefore,
            eventCountAfter: diagnostic?.events?.length || 0,
            capturedEventCount: events.length,
            events
        };
        report.checks.sourceChanged = sourceColorAfter !== initialSourceColor;
        report.checks.outputUpdated = report.mutation.outputColorAfter !== initialOutputColor;
        report.checks.bothRootsUpdated =
            report.mutation.computedColorA !== initialComputedA &&
            report.mutation.computedColorB !== initialComputedB &&
            report.mutation.computedColorA === report.mutation.computedColorB;
        report.checks.sharedObjectPreserved = report.mutation.outputSheetIdentityPreserved;
        report.checks.outputRuleObjectPreserved = report.mutation.outputRuleObjectPreserved;
        report.checks.outputEnabled = sharedOutputSheet.disabled !== true;
        report.pass = report.checks.sourceChanged &&
            report.checks.outputUpdated &&
            report.checks.bothRootsUpdated &&
            report.checks.sharedObjectPreserved &&
            report.checks.outputEnabled;
        report.stage = report.pass ? "completed" : "diagnostic-completed";
        report.error = report.pass ? null : "See lifecycle.events to locate the missing CSSOM mutation processing stage.";
        cleanup();
        progress("lifecycle-captured", {
            eventCount: events.length,
            stages: events.map(entry => entry.stage)
        });
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Final report.", report);
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Final report JSON.", JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        report.lifecycleEvents = captureLifecycle(diagnostic?.startedAt || Date.now());
        cleanup();
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Unhandled error.", error);
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Final report JSON.", JSON.stringify(report));
    }
})().catch(error => console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R4] Fatal error.", error));
