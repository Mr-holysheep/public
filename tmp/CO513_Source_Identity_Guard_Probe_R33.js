// Run in DevTools Main World Console after loading Content CO513 and MAIN MA36.
// Exercises every Root-local Base Source Identity guard and phase-local rebuild behavior.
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
        test: "CO513 Source Identity Guard R33",
        expectedBuild: {
            content: "LDM-CONTENT-20261230-CO513",
            main: "LDM-MAIN-20261230-MA36"
        },
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let requestId = "CO513-SOURCE-IDENTITY-R33-" + Date.now();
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
            "[LDM CO513 Source Identity Guard R33] Build ID mismatch.\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Reload the extension and page, then run the probe again."
        );
        report.finishedAt = Date.now();
        console.log("[LDM CO513 SOURCE IDENTITY R33]", report);
        return report;
    }

    let previous = globalThis.__LDM_CO513_SOURCE_IDENTITY_R33__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let parentHost = document.createElement("div");
    let childHost = document.createElement("div");
    let parentRoot = null;
    let childRoot = null;
    let parentTarget = document.createElement("span");
    let childTarget = document.createElement("span");
    let parentReady = false;
    let childReady = false;
    let response = null;
    let responseHandler = event => {
        if(event.target !== window || event.currentTarget !== window ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) response = payload;
        } catch(error) {}
    };
    let state = { cleaned: false, report, parentHost, childHost, parentRoot: null, childRoot: null };
    let cleanup = () => {
        if(state.cleaned) return;
        state.cleaned = true;
        window.removeEventListener("ldm-alias-base-identity-probe-v1-response", responseHandler);
        parentHost.removeEventListener("ldm-root-v1-root-ready", parentReadyHandler);
        childHost.removeEventListener("ldm-root-v1-root-ready", childReadyHandler);
        try { parentHost.remove(); } catch(error) {}
    };
    let parentReadyHandler = event => {
        if(event.target !== parentHost || event.currentTarget !== parentHost ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.kind === "root-ready" && payload.mode === "open") parentReady = true;
        } catch(error) {}
    };
    let childReadyHandler = event => {
        if(event.target !== childHost || event.currentTarget !== childHost ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.kind === "root-ready" && payload.mode === "open") childReady = true;
        } catch(error) {}
    };
    state.cleanup = cleanup;
    globalThis.__LDM_CO513_SOURCE_IDENTITY_R33__ = state;

    let isOutputSheet = sheet => {
        try {
            let marker = sheet.cssRules?.[0]?.style
                ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
            return marker.startsWith("ldm-output-sheet-v1-");
        } catch(error) {
            return false;
        }
    };
    let getOutputRules = root => {
        let sheets = [];
        let seen = new Set();
        try { sheets.push(...Array.from(root?.adoptedStyleSheets || [])); } catch(error) {}
        let outputSheets = sheets.filter(sheet => {
            if(seen.has(sheet)) return false;
            seen.add(sheet);
            return isOutputSheet(sheet);
        });
        let rules = [];
        let collect = list => {
            for(let rule of Array.from(list || [])) {
                if(rule?.style && typeof rule.selectorText === "string") rules.push(rule);
                try {
                    if(rule?.cssRules?.length) collect(rule.cssRules);
                } catch(error) {}
            }
        };
        for(let sheet of outputSheets) {
            try { collect(Array.from(sheet.cssRules || []).slice(1)); } catch(error) {}
        }
        return rules;
    };
    let normalizeColorValue = value => {
        let match = String(value || "").trim().match(/^rgba?\((.*)\)$/i);
        if(!match) return String(value || "").trim().toLowerCase();
        let channels = match[1].replace(/,/g, " ").replace(/\s*\/\s*/g, " / ").trim().split(/\s+/);
        if(channels.length === 4 && !channels.includes("/")) channels.splice(3, 0, "/");
        return "rgb(" + channels.join(" ") + ")";
    };
    let inspectChildUseSite = () => {
        let matches = getOutputRules(childRoot).filter(rule =>
            rule.selectorText === childSelector &&
            rule.style.getPropertyValue("color").trim() !== ""
        );
        let outputValue = matches.length === 1
            ? matches[0].style.getPropertyValue("color").trim()
            : "";
        let aliasName = outputValue.match(/var\(\s*(--ldm-[\w-]+)/)?.[1] || null;
        let aliasValue = aliasName
            ? getComputedStyle(childHost).getPropertyValue(aliasName).trim()
            : "";
        let computedValue = getComputedStyle(childTarget).color.trim();
        return {
            outputRuleCount: matches.length,
            outputValue,
            aliasName,
            aliasValue,
            computedValue,
            resolved: matches.length === 1 && !!aliasName && !!aliasValue &&
                normalizeColorValue(aliasValue) === normalizeColorValue(computedValue)
        };
    };

    let parentSelector = ".co512-source-parent-" + suffix;
    let childSelector = ".co512-source-child-" + suffix;
    let parentVariable = "--co512-source-variable-" + suffix;
    parentHost.className = "co512-source-parent-host-" + suffix;
    parentHost.style.setProperty("--co512-document-inline-" + suffix, "rgb(16 32 48)");
    childHost.className = "co512-source-child-host-" + suffix;
    childHost.style.setProperty("--co512-host-inline-" + suffix, "rgb(48 64 80)");
    parentTarget.className = parentSelector.slice(1);
    parentTarget.style.setProperty("--co512-parent-inline-" + suffix, "rgb(80 96 112)");
    childTarget.className = childSelector.slice(1);
    childTarget.style.setProperty("--co512-child-inline-" + suffix, "rgb(112 128 144)");

    try {
        if(!document.body || typeof CSSStyleSheet !== "function" ||
            !("adoptedStyleSheets" in document)) {
            throw new Error("Document body / Constructed Stylesheet / adoptedStyleSheets unavailable.");
        }

        report.stage = "fixture-create";
        parentHost.addEventListener("ldm-root-v1-root-ready", parentReadyHandler);
        document.body.append(parentHost);
        parentRoot = parentHost.attachShadow({ mode: "open" });
        state.parentRoot = parentRoot;
        parentRoot.append(parentTarget);
        let parentSheet = new CSSStyleSheet();
        parentSheet.replaceSync(
            ":host { " + parentVariable + ": rgb(72 126 180); }\n" +
            parentSelector + " { color: var(" + parentVariable + "); }"
        );
        parentRoot.adoptedStyleSheets = [...Array.from(parentRoot.adoptedStyleSheets || []), parentSheet];
        let parentReadyResult = await waitUntil(() => parentReady, 3000);
        if(!parentReadyResult) throw new Error("Parent ShadowRoot did not become ready.");

        childHost.addEventListener("ldm-root-v1-root-ready", childReadyHandler);
        parentRoot.append(childHost);
        childRoot = childHost.attachShadow({ mode: "open" });
        state.childRoot = childRoot;
        childRoot.append(childTarget);
        let childSheet = new CSSStyleSheet();
        childSheet.replaceSync(childSelector + " { color: var(" + parentVariable + "); }");
        childRoot.adoptedStyleSheets = [...Array.from(childRoot.adoptedStyleSheets || []), childSheet];
        let childReadyResult = await waitUntil(() => childReady, 3000);
        if(!childReadyResult) throw new Error("Child ShadowRoot did not become ready.");

        report.stage = "fixture-output-ready";
        let initialUseSite = await waitUntil(() => {
            let site = inspectChildUseSite();
            return site.resolved ? site : null;
        }, 3000);
        if(!initialUseSite) throw new Error("Child inherited Color Use-site did not resolve through the Parent Root Definition.");

        report.initialUseSite = initialUseSite;
        report.fixture = {
            parentSheetRuleCount: parentSheet.cssRules.length,
            childSheetRuleCount: childSheet.cssRules.length,
            parentHostInlineStyle: parentHost.getAttribute("style"),
            childHostInlineStyle: childHost.getAttribute("style"),
            parentTargetInlineStyle: parentTarget.getAttribute("style"),
            childTargetInlineStyle: childTarget.getAttribute("style")
        };

        report.stage = "identity-guard-probe";
        window.addEventListener("ldm-alias-base-identity-probe-v1-response", responseHandler);
        window.dispatchEvent(new CustomEvent("ldm-alias-base-identity-probe-v1-request", {
            detail: JSON.stringify({
                requestId,
                buildId: report.expectedBuild.content,
                hostSelector: "." + parentHost.className
            }),
            bubbles: false,
            composed: false
        }));
        response = await waitUntil(() => response, 3000);
        if(!response) throw new Error("Content CO512 identity guard probe response timed out.");
        report.identityGuard = response;
        report.stage = response.stage === "completed" ? "final-assertions" : "identity-guard-probe-failed";
        let expectedGuardCount = 15 * 2;
        let allGuardCasesRejected = response.guardMatrix?.length === expectedGuardCount &&
            response.guardMatrix.every(item => item.rejected === true);
        let bothPhasesBaselineCurrent =
            response.baselineCurrentByPhase?.color === true &&
            response.baselineCurrentByPhase?.["non-color"] === true;
        let sourceFixtureReady = ["color", "non-color"].every(phase =>
            (response.fixtureCounts?.[phase]?.sourceSheetCount || 0) > 0 &&
            (response.fixtureCounts?.[phase]?.inheritedSheetCount || 0) > 0 &&
            (response.fixtureCounts?.[phase]?.sourceMutationRevisionCount || 0) > 0 &&
            (response.fixtureCounts?.[phase]?.inheritedMutationRevisionCount || 0) > 0 &&
            (response.fixtureCounts?.[phase]?.sourceDeclarationCommitRevisionCount || 0) > 0 &&
            (response.fixtureCounts?.[phase]?.inheritedDeclarationCommitRevisionCount || 0) > 0 &&
            (response.fixtureCounts?.[phase]?.sourceInlineRecordCount || 0) > 0 &&
            (response.fixtureCounts?.[phase]?.inheritedInlineRecordCount || 0) > 0
        );
        let rebuildChecks = response.rebuildMatrix || [];
        report.checks = {
            buildIdsMatch:
                report.build.content === report.expectedBuild.content &&
                report.build.main === report.expectedBuild.main,
            initialInheritedUseSiteResolved: initialUseSite.resolved === true,
            bothPhaseBaseIdentityInitiallyCurrent: bothPhasesBaselineCurrent,
            allIdentityMismatchCasesRejected: allGuardCasesRejected,
            ownAndInheritedSheetAndInlineFixturesPresent: sourceFixtureReady,
            colorPhaseMismatchRebuiltOnlyColorBase:
                rebuildChecks[0]?.targetPhase === "color" &&
                rebuildChecks[0]?.ok === true &&
                rebuildChecks[0]?.targetReuseRejected === true &&
                rebuildChecks[0]?.otherPhaseReused === true &&
                rebuildChecks[0]?.rebuiltIdentityCurrent === true &&
                rebuildChecks[0]?.mappingReady === true,
            nonColorPhaseMismatchRebuiltOnlyNonColorBase:
                rebuildChecks[1]?.targetPhase === "non-color" &&
                rebuildChecks[1]?.ok === true &&
                rebuildChecks[1]?.targetReuseRejected === true &&
                rebuildChecks[1]?.otherPhaseReused === true &&
                rebuildChecks[1]?.rebuiltIdentityCurrent === true &&
                rebuildChecks[1]?.mappingReady === true
        };
        report.pass = report.stage === "final-assertions" &&
            Object.values(report.checks).every(Boolean);
        report.stage = "completed";
    } catch(error) {
        report.error = error?.stack || String(error);
        report.stage = "failed";
        report.pass = false;
    } finally {
        cleanup();
    }

    report.finishedAt = Date.now();
    console.log("[LDM CO512 SOURCE IDENTITY GUARD R32]", report);
    console.log(report.pass
        ? "[LDM CO512 SOURCE IDENTITY GUARD R32] ALL PASS"
        : "[LDM CO512 SOURCE IDENTITY GUARD R32] HAS FAILURES");
    return report;
})();