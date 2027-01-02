// Run in the DevTools Main World Console after loading Content CO593.
// ShadowRoot processing must be enabled for this page lifecycle.
console.log("[LDM CO593 ShadowRoot Shared Stylesheet R1] Probe started.");

let progress = (stage, detail = null) => console.info("[LDM CO593 ShadowRoot Shared Stylesheet R1] Progress:", stage, detail);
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

    let requestId = "CO593-SHARED-STYLESHEET-BUILD-" + Date.now().toString(36);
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
        let message = "LDM CO593 Shared Stylesheet Probe Build mismatch.\n" +
            "Expected MAIN: " + expectedBuild.main + "\n" +
            "Expected Content: " + expectedBuild.content + "\n" +
            "Actual MAIN: " + actualBuild.main + "\n" +
            "Actual Content: " + actualBuild.content + "\n" +
            "Reload the extension and refresh the page, then rerun the probe.";
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet R1] Build mismatch. Probe stopped.", {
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
        test: "CO593 ShadowRoot Shared Stylesheet Reference Runtime R1",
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
    let className = "ldm-co593-shared-" + suffix;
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
                if(marker.startsWith("ldm-output-sheet-v1-")) {
                    result.push({ sheet, marker });
                }
            }
        } catch(error) {}
        return result;
    };
    let cleanup = () => {
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };

    try {
        hostA.setAttribute("data-ldm-co593-shared-probe", "a");
        hostB.setAttribute("data-ldm-co593-shared-probe", "b");
        (document.body || document.documentElement).append(hostA, hostB);
        rootA = hostA.attachShadow({ mode: "open" });
        rootB = hostB.attachShadow({ mode: "open" });

        sourceSheet = new CSSStyleSheet();
        sourceSheet.replaceSync(
            "." + className + " { color: rgb(240 20 40); background-color: rgb(230 40 60); }"
        );
        rootA.append(nodeA);
        rootB.append(nodeB);
        rootA.adoptedStyleSheets = [sourceSheet];
        rootB.adoptedStyleSheets = [sourceSheet];

        globalThis.__LDM_CO593_SHADOWROOT_SHARED_STYLESHEET_PROBE__ = {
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
            if(outputA.length === 1 && outputB.length === 1) {
                return { outputA, outputB };
            }
            return null;
        }, 3000);

        if(!ready) {
            report.stage = "failed";
            report.error = "Both ShadowRoots did not receive one LDM Output stylesheet within 3 seconds. Confirm ShadowRoot processing is enabled and reload the page after changing the setting.";
            report.finalOutputA = getMarkerSheets(rootA).map(item => item.marker);
            report.finalOutputB = getMarkerSheets(rootB).map(item => item.marker);
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet R1] Final report.", report);
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet R1] Final report JSON.", JSON.stringify(report));
            return;
        }

        let outputA = ready.outputA[0];
        let outputB = ready.outputB[0];
        sharedOutputSheet = outputA.sheet;

        report.initial = {
            sourceAContainsOriginal: rootA.adoptedStyleSheets.includes(sourceSheet),
            sourceBContainsOriginal: rootB.adoptedStyleSheets.includes(sourceSheet),
            outputMarkerA: outputA.marker,
            outputMarkerB: outputB.marker,
            outputRuleCount: sharedOutputSheet.cssRules.length,
            outputDisabled: sharedOutputSheet.disabled,
            outputColorA: getComputedStyle(nodeA).color,
            outputColorB: getComputedStyle(nodeB).color
        };
        report.checks.originalSourceObjectRemainsAdoptedByBothRoots =
            report.initial.sourceAContainsOriginal && report.initial.sourceBContainsOriginal;
        report.checks.eachRootHasOneLdmOutput =
            ready.outputA.length === 1 && ready.outputB.length === 1;
        report.checks.sameOutputStylesheetObject =
            outputA.sheet === outputB.sheet;
        report.checks.sameOutputMarker =
            outputA.marker === outputB.marker;
        report.checks.outputStylesheetContainsRules =
            sharedOutputSheet.cssRules.length > 1;
        report.checks.sharedOutputIsEnabled =
            sharedOutputSheet.disabled !== true;

        if(!Object.values(report.checks).every(Boolean)) {
            report.stage = "failed";
            report.error = "Initial shared Output stylesheet identity assertions failed.";
            cleanup();
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet R1] Final report.", report);
            console.error("[LDM CO593 ShadowRoot Shared Stylesheet R1] Final report JSON.", JSON.stringify(report));
            return;
        }

        progress("shared-output-identity-passed", {
            marker: outputA.marker,
            ruleCount: sharedOutputSheet.cssRules.length
        });

        hostA.remove();
        let firstRootReleased = await waitUntil(() =>
            !rootA.adoptedStyleSheets.includes(sharedOutputSheet) &&
            rootB.adoptedStyleSheets.includes(sharedOutputSheet),
        3000);
        report.afterFirstRootRemoval = {
            rootAStillAdoptsOutput: rootA.adoptedStyleSheets.includes(sharedOutputSheet),
            rootBStillAdoptsOutput: rootB.adoptedStyleSheets.includes(sharedOutputSheet),
            outputDisabled: sharedOutputSheet.disabled
        };
        report.checks.removingOneRootDoesNotRemoveOtherRootsReference = firstRootReleased === true;
        report.checks.removingOneRootDoesNotDisableSharedOutput =
            report.afterFirstRootRemoval.rootBStillAdoptsOutput &&
            sharedOutputSheet.disabled !== true;

        hostB.remove();
        let finalRootReleased = await waitUntil(() =>
            !rootB.adoptedStyleSheets.includes(sharedOutputSheet) &&
            sharedOutputSheet.disabled === true,
        3000);
        report.afterLastRootRemoval = {
            rootBStillAdoptsOutput: rootB.adoptedStyleSheets.includes(sharedOutputSheet),
            outputDisabled: sharedOutputSheet.disabled
        };
        report.checks.lastRootRemovalReleasesSharedOutput =
            finalRootReleased === true &&
            report.afterLastRootRemoval.rootBStillAdoptsOutput === false &&
            report.afterLastRootRemoval.outputDisabled === true;

        report.pass = Object.values(report.checks).every(Boolean);
        report.stage = report.pass ? "completed" : "failed";
        report.error = report.pass ? null :
            "One or more shared stylesheet identity or ownership cleanup assertions failed.";
        cleanup();
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet R1] Final report.", report);
        console.log("[LDM CO593 ShadowRoot Shared Stylesheet R1] Final report JSON.", JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        cleanup();
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet R1] Unhandled probe error.", error);
        console.error("[LDM CO593 ShadowRoot Shared Stylesheet R1] Final report JSON.", JSON.stringify(report));
    }
})().catch(error => {
    console.error("[LDM CO593 ShadowRoot Shared Stylesheet R1] Fatal error.", error);
});
