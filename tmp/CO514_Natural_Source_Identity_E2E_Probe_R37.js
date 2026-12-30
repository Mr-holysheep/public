// Run in DevTools Main World Console after loading Content CO514 and MAIN MA36.
// Exercises natural CSSOM and Inline Declaration Map invalidation through real Root output.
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
        test: "CO514 Natural Source Identity E2E R37",
        expectedBuild: {
            content: "LDM-CONTENT-20261230-CO514",
            main: "LDM-MAIN-20261230-MA36"
        },
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        baseline: {},
        mutations: {},
        sheetDirtyEvents: [],
        error: null
    };
    let requestId = "CO514-NATURAL-SOURCE-E2E-R37-" + Date.now();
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
            "[LDM CO514 Natural Source Identity E2E R37] Build ID mismatch.\n" +
            "Expected Content: " + report.expectedBuild.content + "\n" +
            "Actual Content: " + report.build.content + "\n" +
            "Expected MAIN: " + report.expectedBuild.main + "\n" +
            "Actual MAIN: " + report.build.main + "\n" +
            "Reload the extension and page, then run the probe again."
        );
        report.finishedAt = Date.now();
        console.log("[LDM CO514 NATURAL SOURCE E2E R37]", report);
        return report;
    }

    let previous = globalThis.__LDM_CO514_NATURAL_SOURCE_E2E_R37__;
    if(typeof previous?.cleanup === "function") previous.cleanup();

    let suffix = Date.now().toString(36);
    let parentHost = document.createElement("div");
    let childHost = document.createElement("div");
    let parentTarget = document.createElement("span");
    let parentInlineTarget = document.createElement("span");
    let childTarget = document.createElement("span");
    let childOwnTarget = document.createElement("span");
    let childInheritedInlineTarget = document.createElement("span");
    let parentRoot = null;
    let childRoot = null;
    let parentSheet = null;
    let childSheet = null;
    let parentReady = false;
    let childReady = false;
    let parentSelector = ".r37-parent-sheet-" + suffix;
    let parentInlineSelector = ".r37-parent-inline-" + suffix;
    let childSelector = ".r37-child-target-" + suffix;
    let childOwnSelector = ".r37-child-own-target-" + suffix;
    let childInheritedInlineSelector = ".r37-child-inherited-inline-target-" + suffix;
    let parentSheetVariable = "--r37-parent-sheet-" + suffix;
    let parentInlineVariable = "--r37-parent-inline-" + suffix;
    let childSheetVariable = "--r37-child-sheet-" + suffix;
    let childHostInlineVariable = "--r37-child-host-inline-" + suffix;
    let colors = {
        parentSheetBefore: "rgb(36 88 164)",
        parentSheetAfter: "rgb(190 70 40)",
        childSheetBefore: "rgb(180 90 42)",
        childSheetAfter: "rgb(40 150 110)",
        parentInlineBefore: "rgb(54 130 190)",
        parentInlineAfter: "rgb(210 165 55)",
        childHostInlineBefore: "rgb(140 62 150)",
        childHostInlineAfter: "rgb(45 165 185)"
    };
    let state = {
        cleaned: false,
        report,
        parentHost,
        childHost,
        parentRoot: null,
        childRoot: null,
        cleanup: null
    };
    let parentReadyHandler = event => {
        if(event.target !== parentHost || event.currentTarget !== parentHost ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.kind === "root-ready" && payload.mode === "open") parentReady = true;
        } catch(error) {}
    };
    let childReadyHandler = event => {
        if(event.target !== childHost || event.currentTarget !== childHost ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.kind === "root-ready" && payload.mode === "open") childReady = true;
        } catch(error) {}
    };
    let dirtyHandler = event => {
        if(event.target !== window || event.currentTarget !== window ||
            event.bubbles || event.composed || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.channel !== "ldm-sheet-dirty-v1" ||
                payload.protocol !== 1 ||
                payload.type !== "sheet-dirty-batch" ||
                !Array.isArray(payload.entries)) return;
            report.sheetDirtyEvents.push({
                batchId: payload.batchId || payload.requestId || null,
                entries: payload.entries.map(entry => ({
                    sheetID: entry.sheetID,
                    dirtyRevision: entry.dirtyRevision,
                    identityGeneration: entry.identityGeneration,
                    structureChanged: entry.structureChanged,
                    fullReplacement: entry.fullReplacement,
                    ruleMutations: (entry.ruleMutations || []).map(mutation => ({
                        kind: mutation.kind,
                        field: mutation.field
                    }))
                })),
                receivedAt: Date.now()
            });
        } catch(error) {}
    };
    let cleanup = () => {
        if(state.cleaned) return;
        state.cleaned = true;
        window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyHandler);
        parentHost.removeEventListener("ldm-root-v1-root-ready", parentReadyHandler);
        childHost.removeEventListener("ldm-root-v1-root-ready", childReadyHandler);
        try { parentHost.remove(); } catch(error) {}
    };
    state.cleanup = cleanup;
    globalThis.__LDM_CO514_NATURAL_SOURCE_E2E_R37__ = state;

    let isOutputSheet = sheet => {
        try {
            let marker = sheet.cssRules?.[0]?.style
                ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
            return marker.startsWith("ldm-output-sheet-v1-");
        } catch(error) {
            return false;
        }
    };
    let getOutputRules = root => {
        let sheets = [];
        let seen = new Set();
        try { sheets.push(...Array.from(root?.adoptedStyleSheets || [])); } catch(error) {}
        let rules = [];
        let collect = list => {
            for(let rule of Array.from(list || [])) {
                if(rule?.style && typeof rule.selectorText === "string") rules.push(rule);
                try {
                    if(rule?.cssRules?.length) collect(rule.cssRules);
                } catch(error) {}
            }
        };
        for(let sheet of sheets) {
            if(seen.has(sheet) || !isOutputSheet(sheet)) continue;
            seen.add(sheet);
            try { collect(Array.from(sheet.cssRules || []).slice(1)); } catch(error) {}
        }
        return rules;
    };
    let getOutputPropertyRule = aliasName => {
        for(let sheet of Array.from(document.adoptedStyleSheets || [])) {
            if(!isOutputSheet(sheet)) continue;
            let rules = [];
            try { rules = Array.from(sheet.cssRules || []); } catch(error) {}
            for(let rule of rules) {
                if(rule?.name === aliasName &&
                    typeof rule.syntax === "string" &&
                    typeof rule.inherits === "boolean") {
                    return {
                        name: rule.name,
                        syntax: rule.syntax,
                        inherits: rule.inherits,
                        initialValue: rule.initialValue || ""
                    };
                }
            }
        }
        return null;
    };
    let normalizeColorValue = value => {
        let match = String(value || "").trim().match(/^rgba?\((.*)\)$/i);
        if(!match) return String(value || "").trim().toLowerCase();
        let channels = match[1].replace(/,/g, " ").replace(/\s*\/\s*/g, " ").trim().split(/\s+/);
        return "rgb(" + channels.join(" ") + ")";
    };
    let inspectUseSite = (root, element, aliasElement, selector, property) => {
        let matches = getOutputRules(root).filter(rule =>
            rule.selectorText === selector &&
            rule.style.getPropertyValue(property).trim() !== ""
        );
        let outputValue = matches.length === 1
            ? matches[0].style.getPropertyValue(property).trim()
            : "";
        let aliasName = outputValue.match(/var\(\s*(--ldm-[\w-]+)/)?.[1] || null;
        let computedStyle = element ? getComputedStyle(element) : null;
        let aliasStyle = aliasElement ? getComputedStyle(aliasElement) : computedStyle;
        let aliasValue = aliasName && aliasStyle
            ? aliasStyle.getPropertyValue(aliasName).trim()
            : "";
        let computedValue = computedStyle?.getPropertyValue(property).trim() || "";
        return {
            selector,
            property,
            outputRuleCount: matches.length,
            outputValue,
            aliasName,
            aliasValue,
            aliasSource: aliasElement
                ? aliasElement === root?.host ? "shadow-root-host" : "definition-owner-element"
                : "use-site-element",
            aliasHostTag: aliasElement?.localName || null,
            computedValue,
            normalizedAliasValue: normalizeColorValue(aliasValue),
            normalizedComputedValue: normalizeColorValue(computedValue),
            resolved: matches.length === 1 &&
                !!aliasName &&
                aliasValue !== "" &&
                computedValue !== "" &&
                normalizeColorValue(aliasValue) === normalizeColorValue(computedValue)
        };
    };
    let isChangedAndResolved = (name, before, next) =>
        next?.resolved === true &&
        before?.resolved === true &&
        normalizeColorValue(next.computedValue) !== normalizeColorValue(before.computedValue);
    let waitForChangedUseSites = async names => await waitUntil(() => {
        let current = {};
        for(let name of names) {
            let spec = useSiteSpecs[name];
            current[name] = inspectUseSite(
                spec.root,
                spec.element,
                spec.aliasElement,
                spec.selector,
                spec.property
            );
        }
        if(!names.every(name => isChangedAndResolved(name, report.baseline[name], current[name]))) return null;
        return current;
    }, 3000);
    let useSiteSpecs = {};

    try {
        if(!document.body || typeof CSSStyleSheet !== "function" ||
            !("adoptedStyleSheets" in document)) {
            throw new Error("Document body / Constructed Stylesheet / adoptedStyleSheets unavailable.");
        }

        parentHost.className = "r37-parent-host-" + suffix;
        childHost.className = "r37-child-host-" + suffix;
        parentTarget.className = parentSelector.slice(1);
        parentInlineTarget.className = parentInlineSelector.slice(1);
        childTarget.className = childSelector.slice(1);
        childOwnTarget.className = childOwnSelector.slice(1);
        childInheritedInlineTarget.className = childInheritedInlineSelector.slice(1);
        parentInlineTarget.style.setProperty(parentInlineVariable, colors.parentInlineBefore);
        childHost.style.setProperty(childHostInlineVariable, colors.childHostInlineBefore);

        report.stage = "fixture-create";
        parentHost.addEventListener("ldm-root-v1-root-ready", parentReadyHandler);
        document.body.append(parentHost);
        parentRoot = parentHost.attachShadow({ mode: "open" });
        state.parentRoot = parentRoot;
        parentRoot.append(parentTarget, parentInlineTarget, childHost);
        parentSheet = new CSSStyleSheet();
        parentSheet.replaceSync(
            ":host { " + parentSheetVariable + ": " + colors.parentSheetBefore + "; }\n" +
            parentSelector + " { color: var(" + parentSheetVariable + "); }\n" +
            parentInlineSelector + " { color: var(" + parentInlineVariable + "); }"
        );
        parentRoot.adoptedStyleSheets = [...Array.from(parentRoot.adoptedStyleSheets || []), parentSheet];
        let parentReadyResult = await waitUntil(() => parentReady, 3000);
        if(!parentReadyResult) throw new Error("Parent ShadowRoot did not become ready.");

        childHost.addEventListener("ldm-root-v1-root-ready", childReadyHandler);
        childRoot = childHost.attachShadow({ mode: "open" });
        state.childRoot = childRoot;
        childRoot.append(childTarget, childOwnTarget, childInheritedInlineTarget);
        childSheet = new CSSStyleSheet();
        childSheet.replaceSync(
            ":host { " + childSheetVariable + ": " + colors.childSheetBefore + "; }\n" +
            childSelector + " { color: var(" + parentSheetVariable + "); }\n" +
            childOwnSelector + " { color: var(" + childSheetVariable + "); }\n" +
            childInheritedInlineSelector + " { color: var(" + childHostInlineVariable + "); }"
        );
        childRoot.adoptedStyleSheets = [...Array.from(childRoot.adoptedStyleSheets || []), childSheet];
        let childReadyResult = await waitUntil(() => childReady, 3000);
        if(!childReadyResult) throw new Error("Child ShadowRoot did not become ready.");

        report.stage = "initial-output-ready";
        useSiteSpecs = {
            parentOwnSheet: {
                root: parentRoot,
                element: parentTarget,
                aliasElement: parentHost,
                selector: parentSelector,
                property: "color"
            },
            childInheritedSheet: {
                root: childRoot,
                element: childTarget,
                aliasElement: childHost,
                selector: childSelector,
                property: "color"
            },
            childOwnSheet: {
                root: childRoot,
                element: childOwnTarget,
                aliasElement: childHost,
                selector: childOwnSelector,
                property: "color"
            },
            parentOwnInline: {
                root: parentRoot,
                element: parentInlineTarget,
                aliasElement: parentInlineTarget,
                selector: parentInlineSelector,
                property: "color"
            },
            childInheritedInline: {
                root: childRoot,
                element: childInheritedInlineTarget,
                aliasElement: childHost,
                selector: childInheritedInlineSelector,
                property: "color"
            }
        };
        let initial = await waitUntil(() => {
            let snapshot = {};
            for(let [name, spec] of Object.entries(useSiteSpecs)) {
                snapshot[name] = inspectUseSite(
                    spec.root,
                    spec.element,
                    spec.aliasElement,
                    spec.selector,
                    spec.property
                );
            }
            return Object.values(snapshot).every(item => item.resolved) ? snapshot : null;
        }, 3000);
        if(!initial) {
            report.initialInspection = Object.fromEntries(
                Object.entries(useSiteSpecs).map(([name, spec]) => [
                    name,
                    inspectUseSite(
                        spec.root,
                        spec.element,
                        spec.aliasElement,
                        spec.selector,
                        spec.property
                    )
                ])
            );
            throw new Error(
                "Initial Parent / Child ShadowRoot Alias Use-sites did not all resolve: " +
                JSON.stringify(report.initialInspection)
            );
        }
        report.baseline = initial;
        report.fixture = {
            parentSheetRuleCount: parentSheet.cssRules.length,
            childSheetRuleCount: childSheet.cssRules.length,
            parentInlineStyle: parentInlineTarget.getAttribute("style"),
            childHostInlineStyle: childHost.getAttribute("style")
        };

        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyHandler);

        report.stage = "parent-own-and-child-inherited-cssom-mutation";
        let parentDirtyCount = report.sheetDirtyEvents.length;
        parentSheet.cssRules[0].style.setProperty(parentSheetVariable, colors.parentSheetAfter);
        let parentDirty = await waitUntil(() => report.sheetDirtyEvents.length > parentDirtyCount
            ? report.sheetDirtyEvents[parentDirtyCount]
            : null, 3000);
        let parentDirtyValid = parentDirty?.entries?.some(entry =>
            entry.ruleMutations.some(mutation =>
                mutation.kind === "declaration" && mutation.field === "style"
            )
        ) === true;
        let parentUpdated = await waitForChangedUseSites(["parentOwnSheet", "childInheritedSheet"]);
        report.mutations.parentSheet = {
            dirtyEventObserved: parentDirtyValid,
            dirtyEvent: parentDirty || null,
            updatedUseSites: parentUpdated || {
                parentOwnSheet: inspectUseSite(
                    parentRoot,
                    parentTarget,
                    parentHost,
                    parentSelector,
                    "color"
                ),
                childInheritedSheet: inspectUseSite(
                    childRoot,
                    childTarget,
                    childHost,
                    childSelector,
                    "color"
                )
            }
        };
        report.checks.parentOwnCSSOMSourceInvalidation =
            parentDirtyValid &&
            !!parentUpdated?.parentOwnSheet &&
            !!parentUpdated?.childInheritedSheet;
        if(!report.checks.parentOwnCSSOMSourceInvalidation) {
            throw new Error("Parent CSSOM mutation did not produce a dirty event and update both own / inherited use-sites.");
        }

        report.stage = "child-own-cssom-mutation";
        let childDirtyCount = report.sheetDirtyEvents.length;
        childSheet.cssRules[0].style.setProperty(childSheetVariable, colors.childSheetAfter);
        let childDirty = await waitUntil(() => report.sheetDirtyEvents.length > childDirtyCount
            ? report.sheetDirtyEvents[childDirtyCount]
            : null, 3000);
        let childDirtyValid = childDirty?.entries?.some(entry =>
            entry.ruleMutations.some(mutation =>
                mutation.kind === "declaration" && mutation.field === "style"
            )
        ) === true;
        let childUpdated = await waitForChangedUseSites(["childOwnSheet"]);
        report.mutations.childSheet = {
            dirtyEventObserved: childDirtyValid,
            dirtyEvent: childDirty || null,
            updatedUseSites: childUpdated || {
                childOwnSheet: inspectUseSite(
                    childRoot,
                    childOwnTarget,
                    childHost,
                    childOwnSelector,
                    "color"
                )
            }
        };
        report.checks.childOwnCSSOMSourceInvalidation =
            childDirtyValid && !!childUpdated?.childOwnSheet;
        if(!report.checks.childOwnCSSOMSourceInvalidation) {
            throw new Error("Child own CSSOM mutation did not produce a dirty event and update its use-site.");
        }

        report.stage = "parent-own-inline-declaration-map-mutation";
        parentInlineTarget.style.setProperty(parentInlineVariable, colors.parentInlineAfter);
        let parentInlineUpdated = await waitForChangedUseSites(["parentOwnInline"]);
        report.mutations.parentInline = {
            updatedUseSites: parentInlineUpdated || {
                parentOwnInline: inspectUseSite(
                    parentRoot,
                    parentInlineTarget,
                    parentInlineTarget,
                    parentInlineSelector,
                    "color"
                )
            },
            declarationMapSourceChanged: true
        };
        report.checks.parentOwnInlineSourceInvalidation = !!parentInlineUpdated?.parentOwnInline;
        if(!report.checks.parentOwnInlineSourceInvalidation) {
            throw new Error("Parent own Inline Declaration Map mutation did not update its use-site.");
        }

        report.stage = "child-inherited-host-inline-declaration-map-mutation";
        childHost.style.setProperty(childHostInlineVariable, colors.childHostInlineAfter);
        let childInlineUpdated = await waitForChangedUseSites(["childInheritedInline"]);
        report.mutations.childHostInline = {
            updatedUseSites: childInlineUpdated || {
                childInheritedInline: inspectUseSite(
                    childRoot,
                    childInheritedInlineTarget,
                    childHost,
                    childInheritedInlineSelector,
                    "color"
                )
            },
            declarationMapSourceChanged: true
        };
        report.checks.childInheritedInlineSourceInvalidation = !!childInlineUpdated?.childInheritedInline;
        if(!report.checks.childInheritedInlineSourceInvalidation) {
            throw new Error("Child inherited Host Inline Declaration Map mutation did not update its use-site.");
        }

        report.stage = "js-property-registry-revision-mutation";
        let registryTarget = report.baseline.childOwnSheet;
        let registryAliasName = registryTarget?.aliasName;
        let registryBefore = registryAliasName
            ? getOutputPropertyRule(registryAliasName)
            : null;
        if(typeof CSS?.registerProperty !== "function" || !registryAliasName) {
            throw new Error("CSS.registerProperty or Child own Alias Name unavailable.");
        }
        try {
            CSS.registerProperty({
                name: childSheetVariable,
                syntax: "<color>",
                inherits: true,
                initialValue: colors.childSheetAfter
            });
        } catch(error) {
            throw new Error("CSS.registerProperty failed: " + String(error));
        }
        let registryAfter = await waitUntil(() => {
            let current = getOutputPropertyRule(registryAliasName);
            if(!current || current.syntax !== "<color>" || current.inherits !== true) return null;
            return current;
        }, 3000);
        let registryUseSite = inspectUseSite(
            childRoot,
            childOwnTarget,
            childHost,
            childOwnSelector,
            "color"
        );
        report.mutations.jsPropertyRegistry = {
            sourceProperty: childSheetVariable,
            aliasName: registryAliasName,
            before: registryBefore,
            after: registryAfter,
            updatedUseSite: registryUseSite
        };
        report.checks.jsPropertyRegistryRevisionInvalidation =
            !!registryAfter &&
            registryAfter.syntax === "<color>" &&
            registryAfter.inherits === true &&
            registryUseSite.resolved === true;
        if(!report.checks.jsPropertyRegistryRevisionInvalidation) {
            throw new Error("JS CSS.registerProperty did not update the Alias Property Registration.");
        }

        report.stage = "completed";
        report.checks.buildIdsMatch =
            report.build.content === report.expectedBuild.content &&
            report.build.main === report.expectedBuild.main;
        report.checks.initialAllUseSitesResolved = Object.values(report.baseline).every(item => item.resolved);
        report.checks.parentDirtyBatchObserved = report.mutations.parentSheet.dirtyEventObserved === true;
        report.checks.childDirtyBatchObserved = report.mutations.childSheet.dirtyEventObserved === true;
        report.checks.allFourMutationPathsChangedComputedOutput =
            report.checks.parentOwnCSSOMSourceInvalidation &&
            report.checks.childOwnCSSOMSourceInvalidation &&
            report.checks.parentOwnInlineSourceInvalidation &&
            report.checks.childInheritedInlineSourceInvalidation;
        report.pass = Object.values(report.checks).every(Boolean);
    } catch(error) {
        report.error = error?.stack || String(error);
        report.stage = "failed";
        report.pass = false;
    } finally {
        cleanup();
    }

    report.finishedAt = Date.now();
    state.report = report;
    console.log("[LDM CO514 NATURAL SOURCE E2E R37]", report);
    console.log(report.pass
        ? "[LDM CO514 NATURAL SOURCE E2E R37] ALL PASS"
        : "[LDM CO514 NATURAL SOURCE E2E R37] HAS FAILURES");
    return report;
})();