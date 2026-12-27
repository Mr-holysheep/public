(async () => {
    let waitUntil = async (callback, timeout = 3000, interval = 35) => {
        let deadline = Date.now() + Math.min(Math.max(timeout, 0), 3000);
        while(Date.now() <= deadline) {
            let value = callback();
            if(value) return value;
            await new Promise(resolve => setTimeout(resolve, interval));
        }
        return null;
    };
    let waitUntilStable = async (callback, timeout = 3000, quietMs = 250) => {
        let deadline = Date.now() + Math.min(Math.max(timeout, 0), 3000);
        let previous = null;
        let stableSince = 0;
        while(Date.now() <= deadline) {
            let current = callback();
            if(!current) {
                previous = null;
                stableSince = 0;
            } else if(previous && current.signature === previous.signature) {
                if(Date.now() - stableSince >= quietMs) return current;
            } else {
                previous = current;
                stableSince = Date.now();
            }
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let suffix = Date.now().toString(36);
    let targetSelector = ".ldm-co452-alias-core-target";
    let report = {
        test: "CO452 Alias Core Shared Dependency Source Context",
        expectedBuild: {
            content: "LDM-CONTENT-20261227-CO452",
            main: "LDM-MAIN-20261227-MA31"
        },
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let styleElement = document.createElement("style");
    let targetElement = document.createElement("div");
    let cleanup = () => {
        styleElement.remove();
        targetElement.remove();
    };
    let prior = globalThis.__LDM_CO452_ALIAS_CORE_SHARED_SOURCE_CONTEXT_PROBE__;
    if(typeof prior?.cleanup === "function") prior.cleanup();
    globalThis.__LDM_CO452_ALIAS_CORE_SHARED_SOURCE_CONTEXT_PROBE__ = { report, cleanup };
    let finish = () => {
        report.finishedAt = Date.now();
        cleanup();
        console.log("[LDM CO452 ALIAS CORE SOURCE CONTEXT]", report);
        console.log(report.pass
            ? "[LDM CO452 ALIAS CORE SOURCE CONTEXT] ALL PASS"
            : "[LDM CO452 ALIAS CORE SOURCE CONTEXT] HAS FAILURES");
        return report;
    };
    let getOutputSheets = () => {
        let result = [];
        let seen = new Set();
        let candidates = [];
        try { candidates.push(...Array.from(document.styleSheets || [])); } catch(error) {}
        try { candidates.push(...Array.from(document.adoptedStyleSheets || [])); } catch(error) {}
        for(let sheet of candidates) {
            if(seen.has(sheet)) continue;
            seen.add(sheet);
            try {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) result.push(sheet);
            } catch(error) {}
        }
        return result;
    };
    let collectRules = (rules, output = []) => {
        for(let rule of Array.from(rules || [])) {
            output.push(rule);
            let nested = null;
            try { nested = rule.cssRules || null; } catch(error) {}
            if(nested?.length) collectRules(nested, output);
        }
        return output;
    };
    let getOutputSnapshot = () => {
        let matches = [];
        for(let sheet of getOutputSheets()) {
            let rules = [];
            try { rules = collectRules(sheet.cssRules || []); } catch(error) {}
            for(let rule of rules) {
                if(rule?.selectorText === targetSelector && rule.style) {
                    matches.push({
                        color: rule.style.getPropertyValue("color").trim(),
                        backgroundColor: rule.style.getPropertyValue("background-color").trim(),
                        borderColor: rule.style.getPropertyValue("border-color").trim(),
                        cssText: rule.cssText
                    });
                }
            }
        }
        if(!matches.length) return null;
        let values = {
            color: matches.map(item => item.color).filter(Boolean),
            backgroundColor: matches.map(item => item.backgroundColor).filter(Boolean),
            borderColor: matches.map(item => item.borderColor).filter(Boolean)
        };
        if(!values.color.length || !values.backgroundColor.length || !values.borderColor.length) return null;
        let signature = JSON.stringify({ matches, values });
        return { matches, values, signature };
    };
    try {
        if(!document.head || !document.body) throw new Error("Document head or body is unavailable.");
        let requestId = "CO452-BUILD-" + suffix;
        let mainResponse = null;
        let contentResponse = null;
        let mainHandler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) mainResponse = payload;
            } catch(error) {}
        };
        let contentHandler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) contentResponse = payload;
            } catch(error) {}
        };
        window.addEventListener("ldm-main-build-id-response-v1-event", mainHandler);
        window.addEventListener("ldm-content-build-id-response-v1-event", contentHandler);
        window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event", {
            detail: requestId, bubbles: false, composed: false
        }));
        window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
            detail: requestId, bubbles: false, composed: false
        }));
        let handshake = await waitUntil(() => mainResponse && contentResponse, 1000);
        window.removeEventListener("ldm-main-build-id-response-v1-event", mainHandler);
        window.removeEventListener("ldm-content-build-id-response-v1-event", contentHandler);
        report.build = {
            main: mainResponse?.buildId || "(no response)",
            content: contentResponse?.buildId || "(no response)"
        };
        report.checks.buildIdsMatch = !!handshake &&
            report.build.main === report.expectedBuild.main &&
            report.build.content === report.expectedBuild.content;
        if(!report.checks.buildIdsMatch) {
            report.error = "Build ID mismatch";
            alert(
                "[LDM CO452 Alias Core] Build ID mismatch.\n" +
                "Expected Content: " + report.expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + report.expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main + "\n" +
                "Load Content CO452 and MAIN MA31, refresh the page, then run the probe again."
            );
            return finish();
        }

        report.stage = "fixture-setup";
        styleElement.id = "ldm-co452-alias-core-" + suffix;
        styleElement.textContent = `
            :root {
                --ldm-co452-text-color: rgb(36 74 112);
                --ldm-co452-base-color: rgb(72 94 116);
                --ldm-co452-surface-color: color-mix(in srgb, var(--ldm-co452-base-color) 60%, transparent);
            }
            ${targetSelector} {
                color: var(--ldm-co452-text-color);
                background-color: var(--ldm-co452-surface-color);
                border-color: color-mix(in srgb, var(--ldm-co452-base-color) 35%, transparent);
            }
        `;
        targetElement.className = targetSelector.slice(1);
        targetElement.textContent = "CO452 Alias Core target";
        targetElement.style.cssText = "display:block; position:fixed; left:-10000px; top:0; border:1px solid;";
        document.head.append(styleElement);
        document.body.append(targetElement);
        if(!styleElement.sheet || styleElement.sheet.cssRules.length !== 2) {
            throw new Error("The fixture did not create the expected root and target CSSStyleRules.");
        }

        report.stage = "initial-alias-output";
        let output = await waitUntilStable(getOutputSnapshot, 3000, 250);
        if(!output) throw new Error("The target Output Rule with Color and Non-Color properties did not appear and stabilize.");
        let sourceNames = [
            "--ldm-co452-text-color",
            "--ldm-co452-surface-color",
            "--ldm-co452-base-color"
        ];
        let outputValues = [
            ...output.values.color,
            ...output.values.backgroundColor,
            ...output.values.borderColor
        ];
        let sourceVariableReferencesRemain = sourceNames.some(name =>
            outputValues.some(value => value.includes(name))
        );
        let computedStyle = getComputedStyle(targetElement);
        report.output = {
            matchingOutputRuleCount: output.matches.length,
            color: output.values.color,
            backgroundColor: output.values.backgroundColor,
            borderColor: output.values.borderColor,
            sourceVariableReferencesRemain,
            computedColor: computedStyle.color,
            computedBackgroundColor: computedStyle.backgroundColor,
            computedBorderColor: computedStyle.borderColor
        };
        report.checks = {
            ...report.checks,
            outputTargetRuleFound: output.matches.length > 0,
            colorPhaseOutputPresent: output.values.color.length > 0,
            nonColorDefinitionChainOutputPresent: output.values.backgroundColor.length > 0,
            nonColorDirectFunctionOutputPresent: output.values.borderColor.length > 0,
            sourceVariableReferencesReplaced: !sourceVariableReferencesRemain,
            computedStylesResolved:
                !!computedStyle.color &&
                !!computedStyle.backgroundColor &&
                !!computedStyle.borderColor
        };
        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = "completed";
    } catch(error) {
        report.error = String(error?.stack || error);
    }
    return finish();
})();
