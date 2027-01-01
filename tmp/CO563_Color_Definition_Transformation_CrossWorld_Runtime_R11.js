// Run in the DevTools Main World Console after the page and LDM have settled.
console.log("[LDM CO563 R11] Color Definition Transformation Diagnostic started.");
(async () => {
    let waitUntil = async (callback, timeout = 3000, label = "wait") => {
        let startedAt = performance.now();
        let deadline = Date.now() + Math.min(timeout, 3000);
        let attempt = 0;
        console.log("[LDM CO563 R11] Wait started.", { label, timeout });
        while(Date.now() <= deadline) {
            let callStartedAt = performance.now();
            let result = callback();
            let callElapsed = performance.now() - callStartedAt;
            attempt++;
            if(attempt === 1 || callElapsed >= 100 || result) {
                console.log("[LDM CO563 R11] Wait poll.", {
                    label,
                    attempt,
                    callElapsed: Number(callElapsed.toFixed(2)),
                    totalElapsed: Number((performance.now() - startedAt).toFixed(2)),
                    matched: !!result
                });
            }
            if(result) {
                console.log("[LDM CO563 R11] Wait completed.", {
                    label,
                    attempt,
                    totalElapsed: Number((performance.now() - startedAt).toFixed(2))
                });
                return result;
            }
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        console.warn("[LDM CO563 R11] Wait timed out.", {
            label,
            attempt,
            totalElapsed: Number((performance.now() - startedAt).toFixed(2))
        });
        return null;
    };
    let requestId = "CO563-COLOR-DEFINITION-DIAG-" + Date.now();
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
    let handshakeReady = await waitUntil(() => mainBuildResponse && contentBuildResponse, 1000, "build-handshake");
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainBuildHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentBuildHandler);
    let actualMainBuildId = mainBuildResponse?.buildId || "(no response)";
    let actualContentBuildId = contentBuildResponse?.buildId || "(no response)";
    let report = {
        test: "CO563 Color and Non-Color Definition-first Cache Runtime Acceptance, Cross-world Runtime and Existing Output Sheet Reuse",
        build: { main: actualMainBuildId, content: actualContentBuildId },
        expectedBuild: {
            main: "LDM-MAIN-20261230-MA36",
            content: "LDM-CONTENT-20270101-CO574"
        },
        stage: "build-handshake",
        pass: false,
        checks: {},
        aliases: {},
        values: {},
        error: null
    };
    if(!handshakeReady ||
        actualMainBuildId !== report.expectedBuild.main ||
        actualContentBuildId !== report.expectedBuild.content) {
        report.error = "Build ID mismatch.";
        report.stage = "failed";
        console.error("[LDM CO563 R11] Build handshake failed.", report);
        alert(
            "[LDM CO563 Non-Color Definition-first] Build ID mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + actualMainBuildId + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + actualContentBuildId + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        return;
    }
    console.log("[LDM CO563 R11] Build handshake passed.", {
        mainBuildId: actualMainBuildId,
        contentBuildId: actualContentBuildId
    });
    if(!document.head || !document.body || !document.adoptedStyleSheets) {
        report.error = "Document fixture host unavailable.";
        report.stage = "failed";
        console.error("[LDM CO563 R11] Fixture host unavailable.", report);
        return;
    }
    let previousProbe = globalThis.__LDM_CO563_NON_COLOR_DEFINITION_FIRST_PROBE__;
    try { previousProbe?.cleanup?.(); } catch(error) {}
    let suffix = Date.now().toString(36);
    let baseProperty = "--co562-base-" + suffix;
    let toneProperty = "--co562-tone-" + suffix;
    let derivedProperty = "--co562-derived-" + suffix;
    let finalProperty = "--co562-final-" + suffix;
    let plainProperty = "--co562-plain-" + suffix;
    let selectorA = ".co562-definition-a-" + suffix;
    let selectorB = ".co562-definition-b-" + suffix;
    let selectorC = ".co562-consumer-" + suffix;
    let styleA = document.createElement("style");
    let styleB = document.createElement("style");
    let styleC = document.createElement("style");
    styleA.setAttribute("data-ldm-co562-probe", "a-" + suffix);
    styleB.setAttribute("data-ldm-co562-probe", "b-" + suffix);
    styleC.setAttribute("data-ldm-co562-probe", "c-" + suffix);
    styleA.textContent = [
        selectorA + " {",
        "  " + baseProperty + ": rgb(29 50 71);",
        "  " + toneProperty + ": color-mix(in srgb, var(" + baseProperty + ") 35%, white);",
        "  " + plainProperty + ": rgb(82 93 104);",
        "}"
    ].join("\n");
    styleB.textContent = [
        selectorB + " {",
        "  " + derivedProperty + ": var(" + toneProperty + ");",
        "  " + finalProperty + ": var(" + derivedProperty + ");",
        "}"
    ].join("\n");
    styleC.textContent = selectorC + " { color: rgb(1 2 3); background-color: rgb(4 5 6); }";
    let targetA = document.createElement("div");
    let targetB = document.createElement("div");
    let targetC = document.createElement("div");
    targetA.className = selectorA.slice(1);
    targetB.className = selectorB.slice(1);
    targetC.className = selectorC.slice(1);
    targetA.textContent = "CO563 Definition-first source A";
    targetB.textContent = "CO563 Definition-first source B";
    targetC.textContent = "CO563 dual-phase consumer";
    let cleanup = () => {
        styleA.remove();
        styleB.remove();
        styleC.remove();
        targetA.remove();
        targetB.remove();
        targetC.remove();
    };
    globalThis.__LDM_CO563_NON_COLOR_DEFINITION_FIRST_PROBE__ = {
        cleanup,
        report,
        selectors: { selectorA, selectorB, selectorC },
        properties: { baseProperty, toneProperty, derivedProperty, finalProperty, plainProperty }
    };
    report.suffix = suffix;
    report.properties = { baseProperty, toneProperty, derivedProperty, finalProperty, plainProperty };
    console.log("[LDM CO563 R11] Fixture preparation started.", {
        readyState: document.readyState,
        adoptedStyleSheetCount: document.adoptedStyleSheets?.length ?? -1
    });
    let runtimeDiagnosticSequence = 0;
    let requestContentRuntimeDiagnostic = async label => {
        let requestId = "CO563-RUNTIME-" + Date.now().toString(36) + "-" + (++runtimeDiagnosticSequence);
        let response = null;
        let handler = event => {
            if(event.target !== window || event.currentTarget !== window ||
                event.bubbles || event.composed || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) response = payload;
            } catch(error) {}
        };
        window.addEventListener("ldm-co563-runtime-diagnostic-response-v1-event", handler);
        window.dispatchEvent(new CustomEvent("ldm-co563-runtime-diagnostic-request-v1-event", {
            detail: JSON.stringify({ requestId }),
            bubbles: false,
            composed: false
        }));
        let result = await waitUntil(() => response, 1000, "content-runtime-" + label);
        window.removeEventListener("ldm-co563-runtime-diagnostic-response-v1-event", handler);
        return result;
    };
    let baselineOutputSheets = new Set(Array.from(document.adoptedStyleSheets || []));
    report.runtimeBeforeFixtures = await requestContentRuntimeDiagnostic("before-fixtures");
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
    let getOutputSheetStates = sheets => sheets.map((sheet, index) => {
        let ruleCount = null;
        let marker = null;
        try {
            let rules = sheet.cssRules;
            ruleCount = rules?.length ?? null;
            marker = rules?.[0]?.selectorText || null;
        } catch(error) {}
        return {
            index,
            disabled: sheet.disabled === true,
            ruleCount,
            marker
        };
    });
    let encodeName = name => Array.from(name, character =>
        character.codePointAt(0).toString(16)
    ).join("-");
    let selectorScanSequence = 0;
    let selectorEntries = (sheets, selector) => {
        let scanId = ++selectorScanSequence;
        let startedAt = performance.now();
        let entries = [];
        let rulesVisited = 0;
        let progressMark = 0;
        if(scanId === 1 || scanId % 10 === 0) {
            console.log("[LDM CO563 R11] Selector scan started.", {
                scanId,
                selector,
                sheetCount: sheets.length
            });
        }
        let visit = rules => {
            for(let rule of Array.from(rules || [])) {
                rulesVisited++;
                if(rulesVisited - progressMark >= 50000) {
                    progressMark = rulesVisited;
                    console.log("[LDM CO563 R11] Selector scan progress.", {
                        scanId,
                        selector,
                        rulesVisited,
                        elapsed: Number((performance.now() - startedAt).toFixed(2))
                    });
                }
                if(rule?.selectorText === selector && rule.style) {
                    let properties = new Map();
                    for(let index = 0; index < rule.style.length; index++) {
                        let name = rule.style.item(index);
                        properties.set(name, rule.style.getPropertyValue(name).trim());
                    }
                    entries.push({ rule, properties });
                }
                if(rule?.cssRules) visit(rule.cssRules);
            }
        };
        for(let index = 0; index < sheets.length; index++) {
            let sheetStartedAt = performance.now();
            try { visit(sheets[index].cssRules); } catch(error) {
                console.warn("[LDM CO563 R11] Selector scan sheet error.", {
                    scanId,
                    selector,
                    sheetIndex: index,
                    error: String(error)
                });
            }
            let sheetElapsed = performance.now() - sheetStartedAt;
            if(sheetElapsed >= 50) {
                console.warn("[LDM CO563 R11] Selector scan slow sheet.", {
                    scanId,
                    selector,
                    sheetIndex: index,
                    sheetElapsed: Number(sheetElapsed.toFixed(2)),
                    rulesVisited
                });
            }
        }
        if(scanId === 1 || scanId % 10 === 0) {
            console.log("[LDM CO563 R11] Selector scan completed.", {
                scanId,
                selector,
                sheetCount: sheets.length,
                rulesVisited,
                entries: entries.length,
                elapsed: Number((performance.now() - startedAt).toFixed(2))
            });
        }
        return entries;
    };
    let findAliasName = (sheets, selector, phase, property) => {
        let prefix = "--ldm-" + phase + "-phase-";
        let tail = "-" + encodeName(property);
        let names = new Set();
        for(let entry of selectorEntries(sheets, selector)) {
            for(let name of entry.properties.keys()) {
                if(name.startsWith(prefix) && name.endsWith(tail)) names.add(name);
            }
        }
        return [...names];
    };
    let findPropertyValue = (sheets, selector, propertyName) => {
        for(let entry of selectorEntries(sheets, selector)) {
            if(entry.properties.has(propertyName)) return entry.properties.get(propertyName);
        }
        return "";
    };
    try {
        document.head.append(styleA, styleB, styleC);
        document.body.append(targetA);
        targetA.append(targetB);
        targetB.append(targetC);
        report.fixtureHierarchy = {
            targetAContainsTargetB: targetA.contains(targetB),
            targetBParentIsTargetA: targetB.parentElement === targetA,
            targetBContainsTargetC: targetB.contains(targetC),
            targetCParentIsTargetB: targetC.parentElement === targetB
        };
        console.log("[LDM CO563 R11] Fixtures appended.", {
            sourceSheetCount: [styleA.sheet, styleB.sheet, styleC.sheet].filter(Boolean).length,
            outputSheetCount: getOutputSheets().length,
            outputSheets: getOutputSheetStates(getOutputSheets()),
            sourceSheets: [styleA, styleB, styleC].map((element, index) => ({
                index,
                connected: element.isConnected,
                sheetAvailable: !!element.sheet,
                disabled: element.sheet?.disabled === true,
                ruleCount: element.sheet?.cssRules?.length ?? null
            })),
            fixtureHierarchy: report.fixtureHierarchy
        });
        report.stage = "definition-only-diagnostic-wait";
        await new Promise(resolve => setTimeout(resolve, 2200));
        report.runtimeAfterDefinitionWait = await requestContentRuntimeDiagnostic("after-definition-wait");
        let definitionOnlyMapping = report.runtimeAfterDefinitionWait?.aliasMappingDiagnostic || {};
        let definitionOnlyCacheStats = definitionOnlyMapping.cacheStats || {};
        console.log("[LDM CO563 R11] Definition-only mapping snapshot JSON.",
            JSON.stringify({
                variableNames: definitionOnlyMapping.variableNames || [],
                colorAliasByName: definitionOnlyMapping.colorAliasByName || [],
                nonColorAliasByName: definitionOnlyMapping.nonColorAliasByName || [],
                definitions: definitionOnlyMapping.definitionRefs || [],
                cacheStats: definitionOnlyCacheStats
            })
        );
        let definitionOnlyColorCacheNames = new Set(
            definitionOnlyCacheStats.definitionAliasCacheEntryNames || []
        );
        report.checks.definitionOnlyColorCacheFixtureChain = [
            baseProperty,
            toneProperty,
            derivedProperty,
            finalProperty
        ].every(name => definitionOnlyColorCacheNames.has(name));
        report.checks.definitionOnlyColorCacheEntryCount =
            Number(definitionOnlyCacheStats.definitionAliasCacheEntryCount) >= 4;
        let outputSheets = getOutputSheets();
        let nonColorToneFound = findAliasName(outputSheets, selectorA, "non-color", toneProperty);
        let nonColorFinalFound = findAliasName(outputSheets, selectorB, "non-color", finalProperty);
        let definitionSheets = nonColorToneFound.length && nonColorFinalFound.length ? outputSheets : null;
        if(!definitionSheets) {
            report.error = "Definition-only Non-Color Alias output was not found in any existing or newly added Output Sheet.";
            report.stage = "failed";
            let colorToneFound = findAliasName(outputSheets, selectorA, "color", toneProperty);
            let colorFinalFound = findAliasName(outputSheets, selectorB, "color", finalProperty);
            report.output = {
                outputSheetCount: outputSheets.length,
                newOutputSheetCount: outputSheets.filter(sheet => !baselineOutputSheets.has(sheet)).length,
                outputSheets: getOutputSheetStates(outputSheets),
                selectorAEntries: selectorEntries(outputSheets, selectorA).map(entry => Object.fromEntries(entry.properties)),
                selectorBEntries: selectorEntries(outputSheets, selectorB).map(entry => Object.fromEntries(entry.properties)),
                aliases: {
                    nonColorTone: nonColorToneFound,
                    nonColorFinal: nonColorFinalFound,
                    colorTone: colorToneFound,
                    colorFinal: colorFinalFound
                },
                sourceSheets: [styleA, styleB, styleC].map((element, index) => ({
                    index,
                    connected: element.isConnected,
                    sheetAvailable: !!element.sheet,
                    disabled: element.sheet?.disabled === true,
                    ruleCount: element.sheet?.cssRules?.length ?? null
                }))
            };
            console.error("[LDM CO563 R11] Definition-only Alias output missing from all Output Sheets.", report);
            console.log("[LDM CO563 R11] Runtime diagnostic JSON.", JSON.stringify(report));
            return;
        }
        report.stage = "definition-only-output-found";
        console.log("[LDM CO563 R11] Definition-only wait continuation.", {
            outputSheetCount: definitionSheets.length,
            newOutputSheetCount: definitionSheets.filter(sheet => !baselineOutputSheets.has(sheet)).length
        });
        outputSheets = getOutputSheets();
        console.log("[LDM CO563 R11] Output sheets collected.", {
            outputSheetCount: outputSheets.length
        });
        let nonColorBase = findAliasName(outputSheets, selectorA, "non-color", baseProperty)[0] || null;
        let nonColorTone = findAliasName(outputSheets, selectorA, "non-color", toneProperty)[0] || null;
        let nonColorDerived = findAliasName(outputSheets, selectorB, "non-color", derivedProperty)[0] || null;
        let nonColorFinal = findAliasName(outputSheets, selectorB, "non-color", finalProperty)[0] || null;
        let nonColorPlain = findAliasName(outputSheets, selectorA, "non-color", plainProperty);
        let colorBaseBeforeUseSite = findAliasName(outputSheets, selectorA, "color", baseProperty)[0] || null;
        let colorToneBeforeUseSite = findAliasName(outputSheets, selectorA, "color", toneProperty)[0] || null;
        let colorDerivedBeforeUseSite = findAliasName(outputSheets, selectorB, "color", derivedProperty)[0] || null;
        let colorFinalBeforeUseSite = findAliasName(outputSheets, selectorB, "color", finalProperty)[0] || null;
        let colorPlainBeforeUseSite = findAliasName(outputSheets, selectorA, "color", plainProperty);
        let colorToneAliasValue = colorToneBeforeUseSite
            ? findPropertyValue(outputSheets, selectorA, colorToneBeforeUseSite)
            : "";
        let colorDerivedAliasValue = colorDerivedBeforeUseSite
            ? findPropertyValue(outputSheets, selectorB, colorDerivedBeforeUseSite)
            : "";
        let colorFinalAliasValueBeforeUseSite = colorFinalBeforeUseSite
            ? findPropertyValue(outputSheets, selectorB, colorFinalBeforeUseSite)
            : "";
        let toneAliasValue = nonColorTone ? findPropertyValue(outputSheets, selectorA, nonColorTone) : "";
        let derivedAliasValue = nonColorDerived ? findPropertyValue(outputSheets, selectorB, nonColorDerived) : "";
        let finalAliasValue = nonColorFinal ? findPropertyValue(outputSheets, selectorB, nonColorFinal) : "";
        console.log("[LDM CO563 R11] Alias source values collected.", {
            hasBase: !!nonColorBase,
            hasTone: !!nonColorTone,
            hasDerived: !!nonColorDerived,
            hasFinal: !!nonColorFinal,
            unrelatedPlainCount: nonColorPlain.length
        });
        console.log("[LDM CO563 R11] Computed alias resolution started.");
        let baseComputedAliasValue = nonColorBase ? getComputedStyle(targetA).getPropertyValue(nonColorBase).trim() : "";
        let finalComputedAliasValue = nonColorFinal ? getComputedStyle(targetB).getPropertyValue(nonColorFinal).trim() : "";
        let colorBaseComputedAliasValue = colorBaseBeforeUseSite
            ? getComputedStyle(targetA).getPropertyValue(colorBaseBeforeUseSite).trim()
            : "";
        let colorFinalComputedAliasValue = colorFinalBeforeUseSite
            ? getComputedStyle(targetB).getPropertyValue(colorFinalBeforeUseSite).trim()
            : "";
        console.log("[LDM CO563 R11] Computed alias resolution completed.", {
            baseComputedAliasValue,
            finalComputedAliasValue,
            colorBaseComputedAliasValue,
            colorFinalComputedAliasValue,
            targetAContainsTargetB: targetA.contains(targetB),
            targetBParentIsTargetA: targetB.parentElement === targetA
        });
        report.aliases.definitionOnly = {
            color: {
                base: colorBaseBeforeUseSite,
                tone: colorToneBeforeUseSite,
                derived: colorDerivedBeforeUseSite,
                final: colorFinalBeforeUseSite,
                plain: colorPlainBeforeUseSite
            },
            nonColor: { base: nonColorBase, tone: nonColorTone, derived: nonColorDerived, final: nonColorFinal, plain: nonColorPlain }
        };
        report.values.definitionOnly = {
            colorToneAliasValue,
            colorDerivedAliasValue,
            colorFinalAliasValue: colorFinalAliasValueBeforeUseSite,
            toneAliasValue,
            derivedAliasValue,
            finalAliasValue,
            colorBaseComputedAliasValue,
            colorFinalComputedAliasValue,
            baseComputedAliasValue,
            finalComputedAliasValue
        };
        report.checks.definitionOnlyColorAliasBeforeUseSite =
            !!colorToneBeforeUseSite && !!colorFinalBeforeUseSite;
        report.checks.colorPhaseUpstreamDependencyAliasIncluded = !!colorBaseBeforeUseSite;
        report.checks.colorPhaseReverseDependencyChainAliasesIncluded =
            !!colorDerivedBeforeUseSite && !!colorFinalBeforeUseSite;
        report.checks.colorPhaseFunctionAliasReferencesUpstreamAlias =
            !!colorBaseBeforeUseSite &&
            colorToneAliasValue.includes("var(" + colorBaseBeforeUseSite + ")");
        report.checks.colorPhaseDependentAliasReferencesPreviousAlias =
            !!colorToneBeforeUseSite && !!colorDerivedBeforeUseSite && !!colorFinalBeforeUseSite &&
            colorDerivedAliasValue.includes("var(" + colorToneBeforeUseSite + ")") &&
            colorFinalAliasValueBeforeUseSite.includes("var(" + colorDerivedBeforeUseSite + ")");
        report.checks.colorPhaseDefinitionOnlyAliasValuesResolve =
            !!colorBaseComputedAliasValue && !!colorFinalComputedAliasValue;
        report.checks.colorPlainDefinitionRemainsInColorPhase = colorPlainBeforeUseSite.length > 0;
        report.checks.definitionOnlyNonColorAliasBeforeUseSite = !!nonColorTone && !!nonColorFinal;
        report.checks.upstreamDependencyAliasIncluded = !!nonColorBase;
        report.checks.reverseDependencyChainAliasesIncluded = !!nonColorDerived && !!nonColorFinal;
        report.checks.colorFunctionAliasReferencesUpstreamAlias =
            !!nonColorBase && toneAliasValue.includes("var(" + nonColorBase + ")");
        report.checks.dependentAliasReferencesPreviousAlias =
            !!nonColorTone && !!nonColorDerived && !!nonColorFinal &&
            derivedAliasValue.includes("var(" + nonColorTone + ")") &&
            finalAliasValue.includes("var(" + nonColorDerived + ")");
        report.checks.originalDefinitionsRemain =
            findPropertyValue(outputSheets, selectorA, toneProperty) !== "" &&
            findPropertyValue(outputSheets, selectorB, derivedProperty) !== "" &&
            findPropertyValue(outputSheets, selectorB, finalProperty) !== "";
        report.checks.unrelatedPlainDefinitionExcludedFromNonColor =
            nonColorPlain.length === 0;
        report.checks.definitionOnlyAliasValuesResolve =
            !!baseComputedAliasValue && !!finalComputedAliasValue;
        if(!Object.values(report.checks).every(Boolean)) {
            report.stage = "failed";
            report.error = "One or more definition-only assertions failed.";
            console.error("[LDM CO563 R11] Definition-only assertions failed.", report);
            return;
        }
        let definitionOutputSheetA = outputSheets.find(sheet => selectorEntries([sheet], selectorA).length) || null;
        let definitionOutputSheetB = outputSheets.find(sheet => selectorEntries([sheet], selectorB).length) || null;
        let consumerOutputSheetBefore = outputSheets.find(sheet => selectorEntries([sheet], selectorC).length) || null;
        let definitionOutputValuesBefore = {
            colorToneAliasValue,
            colorDerivedAliasValue,
            colorFinalAliasValue: colorFinalAliasValueBeforeUseSite,
            toneAliasValue,
            derivedAliasValue,
            finalAliasValue
        };
        let consumerSourceRule = Array.from(styleC.sheet?.cssRules || [])
            .find(rule => rule?.selectorText === selectorC && rule.style) || null;
        let sourceRuleCountBefore = styleC.sheet?.cssRules?.length ?? -1;
        if(!consumerSourceRule) {
            report.stage = "failed";
            report.error = "Existing consumer CSSStyleRule was unavailable.";
            console.error("[LDM CO563 R11] Consumer mutation fixture unavailable.", report);
            return;
        }
        consumerSourceRule.style.setProperty("color", "var(" + finalProperty + ")");
        consumerSourceRule.style.setProperty("background-color", "var(" + finalProperty + ")");
        report.sourceMutation = {
            method: "existing CSSStyleRule.style.setProperty",
            sourceRuleCountBefore,
            sourceRuleCountAfter: styleC.sheet?.cssRules?.length ?? -1
        };
        report.stage = "use-site-only-cache-refresh-wait";
        console.log("[LDM CO563 R11] Definition-only assertions passed.", {
            definitionOutputSheetCount: definitionSheets.length,
            checks: report.checks
        });
        console.log("[LDM CO563 R11] Consumer mutation complete; allowing output refresh to settle.");
        await new Promise(resolve => setTimeout(resolve, 600));
        let diagnosticOutputSheets = getOutputSheets();
        let diagnosticEntries = selectorEntries(diagnosticOutputSheets, selectorC);
        let inspectEntries = (selector, sheets = diagnosticOutputSheets) =>
            selectorEntries(sheets, selector).map(entry => ({
                selector,
                declarations: Object.fromEntries(entry.properties),
                ruleText: entry.rule.cssText
            }));
        let inspectAliases = (selector, phase, property) => ({
            selector,
            phase,
            names: findAliasName(diagnosticOutputSheets, selector, phase, property)
        });
        let consumerDeclarations = inspectEntries(selectorC);
        let referencedAliasNames = new Set();
        for(let entry of consumerDeclarations) {
            for(let value of Object.values(entry.declarations)) {
                let pattern = /var\(\s*(--ldm-(?:color|non-color)-phase-[^,\s)]+)/g;
                let match;
                while((match = pattern.exec(value))) referencedAliasNames.add(match[1]);
            }
        }
        let aliasDefinitions = [];
        let propertyRegistrations = [];
        let scanAllRules = (rules, sheetIndex, path = []) => {
            for(let index = 0; index < (rules?.length || 0); index++) {
                let rule = rules[index];
                let rulePath = [...path, index];
                if(rule?.style) {
                    for(let declarationIndex = 0; declarationIndex < rule.style.length; declarationIndex++) {
                        let name = rule.style.item(declarationIndex);
                        if(referencedAliasNames.has(name)) {
                            aliasDefinitions.push({
                                sheetIndex,
                                rulePath,
                                selector: rule.selectorText || null,
                                property: name,
                                value: rule.style.getPropertyValue(name).trim(),
                                ruleText: rule.cssText
                            });
                        }
                    }
                }
                if(typeof rule?.name === "string" && referencedAliasNames.has(rule.name)) {
                    propertyRegistrations.push({
                        sheetIndex,
                        rulePath,
                        name: rule.name,
                        syntax: rule.syntax ?? null,
                        inherits: rule.inherits ?? null,
                        initialValue: rule.initialValue ?? null,
                        ruleText: rule.cssText
                    });
                }
                if(rule?.cssRules) scanAllRules(rule.cssRules, sheetIndex, rulePath);
            }
        };
        for(let sheetIndex = 0; sheetIndex < diagnosticOutputSheets.length; sheetIndex++) {
            try { scanAllRules(diagnosticOutputSheets[sheetIndex].cssRules, sheetIndex); } catch(error) {
                console.warn("[LDM CO563 R11] Full alias scan failed for sheet.", {
                    sheetIndex,
                    error: String(error)
                });
            }
        }
        let diagnosticSnapshot = {
            outputSheetCount: diagnosticOutputSheets.length,
            sourceRuleCountBefore,
            sourceRuleCountAfter: styleC.sheet?.cssRules?.length ?? -1,
            fixtureHierarchy: report.fixtureHierarchy,
            definitionEntries: {
                A: inspectEntries(selectorA),
                B: inspectEntries(selectorB)
            },
            consumerEntries: consumerDeclarations,
            referencedAliasNames: [...referencedAliasNames],
            aliasDefinitions,
            propertyRegistrations,
            computed: {
                targetA: getComputedStyle(targetA).getPropertyValue(nonColorBase || "").trim(),
                targetBFinalAlias: getComputedStyle(targetB).getPropertyValue(nonColorFinal || "").trim(),
                targetCColor: getComputedStyle(targetC).color,
                targetCBackgroundColor: getComputedStyle(targetC).backgroundColor,
                referencedAliasValuesOnTargetC: Object.fromEntries(
                    [...referencedAliasNames].map(name => [
                        name,
                        getComputedStyle(targetC).getPropertyValue(name).trim()
                    ])
                )
            }
        };
        report.diagnostic = diagnosticSnapshot;
        report.runtimeAfterConsumerMutation = await requestContentRuntimeDiagnostic("after-consumer-mutation");
        let consumerMapping = report.runtimeAfterConsumerMutation?.aliasMappingDiagnostic || null;
        let cacheStats = consumerMapping?.cacheStats || {};
        let findPhaseAlias = entries =>
            entries?.find(([name]) => name === finalProperty)?.[1] || null;
        let colorFinal = findPhaseAlias(consumerMapping?.colorAliasByName);
        let nonColorFinalAfterConsumer = findPhaseAlias(consumerMapping?.nonColorAliasByName);
        let consumerColorValue = consumerDeclarations.find(entry =>
            Object.prototype.hasOwnProperty.call(entry.declarations, "color")
        )?.declarations.color || "";
        let consumerBackgroundValue = consumerDeclarations.find(entry =>
            Object.prototype.hasOwnProperty.call(entry.declarations, "background-color")
        )?.declarations["background-color"] || "";
        let aliasDefinitionNames = new Set(aliasDefinitions.map(entry => entry.property));
        let colorFinalAliasValue = colorFinal
            ? diagnosticSnapshot.computed.referencedAliasValuesOnTargetC[colorFinal] || ""
            : "";
        let nonColorFinalAliasValue = nonColorFinalAfterConsumer
            ? diagnosticSnapshot.computed.referencedAliasValuesOnTargetC[nonColorFinalAfterConsumer] || ""
            : "";
        let colorComputed = diagnosticSnapshot.computed.targetCColor;
        let backgroundComputed = diagnosticSnapshot.computed.targetCBackgroundColor;
        let outputSheetsAfterMutation = getOutputSheets();
        let definitionOutputSheetAAfter = outputSheetsAfterMutation.find(sheet =>
            selectorEntries([sheet], selectorA).length
        ) || null;
        let definitionOutputSheetBAfter = outputSheetsAfterMutation.find(sheet =>
            selectorEntries([sheet], selectorB).length
        ) || null;
        let consumerOutputSheetAfter = outputSheetsAfterMutation.find(sheet =>
            selectorEntries([sheet], selectorC).length
        ) || null;
        let definitionOutputValuesAfter = {
            colorToneAliasValue: colorToneBeforeUseSite
                ? findPropertyValue(outputSheetsAfterMutation, selectorA, colorToneBeforeUseSite)
                : "",
            colorDerivedAliasValue: colorDerivedBeforeUseSite
                ? findPropertyValue(outputSheetsAfterMutation, selectorB, colorDerivedBeforeUseSite)
                : "",
            colorFinalAliasValue: colorFinalBeforeUseSite
                ? findPropertyValue(outputSheetsAfterMutation, selectorB, colorFinalBeforeUseSite)
                : "",
            toneAliasValue: nonColorTone ? findPropertyValue(outputSheetsAfterMutation, selectorA, nonColorTone) : "",
            derivedAliasValue: nonColorDerived ? findPropertyValue(outputSheetsAfterMutation, selectorB, nonColorDerived) : "",
            finalAliasValue: nonColorFinalAfterConsumer
                ? findPropertyValue(outputSheetsAfterMutation, selectorB, nonColorFinalAfterConsumer)
                : ""
        };
        let colorCacheHitNames = new Set(cacheStats.definitionAliasCacheHitNames || []);
        let colorCacheMissNames = new Set(cacheStats.definitionAliasCacheMissNames || []);
        let expectedColorCacheNames = [
            baseProperty,
            toneProperty,
            derivedProperty,
            finalProperty
        ];
        let nonColorCacheHitNames = new Set(cacheStats.nonColorDefinitionAliasCacheHitNames || []);
        let expectedNonColorCacheNames = [
            baseProperty,
            toneProperty,
            derivedProperty,
            finalProperty
        ];
        let runtimeRoot = report.runtimeAfterConsumerMutation?.root || {};
        report.aliases.afterConsumer = {
            colorFinal,
            nonColorFinal: nonColorFinalAfterConsumer
        };
        report.values.afterConsumer = {
            colorComputed,
            backgroundComputed,
            colorFinalAliasValue,
            nonColorFinalAliasValue
        };
        report.values.definitionOutputValuesAfterMutation = definitionOutputValuesAfter;
        report.cacheDiagnostics = cacheStats;
        report.checks.sameVariableHasDistinctPhaseAliases =
            !!colorFinal && !!nonColorFinalAfterConsumer && colorFinal !== nonColorFinalAfterConsumer;
        report.checks.colorUseSiteUsesColorPhaseAlias =
            !!colorFinal && consumerColorValue.includes("var(" + colorFinal + ")");
        report.checks.nonColorUseSiteUsesNonColorPhaseAlias =
            !!nonColorFinalAfterConsumer &&
            consumerBackgroundValue.includes("var(" + nonColorFinalAfterConsumer + ")");
        report.checks.colorFinalAliasDefinitionExists =
            !!colorFinal && aliasDefinitionNames.has(colorFinal);
        report.checks.nonColorFinalAliasDefinitionExists =
            !!nonColorFinalAfterConsumer && aliasDefinitionNames.has(nonColorFinalAfterConsumer);
        report.checks.colorFinalAliasValueResolves = !!colorFinalAliasValue;
        report.checks.nonColorFinalAliasValueResolves = !!nonColorFinalAliasValue;
        report.checks.colorComputedValueUpdated =
            !!colorComputed && colorComputed !== "rgb(1, 2, 3)";
        report.checks.backgroundComputedValueUpdated =
            !!backgroundComputed && backgroundComputed !== "rgb(4, 5, 6)";
        report.checks.sourceRuleCountUnchanged =
            report.sourceMutation.sourceRuleCountBefore === report.sourceMutation.sourceRuleCountAfter;
        report.checks.definitionOutputSheetsNotRebuilt =
            !!definitionOutputSheetA && !!definitionOutputSheetB &&
            definitionOutputSheetAAfter === definitionOutputSheetA &&
            definitionOutputSheetBAfter === definitionOutputSheetB;
        report.checks.consumerOutputSheetUpdatedInPlace = consumerOutputSheetBefore
            ? consumerOutputSheetAfter === consumerOutputSheetBefore
            : !!consumerOutputSheetAfter;
        report.checks.cachedDefinitionAliasValuesRemainStable =
            Object.entries(definitionOutputValuesBefore).every(([key, value]) =>
                value === definitionOutputValuesAfter[key]
            );
        report.checks.documentMappingCurrent =
            Number.isFinite(runtimeRoot.documentSnapshotRevision) &&
            runtimeRoot.documentSnapshotRevision === runtimeRoot.mappedRevision;
        report.checks.outputSheetsComplete =
            runtimeRoot.outputBuildStatus === "built" &&
            runtimeRoot.missingOutputSheetIDs?.length === 0 &&
            runtimeRoot.sourceSheetIDsPendingAfterBuild?.length === 0;
        report.checks.definitionAliasCacheStatsAvailable =
            !!consumerMapping && !!consumerMapping.cacheStats;
        report.checks.colorDefinitionAliasCacheReused =
            cacheStats.definitionAliasCacheReused === true;
        report.checks.colorDefinitionAliasCacheReady =
            Number(cacheStats.definitionAliasCacheEntryCount) >= 4 &&
            Number(cacheStats.cachedDefinitionValueCount) >= 4;
        report.checks.colorDefinitionAliasCacheUseSiteHit =
            Number(cacheStats.definitionAliasCacheUseSiteCount) > 0 &&
            Number(cacheStats.definitionAliasCacheNameHitCount) >= 4;
        report.checks.colorDefinitionAliasCacheHitFixtureChain =
            expectedColorCacheNames.every(name => colorCacheHitNames.has(name));
        report.checks.colorDefinitionAliasCacheNoFixtureMiss =
            expectedColorCacheNames.every(name => !colorCacheMissNames.has(name));
        report.checks.colorCachedDefinitionValuesReused =
            Number(cacheStats.cachedDefinitionValueCount) >= 4;
        report.checks.nonColorDefinitionAliasCacheReused =
            cacheStats.nonColorDefinitionAliasCacheReused === true;
        report.checks.nonColorDefinitionAliasCacheReady =
            cacheStats.nonColorDefinitionAliasCacheReady === true &&
            Number(cacheStats.nonColorDefinitionAliasCacheValueCount) >= 4;
        report.checks.nonColorDefinitionAliasCacheUseSiteHit =
            Number(cacheStats.nonColorDefinitionAliasCacheUseSiteCount) > 0 &&
            Number(cacheStats.nonColorDefinitionAliasCacheNameHitCount) > 0;
        report.checks.nonColorDefinitionAliasCacheHitFixtureChain =
            expectedNonColorCacheNames.every(name => nonColorCacheHitNames.has(name));
        report.checks.nonColorCachedDefinitionValuesReused =
            Number(cacheStats.nonColorCachedDefinitionValueCount) >= 4;
        report.pass = Object.values(report.checks).every(Boolean);
        report.stage = report.pass ? "completed" : "failed";
        report.error = report.pass
            ? null
            : "One or more consumer, output synchronization, or definition cache assertions failed.";
        console.log("[LDM CO563 R11] Consumer and cache assertions.", {
            pass: report.pass,
            checks: report.checks,
            cacheStats
        });
        console.log("[LDM CO563 R11] Final report.", report);
        console.log("[LDM CO563 R11] Final report JSON.", JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        report.stack = error?.stack || null;
        console.error("[LDM CO563 R11] Probe exception.", report);
        console.log("[LDM CO563 R11] Final report JSON.", JSON.stringify(report));
    }
})();