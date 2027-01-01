// Run in the DevTools Main World Console after the page and LDM have settled.
console.log("[LDM CO554 R2] Probe started.");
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
    console.log("[LDM CO554 R2] Build ID queries dispatched.", { requestId });
    let handshakeReady = await waitUntil(() => mainBuildResponse && contentBuildResponse, 1000);
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainBuildHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentBuildHandler);
    let actualMainBuildId = mainBuildResponse?.buildId || "(no response)";
    let actualContentBuildId = contentBuildResponse?.buildId || "(no response)";
    console.log("[LDM CO554 R2] Build handshake response.", {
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
        console.error("[LDM CO554 ALIAS REDESIGN]", report);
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
        console.error("[LDM CO554 R2] Fixture host unavailable.", report);
        return;
    }
    console.log("[LDM CO554 R2] Document fixture host ready.");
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
    let styleA = document.createElement("style");
    let styleB = document.createElement("style");
    styleA.setAttribute("data-ldm-co554-alias-probe", "a-" + suffix);
    styleB.setAttribute("data-ldm-co554-alias-probe", "b-" + suffix);
    styleA.textContent = [
        "@property " + registeredProperty + " { syntax: \"<color>\"; inherits: true; initial-value: rgb(12 34 56); }",
        selectorA + " { " + sharedProperty + ": rgb(29 50 71); }",
        selectorNonColor + " { " + nonColorProperty + ": rgb(41 62 83); background-color: var(" + nonColorProperty + "); }",
        selectorNegative + " { " + plainProperty + ": 17px; " + derivedProperty + ": var(" + sharedProperty + "); }",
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
        console.log("[LDM CO554 R2] Fixtures inserted; waiting for Alias Output.", {
            suffix,
            outputSheetCount: Array.from(document.adoptedStyleSheets || []).length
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
        let getRuleEntries = selector => {
            let entries = [];
            let visit = rules => {
                for(let rule of Array.from(rules || [])) {
                    if(rule?.selectorText === selector && rule.style) {
                        let properties = new Map();
                        for(let index = 0; index < rule.style.length; index++) {
                            let name = rule.style.item(index);
                            properties.set(name, rule.style.getPropertyValue(name));
                        }
                        entries.push({ rule, properties });
                    }
                    if(rule?.cssRules) visit(rule.cssRules);
                }
            };
            for(let sheet of getOutputSheets()) {
                try { visit(sheet.cssRules); } catch(error) {}
            }
            return entries;
        };
        let findAliasNames = (selector, phasePrefix, propertyName) => {
            let tail = "-" + encodeName(propertyName);
            let names = new Set();
            for(let entry of getRuleEntries(selector)) {
                for(let name of entry.properties.keys()) {
                    if(name.startsWith(phasePrefix) && name.endsWith(tail)) names.add(name);
                }
            }
            return [...names];
        };
        let findPropertyRule = aliasName => {
            let found = [];
            let visit = rules => {
                for(let rule of Array.from(rules || [])) {
                    if(rule?.name === aliasName &&
                        typeof rule.syntax === "string" &&
                        typeof rule.inherits === "boolean") found.push(rule);
                    if(rule?.cssRules) visit(rule.cssRules);
                }
            };
            for(let sheet of getOutputSheets()) {
                try { visit(sheet.cssRules); } catch(error) {}
            }
            return found;
        };
        let sample = await waitUntil(() => {
            let colorA = findAliasNames(selectorA, "--ldm-color-phase-", sharedProperty);
            let colorB = findAliasNames(selectorB, "--ldm-color-phase-", sharedProperty);
            let colorNonColor = findAliasNames(selectorNonColor, "--ldm-color-phase-", nonColorProperty);
            let nonColor = findAliasNames(selectorNonColor, "--ldm-non-color-phase-", nonColorProperty);
            let inlineColor = null;
            if(colorA[0]) {
                let phasePrefix = "--ldm-color-phase-";
                let encodedTail = "-" + encodeName(sharedProperty);
                if(colorA[0].startsWith(phasePrefix) && colorA[0].endsWith(encodedTail)) {
                    inlineColor = colorA[0].slice(
                        phasePrefix.length,
                        colorA[0].length - encodedTail.length
                    );
                }
            }
            let inlineAlias = inlineColor
                ? "--ldm-color-phase-" + inlineColor + "-" + encodeName(inlineProperty)
                : null;
            let inlineValue = inlineAlias
                ? getComputedStyle(targetInline).getPropertyValue(inlineAlias).trim()
                : "";
            return colorA.length && colorB.length && colorNonColor.length &&
                nonColor.length && inlineValue
                ? { colorA, colorB, colorNonColor, nonColor, inlineAlias, inlineValue }
                : null;
        }, 3000);
        if(!sample) {
            report.stage = "failed";
            report.error = "Timed out waiting for explicit Color and Non-Color Alias outputs.";
            report.outputSheetCount = getOutputSheets().length;
            console.error("[LDM CO554 R2] Alias output wait failed.", report);
            return;
        }
        console.log("[LDM CO554 R2] Alias Output detected.", sample);
        let colorAliasA = sample.colorA[0];
        let colorAliasB = sample.colorB[0];
        let colorAliasNonColor = sample.colorNonColor[0];
        let nonColorAlias = sample.nonColor[0];
        let computedA = getComputedStyle(targetA);
        let computedB = getComputedStyle(targetB);
        let computedNonColor = getComputedStyle(targetNonColor);
        let computedRegistered = getComputedStyle(targetRegistered);
        let computedInline = getComputedStyle(targetInline);
        let registeredAlias = findAliasNames(selectorRegistered, "--ldm-color-phase-", registeredProperty)[0] || null;
        let propertyRules = registeredAlias ? findPropertyRule(registeredAlias) : [];
        let negativePlain = findAliasNames(selectorNegative, "--ldm-color-phase-", plainProperty);
        let negativeDerived = findAliasNames(selectorNegative, "--ldm-color-phase-", derivedProperty);
        let negativeKeyframe = [];
        let keyframeTail = "-" + encodeName(keyframeProperty);
        let visitKeyframes = rules => {
            for(let rule of Array.from(rules || [])) {
                let selectorText = rule?.selectorText || "";
                if(/^(?:from|to|[\\d.]+%)$/i.test(selectorText) && rule.style) {
                    for(let index = 0; index < rule.style.length; index++) {
                        let name = rule.style.item(index);
                        if(name.startsWith("--ldm-color-phase-") && name.endsWith(keyframeTail)) {
                            negativeKeyframe.push(name);
                        }
                    }
                }
                if(rule?.cssRules) visitKeyframes(rule.cssRules);
            }
        };
        for(let sheet of getOutputSheets()) {
            try { visitKeyframes(sheet.cssRules); } catch(error) {}
        }
        let nonColorAliasComputed = computedNonColor.getPropertyValue(nonColorAlias).trim();
        let backgroundComputed = computedNonColor.backgroundColor;
        let nonColorUseSiteReferencesAlias = getRuleEntries(selectorNonColor).some(entry =>
            (entry.properties.get("background-color") || "").includes("var(" + nonColorAlias + ")")
        );
        report.aliases = {
            colorAliasA,
            colorAliasB,
            colorAliasNonColor,
            nonColorAlias,
            registeredAlias,
            inlineAlias: sample.inlineAlias
        };
        report.computed = {
            explicitA: computedA.getPropertyValue(colorAliasA).trim(),
            explicitB: computedB.getPropertyValue(colorAliasB).trim(),
            nonColorAliasValue: nonColorAliasComputed,
            nonColorBackground: backgroundComputed,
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
            sameVariableSameColorAliasAcrossSheets: colorAliasA === colorAliasB,
            phaseSpecificAliasNames: colorAliasNonColor !== nonColorAlias &&
                colorAliasNonColor.startsWith("--ldm-color-phase-") &&
                nonColorAlias.startsWith("--ldm-non-color-phase-"),
            inlineExplicitColorDefinition: !!sample.inlineValue,
            originalDefinitionsRemain: !!report.computed.originalA && !!report.computed.originalB,
            nonColorUseSiteUsesNonColorAlias: nonColorUseSiteReferencesAlias &&
                !!backgroundComputed && !!nonColorAliasComputed,
            registeredAliasNameAccepted: !!registeredAlias && propertyRules.length === 1,
            registeredAliasValuePresent: !!report.computed.registeredAliasValue,
            nonColorLiteralWithoutUseSiteNotAliased: negativePlain.length === 0,
            varBasedDefinitionNotInExplicitFastPath: negativeDerived.length === 0,
            keyframeDefinitionRemainsOutsideFastPath: negativeKeyframe.length === 0
        };
        report.outputSheetCount = getOutputSheets().length;
        report.stage = "completed";
        report.pass = Object.values(report.checks).every(Boolean);
        console[report.pass ? "log" : "error"]("[LDM CO554 R2] Final report.", report);
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        console.error("[LDM CO554 ALIAS REDESIGN]", report);
    } finally {
        cleanup();
    }
})().catch(error => {
    console.error("[LDM CO554 R2] Uncaught Probe error.", error);
});
