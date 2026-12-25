// Run in the DevTools Main World Console after the page and LDM have settled.
(async () => {
    let waitUntil = async (callback, timeout = 3000) => {
        let deadline = Date.now() + Math.min(timeout, 3000);
        while(Date.now() <= deadline) {
            let result = callback();
            if(result) return result;
            await new Promise(resolve => setTimeout(resolve, 30));
        }
        return null;
    };
    let requestId = "CO396-DOCUMENT-CSS-PROPERTY-REGISTRATION-" + Date.now();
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
        test: "CO396 Dynamic Document CSS @property Alias Registration Output",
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
        afterAdd: null,
        afterRemove: null,
        afterReinsert: null,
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
        console.error("[LDM CO396 CSS PROPERTY REGISTRATION]", report);
        alert(
            "[LDM CO396 CSS @property] Build ID mismatch.\n" +
            "Expected MAIN: LDM-MAIN-20261224-MA24\n" +
            "Actual MAIN: " + actualMainBuildId + "\n" +
            "Expected Content: LDM-CONTENT-20261225-CO394\n" +
            "Actual Content: " + actualContentBuildId + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        return;
    }
    if(!document.head || !document.body) {
        report.error = "Document fixture host unavailable.";
        report.stage = "failed";
        console.error("[LDM CO396 CSS PROPERTY REGISTRATION]", report);
        return;
    }
    let previousProbe = globalThis.__LDM_CO396_DOCUMENT_CSS_PROPERTY_REGISTRATION_PROBE__;
    try {
        previousProbe?.cleanup?.();
    } catch(error) {}
    let suffix = Date.now().toString(36);
    let propertyName = "--co355-css-registered-color-" + suffix;
    let selector = ".co355-css-registered-target-" + suffix;
    let definitionSelector = ":root";
    let rawInitialFalse = "rgb(29 50 71)";
    let rawInitialTrue = "rgb(238 91 42)";
    report.suffix = suffix;
    report.propertyName = propertyName;
    let registrationStyle = document.createElement("style");
    registrationStyle.setAttribute("data-ldm-co355-registration", suffix);
    registrationStyle.textContent = "";
    let definitionStyle = document.createElement("style");
    definitionStyle.setAttribute("data-ldm-co355-definition", suffix);
    definitionStyle.textContent =
        definitionSelector + " { " + propertyName + ": rgb(70 100 130); }";
    let useSiteStyle = document.createElement("style");
    useSiteStyle.setAttribute("data-ldm-co355-use-site", suffix);
    useSiteStyle.textContent =
        selector + " { color: var(" + propertyName + "); }";
    let target = document.createElement("span");
    target.className = selector.slice(1);
    target.textContent = "CO396 CSS @property dynamic registration target";
    let cleanup = () => {
        registrationStyle.remove();
        definitionStyle.remove();
        useSiteStyle.remove();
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
    let getRegistrationSheets = () =>
        [...new Set(getAliasPropertyRegistrations().map(item => item.sheet))];
    let getOrdinaryOutputSheets = () => {
        let registrationSheets = new Set(getRegistrationSheets());
        return getOutputSheets().filter(sheet => !registrationSheets.has(sheet));
    };
    let aliasNameFromValue = value => {
        let match = typeof value === "string"
            ? value.match(/var\(\s*(--ldm-[a-zA-Z0-9_-]+)/)
            : null;
        return match?.[1] || null;
    };
    let baselineOutputSheets = [];
    let baselineOrdinaryOutputSheets = [];
    let baselineRegistrationSheets = [];
    let outputRuleBefore = null;
    let computedColorBefore = null;
    let aliasName = null;
    let insertedRule = null;
    let addedRegistration = null;
    let removedRegistrationSheet = null;
    let reinsertedRegistration = null;
    globalThis.__LDM_CO396_DOCUMENT_CSS_PROPERTY_REGISTRATION_PROBE__ = {
        report,
        suffix,
        propertyName,
        selector,
        definitionSelector,
        registrationStyle,
        definitionStyle,
        useSiteStyle,
        target,
        cleanup
    };
    try {
        document.head.append(registrationStyle, definitionStyle, useSiteStyle);
        document.body.append(target);
        report.stage = "waiting-initial-output";
        let initialReady = await waitUntil(() => {
            let matches = findOutputRules(selector, "color");
            let sourceSheetReady = registrationStyle.sheet &&
                definitionStyle.sheet &&
                useSiteStyle.sheet;
            return sourceSheetReady && getOutputSheets().length > 0 && matches.length === 1
                ? matches[0]
                : null;
        });
        if(!initialReady) {
            throw new Error("Initial Output Rule or fixture Source Sheet was not available.");
        }
        baselineOutputSheets = getOutputSheets();
        baselineOrdinaryOutputSheets = getOrdinaryOutputSheets();
        baselineRegistrationSheets = getRegistrationSheets();
        outputRuleBefore = initialReady;
        aliasName = aliasNameFromValue(outputRuleBefore.value);
        computedColorBefore = getComputedStyle(target).color;
        if(!aliasName) throw new Error("Initial Use-site Output does not reference a generated Alias variable.");
        if(getAliasPropertyRegistrations().some(item => item.name === aliasName)) {
            throw new Error("The unique fixture Alias unexpectedly has an initial registration.");
        }
        report.aliasName = aliasName;
        report.before = {
            outputSheetCount: baselineOutputSheets.length,
            ordinaryOutputSheetCount: baselineOrdinaryOutputSheets.length,
            registrationOutputSheetCount: baselineRegistrationSheets.length,
            outputRuleCssText: outputRuleBefore.cssText,
            outputRuleValue: outputRuleBefore.value,
            computedColor: computedColorBefore
        };

        report.stage = "inserting-css-property-rule-inherits-false";
        let insertIndex = registrationStyle.sheet.insertRule(
            "@property " + propertyName + " { syntax: \"<color>\"; inherits: false; initial-value: " + rawInitialFalse + "; }",
            registrationStyle.sheet.cssRules.length
        );
        insertedRule = registrationStyle.sheet.cssRules[insertIndex];
        let nativeInsertedRule = {
            constructorName: insertedRule?.constructor?.name || null,
            name: insertedRule?.name ?? null,
            syntax: insertedRule?.syntax ?? null,
            inherits: insertedRule?.inherits ?? null,
            initialValue: insertedRule?.initialValue ?? null,
            cssText: insertedRule?.cssText || ""
        };
        let addReady = await waitUntil(() => {
            let registration = getAliasPropertyRegistrations().find(item => item.name === aliasName);
            let outputRules = findOutputRules(selector, "color");
            let computedColor = getComputedStyle(target).color;
            if(!registration || outputRules.length !== 1 || computedColor === computedColorBefore) return null;
            return { registration, outputRule: outputRules[0], computedColor };
        });
        if(!addReady) throw new Error("Dynamic CSS @property insertion did not refresh Alias Registration and computed style.");
        addedRegistration = addReady.registration;
        let afterAddRegistrationSheets = getRegistrationSheets();
        let afterAddOutputSheets = getOutputSheets();
        let afterAddOrdinarySheets = getOrdinaryOutputSheets();
        report.afterAdd = {
            sourceRule: nativeInsertedRule,
            aliasRegistration: {
                name: addedRegistration.name,
                syntax: addedRegistration.syntax,
                inherits: addedRegistration.inherits,
                initialValue: addedRegistration.initialValue,
                cssText: addedRegistration.cssText
            },
            outputRuleCssText: addReady.outputRule.cssText,
            outputRuleValue: addReady.outputRule.value,
            computedColor: addReady.computedColor,
            outputSheetCount: afterAddOutputSheets.length,
            ordinaryOutputSheetCount: afterAddOrdinarySheets.length,
            registrationOutputSheetCount: afterAddRegistrationSheets.length
        };
        report.checks.initialOutputReady = !!outputRuleBefore && baselineOutputSheets.length > 0;
        report.checks.initialUseSiteReferencesAlias = outputRuleBefore.value.includes(aliasName);
        report.checks.cssPropertyRuleInserted = nativeInsertedRule.constructorName === "CSSPropertyRule" &&
            nativeInsertedRule.name === propertyName &&
            nativeInsertedRule.syntax === "<color>" &&
            nativeInsertedRule.inherits === false;
        report.checks.dynamicAliasRegistrationCreated = addedRegistration.name === aliasName;
        report.checks.inheritsFalsePreserved = addedRegistration.inherits === false;
        report.checks.initialValueEmitted = typeof addedRegistration.initialValue === "string" &&
            addedRegistration.initialValue.trim() !== "";
        report.checks.computedColorChangedForNonInheritingRegistration =
            addReady.computedColor !== computedColorBefore;
        report.checks.useSiteRuleIdentityPreservedOnAdd =
            addReady.outputRule.rule === outputRuleBefore.rule;
        report.checks.useSiteSheetIdentityPreservedOnAdd =
            addReady.outputRule.sheet === outputRuleBefore.sheet;
        report.checks.ordinaryOutputSheetsPreservedOnAdd =
            baselineOrdinaryOutputSheets.length > 0 &&
            baselineOrdinaryOutputSheets.every(sheet => afterAddOrdinarySheets.includes(sheet));
        report.checks.registrationSheetAdoptedOnAdd =
            afterAddRegistrationSheets.length === 1 &&
            afterAddRegistrationSheets[0] === addedRegistration.sheet &&
            afterAddOutputSheets.includes(addedRegistration.sheet);
        report.checks.registrationSheetReplacedOnAdd =
            baselineRegistrationSheets.every(sheet =>
                sheet !== addedRegistration.sheet &&
                !afterAddOutputSheets.includes(sheet)
            );
        report.checks.outputSheetCountMatchesRegistrationAdd =
            afterAddOutputSheets.length === baselineOutputSheets.length +
                (baselineRegistrationSheets.length ? 0 : 1);

        report.stage = "deleting-css-property-rule";
        let registrationSheetAtDelete = addedRegistration.sheet;
        registrationStyle.sheet.deleteRule(insertIndex);
        let removeReady = await waitUntil(() => {
            let registration = getAliasPropertyRegistrations().find(item => item.name === aliasName);
            let outputRules = findOutputRules(selector, "color");
            let computedColor = getComputedStyle(target).color;
            if(registration || outputRules.length !== 1 || computedColor !== computedColorBefore) return null;
            return { outputRule: outputRules[0], computedColor };
        });
        if(!removeReady) throw new Error("Deleting CSS @property did not remove Alias Registration or restore inherited definition color.");
        let afterRemoveRegistrationSheets = getRegistrationSheets();
        let afterRemoveOutputSheets = getOutputSheets();
        report.afterRemove = {
            aliasRegistrationCount: getAliasPropertyRegistrations().filter(item => item.name === aliasName).length,
            outputRuleCssText: removeReady.outputRule.cssText,
            outputRuleValue: removeReady.outputRule.value,
            computedColor: removeReady.computedColor,
            outputSheetCount: afterRemoveOutputSheets.length,
            registrationOutputSheetCount: afterRemoveRegistrationSheets.length
        };
        report.checks.cssPropertyRuleRemoved = registrationStyle.sheet.cssRules.length === 0;
        report.checks.aliasRegistrationRemoved = !getAliasPropertyRegistrations().some(item => item.name === aliasName);
        report.checks.computedColorRestoredAfterRemove = removeReady.computedColor === computedColorBefore;
        report.checks.useSiteRuleIdentityPreservedAfterRemove =
            removeReady.outputRule.rule === outputRuleBefore.rule;
        report.checks.useSiteSheetIdentityPreservedAfterRemove =
            removeReady.outputRule.sheet === outputRuleBefore.sheet;
        report.checks.previousRegistrationSheetRetiredAfterRemove =
            !afterRemoveOutputSheets.includes(registrationSheetAtDelete);
        report.checks.ordinaryOutputSheetsPreservedAfterRemove =
            baselineOrdinaryOutputSheets.every(sheet => getOrdinaryOutputSheets().includes(sheet));

        report.stage = "reinserting-css-property-rule-inherits-true";
        let secondIndex = registrationStyle.sheet.insertRule(
            "@property " + propertyName + " { syntax: \"<color>\"; inherits: true; initial-value: " + rawInitialTrue + "; }",
            registrationStyle.sheet.cssRules.length
        );
        let reinsertedSourceRule = registrationStyle.sheet.cssRules[secondIndex];
        let reinsertReady = await waitUntil(() => {
            let registration = getAliasPropertyRegistrations().find(item => item.name === aliasName);
            let outputRules = findOutputRules(selector, "color");
            let computedColor = getComputedStyle(target).color;
            if(!registration || registration.inherits !== true ||
                outputRules.length !== 1 || computedColor !== computedColorBefore) return null;
            return { registration, outputRule: outputRules[0], computedColor };
        });
        if(!reinsertReady) throw new Error("Reinserted CSS @property with inherits:true did not refresh Alias Registration and inherited computed color.");
        reinsertedRegistration = reinsertReady.registration;
        let afterReinsertRegistrationSheets = getRegistrationSheets();
        let afterReinsertOutputSheets = getOutputSheets();
        report.afterReinsert = {
            sourceRule: {
                constructorName: reinsertedSourceRule?.constructor?.name || null,
                name: reinsertedSourceRule?.name ?? null,
                syntax: reinsertedSourceRule?.syntax ?? null,
                inherits: reinsertedSourceRule?.inherits ?? null,
                initialValue: reinsertedSourceRule?.initialValue ?? null,
                cssText: reinsertedSourceRule?.cssText || ""
            },
            aliasRegistration: {
                name: reinsertedRegistration.name,
                syntax: reinsertedRegistration.syntax,
                inherits: reinsertedRegistration.inherits,
                initialValue: reinsertedRegistration.initialValue,
                cssText: reinsertedRegistration.cssText
            },
            outputRuleCssText: reinsertReady.outputRule.cssText,
            outputRuleValue: reinsertReady.outputRule.value,
            computedColor: reinsertReady.computedColor,
            outputSheetCount: afterReinsertOutputSheets.length,
            registrationOutputSheetCount: afterReinsertRegistrationSheets.length
        };
        report.checks.cssPropertyRuleReinserted = reinsertedSourceRule?.name === propertyName;
        report.checks.inheritsTruePreservedAfterDescriptorChange =
            reinsertedRegistration.inherits === true &&
            reinsertedRegistration.name === aliasName;
        report.checks.computedColorUsesInheritedDefinitionAfterReinsert =
            reinsertReady.computedColor === computedColorBefore;
        report.checks.useSiteRuleIdentityPreservedAfterReinsert =
            reinsertReady.outputRule.rule === outputRuleBefore.rule;
        report.checks.useSiteSheetIdentityPreservedAfterReinsert =
            reinsertReady.outputRule.sheet === outputRuleBefore.sheet;
        report.checks.registrationSheetAdoptedAfterReinsert =
            afterReinsertRegistrationSheets.length === 1 &&
            afterReinsertRegistrationSheets[0] === reinsertedRegistration.sheet &&
            afterReinsertOutputSheets.includes(reinsertedRegistration.sheet);
        report.checks.registrationSheetReplacedAfterReinsert =
            !afterReinsertOutputSheets.includes(registrationSheetAtDelete) &&
            !afterReinsertOutputSheets.includes(addedRegistration.sheet);
        report.checks.ordinaryOutputSheetsPreservedAfterReinsert =
            baselineOrdinaryOutputSheets.every(sheet => getOrdinaryOutputSheets().includes(sheet));
    } catch(error) {
        report.error = String(error);
        report.failureSnapshot = {
            stage: report.stage,
            outputRule: findOutputRules(selector, "color").map(item => ({
                cssText: item.cssText,
                value: item.value,
                sheetMarker: item.sheet.cssRules?.[0]?.style?.getPropertyValue("--ldm-output-sheet-marker") || ""
            })),
            aliasRegistrations: getAliasPropertyRegistrations()
                .filter(item => item.name === aliasName)
                .map(item => ({
                    name: item.name,
                    syntax: item.syntax,
                    inherits: item.inherits,
                    initialValue: item.initialValue,
                    cssText: item.cssText
                })),
            computedColor: target.isConnected ? getComputedStyle(target).color : null,
            sourceRules: Array.from(registrationStyle.sheet?.cssRules || []).map(rule => rule.cssText)
        };
    }
    report.stage = report.error ? "failed" : "completed";
    report.pass = Object.keys(report.checks).length > 0 &&
        Object.values(report.checks).every(Boolean);
    globalThis.__LDM_CO396_DOCUMENT_CSS_PROPERTY_REGISTRATION_PROBE__ = {
        report,
        suffix,
        propertyName,
        aliasName,
        selector,
        definitionSelector,
        registrationStyle,
        definitionStyle,
        useSiteStyle,
        target,
        cleanup
    };
    console.log("[LDM CO396 CSS PROPERTY REGISTRATION]", report);
    console.log(report.pass
        ? "[LDM CO396 CSS PROPERTY REGISTRATION] ALL PASS"
        : "[LDM CO396 CSS PROPERTY REGISTRATION] HAS FAILURES");
    console.warn(
        "[LDM CO396] cleanup() removes the three CSS fixtures and target element; " +
        "all CSS @property registrations in this probe are removed with the registration fixture."
    );
})();