// Run in the DevTools Main World Console after the page and LDM have settled.
console.log("[LDM CO554 R5] Probe started.");
(async () => {
    let waitUntil = async (callback, timeout = 3000) => {
        let deadline = Date.now() + Math.min(timeout, 3000);
        while(Date.now() <= deadline) {
            let result = callback();
            if(result) return result;
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let requestId = "CO554-ALIAS-REDESIGN-" + Date.now();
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
    console.log("[LDM CO554 R5] Build ID queries dispatched.", { requestId });
    let handshakeReady = await waitUntil(() => mainBuildResponse && contentBuildResponse, 1000);
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainBuildHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentBuildHandler);
    let actualMainBuildId = mainBuildResponse?.buildId || "(no response)";
    let actualContentBuildId = contentBuildResponse?.buildId || "(no response)";
    console.log("[LDM CO554 R5] Build handshake response.", {
        handshakeReady,
        main: actualMainBuildId,
        content: actualContentBuildId
    });
    let report = {
        test: "CO554 Alias Redesign: Explicit Color Definition Fast Path and Deterministic Names",
        build: {
            main: actualMainBuildId,
            content: actualContentBuildId
        },
        expectedBuild: {
            main: "LDM-MAIN-20261230-MA36",
            content: "LDM-CONTENT-20270101-CO554"
        },
        stage: "build-handshake",
        pass: false,
        checks: {},
        aliases: {},
        computed: {},
        error: null
    };
    if(!handshakeReady ||
        actualMainBuildId !== report.expectedBuild.main ||
        actualContentBuildId !== report.expectedBuild.content) {
        report.error = "Build ID mismatch.";
        report.stage = "failed";
        console.error("[LDM CO554 R5] Probe failed.", report);
        alert(
            "[LDM CO554 Alias Redesign] Build ID mismatch.\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + actualMainBuildId + "\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + actualContentBuildId + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        return;
    }
    let adoptedStyleSheetsAvailable = false;
    try {
        adoptedStyleSheetsAvailable = !!document.adoptedStyleSheets &&
            typeof document.adoptedStyleSheets[Symbol.iterator] === "function";
    } catch(error) {}
    if(!document.head || !document.body || !adoptedStyleSheetsAvailable) {
        report.error = "Document fixture host or adoptedStyleSheets unavailable.";
        report.stage = "failed";
        console.error("[LDM CO554 R5] Fixture host unavailable.", report);
        return;
    }
    console.log("[LDM CO554 R5] Document fixture host ready.");
    let previousProbe = globalThis.__LDM_CO554_ALIAS_REDESIGN_PROBE__;
    try { previousProbe?.cleanup?.(); } catch(error) {}
    let suffix = Date.now().toString(36);
    let sharedProperty = "--co554-shared-color-" + suffix;
    let nonColorProperty = "--co554-noncolor-color-" + suffix;
    let plainProperty = "--co554-plain-value-" + suffix;
    let derivedProperty = "--co554-derived-value-" + suffix;
    let registeredProperty = "--co554-registered-color-" + suffix;
    let keyframeProperty = "--co554-keyframe-color-" + suffix;
    let inlineProperty = "--co554-inline-color-" + suffix;
    let selectorA = ".co554-alias-a-" + suffix;
    let selectorB = ".co554-alias-b-" + suffix;
    let selectorNonColor = ".co554-alias-noncolor-" + suffix;
    let selectorNegative = ".co554-alias-negative-" + suffix;
    let selectorRegistered = ".co554-alias-registered-" + suffix;
    report.suffix = suffix;
    report.properties = {
        sharedProperty,
        nonColorProperty,
        plainProperty,
        derivedProperty,
        registeredProperty,
        keyframeProperty,
        inlineProperty
    };
    let baselineAdoptedStyleSheetObjects = new Set(Array.from(document.adoptedStyleSheets || []));
    let styleA = document.createElement("style");
    let styleB = document.createElement("style");
    styleA.setAttribute("data-ldm-co554-alias-probe", "a-" + suffix);
    styleB.setAttribute("data-ldm-co554-alias-probe", "b-" + suffix);
    styleA.textContent = [
        "@property " + registeredProperty + " { syntax: \"<color>\"; inherits: true; initial-value: rgb(12 34 56); }",
        selectorA + " { " + sharedProperty + ": rgb(29 50 71); }",
        selectorNonColor + " { " + nonColorProperty + ": rgb(41 62 83); color: var(" + nonColorProperty + "); background-color: color-mix(in srgb, var(" + nonColorProperty + "), white); }",
        selectorNegative + " { " + plainProperty + ": 17px; " + derivedProperty + ": var(" + sharedProperty + "); color: rgb(17 28 39); }",
        selectorRegistered + " { " + registeredProperty + ": rgb(53 74 95); }",
        "@keyframes co554-keyframe-" + suffix + " { from { " + keyframeProperty + ": rgb(65 86 107); } to { " + keyframeProperty + ": rgb(76 97 118); } }"
    ].join("\n");
    styleB.textContent = selectorB + " { " + sharedProperty + ": rgb(88 99 110); }";
    let targetA = document.createElement("div");
    let targetB = document.createElement("div");
    let targetNonColor = document.createElement("div");
    let targetNegative = document.createElement("div");
    let targetRegistered = document.createElement("div");
    let targetInline = document.createElement("div");
    targetA.className = selectorA.slice(1);
    targetB.className = selectorB.slice(1);
    targetNonColor.className = selectorNonColor.slice(1);
    targetNegative.className = selectorNegative.slice(1);
    targetRegistered.className = selectorRegistered.slice(1);
    targetInline.style.setProperty(inlineProperty, "rgb(100 121 142)");
    targetA.textContent = "CO554 explicit color definition A";
    targetB.textContent = "CO554 explicit color definition B";
    targetNonColor.textContent = "CO554 Non-Color use-site";
    targetNegative.textContent = "CO554 negative cases";
    targetRegistered.textContent = "CO554 CSS @property registration";
    targetInline.textContent = "CO554 inline definition";
    let cleanup = () => {
        styleA.remove();
        styleB.remove();
        targetA.remove();
        targetB.remove();
        targetNonColor.remove();
        targetNegative.remove();
        targetRegistered.remove();
        targetInline.remove();
    };
    globalThis.__LDM_CO554_ALIAS_REDESIGN_PROBE__ = { cleanup, report };
    try {
        document.head.append(styleA, styleB);
        document.body.append(
            targetA,
            targetB,
            targetNonColor,
            targetNegative,
            targetRegistered,
            targetInline
        );
        console.log("[LDM CO554 R5] Fixtures inserted; waiting for new Output Sheets.", {
            suffix,
            baselineAdoptedStyleSheetCount: baselineAdoptedStyleSheetObjects.size
        });
        let encodeName = name => Array.from(name, character =>
            character.codePointAt(0).toString(16)
        ).join("-");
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
        let addedOutputSheets = await waitUntil(() => {
            let added = getOutputSheets().filter(sheet => !baselineAdoptedStyleSheetObjects.has(sheet));
            return added.length >= 2 ? added : null;
        }, 3000);
        if(!addedOutputSheets || addedOutputSheets.length < 2) {
            report.stage = "failed";
            report.error = "Timed out waiting for the two Fixture Output Sheets.";
            report.outputDiagnostics = {
                baselineAdoptedStyleSheetCount: baselineAdoptedStyleSheetObjects.size,
                currentAdoptedStyleSheetCount: Array.from(document.adoptedStyleSheets || []).length,
                currentOutputSheetCount: getOutputSheets().length,
                addedOutputSheetCount: getOutputSheets().filter(sheet => !baselineAdoptedStyleSheetObjects.has(sheet)).length
            };
            console.error("[LDM CO554 R5] Output Sheet wait failed.", report);
            return;
        }
        console.log("[LDM CO554 R5] New Output Sheets detected.", {
            addedOutputSheetCount: addedOutputSheets.length,
            currentOutputSheetCount: getOutputSheets().length
        });
        let selectors = new Set([selectorA, selectorB, selectorNonColor, selectorNegative, selectorRegistered]);
        let outputScan = {
            entriesBySelector: new Map([...selectors].map(selector => [selector, []])),
            negativeKeyframeAliases: [],
            aliasPropertyNames: new Set(),
            keyframeFrameCount: 0,
            visitedRuleCount: 0,
            scannedSheetCount: 0,
            sheetRuleCounts: []
        };
        let visitOutputRules = rules => {
            for(let rule of Array.from(rules || [])) {
                outputScan.visitedRuleCount++;
                let selectorText = rule?.selectorText || "";
                if(rule?.style) {
                    for(let index = 0; index < rule.style.length; index++) {
                        let name = rule.style.item(index);
                        if(name.startsWith("--ldm-color-phase-") || name.startsWith("--ldm-non-color-phase-")) {
                            outputScan.aliasPropertyNames.add(name);
                        }
                    }
                }
                if(selectors.has(selectorText) && rule.style) {
                    let properties = new Map();
                    for(let index = 0; index < rule.style.length; index++) {
                        let name = rule.style.item(index);
                        properties.set(name, rule.style.getPropertyValue(name));
                    }
                    outputScan.entriesBySelector.get(selectorText).push({ rule, properties });
                }
                if(/^(?:from|to|[0-9.]+%)$/i.test(selectorText) && rule.style) {
                    outputScan.keyframeFrameCount++;
                    let keyframeTail = "-" + encodeName(keyframeProperty);
                    for(let index = 0; index < rule.style.length; index++) {
                        let name = rule.style.item(index);
                        if(name.startsWith("--ldm-color-phase-") && name.endsWith(keyframeTail)) {
                            outputScan.negativeKeyframeAliases.push(name);
                        }
                    }
                }
                if(rule?.cssRules) visitOutputRules(rule.cssRules);
            }
        };
        for(let sheet of addedOutputSheets) {
            try {
                let rules = sheet.cssRules;
                outputScan.scannedSheetCount++;
                outputScan.sheetRuleCounts.push(rules?.length || 0);
                visitOutputRules(rules);
            } catch(error) {
                outputScan.sheetRuleCounts.push("read-error:" + String(error));
            }
        }
        let findAliasNames = (selector, phasePrefix, propertyName) => {
            let tail = "-" + encodeName(propertyName);
            let names = new Set();
            for(let entry of outputScan.entriesBySelector.get(selector) || []) {
                for(let name of entry.properties.keys()) {
                    if(name.startsWith(phasePrefix) && name.endsWith(tail)) names.add(name);
                }
            }
            return [...names];
        };
        let findPropertyRule = aliasName => {
            let found = [];
            for(let sheet of addedOutputSheets) {
                try {
                    for(let rule of Array.from(sheet.cssRules || [])) {
                        if(rule?.name === aliasName &&
                            typeof rule.syntax === "string" &&
                            typeof rule.inherits === "boolean") found.push(rule);
                    }
                } catch(error) {}
            }
            return found;
        };
        let colorA = findAliasNames(selectorA, "--ldm-color-phase-", sharedProperty);
        let colorB = findAliasNames(selectorB, "--ldm-color-phase-", sharedProperty);
        let colorNonColor = findAliasNames(selectorNonColor, "--ldm-color-phase-", nonColorProperty);
        let nonColor = findAliasNames(selectorNonColor, "--ldm-non-color-phase-", nonColorProperty);
        let inlineAlias = null;
        for(let index = 0; index < targetInline.style.length; index++) {
            let name = targetInline.style.item(index);
            if(name.startsWith("--ldm-color-phase-") && name.endsWith("-" + encodeName(inlineProperty))) {
                inlineAlias = name;
                break;
            }
        }
        let inlineValue = inlineAlias
            ? getComputedStyle(targetInline).getPropertyValue(inlineAlias).trim()
            : "";
        let sample = { colorA, colorB, colorNonColor, nonColor, inlineAlias, inlineValue };
        console.log("[LDM CO554 R5] Targeted Output CSSOM scan complete.", {
            scannedSheetCount: outputScan.scannedSheetCount,
            sheetRuleCounts: outputScan.sheetRuleCounts,
            visitedRuleCount: outputScan.visitedRuleCount,
            selectorEntryCounts: Object.fromEntries([...outputScan.entriesBySelector].map(([selector, entries]) => [selector, entries.length])),
            aliases: sample
        });
        console.log("[LDM CO554 R5] Alias names resolved.", {sample});
        let colorAliasA = sample.colorA[0] || null;
        let colorAliasB = sample.colorB[0] || null;
        let colorAliasNonColor = sample.colorNonColor[0] || null;
        let nonColorAlias = sample.nonColor[0] || null;
        console.log("[LDM CO554 R5] Computed-style reads starting.");
        let computedA = getComputedStyle(targetA);
        console.log("[LDM CO554 R5] Computed-style A read.");
        let computedB = getComputedStyle(targetB);
        console.log("[LDM CO554 R5] Computed-style B read.");
        let computedNonColor = getComputedStyle(targetNonColor);
        console.log("[LDM CO554 R5] Computed-style Non-Color target read.");
        let computedRegistered = getComputedStyle(targetRegistered);
        console.log("[LDM CO554 R5] Computed-style Registration target read.");
        let registeredAlias = findAliasNames(selectorRegistered, "--ldm-color-phase-", registeredProperty)[0] || null;
        console.log("[LDM CO554 R5] Registration Alias resolved.", {registeredAlias});
        let propertyRules = registeredAlias ? findPropertyRule(registeredAlias) : [];
        console.log("[LDM CO554 R5] Registration Output Rules inspected.", {propertyRuleCount: propertyRules.length});
        let negativePlainTail = "-" + encodeName(plainProperty);
        let negativeDerivedTail = "-" + encodeName(derivedProperty);
        let negativeKeyframeTail = "-" + encodeName(keyframeProperty);
        let negativePlain = [...outputScan.aliasPropertyNames].filter(name => name.endsWith(negativePlainTail));
        let negativeDerived = [...outputScan.aliasPropertyNames].filter(name => name.endsWith(negativeDerivedTail));
        let negativeKeyframe = [...outputScan.aliasPropertyNames].filter(name => name.endsWith(negativeKeyframeTail));
        let nonColorAliasComputed = nonColorAlias ? computedNonColor.getPropertyValue(nonColorAlias).trim() : "";
        let colorConsumerComputed = computedNonColor.color;
        let nonColorBackgroundComputed = computedNonColor.backgroundColor;
        let nonColorEntries = outputScan.entriesBySelector.get(selectorNonColor) || [];
        let colorUseSiteReferencesColorAlias = !!colorAliasNonColor && nonColorEntries.some(entry =>
            (entry.properties.get("color") || "").includes("var(" + colorAliasNonColor + ")")
        );
        let nonColorUseSiteReferencesAlias = !!nonColorAlias && nonColorEntries.some(entry =>
            (entry.properties.get("background-color") || "").includes("var(" + nonColorAlias + ")")
        );
        console.log("[LDM CO554 R5] All Runtime values collected.");
        report.aliases = {
            colorAliasA,
            colorAliasB,
            colorAliasNonColor,
            nonColorAlias,
            registeredAlias,
            inlineAlias: sample.inlineAlias
        };
        report.computed = {
            explicitA: colorAliasA ? computedA.getPropertyValue(colorAliasA).trim() : "",
            explicitB: colorAliasB ? computedB.getPropertyValue(colorAliasB).trim() : "",
            nonColorAliasValue: nonColorAliasComputed,
            colorConsumerComputed,
            nonColorBackgroundComputed,
            inlineAliasValue: sample.inlineValue,
            originalA: computedA.getPropertyValue(sharedProperty).trim(),
            originalB: computedB.getPropertyValue(sharedProperty).trim(),
            registeredAliasValue: registeredAlias
                ? computedRegistered.getPropertyValue(registeredAlias).trim()
                : "",
            registeredRuleCount: propertyRules.length
        };
        report.checks = {
            explicitColorDefinitionWithoutUseSite: !!report.computed.explicitA && !!report.computed.explicitB,
            sameVariableSameColorAliasAcrossSheets: !!colorAliasA && !!colorAliasB && colorAliasA === colorAliasB,
            phaseSpecificAliasNames: !!colorAliasNonColor && !!nonColorAlias &&
                colorAliasNonColor !== nonColorAlias &&
                colorAliasNonColor.startsWith("--ldm-color-phase-") &&
                nonColorAlias.startsWith("--ldm-non-color-phase-"),
            inlineExplicitColorDefinition: !!sample.inlineValue,
            originalDefinitionsRemain: !!report.computed.originalA && !!report.computed.originalB,
            colorUseSiteUsesColorAlias: colorUseSiteReferencesColorAlias && !!colorConsumerComputed,
            nonColorUseSiteUsesNonColorAlias: nonColorUseSiteReferencesAlias && !!nonColorAliasComputed,
            registeredAliasNameAccepted: !!registeredAlias && propertyRules.length === 1,
            registeredAliasValuePresent: !!report.computed.registeredAliasValue,
            nonColorLiteralWithoutUseSiteNotAliased: negativePlain.length === 0,
            varBasedDefinitionNotInExplicitFastPath: negativeDerived.length === 0,
            keyframeDefinitionRemainsOutsideFastPath: negativeKeyframe.length === 0
        };
        report.outputSheetCount = getOutputSheets().length;
        report.outputDiagnostics = {
            scannedSheetCount: outputScan.scannedSheetCount,
            sheetRuleCounts: outputScan.sheetRuleCounts,
            visitedRuleCount: outputScan.visitedRuleCount,
            keyframeFrameCount: outputScan.keyframeFrameCount,
            aliasPropertyNames: [...outputScan.aliasPropertyNames],
            newOutputSheetCount: addedOutputSheets.length
        };
        console.log("[LDM CO554 R5] Assertions complete.", report.checks);
        report.stage = "completed";
        report.pass = Object.values(report.checks).every(Boolean);
        console.log("[LDM CO554 R5] Final report.", report);
        console.log("[LDM CO554 R5] Final report JSON.", JSON.stringify(report));
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        console.log("[LDM CO554 R5] Probe failed.", report, error?.stack || "");
    } finally {
        cleanup();
    }
})().catch(error => {
    console.error("[LDM CO554 R5] Uncaught Probe error.", error);
});
