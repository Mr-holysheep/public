// Run in the DevTools Main World Console after loading Content CO508 and MAIN MA36.
// Covers ordered unique Demand contributions, first-write-wins Context order, distinct inherited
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
        test: "CO508 Demand-effective Signature Boundary Correctness R29",
        expectedBuild: {
            content: "LDM-CONTENT-20261230-CO508",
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
        orderParentHosts: [],
        cleaned: false
    };
    let finish = () => {
        report.finishedAt = Date.now();
        report.pass = report.stage === "completed" &&
            Object.values(report.checks).every(Boolean);
        state.report = report;
        console.log("[LDM CO508 DEMAND EFFECTIVE SIGNATURE R29]", report);
        console.log(report.pass
            ? "[LDM CO508 DEMAND EFFECTIVE SIGNATURE R29] ALL PASS"
            : "[LDM CO508 DEMAND EFFECTIVE SIGNATURE R29] HAS FAILURES");
        return report;
    };
    let requestId = "CO508-DEMAND-EFFECTIVE-R29-" + Date.now();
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
            "[LDM CO508 Demand-effective Signature R29] Build ID mismatch.\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Reload the extension and page, then run the probe again."
        );
        return finish();
    }

    let previous = globalThis.__LDM_CO508_DEMAND_EFFECTIVE_R29__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let propertyA = "--co507-demand-distinct-" + suffix;
    let propertyLocal = "--co507-demand-local-" + suffix;
    let selectorA = ".co507-demand-child-a-" + suffix;
    let selectorB = ".co507-demand-child-b-" + suffix;
    let selectorB2 = ".co507-demand-child-b-extra-" + suffix;
    let selectorLocalParent = ".co507-demand-local-parent-" + suffix;
    let selectorLocalChild = ".co507-demand-local-child-" + suffix;
    let colorA = "rgb(191 82 63)";
    let colorB = "rgb(53 151 112)";
    let colorLocal = "rgb(44 96 148)";
    let childA = null;
    let childB = null;
    let localChild = null;
    let localParentTarget = null;

    let cleanup = () => {
        if(state.cleaned) return;
        state.cleaned = true;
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
    globalThis.__LDM_CO508_DEMAND_EFFECTIVE_R29__ = state;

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
        host.className = "co507-demand-host-" + id + "-" + suffix;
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

        report.stage = "distinct-inline-definition-fixture";
        state.distinctParentHost = document.createElement("div");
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


        let runOrderedContextFixture = async (id, firstFunction, secondFunction) => {
            let parentHost = document.createElement("div");
            state.orderParentHosts.push(parentHost);
            document.body.append(parentHost);
            let channelsName = "--co508-demand-context-channels-" + id + "-" + suffix;
            let variableName = "--co508-demand-context-tone-" + id + "-" + suffix;
            let parentSheet = new CSSStyleSheet();
            parentSheet.replaceSync(":host { " + channelsName + ": 210 50% 50%; }");
            let parentRoot = await createParentRoot(parentHost, parentSheet);
            let firstSelector = ".co508-demand-context-" + id + "-first-" + suffix;
            let secondSelector = ".co508-demand-context-" + id + "-second-" + suffix;
            let first = await createChildRoot(
                parentRoot,
                "order-" + id + "-first",
                variableName,
                firstSelector,
                document.createElement("span"),
                firstFunction + "(var(" + channelsName + "))"
            );
            let firstBefore = await waitUntil(() => {
                let site = inspectUseSite(first.root, first.target, firstSelector);
                return site.resolved ? site : null;
            }, 3000);
            if(!firstBefore) {
                throw new Error("First " + firstFunction + " Demand did not resolve in " + id + " order fixture.");
            }
            let second = await createChildRoot(
                parentRoot,
                "order-" + id + "-second",
                variableName,
                secondSelector,
                document.createElement("span"),
                secondFunction + "(var(" + channelsName + "))"
            );
            let afterBoth = await waitUntil(() => {
                let firstAfter = inspectUseSite(first.root, first.target, firstSelector);
                let secondAfter = inspectUseSite(second.root, second.target, secondSelector);
                if(!firstAfter.resolved || !secondAfter.resolved ||
                    normalizeColorValue(firstAfter.computedValue) !==
                        normalizeColorValue(firstBefore.computedValue)) return null;
                return { firstAfter, secondAfter };
            }, 3000);
            if(!afterBoth) {
                throw new Error("Adding " + secondFunction +
                    " Demand changed the first " + firstFunction +
                    " Context or failed to resolve in " + id + " order fixture.");
            }
            return {
                firstFunction,
                secondFunction,
                firstBefore,
                firstAfter: afterBoth.firstAfter,
                secondAfter: afterBoth.secondAfter
            };
        };

        report.stage = "ordered-first-write-context-rgb-before-hsl";
        let rgbFirst = await runOrderedContextFixture("rgb-first", "rgb", "hsl");
        report.orderedContextRgbFirst = rgbFirst;

        report.stage = "ordered-first-write-context-hsl-before-rgb";
        let hslFirst = await runOrderedContextFixture("hsl-first", "hsl", "rgb");
        report.orderedContextHslFirst = hslFirst;

        report.stage = "final-assertions";
        report.checks = {
            buildIdsMatch:
                report.build.content === report.expectedBuild.content &&
                report.build.main === report.expectedBuild.main,
            bothFixturesReady:
                !!state.distinctParentRoot && !!childA?.root && !!childB?.root &&
                !!state.localParentRoot && !!localChild?.root &&
                !!report.orderedContextRgbFirst && !!report.orderedContextHslFirst,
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
            firstWriteContextPreservedRgbThenHsl:
                report.orderedContextRgbFirst.firstBefore.resolved &&
                report.orderedContextRgbFirst.firstAfter.resolved &&
                report.orderedContextRgbFirst.secondAfter.resolved &&
                report.orderedContextRgbFirst.firstAfter.aliasName ===
                    report.orderedContextRgbFirst.secondAfter.aliasName &&
                normalizeColorValue(report.orderedContextRgbFirst.firstBefore.computedValue) ===
                    normalizeColorValue(report.orderedContextRgbFirst.firstAfter.computedValue),
            firstWriteContextPreservedHslThenRgb:
                report.orderedContextHslFirst.firstBefore.resolved &&
                report.orderedContextHslFirst.firstAfter.resolved &&
                report.orderedContextHslFirst.secondAfter.resolved &&
                report.orderedContextHslFirst.firstAfter.aliasName ===
                    report.orderedContextHslFirst.secondAfter.aliasName &&
                normalizeColorValue(report.orderedContextHslFirst.firstBefore.computedValue) ===
                    normalizeColorValue(report.orderedContextHslFirst.firstAfter.computedValue)
        };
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
            orderedContextChildren: state.extraChildren.map(child => ({
                id: child.id,
                selector: child.selector,
                site: inspectUseSite(child.root, child.target, child.selector)
            }))
        };
        report.stage = "failed";
        report.pass = false;
    } finally {
        if(state.cleaned !== true) cleanup();
    }
    return finish();
})();