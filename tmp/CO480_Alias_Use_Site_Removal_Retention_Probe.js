// Run in the DevTools page Main World Console with Content CO482 and MAIN MA33.
(async () => {
    let waitUntil = async (callback, timeout = 3000, interval = 30) => {
        let deadline = Date.now() + Math.min(Math.max(timeout, 0), 3000);
        while(Date.now() <= deadline) {
            let value = callback();
            if(value) return value;
            await new Promise(resolve => setTimeout(resolve, interval));
        }
        return null;
    };
    let waitUntilStable = async (callback, timeout = 3000, quietMs = 250) => {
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
            await new Promise(resolve => setTimeout(resolve, 30));
        }
        return null;
    };
    let suffix = Date.now().toString(36);
    let expectedBuild = {
        content: "LDM-CONTENT-20261229-CO482",
        main: "LDM-MAIN-20261228-MA33"
    };
    let report = {
        test: "CO480 Alias Use-site Removal Definition Retention",
        expectedBuild,
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        sections: {
            documentCSSOM: { pass: false, checks: {}, error: null },
            documentInline: { pass: false, checks: {}, error: null },
            shadowRootCSSOM: { pass: false, checks: {}, error: null },
            nestedShadowRootDemand: { pass: false, checks: {}, error: null }
        },
        coverageNotes: [
            "Positive-path runtime coverage: Document CSSOM, Document Inline, ShadowRoot CSSOM, and nested ShadowRoot Demand withdrawal.",
            "Each removal is followed by a no-net-change stylesheet-owner title mutation to request a normal ProcessStyle scan.",
            "Mixed mutations and Deferred Use-site fallback decisions are not directly asserted because the current public runtime has no query interface for the internal fast-path decision."
        ],
        error: null
    };
    let docStyle = document.createElement("style");
    let inlineTarget = document.createElement("div");
    let cssomParent = document.createElement("div");
    let cssomTarget = document.createElement("div");
    let shadowLocalHost = document.createElement("div");
    let nestedOuterHost = document.createElement("div");
    let shadowLocalRoot = null;
    let nestedOuterRoot = null;
    let nestedInnerRootA = null;
    let nestedInnerRootB = null;
    let shadowEnabledByProbe = false;
    let dirtyBatches = [];
    let cleaned = false;
    let dirtyBatchHandler = event => {
        if(event.target !== window || event.bubbles || event.composed ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.channel !== "ldm-sheet-dirty-v1" ||
                payload.type !== "sheet-dirty-batch") return;
            dirtyBatches.push({
                batchId: payload.batchId || payload.requestId || null,
                entries: (payload.entries || []).map(entry => ({
                    sheetID: entry.sheetID ?? null,
                    structureChanged: entry.structureChanged === true,
                    fullReplacement: entry.fullReplacement === true,
                    ruleMutations: (entry.ruleMutations || []).map(item => ({
                        kind: item.kind ?? null,
                        field: item.field ?? null,
                        propertyName: item.propertyName ?? item.property ?? item.name ?? null
                    }))
                }))
            });
        } catch(error) {}
    };
    let cleanup = () => {
        if(cleaned) return;
        cleaned = true;
        window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyBatchHandler);
        docStyle.remove();
        inlineTarget.remove();
        cssomParent.remove();
        shadowLocalHost.remove();
        nestedOuterHost.remove();
        if(shadowEnabledByProbe) {
            try { globalThis.__LDMSetShadowRootProcessingEnabled?.(false); } catch(error) {}
            shadowEnabledByProbe = false;
        }
    };
    let previous = globalThis.__LDM_CO480_ALIAS_USE_SITE_REMOVAL_PROBE__;
    if(typeof previous?.cleanup === "function") previous.cleanup();
    let probeState = {
        report,
        cleanup,
        status: "running",
        startedAt: Date.now()
    };
    globalThis.__LDM_CO480_ALIAS_USE_SITE_REMOVAL_PROBE__ = probeState;
    let finish = () => {
        report.finishedAt = Date.now();
        report.durationMs = report.finishedAt - probeState.startedAt;
        probeState.status = report.pass ? "passed" : "failed";
        cleanup();
        console.log("[LDM CO480 ALIAS USE-SITE REMOVAL] RESULT", report);
        console.log(report.pass
            ? "[LDM CO480 ALIAS USE-SITE REMOVAL] ALL PASS"
            : report.status === "partial"
                ? "[LDM CO480 ALIAS USE-SITE REMOVAL] DOCUMENT PASS / SHADOWROOT SKIPPED"
                : "[LDM CO480 ALIAS USE-SITE REMOVAL] HAS FAILURES");
        return report;
    };
    let queryBuild = async (queryEventName, responseEventName, requestId) => {
        let response = null;
        let handler = event => {
            if(event.target !== window || event.currentTarget !== window ||
                typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) response = payload;
            } catch(error) {}
        };
        window.addEventListener(responseEventName, handler);
        window.dispatchEvent(new CustomEvent(queryEventName, {
            detail: requestId,
            bubbles: false,
            composed: false
        }));
        let result = await waitUntil(() => response, 1000);
        window.removeEventListener(responseEventName, handler);
        return result;
    };
    let getOutputSheets = root => {
        let candidates = [];
        let result = [];
        let seen = new Set();
        try {
            if(root === document) {
                candidates.push(...Array.from(document.styleSheets || []));
                candidates.push(...Array.from(document.adoptedStyleSheets || []));
            } else {
                candidates.push(...Array.from(root.adoptedStyleSheets || []));
                for(let element of root.querySelectorAll?.("style") || []) {
                    if(element.sheet) candidates.push(element.sheet);
                }
            }
        } catch(error) {}
        for(let sheet of candidates) {
            if(!sheet || seen.has(sheet)) continue;
            seen.add(sheet);
            try {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) result.push(sheet);
            } catch(error) {}
        }
        return result;
    };
    let collectRules = (rules, ancestors = [], output = []) => {
        for(let rule of Array.from(rules || [])) {
            output.push({ rule, ancestors });
            let nested = null;
            try { nested = rule.cssRules || null; } catch(error) {}
            if(nested?.length) collectRules(nested, [...ancestors, rule], output);
        }
        return output;
    };
    let extractAlias = value => {
        let match = String(value || "").match(/var\(\s*(--ldm-[a-z0-9_-]+)/i);
        return match?.[1] || null;
    };
    let getCSSOMUseSite = (root, selector, property) => {
        let matches = [];
        for(let sheet of getOutputSheets(root)) {
            let records = [];
            try { records = collectRules(sheet.cssRules || []); } catch(error) {}
            for(let record of records) {
                if(record.rule?.selectorText !== selector || !record.rule.style) continue;
                let value = record.rule.style.getPropertyValue(property).trim();
                let alias = extractAlias(value);
                if(alias) matches.push({
                    sheet,
                    rule: record.rule,
                    value,
                    alias,
                    selector,
                    property
                });
            }
        }
        return matches;
    };
    let getDefinitionRecords = (root, alias, inlineElements = []) => {
        if(!alias) return [];
        let entries = [];
        for(let sheet of getOutputSheets(root)) {
            let records = [];
            try { records = collectRules(sheet.cssRules || []); } catch(error) {}
            for(let record of records) {
                if(!record.rule?.style) continue;
                let value = record.rule.style.getPropertyValue(alias).trim();
                if(value) entries.push({
                    owner: sheet,
                    rule: record.rule,
                    value,
                    selector: record.rule.selectorText || null,
                    cssText: record.rule.cssText || ""
                });
            }
        }
        for(let element of inlineElements) {
            let value = "";
            try { value = element.style.getPropertyValue(alias).trim(); } catch(error) {}
            if(value) entries.push({
                owner: element,
                rule: null,
                value,
                selector: "#" + (element.id || ""),
                cssText: element.getAttribute("style") || ""
            });
        }
        return entries;
    };
    let definitionSignature = entries => JSON.stringify(entries.map(item => ({
        selector: item.selector,
        value: item.value,
        cssText: item.cssText
    })));
    let sameDefinitionIdentity = (previousEntries, nextEntries) => {
        if(!previousEntries?.length || !nextEntries?.length) return false;
        return previousEntries.every(previousEntry => nextEntries.some(nextEntry =>
            nextEntry.owner === previousEntry.owner &&
            nextEntry.rule === previousEntry.rule &&
            nextEntry.value === previousEntry.value
        ));
    };
    let getLifecycleDiagnostic = () => {
        try {
            let instances = globalThis.__LDM_OUTPUT_LIFECYCLE_DIAG_INSTANCES__;
            let instance = Array.isArray(instances) ? instances.at(-1) : null;
            if(!instance || !Array.isArray(instance.events)) return null;
            return {
                buildId: instance.buildId || null,
                scanSequence: instance.scanSequence || 0,
                activeScans: instance.activeScans || 0,
                events: instance.events
            };
        } catch(error) {
            return null;
        }
    };
    let requestGeneralProcessStyle = async () => {
        let diagnosticBefore = getLifecycleDiagnostic();
        let previousTitle = docStyle.getAttribute("title");
        docStyle.setAttribute("title", "ldm-co480-process-style-trigger-" + suffix);
        if(previousTitle === null) docStyle.removeAttribute("title");
        else docStyle.setAttribute("title", previousTitle);
        await new Promise(resolve => setTimeout(resolve, 40));
        let scan = null;
        if(diagnosticBefore) {
            scan = await waitUntil(() => {
                let current = getLifecycleDiagnostic();
                return current &&
                    current.scanSequence > diagnosticBefore.scanSequence &&
                    current.activeScans === 0
                    ? current
                    : null;
            }, 3000, 30);
        }
        return {
            requested: true,
            scanObserved: !!scan,
            scanSequenceBefore: diagnosticBefore?.scanSequence ?? null,
            scanSequenceAfter: scan?.scanSequence ?? getLifecycleDiagnostic()?.scanSequence ?? null,
            fallbackStableWaitUsed: !diagnosticBefore
        };
    };
    let removeCSSOMDeclaration = async (root, sourceStyle, selector, property) => {
        let sourceRule = Array.from(sourceStyle.sheet?.cssRules || [])
            .find(rule => rule.selectorText === selector);
        if(!sourceRule?.style) throw new Error("Source CSSStyleRule not found: " + selector);
        let batchStart = dirtyBatches.length;
        sourceRule.style.removeProperty(property);
        let dirtyBatch = await waitUntil(() => dirtyBatches.slice(batchStart).find(batch =>
            batch.entries.some(entry => entry.ruleMutations.some(mutation =>
                mutation.kind === "declaration"
            ))
        ), 3000);
        return {
            dirtyBatch,
            useMatches: getCSSOMUseSite(root, selector, property)
        };
    };
    let triggerAndValidateGeneralScan = async (root, alias, inlineElements, selector, property, previousDefinitions) => {
        let trigger = await requestGeneralProcessStyle();
        let stable = await waitUntilStable(() => {
            let definitions = getDefinitionRecords(root, alias, inlineElements);
            let useMatches = selector ? getCSSOMUseSite(root, selector, property) : [];
            let inlineValue = inlineElements?.[0]?.style?.getPropertyValue(property)?.trim() || "";
            let stillRemoved = selector ? useMatches.length === 0 : !extractAlias(inlineValue);
            if(!definitions.length || !stillRemoved) return null;
            return {
                signature: definitionSignature(definitions) + "|" + useMatches.length + "|" + inlineValue,
                definitions,
                useMatches,
                inlineValue
            };
        }, 3000, 700);
        return {
            trigger,
            stable,
            definitionIdentityPreserved: !!stable &&
                sameDefinitionIdentity(previousDefinitions, stable.definitions),
            definitionStillPresent: !!stable?.definitions?.length
        };
    };
    let recordSectionError = (section, error) => {
        section.error = String(error?.message || error);
        section.errorDetails = {
            name: error?.name || "Error",
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 1800) : null
        };
        section.pass = false;
    };
    try {
        let requestId = "CO480-BUILD-" + suffix;
        let [mainResponse, contentResponse] = await Promise.all([
            queryBuild("ldm-main-build-id-query-v1-event", "ldm-main-build-id-response-v1-event", requestId),
            queryBuild("ldm-content-build-id-query-v1-event", "ldm-content-build-id-response-v1-event", requestId)
        ]);
        report.build = {
            main: mainResponse?.buildId || "(no response)",
            content: contentResponse?.buildId || "(no response)"
        };
        report.checks = {
            buildIdsMatch: report.build.main === expectedBuild.main &&
                report.build.content === expectedBuild.content
        };
        if(!report.checks.buildIdsMatch) {
            report.error = "Build ID mismatch";
            alert(
                "[LDM CO480 Alias Use-site Removal] Build ID mismatch.\n" +
                "Expected Content: " + expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main + "\n" +
                "Load the matching Content CO482 and MAIN MA33 builds, refresh, then rerun."
            );
            return finish();
        }
        if(!document.head || !document.body) throw new Error("Document head or body is unavailable.");
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchHandler);
        report.stage = "fixture-setup";

        let cssomVariable = "--co480-cssom-" + suffix;
        let inlineVariable = "--co480-inline-" + suffix;
        let shadowVariable = "--co480-shadow-" + suffix;
        let nestedVariable = "--co480-nested-" + suffix;
        let cssomSelector = ".ldm-co480-cssom-use-" + suffix;
        let localShadowSelector = ".ldm-co480-shadow-use-" + suffix;
        let nestedSelectorA = ".ldm-co480-nested-use-a-" + suffix;
        let nestedSelectorB = ".ldm-co480-nested-use-b-" + suffix;

        docStyle.id = "ldm-co480-alias-removal-source-" + suffix;
        docStyle.textContent = [
            ".ldm-co480-cssom-parent-" + suffix + " { " + cssomVariable + ": rgb(39, 77, 113); }",
            cssomSelector + " { color: var(" + cssomVariable + "); }",
            ":root { " + nestedVariable + ": rgb(43, 81, 119); }"
        ].join("\n");
        cssomParent.className = "ldm-co480-cssom-parent-" + suffix;
        cssomTarget.className = cssomSelector.slice(1);
        cssomTarget.textContent = "Document CSSOM Use-site";
        cssomParent.append(cssomTarget);
        inlineTarget.id = "ldm-co480-inline-use-" + suffix;
        inlineTarget.setAttribute("style",
            inlineVariable + ": rgb(47, 85, 123); color: var(" + inlineVariable + ");"
        );

        let shadowEnableResult = globalThis.__LDMSetShadowRootProcessingEnabled?.(true);
        shadowEnabledByProbe = shadowEnableResult?.enabled === true;
        if(!shadowEnabledByProbe) {
            report.coverageNotes.push(
                "ShadowRoot cannot be toggled from the page Main World. Enable 進階選項 > ShadowRoot 處理 in the LDM extension popup, refresh the page, and rerun to execute the ShadowRoot sections."
            );
        }

        shadowLocalHost.id = "ldm-co480-shadow-local-host-" + suffix;
        shadowLocalRoot = shadowLocalHost.attachShadow({ mode: "open" });
        let shadowLocalStyle = document.createElement("style");
        let shadowLocalTarget = document.createElement("div");
        shadowLocalStyle.textContent = [
            ":host { " + shadowVariable + ": rgb(51, 89, 127); }",
            localShadowSelector + " { color: var(" + shadowVariable + "); }"
        ].join("\n");
        shadowLocalTarget.className = localShadowSelector.slice(1);
        shadowLocalTarget.textContent = "ShadowRoot local CSSOM Use-site";
        shadowLocalRoot.append(shadowLocalStyle, shadowLocalTarget);

        nestedOuterHost.id = "ldm-co480-nested-outer-host-" + suffix;
        nestedOuterRoot = nestedOuterHost.attachShadow({ mode: "open" });
        let nestedHostA = document.createElement("div");
        let nestedHostB = document.createElement("div");
        nestedHostA.id = "ldm-co480-nested-host-a-" + suffix;
        nestedHostB.id = "ldm-co480-nested-host-b-" + suffix;
        nestedInnerRootA = nestedHostA.attachShadow({ mode: "open" });
        nestedInnerRootB = nestedHostB.attachShadow({ mode: "open" });
        let nestedStyleA = document.createElement("style");
        let nestedStyleB = document.createElement("style");
        let nestedTargetA = document.createElement("div");
        let nestedTargetB = document.createElement("div");
        nestedStyleA.textContent = nestedSelectorA + " { color: var(" + nestedVariable + "); }";
        nestedStyleB.textContent = nestedSelectorB + " { color: var(" + nestedVariable + "); }";
        nestedTargetA.className = nestedSelectorA.slice(1);
        nestedTargetB.className = nestedSelectorB.slice(1);
        nestedTargetA.textContent = "Nested ShadowRoot consumer A";
        nestedTargetB.textContent = "Nested ShadowRoot consumer B";
        nestedInnerRootA.append(nestedStyleA, nestedTargetA);
        nestedInnerRootB.append(nestedStyleB, nestedTargetB);
        nestedOuterRoot.append(nestedHostA, nestedHostB);

        document.head.append(docStyle);
        document.body.append(cssomParent, inlineTarget, shadowLocalHost, nestedOuterHost);
        await new Promise(resolve => setTimeout(resolve, 80));

        report.stage = "initial-output";
        let cssomInitial = await waitUntilStable(() => {
            let use = getCSSOMUseSite(document, cssomSelector, "color");
            if(!use.length) return null;
            let definitions = getDefinitionRecords(document, use[0].alias);
            if(!definitions.length) return null;
            return {
                signature: use[0].alias + "|" + definitionSignature(definitions),
                use: use[0],
                definitions
            };
        }, 3000, 220);
        let inlineInitial = await waitUntilStable(() => {
            let alias = extractAlias(inlineTarget.style.getPropertyValue("color"));
            if(!alias) return null;
            let definitions = getDefinitionRecords(document, alias, [inlineTarget]);
            if(!definitions.length) return null;
            return {
                signature: alias + "|" + definitionSignature(definitions),
                alias,
                definitions,
                inlineValue: inlineTarget.style.getPropertyValue("color").trim()
            };
        }, 3000, 220);
        let shadowInitial = await waitUntilStable(() => {
            let use = getCSSOMUseSite(shadowLocalRoot, localShadowSelector, "color");
            if(!use.length) return null;
            let definitions = getDefinitionRecords(shadowLocalRoot, use[0].alias);
            if(!definitions.length) return null;
            return {
                signature: use[0].alias + "|" + definitionSignature(definitions),
                use: use[0],
                definitions
            };
        }, 3000, 220);
        let nestedInitial = await waitUntilStable(() => {
            let useA = getCSSOMUseSite(nestedInnerRootA, nestedSelectorA, "color");
            let useB = getCSSOMUseSite(nestedInnerRootB, nestedSelectorB, "color");
            if(!useA.length || !useB.length) return null;
            let aliases = [...new Set([useA[0].alias, useB[0].alias])];
            let definitionsByAlias = new Map(aliases.map(alias => [
                alias,
                getDefinitionRecords(document, alias)
            ]));
            if([...definitionsByAlias.values()].some(items => !items.length)) return null;
            return {
                signature: aliases.join("|") + "|" +
                    aliases.map(alias => definitionSignature(definitionsByAlias.get(alias))).join("|"),
                useA: useA[0],
                useB: useB[0],
                aliases,
                definitionsByAlias
            };
        }, 3000, 220);

        report.initial = {
            documentCSSOM: cssomInitial ? {
                alias: cssomInitial.use.alias,
                useSiteValue: cssomInitial.use.value,
                definitionOutputCount: cssomInitial.definitions.length,
                definitionSelectors: cssomInitial.definitions.map(item => item.selector)
            } : null,
            documentInline: inlineInitial ? {
                alias: inlineInitial.alias,
                inlineUseSiteValue: inlineInitial.inlineValue,
                definitionOutputCount: inlineInitial.definitions.length,
                definitionSelectors: inlineInitial.definitions.map(item => item.selector)
            } : null,
            shadowRootCSSOM: shadowInitial ? {
                alias: shadowInitial.use.alias,
                useSiteValue: shadowInitial.use.value,
                definitionOutputCount: shadowInitial.definitions.length,
                definitionSelectors: shadowInitial.definitions.map(item => item.selector)
            } : null,
            nestedShadowRootDemand: nestedInitial ? {
                aliasA: nestedInitial.useA.alias,
                aliasB: nestedInitial.useB.alias,
                aliasesShared: nestedInitial.useA.alias === nestedInitial.useB.alias,
                definitionCounts: Object.fromEntries(
                    [...nestedInitial.definitionsByAlias].map(([alias, entries]) => [alias, entries.length])
                )
            } : null
        };

        let documentCSSOMSection = report.sections.documentCSSOM;
        try {
            if(!cssomInitial) throw new Error("Document CSSOM fixture did not create both Use-site and Definition Output.");
            let mutation = await removeCSSOMDeclaration(document, docStyle, cssomSelector, "color");
            let postRemoval = await waitUntilStable(() => {
                let use = getCSSOMUseSite(document, cssomSelector, "color");
                let definitions = getDefinitionRecords(document, cssomInitial.use.alias);
                if(use.length || !definitions.length) return null;
                return {
                    signature: definitionSignature(definitions),
                    definitions
                };
            }, 3000, 220);
            documentCSSOMSection.checks.dirtyBatchObserved = !!mutation.dirtyBatch;
            documentCSSOMSection.checks.singleDeclarationMutation =
                mutation.dirtyBatch?.entries.some(entry =>
                    entry.ruleMutations.length === 1 &&
                    entry.ruleMutations[0].kind === "declaration"
                ) === true;
            documentCSSOMSection.checks.useSiteOutputRemoved = !!postRemoval;
            documentCSSOMSection.checks.definitionOutputRetained =
                !!postRemoval?.definitions?.length;
            documentCSSOMSection.checks.definitionOutputIdentityRetained =
                !!postRemoval && sameDefinitionIdentity(cssomInitial.definitions, postRemoval.definitions);
            let general = await triggerAndValidateGeneralScan(
                document,
                cssomInitial.use.alias,
                [],
                cssomSelector,
                "color",
                cssomInitial.definitions
            );
            documentCSSOMSection.generalProcessStyle = general.trigger;
            documentCSSOMSection.checks.definitionSurvivesGeneralProcessStyle =
                general.definitionStillPresent;
            documentCSSOMSection.checks.definitionIdentitySurvivesGeneralProcessStyle =
                general.definitionIdentityPreserved;
            documentCSSOMSection.checks.useSiteRemainsRemoved =
                !!general.stable && general.useMatches.length === 0;
            documentCSSOMSection.details = {
                alias: cssomInitial.use.alias,
                dirtyBatch: mutation.dirtyBatch || null,
                immediateUseSiteMatchesAfterMutation: mutation.useMatches.map(item => ({
                    value: item.value,
                    selector: item.selector
                })),
                useSiteMatchesAfterRemovalWait: getCSSOMUseSite(document, cssomSelector, "color").map(item => ({
                    value: item.value,
                    selector: item.selector
                })),
                definitionRecordsAfterRemovalWait: getDefinitionRecords(document, cssomInitial.use.alias).map(item => ({
                    selector: item.selector,
                    value: item.value
                })),
                definitionCountBefore: cssomInitial.definitions.length,
                definitionCountAfterRemoval: postRemoval?.definitions?.length || 0,
                definitionCountAfterProcessStyle: general.stable?.definitions?.length || 0,
                useSiteCountAfterProcessStyle: general.stable?.useMatches?.length ?? null
            };
            documentCSSOMSection.pass = Object.values(documentCSSOMSection.checks).every(value => value === true);
        } catch(error) {
            recordSectionError(documentCSSOMSection, error);
        }

        let documentInlineSection = report.sections.documentInline;
        try {
            if(!inlineInitial) throw new Error("Document Inline fixture did not create an Alias Use-site and Definition Output.");
            inlineTarget.style.removeProperty("color");
            let postRemoval = await waitUntilStable(() => {
                let value = inlineTarget.style.getPropertyValue("color").trim();
                let definitions = getDefinitionRecords(document, inlineInitial.alias, [inlineTarget]);
                if(extractAlias(value) || !definitions.length) return null;
                return {
                    signature: definitionSignature(definitions) + "|" + value,
                    definitions,
                    value
                };
            }, 3000, 220);
            documentInlineSection.checks.inlineUseSiteRemoved =
                inlineTarget.style.getPropertyValue("color").trim() === "";
            documentInlineSection.checks.definitionOutputRetained =
                !!postRemoval?.definitions?.length;
            documentInlineSection.checks.definitionOutputIdentityRetained =
                !!postRemoval && sameDefinitionIdentity(inlineInitial.definitions, postRemoval.definitions);
            let general = await triggerAndValidateGeneralScan(
                document,
                inlineInitial.alias,
                [inlineTarget],
                null,
                "color",
                inlineInitial.definitions
            );
            documentInlineSection.generalProcessStyle = general.trigger;
            documentInlineSection.checks.definitionSurvivesGeneralProcessStyle =
                general.definitionStillPresent;
            documentInlineSection.checks.definitionIdentitySurvivesGeneralProcessStyle =
                general.definitionIdentityPreserved;
            documentInlineSection.checks.inlineUseSiteRemainsRemoved =
                !!general.stable && !extractAlias(general.inlineValue);
            documentInlineSection.details = {
                alias: inlineInitial.alias,
                inlineValueBefore: inlineInitial.inlineValue,
                inlineValueAfterRemoval: postRemoval?.value ?? null,
                definitionCountBefore: inlineInitial.definitions.length,
                definitionCountAfterRemoval: postRemoval?.definitions?.length || 0,
                definitionCountAfterProcessStyle: general.stable?.definitions?.length || 0
            };
            documentInlineSection.pass = Object.values(documentInlineSection.checks).every(value => value === true);
        } catch(error) {
            recordSectionError(documentInlineSection, error);
        }

        let shadowSection = report.sections.shadowRootCSSOM;
        try {
            if(!shadowInitial) throw new Error("ShadowRoot CSSOM fixture did not create both Use-site and Definition Output.");
            let mutation = await removeCSSOMDeclaration(shadowLocalRoot, shadowLocalRoot.querySelector("style"), localShadowSelector, "color");
            let postRemoval = await waitUntilStable(() => {
                let use = getCSSOMUseSite(shadowLocalRoot, localShadowSelector, "color");
                let definitions = getDefinitionRecords(shadowLocalRoot, shadowInitial.use.alias);
                if(use.length || !definitions.length) return null;
                return {
                    signature: definitionSignature(definitions),
                    definitions
                };
            }, 3000, 220);
            shadowSection.checks.dirtyBatchObserved = !!mutation.dirtyBatch;
            shadowSection.checks.useSiteOutputRemoved = !!postRemoval;
            shadowSection.checks.definitionOutputRetained =
                !!postRemoval?.definitions?.length;
            shadowSection.checks.definitionOutputIdentityRetained =
                !!postRemoval && sameDefinitionIdentity(shadowInitial.definitions, postRemoval.definitions);
            let general = await triggerAndValidateGeneralScan(
                shadowLocalRoot,
                shadowInitial.use.alias,
                [],
                localShadowSelector,
                "color",
                shadowInitial.definitions
            );
            shadowSection.generalProcessStyle = general.trigger;
            shadowSection.checks.definitionSurvivesGeneralProcessStyle =
                general.definitionStillPresent;
            shadowSection.checks.definitionIdentitySurvivesGeneralProcessStyle =
                general.definitionIdentityPreserved;
            shadowSection.checks.useSiteRemainsRemoved =
                !!general.stable && general.stable.useMatches.length === 0;
            shadowSection.details = {
                alias: shadowInitial.use.alias,
                dirtyBatch: mutation.dirtyBatch || null,
                immediateUseSiteMatchesAfterMutation: mutation.useMatches.map(item => ({
                    value: item.value,
                    selector: item.selector
                })),
                useSiteMatchesAfterRemovalWait: getCSSOMUseSite(shadowLocalRoot, localShadowSelector, "color").map(item => ({
                    value: item.value,
                    selector: item.selector
                })),
                definitionRecordsAfterRemovalWait: getDefinitionRecords(shadowLocalRoot, shadowInitial.use.alias).map(item => ({
                    selector: item.selector,
                    value: item.value
                })),
                definitionCountBefore: shadowInitial.definitions.length,
                definitionCountAfterRemoval: postRemoval?.definitions?.length || 0,
                definitionCountAfterProcessStyle: general.stable?.definitions?.length || 0,
                useSiteCountAfterProcessStyle: general.stable?.useMatches?.length ?? null
            };
            shadowSection.pass = Object.values(shadowSection.checks).every(value => value === true);
        } catch(error) {
            if(!shadowInitial) {
                shadowSection.skipped = true;
                shadowSection.error = "SKIPPED: ShadowRoot processing is not enabled in the LDM extension.";
            } else {
                recordSectionError(shadowSection, error);
            }
        }

        let nestedSection = report.sections.nestedShadowRootDemand;
        try {
            if(!nestedInitial) throw new Error("Nested ShadowRoot fixtures did not create both Use-sites and their Document Definition Outputs.");
            let definitionsBefore = new Map(
                nestedInitial.aliases.map(alias => [
                    alias,
                    getDefinitionRecords(document, alias)
                ])
            );
            let mutationA = await removeCSSOMDeclaration(
                nestedInnerRootA,
                nestedInnerRootA.querySelector("style"),
                nestedSelectorA,
                "color"
            );
            let afterA = await waitUntilStable(() => {
                let useA = getCSSOMUseSite(nestedInnerRootA, nestedSelectorA, "color");
                let useB = getCSSOMUseSite(nestedInnerRootB, nestedSelectorB, "color");
                let definitionsByAlias = new Map(nestedInitial.aliases.map(alias => [
                    alias,
                    getDefinitionRecords(document, alias)
                ]));
                if(useA.length || !useB.length ||
                    [...definitionsByAlias.values()].some(items => !items.length)) return null;
                return {
                    signature: nestedInitial.aliases.map(alias =>
                        definitionSignature(definitionsByAlias.get(alias))
                    ).join("|") + "|" + useB[0].value,
                    definitionsByAlias,
                    useB
                };
            }, 3000, 220);
            nestedSection.checks.firstRemovalDirtyBatchObserved = !!mutationA.dirtyBatch;
            nestedSection.checks.firstRemovalIsSingleDeclaration =
                mutationA.dirtyBatch?.entries.some(entry =>
                    entry.ruleMutations.length === 1 &&
                    entry.ruleMutations[0].kind === "declaration"
                ) === true;
            nestedSection.checks.firstDescendantUseSiteRemoved = !!afterA;
            nestedSection.checks.siblingDescendantUseSiteRetained =
                !!afterA?.useB?.length;
            nestedSection.checks.documentDefinitionRetainedAfterFirstDemandWithdrawal =
                !!afterA && nestedInitial.aliases.every(alias =>
                    sameDefinitionIdentity(definitionsBefore.get(alias), afterA.definitionsByAlias.get(alias))
                );
            let generalA = await requestGeneralProcessStyle();
            let afterGeneralA = await waitUntilStable(() => {
                let useB = getCSSOMUseSite(nestedInnerRootB, nestedSelectorB, "color");
                let definitionsByAlias = new Map(nestedInitial.aliases.map(alias => [
                    alias,
                    getDefinitionRecords(document, alias)
                ]));
                if(!useB.length ||
                    [...definitionsByAlias.values()].some(items => !items.length)) return null;
                return {
                    signature: nestedInitial.aliases.map(alias =>
                        definitionSignature(definitionsByAlias.get(alias))
                    ).join("|") + "|" + useB[0].value,
                    definitionsByAlias,
                    useB
                };
            }, 3000, 500);
            nestedSection.generalProcessStyleAfterFirstRemoval = generalA;
            nestedSection.checks.firstWithdrawalSurvivesGeneralProcessStyle =
                !!afterGeneralA && nestedInitial.aliases.every(alias =>
                    sameDefinitionIdentity(definitionsBefore.get(alias), afterGeneralA.definitionsByAlias.get(alias))
                );
            nestedSection.checks.siblingUseSiteSurvivesGeneralProcessStyle =
                !!afterGeneralA?.useB?.length;

            let mutationB = await removeCSSOMDeclaration(
                nestedInnerRootB,
                nestedInnerRootB.querySelector("style"),
                nestedSelectorB,
                "color"
            );
            let afterB = await waitUntilStable(() => {
                let useA = getCSSOMUseSite(nestedInnerRootA, nestedSelectorA, "color");
                let useB = getCSSOMUseSite(nestedInnerRootB, nestedSelectorB, "color");
                let definitionsByAlias = new Map(nestedInitial.aliases.map(alias => [
                    alias,
                    getDefinitionRecords(document, alias)
                ]));
                if(useA.length || useB.length ||
                    [...definitionsByAlias.values()].some(items => !items.length)) return null;
                return {
                    signature: nestedInitial.aliases.map(alias =>
                        definitionSignature(definitionsByAlias.get(alias))
                    ).join("|"),
                    definitionsByAlias
                };
            }, 3000, 220);
            nestedSection.checks.finalRemovalDirtyBatchObserved = !!mutationB.dirtyBatch;
            nestedSection.checks.finalRemovalIsSingleDeclaration =
                mutationB.dirtyBatch?.entries.some(entry =>
                    entry.ruleMutations.length === 1 &&
                    entry.ruleMutations[0].kind === "declaration"
                ) === true;
            nestedSection.checks.finalDescendantUseSiteRemoved = !!afterB;
            nestedSection.checks.documentDefinitionRetainedAfterFinalDemandWithdrawal =
                !!afterB && nestedInitial.aliases.every(alias =>
                    sameDefinitionIdentity(definitionsBefore.get(alias), afterB.definitionsByAlias.get(alias))
                );
            let generalB = await requestGeneralProcessStyle();
            let afterGeneralB = await waitUntilStable(() => {
                let useA = getCSSOMUseSite(nestedInnerRootA, nestedSelectorA, "color");
                let useB = getCSSOMUseSite(nestedInnerRootB, nestedSelectorB, "color");
                let definitionsByAlias = new Map(nestedInitial.aliases.map(alias => [
                    alias,
                    getDefinitionRecords(document, alias)
                ]));
                if(useA.length || useB.length ||
                    [...definitionsByAlias.values()].some(items => !items.length)) return null;
                return {
                    signature: nestedInitial.aliases.map(alias =>
                        definitionSignature(definitionsByAlias.get(alias))
                    ).join("|"),
                    definitionsByAlias
                };
            }, 3000, 500);
            nestedSection.generalProcessStyleAfterFinalRemoval = generalB;
            nestedSection.checks.finalWithdrawalSurvivesGeneralProcessStyle =
                !!afterGeneralB && nestedInitial.aliases.every(alias =>
                    sameDefinitionIdentity(definitionsBefore.get(alias), afterGeneralB.definitionsByAlias.get(alias))
                );
            nestedSection.details = {
                aliases: nestedInitial.aliases,
                aliasesShared: nestedInitial.useA.alias === nestedInitial.useB.alias,
                dirtyBatchA: mutationA.dirtyBatch || null,
                dirtyBatchB: mutationB.dirtyBatch || null,
                definitionCountsBefore: Object.fromEntries(
                    [...definitionsBefore].map(([alias, entries]) => [alias, entries.length])
                ),
                definitionCountsAfterFirstRemoval: Object.fromEntries(
                    [...(afterA?.definitionsByAlias || new Map())].map(([alias, entries]) => [alias, entries.length])
                ),
                definitionCountsAfterFinalRemoval: Object.fromEntries(
                    [...(afterB?.definitionsByAlias || new Map())].map(([alias, entries]) => [alias, entries.length])
                ),
                definitionCountsAfterGeneralProcessStyle: Object.fromEntries(
                    [...(afterGeneralB?.definitionsByAlias || new Map())].map(([alias, entries]) => [alias, entries.length])
                )
            };
            nestedSection.pass = Object.values(nestedSection.checks).every(value => value === true);
        } catch(error) {
            if(!nestedInitial && !shadowInitial) {
                nestedSection.skipped = true;
                nestedSection.error = "SKIPPED: No ShadowRoot initial output was created; enable ShadowRoot processing in LDM and retry.";
            } else {
                recordSectionError(nestedSection, error);
            }
        }

        report.stage = "completed";
        report.pass = Object.values(report.sections).every(section => section.pass === true);
        let skippedSections = Object.values(report.sections).filter(section => section.skipped === true);
        report.status = report.pass
            ? "passed"
            : skippedSections.length &&
                Object.values(report.sections)
                    .filter(section => section.skipped !== true)
                    .every(section => section.pass === true)
                ? "partial"
                : "failed";
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error?.message || error);
        report.errorDetails = {
            name: error?.name || "Error",
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2200) : null
        };
    }
    probeState.report = report;
    return finish();
})();