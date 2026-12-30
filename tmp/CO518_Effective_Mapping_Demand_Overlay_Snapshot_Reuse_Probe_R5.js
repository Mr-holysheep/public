// Run in the DevTools Main World Console after loading Content CO518 and MAIN MA36.
// Covers ordered unique Demand contributions, repeated shared-definition Context, distinct inherited
// Inline Definitions, Publication-only changes, and ancestor-local Consumer preservation.
// Build IDs are checked before fixture creation.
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
    let report = {
        test: "CO518 Effective Mapping Demand Overlay Snapshot Reuse Regression R5",
        expectedBuild: {
            content: "LDM-CONTENT-20261230-CO520",
            main: "LDM-MAIN-20261230-MA36"
        },
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let state = {
        distinctParentHost: null,
        distinctParentRoot: null,
        childA: null,
        childB: null,
        childBExtraSheet: null,
        childBExtraTarget: null,
        localParentHost: null,
        localParentRoot: null,
        localChild: null,
        extraChildren: [],
        nonColorParentHost: null,
        nonColorParentRoot: null,
        nonColorChildren: [],
        orderParentHosts: [],
        registrationTriggerStyle: null,
        cleaned: false
    };
    let finish = () => {
        report.finishedAt = Date.now();
        report.pass = report.stage === "completed" &&
            Object.values(report.checks).every(Boolean);
        state.report = report;
        console.log("[LDM CO518 EFFECTIVE MAPPING DEMAND OVERLAY SNAPSHOT REUSE R5]", report);
        console.log(report.pass
            ? "[LDM CO518 EFFECTIVE MAPPING DEMAND OVERLAY SNAPSHOT REUSE R5] ALL PASS"
            : "[LDM CO518 EFFECTIVE MAPPING DEMAND OVERLAY SNAPSHOT REUSE R5] HAS FAILURES");
        return report;
    };
    let requestId = "CO518-EFFECTIVE-OVERLAY-SNAPSHOT-R5-" + Date.now();
    let contentResponse = null;
    let mainResponse = null;
    let buildHandler = event => {
        if(event.target !== window || event.currentTarget !== window ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId !== requestId) return;
            if(event.type === "ldm-content-build-id-response-v1-event") contentResponse = payload;
            if(event.type === "ldm-main-build-id-response-v1-event") mainResponse = payload;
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
            "[LDM CO518 Effective Mapping Demand Overlay Snapshot Reuse R5] Build ID mismatch.\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Reload the extension and page, then run the probe again."
        );
        return finish();
    }

    let previous = globalThis.__LDM_CO518_DEMAND_EFFECTIVE_R5__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let propertyA = "--co515-demand-distinct-" + suffix;
    let propertyLocal = "--co515-demand-local-" + suffix;
    let selectorA = ".co515-demand-child-a-" + suffix;
    let selectorB = ".co515-demand-child-b-" + suffix;
    let selectorB2 = ".co515-demand-child-b-extra-" + suffix;
    let selectorLocalParent = ".co515-demand-local-parent-" + suffix;
    let selectorLocalChild = ".co515-demand-local-child-" + suffix;
    let colorA = "rgb(191 82 63)";
    let colorB = "rgb(53 151 112)";
    let colorLocal = "rgb(44 96 148)";
    let childA = null;
    let childB = null;
    let localChild = null;
    let localParentTarget = null;
    let distinctParentHostId = "co518-demand-overlay-parent-" + suffix;
    let shadowRootMappingEvents = [];
    let shadowRootMappingEventHandler = event => {
        if(event.target !== window || event.currentTarget !== window ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.stage === "shadow-root-alias-mapping-build") {
                shadowRootMappingEvents.push(payload);
            }
        } catch(error) {}
    };
    window.addEventListener(
        "ldm-shadow-root-alias-mapping-v1-event",
        shadowRootMappingEventHandler
    );

    let cleanup = () => {
        if(state.cleaned) return;
        state.cleaned = true;
        window.removeEventListener(
            "ldm-shadow-root-alias-mapping-v1-event",
            shadowRootMappingEventHandler
        );
        try { state.registrationTriggerStyle?.remove(); } catch(error) {}
        for(let child of [childA, childB, localChild, ...state.extraChildren]) {
            try {
                if(child?.host && child.readyHandler) {
                    child.host.removeEventListener("ldm-root-v1-root-ready", child.readyHandler);
                }
                child?.host?.remove();
            } catch(error) {}
        }
        try { state.distinctParentHost?.remove(); } catch(error) {}
        try { state.localParentHost?.remove(); } catch(error) {}
        for(let host of state.orderParentHosts) {
            try { host?.remove(); } catch(error) {}
        }
    };
    state.cleanup = cleanup;
    globalThis.__LDM_CO518_DEMAND_EFFECTIVE_R5__ = state;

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
        try { candidates.push(...Array.from(root?.adoptedStyleSheets || [])); } catch(error) {}
        for(let sheet of candidates) {
            if(seen.has(sheet)) continue;
            seen.add(sheet);
            if(isOutputSheet(sheet)) result.push(sheet);
        }
        return result;
    };
    let collectStyleRules = (rules, target = []) => {
        for(let rule of Array.from(rules || [])) {
            if(rule?.style && typeof rule.selectorText === "string") target.push(rule);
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
    let inspectUseSite = (root, element, selector) => {
        let matches = getOutputRules(root).filter(rule =>
            rule.selectorText === selector &&
            rule.style.getPropertyValue("color").trim() !== ""
        );
        let outputValue = matches.length === 1
            ? matches[0].style.getPropertyValue("color").trim()
            : "";
        let aliasName = outputValue.match(/var\(\s*(--ldm-[\w-]+)/)?.[1] || null;
        let computedStyle = element ? getComputedStyle(element) : null;
        let aliasValue = aliasName && computedStyle
            ? computedStyle.getPropertyValue(aliasName).trim()
            : "";
        let computedValue = computedStyle?.getPropertyValue("color").trim() || "";
        return {
            selector,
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
    let getAliasDefinitionRules = (root, aliasName) => aliasName
        ? getOutputRules(root).filter(rule => rule.style.getPropertyValue(aliasName).trim() !== "")
        : [];
    let createChildRoot = async (parentRoot, id, variableName, selector, target, definitionValue = null) => {
        let host = document.createElement("div");
        host.className = "co515-demand-host-" + id + "-" + suffix;
        if(definitionValue) host.style.setProperty(variableName, definitionValue);
        let ready = false;
        let readyHandler = event => {
            if(event.target !== host || event.currentTarget !== host ||
                typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.kind === "root-ready" && payload.mode === "open") ready = true;
            } catch(error) {}
        };
        host.addEventListener("ldm-root-v1-root-ready", readyHandler);
        parentRoot.append(host);
        let root = host.attachShadow({ mode: "open" });
        target.className = selector.slice(1);
        let sheet = new CSSStyleSheet();
        sheet.replaceSync(selector + " { color: var(" + variableName + "); }");
        root.append(target);
        root.adoptedStyleSheets = [...Array.from(root.adoptedStyleSheets || []), sheet];
        let child = {
            id,
            host,
            root,
            sheet,
            target,
            readyHandler,
            sourceRule: Array.from(sheet.cssRules || []).find(rule => rule?.selectorText === selector) || null,
            selector
        };
        if(id === "a") childA = child;
        else if(id === "b") childB = child;
        else if(id === "local") localChild = child;
        else state.extraChildren.push(child);
        let isReady = await waitUntil(() => ready, 3000);
        if(!isReady) throw new Error("Child " + id + " ShadowRoot did not become ready.");
        return child;
    };
    let inspectNonColorUseSite = child => {
        let matches = getOutputRules(child?.root).filter(rule =>
            rule.selectorText === child.selector &&
            rule.style.getPropertyValue("background-color").trim() !== ""
        );
        let outputValue = matches.length === 1
            ? matches[0].style.getPropertyValue("background-color").trim()
            : "";
        let aliasName = outputValue.match(/var\(\s*(--ldm-[\w-]+)/)?.[1] || null;
        let aliasValue = aliasName && child?.host
            ? getComputedStyle(child.host).getPropertyValue(aliasName).trim()
            : "";
        let parentAliasValue = aliasName && state.nonColorParentHost
            ? getComputedStyle(state.nonColorParentHost).getPropertyValue(aliasName).trim()
            : "";
        let computedValue = child?.target
            ? getComputedStyle(child.target).getPropertyValue("background-color").trim()
            : "";
        return {
            selector: child?.selector || null,
            outputRuleCount: matches.length,
            outputValue,
            aliasName,
            aliasValue,
            parentAliasValue,
            computedValue,
            resolved: matches.length === 1 &&
                !!aliasName &&
                aliasValue !== "" &&
                computedValue !== "" &&
                computedValue !== "rgba(0, 0, 0, 0)"
        };
    };
    let createNonColorChildRoot = async (parentRoot, id, selector, channelsName) => {
        let host = document.createElement("div");
        host.className = "co515-non-color-host-" + id + "-" + suffix;
        let ready = false;
        let readyHandler = event => {
            if(event.target !== host || event.currentTarget !== host ||
                typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.kind === "root-ready" && payload.mode === "open") ready = true;
            } catch(error) {}
        };
        host.addEventListener("ldm-root-v1-root-ready", readyHandler);
        parentRoot.append(host);
        let root = host.attachShadow({ mode: "open" });
        let target = document.createElement("span");
        target.className = selector.slice(1);
        root.append(target);
        let sheet = new CSSStyleSheet();
        sheet.replaceSync(
            selector + " { background-color: rgb(var(" + channelsName + ")); }"
        );
        root.adoptedStyleSheets = [...Array.from(root.adoptedStyleSheets || []), sheet];
        let child = {
            id,
            host,
            root,
            sheet,
            target,
            readyHandler,
            sourceRule: Array.from(sheet.cssRules || []).find(rule =>
                rule?.selectorText === selector
            ) || null,
            selector
        };
        state.nonColorChildren.push(child);
        state.extraChildren.push(child);
        let isReady = await waitUntil(() => ready, 3000);
        if(!isReady) throw new Error("Non-Color Child " + id + " ShadowRoot did not become ready.");
        return child;
    };
    let createParentRoot = async (parentHost, styleSheet = null, localTarget = null) => {
        let ready = false;
        let readyHandler = event => {
            if(event.target !== parentHost || event.currentTarget !== parentHost ||
                typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.kind === "root-ready" && payload.mode === "open") ready = true;
            } catch(error) {}
        };
        parentHost.addEventListener("ldm-root-v1-root-ready", readyHandler);
        let root = parentHost.attachShadow({ mode: "open" });
        if(localTarget) root.append(localTarget);
        if(styleSheet) root.adoptedStyleSheets = [...Array.from(root.adoptedStyleSheets || []), styleSheet];
        let isReady = await waitUntil(() => ready, 3000);
        parentHost.removeEventListener("ldm-root-v1-root-ready", readyHandler);
        if(!isReady) throw new Error("Parent ShadowRoot did not become ready.");
        return root;
    };

    try {
        if(!document.body ||
            typeof CSSStyleSheet !== "function" ||
            !("adoptedStyleSheets" in document)) {
            throw new Error("Document body / Constructed Stylesheet / adoptedStyleSheets unavailable.");
        }

        report.stage = "prepare-stable-document-registration-source";
        let registrationPropertyName = "--co518-r5-registration-trigger-" + suffix;
        let readinessSelector = ".co518-r5-document-style-ready-" + suffix;
        state.registrationTriggerStyle = document.createElement("style");
        state.registrationTriggerStyle.media = "screen";
        state.registrationTriggerStyle.textContent =
            "@property " + registrationPropertyName +
            ' { syntax: "<color>"; inherits: true; initial-value: rgb(61 127 191); }\n' +
            readinessSelector + " { color: rgb(87 123 151); }";
        document.head.append(state.registrationTriggerStyle);
        let registrationStyleReady = await waitUntil(() => {
            let rules = getOutputRules(document);
            let readyRule = rules.find(rule =>
                rule.selectorText === readinessSelector &&
                rule.style.getPropertyValue("color").trim() === "rgb(87 123 151)"
            );
            return state.registrationTriggerStyle.isConnected &&
                !!state.registrationTriggerStyle.sheet &&
                state.registrationTriggerStyle.sheet.cssRules?.length === 2 &&
                !!readyRule;
        }, 3000);
        report.registrationMediaTriggerSetup = {
            propertyName: registrationPropertyName,
            readinessSelector,
            styleConnected: state.registrationTriggerStyle.isConnected,
            mediaBefore: state.registrationTriggerStyle.media,
            sourceRuleCount: state.registrationTriggerStyle.sheet?.cssRules?.length || 0,
            documentOutputRuleReady: !!registrationStyleReady
        };
        if(!registrationStyleReady) {
            throw new Error("Document @property stylesheet was not committed into Document Output before Parent fixture creation.");
        }

        report.stage = "distinct-inline-definition-fixture";
        state.distinctParentHost = document.createElement("div");
        state.distinctParentHost.id = distinctParentHostId;
        document.body.append(state.distinctParentHost);
        state.distinctParentRoot = await createParentRoot(state.distinctParentHost);
        childA = await createChildRoot(
            state.distinctParentRoot,
            "a",
            propertyA,
            selectorA,
            document.createElement("span"),
            colorA
        );
        childB = await createChildRoot(
            state.distinctParentRoot,
            "b",
            propertyA,
            selectorB,
            document.createElement("span"),
            colorB
        );
        let initialDistinct = await waitUntil(() => {
            let siteA = inspectUseSite(childA.root, childA.target, selectorA);
            let siteB = inspectUseSite(childB.root, childB.target, selectorB);
            let aliasA = siteA.aliasName
                ? getComputedStyle(childA.host).getPropertyValue(siteA.aliasName).trim()
                : "";
            let aliasB = siteB.aliasName
                ? getComputedStyle(childB.host).getPropertyValue(siteB.aliasName).trim()
                : "";
            if(!siteA.resolved || !siteB.resolved ||
                !siteA.aliasName || siteA.aliasName !== siteB.aliasName ||
                !aliasA || !aliasB ||
                normalizeColorValue(aliasA) === normalizeColorValue(aliasB)) return null;
            return { siteA, siteB, aliasA, aliasB };
        }, 3000);
        if(!initialDistinct) throw new Error("Two Child Roots with distinct inherited Inline Definitions did not resolve independently.");
        let distinctAliasName = initialDistinct.siteA.aliasName;
        report.distinctDefinitions = {
            siteA: initialDistinct.siteA,
            siteB: initialDistinct.siteB,
            hostAAliasValue: initialDistinct.aliasA,
            hostBAliasValue: initialDistinct.aliasB,
            parentDefinitionOutputValues: getAliasDefinitionRules(
                state.distinctParentRoot,
                distinctAliasName
            ).map(rule => rule.style.getPropertyValue(distinctAliasName).trim())
        };

        report.stage = "publication-only-change";
        let publicationOnlyChangeStartedAt = Date.now();
        let targetB2 = document.createElement("span");
        targetB2.className = selectorB2.slice(1);
        state.childBExtraTarget = targetB2;
        let extraSheet = new CSSStyleSheet();
        extraSheet.replaceSync(selectorB2 + " { color: var(" + propertyA + "); }");
        state.childBExtraSheet = extraSheet;
        childB.root.append(targetB2);
        childB.root.adoptedStyleSheets = [
            ...Array.from(childB.root.adoptedStyleSheets || []),
            extraSheet
        ];
        let publicationOnly = await waitUntil(() => {
            let extraSite = inspectUseSite(childB.root, targetB2, selectorB2);
            if(!extraSite.resolved || extraSite.aliasName !== distinctAliasName ||
                normalizeColorValue(getComputedStyle(childB.host)
                    .getPropertyValue(distinctAliasName)) !== normalizeColorValue(initialDistinct.aliasB)) return null;
            return { extraSite };
        }, 3000);
        if(!publicationOnly) throw new Error("Additional Child B Use-site did not resolve through the existing inherited Definition.");
        report.publicationOnlyChange = {
            extraSite: publicationOnly.extraSite,
            hostBAliasValueBefore: initialDistinct.aliasB,
            hostBAliasValueAfter: getComputedStyle(childB.host)
                .getPropertyValue(distinctAliasName).trim(),
            parentOutputSheetCount: getOutputSheets(state.distinctParentRoot).length
        };
        report.stage = "registration-media-revision-only-refresh";
        let registrationRefreshStartedAt = Date.now();
        let registrationMediaList = state.registrationTriggerStyle.sheet?.media;
        let registrationMediaBefore = registrationMediaList?.mediaText || "";
        registrationMediaList.mediaText = "all";
        report.registrationMediaTrigger = {
            ...report.registrationMediaTriggerSetup,
            mediaBefore: registrationMediaBefore,
            mediaAfter: registrationMediaList?.mediaText || "",
            styleConnected: state.registrationTriggerStyle.isConnected,
            sourceRuleCount: state.registrationTriggerStyle.sheet?.cssRules?.length || 0
        };

        let isSnapshotReuseHit = event =>
            event?.previousMappingPresent === true &&
            event.mappingReplaced === true &&
            event.previousDocumentTokenMatches === true &&
            event.previousDemandEffectiveSignatureMatches === true &&
            event.demandOverlaySnapshotReuseByPhase?.color === true &&
            event.demandOverlaySnapshotReuseByPhase?.["non-color"] === true;
        let snapshotReuseHitEvent = await waitUntil(() =>
            shadowRootMappingEvents.find(event =>
                event.timestamp >= registrationRefreshStartedAt &&
                event.rootHostId === distinctParentHostId &&
                isSnapshotReuseHit(event)
            ) || null,
        3000);
        let parentMappingRefreshEvents = shadowRootMappingEvents.filter(event =>
            event.timestamp >= registrationRefreshStartedAt &&
            event.rootHostId === distinctParentHostId
        );
        let allMappingEventsAfterRegistrationRefresh = shadowRootMappingEvents.filter(event =>
            event.timestamp >= registrationRefreshStartedAt
        );
        report.shadowRootSnapshotReuseRuntime = {
            parentHostId: distinctParentHostId,
            publicationOnlyChangeStartedAt,
            registrationRefreshStartedAt,
            parentEventsBeforeRegistrationRefresh: shadowRootMappingEvents.filter(event =>
                event.timestamp >= publicationOnlyChangeStartedAt &&
                event.timestamp < registrationRefreshStartedAt &&
                event.rootHostId === distinctParentHostId
            ),
            parentMappingRefreshEvents,
            allMappingEventsAfterRegistrationRefresh,
            hitEvent: snapshotReuseHitEvent
        };

        report.stage = "remove-first-distinct-definition-demand";
        childA.sourceRule.style.removeProperty("color");
        let afterRemovingA = await waitUntil(() => {
            let siteA = inspectUseSite(childA.root, childA.target, selectorA);
            let siteB = inspectUseSite(childB.root, childB.target, selectorB);
            let siteB2 = inspectUseSite(childB.root, targetB2, selectorB2);
            let aliasA = getComputedStyle(childA.host).getPropertyValue(distinctAliasName).trim();
            let aliasB = getComputedStyle(childB.host).getPropertyValue(distinctAliasName).trim();
            if(siteA.resolved || !siteB.resolved || !siteB2.resolved ||
                normalizeColorValue(aliasB) !== normalizeColorValue(initialDistinct.aliasB) ||
                normalizeColorValue(siteB.normalizedComputedValue) !== normalizeColorValue(aliasB) ||
                normalizeColorValue(siteB2.normalizedComputedValue) !== normalizeColorValue(aliasB)) return null;
            return { siteA, siteB, siteB2, aliasA, aliasB };
        }, 3000);
        if(!afterRemovingA) throw new Error("Removing the first distinct Definition Demand damaged the remaining Child B context.");
        report.firstDemandRemoved = {
            siteA: afterRemovingA.siteA,
            siteB: afterRemovingA.siteB,
            siteB2: afterRemovingA.siteB2,
            hostAAliasValue: afterRemovingA.aliasA,
            hostBAliasValue: afterRemovingA.aliasB,
            parentDefinitionOutputValues: getAliasDefinitionRules(
                state.distinctParentRoot,
                distinctAliasName
            ).map(rule => rule.style.getPropertyValue(distinctAliasName).trim())
        };

        report.stage = "remove-one-of-two-child-b-use-sites";
        childB.sourceRule.style.removeProperty("color");
        let oneBUseSiteRemains = await waitUntil(() => {
            let siteB = inspectUseSite(childB.root, childB.target, selectorB);
            let siteB2 = inspectUseSite(childB.root, targetB2, selectorB2);
            let aliasB = getComputedStyle(childB.host).getPropertyValue(distinctAliasName).trim();
            if(siteB.resolved || !siteB2.resolved ||
                normalizeColorValue(siteB2.normalizedComputedValue) !== normalizeColorValue(aliasB) ||
                normalizeColorValue(aliasB) !== normalizeColorValue(initialDistinct.aliasB)) return null;
            return { siteB, siteB2, aliasB };
        }, 3000);
        if(!oneBUseSiteRemains) throw new Error("Removing one Child B Use-site incorrectly removed the remaining Use-site or its Definition.");
        report.oneChildBUseSiteRemoved = oneBUseSiteRemains;

        report.stage = "remove-final-distinct-demand";
        let extraRule = Array.from(extraSheet.cssRules || [])
            .find(rule => rule?.selectorText === selectorB2) || null;
        if(!extraRule?.style) throw new Error("Additional Child B CSSStyleRule could not be located.");
        extraRule.style.removeProperty("color");
        let afterFinalDistinctDemand = await waitUntil(() => {
            let siteB2 = inspectUseSite(childB.root, targetB2, selectorB2);
            let aliasB = getComputedStyle(childB.host).getPropertyValue(distinctAliasName).trim();
            if(siteB2.resolved) return null;
            return { siteB2, aliasB };
        }, 3000);
        if(!afterFinalDistinctDemand) throw new Error("Final Child B Demand removal left its inherited Inline Definition Output active.");
        report.finalDistinctDemandRemoved = afterFinalDistinctDemand;

        report.stage = "root-local-and-descendant-shared-definition-fixture";
        state.localParentHost = document.createElement("div");
        document.body.append(state.localParentHost);
        localParentTarget = document.createElement("span");
        localParentTarget.className = selectorLocalParent.slice(1);
        let localParentSheet = new CSSStyleSheet();
        localParentSheet.replaceSync(
            ":host { " + propertyLocal + ": " + colorLocal + "; }\n" +
            selectorLocalParent + " { color: var(" + propertyLocal + "); }"
        );
        state.localParentRoot = await createParentRoot(
            state.localParentHost,
            localParentSheet,
            localParentTarget
        );
        localChild = await createChildRoot(
            state.localParentRoot,
            "local",
            propertyLocal,
            selectorLocalChild,
            document.createElement("span")
        );
        let initialLocal = await waitUntil(() => {
            let parentSite = inspectUseSite(
                state.localParentRoot,
                localParentTarget,
                selectorLocalParent
            );
            let childSite = inspectUseSite(
                localChild.root,
                localChild.target,
                selectorLocalChild
            );
            let parentAliasValue = parentSite.aliasName
                ? getComputedStyle(localParentTarget).getPropertyValue(parentSite.aliasName).trim()
                : "";
            if(!parentSite.resolved || !childSite.resolved ||
                !parentSite.aliasName || parentSite.aliasName !== childSite.aliasName ||
                !parentAliasValue ||
                normalizeColorValue(parentSite.normalizedComputedValue) !== normalizeColorValue(parentAliasValue) ||
                normalizeColorValue(childSite.normalizedComputedValue) !== normalizeColorValue(parentAliasValue)) return null;
            return { parentSite, childSite, parentAliasValue };
        }, 3000);
        if(!initialLocal) throw new Error("Parent-local and Child Use-sites did not resolve through the same ancestor Definition.");
        let localAliasName = initialLocal.parentSite.aliasName;
        report.sharedRootLocalDefinition = {
            parentSite: initialLocal.parentSite,
            childSite: initialLocal.childSite,
            parentAliasValue: initialLocal.parentAliasValue
        };

        report.stage = "remove-descendant-while-root-local-consumer-remains";
        localChild.sourceRule.style.removeProperty("color");
        let rootLocalRemains = await waitUntil(() => {
            let childSite = inspectUseSite(
                localChild.root,
                localChild.target,
                selectorLocalChild
            );
            let parentSite = inspectUseSite(
                state.localParentRoot,
                localParentTarget,
                selectorLocalParent
            );
            let parentAliasValue = getComputedStyle(localParentTarget)
                .getPropertyValue(localAliasName).trim();
            if(childSite.resolved || !parentSite.resolved ||
                normalizeColorValue(parentAliasValue) !== normalizeColorValue(initialLocal.parentAliasValue) ||
                normalizeColorValue(parentSite.normalizedComputedValue) !== normalizeColorValue(parentAliasValue)) return null;
            return { childSite, parentSite, parentAliasValue };
        }, 3000);
        if(!rootLocalRemains) throw new Error("Removing the descendant Demand removed the Definition still used by the Parent Root-local Consumer.");
        report.descendantDemandRemovedRootLocalRemains = {
            childSite: rootLocalRemains.childSite,
            parentSite: rootLocalRemains.parentSite,
            parentAliasValue: rootLocalRemains.parentAliasValue,
            parentDefinitionOutputCount: getAliasDefinitionRules(
                state.localParentRoot,
                localAliasName
            ).length
        };


        report.stage = "duplicate-shared-definition-context";
        let sharedContext = {
            parentHost: document.createElement("div"),
            parentRoot: null,
            parentTarget: document.createElement("span"),
            firstChild: null,
            secondChild: null,
            channelsName: "--co515-demand-shared-channels-" + suffix,
            toneName: "--co515-demand-shared-tone-" + suffix,
            parentSelector: ".co515-demand-shared-parent-" + suffix,
            firstSelector: ".co515-demand-shared-first-" + suffix,
            secondSelector: ".co515-demand-shared-second-" + suffix
        };
        state.sharedContextFixture = sharedContext;
        state.orderParentHosts.push(sharedContext.parentHost);
        sharedContext.parentTarget.className = sharedContext.parentSelector.slice(1);
        document.body.append(sharedContext.parentHost);
        let sharedContextSheet = new CSSStyleSheet();
        sharedContextSheet.replaceSync(
            ":host { " + sharedContext.channelsName + ": 210 50% 50%; " +
                sharedContext.toneName + ": rgb(var(" + sharedContext.channelsName + ")); }\n" +
            sharedContext.parentSelector + " { color: var(" + sharedContext.toneName + "); }"
        );
        sharedContext.parentRoot = await createParentRoot(
            sharedContext.parentHost,
            sharedContextSheet,
            sharedContext.parentTarget
        );
        sharedContext.firstChild = await createChildRoot(
            sharedContext.parentRoot,
            "shared-context-first",
            sharedContext.toneName,
            sharedContext.firstSelector,
            document.createElement("span")
        );
        let initialSharedContext = await waitUntil(() => {
            let parentSite = inspectUseSite(
                sharedContext.parentRoot,
                sharedContext.parentTarget,
                sharedContext.parentSelector
            );
            let firstSite = inspectUseSite(
                sharedContext.firstChild.root,
                sharedContext.firstChild.target,
                sharedContext.firstSelector
            );
            if(!parentSite.resolved || !firstSite.resolved) return null;
            return { parentSite, firstSite };
        }, 3000);
        if(!initialSharedContext) {
            throw new Error("Initial Parent-local and first Child shared-context Use-sites did not resolve.");
        }
        sharedContext.secondChild = await createChildRoot(
            sharedContext.parentRoot,
            "shared-context-second",
            sharedContext.toneName,
            sharedContext.secondSelector,
            document.createElement("span")
        );
        let duplicateSharedContext = await waitUntil(() => {
            let parentSite = inspectUseSite(
                sharedContext.parentRoot,
                sharedContext.parentTarget,
                sharedContext.parentSelector
            );
            let firstSite = inspectUseSite(
                sharedContext.firstChild.root,
                sharedContext.firstChild.target,
                sharedContext.firstSelector
            );
            let secondSite = inspectUseSite(
                sharedContext.secondChild.root,
                sharedContext.secondChild.target,
                sharedContext.secondSelector
            );
            if(!parentSite.resolved || !firstSite.resolved || !secondSite.resolved ||
                normalizeColorValue(firstSite.computedValue) !==
                    normalizeColorValue(initialSharedContext.firstSite.computedValue) ||
                normalizeColorValue(parentSite.computedValue) !==
                    normalizeColorValue(initialSharedContext.parentSite.computedValue)) return null;
            return { parentSite, firstSite, secondSite };
        }, 3000);
        if(!duplicateSharedContext) {
            throw new Error("Two Descendants demanding the same Parent-owned Definition did not preserve the shared RGB Context.");
        }
        report.duplicateSharedDefinitionContext = {
            initial: initialSharedContext,
            afterSecondDemand: duplicateSharedContext
        };

        report.stage = "remove-one-shared-definition-demand";
        sharedContext.firstChild.sourceRule.style.removeProperty("color");
        let oneSharedDemandRemains = await waitUntil(() => {
            let parentSite = inspectUseSite(
                sharedContext.parentRoot,
                sharedContext.parentTarget,
                sharedContext.parentSelector
            );
            let firstSite = inspectUseSite(
                sharedContext.firstChild.root,
                sharedContext.firstChild.target,
                sharedContext.firstSelector
            );
            let secondSite = inspectUseSite(
                sharedContext.secondChild.root,
                sharedContext.secondChild.target,
                sharedContext.secondSelector
            );
            if(firstSite.resolved || !parentSite.resolved || !secondSite.resolved ||
                normalizeColorValue(parentSite.computedValue) !==
                    normalizeColorValue(initialSharedContext.parentSite.computedValue) ||
                normalizeColorValue(secondSite.computedValue) !==
                    normalizeColorValue(duplicateSharedContext.secondSite.computedValue)) return null;
            return { parentSite, firstSite, secondSite };
        }, 3000);
        if(!oneSharedDemandRemains) {
            throw new Error("Removing one shared Definition Demand damaged the remaining Child or Parent-local Consumer.");
        }
        report.oneSharedDefinitionDemandRemoved = oneSharedDemandRemains;

        report.stage = "remove-final-shared-definition-demand";
        sharedContext.secondChild.sourceRule.style.removeProperty("color");
        let finalSharedDemandRemoved = await waitUntil(() => {
            let parentSite = inspectUseSite(
                sharedContext.parentRoot,
                sharedContext.parentTarget,
                sharedContext.parentSelector
            );
            let secondSite = inspectUseSite(
                sharedContext.secondChild.root,
                sharedContext.secondChild.target,
                sharedContext.secondSelector
            );
            let definitionOutputCount = getAliasDefinitionRules(
                sharedContext.parentRoot,
                initialSharedContext.parentSite.aliasName
            ).length;
            if(secondSite.resolved || !parentSite.resolved || definitionOutputCount < 1 ||
                normalizeColorValue(parentSite.computedValue) !==
                    normalizeColorValue(initialSharedContext.parentSite.computedValue)) return null;
            return { parentSite, secondSite, definitionOutputCount };
        }, 3000);
        if(!finalSharedDemandRemoved) {
            throw new Error("Removing the final descendant Demand removed the Parent-local Definition or Use-site.");
        }
        report.finalSharedDefinitionDemandRemoved = finalSharedDemandRemoved;


        report.stage = "non-color-demand-shared-definition";
        state.nonColorParentHost = document.createElement("div");
        state.orderParentHosts.push(state.nonColorParentHost);
        document.body.append(state.nonColorParentHost);
        let nonColorChannelsName = "--co515-non-color-channels-" + suffix;
        let nonColorParentSheet = new CSSStyleSheet();
        nonColorParentSheet.replaceSync(
            ":host { " + nonColorChannelsName + ": 210 50% 50%; }"
        );
        state.nonColorParentRoot = await createParentRoot(
            state.nonColorParentHost,
            nonColorParentSheet
        );
        let nonColorSelectorA = ".co515-non-color-a-" + suffix;
        let nonColorSelectorB = ".co515-non-color-b-" + suffix;
        let nonColorChildA = await createNonColorChildRoot(
            state.nonColorParentRoot,
            "a",
            nonColorSelectorA,
            nonColorChannelsName
        );
        let initialNonColorDemand = await waitUntil(() => {
            let siteA = inspectNonColorUseSite(nonColorChildA);
            let aliasDefinitionCount = siteA.aliasName
                ? getAliasDefinitionRules(state.nonColorParentRoot, siteA.aliasName).length
                : 0;
            if(!siteA.resolved || aliasDefinitionCount < 1) return null;
            return { siteA, aliasDefinitionCount };
        }, 3000);
        if(!initialNonColorDemand) {
            throw new Error("Initial Non-Color Demand did not publish the Parent-owned channel Definition.");
        }
        let nonColorChildB = await createNonColorChildRoot(
            state.nonColorParentRoot,
            "b",
            nonColorSelectorB,
            nonColorChannelsName
        );
        let duplicateNonColorDemand = await waitUntil(() => {
            let siteA = inspectNonColorUseSite(nonColorChildA);
            let siteB = inspectNonColorUseSite(nonColorChildB);
            let aliasDefinitionCount = siteA.aliasName
                ? getAliasDefinitionRules(state.nonColorParentRoot, siteA.aliasName).length
                : 0;
            if(!siteA.resolved || !siteB.resolved || aliasDefinitionCount < 1) return null;
            return { siteA, siteB, aliasDefinitionCount };
        }, 3000);
        if(!duplicateNonColorDemand) {
            throw new Error("A second Non-Color Demand damaged the first Child or Parent Definition Output.");
        }

        report.stage = "remove-one-non-color-demand";
        nonColorChildA.sourceRule.style.removeProperty("background-color");
        let oneNonColorDemandRemains = await waitUntil(() => {
            let siteA = inspectNonColorUseSite(nonColorChildA);
            let siteB = inspectNonColorUseSite(nonColorChildB);
            let aliasDefinitionCount = initialNonColorDemand.siteA.aliasName
                ? getAliasDefinitionRules(
                    state.nonColorParentRoot,
                    initialNonColorDemand.siteA.aliasName
                ).length
                : 0;
            if(siteA.resolved || !siteB.resolved || aliasDefinitionCount < 1) return null;
            return { siteA, siteB, aliasDefinitionCount };
        }, 3000);
        if(!oneNonColorDemandRemains) {
            throw new Error("Removing one Non-Color Demand pruned the Definition still required by another Child.");
        }

        report.stage = "remove-final-non-color-demand";
        nonColorChildB.sourceRule.style.removeProperty("background-color");
        let finalNonColorDemandRemoved = await waitUntil(() => {
            let siteB = inspectNonColorUseSite(nonColorChildB);
            let aliasDefinitionCount = duplicateNonColorDemand.siteA.aliasName
                ? getAliasDefinitionRules(
                    state.nonColorParentRoot,
                    duplicateNonColorDemand.siteA.aliasName
                ).length
                : 0;
            if(siteB.resolved || aliasDefinitionCount !== 0) return null;
            return { siteB, aliasDefinitionCount };
        }, 3000);
        if(!finalNonColorDemandRemoved) {
            throw new Error("Removing the final Non-Color Demand did not prune the Parent-owned Definition Output.");
        }
        report.nonColorDemandFixture = {
            initial: initialNonColorDemand,
            afterSecondDemand: duplicateNonColorDemand,
            afterOneRemoval: oneNonColorDemandRemains,
            afterFinalRemoval: finalNonColorDemandRemoved
        };

        report.stage = "final-assertions";
        report.checks = {
            buildIdsMatch:
                report.build.content === report.expectedBuild.content &&
                report.build.main === report.expectedBuild.main,
            bothFixturesReady:
                !!state.distinctParentRoot && !!childA?.root && !!childB?.root &&
                !!state.localParentRoot && !!localChild?.root &&
                !!sharedContext.parentRoot && !!sharedContext.firstChild?.root &&
                !!sharedContext.secondChild?.root,
            sameVariableDifferentInlineDefinitionsResolvedSeparately:
                report.distinctDefinitions.siteA.aliasName === report.distinctDefinitions.siteB.aliasName &&
                !!report.distinctDefinitions.hostAAliasValue &&
                !!report.distinctDefinitions.hostBAliasValue &&
                normalizeColorValue(report.distinctDefinitions.hostAAliasValue) !==
                    normalizeColorValue(report.distinctDefinitions.hostBAliasValue),
            publicationOnlyChangePreservedInheritedDefinitionValue:
                normalizeColorValue(report.publicationOnlyChange.hostBAliasValueBefore) ===
                    normalizeColorValue(report.publicationOnlyChange.hostBAliasValueAfter) &&
                report.publicationOnlyChange.extraSite.resolved,
            parentMappingNotRebuiltForPublicationOnlyChange:
                report.shadowRootSnapshotReuseRuntime.parentEventsBeforeRegistrationRefresh.length === 0,
            registrationTriggerStylesheetInstalled:
                report.registrationMediaTrigger.styleConnected === true &&
                report.registrationMediaTrigger.sourceRuleCount === 2 &&
                report.registrationMediaTrigger.documentOutputRuleReady === true &&
                report.registrationMediaTrigger.mediaBefore === "screen" &&
                report.registrationMediaTrigger.mediaAfter === "all",
            shadowRootSnapshotReuseObservedAfterRegistrationMediaRevisionRefresh:
                !!report.shadowRootSnapshotReuseRuntime.hitEvent,
            shadowRootColorOverlaySnapshotActuallyReused:
                report.shadowRootSnapshotReuseRuntime.hitEvent
                    ?.demandOverlaySnapshotReuseByPhase?.color === true,
            shadowRootNonColorOverlaySnapshotActuallyReused:
                report.shadowRootSnapshotReuseRuntime.hitEvent
                    ?.demandOverlaySnapshotReuseByPhase?.["non-color"] === true,
            shadowRootPreviousDocumentTokenMatched:
                report.shadowRootSnapshotReuseRuntime.hitEvent
                    ?.previousDocumentTokenMatches === true,
            shadowRootPreviousEffectiveDemandSignatureMatched:
                report.shadowRootSnapshotReuseRuntime.hitEvent
                    ?.previousDemandEffectiveSignatureMatches === true,
            removingFirstDistinctDefinitionPreservedSecondDefinition:
                !report.firstDemandRemoved.siteA.resolved &&
                report.firstDemandRemoved.siteB.resolved &&
                report.firstDemandRemoved.siteB2.resolved &&
                normalizeColorValue(report.firstDemandRemoved.hostBAliasValue) ===
                    normalizeColorValue(report.distinctDefinitions.hostBAliasValue),
            removingOneChildUseSitePreservedOtherUseSite:
                !report.oneChildBUseSiteRemoved.siteB.resolved &&
                report.oneChildBUseSiteRemoved.siteB2.resolved &&
                normalizeColorValue(report.oneChildBUseSiteRemoved.aliasB) ===
                    normalizeColorValue(report.distinctDefinitions.hostBAliasValue),
            removingFinalDistinctDemandRemovedUseSite:
                !report.finalDistinctDemandRemoved.siteB2.resolved,
            parentLocalAndDescendantInitiallyShareDefinition:
                report.sharedRootLocalDefinition.parentSite.aliasName ===
                    report.sharedRootLocalDefinition.childSite.aliasName &&
                !!report.sharedRootLocalDefinition.parentAliasValue &&
                normalizeColorValue(report.sharedRootLocalDefinition.parentSite.normalizedComputedValue) ===
                    normalizeColorValue(report.sharedRootLocalDefinition.parentAliasValue),
            removingDescendantDemandPreservedParentLocalDefinitionAndUseSite:
                !report.descendantDemandRemovedRootLocalRemains.childSite.resolved &&
                report.descendantDemandRemovedRootLocalRemains.parentSite.resolved &&
                normalizeColorValue(report.descendantDemandRemovedRootLocalRemains.parentAliasValue) ===
                    normalizeColorValue(report.sharedRootLocalDefinition.parentAliasValue) &&
                report.descendantDemandRemovedRootLocalRemains.parentDefinitionOutputCount > 0,
            duplicateSharedDefinitionContributionPreservedContext:
                report.duplicateSharedDefinitionContext.afterSecondDemand.parentSite.resolved &&
                report.duplicateSharedDefinitionContext.afterSecondDemand.firstSite.resolved &&
                report.duplicateSharedDefinitionContext.afterSecondDemand.secondSite.resolved &&
                normalizeColorValue(report.duplicateSharedDefinitionContext.initial.parentSite.computedValue) ===
                    normalizeColorValue(report.duplicateSharedDefinitionContext.afterSecondDemand.parentSite.computedValue) &&
                normalizeColorValue(report.duplicateSharedDefinitionContext.initial.firstSite.computedValue) ===
                    normalizeColorValue(report.duplicateSharedDefinitionContext.afterSecondDemand.firstSite.computedValue),
            removingOneSharedDemandPreservedOtherDemand:
                !report.oneSharedDefinitionDemandRemoved.firstSite.resolved &&
                report.oneSharedDefinitionDemandRemoved.secondSite.resolved &&
                report.oneSharedDefinitionDemandRemoved.parentSite.resolved,
            removingFinalSharedDemandPreservedParentLocalConsumer:
                !report.finalSharedDefinitionDemandRemoved.secondSite.resolved &&
                report.finalSharedDefinitionDemandRemoved.parentSite.resolved &&
                report.finalSharedDefinitionDemandRemoved.definitionOutputCount > 0
        };
        report.checks.nonColorDemandResolvedAndShared =
            report.nonColorDemandFixture.initial.siteA.resolved &&
            report.nonColorDemandFixture.afterSecondDemand.siteA.resolved &&
            report.nonColorDemandFixture.afterSecondDemand.siteB.resolved;
        report.checks.nonColorDemandRemovalRetainedRemainingContributor =
            !report.nonColorDemandFixture.afterOneRemoval.siteA.resolved &&
            report.nonColorDemandFixture.afterOneRemoval.siteB.resolved &&
            report.nonColorDemandFixture.afterOneRemoval.aliasDefinitionCount > 0;
        report.checks.nonColorDemandLastContributorPruned =
            !report.nonColorDemandFixture.afterFinalRemoval.siteB.resolved &&
            report.nonColorDemandFixture.afterFinalRemoval.aliasDefinitionCount === 0;
        report.corePass = Object.values(report.checks).every(Boolean);
        report.stage = report.corePass ? "completed" : "failed";
        if(!report.corePass) report.error = "One or more Demand-effective Signature boundary checks failed.";
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2400) : null
        };
        report.failureSnapshot = {
            distinctParentOutputSheetCount: state.distinctParentRoot
                ? getOutputSheets(state.distinctParentRoot).length
                : 0,
            childA: childA ? inspectUseSite(childA.root, childA.target, selectorA) : null,
            childB: childB ? inspectUseSite(childB.root, childB.target, selectorB) : null,
            childBExtra: childB && state.childBExtraTarget
                ? inspectUseSite(childB.root, state.childBExtraTarget, selectorB2)
                : null,
            localParentSite: state.localParentRoot && localParentTarget
                ? inspectUseSite(state.localParentRoot, localParentTarget, selectorLocalParent)
                : null,
            localChild: localChild
                ? inspectUseSite(localChild.root, localChild.target, selectorLocalChild)
                : null,
            sharedContext: state.sharedContextFixture ? {
                parentSite: inspectUseSite(
                    state.sharedContextFixture.parentRoot,
                    state.sharedContextFixture.parentTarget,
                    state.sharedContextFixture.parentSelector
                ),
                firstSite: state.sharedContextFixture.firstChild
                    ? inspectUseSite(
                        state.sharedContextFixture.firstChild.root,
                        state.sharedContextFixture.firstChild.target,
                        state.sharedContextFixture.firstSelector
                    )
                    : null,
                secondSite: state.sharedContextFixture.secondChild
                    ? inspectUseSite(
                        state.sharedContextFixture.secondChild.root,
                        state.sharedContextFixture.secondChild.target,
                        state.sharedContextFixture.secondSelector
                    )
                    : null
            } : null
        };
        report.stage = "failed";
        report.pass = false;
    } finally {
        if(state.cleaned !== true) cleanup();
    }
    return finish();
})();