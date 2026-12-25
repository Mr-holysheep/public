// Run in the DevTools Main World Console after the page and LDM have settled.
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
    let requestId = "CO395-JS-REGISTER-PROPERTY-ALIAS-REGISTRATION-" + Date.now();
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
    let handshakeReady = await waitUntil(
        () => mainBuildResponse && contentBuildResponse,
        1000
    );
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainBuildHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentBuildHandler);
    let actualMainBuildId = mainBuildResponse?.buildId || "(no response)";
    let actualContentBuildId = contentBuildResponse?.buildId || "(no response)";
    let report = {
        test: "CO395 JS CSS.registerProperty Dynamic Alias Registration Output",
        build: {
            main: actualMainBuildId,
            content: actualContentBuildId
        },
        stage: "build-handshake",
        suffix: null,
        propertyName: null,
        aliasName: null,
        pass: false,
        checks: {},
        before: null,
        after: null,
        error: null
    };
    if(!handshakeReady ||
        actualMainBuildId !== "LDM-MAIN-20261224-MA24" ||
        actualContentBuildId !== "LDM-CONTENT-20261225-CO394") {
        report.error = "Build ID mismatch.";
        report.expectedBuild = {
            main: "LDM-MAIN-20261224-MA24",
            content: "LDM-CONTENT-20261225-CO394"
        };
        report.stage = "failed";
        console.error("[LDM CO395 JS REGISTER PROPERTY ALIAS]", report);
        alert(
            "[LDM CO395 JS RegisterProperty Alias] Build ID mismatch.\n" +
            "Expected MAIN: LDM-MAIN-20261224-MA24\n" +
            "Actual MAIN: " + actualMainBuildId + "\n" +
            "Expected Content: LDM-CONTENT-20261225-CO394\n" +
            "Actual Content: " + actualContentBuildId + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        return;
    }
    if(!document.head || !document.body || typeof window.CSS?.registerProperty !== "function") {
        report.error = "Document fixture host or CSS.registerProperty API unavailable.";
        report.stage = "failed";
        console.error("[LDM CO395 JS REGISTER PROPERTY ALIAS]", report);
        return;
    }
    let previousProbe = globalThis.__LDM_CO395_JS_REGISTER_PROPERTY_ALIAS_PROBE__;
    try {
        previousProbe?.cleanup?.();
    } catch(error) {}
    let suffix = Date.now().toString(36);
    let propertyName = "--co354-js-registered-color-" + suffix;
    let selector = ".co354-js-registered-target-" + suffix;
    let definitionSelector = ".co354-js-registration-definition-" + suffix;
    report.suffix = suffix;
    report.propertyName = propertyName;
    let styleElement = document.createElement("style");
    styleElement.setAttribute("data-ldm-co354-js-registration", suffix);
    styleElement.textContent = [
        definitionSelector + " { " + propertyName + ": rgb(29 50 71); }",
        selector + " { color: var(" + propertyName + "); }"
    ].join("\n");
    let target = document.createElement("span");
    target.className = selector.slice(1);
    target.textContent = "CO395 JS registered custom property target";
    let registryEventPayloads = [];
    let registryEventHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.channel === "ldm-custom-property-registry-v1" &&
                payload.type === "registered") registryEventPayloads.push(payload);
        } catch(error) {}
    };
    let cleanup = () => {
        window.removeEventListener("ldm-custom-property-registry-v1-event", registryEventHandler);
        styleElement.remove();
        target.remove();
    };
    let isOutputSheet = sheet => {
        try {
            return sheet.cssRules?.[0]?.style
                ?.getPropertyValue("--ldm-output-sheet-marker")
                ?.trim()
                .startsWith("ldm-output-sheet-v1-") === true;
        } catch(error) {
            return false;
        }
    };
    let getOutputSheets = () =>
        Array.from(document.adoptedStyleSheets || []).filter(isOutputSheet);
    let findOutputRules = (ruleSelector, property = null) => {
        let matches = [];
        let walk = (rules, sheet, path) => {
            for(let index = 0; index < (rules?.length || 0); index++) {
                let rule = rules[index];
                if(rule?.style &&
                    rule.selectorText === ruleSelector &&
                    (property === null || rule.style.getPropertyValue(property) !== "")) {
                    matches.push({
                        sheet,
                        rule,
                        path: [...path, index],
                        cssText: rule.cssText,
                        value: property === null ? null : rule.style.getPropertyValue(property)
                    });
                }
                if(rule?.cssRules?.length) walk(rule.cssRules, sheet, [...path, index]);
            }
        };
        for(let sheet of getOutputSheets()) {
            try { walk(sheet.cssRules, sheet, []); } catch(error) {}
        }
        return matches;
    };
    let getAliasPropertyRegistrations = () => {
        let matches = [];
        for(let sheet of getOutputSheets()) {
            let rules = null;
            try { rules = sheet.cssRules; } catch(error) {}
            for(let index = 0; index < (rules?.length || 0); index++) {
                let rule = rules[index];
                if(typeof rule?.name !== "string" ||
                    !rule.name.startsWith("--ldm-") ||
                    typeof rule.syntax !== "string" ||
                    typeof rule.inherits !== "boolean") continue;
                matches.push({
                    sheet,
                    rule,
                    name: rule.name,
                    syntax: rule.syntax,
                    inherits: rule.inherits,
                    initialValue: typeof rule.initialValue === "string" ? rule.initialValue : null,
                    cssText: rule.cssText
                });
            }
        }
        return matches;
    };
    let getAliasRegistrationSheets = () =>
        [...new Set(getAliasPropertyRegistrations().map(item => item.sheet))];
    let getOrdinaryOutputSheets = () => {
        let registrationSheets = new Set(getAliasRegistrationSheets());
        return getOutputSheets().filter(sheet => !registrationSheets.has(sheet));
    };
    let baselineOutputSheets = [];
    let baselineOrdinaryOutputSheets = [];
    let baselineRegistrationSheets = [];
    let outputRuleBefore = null;
    let baselineAliasNames = new Set();
    let computedColorBefore = null;
    let registeredAlias = null;
    let outputRuleAfter = null;
    let computedColorAfter = null;
    globalThis.__LDM_CO395_JS_REGISTER_PROPERTY_ALIAS_PROBE__ = {
        report,
        suffix,
        propertyName,
        selector,
        definitionSelector,
        styleElement,
        target,
        cleanup
    };
    try {
            document.head.append(styleElement);
        document.body.append(target);
        report.stage = "waiting-initial-output";
        let initialReady = await waitUntil(() => {
            let matches = findOutputRules(selector, "color");
            return styleElement.sheet && getOutputSheets().length > 0 && matches.length === 1
                ? matches[0]
                : null;
        }, 12000);
        if(!initialReady) {
            throw new Error("Initial Output Rule was not available after fixture insertion.");
        }
        baselineOutputSheets = getOutputSheets();
        baselineOrdinaryOutputSheets = getOrdinaryOutputSheets();
        baselineRegistrationSheets = getAliasRegistrationSheets();
        outputRuleBefore = initialReady;
        baselineAliasNames = new Set(getAliasPropertyRegistrations().map(item => item.name));
        computedColorBefore = getComputedStyle(target).color;
        report.before = {
            outputSheetCount: baselineOutputSheets.length,
            ordinaryOutputSheetCount: baselineOrdinaryOutputSheets.length,
            registrationOutputSheetCount: baselineRegistrationSheets.length,
            outputRuleCssText: outputRuleBefore.cssText,
            outputRuleValue: outputRuleBefore.value,
            computedColor: computedColorBefore,
            aliasRegistrationCount: baselineAliasNames.size
        };
        report.stage = "registering-js-property";
        window.addEventListener("ldm-custom-property-registry-v1-event", registryEventHandler);
        CSS.registerProperty({
            name: propertyName,
            syntax: "<color>",
            inherits: true,
            initialValue: "rgb(29 50 71)"
        });
        report.stage = "waiting-registry-refresh";
        let afterReady = await waitUntil(() => {
            let registrations = getAliasPropertyRegistrations().filter(item =>
                !baselineAliasNames.has(item.name)
            );
            let outputRules = findOutputRules(selector, "color");
            if(registrations.length !== 1 || outputRules.length !== 1) return null;
            if(!outputRules[0].value.includes(registrations[0].name)) return null;
            return { registration: registrations[0], outputRule: outputRules[0] };
        }, 3000);
        window.removeEventListener("ldm-custom-property-registry-v1-event", registryEventHandler);
        let registryEvent = registryEventPayloads.find(item =>
            item.record?.name === propertyName
        ) || null;
        if(!afterReady) {
            throw new Error("Dynamic JS registration did not produce a new Alias @property Output Rule.");
        }
        registeredAlias = afterReady.registration;
        outputRuleAfter = afterReady.outputRule;
        computedColorAfter = getComputedStyle(target).color;
        report.aliasName = registeredAlias.name;
        report.after = {
            aliasRegistration: {
                name: registeredAlias.name,
                syntax: registeredAlias.syntax,
                inherits: registeredAlias.inherits,
                initialValue: registeredAlias.initialValue,
                cssText: registeredAlias.cssText
            },
            outputRuleCssText: outputRuleAfter.cssText,
            outputRuleValue: outputRuleAfter.value,
            computedColor: computedColorAfter,
            outputSheetCount: getOutputSheets().length,
            ordinaryOutputSheetCount: getOrdinaryOutputSheets().length,
            registrationOutputSheetCount: getAliasRegistrationSheets().length,
            registryEvent
        };
        let registrationSheetsAfter = getAliasRegistrationSheets();
        report.checks.initialOutputReady = !!outputRuleBefore && baselineOutputSheets.length > 0;
        report.checks.mainWorldRegistryEventObserved = registryEvent?.type === "registered" &&
            registryEvent?.record?.known === true &&
            registryEvent?.record?.name === propertyName &&
            registryEvent.registryComplete === true;
        report.checks.mainWorldRegistryRecordMatchesDescriptor =
            registryEvent?.record?.syntax === "<color>" &&
            registryEvent?.record?.inherits === true &&
            registryEvent?.record?.initialValue === "rgb(29 50 71)";
        report.checks.dynamicAliasPropertyRuleCreated = !!registeredAlias;
        report.checks.aliasPropertyDescriptorsMatch =
            registeredAlias.syntax === "<color>" &&
            registeredAlias.inherits === true &&
            typeof registeredAlias.initialValue === "string" &&
            registeredAlias.initialValue.trim() !== "";
        report.checks.outputUseSiteReferencesAlias =
            outputRuleAfter.value.includes(registeredAlias.name);
        report.checks.outputRuleIdentityPreserved =
            outputRuleAfter.rule === outputRuleBefore.rule;
        report.checks.outputStylesheetIdentityPreserved =
            outputRuleAfter.sheet === outputRuleBefore.sheet;
        report.checks.existingOutputSheetsPreserved =
            baselineOrdinaryOutputSheets.length > 0 &&
            baselineOrdinaryOutputSheets.every(sheet => getOutputSheets().includes(sheet));
        report.checks.registrationOutputSheetReplaced =
            baselineRegistrationSheets.length === 1 &&
            registrationSheetsAfter.length === 1 &&
            registrationSheetsAfter[0] === registeredAlias.sheet &&
            registeredAlias.sheet !== baselineRegistrationSheets[0] &&
            !getOutputSheets().includes(baselineRegistrationSheets[0]);
        report.checks.outputSheetCountStable =
            getOutputSheets().length === baselineOutputSheets.length;
        report.checks.aliasRegistrationSheetAdopted =
            getOutputSheets().includes(registeredAlias.sheet);
        report.checks.computedColorChanged =
            computedColorAfter !== computedColorBefore;
    } catch(error) {
        report.error = String(error);
    }
    report.stage = report.error ? "failed" : "completed";
    report.pass = Object.keys(report.checks).length > 0 &&
        Object.values(report.checks).every(Boolean);
    globalThis.__LDM_CO395_JS_REGISTER_PROPERTY_ALIAS_PROBE__ = {
        report,
        suffix,
        propertyName,
        selector,
        definitionSelector,
        styleElement,
        target,
        cleanup
    };
    console.log("[LDM CO395 JS REGISTER PROPERTY ALIAS]", report);
    console.log(report.pass
        ? "[LDM CO395 JS REGISTER PROPERTY ALIAS] ALL PASS"
        : "[LDM CO395 JS REGISTER PROPERTY ALIAS] HAS FAILURES");
    console.warn(
        "[LDM CO395] CSS.registerProperty() has no unregister operation. " +
        "cleanup() removes only the DOM fixture; the unique JS registration remains for this page lifetime."
    );
})();