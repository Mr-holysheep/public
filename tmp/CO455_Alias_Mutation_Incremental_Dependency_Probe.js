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
    let selectors = [
        ".ldm-co457-target-mutated",
        ".ldm-co457-target-stable-1",
        ".ldm-co457-target-stable-2",
        ".ldm-co457-target-stable-3"
    ];
    let report = {
        test: "CO457 Alias Mutation Batch Stage Diagnostics",
        expectedBuild: {
            content: "LDM-CONTENT-20261228-CO457",
            main: "LDM-MAIN-20261227-MA31"
        },
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let styleElement = document.createElement("style");
    let targetElements = selectors.map((selector,index) => {
        let element = document.createElement("div");
        element.className = selector.slice(1);
        element.textContent = "CO457 Alias Mutation target " + (index + 1);
        element.style.cssText = "display:block; position:fixed; left:-10000px; top:0;";
        return element;
    });
    let cleanup = () => {
        styleElement.remove();
        for(let element of targetElements) element.remove();
    };
    let prior = globalThis.__LDM_CO457_ALIAS_MUTATION_INCREMENTAL_PROBE__;
    if(typeof prior?.cleanup === "function") prior.cleanup();
    globalThis.__LDM_CO457_ALIAS_MUTATION_INCREMENTAL_PROBE__ = { report, cleanup };
    let finish = () => {
        report.finishedAt = Date.now();
        let outputDiag = globalThis.__LDM_OUTPUT_LIFECYCLE_DIAG_INSTANCES__?.at(-1);
        report.batchDiagnostics = outputDiag?.events
            .filter(item =>
                item.stage === "cssom-local-mutation-batch-processing-completed" ||
                item.stage === "cssom-local-mutation-batch-processing-failed" ||
                item.stage?.startsWith("cssom-local-mutation-batch-stage-")
            )
            .slice(-32)
            .map(item => ({
                stage: item.stage,
                phase: item.batchStage || null,
                timestamp: item.timestamp,
                batchId: item.batchId,
                sheetIDs: item.sheetIDs,
                ok: item.ok,
                skipped: item.skipped,
                reason: item.reason,
                failedStage: item.failedStage,
                documentOutputMutationFailed: item.documentOutputMutationFailed,
                dependencyClosureReuseEnabled: item.dependencyClosureReuseEnabled,
                dependencyClosureRefreshTargetCount: item.dependencyClosureRefreshTargetCount,
                error: item.error
            })) || [];
        cleanup();
        console.log("[LDM CO457 ALIAS MUTATION INCREMENTAL]", report);
        console.log(report.pass
            ? "[LDM CO457 ALIAS MUTATION INCREMENTAL] ALL PASS"
            : "[LDM CO457 ALIAS MUTATION INCREMENTAL] HAS FAILURES");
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
        let values = [];
        let outputSheets = getOutputSheets();
        for(let i=0;i<selectors.length;i++) {
            let matches = [];
            for(let sheet of outputSheets) {
                let rules = [];
                try { rules = collectRules(sheet.cssRules || []); } catch(error) {}
                for(let rule of rules) {
                    if(rule?.selectorText !== selectors[i] || !rule.style) continue;
                    let color = rule.style.getPropertyValue("color").trim();
                    if(color) matches.push({ sheet, rule, color, cssText: rule.cssText });
                }
            }
            if(!matches.length) return null;
            values.push({
                selector: selectors[i],
                matches,
                computedColor: getComputedStyle(targetElements[i]).color
            });
        }
        let signature = JSON.stringify(values.map(item => ({
            selector:item.selector,
            colors:item.matches.map(match=>match.color),
            computedColor:item.computedColor
        })));
        return { values, signature };
    };
    try {
        if(!document.head || !document.body) throw new Error("Document head or body is unavailable.");
        let requestId = "CO457-BUILD-" + suffix;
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
                "[LDM CO457 Alias Mutation] Build ID mismatch.\n" +
                "Expected Content: " + report.expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + report.expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main + "\n" +
                "Load Content CO457 and MAIN MA31, refresh the page, then run the probe again."
            );
            return finish();
        }

        report.stage = "fixture-setup";
        styleElement.id = "ldm-co457-alias-mutation-" + suffix;
        styleElement.textContent = `
            :root {
                --co457-base: rgb(36 74 112);
                --co457-other: rgb(190 80 40);
            }
            ${selectors[0]} { color: var(--co457-base); }
            ${selectors[1]} { color: var(--co457-base); }
            ${selectors[2]} { color: var(--co457-base); }
            ${selectors[3]} { color: var(--co457-base); }
        `;
        document.head.append(styleElement);
        document.body.append(...targetElements);
        if(!styleElement.sheet || styleElement.sheet.cssRules.length !== 5 ||
            styleElement.sheet.cssRules[1]?.selectorText !== selectors[0]) {
            throw new Error("Fixture did not create the expected root and four target StyleRules.");
        }
        let mutatedRule = styleElement.sheet.cssRules[1];
        report.stage = "initial-alias-output";
        let initial = await waitUntilStable(getOutputSnapshot, 3000, 250);
        if(!initial) throw new Error("Initial Output Rules for the four target selectors did not appear and stabilize.");
        report.initial = {
            colors: initial.values.map(item => item.computedColor),
            outputRuleColors: initial.values.map(item => item.matches.map(match => match.color)),
            outputRuleCounts: initial.values.map(item => item.matches.length)
        };

        report.stage = "single-use-site-mutation";
        let initialMutatedOutputColor = initial.values[0].matches[0].color;
        let initialMutatedComputedColor = initial.values[0].computedColor;
        let stableComputedColors = initial.values.slice(1).map(item => item.computedColor);
        mutatedRule.style.setProperty("color", "var(--co457-other)");
        let updated = await waitUntilStable(() => {
            let snapshot = getOutputSnapshot();
            if(!snapshot) return null;
            let nextOutputColor = snapshot.values[0].matches[0]?.color || "";
            if(nextOutputColor === initialMutatedOutputColor) return null;
            if(snapshot.values[0].computedColor === initialMutatedComputedColor) return null;
            if(snapshot.values.slice(1).some((item,index) =>
                item.computedColor !== stableComputedColors[index]
            )) return null;
            return snapshot;
        }, 3000, 250);
        if(!updated) throw new Error("The single Use-site mutation did not update only its target Output and computed color.");

        let outputColorsNoOriginalNames = updated.values.every(item =>
            item.matches.every(match =>
                !match.color.includes("--co457-base") &&
                !match.color.includes("--co457-other")
            )
        );
        report.useSiteMutation = {
            colors: updated.values.map(item => item.computedColor),
            outputRuleColors: updated.values.map(item => item.matches.map(match => match.color)),
            outputRuleCounts: updated.values.map(item => item.matches.length),
            mutatedOutputChanged: updated.values[0].matches[0].color !== initialMutatedOutputColor,
            stableOutputUnchanged: updated.values.slice(1).every((item,index) =>
                JSON.stringify(item.matches.map(match => match.color)) ===
                JSON.stringify(initial.values[index+1].matches.map(match => match.color))
            )
        };

        report.stage = "definition-mutation";
        let beforeDefinitionMutation = updated;
        let mutatedComputedColorBeforeDefinitionChange = updated.values[0].computedColor;
        let stableComputedColorsBeforeDefinitionChange = updated.values.slice(1).map(item => item.computedColor);
        let rootRule = styleElement.sheet.cssRules[0];
        rootRule.style.setProperty("--co457-base", "rgb(20 180 60)");
        let definitionUpdated = await waitUntilStable(() => {
            let snapshot = getOutputSnapshot();
            if(!snapshot) return null;
            if(snapshot.values[0].computedColor !== mutatedComputedColorBeforeDefinitionChange) return null;
            if(snapshot.values.slice(1).some((item,index) =>
                item.computedColor === stableComputedColorsBeforeDefinitionChange[index]
            )) return null;
            return snapshot;
        }, 3000, 250);
        if(!definitionUpdated) throw new Error("The Definition mutation did not update all dependent Use-sites while preserving the independent Use-site.");
        report.definitionMutation = {
            colors: definitionUpdated.values.map(item => item.computedColor),
            outputRuleColors: definitionUpdated.values.map(item => item.matches.map(match => match.color)),
            mutatedUseSiteUnchanged:
                definitionUpdated.values[0].computedColor === mutatedComputedColorBeforeDefinitionChange,
            allBaseUseSitesChanged: definitionUpdated.values.slice(1).every((item,index) =>
                item.computedColor !== stableComputedColorsBeforeDefinitionChange[index]
            )
        };
        report.checks = {
            ...report.checks,
            initialOutputCreated: initial.values.every(item => item.matches.length > 0),
            singleUseSiteOutputChanged: report.useSiteMutation.mutatedOutputChanged,
            onlyMutatedComputedColorChanged:
                updated.values[0].computedColor !== initialMutatedComputedColor &&
                updated.values.slice(1).every((item,index) =>
                    item.computedColor === stableComputedColors[index]
                ),
            untouchedOutputRulesPreserved: report.useSiteMutation.stableOutputUnchanged,
            definitionMutationUpdatesDependentUseSites: report.definitionMutation.allBaseUseSitesChanged,
            definitionMutationPreservesIndependentUseSite: report.definitionMutation.mutatedUseSiteUnchanged,
            outputValuesUseAliasNames: outputColorsNoOriginalNames,
            allComputedColorsResolved: definitionUpdated.values.every(item =>
                typeof item.computedColor === "string" && item.computedColor.length > 0
            )
        };
        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = "completed";
    } catch(error) {
        report.error = String(error?.stack || error);
    }
    return finish();
})();
