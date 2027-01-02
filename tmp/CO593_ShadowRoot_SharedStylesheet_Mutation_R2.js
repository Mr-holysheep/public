// Run in the DevTools Main World Console after loading Content CO593.
// ShadowRoot processing must be enabled for this page lifecycle.
console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Probe started.");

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
    let progress = (stage, detail = null) => console.info("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Progress:", stage, detail);

    let requestId = "CO593-SHARED-MUTATION-BUILD-" + Date.now().toString(36);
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

    let expectedBuild = {
        main: "LDM-MAIN-20261230-MA36",
        content: "LDM-CONTENT-20270102-CO593"
    };
    if(!handshake || mainBuild.buildId !== expectedBuild.main || contentBuild.buildId !== expectedBuild.content) {
        let actualBuild = {
            main: mainBuild?.buildId || null,
            content: contentBuild?.buildId || null
        };
        let message = "LDM CO593 Shared Mutation Probe Build mismatch.\n" +
            "Expected MAIN: " + expectedBuild.main + "\n" +
            "Expected Content: " + expectedBuild.content + "\n" +
            "Actual MAIN: " + actualBuild.main + "\n" +
            "Actual Content: " + actualBuild.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Build mismatch. Probe stopped.", {
            expectedBuild,
            actualBuild
        });
        alert(message);
        return;
    }

    progress("build-handshake-passed", {
        main: mainBuild.buildId,
        content: contentBuild.buildId
    });

    let report = {
        test: "CO593 ShadowRoot Shared Stylesheet Mutation Runtime R2",
        build: {
            main: mainBuild.buildId,
            content: contentBuild.buildId
        },
        expectedBuild,
        stage: "setup",
        pass: false,
        checks: {},
        error: null
    };
    let suffix = Date.now().toString(36);
    let className = "ldm-co593-mutation-" + suffix;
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
        let cssTexts = [];
        let matches = [];
        let visit = rules => {
            for(let rule of rules || []) {
                cssTexts.push(rule.cssText || "");
                if(typeof rule.selectorText === "string" &&
                    rule.selectorText.includes("." + className) &&
                    rule.style) {
                    matches.push({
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
        return {
            cssText: cssTexts.join("\n"),
            matches
        };
    };
    let cleanup = () => {
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };

    try {
        hostA.setAttribute("data-ldm-co593-mutation-probe", "a");
        hostB.setAttribute("data-ldm-co593-mutation-probe", "b");
        (document.body || document.documentElement).append(hostA, hostB);
        rootA = hostA.attachShadow({mode:"open"});
        rootB = hostB.attachShadow({mode:"open"});

        sourceSheet = new CSSStyleSheet();
        sourceSheet.replaceSync(
            "." + className + " { color: rgb(240 20 40); background-color: rgb(230 40 60); }"
        );
        rootA.append(nodeA);
        rootB.append(nodeB);
        rootA.adoptedStyleSheets = [sourceSheet];
        rootB.adoptedStyleSheets = [sourceSheet];

        globalThis.__LDM_CO593_SHADOWROOT_SHARED_STYLESHEET_MUTATION_PROBE__ = {
            report,
            cleanup,
            hostA,
            hostB,
            rootA,
            rootB,
            sourceSheet,
            nodeA,
            nodeB
        };

        report.fixture = {
            suffix,
            className,
            sourceRuleCount: sourceSheet.cssRules.length,
            sameSourceSheetObject: rootA.adoptedStyleSheets.includes(sourceSheet) &&
                rootB.adoptedStyleSheets.includes(sourceSheet)
        };
        progress("fixture-created", report.fixture);

        let ready = await waitUntil(() => {
            let outputA = getMarkerSheets(rootA);
            let outputB = getMarkerSheets(rootB);
            if(outputA.length === 1 && outputB.length === 1 &&
                outputA[0].sheet === outputB[0].sheet) {
                return {outputA, outputB};
            }
            return null;
        }, 3000);

        if(!ready) {
            report.stage = "failed";
            report.error = "Both ShadowRoots did not receive the same single LDM Output stylesheet within 3 seconds.";
            report.finalOutputA = getMarkerSheets(rootA).map(item => item.marker);
            report.finalOutputB = getMarkerSheets(rootB).map(item => item.marker);
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Final report.", report);
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Final report JSON.", JSON.stringify(report));
            return;
        }

        sharedOutputSheet = ready.outputA[0].sheet;
        let initialOutput = inspectOutput(sharedOutputSheet);
        let initialTarget = initialOutput.matches.find(item => item.color);
        let initialColorA = getComputedStyle(nodeA).color;
        let initialColorB = getComputedStyle(nodeB).color;
        report.initial = {
            outputMarker: ready.outputA[0].marker,
            outputRuleCount: sharedOutputSheet.cssRules.length,
            matchingOutputRuleCount: initialOutput.matches.length,
            outputCssText: initialOutput.cssText,
            outputColor: initialTarget?.color || null,
            computedColorA: initialColorA,
            computedColorB: initialColorB,
            sourceColor: sourceSheet.cssRules[0].style.getPropertyValue("color")
        };
        report.checks.sameSharedOutputObjectInitially =
            ready.outputA[0].sheet === ready.outputB[0].sheet;
        report.checks.outputColorRuleFound = !!initialTarget;
        if(!report.checks.sameSharedOutputObjectInitially || !initialTarget) {
            report.stage = "failed";
            report.error = "Initial shared Output identity or target color rule precondition failed.";
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Final report.", report);
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Final report JSON.", JSON.stringify(report));
            return;
        }

        progress("initial-shared-output-ready", {
            marker: ready.outputA[0].marker,
            outputColor: initialTarget.color,
            computedColorA: initialColorA,
            computedColorB: initialColorB
        });

        let nextSourceColor = "rgb(20 180 80)";
        sourceSheet.cssRules[0].style.setProperty("color", nextSourceColor);
        report.mutation = {
            operation: "CSSStyleRule.style.setProperty",
            sourceColor: sourceSheet.cssRules[0].style.getPropertyValue("color"),
            expectedSourceColor: nextSourceColor
        };
        progress("source-declaration-mutated", report.mutation);

        let updatedOutput = await waitUntil(() => {
            let snapshot = inspectOutput(sharedOutputSheet);
            let target = snapshot.matches.find(item => item.color);
            let computedColorA = getComputedStyle(nodeA).color;
            let computedColorB = getComputedStyle(nodeB).color;
            if(target && target.color !== initialTarget.color &&
                snapshot.cssText !== initialOutput.cssText &&
                computedColorA !== initialColorA &&
                computedColorB !== initialColorB) {
                return {snapshot, target, computedColorA, computedColorB};
            }
            return null;
        }, 2800);

        let outputAAfter = getMarkerSheets(rootA);
        let outputBAfter = getMarkerSheets(rootB);
        let finalSnapshot = updatedOutput?.snapshot || inspectOutput(sharedOutputSheet);
        let finalTarget = updatedOutput?.target ||
            finalSnapshot.matches.find(item => item.color) || null;
        report.afterMutation = {
            sourceColor: sourceSheet.cssRules[0].style.getPropertyValue("color"),
            outputMarkerA: outputAAfter[0]?.marker || null,
            outputMarkerB: outputBAfter[0]?.marker || null,
            outputRuleCount: sharedOutputSheet.cssRules.length,
            matchingOutputRuleCount: finalSnapshot.matches.length,
            outputCssText: finalSnapshot.cssText,
            outputColor: finalTarget?.color || null,
            sameTargetRuleObject: !!finalTarget && finalTarget.rule === initialTarget.rule,
            computedColorA: getComputedStyle(nodeA).color,
            computedColorB: getComputedStyle(nodeB).color,
            outputDisabled: sharedOutputSheet.disabled
        };

        report.checks.sourceDeclarationMutationApplied =
            report.afterMutation.sourceColor === nextSourceColor;
        report.checks.outputStylesheetIdentityPreserved =
            outputAAfter.length === 1 && outputBAfter.length === 1 &&
            outputAAfter[0].sheet === sharedOutputSheet &&
            outputBAfter[0].sheet === sharedOutputSheet;
        report.checks.sharedOutputMarkerPreserved =
            outputAAfter.length === 1 && outputBAfter.length === 1 &&
            outputAAfter[0].marker === ready.outputA[0].marker &&
            outputBAfter[0].marker === ready.outputA[0].marker;
        report.checks.outputDeclarationUpdated =
            !!finalTarget && finalTarget.color !== initialTarget.color;
        report.checks.outputRuleObjectUpdatedInPlace =
            report.afterMutation.sameTargetRuleObject;
        report.checks.outputRuleCountStable =
            report.afterMutation.outputRuleCount === report.initial.outputRuleCount;
        report.checks.bothRootsReflectUpdatedOutput =
            report.afterMutation.computedColorA !== initialColorA &&
            report.afterMutation.computedColorB !== initialColorB &&
            report.afterMutation.computedColorA === report.afterMutation.computedColorB;
        report.checks.sharedOutputRemainsEnabled =
            sharedOutputSheet.disabled !== true;

        report.pass = Object.values(report.checks).every(Boolean);
        report.stage = report.pass ? "completed" : "failed";
        report.error = report.pass ? null :
            "One or more shared stylesheet mutation assertions failed.";
        progress("mutation-result", {
            pass: report.pass,
            checks: report.checks
        });
        cleanup();
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Final report.", report);
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Final report JSON.", JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Unhandled probe error.", error);
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Final report JSON.", JSON.stringify(report));
    }
})().catch(error => {
    console.error("[LDM CO593 ShadowRoot Shared Stylesheet Mutation R2] Fatal error.", error);
});
