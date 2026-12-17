(() => {
    let previous = window.__LDM_CO237_CLEAR_SOURCE_SUBTREE_ROOT_INDEX_PROBE__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261217-CO238";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let token = Math.random().toString(36).slice(2,10);
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let diagnosticEvent = "ldm-co237-clear-source-subtree-root-index-diagnostic-v1-event";
    let diagnosticRevision = "CO237-CLEAR-SOURCE-SUBTREE-ROOT-INDEX-DIAG-2";
    let fixtureBase = "https://raw.githubusercontent.com/Mr-holysheep/public/main/tmp/";
    let fixtureAUrl = fixtureBase + "LDM_CO237_Clear_Subtree_Fixture_A.css?probe=" + token;
    let fixtureCUrl = fixtureBase + "LDM_CO237_Clear_Subtree_Fixture_C.css?probe=" + token;
    let controlStyle = null;
    let style = null;
    let host = null;
    let target = null;
    let nested = null;
    let control = null;
    let sibling = null;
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
                !Number.isSafeInteger(detail.sheetID)) return;
            diagnostics.push(detail);
            if(diagnostics.length > 30) diagnostics.splice(0,diagnostics.length-30);
        } catch(error) {}
    }

    async function waitFor(predicate,label) {
        while(!cancelled && Date.now() < deadline) {
            let value = null;
            try { value = predicate(); } catch(error) {}
            if(value) return value;
            await delay(20);
        }
        throw new Error(label + " timeout: " + JSON.stringify({
            elapsedMs:Date.now()-startedAt,
            diagnosticCount:diagnostics.length,
            latestDiagnostics:diagnostics.slice(-3),
            latestColors:target && nested && control && sibling ? {
                target:getComputedStyle(target).color,
                nested:getComputedStyle(nested).color,
                control:getComputedStyle(control).color,
                sibling:getComputedStyle(sibling).color
            } : null
        }));
    }

    function cleanup() {
        if(cancelled) return;
        cancelled = true;
        window.removeEventListener(contentResponseEvent,onContentBuildResponse);
        window.removeEventListener(mainResponseEvent,onMainBuildResponse);
        window.removeEventListener(diagnosticEvent,onDiagnostic);
        if(style?.isConnected) style.remove();
        if(controlStyle?.isConnected) controlStyle.remove();
        if(host?.isConnected) host.remove();
    }

    api.cleanup = cleanup;
    api.promise = (async () => {
        let report = {
            test:"CO237 clearSourceSubtree Root-local Source Index",
            expectedContentBuildId,
            expectedMainBuildId,
            fixtureAUrl,
            fixtureCUrl,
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

            let actualContentBuildId = api.actualContentBuildId || null;
            let actualMainBuildId = api.actualMainBuildId || null;
            report.actualContentBuildId = actualContentBuildId;
            report.actualMainBuildId = actualMainBuildId;
            report.checks.contentBuildMatches = actualContentBuildId === expectedContentBuildId;
            report.checks.mainBuildMatches = actualMainBuildId === expectedMainBuildId;
            if(!report.checks.contentBuildMatches || !report.checks.mainBuildMatches) {
                let message = [
                    "LazyDarkMode Probe 版本不符，已停止測試。",
                    "預期 Content Build ID：" + expectedContentBuildId,
                    "實際 Content Build ID：" + (actualContentBuildId || "無回應／未載入"),
                    "預期 MAIN Build ID：" + expectedMainBuildId,
                    "實際 MAIN Build ID：" + (actualMainBuildId || "無回應／未載入"),
                    "請同步最新 LazyDarkMode_EXT_WIP 檔案，Reload Extension，再重新整理頁面。"
                ].join("\n");
                alert(message);
                throw new Error(message);
            }

            deadline = Date.now() + 3000;
            controlStyle = document.createElement("style");
            controlStyle.id = "ldm-co237-control-style-" + token;
            controlStyle.textContent =
                ".ldm-co237-subtree-target, .ldm-co237-nested-target, .ldm-co237-subtree-control { color: rgb(0, 128, 0); }";
            (document.head || document.documentElement).appendChild(controlStyle);

            host = document.createElement("div");
            host.id = "ldm-co237-host-" + token;
            target = document.createElement("div");
            target.className = "ldm-co237-subtree-target";
            nested = document.createElement("span");
            nested.className = "ldm-co237-nested-target";
            nested.textContent = "CO237 nested import target";
            target.append(nested);
            control = document.createElement("div");
            control.className = "ldm-co237-subtree-control";
            control.textContent = "CO237 unlayered control";
            sibling = document.createElement("div");
            sibling.className = "ldm-co237-sibling-target";
            sibling.textContent = "CO237 sibling import target";
            host.append(target,control,sibling);
            (document.body || document.documentElement).append(host);

            style = document.createElement("style");
            style.id = "ldm-co237-style-" + token;
            style.textContent =
                '@import url("' + fixtureAUrl + '");\n' +
                '@import url("' + fixtureCUrl + '");\n';
            (document.head || document.documentElement).append(style);

            let initial = await waitFor(() => {
                let rules = style.sheet?.cssRules;
                let targetColor = getComputedStyle(target).color;
                let nestedColor = getComputedStyle(nested).color;
                let controlColor = getComputedStyle(control).color;
                let siblingColor = getComputedStyle(sibling).color;
                if(rules?.length !== 2 ||
                    !targetColor || !nestedColor || !controlColor || !siblingColor ||
                    targetColor === "rgb(255, 0, 0)" ||
                    nestedColor === "rgb(0, 0, 255)" ||
                    targetColor === controlColor ||
                    nestedColor === controlColor ||
                    siblingColor === "rgb(12, 34, 56)") return null;
                return {targetColor,nestedColor,controlColor,siblingColor};
            },"initial nested and sibling Import Output");
            report.initialColors = initial;
            report.checks.initialSubtreeImportsApplied =
                initial.targetColor !== initial.controlColor &&
                initial.nestedColor !== initial.controlColor;
            report.checks.initialSiblingImportApplied =
                initial.siblingColor !== "rgb(12, 34, 56)";

            let rulesBeforeDelete = style.sheet?.cssRules;
            report.checks.rootImportRulesReady = rulesBeforeDelete?.length === 2;
            if(!report.checks.rootImportRulesReady) throw new Error("Expected two Root @import rules before deletion");

            style.sheet.deleteRule(0);

            let diagnostic = await waitFor(() => {
                return diagnostics.find(item =>
                    item.discoveredSourceDetails?.some(source =>
                        source.href?.includes("LDM_CO237_Clear_Subtree_Fixture_A.css")
                    )
                ) || null;
            },"clearSourceSubtree diagnostic for deleted nested Import");
            report.diagnostic = diagnostic;

            let rootSources = diagnostic.rootIndexSourceDetails || [];
            let discovered = diagnostic.discoveredSourceDetails || [];
            let sourceA = rootSources.find(source =>
                source.href?.includes("LDM_CO237_Clear_Subtree_Fixture_A.css")
            );
            let sourceB = rootSources.find(source =>
                source.href?.includes("LDM_CO237_Clear_Subtree_Fixture_B.css")
            );
            let sourceC = rootSources.find(source =>
                source.href?.includes("LDM_CO237_Clear_Subtree_Fixture_C.css")
            );
            let rootSource = rootSources.find(source =>
                source.sourceType === "cssom" && source.parentSourceKey === null
            );
            report.checks.rootIndexContainsRootAndThreeImports =
                !!rootSource && !!sourceA && !!sourceB && !!sourceC;
            report.checks.parserImportParentChainCorrect =
                sourceA?.sourceType === "parser-import" &&
                sourceB?.sourceType === "parser-import" &&
                sourceC?.sourceType === "parser-import" &&
                sourceA?.parentSourceKey === rootSource?.sourceKey &&
                sourceB?.parentSourceKey === sourceA?.sourceKey &&
                sourceC?.parentSourceKey === rootSource?.sourceKey;
            report.checks.descendantDiscoveryContainsDeletedSubtree =
                discovered.some(source => source.sourceKey === sourceA?.sourceKey) &&
                discovered.some(source => source.sourceKey === sourceB?.sourceKey);
            report.checks.descendantDiscoveryExcludesSibling =
                !discovered.some(source => source.sourceKey === sourceC?.sourceKey);
            report.checks.removalSetContainsOnlyDeletedSubtree =
                diagnostic.removalSourceKeys?.includes(sourceA?.sourceKey) &&
                diagnostic.removalSourceKeys?.includes(sourceB?.sourceKey) &&
                !diagnostic.removalSourceKeys?.includes(sourceC?.sourceKey) &&
                !diagnostic.removalSourceKeys?.includes(rootSource?.sourceKey);
            report.checks.rootLookupIsScoped =
                diagnostic.sourceIndexCount >= 4 &&
                diagnostic.sourceIndexCount < diagnostic.globalSourceCount &&
                diagnostic.sourceIndexPassCount >= 1 &&
                diagnostic.sourceIndexLookupCount ===
                    diagnostic.sourceIndexCount * diagnostic.sourceIndexPassCount;
            report.checks.rootSourceIsNotPreservedForImportDeletion =
                diagnostic.preserveRootSource === false;

            let outputMutation = await waitFor(() => {
                return diagnostics.find(item =>
                    item.phase === "output-mutation-commit" &&
                    item.sourceKey === sourceA?.sourceKey
                ) || null;
            },"Import subtree output mutation commit signal");
            report.outputMutation = outputMutation;
            report.checks.outputMutationWasCommitted =
                outputMutation.committedOutputMutation === true &&
                outputMutation.removedDeclarationRefCount >= 2;
            report.checks.simpleSubtreeUsesIncrementalOutputSync =
                outputMutation.requiresOutputSheetRebuild === false &&
                outputMutation.outputMutationRequiresRebuild === false;

            let outputSyncResult = await waitFor(() => {
                return diagnostics.find(item =>
                    item.phase === "output-sync-result" &&
                    item.sheetID === diagnostic.sheetID
                ) || null;
            },"Incremental Output synchronization result");
            report.outputSyncResult = outputSyncResult;
            report.checks.incrementalOutputSyncSucceeded =
                outputSyncResult.ok === true &&
                outputSyncResult.queuedRebuild === false &&
                outputSyncResult.skipped === false &&
                outputSyncResult.removedCount >= 2;

            let after = await waitFor(() => {
                let targetColor = getComputedStyle(target).color;
                let nestedColor = getComputedStyle(nested).color;
                let controlColor = getComputedStyle(control).color;
                let siblingColor = getComputedStyle(sibling).color;
                let rules = style.sheet?.cssRules;
                if(!targetColor || !nestedColor || !controlColor || !siblingColor ||
                    targetColor !== controlColor ||
                    nestedColor !== controlColor ||
                    siblingColor === "rgb(12, 34, 56)" ||
                    rules?.length !== 1 ||
                    !rules[0]?.href?.includes("LDM_CO237_Clear_Subtree_Fixture_C.css")) return null;
                return {targetColor,nestedColor,controlColor,siblingColor,remainingImport:rules[0].href};
            },"removed subtree Output and preserved sibling Import");
            report.afterColors = after;
            report.checks.deletedSubtreeOutputRemoved = after.targetColor === after.controlColor &&
                after.nestedColor === after.controlColor;
            report.checks.siblingImportAndOutputSurvived =
                after.siblingColor === initial.siblingColor;
            report.checks.rootCSSOMSiblingImportSurvived = !!after.remainingImport;
            report.pass = Object.values(report.checks).every(Boolean);
        } catch(error) {
            report.error = String(error);
            report.errors.push(String(error));
        } finally {
            cleanup();
            report.cleanup = {
                removedStyle:!style?.isConnected,
                removedControlStyle:!controlStyle?.isConnected,
                removedHost:!host?.isConnected
            };
            report.pass = report.pass === true &&
                report.cleanup.removedStyle &&
                report.cleanup.removedControlStyle &&
                report.cleanup.removedHost;
            api.result = report;
            window.__LDM_CO237_CLEAR_SOURCE_SUBTREE_ROOT_INDEX_PROBE__ = api;
            console.log("[LDM CO237 CLEAR SOURCE SUBTREE ROOT INDEX PROBE]",report);
            console.log(report.pass
                ? "[LDM CO237 CLEAR SOURCE SUBTREE ROOT INDEX PROBE] ALL PASS"
                : "[LDM CO237 CLEAR SOURCE SUBTREE ROOT INDEX PROBE] HAS FAILURES");
            return report;
        }
    })();

    window.__LDM_CO237_CLEAR_SOURCE_SUBTREE_ROOT_INDEX_PROBE__ = api;
    console.log("[LDM CO237 CLEAR SOURCE SUBTREE ROOT INDEX PROBE] START",{
        host:location.hostname,
        expectedContentBuildId,
        expectedMainBuildId,
        diagnosticRevision,
        handshakeTimeoutMs:250,
        testTimeoutMs:3000,
        fixtureAUrl,
        fixtureCUrl
    });
    return api;
})();