(async () => {
    let waitUntil = async (callback, timeout = 3000, interval = 35) => {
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
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let suffix = Date.now().toString(36);
    let targetSelectors = [
        ".co465-shared",
        ".co465-a-only",
        ".co465-b-only",
        ".co465-safe"
    ];
    let deferredSelectors = targetSelectors.slice(0, 3);
    let expectedReason = "variable-color-function-alias-registration-syntax-not-universal";
    let report = {
        test: "CO465 Alias Deferred Consumer Reverse-Index Regression",
        expectedBuild: {
            content: "LDM-CONTENT-20261228-CO467",
            main: "LDM-MAIN-20261227-MA31"
        },
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let styleElement = document.createElement("style");
    let targetElements = [];
    let cleaned = false;
    let prior = globalThis.__LDM_CO465_DEFERRED_CONSUMER_PROBE__;
    if(typeof prior?.cleanup === "function") prior.cleanup();
    let cleanup = () => {
        if(cleaned) return;
        cleaned = true;
        restoreInstrumentation();
        styleElement.remove();
        for(let element of targetElements) element.remove();
    };
    let originalMapSet = Map.prototype.set;
    let originalMapGet = Map.prototype.get;
    let originalSetAdd = Set.prototype.add;
    let originalSetDelete = Set.prototype.delete;
    let originalSetHas = Set.prototype.has;
    let instrumentationInstalled = false;
    let reasonWrites = [];
    let instrumentedMapSetCallCount = 0;
    let setEventsByRef = new Map();
    let setEventSequence = 0;
    let lifecycleDiagnostic = globalThis.__LDM_OUTPUT_LIFECYCLE_DIAG_INSTANCES__?.at(-1) || null;
    let initialLifecycleEventCount = lifecycleDiagnostic?.events?.length || 0;
    function recordSetEvent(ref, type, target) {
        let events = setEventsByRef.get(ref);
        if(!events) setEventsByRef.set(ref, events = []);
        events.push({ type, target, sequence: ++setEventSequence });
    }
    function restoreInstrumentation() {
        if(!instrumentationInstalled) return;
        Map.prototype.set = originalMapSet;
        Set.prototype.add = originalSetAdd;
        Set.prototype.delete = originalSetDelete;
        instrumentationInstalled = false;
    }
    function installInstrumentation() {
        Map.prototype.set = function(key, value) {
            instrumentedMapSetCallCount++;
            if(typeof key === "string" && key.includes(":") &&
                typeof value === "string" &&
                /(?:registration|color-function|use-site|keyframe|deferred)/i.test(value)) {
                reasonWrites.push({ target: this, ref: key, reason: value, stack: new Error().stack });
            }
            return originalMapSet.call(this, key, value);
        };
        Set.prototype.add = function(value) {
            let result = originalSetAdd.call(this, value);
            if(typeof value === "string" && value.includes(":")) {
                recordSetEvent(value, "add", this);
            }
            return result;
        };
        Set.prototype.delete = function(value) {
            let hadValue = originalSetHas.call(this, value);
            let result = originalSetDelete.call(this, value);
            if(hadValue && typeof value === "string" && value.includes(":")) {
                recordSetEvent(value, "delete", this);
            }
            return result;
        };
        instrumentationInstalled = true;
    }
    globalThis.__LDM_CO465_DEFERRED_CONSUMER_PROBE__ = { report, cleanup };
    let finish = () => {
        restoreInstrumentation();
        report.finishedAt = Date.now();
        cleanup();
        console.log("[LDM CO465 DEFERRED CONSUMER]", report);
        console.log(report.pass
            ? "[LDM CO465 DEFERRED CONSUMER] ALL PASS"
            : "[LDM CO465 DEFERRED CONSUMER] HAS FAILURES");
        return report;
    };
    let getOutputSheets = () => {
        let result = [];
        let seen = new Set();
        let candidates = [];
        try { candidates.push(...Array.from(document.styleSheets || [])); } catch(error) {}
        try { candidates.push(...Array.from(document.adoptedStyleSheets || [])); } catch(error) {}
        for(let sheet of candidates) {
            if(seen.has(sheet)) continue;
            seen.add(sheet);
            try {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) result.push(sheet);
            } catch(error) {}
        }
        return result;
    };
    let collectRules = (rules, output = []) => {
        for(let rule of Array.from(rules || [])) {
            output.push(rule);
            let nested = null;
            try { nested = rule.cssRules || null; } catch(error) {}
            if(nested?.length) collectRules(nested, output);
        }
        return output;
    };
    let getOutputSnapshot = () => {
        let rulesBySelector = {};
        for(let selector of targetSelectors) rulesBySelector[selector] = [];
        for(let sheet of getOutputSheets()) {
            let rules = [];
            try { rules = collectRules(sheet.cssRules || []); } catch(error) {}
            for(let rule of rules) {
                if(!rule?.style || !targetSelectors.includes(rule.selectorText)) continue;
                rulesBySelector[rule.selectorText].push({
                    color: rule.style.getPropertyValue("color").trim(),
                    cssText: rule.cssText
                });
            }
        }
        let signature = JSON.stringify(rulesBySelector);
        return { rulesBySelector, signature };
    };
    let getComputedColors = () => targetElements.map(element => getComputedStyle(element).color);
    let hasAliasColorOutput = (snapshot, selector) =>
        (snapshot.rulesBySelector[selector] || []).some(item =>
            item.color && !item.color.includes("--co465-")
        );
    let hasSourceVariableReference = snapshot =>
        targetSelectors.some(selector =>
            (snapshot.rulesBySelector[selector] || []).some(item =>
                item.color.includes("--co465-a") ||
                item.color.includes("--co465-b") ||
                item.color.includes("--co465-safe")
            )
        );
    try {
        if(!document.head || !document.body) throw new Error("Document head or body is unavailable.");
        let requestId = "CO465-BUILD-" + suffix;
        let mainResponse = null;
        let contentResponse = null;
        let mainHandler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) mainResponse = payload;
            } catch(error) {}
        };
        let contentHandler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) contentResponse = payload;
            } catch(error) {}
        };
        window.addEventListener("ldm-main-build-id-response-v1-event", mainHandler);
        window.addEventListener("ldm-content-build-id-response-v1-event", contentHandler);
        window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event", {
            detail: requestId, bubbles: false, composed: false
        }));
        window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
            detail: requestId, bubbles: false, composed: false
        }));
        let handshake = await waitUntil(() => mainResponse && contentResponse, 1000);
        window.removeEventListener("ldm-main-build-id-response-v1-event", mainHandler);
        window.removeEventListener("ldm-content-build-id-response-v1-event", contentHandler);
        report.build = {
            main: mainResponse?.buildId || "(no response)",
            content: contentResponse?.buildId || "(no response)"
        };
        report.checks.buildIdsMatch = !!handshake &&
            report.build.main === report.expectedBuild.main &&
            report.build.content === report.expectedBuild.content;
        if(!report.checks.buildIdsMatch) {
            report.error = "Build ID mismatch";
            alert(
                "[LDM CO465 Deferred Consumer] Build ID mismatch.\n" +
                "Expected Content: " + report.expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + report.expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main + "\n" +
                "Load Content CO467 and MAIN MA31, refresh the page, then run the probe again."
            );
            return finish();
        }

        report.stage = "fixture-setup";
        let restrictedCSS = [
            "@property --co465-a { syntax: \"<number>+\"; inherits: true; initial-value: 30 60 90; }",
            "@property --co465-b { syntax: \"<number>+\"; inherits: true; initial-value: 90 60 30; }",
            ":root { --co465-a: 30 60 90; --co465-b: 90 60 30; --co465-safe: rgb(36 74 112); }",
            ".co465-shared { color: color-mix(in srgb, rgb(var(--co465-a)) 50%, rgb(var(--co465-b))); }",
            ".co465-a-only { color: rgb(var(--co465-a)); }",
            ".co465-b-only { color: rgb(var(--co465-b)); }",
            ".co465-safe { color: var(--co465-safe); }"
        ].join("\n");
        let unrestrictedCSS = [
            ":root { --co465-a: 30 60 90; --co465-b: 90 60 30; --co465-safe: rgb(36 74 112); }",
            ".co465-shared { color: color-mix(in srgb, rgb(var(--co465-a)) 50%, rgb(var(--co465-b))); }",
            ".co465-a-only { color: rgb(var(--co465-a)); }",
            ".co465-b-only { color: rgb(var(--co465-b)); }",
            ".co465-safe { color: var(--co465-safe); }"
        ].join("\n");
        styleElement.id = "co465-deferred-consumer-" + suffix;
        for(let selector of targetSelectors) {
            let element = document.createElement("div");
            element.className = selector.slice(1);
            element.textContent = "CO465";
            element.style.cssText = "display:block; position:fixed; left:-10000px; top:0;";
            document.body.append(element);
            targetElements.push(element);
        }
        installInstrumentation();
        styleElement.textContent = restrictedCSS;
        document.head.append(styleElement);
        if(!styleElement.sheet || styleElement.sheet.cssRules.length !== 7) {
            throw new Error("Fixture CSS did not create two @property rules, one root rule, and four target rules.");
        }
        if(![...styleElement.sheet.cssRules].some(rule => rule.constructor?.name === "CSSPropertyRule")) {
            throw new Error("Browser did not expose the fixture @property rules as CSSPropertyRule.");
        }

        report.stage = "restricted-registration-deferred-state";
        let restrictedSignal = await waitUntilStable(() => {
            let snapshot = getOutputSnapshot();
            let hasTargetOutput = targetSelectors.some(selector =>
                (snapshot.rulesBySelector[selector] || []).length > 0
            );
            if(!reasonWrites.length && !hasTargetOutput) return null;
            return snapshot;
        }, 3000, 250);
        let restrictedSnapshot = restrictedSignal || getOutputSnapshot();
        let initialComputedColors = getComputedColors();
        restoreInstrumentation();

        let allExpectedReasonWrites = reasonWrites.filter(item => item.reason === expectedReason);
        let expectedReasonWrites = allExpectedReasonWrites.filter(item =>
            item.stack?.includes("deferConsumersForVariable")
        );
        let mergeCopyReasonWrites = allExpectedReasonWrites.filter(item =>
            item.stack?.includes("mergeMaps")
        );
        let refs = [...new Set(expectedReasonWrites.map(item => item.ref))];
        let reasonMaps = [...new Set(expectedReasonWrites.map(item => item.target))];
        let mergeCopyReasonMaps = [...new Set(mergeCopyReasonWrites.map(item => item.target))];
        let lifecycleEvents = lifecycleDiagnostic?.events?.slice(initialLifecycleEventCount) || [];
        let relevantLifecycleEvents = lifecycleEvents.filter(item =>
            /stylesheet|alias|output|mutation|build-initial|scan-error/i.test(item.stage || "")
        ).slice(-40);
        report.deferredStateProbeDiagnostics = {
            mapSetHookSelfTest: instrumentedMapSetCallCount > 0,
            instrumentedMapSetCallCount,
            reasonWriteCount: reasonWrites.length,
            reasonWritesByReason: reasonWrites.reduce((result, item) => {
                result[item.reason] = (result[item.reason] || 0) + 1;
                return result;
            }, {}),
            reasonWriteBreakdown: {
                byRef: Object.fromEntries(expectedReasonWrites.reduce((result, item) => {
                    result.set(item.ref, (result.get(item.ref) || 0) + 1);
                    return result;
                }, new Map())),
                byMap: reasonMaps.map((map, index) => ({
                    index,
                    writeCount: expectedReasonWrites.filter(item => item.target === map).length,
                    mapSize: map.size,
                    matchingRefs: [...map.entries()].filter(([ref, reason]) => reason === expectedReason).map(([ref]) => ref)
                })),
                callStackSamples: [...new Set(expectedReasonWrites.map(item =>
                    item.stack?.split("\n").slice(1, 6).join("\n") || ""
                ))].filter(Boolean).slice(0, 4)
            },
            expectedReasonWriteCount: expectedReasonWrites.length,
            mergeCopyReasonWriteCount: mergeCopyReasonWrites.length,
            mergeCopyReasonMapCount: mergeCopyReasonMaps.length,
            expectedUseSiteRefs: refs,
            expectedReasonMapCount: reasonMaps.length,
            cssRules: [...styleElement.sheet.cssRules].map(rule => ({
                type: rule.type,
                constructorName: rule.constructor?.name || null,
                name: rule.name || null,
                syntax: rule.syntax || null,
                inherits: typeof rule.inherits === "boolean" ? rule.inherits : null,
                initialValue: rule.initialValue ?? null,
                cssText: rule.cssText
            })),
            outputRules: restrictedSnapshot.rulesBySelector,
            computedColors: initialComputedColors,
            lifecycleEvents: relevantLifecycleEvents
        };
        if(expectedReasonWrites.length !== 8 || refs.length !== 3 || reasonMaps.length !== 2 ||
            mergeCopyReasonWrites.length !== 6 || mergeCopyReasonMaps.length !== 2) {
            report.checks.expectedDeferredReasonCaptured = false;
            report.stage = "deferred-trigger-diagnostics";
            report.error = "The fixture did not produce the expected CO465 Deferred Reason pattern.";
            return finish();
        }
        let writesPerRef = new Map();
        for(let item of expectedReasonWrites) {
            writesPerRef.set(item.ref, (writesPerRef.get(item.ref) || 0) + 1);
        }
        let writeCounts = [...writesPerRef.values()].sort((a, b) => a - b);
        let reasonMapsMatch = reasonMaps.length === 2 &&
            refs.length === 3 &&
            reasonMaps.every(map => refs.every(ref =>
                originalMapGet.call(map, ref) === expectedReason
            ));
        let transitions = refs.map(ref => {
            let events = [...(setEventsByRef.get(ref) || [])].sort((a, b) =>
                a.sequence - b.sequence
            );
            let deletion = events.find(item => item.type === "delete");
            let deferredAddition = deletion
                ? events.find(item => item.sequence > deletion.sequence &&
                    item.type === "add" &&
                    item.target !== deletion.target &&
                    originalSetHas.call(item.target, ref))
                : null;
            return {
                ref,
                deletedFromActiveSet: !!deletion &&
                    !originalSetHas.call(deletion.target, ref),
                addedToDeferredSet: !!deferredAddition,
                activeAndDeferredSetsAreDistinct: !!deferredAddition &&
                    deferredAddition.target !== deletion?.target
            };
        });
        let expectedDeferredColors = new Map([
            [".co465-shared", "color-mix(in srgb, rgb(var(--co465-a)) 50%, rgb(var(--co465-b)))"],
            [".co465-a-only", "rgb(var(--co465-a))"],
            [".co465-b-only", "rgb(var(--co465-b))"]
        ]);
        let deferredSelectorsAbsent = [...expectedDeferredColors].every(([selector, expectedColor]) => {
            let rules = restrictedSnapshot.rulesBySelector[selector] || [];
            return rules.length === 1 && rules[0].color === expectedColor;
        });
        let safeSelectorActive = hasAliasColorOutput(restrictedSnapshot, ".co465-safe");
        let deferredComputedStylesValid = initialComputedColors.slice(0, 3).every(value =>
            typeof value === "string" && value.length > 0
        );
        report.deferredState = {
            expectedReason,
            reasonWriteCount: expectedReasonWrites.length,
            totalCapturedReasonWriteCount: reasonWrites.length,
            mergeCopyReasonWriteCount: mergeCopyReasonWrites.length,
            uniqueDeferredUseSiteRefCount: refs.length,
            writesPerUseSite: writeCounts,
            distinctReasonMapCount: reasonMaps.length,
            reasonMapsMatch,
            transitions,
            restrictedOutputRules: restrictedSnapshot.rulesBySelector,
            computedColors: initialComputedColors
        };
        report.checks.deferredReasonRecordedForEveryUseSite =
            reasonMapsMatch && writeCounts.length === 3 &&
            writeCounts[0] === 2 && writeCounts[1] === 2 && writeCounts[2] === 4;
        report.checks.sharedUseSiteDeferredByBothVariables =
            writeCounts.filter(count => count === 4).length === 1;
        report.checks.activeUseSitesMovedToDeferredSet =
            transitions.length === 3 && transitions.every(item =>
                item.deletedFromActiveSet &&
                item.addedToDeferredSet &&
                item.activeAndDeferredSetsAreDistinct
            );
        report.checks.deferredUseSitesHaveNoAliasOutput = deferredSelectorsAbsent;
        report.checks.unrelatedConsumerRemainsActive = safeSelectorActive;
        report.checks.nativeComputedStylesRemainValid = deferredComputedStylesValid;

        report.stage = "remove-restricted-registration";
        styleElement.textContent = unrestrictedCSS;
        let activeSnapshot = await waitUntilStable(() => {
            let snapshot = getOutputSnapshot();
            return targetSelectors.every(selector =>
                hasAliasColorOutput(snapshot, selector)
            ) ? snapshot : null;
        }, 3000, 250);
        if(!activeSnapshot) throw new Error("Removing the restrictive @property rules did not restore all four Alias Output rules.");
        let finalComputedColors = getComputedColors();
        report.activeState = {
            outputRules: activeSnapshot.rulesBySelector,
            sourceVariableReferenceRemains: hasSourceVariableReference(activeSnapshot),
            initialComputedColors,
            finalComputedColors
        };
        report.checks.allConsumersReturnToActiveOutput =
            targetSelectors.every(selector => hasAliasColorOutput(activeSnapshot, selector));
        report.checks.sourceVariableReferencesReplaced =
            !hasSourceVariableReference(activeSnapshot);
        report.checks.unaffectedConsumerComputedStylePreserved =
            initialComputedColors[3] === finalComputedColors[3];
        report.checks.finalComputedStylesValid =
            finalComputedColors.every(value => typeof value === "string" && value.length > 0);
        report.pass = Object.values(report.checks).every(value => value === true);
        report.stage = "completed";
    } catch(error) {
        report.error = String(error?.stack || error);
    }
    return finish();
})();