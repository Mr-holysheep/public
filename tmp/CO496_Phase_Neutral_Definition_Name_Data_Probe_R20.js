// Enable ShadowRoot processing through the extension UI before running this probe.
// Run this probe in the DevTools Main World Console.
// Verifies CO496 Phase-neutral Definition Name Data behavior across Document / nested ShadowRoots.
// No timing or performance assertions are included.
// Requires Content CO496 and MAIN MA36. Build IDs are checked before fixture creation.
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
    let rootLifecycleTrace = {
        startedAtEpochMs: Date.now(),
        startedAtPerformanceMs: performance.now(),
        events: []
    };
    let rootLifecycleListeners = [];
    let recordRootLifecycleEvent = (observer, event) => {
        let detail = event.detail ?? null;
        if(typeof detail === "string") {
            try { detail = JSON.parse(detail); } catch(error) { detail = detail.slice(0, 1000); }
        }
        let now = performance.now();
        rootLifecycleTrace.events.push({
            observer,
            type: event.type,
            elapsedMs: Number((now - rootLifecycleTrace.startedAtPerformanceMs).toFixed(3)),
            epochMs: Math.round(performance.timeOrigin + now),
            target: event.target?.tagName || event.target?.constructor?.name || null,
            currentTarget: event.currentTarget?.tagName || event.currentTarget?.constructor?.name || null,
            bubbles: event.bubbles,
            composed: event.composed,
            eventPhase: event.eventPhase,
            detail
        });
    };
    let addRootLifecycleListener = (target, eventType, observer) => {
        let handler = event => recordRootLifecycleEvent(observer, event);
        target.addEventListener(eventType, handler, true);
        rootLifecycleListeners.push({ target, eventType, handler });
    };
    let report = {
        test: "CO496 Phase-neutral Definition Name Data Targeted Regression R20 (Probe-only)",
        rootLifecycleTrace: null,
        rootLifecycleSummary: null,
        expectedBuild: {
            content: "LDM-CONTENT-20261230-CO498",
            main: "LDM-MAIN-20261230-MA36"
        },
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null,
        mainCaptureHookDiagnostic: null
    };
    let finish = () => {
        report.finishedAt = Date.now();
        let events = rootLifecycleTrace.events;
        let childCaptured = events.find(item =>
            item.observer === "child-host" && item.type === "ldm-root-v1-root-captured");
        let parentReady = events.find(item =>
            item.observer === "parent-host" && item.type === "ldm-root-v1-root-ready");
        let childReady = events.find(item =>
            item.observer === "child-host" && item.type === "ldm-root-v1-root-ready");
        report.rootLifecycleSummary = {
            parentRootCapturedEventAtHost: events.some(item =>
                item.observer === "parent-host" && item.type === "ldm-root-v1-root-captured"),
            childRootCapturedEventAtHost: !!childCaptured,
            childRootCapturedEventAtParentRoot: events.some(item =>
                item.observer === "parent-root" && item.type === "ldm-root-v1-root-captured"),
            parentRegisterObserved: events.some(item =>
                item.observer === "parent-host" && item.type === "ldm-root-v1-register"),
            childRegisterObserved: events.some(item =>
                item.observer === "child-host" && item.type === "ldm-root-v1-register"),
            parentReadyObserved: !!parentReady,
            childReadyObserved: !!childReady,
            childCapturePrecedesParentReady:
                !!childCaptured && !!parentReady && childCaptured.elapsedMs < parentReady.elapsedMs,
            childReadyFollowsParentReady:
                !!childReady && !!parentReady && childReady.elapsedMs > parentReady.elapsedMs
        };
        report.rootLifecycleTrace = {
            startedAtEpochMs: rootLifecycleTrace.startedAtEpochMs,
            startedAtPerformanceMs: rootLifecycleTrace.startedAtPerformanceMs,
            finishedAtEpochMs: report.finishedAt,
            events: events.slice()
        };
        console.log("[LDM CO496 ROOT DISCOVERY LIFECYCLE DIAGNOSTIC]", report);
        console.log(report.pass
            ? "[LDM CO496 ROOT DISCOVERY LIFECYCLE DIAGNOSTIC] ALL PASS"
            : "[LDM CO496 ROOT DISCOVERY LIFECYCLE DIAGNOSTIC] HAS FAILURES");
        return report;
    };
    let requestId = "CO496-SOURCE-ANALYSIS-" + Date.now();
    let contentResponse = null;
    let mainResponse = null;
    let buildHandler = event => {
        if(event.target !== window || event.currentTarget !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) {
                if(event.type === "ldm-content-build-id-response-v1-event") contentResponse = payload;
                if(event.type === "ldm-main-build-id-response-v1-event") mainResponse = payload;
            }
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
            "[LDM CO496 Source Analysis Correctness] Build ID mismatch.\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Reload the extension and page, then run the probe again."
        );
        return finish();
    }
    let wrapperDiagnosticRequestId = "CO496-MAIN-WRAPPER-" + Date.now();
    let wrapperDiagnosticResponse = null;
    let wrapperDiagnosticHandler = event => {
        if(event.target !== window || event.currentTarget !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.channel === "ldm-cssom-wrapper-diagnostic-v1" &&
                payload.type === "snapshot" &&
                payload.requestId === wrapperDiagnosticRequestId) {
                wrapperDiagnosticResponse = payload;
            }
        } catch(error) {}
    };
    window.addEventListener("ldm-cssom-wrapper-diagnostic-v1-event", wrapperDiagnosticHandler);
    window.dispatchEvent(new CustomEvent("ldm-cssom-wrapper-diagnostic-v1-query-event", {
        detail: JSON.stringify({
            channel: "ldm-cssom-wrapper-diagnostic-v1",
            protocol: 1,
            type: "snapshot-request",
            requestId: wrapperDiagnosticRequestId
        }),
        bubbles: false,
        composed: false
    }));
    report.mainWrapperInstallationDiagnostic = await waitUntil(() => wrapperDiagnosticResponse, 1000);
    window.removeEventListener("ldm-cssom-wrapper-diagnostic-v1-event", wrapperDiagnosticHandler);

    let attachShadowDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "attachShadow");
    let shadowRootDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "shadowRoot");
    let attachShadowSource = "";
    let shadowRootGetterSource = "";
    try { attachShadowSource = String(attachShadowDescriptor?.value || ""); } catch(error) {}
    try { shadowRootGetterSource = String(shadowRootDescriptor?.get || ""); } catch(error) {}
    report.mainCaptureHookDiagnostic = {
        mainWorldInitialized: report.mainWrapperInstallationDiagnostic?.mainWorldInitialized ?? null,
        mainWorldEnabled: report.mainWrapperInstallationDiagnostic?.mainWorldEnabled ?? null,
        attachShadow: {
            found: typeof attachShadowDescriptor?.value === "function",
            configurable: attachShadowDescriptor?.configurable ?? null,
            writable: attachShadowDescriptor?.writable ?? null,
            functionName: attachShadowDescriptor?.value?.name || "",
            isNative: attachShadowSource.includes("[native code]"),
            containsCaptureRoot: attachShadowSource.includes("captureRoot"),
            sourcePreview: attachShadowSource.slice(0, 700)
        },
        shadowRootGetter: {
            found: typeof shadowRootDescriptor?.get === "function",
            configurable: shadowRootDescriptor?.configurable ?? null,
            functionName: shadowRootDescriptor?.get?.name || "",
            isNative: shadowRootGetterSource.includes("[native code]"),
            containsCaptureRoot: shadowRootGetterSource.includes("captureRoot"),
            sourcePreview: shadowRootGetterSource.slice(0, 700)
        }
    };

    if(!document.body ||
        typeof CSSStyleSheet !== "function" ||
        !("adoptedStyleSheets" in document)) {
        report.stage = "fixture-support";
        report.error = "Document body, Constructed Stylesheet, or adoptedStyleSheets support unavailable.";
        return finish();
    }

    let previous = globalThis.__LDM_CO496_SOURCE_ANALYSIS_CORRECTNESS__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let alphaName = "--co496-alpha-" + suffix;
    let alphaColorName = "--co496-alpha-color-" + suffix;
    let inlineOnlyAlphaName = "--co496-inline-only-alpha-" + suffix;
    let inlineOnlyAlphaColorName = "--co496-inline-only-alpha-color-" + suffix;
    let lateInlineOnlyAlphaName = "--co496-late-inline-only-alpha-" + suffix;
    let lateInlineOnlyAlphaColorName = "--co496-late-inline-only-alpha-color-" + suffix;
    let cssPropertyName = "--co496-css-property-" + suffix;
    let jsPropertyName = "--co496-js-property-" + suffix;
    let sharedSheet = null;
    let privateSheetA = null;
    let privateSheetB = null;
    let rootRule = null;
    let hostRule = null;
    let parentHost = null;
    let childHost = null;
    let parentRoot = null;
    let childRoot = null;
    let documentColorTarget = null;
    let documentNonColorTarget = null;
    let documentLateTarget = null;
    let documentAlphaSheetTarget = null;
    let parentColorTarget = null;
    let parentNonColorTarget = null;
    let parentPrivateTarget = null;
    let parentLateTarget = null;
    let childColorTarget = null;
    let childNonColorTarget = null;
    let childPrivateTarget = null;
    let childLateTarget = null;
    let alphaTargets = { document: null, parent: null, child: null };
    let inlineOnlyAlphaTarget = null;
    let cssPropertyTarget = null;
    let jsPropertyTarget = null;
    let parentRootReady = false;
    let childRootReady = false;
    let parentInlineTarget = null;
    let childInlineTarget = null;
    let parentRootReadyHandler = null;
    let childRootReadyHandler = null;
    let state = null;
    let colorMutationDirtyEvents = [];
    let colorMutationDirtyListener = null;
    let targetedElements = [];
    let cleanupDocumentRootInlineProperties = [];
    let inspectPrototypeMemberChain = (object, property) => {
        let result = [];
        let prototype = Object.getPrototypeOf(object);
        while(prototype && result.length < 6) {
            let descriptor = Object.getOwnPropertyDescriptor(prototype, property);
            if(descriptor) {
                let fn = descriptor.value || descriptor.get || descriptor.set;
                let source = typeof fn === "function" ? Function.prototype.toString.call(fn) : "";
                result.push({
                    prototype: prototype.constructor?.name || "(anonymous)",
                    configurable: descriptor.configurable,
                    enumerable: descriptor.enumerable,
                    writable: descriptor.writable,
                    hasValue: typeof descriptor.value === "function",
                    hasGetter: typeof descriptor.get === "function",
                    hasSetter: typeof descriptor.set === "function",
                    hasLDMStyleProxy: source.includes("getCSSRuleStyleProxy"),
                    hasLDMDeclarationOwnerLookup: source.includes("declarationOwnerByObject"),
                    sourcePreview: source.slice(0, 180)
                });
            }
            prototype = Object.getPrototypeOf(prototype);
        }
        return result;
    };
    let inspectRuleStyleInstrumentation = rule => {
        let style = rule?.style;
        let rulePrototype = Object.getPrototypeOf(rule);
        let stylePrototype = Object.getPrototypeOf(style);
        let styleDescriptor = Object.getOwnPropertyDescriptor(rulePrototype, "style");
        let setPropertyDescriptor = typeof CSSStyleDeclaration === "function"
            ? Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, "setProperty")
            : null;
        return {
            ruleConstructor: rule?.constructor?.name || null,
            ruleInstanceOfCSSStyleRule: typeof CSSStyleRule === "function" && rule instanceof CSSStyleRule,
            parentSheetMatchesFixture: rule?.parentStyleSheet === sharedSheet,
            rulePrototypeIsCSSStyleRulePrototype: rulePrototype === CSSStyleRule?.prototype,
            rulePrototypeExtensible: Object.isExtensible(rulePrototype),
            ruleStyleDescriptorFlags: styleDescriptor ? {
                configurable: styleDescriptor.configurable,
                enumerable: styleDescriptor.enumerable,
                hasGetter: typeof styleDescriptor.get === "function",
                hasSetter: typeof styleDescriptor.set === "function"
            } : null,
            styleConstructor: style?.constructor?.name || null,
            styleInstanceOfCSSStyleDeclaration: typeof CSSStyleDeclaration === "function" && style instanceof CSSStyleDeclaration,
            stylePrototypeConstructor: stylePrototype?.constructor?.name || null,
            stylePrototypeIsCSSStyleDeclarationPrototype: stylePrototype === CSSStyleDeclaration?.prototype,
            stylePrototypeExtensible: Object.isExtensible(stylePrototype),
            setPropertyDescriptorFlags: setPropertyDescriptor ? {
                configurable: setPropertyDescriptor.configurable,
                enumerable: setPropertyDescriptor.enumerable,
                writable: setPropertyDescriptor.writable,
                isFunction: typeof setPropertyDescriptor.value === "function"
            } : null,
            declarationPrototypeChain: style ? inspectPrototypeMemberChain(style, "setProperty") : [],
            styleGetterChain: inspectPrototypeMemberChain(rule, "style"),
            cssStyleDeclarationSetPropertySource:
                setPropertyDescriptor && typeof setPropertyDescriptor.value === "function"
                    ? Function.prototype.toString.call(setPropertyDescriptor.value).slice(0, 180)
                    : "(CSSStyleDeclaration unavailable)"
        };
    };

    let rootReadyHandler = (host, setter) => event => {
        if(event.target !== host || event.currentTarget !== host || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.kind === "root-ready" && payload.mode === "open") setter(true);
        } catch(error) {}
    };
    let isOutputSheet = sheet => {
        try {
            let marker = sheet.cssRules?.[0]?.style
                ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
            return marker.startsWith("ldm-output-sheet-v1-");
        } catch(error) {
            return false;
        }
    };
    let getOutputSheets = root => {
        let candidates = [];
        let result = [];
        let seen = new Set();
        if(root === document) {
            try { candidates.push(...Array.from(document.styleSheets || [])); } catch(error) {}
            try { candidates.push(...Array.from(document.adoptedStyleSheets || [])); } catch(error) {}
        } else {
            try { candidates.push(...Array.from(root?.adoptedStyleSheets || [])); } catch(error) {}
        }
        for(let sheet of candidates) {
            if(seen.has(sheet)) continue;
            seen.add(sheet);
            if(isOutputSheet(sheet)) result.push(sheet);
        }
        return result;
    };
    let collectStyleRules = (rules, target = []) => {
        for(let rule of Array.from(rules || [])) {
            if(rule?.style &&
                (typeof rule.selectorText === "string" || typeof rule.keyText === "string")) {
                target.push(rule);
            }
            try {
                if(rule?.cssRules?.length) collectStyleRules(rule.cssRules, target);
            } catch(error) {}
        }
        return target;
    };
    let getOutputRules = root => getOutputSheets(root).flatMap(sheet => {
        try {
            return collectStyleRules(Array.from(sheet.cssRules || []).slice(1));
        } catch(error) {
            return [];
        }
    });
    let normalizeColorValue = value => {
        let match = String(value || "").trim().match(/^rgba?\((.*)\)$/i);
        if(!match) return String(value || "").trim().toLowerCase();
        let channels = match[1].replace(/,/g, " ").replace(/\s*\/\s*/g, " / ").trim().split(/\s+/);
        if(channels.length === 4 && !channels.includes("/")) channels.splice(3, 0, "/");
        return "rgb(" + channels.join(" ") + ")";
    };
    let inspectUseSite = (root, element, selector, property) => {
        let matches = getOutputRules(root).filter(rule =>
            rule.selectorText === selector &&
            rule.style.getPropertyValue(property).trim() !== ""
        );
        let outputValue = matches.length === 1
            ? matches[0].style.getPropertyValue(property).trim()
            : "";
        let aliasName = outputValue.match(/var\(\s*(--ldm-[\w-]+)/)?.[1] || null;
        let computedStyle = element ? getComputedStyle(element) : null;
        let aliasValue = aliasName && computedStyle
            ? computedStyle.getPropertyValue(aliasName).trim()
            : "";
        let computedValue = computedStyle
            ? computedStyle.getPropertyValue(property).trim()
            : "";
        return {
            selector,
            property,
            outputRuleCount: matches.length,
            outputValue,
            aliasName,
            aliasValue,
            computedValue,
            normalizedAliasValue: normalizeColorValue(aliasValue),
            normalizedComputedValue: normalizeColorValue(computedValue),
            resolved: matches.length === 1 &&
                !!aliasName &&
                aliasValue !== "" &&
                computedValue !== "" &&
                normalizeColorValue(computedValue) === normalizeColorValue(aliasValue)
        };
    };
    let getAliasDefinitionOutputCount = (root, aliasName) => aliasName
        ? getOutputRules(root).filter(rule => rule.style.getPropertyValue(aliasName).trim() !== "").length
        : 0;
    let inspectInlineUseSite = (element, property) => {
        let outputValue = element?.style?.getPropertyValue(property).trim() || "";
        let aliasName = outputValue.match(/var\(\s*(--ldm-[\w-]+)/)?.[1] || null;
        let computedStyle = element ? getComputedStyle(element) : null;
        let aliasValue = aliasName && computedStyle
            ? computedStyle.getPropertyValue(aliasName).trim()
            : "";
        let computedValue = computedStyle
            ? computedStyle.getPropertyValue(property).trim()
            : "";
        return { outputValue, aliasName, aliasValue, computedValue,
            normalizedAliasValue: normalizeColorValue(aliasValue),
            normalizedComputedValue: normalizeColorValue(computedValue),
            resolved: !!aliasName && aliasValue !== "" && computedValue !== "" &&
                normalizeColorValue(computedValue) === normalizeColorValue(aliasValue) };
    };

    let addAdoptedSheet = (root, sheet) => {
        let current = Array.from(root.adoptedStyleSheets || []);
        if(!current.includes(sheet)) root.adoptedStyleSheets = [...current, sheet];
    };
    let findStyleRule = (sheet, selector) =>
        Array.from(sheet?.cssRules || []).find(rule => rule?.selectorText === selector) || null;
    let captureCoreSites = () => ({
        documentColor: inspectUseSite(document, documentColorTarget,
            ".co492-document-color-" + suffix, "color"),
        documentNonColor: inspectUseSite(document, documentNonColorTarget,
            ".co492-document-noncolor-" + suffix, "color"),
        parentColor: inspectUseSite(parentRoot, parentColorTarget,
            ".co492-shadow-color-" + suffix, "color"),
        parentNonColor: inspectUseSite(parentRoot, parentNonColorTarget,
            ".co492-shadow-noncolor-" + suffix, "color"),
        childColor: inspectUseSite(childRoot, childColorTarget,
            ".co492-shadow-color-" + suffix, "color"),
        childNonColor: inspectUseSite(childRoot, childNonColorTarget,
            ".co492-shadow-noncolor-" + suffix, "color")
    });
    let coreSitesResolved = sites => Object.values(sites).every(site => site.resolved);
    let signature = sites => JSON.stringify(Object.values(sites).map(site => site.aliasValue));
    let cleanup = () => {
        try {
            if(parentRootReadyHandler) parentHost?.removeEventListener("ldm-root-v1-root-ready", parentRootReadyHandler);
            if(childRootReadyHandler) childHost?.removeEventListener("ldm-root-v1-root-ready", childRootReadyHandler);
            if(colorMutationDirtyListener) window.removeEventListener("ldm-sheet-dirty-v1-event", colorMutationDirtyListener);
            for(let item of rootLifecycleListeners) {
                item.target.removeEventListener(item.eventType, item.handler, true);
            }
            rootLifecycleListeners.length = 0;
        } catch(error) {}
        for(let propertyName of cleanupDocumentRootInlineProperties) {
            try { document.documentElement?.style?.removeProperty(propertyName); } catch(error) {}
        }
        cleanupDocumentRootInlineProperties.length = 0;
        for(let element of targetedElements) {
            try { element.remove(); } catch(error) {}
        }
        targetedElements.length = 0;
        try {
            if(sharedSheet && Array.isArray(document.adoptedStyleSheets)) {
                document.adoptedStyleSheets = Array.from(document.adoptedStyleSheets)
                    .filter(sheet => sheet !== sharedSheet);
            }
        } catch(error) {}
        try { parentHost?.remove(); } catch(error) {}
        if(state) state.cleaned = true;
    };

    state = {
        suffix,
        report,
        sharedSheet: null,
        privateSheetA: null,
        privateSheetB: null,
        parentHost: null,
        childHost: null,
        documentRoot: document,
        parentRoot: null,
        childRoot: null,
        cleanup
    };
    globalThis.__LDM_CO496_SOURCE_ANALYSIS_CORRECTNESS__ = state;

    try {
        report.stage = "fixture-setup";
        documentColorTarget = document.createElement("div");
        documentColorTarget.className = "co492-document-color-" + suffix;
        documentNonColorTarget = document.createElement("div");
        documentNonColorTarget.className = "co492-document-noncolor-" + suffix;
        documentLateTarget = document.createElement("div");
        documentLateTarget.className = "co492-late-consumer-" + suffix;
        documentAlphaSheetTarget = document.createElement("div");
        documentAlphaSheetTarget.className = "co492-alpha-sheet-consumer-" + suffix;
        alphaTargets = {
            document: document.createElement("div"),
            parent: document.createElement("div"),
            child: document.createElement("div")
        };
        for(let target of Object.values(alphaTargets)) {
            target.style.setProperty("color", "var(" + alphaColorName + ")");
            targetedElements.push(target);
        }
        inlineOnlyAlphaTarget = document.createElement("div");
        inlineOnlyAlphaTarget.setAttribute("data-co496-inline-closure-target", "r20");
        inlineOnlyAlphaTarget.style.setProperty("color", "var(" + inlineOnlyAlphaColorName + ")");
        targetedElements.push(inlineOnlyAlphaTarget);
        cssPropertyTarget = document.createElement("div");
        cssPropertyTarget.style.setProperty("color", "var(" + cssPropertyName + ")");
        targetedElements.push(cssPropertyTarget);
        jsPropertyTarget = document.createElement("div");
        jsPropertyTarget.style.setProperty("color", "var(" + jsPropertyName + ")");
        targetedElements.push(jsPropertyTarget);

        parentHost = document.createElement("div");
        parentHost.className = "co492-parent-host-" + suffix;
        parentHost.style.setProperty("--co492-inline-color", "rgb(34 135 80)");
        childHost = document.createElement("div");
        childHost.className = "co492-child-host-" + suffix;
        childHost.style.setProperty("--co492-inline-color", "rgb(185 75 45)");

        parentColorTarget = document.createElement("div");
        parentColorTarget.className = "co492-shadow-color-" + suffix;
        parentNonColorTarget = document.createElement("div");
        parentNonColorTarget.className = "co492-shadow-noncolor-" + suffix;
        parentPrivateTarget = document.createElement("div");
        parentPrivateTarget.className = "co492-private-consumer-" + suffix;
        parentLateTarget = document.createElement("div");
        parentLateTarget.className = "co492-late-consumer-" + suffix;
        parentInlineTarget = document.createElement("div");
        parentInlineTarget.style.setProperty("color", "var(--co492-inline-color)");

        childColorTarget = document.createElement("div");
        childColorTarget.className = "co492-shadow-color-" + suffix;
        childNonColorTarget = document.createElement("div");
        childNonColorTarget.className = "co492-shadow-noncolor-" + suffix;
        childPrivateTarget = document.createElement("div");
        childPrivateTarget.className = "co492-private-consumer-" + suffix;
        childLateTarget = document.createElement("div");
        childLateTarget.className = "co492-late-consumer-" + suffix;
        childInlineTarget = document.createElement("div");
        childInlineTarget.style.setProperty("color", "var(--co492-inline-color)");

        sharedSheet = new CSSStyleSheet();
        sharedSheet.replaceSync([
            ":root {",
            "  " + alphaName + ": 0.35;",
            "  " + alphaColorName + ": rgb(45 105 165 / var(" + alphaName + "));",
            "  " + inlineOnlyAlphaName + ": 0.27;",
            "  " + inlineOnlyAlphaColorName + ": rgb(74 132 190 / var(" + inlineOnlyAlphaName + "));",
            "  " + lateInlineOnlyAlphaName + ": 0.31;",
            "  " + lateInlineOnlyAlphaColorName + ": rgb(62 124 182 / var(" + lateInlineOnlyAlphaName + "));",
            "  " + cssPropertyName + ": rgb(72 118 164);",
            "  " + jsPropertyName + ": rgb(58 98 138);",
            "  --co492-shared-primary: rgb(35 100 165);",
            "  --co492-shared-alternate: rgb(25 155 90);",
            "  --co492-shared-bridge: var(--co492-shared-primary);",
            "  --co492-shared-channel: 24 76 132;",
            "  --co492-shared-channel-bridge: var(--co492-shared-channel);",
            "  --co492-shared-channel-alt: 18 145 82;",
            "  --co492-shared-channel-alt-bridge: var(--co492-shared-channel-alt);",
            "  --co492-shared-channel-color: rgb(var(--co492-shared-channel-bridge));",
            "  --co492-shared-channel-color-alt: rgb(var(--co492-shared-channel-alt-bridge));",
            "  --co492-shared-channel-color-bridge: var(--co492-shared-channel-color);",
            "}",
            ":host {",
            "  " + alphaName + ": 0.65;",
            "  " + alphaColorName + ": rgb(165 105 45 / var(" + alphaName + "));",
            "  " + inlineOnlyAlphaName + ": 0.73;",
            "  " + inlineOnlyAlphaColorName + ": rgb(190 132 74 / var(" + inlineOnlyAlphaName + "));",
            "  " + lateInlineOnlyAlphaName + ": 0.69;",
            "  " + lateInlineOnlyAlphaColorName + ": rgb(182 124 62 / var(" + lateInlineOnlyAlphaName + "));",
            "  " + cssPropertyName + ": rgb(164 118 72);",
            "  " + jsPropertyName + ": rgb(138 98 58);",
            "  --co492-shared-primary: rgb(145 65 95);",
            "  --co492-shared-alternate: rgb(180 130 35);",
            "  --co492-shared-bridge: var(--co492-shared-primary);",
            "  --co492-shared-channel: 110 45 75;",
            "  --co492-shared-channel-bridge: var(--co492-shared-channel);",
            "  --co492-shared-channel-alt: 145 35 105;",
            "  --co492-shared-channel-alt-bridge: var(--co492-shared-channel-alt);",
            "  --co492-shared-channel-color: rgb(var(--co492-shared-channel-bridge));",
            "  --co492-shared-channel-color-alt: rgb(var(--co492-shared-channel-alt-bridge));",
            "  --co492-shared-channel-color-bridge: var(--co492-shared-channel-color);",
            "}",
            ".co492-document-color-" + suffix + " { color: var(--co492-shared-bridge); }",
            ".co492-document-noncolor-" + suffix + " { color: var(--co492-shared-channel-color-bridge); }",
            ".co492-shadow-color-" + suffix + " { color: var(--co492-shared-bridge); }",
            ".co492-shadow-noncolor-" + suffix + " { color: var(--co492-shared-channel-color-bridge); }",
            ".co492-late-consumer-" + suffix + " { color: var(--co492-late-color); }",
            ".co492-alpha-sheet-consumer-" + suffix + " { color: var(" + alphaColorName + "); }"
        ].join("\n"));
        privateSheetA = new CSSStyleSheet();
        privateSheetA.replaceSync(
            ":host { --co492-private-color: rgb(32 142 84); }" +
            ".co492-private-consumer-" + suffix + " { color: var(--co492-private-color); }"
        );
        privateSheetB = new CSSStyleSheet();
        privateSheetB.replaceSync(
            ":host { --co492-private-color: rgb(178 92 35); }" +
            ".co492-private-consumer-" + suffix + " { color: var(--co492-private-color); }"
        );

        rootRule = findStyleRule(sharedSheet, ":root");
        hostRule = findStyleRule(sharedSheet, ":host");
        if(!rootRule || !hostRule) throw new Error("Shared Sheet :root / :host source Rules were not created.");

        document.body.append(
            documentColorTarget, documentNonColorTarget, documentLateTarget,
            alphaTargets.document, inlineOnlyAlphaTarget, documentAlphaSheetTarget,
            cssPropertyTarget, jsPropertyTarget, parentHost
        );

        parentRootReadyHandler = rootReadyHandler(parentHost, value => parentRootReady = value);
        childRootReadyHandler = rootReadyHandler(childHost, value => childRootReady = value);
        document.adoptedStyleSheets = [
            ...Array.from(document.adoptedStyleSheets || []),
            sharedSheet
        ];

        parentHost.addEventListener("ldm-root-v1-root-ready", parentRootReadyHandler);
        addRootLifecycleListener(parentHost, "ldm-root-v1-root-captured", "parent-host");
        addRootLifecycleListener(parentHost, "ldm-root-v1-register", "parent-host");
        addRootLifecycleListener(parentHost, "ldm-root-v1-root-ready", "parent-host");
        parentRoot = parentHost.attachShadow({ mode: "open" });
        addRootLifecycleListener(parentRoot, "ldm-root-v1-root-captured", "parent-root");
        parentRoot.append(
            parentColorTarget, parentNonColorTarget, parentPrivateTarget, parentLateTarget,
            parentInlineTarget, alphaTargets.parent, childHost
        );

        childHost.addEventListener("ldm-root-v1-root-ready", childRootReadyHandler);
        addRootLifecycleListener(childHost, "ldm-root-v1-root-captured", "child-host");
        addRootLifecycleListener(childHost, "ldm-root-v1-register", "child-host");
        addRootLifecycleListener(childHost, "ldm-root-v1-root-ready", "child-host");
        childRoot = childHost.attachShadow({ mode: "open" });
        childRoot.append(
            childColorTarget, childNonColorTarget, childPrivateTarget, childLateTarget,
            childInlineTarget, alphaTargets.child
        );

        addAdoptedSheet(parentRoot, sharedSheet);
        addAdoptedSheet(parentRoot, privateSheetA);
        addAdoptedSheet(childRoot, sharedSheet);
        addAdoptedSheet(childRoot, privateSheetB);

        state.sharedSheet = sharedSheet;
        state.privateSheetA = privateSheetA;
        state.privateSheetB = privateSheetB;
        state.parentHost = parentHost;
        state.childHost = childHost;
        state.parentRoot = parentRoot;
        state.childRoot = childRoot;

        report.stage = "root-ready";
        let rootsReady = await waitUntil(
            () => parentRootReady && childRootReady,
            3000
        );
        if(!rootsReady) throw new Error("Parent / Child ShadowRoot registration did not become ready.");

        report.stage = "initial-output";
        let initial = await waitUntil(() => {
            let sites = captureCoreSites();
            let parentPrivate = inspectUseSite(parentRoot, parentPrivateTarget,
                ".co492-private-consumer-" + suffix, "color");
            let childPrivate = inspectUseSite(childRoot, childPrivateTarget,
                ".co492-private-consumer-" + suffix, "color");
            let parentInline = inspectInlineUseSite(parentInlineTarget, "color");
            let childInline = inspectInlineUseSite(childInlineTarget, "color");
            if(!coreSitesResolved(sites) || !parentPrivate.resolved || !childPrivate.resolved ||
                !childInline.resolved) return null;
            return { sites, parentPrivate, childPrivate, parentInline, childInline };
        }, 3000);
        if(!initial) throw new Error("Initial Document / nested ShadowRoot Color and Non-Color outputs did not resolve.");

        report.initial = {
            sharedSheetAdoptedByDocument: Array.from(document.adoptedStyleSheets || []).includes(sharedSheet),
            sharedSheetAdoptedByParentRoot: Array.from(parentRoot.adoptedStyleSheets || []).includes(sharedSheet),
            sharedSheetAdoptedByChildRoot: Array.from(childRoot.adoptedStyleSheets || []).includes(sharedSheet),
            coreSites: initial.sites,
            parentPrivate: initial.parentPrivate,
            childPrivate: initial.childPrivate,
            parentInheritedHostInline: initial.parentInline,
            childInheritedHostInline: initial.childInline
        };

        report.stage = "alpha-variable-preservation";
        let inspectAlphaSite = (element, currentAlphaName = alphaName, currentAlphaColorName = alphaColorName) => {
            let site = inspectInlineUseSite(element, "color");
            let computedStyle = element ? getComputedStyle(element) : null;
            return {
                ...site,
                connected: element?.isConnected === true,
                inlineStyleValue: element?.style?.getPropertyValue("color").trim() || "",
                inlineStyleCssText: element?.style?.cssText || "",
                sourceAlphaValue: computedStyle?.getPropertyValue(currentAlphaName).trim() || "",
                sourceColorValue: computedStyle?.getPropertyValue(currentAlphaColorName).trim() || ""
            };
        };
        let readAlphaSites = () => ({
            document: inspectAlphaSite(alphaTargets.document),
            parent: inspectAlphaSite(alphaTargets.parent),
            child: inspectAlphaSite(alphaTargets.child)
        });
        let alphaSites = await waitUntil(() => {
            let sites = readAlphaSites();
            return Object.values(sites).every(site =>
                !!site.aliasName && /^var\(\s*--ldm-/.test(site.outputValue)
            ) ? sites : null;
        }, 3000);
        alphaSites ||= readAlphaSites();
        let inlineOnlyAlphaSite = await waitUntil(() => {
            let site = inspectAlphaSite(inlineOnlyAlphaTarget, inlineOnlyAlphaName, inlineOnlyAlphaColorName);
            return site.aliasName ? site : null;
        }, 3000);
        inlineOnlyAlphaSite ||= inspectAlphaSite(
            inlineOnlyAlphaTarget,
            inlineOnlyAlphaName,
            inlineOnlyAlphaColorName
        );
        report.alphaVariablePreservationDiagnostic = alphaSites;
        let documentAlphaSheetConsumer = await waitUntil(() => {
            let site = inspectUseSite(
                document,
                documentAlphaSheetTarget,
                ".co492-alpha-sheet-consumer-" + suffix,
                "color"
            );
            return site.aliasName ? site : null;
        }, 1000);

        let inspectRootAlphaOutput = (
            root,
            aliasName,
            sourceAlphaName = alphaName,
            sourceAlphaColorName = alphaColorName
        ) => {
            let sheets = getOutputSheets(root);
            let rules = getOutputRules(root);
            let aliasDefinitionRules = aliasName
                ? rules.filter(rule => rule.style.getPropertyValue(aliasName).trim() !== "")
                : [];
            let alphaReferencePattern = new RegExp("var\\(\\s*" + sourceAlphaName + "\\s*\\)", "g");
            let relevantRules = rules.map(rule => ({
                selector: rule.selectorText || rule.keyText || null,
                cssText: rule.style?.cssText || "",
                aliasValue: aliasName ? rule.style.getPropertyValue(aliasName).trim() : ""
            })).filter(rule => rule.aliasValue ||
                rule.cssText.includes(sourceAlphaName) ||
                rule.cssText.includes(sourceAlphaColorName));
            return {
                outputSheetCount: sheets.length,
                outputSheets: sheets.map((sheet, index) => ({
                    index,
                    ruleCount: sheet.cssRules?.length ?? null,
                    marker: sheet.cssRules?.[0]?.style
                        ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || ""
                })),
                outputRuleCount: rules.length,
                aliasDefinitionCount: aliasDefinitionRules.length,
                aliasDefinitions: aliasDefinitionRules.map(rule => ({
                    selector: rule.selectorText || rule.keyText || null,
                    value: rule.style.getPropertyValue(aliasName).trim(),
                    cssText: rule.style.cssText,
                    alphaReferenceCount:
                        (rule.style.getPropertyValue(aliasName).match(alphaReferencePattern) || []).length
                })),
                relevantRules: relevantRules.slice(0, 40)
            };
        };
        let alphaOutputByRoot = {
            document: inspectRootAlphaOutput(document, alphaSites.document.aliasName),
            parent: inspectRootAlphaOutput(parentRoot, alphaSites.parent.aliasName),
            child: inspectRootAlphaOutput(childRoot, alphaSites.child.aliasName)
        };
        let alphaRawValues = {
            document: alphaOutputByRoot.document.aliasDefinitions.map(item => item.value),
            parent: alphaOutputByRoot.parent.aliasDefinitions.map(item => item.value),
            child: alphaOutputByRoot.child.aliasDefinitions.map(item => item.value)
        };
        let alphaPreservedByRoot = Object.fromEntries(Object.entries(alphaOutputByRoot).map(([rootName, output]) => [
            rootName,
            output.aliasDefinitionCount > 0 &&
            output.aliasDefinitions.every(item => item.alphaReferenceCount === 1)
        ]));
        let inlineOnlyAlphaOutput = inspectRootAlphaOutput(
            document,
            inlineOnlyAlphaSite.aliasName,
            inlineOnlyAlphaName,
            inlineOnlyAlphaColorName
        );
        report.documentInlineOnlyAlphaDefinition = {
            sourceAlphaName: inlineOnlyAlphaName,
            sourceColorName: inlineOnlyAlphaColorName,
            useSite: inlineOnlyAlphaSite,
            output: inlineOnlyAlphaOutput,
            pass: inlineOnlyAlphaSite.resolved &&
                inlineOnlyAlphaOutput.aliasDefinitionCount > 0 &&
                inlineOnlyAlphaOutput.aliasDefinitions.every(item => item.alphaReferenceCount === 1)
        };
        report.alphaVariablePreservation = {
            alphaName,
            sites: alphaSites,
            documentSheetConsumer: documentAlphaSheetConsumer ||
                inspectUseSite(document, documentAlphaSheetTarget,
                    ".co492-alpha-sheet-consumer-" + suffix, "color"),
            outputByRoot: alphaOutputByRoot,
            rawAliasDefinitionValues: alphaRawValues,
            preservedByRoot: alphaPreservedByRoot,
            resolvedByRoot: Object.fromEntries(Object.entries(alphaSites).map(([rootName, site]) => [
                rootName,
                site.resolved
            ])),
            pass: Object.values(alphaPreservedByRoot).every(Boolean)
        };
        report.documentConsumerModeComparison = {
            ruleBacked: {
                sheetConsumerResolved: report.alphaVariablePreservation.documentSheetConsumer.resolved,
                inlineConsumerResolved: alphaSites.document.resolved,
                aliasDefinitionCount: alphaOutputByRoot.document.aliasDefinitionCount
            },
            inlineOnly: {
                inlineConsumerResolved: inlineOnlyAlphaSite.resolved,
                aliasDefinitionCount: inlineOnlyAlphaOutput.aliasDefinitionCount,
                aliasName: inlineOnlyAlphaSite.aliasName,
                aliasValue: inlineOnlyAlphaSite.aliasValue,
                computedValue: inlineOnlyAlphaSite.computedValue
            }
        };

        report.stage = "document-inline-only-neutral-sheet-mutation";
        let neutralClass = "co496-r18-neutral-sheet-mutation-" + suffix;
        let neutralTarget = document.createElement("div");
        neutralTarget.className = neutralClass;
        document.body.append(neutralTarget);
        targetedElements.push(neutralTarget);
        // Use an unrelated color declaration because non-color-only rules are not emitted to LDM Output.
        let neutralRuleIndex = sharedSheet.insertRule(
            "." + neutralClass + " { color: rgb(13 57 101); }",
            sharedSheet.cssRules.length
        );
        let neutralRuleProcessed = await waitUntil(() => {
            let rule = getOutputRules(document).find(item =>
                item.selectorText === "." + neutralClass &&
                item.style.getPropertyValue("color").trim() !== ""
            );
            return rule ? {
                selector: rule.selectorText,
                color: rule.style.getPropertyValue("color").trim()
            } : null;
        }, 3000);
        let inlineOnlyAfterNeutralMutation = inspectAlphaSite(
            inlineOnlyAlphaTarget,
            inlineOnlyAlphaName,
            inlineOnlyAlphaColorName
        );
        let inlineOnlyOutputAfterNeutralMutation = inspectRootAlphaOutput(
            document,
            inlineOnlyAfterNeutralMutation.aliasName,
            inlineOnlyAlphaName,
            inlineOnlyAlphaColorName
        );
        report.documentInlineOnlyNeutralSheetMutation = {
            sourceRuleInserted: true,
            sourceRuleIndex: neutralRuleIndex,
            neutralRuleProcessed: neutralRuleProcessed || null,
            inlineConsumer: inlineOnlyAfterNeutralMutation,
            output: inlineOnlyOutputAfterNeutralMutation,
            pass: neutralRuleProcessed !== null &&
                inlineOnlyAfterNeutralMutation.resolved === true &&
                inlineOnlyOutputAfterNeutralMutation.aliasDefinitionCount > 0 &&
                inlineOnlyOutputAfterNeutralMutation.aliasDefinitions.every(item =>
                    item.alphaReferenceCount === 1
                )
        };
        sharedSheet.deleteRule(neutralRuleIndex);
        await waitUntil(() => !getOutputRules(document).some(item =>
            item.selectorText === "." + neutralClass
        ), 3000);

        report.stage = "document-inline-only-late-consumer-addition";
        let lateInlineOnlyAlphaTarget = document.createElement("div");
        lateInlineOnlyAlphaTarget.style.setProperty(
            "color",
            "var(" + lateInlineOnlyAlphaColorName + ")"
        );
        document.body.append(lateInlineOnlyAlphaTarget);
        targetedElements.push(lateInlineOnlyAlphaTarget);
        let lateInlineOnlyConsumerResult = await waitUntil(() => {
            let inlineConsumer = inspectAlphaSite(
                lateInlineOnlyAlphaTarget,
                lateInlineOnlyAlphaName,
                lateInlineOnlyAlphaColorName
            );
            let output = inspectRootAlphaOutput(
                document,
                inlineConsumer.aliasName,
                lateInlineOnlyAlphaName,
                lateInlineOnlyAlphaColorName
            );
            return inlineConsumer.resolved && output.aliasDefinitionCount > 0
                ? { inlineConsumer, output }
                : null;
        }, 3000);
        let lateInlineOnlyConsumer = lateInlineOnlyConsumerResult?.inlineConsumer ||
            inspectAlphaSite(
                lateInlineOnlyAlphaTarget,
                lateInlineOnlyAlphaName,
                lateInlineOnlyAlphaColorName
            );
        let lateInlineOnlyOutput = lateInlineOnlyConsumerResult?.output ||
            inspectRootAlphaOutput(
                document,
                lateInlineOnlyConsumer.aliasName,
                lateInlineOnlyAlphaName,
                lateInlineOnlyAlphaColorName
            );
        report.documentInlineOnlyLateConsumerAddition = {
            inlineConsumer: lateInlineOnlyConsumer,
            output: lateInlineOnlyOutput,
            originalInlineOnlyConsumerAfterLateAddition: inspectAlphaSite(
                inlineOnlyAlphaTarget,
                inlineOnlyAlphaName,
                inlineOnlyAlphaColorName
            ),
            pass: lateInlineOnlyConsumer.resolved === true &&
                lateInlineOnlyOutput.aliasDefinitionCount > 0 &&
                lateInlineOnlyOutput.aliasDefinitions.every(item =>
                    item.alphaReferenceCount === 1
                )
        };

        report.stage = "document-inline-only-consumer-self-mutation";
        let inlineOnlyMutationValue = "var(" + inlineOnlyAlphaColorName +
            ", rgb(19 29 39))";
        inlineOnlyAlphaTarget.style.setProperty("color", inlineOnlyMutationValue);
        let inlineOnlyConsumerMutation = await waitUntil(() => {
            let inlineConsumer = inspectAlphaSite(
                inlineOnlyAlphaTarget,
                inlineOnlyAlphaName,
                inlineOnlyAlphaColorName
            );
            let output = inspectRootAlphaOutput(
                document,
                inlineConsumer.aliasName,
                inlineOnlyAlphaName,
                inlineOnlyAlphaColorName
            );
            let inlineStyleValue = inlineOnlyAlphaTarget.style.getPropertyValue("color").trim();
            return inlineConsumer.resolved && output.aliasDefinitionCount > 0 &&
                inlineStyleValue.includes(inlineConsumer.aliasName || "__missing_alias__")
                ? { inlineConsumer, output, inlineStyleValue }
                : null;
        }, 3000);
        let inlineOnlyMutationConsumer = inlineOnlyConsumerMutation?.inlineConsumer ||
            inspectAlphaSite(
                inlineOnlyAlphaTarget,
                inlineOnlyAlphaName,
                inlineOnlyAlphaColorName
            );
        let inlineOnlyMutationOutput = inlineOnlyConsumerMutation?.output ||
            inspectRootAlphaOutput(
                document,
                inlineOnlyMutationConsumer.aliasName,
                inlineOnlyAlphaName,
                inlineOnlyAlphaColorName
            );
        report.documentInlineOnlyConsumerSelfMutation = {
            requestedInlineValue: inlineOnlyMutationValue,
            actualInlineStyleValue: inlineOnlyAlphaTarget.style.getPropertyValue("color").trim(),
            inlineConsumer: inlineOnlyMutationConsumer,
            output: inlineOnlyMutationOutput,
            pass: inlineOnlyMutationConsumer.resolved === true &&
                inlineOnlyMutationOutput.aliasDefinitionCount > 0 &&
                inlineOnlyMutationOutput.aliasDefinitions.every(item =>
                    item.alphaReferenceCount === 1
                )
        };

        report.stage = "document-alpha-definition-source-isolation";
        let r18StyleAlphaName = "--co496-r18-style-alpha-" + suffix;
        let r18StyleColorName = "--co496-r18-style-color-" + suffix;
        let r18StylePlainColorName = "--co496-r18-style-plain-color-" + suffix;
        let r18StyleSentinelColorName = "--co496-r18-style-sentinel-color-" + suffix;
        let r18InlineAlphaName = "--co496-r18-inline-alpha-" + suffix;
        let r18InlineColorName = "--co496-r18-inline-color-" + suffix;
        let r18StyleSentinelClass = "co496-r18-sheet-sentinel-" + suffix;
        let beforeOutputSheetMarkers = getOutputSheets(document).map(sheet =>
            sheet.cssRules?.[0]?.style?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || ""
        );
        let r18StyleElement = document.createElement("style");
        r18StyleElement.textContent = ":root { " +
            r18StyleAlphaName + ": 0.42; " +
            r18StyleColorName + ": rgb(45 105 165 / var(" + r18StyleAlphaName + ")); " +
            r18StylePlainColorName + ": rgb(66 122 178); " +
            r18StyleSentinelColorName + ": rgb(13 57 101); } " +
            ":host { " +
            r18StyleAlphaName + ": 0.66; " +
            r18StyleColorName + ": rgb(165 105 45 / var(" + r18StyleAlphaName + ")); " +
            r18StylePlainColorName + ": rgb(178 122 66); } " +
            "." + r18StyleSentinelClass + " { color: var(" + r18StyleSentinelColorName + "); } " +
            ".co496-r18-sheet-plain-" + suffix + " { color: var(" + r18StylePlainColorName + "); } " +
            ".co496-r18-sheet-alpha-" + suffix + " { color: var(" + r18StyleColorName + "); }";
        document.head.append(r18StyleElement);
        targetedElements.push(r18StyleElement);

        let r18StyleAlphaTarget = document.createElement("div");
        r18StyleAlphaTarget.style.setProperty("color", "var(" + r18StyleColorName + ")");
        document.body.append(r18StyleAlphaTarget);
        targetedElements.push(r18StyleAlphaTarget);

        let r18StylePlainTarget = document.createElement("div");
        r18StylePlainTarget.style.setProperty("color", "var(" + r18StylePlainColorName + ")");
        document.body.append(r18StylePlainTarget);
        targetedElements.push(r18StylePlainTarget);

        document.documentElement.style.setProperty(r18InlineAlphaName, "0.57");
        document.documentElement.style.setProperty(
            r18InlineColorName,
            "rgb(165 105 45 / var(" + r18InlineAlphaName + "))"
        );
        cleanupDocumentRootInlineProperties.push(r18InlineAlphaName, r18InlineColorName);

        let r18InlineTarget = document.createElement("div");
        r18InlineTarget.style.setProperty("color", "var(" + r18InlineColorName + ")");
        document.body.append(r18InlineTarget);
        targetedElements.push(r18InlineTarget);

        let r18StyleSentinelTarget = document.createElement("div");
        r18StyleSentinelTarget.className = r18StyleSentinelClass;
        document.body.append(r18StyleSentinelTarget);
        targetedElements.push(r18StyleSentinelTarget);

        let r18StylePlainSheetClass = "co496-r18-sheet-plain-" + suffix;
        let r18StyleAlphaSheetClass = "co496-r18-sheet-alpha-" + suffix;
        let r18StylePlainSheetTarget = document.createElement("div");
        r18StylePlainSheetTarget.className = r18StylePlainSheetClass;
        document.body.append(r18StylePlainSheetTarget);
        targetedElements.push(r18StylePlainSheetTarget);

        let r18StyleAlphaSheetTarget = document.createElement("div");
        r18StyleAlphaSheetTarget.className = r18StyleAlphaSheetClass;
        document.body.append(r18StyleAlphaSheetTarget);
        targetedElements.push(r18StyleAlphaSheetTarget);

        let inspectDocumentDefinition = (element, sourceAlphaName, sourceColorName) => {
            let site = inspectInlineUseSite(element, "color");
            let computedStyle = element ? getComputedStyle(element) : null;
            let aliasDefinitions = site.aliasName
                ? getOutputRules(document).filter(rule =>
                    rule.style.getPropertyValue(site.aliasName).trim() !== ""
                ).map(rule => ({
                    selector: rule.selectorText || rule.keyText || null,
                    value: rule.style.getPropertyValue(site.aliasName).trim(),
                    cssText: rule.style.cssText,
                    alphaReferenceCount: sourceAlphaName
                        ? (
                            rule.style.getPropertyValue(site.aliasName).match(
                                new RegExp("var\\(\\s*" + sourceAlphaName + "\\s*\\)", "g")
                            ) || []
                        ).length
                        : null
                }))
                : [];
            return {
                connected: element?.isConnected === true,
                sourceAlphaName: sourceAlphaName || null,
                sourceColorName,
                sourceAlphaValue: sourceAlphaName
                    ? computedStyle?.getPropertyValue(sourceAlphaName).trim() || ""
                    : null,
                sourceColorValue: computedStyle?.getPropertyValue(sourceColorName).trim() || "",
                useSite: site,
                aliasDefinitionCount: aliasDefinitions.length,
                aliasDefinitions
            };
        };
        let inspectStyleSheetSentinel = () => inspectUseSite(
            document,
            r18StyleSentinelTarget,
            "." + r18StyleSentinelClass,
            "color"
        );
        let r18SheetProcessing = await waitUntil(() => {
            let site = inspectStyleSheetSentinel();
            return site.resolved ? site : null;
        }, 3000);
        let inspectR11SheetConsumer = (element, selector) => {
            let site = inspectUseSite(document, element, selector, "color");
            return {
                ...site,
                aliasDefinitionCount: getAliasDefinitionOutputCount(document, site.aliasName)
            };
        };
        let [r18StylePlainSheetConsumer, r18StyleAlphaSheetConsumer] = await Promise.all([
            waitUntil(() => {
                let site = inspectR11SheetConsumer(r18StylePlainSheetTarget, "." + r18StylePlainSheetClass);
                return site.resolved && site.aliasDefinitionCount > 0 ? site : null;
            }, 3000),
            waitUntil(() => {
                let site = inspectR11SheetConsumer(r18StyleAlphaSheetTarget, "." + r18StyleAlphaSheetClass);
                return site.resolved && site.aliasDefinitionCount > 0 ? site : null;
            }, 3000)
        ]);
        let [r18StyleResult, r18PlainResult, r18InlineResult] = await Promise.all([
            waitUntil(() => {
                let result = inspectDocumentDefinition(
                    r18StyleAlphaTarget, r18StyleAlphaName, r18StyleColorName
                );
                return result.useSite.aliasName ? result : null;
            }, 3000),
            waitUntil(() => {
                let result = inspectDocumentDefinition(
                    r18StylePlainTarget, null, r18StylePlainColorName
                );
                return result.useSite.aliasName ? result : null;
            }, 3000),
            waitUntil(() => {
                let result = inspectDocumentDefinition(
                    r18InlineTarget, r18InlineAlphaName, r18InlineColorName
                );
                return result.useSite.aliasName ? result : null;
            }, 3000)
        ]);
        let afterOutputSheetMarkers = getOutputSheets(document).map(sheet =>
            sheet.cssRules?.[0]?.style?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || ""
        );
        let r18StyleSheetPresent = !!r18StyleElement.sheet &&
            Array.from(document.styleSheets).includes(r18StyleElement.sheet);
        report.documentAlphaDefinitionSourceIsolation = {
            sourceSheet: {
                connected: r18StyleElement.isConnected === true,
                presentInDocumentStyleSheets: r18StyleSheetPresent,
                cssRuleCount: r18StyleElement.sheet?.cssRules?.length ?? null,
                sourceSheetProcessingConfirmed: !!r18SheetProcessing &&
                    getAliasDefinitionOutputCount(document, r18SheetProcessing.aliasName) > 0,
                sentinelAliasDefinitionCount: r18SheetProcessing
                    ? getAliasDefinitionOutputCount(document, r18SheetProcessing.aliasName)
                    : 0,
                sentinel: r18SheetProcessing || inspectStyleSheetSentinel(),
                beforeOutputSheetMarkers,
                afterOutputSheetMarkers
            },
            adoptedConstructedSheet: {
                sourceAlphaName: alphaName,
                sourceColorName: alphaColorName,
                useSite: alphaSites.document,
                aliasDefinitionCount: alphaOutputByRoot.document.aliasDefinitionCount,
                aliasDefinitions: alphaOutputByRoot.document.aliasDefinitions
            },
            documentStyleAlphaDefinition: r18StyleResult ||
                inspectDocumentDefinition(r18StyleAlphaTarget, r18StyleAlphaName, r18StyleColorName),
            documentStylePlainDefinition: r18PlainResult ||
                inspectDocumentDefinition(r18StylePlainTarget, null, r18StylePlainColorName),
            documentStyleAlphaSheetConsumer: r18StyleAlphaSheetConsumer ||
                inspectR11SheetConsumer(r18StyleAlphaSheetTarget, "." + r18StyleAlphaSheetClass),
            documentStylePlainSheetConsumer: r18StylePlainSheetConsumer ||
                inspectR11SheetConsumer(r18StylePlainSheetTarget, "." + r18StylePlainSheetClass),
            documentStyleHostDuplicateMode: {
                sourceHasRootAndHostRules: Array.from(r18StyleElement.sheet?.cssRules || [])
                    .some(rule => rule.selectorText === ":root") &&
                    Array.from(r18StyleElement.sheet?.cssRules || [])
                    .some(rule => rule.selectorText === ":host"),
                alphaDefinitionSelectors: (r18StyleResult ||
                    inspectDocumentDefinition(r18StyleAlphaTarget, r18StyleAlphaName, r18StyleColorName))
                    .aliasDefinitions.map(item => item.selector),
                plainDefinitionSelectors: (r18PlainResult ||
                    inspectDocumentDefinition(r18StylePlainTarget, null, r18StylePlainColorName))
                    .aliasDefinitions.map(item => item.selector)
            },
            documentElementInline: r18InlineResult ||
                inspectDocumentDefinition(r18InlineTarget, r18InlineAlphaName, r18InlineColorName)
        };
        report.documentAlphaDefinitionSourceIsolation.pass =
            !!r18SheetProcessing &&
            !!r18StyleResult &&
            r18StyleResult.aliasDefinitionCount > 0 &&
            r18StyleResult.aliasDefinitions.every(item => item.alphaReferenceCount === 1) &&
            !!r18PlainResult &&
            r18PlainResult.aliasDefinitionCount > 0 &&
            !!r18InlineResult &&
            r18InlineResult.useSite.resolved;

        report.stage = "inline-definition-value-mutation";
        let previousChildInlineValue = initial.childInline.normalizedAliasValue;
        report.inlineDefinitionValueMutationSourceValue = "rgb(68 174 225)";
        childHost.style.setProperty("--co492-inline-color", report.inlineDefinitionValueMutationSourceValue);
        let inlineDefinitionValueMutation = await waitUntil(() => {
            let site = inspectInlineUseSite(childInlineTarget, "color");
            if(!site.resolved ||
                site.normalizedAliasValue === previousChildInlineValue) return null;
            return site;
        }, 3000);
        if(!inlineDefinitionValueMutation) {
            throw new Error("Updating an existing host Inline Definition did not refresh the nested ShadowRoot consumer.");
        }
        report.inlineDefinitionValueMutation = inlineDefinitionValueMutation;

        report.stage = "color-dependency-mutation";
        report.colorMutationWrapperDiagnostic = {
            rootRule: inspectRuleStyleInstrumentation(rootRule),
            hostRule: inspectRuleStyleInstrumentation(hostRule)
        };
        colorMutationDirtyEvents = [];
        colorMutationDirtyListener = event => {
            if(event.target !== window || event.currentTarget !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload?.channel === "ldm-sheet-dirty-v1" && payload?.type === "sheet-dirty-batch") {
                    colorMutationDirtyEvents.push(payload);
                }
            } catch(error) {}
        };
        window.addEventListener("ldm-sheet-dirty-v1-event", colorMutationDirtyListener);
        let beforeColorSignature = signature({
            documentColor: initial.sites.documentColor,
            parentColor: initial.sites.parentColor,
            childColor: initial.sites.childColor
        });
        rootRule.style.setProperty("--co492-shared-bridge", "var(--co492-shared-alternate)");
        hostRule.style.setProperty("--co492-shared-bridge", "var(--co492-shared-alternate)");
        let colorMutation = await waitUntil(() => {
            let current = captureCoreSites();
            let values = {
                documentColor: current.documentColor,
                parentColor: current.parentColor,
                childColor: current.childColor
            };
            if(!Object.values(values).every(site => site.resolved)) return null;
            if(signature(values) === beforeColorSignature) return null;
            if(values.documentColor.aliasValue === initial.sites.documentColor.aliasValue ||
                values.parentColor.aliasValue === initial.sites.parentColor.aliasValue ||
                values.childColor.aliasValue === initial.sites.childColor.aliasValue) return null;
            return { sites: current, values };
        }, 3000);
        window.removeEventListener("ldm-sheet-dirty-v1-event", colorMutationDirtyListener);
        colorMutationDirtyListener = null;
        report.colorMutationDiagnostic = {
            rootRuleValue: rootRule.style.getPropertyValue("--co492-shared-bridge").trim(),
            hostRuleValue: hostRule.style.getPropertyValue("--co492-shared-bridge").trim(),
            documentComputedBridge: getComputedStyle(documentColorTarget).getPropertyValue("--co492-shared-bridge").trim(),
            parentComputedBridge: getComputedStyle(parentColorTarget).getPropertyValue("--co492-shared-bridge").trim(),
            childComputedBridge: getComputedStyle(childColorTarget).getPropertyValue("--co492-shared-bridge").trim(),
            dirtyEventCount: colorMutationDirtyEvents.length,
            dirtyEvents: colorMutationDirtyEvents.map(payload => ({
                batchId: payload.batchId || null,
                entries: (payload.entries || []).map(entry => ({
                    sheetID: entry.sheetID,
                    dirtyRevision: entry.dirtyRevision,
                    structureChanged: entry.structureChanged,
                    identityGeneration: entry.identityGeneration,
                    ruleMutations: (entry.ruleMutations || []).map(mutation => ({
                        ruleID: mutation.ruleID,
                        kind: mutation.kind,
                        field: mutation.field
                    }))
                }))
            }))
        };
        if(!colorMutation) throw new Error("Changing the shared Color dependency edge did not refresh all Root outputs.");

        report.colorDependencyMutation = colorMutation.sites;

        report.stage = "noncolor-dependency-mutation";
        let beforeNonColorSignature = signature({
            documentNonColor: colorMutation.sites.documentNonColor,
            parentNonColor: colorMutation.sites.parentNonColor,
            childNonColor: colorMutation.sites.childNonColor
        });
        rootRule.style.setProperty(
            "--co492-shared-channel-color-bridge",
            "var(--co492-shared-channel-color-alt)"
        );
        hostRule.style.setProperty(
            "--co492-shared-channel-color-bridge",
            "var(--co492-shared-channel-color-alt)"
        );
        let nonColorMutation = await waitUntil(() => {
            let current = captureCoreSites();
            let values = {
                documentNonColor: current.documentNonColor,
                parentNonColor: current.parentNonColor,
                childNonColor: current.childNonColor
            };
            if(!Object.values(values).every(site => site.resolved)) return null;
            if(signature(values) === beforeNonColorSignature) return null;
            if(values.documentNonColor.aliasValue === colorMutation.sites.documentNonColor.aliasValue ||
                values.parentNonColor.aliasValue === colorMutation.sites.parentNonColor.aliasValue ||
                values.childNonColor.aliasValue === colorMutation.sites.childNonColor.aliasValue) return null;
            return { sites: current, values };
        }, 3000);
        if(!nonColorMutation) throw new Error("Changing the Non-Color reverse dependency edge did not refresh all Root outputs.");

        report.nonColorDependencyMutation = nonColorMutation.sites;

        report.stage = "declaration-addition";
        rootRule.style.setProperty("--co492-late-color", "rgb(64 112 180)");
        hostRule.style.setProperty("--co492-late-color", "rgb(173 74 93)");
        let lateAdded = await waitUntil(() => {
            let documentSite = inspectUseSite(document, documentLateTarget,
                ".co492-late-consumer-" + suffix, "color");
            let parentSite = inspectUseSite(parentRoot, parentLateTarget,
                ".co492-late-consumer-" + suffix, "color");
            let childSite = inspectUseSite(childRoot, childLateTarget,
                ".co492-late-consumer-" + suffix, "color");
            if(!documentSite.resolved || !parentSite.resolved || !childSite.resolved) return null;
            return { documentSite, parentSite, childSite };
        }, 3000);
        if(!lateAdded) throw new Error("Adding a new Custom Property Declaration did not create valid outputs in all Root scopes.");
        report.declarationAddition = lateAdded;

        report.stage = "declaration-removal";
        rootRule.style.removeProperty("--co492-late-color");
        hostRule.style.removeProperty("--co492-late-color");
        let lateAliasNames = {
            document: lateAdded.documentSite.aliasName,
            parent: lateAdded.parentSite.aliasName,
            child: lateAdded.childSite.aliasName
        };
        let lateRemoved = await waitUntil(() => {
            let documentSite = inspectUseSite(document, documentLateTarget,
                ".co492-late-consumer-" + suffix, "color");
            let parentSite = inspectUseSite(parentRoot, parentLateTarget,
                ".co492-late-consumer-" + suffix, "color");
            let childSite = inspectUseSite(childRoot, childLateTarget,
                ".co492-late-consumer-" + suffix, "color");
            let aliasDefinitionCounts = {
                document: getAliasDefinitionOutputCount(document, lateAliasNames.document),
                parent: getAliasDefinitionOutputCount(parentRoot, lateAliasNames.parent),
                child: getAliasDefinitionOutputCount(childRoot, lateAliasNames.child)
            };
            if(documentSite.resolved || parentSite.resolved || childSite.resolved ||
                Object.values(aliasDefinitionCounts).some(count => count !== 0)) return null;
            return { documentSite, parentSite, childSite, aliasDefinitionCounts };
        }, 3000);
        if(!lateRemoved) throw new Error("Removing the Custom Property Declaration left a resolved alias output in one or more Roots.");
        report.declarationRemoval = lateRemoved;


        let collectOutputPropertyRegistrations = (root, name) => {
            let matches = [];
            let visit = rules => {
                for(let rule of Array.from(rules || [])) {
                    if(rule?.constructor?.name === "CSSPropertyRule" && rule.name === name) {
                        matches.push({
                            name: rule.name,
                            syntax: rule.syntax,
                            inherits: rule.inherits,
                            initialValue: rule.initialValue
                        });
                    }
                    try {
                        if(rule?.cssRules?.length) visit(rule.cssRules);
                    } catch(error) {}
                }
            };
            for(let sheet of getOutputSheets(root)) {
                try { visit(sheet.cssRules); } catch(error) {}
            }
            return matches;
        };

        let inspectRegistrationUseSite = (element, sourceName) => {
            let site = inspectInlineUseSite(element, "color");
            let computedStyle = element ? getComputedStyle(element) : null;
            let output = site.aliasName
                ? inspectRootAlphaOutput(document, site.aliasName)
                : null;
            return {
                ...site,
                connected: element?.isConnected === true,
                inlineStyleValue: element?.style?.getPropertyValue("color").trim() || "",
                sourceCustomPropertyValue: computedStyle?.getPropertyValue(sourceName).trim() || "",
                output
            };
        };

        report.stage = "css-property-registration-mutation";
        let cssPropertyBefore = await waitUntil(() => {
            let site = inspectInlineUseSite(cssPropertyTarget, "color");
            return site.aliasName ? site : null;
        }, 3000);
        report.cssPropertyRegistrationMutation = {
            sourceName: cssPropertyName,
            beforeSite: inspectRegistrationUseSite(cssPropertyTarget, cssPropertyName),
            beforeAliasRegistrationCount: cssPropertyBefore
                ? collectOutputPropertyRegistrations(document, cssPropertyBefore.aliasName).length
                : null,
            outputRegistration: null,
            insertError: null,
            pass: false,
            skipped: !cssPropertyBefore
        };
        if(cssPropertyBefore) {
            let cssPropertyAliasBefore = collectOutputPropertyRegistrations(document, cssPropertyBefore.aliasName);
            let cssPropertyRuleText =
                "@property " + cssPropertyName + " { syntax: \"<color>\"; inherits: true; initial-value: rgb(72 118 164); }";
            try {
                report.cssPropertyRegistrationMutation.insertedIndex = sharedSheet.insertRule(cssPropertyRuleText, 0);
            } catch(error) {
                report.cssPropertyRegistrationMutation.insertError = String(error);
            }
            let cssPropertyAfter = await waitUntil(() => {
                let registrations = collectOutputPropertyRegistrations(document, cssPropertyBefore.aliasName);
                return registrations.length === 1 ? registrations[0] : null;
            }, 3000);
            report.cssPropertyRegistrationMutation.outputRegistration = cssPropertyAfter;
            report.cssPropertyRegistrationMutation.pass = !report.cssPropertyRegistrationMutation.insertError &&
                cssPropertyAliasBefore.length === 0 &&
                !!cssPropertyAfter &&
                cssPropertyAfter.syntax === "<color>" &&
                cssPropertyAfter.inherits === true &&
                typeof cssPropertyAfter.initialValue === "string" &&
                cssPropertyAfter.initialValue.trim() !== "";
            report.cssPropertyRegistrationMutation.afterSite =
                inspectRegistrationUseSite(cssPropertyTarget, cssPropertyName);
        }

        report.stage = "js-property-registration-mutation";
        let jsPropertyBefore = await waitUntil(() => {
            let site = inspectInlineUseSite(jsPropertyTarget, "color");
            return site.aliasName ? site : null;
        }, 3000);
        report.jsPropertyRegistrationMutation = {
            sourceName: jsPropertyName,
            beforeSite: inspectRegistrationUseSite(jsPropertyTarget, jsPropertyName),
            beforeAliasRegistrationCount: jsPropertyBefore
                ? collectOutputPropertyRegistrations(document, jsPropertyBefore.aliasName).length
                : null,
            registerError: null,
            registryEvent: null,
            outputRegistration: null,
            pass: false,
            skipped: !jsPropertyBefore
        };
        if(jsPropertyBefore) {
            let jsPropertyAliasBefore = collectOutputPropertyRegistrations(document, jsPropertyBefore.aliasName);
            let jsRegistryEventPayload = null;
            let jsRegistryEventHandler = event => {
                if(event.target !== window || event.currentTarget !== window || typeof event.detail !== "string") return;
                try {
                    let payload = JSON.parse(event.detail);
                    if(payload?.channel === "ldm-custom-property-registry-v1" &&
                        payload.type === "registered" &&
                        payload.record?.name === jsPropertyName) {
                        jsRegistryEventPayload = payload;
                    }
                } catch(error) {}
            };
            window.addEventListener("ldm-custom-property-registry-v1-event", jsRegistryEventHandler);
            try {
                if(typeof CSS?.registerProperty !== "function") {
                    throw new Error("CSS.registerProperty is unavailable in this browser.");
                }
                CSS.registerProperty({
                    name: jsPropertyName,
                    syntax: "<color>",
                    inherits: true,
                    initialValue: "rgb(58 98 138)"
                });
            } catch(error) {
                report.jsPropertyRegistrationMutation.registerError = String(error);
            }
            window.removeEventListener("ldm-custom-property-registry-v1-event", jsRegistryEventHandler);
            let jsPropertyAfter = await waitUntil(() => {
                let registrations = collectOutputPropertyRegistrations(document, jsPropertyBefore.aliasName);
                return registrations.length === 1 ? registrations[0] : null;
            }, 3000);
            report.jsPropertyRegistrationMutation.registryEvent = jsRegistryEventPayload ? {
                type: jsRegistryEventPayload.type,
                registryComplete: jsRegistryEventPayload.registryComplete,
                registryAvailable: jsRegistryEventPayload.registryAvailable,
                wrapperInstalled: jsRegistryEventPayload.wrapperInstalled,
                record: jsRegistryEventPayload.record
            } : null;
            report.jsPropertyRegistrationMutation.outputRegistration = jsPropertyAfter;
            report.jsPropertyRegistrationMutation.pass =
                !report.jsPropertyRegistrationMutation.registerError &&
                jsPropertyAliasBefore.length === 0 &&
                jsRegistryEventPayload?.record?.known === true &&
                jsRegistryEventPayload.registryComplete === true &&
                jsRegistryEventPayload.registryAvailable === true &&
                jsRegistryEventPayload.wrapperInstalled === true &&
                !!jsPropertyAfter &&
                jsPropertyAfter.syntax === "<color>" &&
                jsPropertyAfter.inherits === true &&
                typeof jsPropertyAfter.initialValue === "string" &&
                jsPropertyAfter.initialValue.trim() !== "";
            report.jsPropertyRegistrationMutation.afterSite =
                inspectRegistrationUseSite(jsPropertyTarget, jsPropertyName);
        }

        report.stage = "final-assertions";
        report.checks = {
            buildIdsMatch:
                report.build.content === report.expectedBuild.content &&
                report.build.main === report.expectedBuild.main,
            parentAndChildRootsReady: rootsReady,
            sharedSheetAdoptedAcrossAllScopes:
                report.initial.sharedSheetAdoptedByDocument &&
                report.initial.sharedSheetAdoptedByParentRoot &&
                report.initial.sharedSheetAdoptedByChildRoot,
            documentColorAndNonColorInitiallyResolved:
                initial.sites.documentColor.resolved &&
                initial.sites.documentNonColor.resolved,
            parentShadowRootColorAndNonColorInitiallyResolved:
                initial.sites.parentColor.resolved &&
                initial.sites.parentNonColor.resolved,
            childShadowRootColorAndNonColorInitiallyResolved:
                initial.sites.childColor.resolved &&
                initial.sites.childNonColor.resolved,
            rootLocalSameNameDefinitionsRemainIsolated:
                initial.parentPrivate.resolved &&
                initial.childPrivate.resolved &&
                initial.parentPrivate.aliasValue !== initial.childPrivate.aliasValue,
            childHostInlineDefinitionResolvesAtItsOwningRoot:
                initial.childInline.resolved,
            inlineOwnerDefinitionValueMutationUpdatedNestedRoot:
                report.inlineDefinitionValueMutation.resolved &&
                report.inlineDefinitionValueMutation.normalizedAliasValue !==
                    initial.childInline.normalizedAliasValue &&
                report.inlineDefinitionValueMutation.normalizedComputedValue ===
                    report.inlineDefinitionValueMutation.normalizedAliasValue,
            colorDependencyMutationUpdatedDocumentAndBothShadowRoots:
                colorMutation.values.documentColor.aliasValue !== initial.sites.documentColor.aliasValue &&
                colorMutation.values.parentColor.aliasValue !== initial.sites.parentColor.aliasValue &&
                colorMutation.values.childColor.aliasValue !== initial.sites.childColor.aliasValue,
            nonColorDependencyMutationUpdatedDocumentAndBothShadowRoots:
                nonColorMutation.values.documentNonColor.aliasValue !== colorMutation.sites.documentNonColor.aliasValue &&
                nonColorMutation.values.parentNonColor.aliasValue !== colorMutation.sites.parentNonColor.aliasValue &&
                nonColorMutation.values.childNonColor.aliasValue !== colorMutation.sites.childNonColor.aliasValue,
            declarationAdditionCreatedDocumentAndShadowRootOutputs:
                lateAdded.documentSite.resolved &&
                lateAdded.parentSite.resolved &&
                lateAdded.childSite.resolved,
            declarationRemovalInvalidatedDocumentAndShadowRootOutputs:
                !lateRemoved.documentSite.resolved &&
                !lateRemoved.parentSite.resolved &&
                !lateRemoved.childSite.resolved &&
                Object.values(lateRemoved.aliasDefinitionCounts).every(count => count === 0),
            alphaVariablePreservationRetainedNativeAlphaDependency:
                report.alphaVariablePreservation?.pass === true,
            cssPropertyRegistrationMutationRebuiltAliasRegistration:
                report.cssPropertyRegistrationMutation?.pass === true,
            jsPropertyRegistrationMutationRebuiltAliasRegistration:
                report.jsPropertyRegistrationMutation?.pass === true
        };
        let finalParentInline = inspectInlineUseSite(parentInlineTarget, "color");
        report.supplementalChecks = {
            documentOwnedHostInlineDefinitionResolvesAcrossFirstShadowBoundary:
                initial.parentInline.resolved || finalParentInline.resolved
        };
        report.corePass = Object.values(report.checks).every(Boolean);
        report.supplementalPass = Object.values(report.supplementalChecks).every(Boolean);
        report.stage = report.corePass ? "completed" : "failed";
        report.pass = report.corePass && report.supplementalPass;
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2400) : null
        };
        report.failureSnapshot = {
            rootReady: { parentRootReady, childRootReady },
            coreSites: captureCoreSites(),
            parentPrivate: parentRoot && parentPrivateTarget?.isConnected
                ? inspectUseSite(parentRoot, parentPrivateTarget, ".co492-private-consumer-" + suffix, "color")
                : null,
            childPrivate: childRoot && childPrivateTarget?.isConnected
                ? inspectUseSite(childRoot, childPrivateTarget, ".co492-private-consumer-" + suffix, "color")
                : null,
            parentInheritedHostInline: parentInlineTarget?.isConnected
                ? inspectInlineUseSite(parentInlineTarget, "color")
                : null,
            childInheritedHostInline: childInlineTarget?.isConnected
                ? inspectInlineUseSite(childInlineTarget, "color")
                : null,
            parentOutputSheetCount: parentRoot ? getOutputSheets(parentRoot).length : 0,
            childOutputSheetCount: childRoot ? getOutputSheets(childRoot).length : 0
        };
        report.stage = "failed";
        report.pass = false;
    }
    state.report = report;
    return finish();
})();
