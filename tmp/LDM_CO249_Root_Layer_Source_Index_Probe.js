(() => {
    let previous = window.__LDM_CO249_ROOT_LAYER_SOURCE_INDEX_PROBE__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261218-CO249";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let token = Math.random().toString(36).slice(2,10);
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let diagnosticEvent = "ldm-co249-root-layer-source-index-diagnostic-v1-event";
    let diagnosticRevision = "CO249-ROOT-LAYER-SOURCE-INDEX-DIAG-1";
    let expectedLayerNames = [
        "co249-probe-alpha",
        "co249-probe-beta",
        "co249-probe-gamma",
        "co249-probe-delta"
    ];
    let host = null;
    let target = null;
    let styles = [];
    let diagnostics = [];
    let startedAt = Date.now();
    let deadline = 0;
    let cancelled = false;
    let api = { promise:null, result:null, cleanup:null, token };

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve,ms));
    }

    function readBuildResponse(event) {
        if(event.target !== window ||
            event.currentTarget !== window ||
            event.bubbles ||
            event.composed ||
            typeof event.detail !== "string") return null;
        try {
            let detail = JSON.parse(event.detail);
            if(detail?.requestId !== token || typeof detail.buildId !== "string") return null;
            return detail.buildId;
        } catch(error) {
            return null;
        }
    }

    function onContentBuildResponse(event) {
        let buildId = readBuildResponse(event);
        if(buildId) api.actualContentBuildId = buildId;
    }

    function onMainBuildResponse(event) {
        let buildId = readBuildResponse(event);
        if(buildId) api.actualMainBuildId = buildId;
    }

    function onDiagnostic(event) {
        if(event.target !== window ||
            event.currentTarget !== window ||
            event.bubbles ||
            event.composed ||
            typeof event.detail !== "string") return;
        try {
            let detail = JSON.parse(event.detail);
            if(detail?.diagnosticRevision !== diagnosticRevision ||
                !Array.isArray(detail.probeEvents)) return;
            diagnostics.push(detail);
            if(diagnostics.length > 12) diagnostics.splice(0,diagnostics.length-12);
        } catch(error) {}
    }

    function collectTargetOutputProperties(ruleList,targetSelector,result) {
        for(let rule of ruleList || []) {
            if(typeof rule.selectorText === "string" &&
                rule.selectorText.includes(targetSelector) &&
                rule.style) {
                for(let i = 0; i < rule.style.length; i++) {
                    let property = rule.style.item(i);
                    if(property) result.add(property);
                }
            }
            let nestedRules = null;
            try { nestedRules = rule.cssRules; } catch(error) {}
            if(nestedRules?.length) collectTargetOutputProperties(nestedRules,targetSelector,result);
        }
    }

    function readLdmOutputProperties() {
        let result = new Set();
        let adoptedSheets = [];
        try { adoptedSheets = Array.from(document.adoptedStyleSheets || []); } catch(error) {}
        for(let sheet of adoptedSheets) {
            try {
                let markerRule = sheet.cssRules?.[0];
                let markerValue = markerRule?.style?.getPropertyValue("--ldm-output-sheet-marker").trim() || "";
                if(!markerValue.startsWith("ldm-output-sheet-v1-")) continue;
                collectTargetOutputProperties(sheet.cssRules,"#" + target.id,result);
            } catch(error) {}
        }
        return [...result].sort();
    }

    function waitFor(predicate,label) {
        return (async () => {
            while(!cancelled && Date.now() < deadline) {
                let value = null;
                try { value = predicate(); } catch(error) {}
                if(value) return value;
                await delay(20);
            }
            throw new Error(label + " timeout: " + JSON.stringify({
                elapsedMs:Date.now()-startedAt,
                diagnosticCount:diagnostics.length,
                latestDiagnostic:diagnostics.at(-1) || null,
                outputProperties:target ? readLdmOutputProperties() : [],
                adoptedStyleSheetCount:(document.adoptedStyleSheets || []).length
            }));
        })();
    }

    function cleanup() {
        if(cancelled) return;
        cancelled = true;
        window.removeEventListener(contentResponseEvent,onContentBuildResponse);
        window.removeEventListener(mainResponseEvent,onMainBuildResponse);
        window.removeEventListener(diagnosticEvent,onDiagnostic);
        for(let style of styles) {
            if(style?.isConnected) style.remove();
        }
        if(host?.isConnected) host.remove();
    }

    api.cleanup = cleanup;
    api.promise = (async () => {
        let report = {
            test:"CO249 collectRootLayerEventStream Root-local Source Index Runtime",
            expectedContentBuildId,
            expectedMainBuildId,
            expectedLayerNames,
            checks:{},
            errors:[]
        };
        try {
            window.addEventListener(contentResponseEvent,onContentBuildResponse);
            window.addEventListener(mainResponseEvent,onMainBuildResponse);
            window.addEventListener(diagnosticEvent,onDiagnostic);

            window.dispatchEvent(new CustomEvent(contentRequestEvent,{
                detail:token,
                bubbles:false,
                composed:false
            }));
            window.dispatchEvent(new CustomEvent(mainRequestEvent,{
                detail:token,
                bubbles:false,
                composed:false
            }));

            let handshakeDeadline = Date.now() + 250;
            while(!cancelled &&
                (!api.actualContentBuildId || !api.actualMainBuildId) &&
                Date.now() < handshakeDeadline) {
                await delay(10);
            }

            report.actualContentBuildId = api.actualContentBuildId || null;
            report.actualMainBuildId = api.actualMainBuildId || null;
            report.checks.contentBuildMatches = report.actualContentBuildId === expectedContentBuildId;
            report.checks.mainBuildMatches = report.actualMainBuildId === expectedMainBuildId;
            if(!report.checks.contentBuildMatches || !report.checks.mainBuildMatches) {
                let message = [
                    "LazyDarkMode Probe 版本不符，已停止測試。",
                    "預期 Content Build ID：" + expectedContentBuildId,
                    "實際 Content Build ID：" + (report.actualContentBuildId || "無回應／未載入"),
                    "預期 MAIN Build ID：" + expectedMainBuildId,
                    "實際 MAIN Build ID：" + (report.actualMainBuildId || "無回應／未載入"),
                    "請同步最新 LazyDarkMode_EXT_WIP 檔案、Reload Extension，再重新整理頁面。"
                ].join("\n");
                alert(message);
                throw new Error(message);
            }

            host = document.createElement("div");
            host.id = "ldm-co249-host-" + token;
            host.style.cssText = "position:fixed;left:-10000px;top:0;width:20px;height:20px;";
            target = document.createElement("div");
            target.id = "ldm-co249-target-" + token;
            target.textContent = "CO249 Root Layer Source Index target";
            host.append(target);

            let styleOne = document.createElement("style");
            styleOne.id = "ldm-co249-style-one-" + token;
            styleOne.textContent = `
                @layer co249-probe-alpha, co249-probe-beta;
                @layer co249-probe-alpha {
                    #${target.id} {
                        color: rgb(12, 34, 56) !important;
                    }
                }
                @layer co249-probe-beta {
                    #${target.id} {
                        background-color: rgb(34, 56, 78) !important;
                    }
                }
            `;
            let styleTwo = document.createElement("style");
            styleTwo.id = "ldm-co249-style-two-" + token;
            styleTwo.textContent = `
                @layer co249-probe-gamma, co249-probe-delta;
                @layer co249-probe-gamma {
                    #${target.id} {
                        border-color: rgb(78, 90, 12) !important;
                    }
                }
                @layer co249-probe-delta {
                    #${target.id} {
                        outline-color: rgb(90, 12, 34) !important;
                    }
                }
            `;
            styles = [styleOne,styleTwo];
            (document.body || document.documentElement).append(host);
            (document.head || document.documentElement).append(styleOne,styleTwo);

            deadline = Date.now() + 6500;
            let diagnostic = await waitFor(() => diagnostics.find(item => {
                let names = item.probeEvents.flatMap(event => event.names || []);
                return expectedLayerNames.every(name => names.includes(name));
            }),"CO249 multi-Root Layer diagnostic");
            report.diagnostic = diagnostic;
            report.checks.allFourLayerEventsObserved = expectedLayerNames.every(name =>
                diagnostic.probeEvents.some(event => event.names?.includes(name))
            );

            let probeRootSheetIDs = [...new Set(diagnostic.probeEvents.map(event => event.sheetID))];
            report.probeRootSheetIDs = probeRootSheetIDs;
            report.checks.twoIndependentRootSheetsObserved = probeRootSheetIDs.length === 2;
            report.checks.layerEventOrderPreserved = expectedLayerNames.every((name,index) => {
                let event = diagnostic.probeEvents.find(item => item.names?.includes(name));
                return !!event;
            });
            let eventNameOrder = [];
            let seenLayerNames = new Set();
            for(let event of diagnostic.probeEvents) {
                for(let name of event.names || []) {
                    if(expectedLayerNames.includes(name) && !seenLayerNames.has(name)) {
                        seenLayerNames.add(name);
                        eventNameOrder.push(name);
                    }
                }
            }
            report.eventNameOrder = eventNameOrder;
            report.checks.exactLayerEventSequence = JSON.stringify(eventNameOrder) === JSON.stringify(expectedLayerNames);

            let selectedRootSheetIDs = [...new Set(diagnostic.sheetIDs || [])];
            let probeSummaries = (diagnostic.rootIndexSummaries || []).filter(item =>
                probeRootSheetIDs.includes(item.sheetID)
            );
            report.rootIndex = {
                sheetIDs:selectedRootSheetIDs,
                lookupCount:diagnostic.rootIndexLookupCount,
                keyVisitCount:diagnostic.rootIndexKeyVisitCount,
                resolvedSourceCount:diagnostic.resolvedSourceCount,
                ignoredSourceIndexKeyCount:diagnostic.ignoredSourceIndexKeyCount,
                globalSourceCount:diagnostic.globalSourceCount,
                sourceCount:diagnostic.sourceCount,
                probeSummaries
            };
            report.checks.rootIndexLookupMatchesDistinctSheets =
                diagnostic.rootIndexLookupCount === selectedRootSheetIDs.length;
            report.checks.probeRootsIncludedInSnapshot =
                probeRootSheetIDs.every(sheetID => selectedRootSheetIDs.includes(sheetID));
            report.checks.rootIndexResolvedProbeSources =
                probeSummaries.length === 2 &&
                probeSummaries.every(item => item.resolvedSourceCount >= 1);
            report.checks.rootIndexVisitsOnlySelectedRoots =
                diagnostic.rootIndexKeyVisitCount <= diagnostic.globalSourceCount;

            await waitFor(() => {
                let properties = readLdmOutputProperties();
                let hasBorderColorOutput = properties.includes("border-color") ||
                    ["border-top-color","border-right-color","border-bottom-color","border-left-color"].every(property =>
                        properties.includes(property)
                    );
                return ["color","background-color","outline-color"].every(property =>
                    properties.includes(property)
                ) && hasBorderColorOutput;
            },"LDM Output rules for all four probe declarations");

            report.outputProperties = readLdmOutputProperties();
            let computedStyle = getComputedStyle(target);
            report.computed = {
                color:computedStyle.color,
                backgroundColor:computedStyle.backgroundColor,
                borderTopColor:computedStyle.borderTopColor,
                outlineColor:computedStyle.outlineColor
            };
            let hasBorderColorOutput = report.outputProperties.includes("border-color") ||
                ["border-top-color","border-right-color","border-bottom-color","border-left-color"].every(property =>
                    report.outputProperties.includes(property)
                );
            report.checks.outputRulesContainAllFourProperties =
                ["color","background-color","outline-color"].every(property =>
                    report.outputProperties.includes(property)
                ) && hasBorderColorOutput;
            report.checks.computedColorsAreValid =
                CSS.supports("color",report.computed.color) &&
                CSS.supports("color",report.computed.backgroundColor) &&
                CSS.supports("color",report.computed.borderTopColor) &&
                CSS.supports("color",report.computed.outlineColor);

            report.pass = Object.values(report.checks).every(Boolean);
        } catch(error) {
            report.error = String(error);
            report.errors.push(String(error));
        } finally {
            cleanup();
            report.cleanup = {
                removedStyles:styles.every(style => !style?.isConnected),
                removedHost:!host?.isConnected
            };
            report.pass = report.pass === true &&
                report.cleanup.removedStyles &&
                report.cleanup.removedHost;
            api.result = report;
            window.__LDM_CO249_ROOT_LAYER_SOURCE_INDEX_PROBE__ = api;
            console.log("[LDM CO249 ROOT-LAYER SOURCE-INDEX PROBE]",report);
            console.log(report.pass
                ? "[LDM CO249 ROOT-LAYER SOURCE-INDEX PROBE] ALL PASS"
                : "[LDM CO249 ROOT-LAYER SOURCE-INDEX PROBE] HAS FAILURES");
            return report;
        }
    })();

    window.__LDM_CO249_ROOT_LAYER_SOURCE_INDEX_PROBE__ = api;
    console.log("[LDM CO249 ROOT-LAYER SOURCE-INDEX PROBE] START",{
        host:location.hostname,
        expectedContentBuildId,
        expectedMainBuildId,
        diagnosticRevision,
        handshakeTimeoutMs:250,
        testTimeoutMs:6500,
        expectedLayerNames
    });
    return api;
})();
