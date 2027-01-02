// Run in the DevTools Main World Console after loading Content CO593.
// This diagnostic separates MAINWORLD CSSOM wrapper capture from shared Output synchronization.
console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R3] Probe started.");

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
    let progress = (stage, detail = null) => console.info("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R3] Progress:", stage, detail);
    let report = {
        test: "CO593 ShadowRoot Shared Stylesheet Mutation Diagnostic Runtime R3",
        stage: "build-handshake",
        pass: false,
        build: {},
        expectedBuild: {
            main: "LDM-MAIN-20261230-MA36",
            content: "LDM-CONTENT-20270102-CO593"
        },
        wrapperDiagnostic: null,
        checks: {},
        error: null
    };

    let requestId = "CO593-SHARED-MUTATION-R3-" + Date.now().toString(36);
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
        let message = "LDM CO593 Mutation R3 Build mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R3] Build mismatch. Probe stopped.", report);
        alert(message);
        return;
    }
    progress("build-handshake-passed", report.build);

    let wrapperRequestId = "CO593-WRAPPER-DIAG-" + Date.now().toString(36);
    let wrapperDiagnostic = null;
    let wrapperHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.channel === "ldm-cssom-wrapper-diagnostic-v1" &&
                payload.type === "snapshot" &&
                payload.requestId === wrapperRequestId) {
                wrapperDiagnostic = payload;
            }
        } catch(error) {}
    };
    window.addEventListener("ldm-cssom-wrapper-diagnostic-v1-event", wrapperHandler);
    window.dispatchEvent(new CustomEvent("ldm-cssom-wrapper-diagnostic-v1-query-event", {
        detail: JSON.stringify({
            channel: "ldm-cssom-wrapper-diagnostic-v1",
            protocol: 1,
            type: "snapshot-request",
            requestId: wrapperRequestId
        }),
        bubbles: false,
        composed: false
    }));
    await waitUntil(() => wrapperDiagnostic, 1200);
    window.removeEventListener("ldm-cssom-wrapper-diagnostic-v1-event", wrapperHandler);
    report.wrapperDiagnostic = wrapperDiagnostic ? {
        buildId: wrapperDiagnostic.buildId,
        mainWorldInitialized: wrapperDiagnostic.mainWorldInitialized,
        mainWorldEnabled: wrapperDiagnostic.mainWorldEnabled,
        constructors: wrapperDiagnostic.constructors,
        installResult: wrapperDiagnostic.installResult,
        current: wrapperDiagnostic.current
    } : null;
    progress("mainworld-wrapper-diagnostic", report.wrapperDiagnostic);

    let suffix = Date.now().toString(36);
    let className = "ldm-co593-mutation-r3-" + suffix;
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
    let inspectOutput = sheet => {
        let rules = [];
        let visit = list => {
            for(let rule of list || []) {
                if(typeof rule.selectorText === "string" &&
                    rule.selectorText.includes("." + className) &&
                    rule.style) {
                    rules.push({
                        rule,
                        selectorText: rule.selectorText,
                        cssText: rule.cssText,
                        color: rule.style.getPropertyValue("color")
                    });
                }
                if(rule.cssRules) visit(rule.cssRules);
            }
        };
        try { visit(sheet?.cssRules); } catch(error) {}
        return rules;
    };
    let cleanup = () => {
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };

    try {
        hostA.setAttribute("data-ldm-co593-mutation-r3", "a");
        hostB.setAttribute("data-ldm-co593-mutation-r3", "b");
        (document.body || document.documentElement).append(hostA, hostB);
        rootA = hostA.attachShadow({mode:"open"});
        rootB = hostB.attachShadow({mode:"open"});
        sourceSheet = new CSSStyleSheet();
        sourceSheet.replaceSync("." + className + " { color: rgb(240 20 40); background-color: rgb(230 40 60); }");
        rootA.append(nodeA);
        rootB.append(nodeB);
        rootA.adoptedStyleSheets = [sourceSheet];
        rootB.adoptedStyleSheets = [sourceSheet];

        globalThis.__LDM_CO593_SHADOWROOT_SHARED_STYLESHEET_MUTATION_R3__ = {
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
            report.error = "Two ShadowRoots did not receive the same shared Output Sheet within 3 seconds.";
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R3] Final report.", report);
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R3] Final report JSON.", JSON.stringify(report));
            return;
        }

        sharedOutputSheet = ready.outputA[0].sheet;
        let sourceRule = sourceSheet.cssRules[0];
        let initialOutputRules = inspectOutput(sharedOutputSheet);
        let initialTarget = initialOutputRules.find(item => item.color);
        let initialSourceColor = sourceRule.style.getPropertyValue("color");
        let initialOutputColor = initialTarget?.color || null;
        let initialComputedA = getComputedStyle(nodeA).color;
        let initialComputedB = getComputedStyle(nodeB).color;
        report.fixture = {
            className,
            sourceRuleCount: sourceSheet.cssRules.length,
            sharedOutputMarker: ready.outputA[0].marker,
            sharedOutputRuleCount: sharedOutputSheet.cssRules.length,
            initialSourceColor,
            initialOutputColor,
            initialComputedA,
            initialComputedB,
            matchingOutputRules: initialOutputRules.map(item => ({
                selectorText: item.selectorText,
                color: item.color,
                cssText: item.cssText
            }))
        };
        report.checks.sharedOutputIdentityReady =
            ready.outputA.length === 1 && ready.outputB.length === 1 &&
            ready.outputA[0].sheet === ready.outputB[0].sheet;
        report.checks.sourceColorReadable = typeof initialSourceColor === "string" && !!initialSourceColor;
        report.checks.outputColorRuleReadable = !!initialTarget;

        let attempts = [];
        let waitForOutputChange = async previousColor => await waitUntil(() => {
            let outputRules = inspectOutput(sharedOutputSheet);
            let target = outputRules.find(item => item.color);
            let colorA = getComputedStyle(nodeA).color;
            let colorB = getComputedStyle(nodeB).color;
            if(target && target.color !== previousColor &&
                colorA !== initialComputedA && colorB !== initialComputedB) {
                return {outputRules, target, colorA, colorB};
            }
            return null;
        }, 1500);

        sourceRule.style.setProperty("color", "rgb(20 180 80)");
        let afterSetPropertySourceColor = sourceRule.style.getPropertyValue("color");
        let setPropertyResult = await waitForOutputChange(initialOutputColor);
        attempts.push({
            operation: "style.setProperty",
            sourceColorAfter: afterSetPropertySourceColor,
            sourceChanged: afterSetPropertySourceColor !== initialSourceColor,
            outputChanged: !!setPropertyResult,
            outputColor: setPropertyResult?.target?.color || inspectOutput(sharedOutputSheet).find(item => item.color)?.color || null,
            computedColorA: getComputedStyle(nodeA).color,
            computedColorB: getComputedStyle(nodeB).color
        });
        progress("setProperty-attempt", attempts[0]);

        let assignmentResult = null;
        let afterAssignmentSourceColor = afterSetPropertySourceColor;
        if(!setPropertyResult) {
            sourceRule.style.color = "rgb(40 140 200)";
            afterAssignmentSourceColor = sourceRule.style.getPropertyValue("color");
            assignmentResult = await waitForOutputChange(attempts[0].outputColor);
            attempts.push({
                operation: "style.property-assignment",
                sourceColorAfter: afterAssignmentSourceColor,
                sourceChanged: afterAssignmentSourceColor !== afterSetPropertySourceColor,
                outputChanged: !!assignmentResult,
                outputColor: assignmentResult?.target?.color || inspectOutput(sharedOutputSheet).find(item => item.color)?.color || null,
                computedColorA: getComputedStyle(nodeA).color,
                computedColorB: getComputedStyle(nodeB).color
            });
            progress("property-assignment-attempt", attempts[1]);
        }

        let finalRules = inspectOutput(sharedOutputSheet);
        let finalTarget = finalRules.find(item => item.color);
        let finalA = getComputedStyle(nodeA).color;
        let finalB = getComputedStyle(nodeB).color;
        let outputA = getMarkerSheets(rootA);
        let outputB = getMarkerSheets(rootB);
        report.attempts = attempts;
        report.final = {
            sourceColor: sourceRule.style.getPropertyValue("color"),
            outputMarkerA: outputA[0]?.marker || null,
            outputMarkerB: outputB[0]?.marker || null,
            outputSheetObjectStillShared: outputA[0]?.sheet === sharedOutputSheet &&
                outputB[0]?.sheet === sharedOutputSheet,
            matchingOutputRules: finalRules.map(item => ({
                selectorText: item.selectorText,
                color: item.color,
                cssText: item.cssText,
                sameRuleObjectAsInitial: item.rule === initialTarget?.rule
            })),
            outputColor: finalTarget?.color || null,
            computedColorA: finalA,
            computedColorB: finalB,
            outputRuleCount: sharedOutputSheet.cssRules.length,
            outputDisabled: sharedOutputSheet.disabled
        };
        report.checks.sourceDeclarationChanged =
            report.final.sourceColor !== initialSourceColor;
        report.checks.sharedOutputIdentityPreserved =
            report.final.outputSheetObjectStillShared === true;
        report.checks.outputDeclarationChanged =
            !!finalTarget && finalTarget.color !== initialOutputColor;
        report.checks.bothRootsReflectAnyOutputChange =
            report.checks.outputDeclarationChanged &&
            finalA !== initialComputedA &&
            finalB !== initialComputedB &&
            finalA === finalB;
        report.checks.sharedOutputRemainsEnabled = sharedOutputSheet.disabled !== true;
        report.pass = report.checks.sharedOutputIdentityReady &&
            report.checks.sourceDeclarationChanged &&
            report.checks.sharedOutputIdentityPreserved &&
            report.checks.outputDeclarationChanged &&
            report.checks.bothRootsReflectAnyOutputChange &&
            report.checks.sharedOutputRemainsEnabled;
        report.stage = report.pass ? "completed" : "diagnostic-completed";
        report.error = report.pass ? null : "CSSOM wrapper capture or shared Output mutation synchronization did not complete.";
        cleanup();
        progress("final-result", {pass:report.pass,checks:report.checks});
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R3] Final report.", report);
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R3] Final report JSON.", JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R3] Unhandled error.", error);
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R3] Final report JSON.", JSON.stringify(report));
    }
})().catch(error => console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R3] Fatal error.", error));
