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
    let waitUntilStable = async (callback, timeout = 3000, quietMs = 220) => {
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
            await new Promise(resolve => setTimeout(resolve, 35));
        }
        return null;
    };
    let suffix = Date.now().toString(36);
    let expectedBuild = {
        content: "LDM-CONTENT-20261228-CO479",
        main: "LDM-MAIN-20261227-MA31"
    };
    let report = {
        test: "CO466 + CO467 + CO471 Alias Runtime Regression",
        expectedBuild,
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        sections: {
            CO466: { pass: false, checks: {}, error: null },
            CO467: { pass: false, checks: {}, states: [], error: null },
            CO471: { pass: false, checks: {}, error: null }
        },
        coverageNotes: [
            "CO467 incomplete-active-sheet runtime branch is not exercised: a deterministic pending external stylesheet cannot be created without relying on external network timing."
        ],
        error: null
    };
    let style466 = document.createElement("style");
    let fixture466 = document.createElement("div");
    let host466 = document.createElement("div");
    let inlineConsumer466 = document.createElement("div");
    let childColor466 = document.createElement("span");
    let childBackground466 = document.createElement("span");
    let style467A = document.createElement("style");
    let style467B = document.createElement("style");
    let fixture467 = document.createElement("div");
    let style471 = document.createElement("style");
    let fixture471 = document.createElement("div");
    let colorConsumer467 = document.createElement("div");
    let backgroundConsumer467 = document.createElement("div");
    let cleaned = false;
    let cleanup = () => {
        if(cleaned) return;
        cleaned = true;
        style466.remove();
        style467A.remove();
        style467B.remove();
        style471.remove();
        fixture466.remove();
        fixture467.remove();
        fixture471.remove();
    };
    let previous = globalThis.__LDM_CO466_CO467_CO471_COMBINED_PROBE__;
    if(typeof previous?.cleanup === "function") previous.cleanup();
    let startedAt = Date.now();
    let probeState = { report, cleanup, status: "running", startedAt };
    globalThis.__LDM_CO466_CO467_CO471_COMBINED_PROBE__ = probeState;
    console.info("[LDM CO466+CO467+CO471 COMBINED REGRESSION] STARTED", {
        expectedBuild,
        state: "running",
        inspect: "globalThis.__LDM_CO466_CO467_CO471_COMBINED_PROBE__"
    });
    let finish = () => {
        report.finishedAt = Date.now();
        probeState.status = report.pass ? "passed" : "failed";
        probeState.durationMs = report.finishedAt - startedAt;
        cleanup();
        console.log("[LDM CO466+CO467+CO471 COMBINED REGRESSION] RESULT", {
            status: probeState.status,
            durationMs: probeState.durationMs,
            stage: report.stage,
            build: report.build,
            sections: Object.fromEntries(Object.entries(report.sections).map(([name, section]) => [
                name,
                {
                    pass: section.pass,
                    checks: section.checks,
                    error: section.error || null,
                    ...(name === "CO471" ? { output: section.output, computed: section.computed } : {}),
                    ...(name === "CO467" ? { states: section.states?.map(state => ({
                        name: state.name,
                        expectedAliasSelected: state.expectedAliasSelected,
                        computedValid: state.computedValid
                    })) } : {})
                }
            ])),
            error: report.error
        });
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
    let getOutputSnapshot = selectors => {
        let rulesBySelector = {};
        for(let selector of selectors) rulesBySelector[selector] = [];
        for(let sheet of getOutputSheets()) {
            let rules = [];
            try { rules = collectRules(sheet.cssRules || []); } catch(error) {}
            for(let rule of rules) {
                if(!rule?.style || !Object.prototype.hasOwnProperty.call(rulesBySelector, rule.selectorText)) continue;
                rulesBySelector[rule.selectorText].push({
                    color: rule.style.getPropertyValue("color").trim(),
                    backgroundColor: rule.style.getPropertyValue("background-color").trim(),
                    cssText: rule.cssText
                });
            }
        }
        return { rulesBySelector };
    };
    let containsAlias = value =>
        typeof value === "string" &&
        /--ldm-[a-z0-9]+(?:-nc)?-v[1-9][0-9]*/i.test(value);
    let extractAliasNames = value => [
        ...new Set((String(value || "").match(/--ldm-[a-z0-9]+(?:-nc)?-v[1-9][0-9]*/ig) || []))
    ];
    let normalizeColor = value => String(value || "").trim().toLowerCase().replace(/[\s,]+/g, ",").replace(/\(,/g, "(").replace(/,\)/g, ")");
    let readRule = (snapshot, selector) => snapshot.rulesBySelector[selector]?.[0] || null;

    try {
        if(!document.head || !document.body) throw new Error("Document head or body is unavailable.");
        let requestId = "CO466-CO467-CO471-BUILD-" + suffix;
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
        report.sections.CO466.checks.buildIdsMatch = !!handshake &&
            report.build.main === expectedBuild.main &&
            report.build.content === expectedBuild.content;
        report.sections.CO467.checks.buildIdsMatch = report.sections.CO466.checks.buildIdsMatch;
        if(!report.sections.CO466.checks.buildIdsMatch) {
            report.error = "Build ID mismatch";
            alert(
                "[LDM CO466+CO467] Build ID mismatch.\n" +
                "Expected Content: " + expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main
            );
            return finish();
        }

        report.stage = "CO466-cross-source-context";
        try {
            let sheetColorName = "--co466-sheet-color-" + suffix;
            let sheetChannelsName = "--co466-sheet-channels-" + suffix;
            let inlineColorName = "--co466-inline-color-" + suffix;
            let inlineChannelsName = "--co466-inline-channels-" + suffix;
            let selectors466 = [
                ".co466-" + suffix + "-sheet-color-use",
                ".co466-" + suffix + "-sheet-background-use",
                ".co466-" + suffix + "-inline-definition-sheet-color-use",
                ".co466-" + suffix + "-inline-definition-sheet-background-use"
            ];
            style466.id = "co466-source-context-" + suffix;
            style466.textContent = [
                ":root { " + sheetChannelsName + ": 31 63 95; " +
                    sheetColorName + ": rgb(var(" + sheetChannelsName + ")); }",
                selectors466[0] + " { color: var(" + sheetColorName + "); }",
                selectors466[1] + " { background-color: var(" + sheetColorName + "); }",
                selectors466[2] + " { color: var(" + inlineColorName + "); }",
                selectors466[3] + " { background-color: var(" + inlineColorName + "); }"
            ].join("\n");
            fixture466.id = "co466-fixture-" + suffix;
            host466.setAttribute("style",
                inlineChannelsName + ": 70 90 110; " +
                inlineColorName + ": rgb(var(" + inlineChannelsName + ")); " +
                "color: var(" + sheetColorName + "); " +
                "background-color: var(" + sheetColorName + ");"
            );
            inlineConsumer466.setAttribute("style",
                "color: var(" + sheetColorName + "); " +
                "background-color: var(" + sheetColorName + ");"
            );
            childColor466.className = selectors466[2].slice(1);
            childBackground466.className = selectors466[3].slice(1);
            childColor466.textContent = "CO466 color";
            childBackground466.textContent = "CO466 background";
            host466.append(childColor466, childBackground466);
            let sheetColorConsumer = document.createElement("div");
            sheetColorConsumer.className = selectors466[0].slice(1);
            let sheetBackgroundConsumer = document.createElement("div");
            sheetBackgroundConsumer.className = selectors466[1].slice(1);
            fixture466.append(host466, inlineConsumer466, sheetColorConsumer, sheetBackgroundConsumer);
            document.head.append(style466);
            document.body.append(fixture466);
            if(!style466.sheet || style466.sheet.cssRules.length !== 5) {
                throw new Error("CO466 fixture did not create the expected five stylesheet rules.");
            }

            let settled466 = await waitUntilStable(() => {
                let output = getOutputSnapshot(selectors466);
                let inline = {
                    definitionHostStyle: host466.getAttribute("style") || "",
                    stylesheetConsumerStyle: inlineConsumer466.getAttribute("style") || "",
                    definitionHostColor: host466.style.getPropertyValue("color").trim(),
                    definitionHostBackground: host466.style.getPropertyValue("background-color").trim(),
                    stylesheetConsumerColor: inlineConsumer466.style.getPropertyValue("color").trim(),
                    stylesheetConsumerBackground: inlineConsumer466.style.getPropertyValue("background-color").trim()
                };
                let rulesReady = selectors466.every(selector => {
                    let rule = readRule(output, selector);
                    return !!rule && (selector.includes("background")
                        ? containsAlias(rule.backgroundColor)
                        : containsAlias(rule.color));
                });
                let inlineReady = containsAlias(inline.definitionHostColor) &&
                    containsAlias(inline.definitionHostBackground) &&
                    containsAlias(inline.stylesheetConsumerColor) &&
                    containsAlias(inline.stylesheetConsumerBackground) &&
                    extractAliasNames(inline.definitionHostStyle).length > 0;
                if(!rulesReady || !inlineReady) return null;
                return {
                    signature: JSON.stringify({ output: output.rulesBySelector, inline }),
                    output,
                    inline
                };
            }, 3000, 220);
            if(!settled466) throw new Error("CO466 cross-source Alias Output did not settle within 3 seconds.");

            let output466 = settled466.output;
            let inline466 = settled466.inline;
            let inlineAliases = extractAliasNames(inline466.definitionHostStyle);
            let colorRule466 = readRule(output466, selectors466[2]);
            let backgroundRule466 = readRule(output466, selectors466[3]);
            let inlineDefinitionFeedsStylesheet = [
                ...extractAliasNames(colorRule466?.color),
                ...extractAliasNames(backgroundRule466?.backgroundColor)
            ].every(aliasName => inlineAliases.includes(aliasName) &&
                host466.style.getPropertyValue(aliasName) !== "");
            let hostComputedStyle466 = getComputedStyle(host466);
            let stylesheetConsumerComputedStyle466 = getComputedStyle(inlineConsumer466);
            let colorAlias466 = extractAliasNames(colorRule466?.color)[0] || "";
            let backgroundAlias466 = extractAliasNames(backgroundRule466?.backgroundColor)[0] || "";
            let computed466 = {
                hostColor: hostComputedStyle466.color,
                hostBackground: hostComputedStyle466.backgroundColor,
                inlineDefinitionColorAlias: colorAlias466
                    ? hostComputedStyle466.getPropertyValue(colorAlias466).trim()
                    : "",
                inlineDefinitionBackgroundAlias: backgroundAlias466
                    ? hostComputedStyle466.getPropertyValue(backgroundAlias466).trim()
                    : "",
                inlineDefinitionColorConsumer: getComputedStyle(childColor466).color,
                inlineDefinitionBackgroundConsumer: getComputedStyle(childBackground466).backgroundColor,
                stylesheetDefinitionColorConsumer: stylesheetConsumerComputedStyle466.color,
                stylesheetDefinitionBackgroundConsumer: stylesheetConsumerComputedStyle466.backgroundColor
            };
            report.sections.CO466.output = {
                rules: output466.rulesBySelector,
                inlineAliases,
                computedStyles: computed466
            };
            report.sections.CO466.checks.stylesheetColorUseSiteRewritten = (() => {
                let rule = readRule(output466, selectors466[0]);
                return !!rule && containsAlias(rule.color) && !rule.color.includes(sheetColorName);
            })();
            report.sections.CO466.checks.stylesheetNonColorUseSiteRewritten = (() => {
                let rule = readRule(output466, selectors466[1]);
                return !!rule && containsAlias(rule.backgroundColor) &&
                    !rule.backgroundColor.includes(sheetColorName);
            })();
            report.sections.CO466.checks.inlineDefinitionFeedsStylesheetColorAndNonColorConsumers =
                !!colorRule466 && !!backgroundRule466 &&
                containsAlias(colorRule466.color) &&
                containsAlias(backgroundRule466.backgroundColor) &&
                inlineDefinitionFeedsStylesheet;
            report.sections.CO466.checks.stylesheetDefinitionFeedsInlineColorAndNonColorConsumers =
                containsAlias(inline466.stylesheetConsumerColor) &&
                containsAlias(inline466.stylesheetConsumerBackground) &&
                !inline466.stylesheetConsumerColor.includes(sheetColorName) &&
                !inline466.stylesheetConsumerBackground.includes(sheetColorName);
            report.sections.CO466.checks.inlineDefinitionAndUseSitesRemainConnected =
                inlineAliases.length > 0 &&
                containsAlias(inline466.definitionHostColor) &&
                containsAlias(inline466.definitionHostBackground);
            report.sections.CO466.checks.computedStylesPreserveAliasRelationships =
                Object.values(computed466).every(value => typeof value === "string" && value.length > 0) &&
                normalizeColor(computed466.hostColor) === normalizeColor(computed466.stylesheetDefinitionColorConsumer) &&
                normalizeColor(computed466.hostBackground) === normalizeColor(computed466.stylesheetDefinitionBackgroundConsumer) &&
                normalizeColor(computed466.inlineDefinitionColorAlias) === normalizeColor(computed466.inlineDefinitionColorConsumer) &&
                normalizeColor(computed466.inlineDefinitionBackgroundAlias) === normalizeColor(computed466.inlineDefinitionBackgroundConsumer);
            report.sections.CO466.pass =
                Object.values(report.sections.CO466.checks).every(value => value === true);
            report.sections.CO466.output.inline = inline466;
        } catch(error) {
            report.sections.CO466.error = String(error?.stack || error);
        }

        report.stage = "CO467-registration-sheet-state-and-order";
        try {
            let colorName467 = "--co467-color-" + suffix;
            let backgroundName467 = "--co467-background-" + suffix;
            let colorSelector467 = ".co467-" + suffix + "-color-use";
            let backgroundSelector467 = ".co467-" + suffix + "-background-use";
            let selectors467 = [colorSelector467, backgroundSelector467];
            let colorClass467 = colorSelector467.slice(1);
            let backgroundClass467 = backgroundSelector467.slice(1);
            style467A.id = "co467-registration-a-" + suffix;
            style467B.id = "co467-registration-b-" + suffix;
            style467A.textContent = [
                "@property " + colorName467 + " { syntax: \"*\"; inherits: true; }",
                "@property " + backgroundName467 + " { syntax: \"*\"; inherits: true; }",
                ":root { " + colorName467 + ": 31 63 95; " + backgroundName467 + ": 31 63 95; }",
                colorSelector467 + " { color: rgb(var(" + colorName467 + ")); }",
                backgroundSelector467 + " { background-color: rgb(var(" + backgroundName467 + ")); }"
            ].join("\n");
            style467B.textContent = [
                "@property " + colorName467 + " { syntax: \"<number>+\"; inherits: true; initial-value: 31 63 95; }",
                "@property " + backgroundName467 + " { syntax: \"<number>+\"; inherits: true; initial-value: 31 63 95; }"
            ].join("\n");
            style467B.media = "not all";
            colorConsumer467.className = colorClass467;
            backgroundConsumer467.className = backgroundClass467;
            colorConsumer467.textContent = "CO467 color";
            backgroundConsumer467.textContent = "CO467 background";
            fixture467.id = "co467-fixture-" + suffix;
            fixture467.append(colorConsumer467, backgroundConsumer467);
            document.head.append(style467A, style467B);
            document.body.append(fixture467);
            if(!style467A.sheet || !style467B.sheet ||
                style467A.sheet.cssRules.length !== 5 ||
                style467B.sheet.cssRules.length !== 2) {
                throw new Error("CO467 fixture did not create the expected two @property registrations in each sheet.");
            }
            let mediaFalse = window.matchMedia("not all").matches === false &&
                style467B.sheet.media.mediaText.trim() === "not all";
            let documentSheets = () => Array.from(document.styleSheets || []);
            let sheetOrder = () => ({
                a: documentSheets().indexOf(style467A.sheet),
                b: documentSheets().indexOf(style467B.sheet)
            });
            let getStateSnapshot467 = () => {
                let output = getOutputSnapshot(selectors467);
                let colorRule = readRule(output, colorSelector467);
                let backgroundRule = readRule(output, backgroundSelector467);
                let computed = {
                    color: getComputedStyle(colorConsumer467).color,
                    background: getComputedStyle(backgroundConsumer467).backgroundColor
                };
                return { output, colorRule, backgroundRule, computed };
            };
            let isExpectedState467 = (snapshot, expectAlias) => {
                if(!snapshot.colorRule || !snapshot.backgroundRule) return false;
                let values = [
                    snapshot.colorRule.color,
                    snapshot.backgroundRule.backgroundColor
                ];
                if(expectAlias) return values.every(containsAlias);
                return values.every(value =>
                    !containsAlias(value) &&
                    value.includes(value.includes(colorName467) ? colorName467 : backgroundName467)
                );
            };
            let waitForState467 = async (stateName, expectAlias) => {
                let settled = await waitUntilStable(() => {
                    let snapshot = getStateSnapshot467();
                    if(!isExpectedState467(snapshot, expectAlias)) return null;
                    return {
                        signature: JSON.stringify({
                            color: snapshot.colorRule.color,
                            background: snapshot.backgroundRule.backgroundColor,
                            computed: snapshot.computed
                        }),
                        snapshot
                    };
                }, 3000, 220);
                if(!settled) throw new Error("CO467 state did not settle: " + stateName);
                let snapshot = settled.snapshot;
                let computedValid = typeof snapshot.computed.color === "string" &&
                    snapshot.computed.color.length > 0 &&
                    typeof snapshot.computed.background === "string" &&
                    snapshot.computed.background.length > 0;
                report.sections.CO467.states.push({
                    name: stateName,
                    colorOutput: snapshot.colorRule.color,
                    backgroundOutput: snapshot.backgroundRule.backgroundColor,
                    computed: snapshot.computed,
                    expectedAliasSelected: expectAlias,
                    computedValid
                });
                return computedValid;
            };
            let touchCount = 0;
            let touchSheet = () => {
                touchCount++;
                style467A.textContent += "\n/* CO467 refresh " + touchCount + " */";
            };

            report.sections.CO467.checks.bothColorAndNonColorRegistrationCandidatesPresent =
                style467A.sheet.cssRules[0]?.constructor?.name === "CSSPropertyRule" &&
                style467A.sheet.cssRules[1]?.constructor?.name === "CSSPropertyRule" &&
                style467B.sheet.cssRules[0]?.constructor?.name === "CSSPropertyRule" &&
                style467B.sheet.cssRules[1]?.constructor?.name === "CSSPropertyRule";
            report.sections.CO467.checks.inactiveMediaRegistrationInitiallyExcluded =
                mediaFalse && await waitForState467("B media not all: A universal registration selected", true);

            style467B.media = "all";
            touchSheet();
            report.sections.CO467.checks.activeMediaRegistrationSelected =
                style467B.sheet.media.mediaText.trim() === "all" &&
                window.matchMedia("all").matches &&
                await waitForState467("B media all: later restrictive registration selected", false);

            style467B.disabled = true;
            touchSheet();
            report.sections.CO467.checks.disabledRegistrationExcluded =
                style467B.sheet.disabled === true &&
                await waitForState467("B disabled: A universal registration selected", true);

            style467B.disabled = false;
            touchSheet();
            report.sections.CO467.checks.reenabledRegistrationSelected =
                style467B.sheet.disabled === false &&
                await waitForState467("B re-enabled: B restrictive registration selected", false);

            document.head.append(style467A);
            touchSheet();
            let orderAfterMoveAAfterB = sheetOrder();
            let reorderedAAfterB = orderAfterMoveAAfterB.a > orderAfterMoveAAfterB.b;
            report.sections.CO467.checks.laterSourceSheetRegistrationWins =
                reorderedAAfterB &&
                await waitForState467("A moved after B: A universal registration selected", true);

            document.head.insertBefore(style467A, style467B);
            touchSheet();
            let finalOrder = sheetOrder();
            let reorderedBBeforeA = finalOrder.a < finalOrder.b;
            report.sections.CO467.checks.registrationOrderWatchTracksReverseOrder =
                reorderedBBeforeA &&
                await waitForState467("A moved before B: B restrictive registration selected", false);

            let stateSignature467 = item => JSON.stringify({
                colorOutput: item.colorOutput,
                backgroundOutput: item.backgroundOutput,
                computed: {
                    color: normalizeColor(item.computed.color),
                    background: normalizeColor(item.computed.background)
                }
            });
            let universalStates467 = [0, 2, 4].map(index => report.sections.CO467.states[index]);
            let restrictiveStates467 = [1, 3, 5].map(index => report.sections.CO467.states[index]);
            report.sections.CO467.checks.computedStylesRemainStableAcrossRegistrationStates =
                report.sections.CO467.states.length === 6 &&
                report.sections.CO467.states.every(item => item.computedValid) &&
                universalStates467.every(item => item?.expectedAliasSelected === true) &&
                restrictiveStates467.every(item => item?.expectedAliasSelected === false) &&
                new Set(universalStates467.map(stateSignature467)).size === 1 &&
                new Set(restrictiveStates467.map(stateSignature467)).size === 1;
            report.sections.CO467.order = {
                afterMoveAAfterB: orderAfterMoveAAfterB,
                finalOrder,
                finalAIsBeforeB: reorderedBBeforeA,
                mediaFalse: mediaFalse,
                enabledAfterRestore: style467B.sheet.disabled === false
            };
            report.sections.CO467.pass =
                Object.values(report.sections.CO467.checks).every(value => value === true);
        } catch(error) {
            report.sections.CO467.error = String(error?.stack || error);
        }

        report.stage = "CO471-phase-local-closure-overlap";
        try {
            let selectors471 = [
                ".co471-" + suffix + "-left-color",
                ".co471-" + suffix + "-right-color",
                ".co471-" + suffix + "-left-background",
                ".co471-" + suffix + "-right-background"
            ];
            let colorLeft471 = document.createElement("div");
            let colorRight471 = document.createElement("div");
            let backgroundLeft471 = document.createElement("div");
            let backgroundRight471 = document.createElement("div");
            style471.id = "co471-closure-overlap-" + suffix;
            style471.textContent = [
                ":root { --co471-shared-color-" + suffix + ": 31 63 95; " +
                    "--co471-left-color-" + suffix + ": rgb(var(--co471-shared-color-" + suffix + ")); " +
                    "--co471-right-color-" + suffix + ": rgb(var(--co471-shared-color-" + suffix + ")); " +
                    "--co471-shared-background-" + suffix + ": 70 90 110; " +
                    "--co471-left-background-" + suffix + ": rgb(var(--co471-shared-background-" + suffix + ")); " +
                    "--co471-right-background-" + suffix + ": rgb(var(--co471-shared-background-" + suffix + ")); }",
                selectors471[0] + " { color: var(--co471-left-color-" + suffix + "); }",
                selectors471[1] + " { color: var(--co471-right-color-" + suffix + "); }",
                selectors471[2] + " { background-color: var(--co471-left-background-" + suffix + "); }",
                selectors471[3] + " { background-color: var(--co471-right-background-" + suffix + "); }"
            ].join("\n");
            colorLeft471.className = selectors471[0].slice(1);
            colorRight471.className = selectors471[1].slice(1);
            backgroundLeft471.className = selectors471[2].slice(1);
            backgroundRight471.className = selectors471[3].slice(1);
            fixture471.id = "co471-fixture-" + suffix;
            fixture471.append(colorLeft471, colorRight471, backgroundLeft471, backgroundRight471);
            document.head.append(style471);
            document.body.append(fixture471);
            if(!style471.sheet || style471.sheet.cssRules.length !== 5) {
                throw new Error("CO471 fixture did not create the expected five stylesheet rules.");
            }
            let settled471 = await waitUntilStable(() => {
                let output = getOutputSnapshot(selectors471);
                let rules = selectors471.map(selector => readRule(output, selector));
                if(!rules.every(rule => !!rule) ||
                    !containsAlias(rules[0].color) ||
                    !containsAlias(rules[1].color) ||
                    !containsAlias(rules[2].backgroundColor) ||
                    !containsAlias(rules[3].backgroundColor)) return null;
                let computed = {
                    leftColor: getComputedStyle(colorLeft471).color,
                    rightColor: getComputedStyle(colorRight471).color,
                    leftBackground: getComputedStyle(backgroundLeft471).backgroundColor,
                    rightBackground: getComputedStyle(backgroundRight471).backgroundColor
                };
                if(!Object.values(computed).every(value => typeof value === "string" && value.length > 0)) {
                    return null;
                }
                return {
                    signature: JSON.stringify({
                        rules: rules.map(rule => rule.cssText),
                        computed
                    }),
                    rules,
                    computed
                };
            }, 3000, 220);
            if(!settled471) throw new Error("CO471 overlapping Definition Closure consumers did not settle.");
            report.sections.CO471.output = {
                colorLeft: settled471.rules[0].color,
                colorRight: settled471.rules[1].color,
                backgroundLeft: settled471.rules[2].backgroundColor,
                backgroundRight: settled471.rules[3].backgroundColor
            };
            report.sections.CO471.computed = settled471.computed;
            report.sections.CO471.checks.distinctColorStartsShareComputedDependency =
                normalizeColor(settled471.computed.leftColor) ===
                normalizeColor(settled471.computed.rightColor);
            report.sections.CO471.checks.distinctNonColorStartsShareComputedDependency =
                normalizeColor(settled471.computed.leftBackground) ===
                normalizeColor(settled471.computed.rightBackground);
            report.sections.CO471.checks.allColorAndNonColorUseSitesRemainAliased =
                containsAlias(settled471.rules[0].color) &&
                containsAlias(settled471.rules[1].color) &&
                containsAlias(settled471.rules[2].backgroundColor) &&
                containsAlias(settled471.rules[3].backgroundColor);
            report.sections.CO471.pass =
                Object.values(report.sections.CO471.checks).every(value => value === true);
        } catch(error) {
            report.sections.CO471.error = String(error?.stack || error);
        }

        report.stage = "completed";
        report.pass = report.sections.CO466.pass &&
            report.sections.CO467.pass &&
            report.sections.CO471.pass;
    } catch(error) {
        report.error = String(error?.stack || error);
    }
    return finish();
})();