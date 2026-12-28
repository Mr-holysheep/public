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
    let expectedBuild = {
        content: "LDM-CONTENT-20261228-CO467",
        main: "LDM-MAIN-20261227-MA31"
    };
    let selectors = [
        ".co466-sheet-color-use",
        ".co466-sheet-background-use",
        ".co466-inline-definition-sheet-color-use",
        ".co466-inline-definition-sheet-background-use"
    ];
    let report = {
        test: "CO466 Dependency Source Context Cross-Source Regression",
        expectedBuild,
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let styleElement = document.createElement("style");
    let fixtureRoot = document.createElement("div");
    let inlineDefinitionHost = document.createElement("div");
    let inlineSheetConsumer = document.createElement("div");
    let childColorConsumer = document.createElement("span");
    let childBackgroundConsumer = document.createElement("span");
    let cleaned = false;
    let cleanup = () => {
        if(cleaned) return;
        cleaned = true;
        styleElement.remove();
        fixtureRoot.remove();
    };
    let prior = globalThis.__LDM_CO466_SOURCE_CONTEXT_PROBE__;
    if(typeof prior?.cleanup === "function") prior.cleanup();
    globalThis.__LDM_CO466_SOURCE_CONTEXT_PROBE__ = { report, cleanup };
    let finish = () => {
        report.finishedAt = Date.now();
        cleanup();
        console.log("[LDM CO466 SOURCE CONTEXT]", report);
        console.log(report.pass
            ? "[LDM CO466 SOURCE CONTEXT] ALL PASS"
            : "[LDM CO466 SOURCE CONTEXT] HAS FAILURES");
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
        let rulesBySelector = {};
        for(let selector of selectors) rulesBySelector[selector] = [];
        for(let sheet of getOutputSheets()) {
            let rules = [];
            try { rules = collectRules(sheet.cssRules || []); } catch(error) {}
            for(let rule of rules) {
                if(!rule?.style || !selectors.includes(rule.selectorText)) continue;
                rulesBySelector[rule.selectorText].push({
                    color: rule.style.getPropertyValue("color").trim(),
                    backgroundColor: rule.style.getPropertyValue("background-color").trim(),
                    cssText: rule.cssText
                });
            }
        }
        return { rulesBySelector };
    };
    let getInlineSnapshot = () => ({
        definitionHost: inlineDefinitionHost.getAttribute("style") || "",
        stylesheetConsumer: inlineSheetConsumer.getAttribute("style") || "",
        definitionHostColor: inlineDefinitionHost.style.getPropertyValue("color").trim(),
        definitionHostBackground: inlineDefinitionHost.style.getPropertyValue("background-color").trim(),
        stylesheetConsumerColor: inlineSheetConsumer.style.getPropertyValue("color").trim(),
        stylesheetConsumerBackground: inlineSheetConsumer.style.getPropertyValue("background-color").trim()
    });
    let makeSignature = () => JSON.stringify({
        rules: getOutputSnapshot().rulesBySelector,
        inline: getInlineSnapshot()
    });
    let containsAliasReference = value =>
        typeof value === "string" && /--ldm-[a-z0-9]+(?:-nc)?-v[1-9][0-9]*/i.test(value);
    let containsSourceReference = value =>
        typeof value === "string" && value.includes("--co466-");
    let readRule = (snapshot, selector) => snapshot.rulesBySelector[selector]?.[0] || null;
    let extractAliasNames = value => [
        ...new Set((String(value || "").match(/--ldm-[a-z0-9]+(?:-nc)?-v[1-9][0-9]*/ig) || []))
    ];
    try {
        if(!document.head || !document.body) throw new Error("Document head or body is unavailable.");
        let requestId = "CO466-BUILD-" + suffix;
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
            report.build.main === expectedBuild.main &&
            report.build.content === expectedBuild.content;
        if(!report.checks.buildIdsMatch) {
            report.error = "Build ID mismatch";
            alert(
                "[LDM CO466 Source Context] Build ID mismatch.\n" +
                "Expected Content: " + expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main
            );
            return finish();
        }

        report.stage = "fixture-setup";
        let css = [
            ":root { --co466-sheet-channels: 31 63 95; --co466-sheet-color: rgb(var(--co466-sheet-channels)); }",
            ".co466-sheet-color-use { color: var(--co466-sheet-color); }",
            ".co466-sheet-background-use { background-color: var(--co466-sheet-color); }",
            ".co466-inline-definition-sheet-color-use { color: var(--co466-inline-color); }",
            ".co466-inline-definition-sheet-background-use { background-color: var(--co466-inline-color); }"
        ].join("\n");
        styleElement.id = "co466-source-context-" + suffix;
        styleElement.textContent = css;

        fixtureRoot.id = "co466-fixture-" + suffix;
        inlineDefinitionHost.className = "co466-inline-definition-host";
        inlineDefinitionHost.setAttribute("style",
            "--co466-inline-channels: 70 90 110; " +
            "--co466-inline-color: rgb(var(--co466-inline-channels)); " +
            "color: var(--co466-sheet-color); " +
            "background-color: var(--co466-sheet-color);"
        );
        inlineSheetConsumer.className = "co466-inline-sheet-consumer";
        inlineSheetConsumer.setAttribute("style",
            "color: var(--co466-sheet-color); background-color: var(--co466-sheet-color);"
        );
        childColorConsumer.className = "co466-inline-definition-sheet-color-use";
        childColorConsumer.textContent = "CO466 color";
        childBackgroundConsumer.className = "co466-inline-definition-sheet-background-use";
        childBackgroundConsumer.textContent = "CO466 background";
        inlineDefinitionHost.append(childColorConsumer, childBackgroundConsumer);
        fixtureRoot.append(inlineDefinitionHost, inlineSheetConsumer);

        for(let selector of [".co466-sheet-color-use", ".co466-sheet-background-use"]) {
            let element = document.createElement("div");
            element.className = selector.slice(1);
            element.textContent = "CO466 stylesheet use-site";
            fixtureRoot.append(element);
        }
        document.head.append(styleElement);
        document.body.append(fixtureRoot);
        if(!styleElement.sheet || styleElement.sheet.cssRules.length !== 5) {
            throw new Error("Fixture CSS did not create the expected five rules.");
        }

        report.stage = "wait-for-alias-output";
        let settled = await waitUntilStable(() => {
            let snapshot = getOutputSnapshot();
            let inline = getInlineSnapshot();
            let rulesReady = selectors.every(selector => {
                let rule = readRule(snapshot, selector);
                return rule &&
                    (selector.includes("background")
                        ? containsAliasReference(rule.backgroundColor)
                        : containsAliasReference(rule.color));
            });
            let inlineReady = containsAliasReference(inline.definitionHostColor) &&
                containsAliasReference(inline.definitionHostBackground) &&
                containsAliasReference(inline.stylesheetConsumerColor) &&
                containsAliasReference(inline.stylesheetConsumerBackground) &&
                extractAliasNames(inline.definitionHost).length > 0;
            if(!rulesReady || !inlineReady) return null;
            return {
                signature: makeSignature(),
                snapshot,
                inline
            };
        }, 3000, 250);
        if(!settled) {
            report.stage = "output-timeout";
            report.outputSnapshot = getOutputSnapshot();
            report.inlineSnapshot = getInlineSnapshot();
            throw new Error("Cross-source Alias Output did not settle within the probe timeout.");
        }

        let outputSnapshot = settled.snapshot;
        let inlineSnapshot = settled.inline;
        let hostAliasNames = extractAliasNames(inlineSnapshot.definitionHost);
        let inlineDefinitionColorRule = readRule(outputSnapshot, ".co466-inline-definition-sheet-color-use");
        let inlineDefinitionBackgroundRule = readRule(outputSnapshot, ".co466-inline-definition-sheet-background-use");
        let hostDefinesAliasesUsedByStylesheet = [
            ...extractAliasNames(inlineDefinitionColorRule?.color),
            ...extractAliasNames(inlineDefinitionBackgroundRule?.backgroundColor)
        ].every(aliasName => hostAliasNames.includes(aliasName) &&
            inlineDefinitionHost.style.getPropertyValue(aliasName) !== "");

        report.output = {
            rulesBySelector: outputSnapshot.rulesBySelector,
            inline: inlineSnapshot,
            inlineDefinitionAliasNames: hostAliasNames,
            computedStyles: {
                hostColor: getComputedStyle(inlineDefinitionHost).color,
                hostBackground: getComputedStyle(inlineDefinitionHost).backgroundColor,
                childColor: getComputedStyle(childColorConsumer).color,
                childBackground: getComputedStyle(childBackgroundConsumer).backgroundColor,
                inlineSheetConsumerColor: getComputedStyle(inlineSheetConsumer).color,
                inlineSheetConsumerBackground: getComputedStyle(inlineSheetConsumer).backgroundColor
            }
        };

        report.checks.stylesheetColorUseSiteRewritten = (() => {
            let rule = readRule(outputSnapshot, ".co466-sheet-color-use");
            return !!rule && containsAliasReference(rule.color) && !containsSourceReference(rule.color);
        })();
        report.checks.stylesheetNonColorUseSiteRewritten = (() => {
            let rule = readRule(outputSnapshot, ".co466-sheet-background-use");
            return !!rule && containsAliasReference(rule.backgroundColor) && !containsSourceReference(rule.backgroundColor);
        })();
        report.checks.inlineDefinitionFeedsStylesheetColorAndNonColorConsumers =
            !!inlineDefinitionColorRule && !!inlineDefinitionBackgroundRule &&
            containsAliasReference(inlineDefinitionColorRule.color) &&
            containsAliasReference(inlineDefinitionBackgroundRule.backgroundColor) &&
            hostDefinesAliasesUsedByStylesheet;
        report.checks.stylesheetDefinitionFeedsInlineColorAndNonColorConsumers =
            containsAliasReference(inlineSnapshot.stylesheetConsumerColor) &&
            containsAliasReference(inlineSnapshot.stylesheetConsumerBackground) &&
            !containsSourceReference(inlineSnapshot.stylesheetConsumerColor) &&
            !containsSourceReference(inlineSnapshot.stylesheetConsumerBackground);
        report.checks.inlineDefinitionAndUseSitesRemainConnected =
            hostAliasNames.length > 0 &&
            containsAliasReference(inlineSnapshot.definitionHostColor) &&
            containsAliasReference(inlineSnapshot.definitionHostBackground);
        report.checks.computedStylesRemainValid =
            Object.values(report.output.computedStyles).every(value =>
                typeof value === "string" && value.length > 0
            );

        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = "completed";
    } catch(error) {
        report.error = String(error?.stack || error);
    }
    return finish();
})();