(() => {
    let previous = window.__LDM_CO240_PENDING_IDENTITY_ROOT_SOURCE_INDEX_PROBE__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261217-CO240";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let token = Math.random().toString(36).slice(2,10);
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let diagnosticEvent = "ldm-co240-pending-identity-root-source-index-diagnostic-v1-event";
    let diagnosticRevision = "CO240-PENDING-IDENTITY-ROOT-SOURCE-INDEX-DIAG-1";
    let fixtureBase = "https://raw.githubusercontent.com/Mr-holysheep/public/main/tmp/";
    let fixtureAUrl = fixtureBase + "LDM_CO240_Source_Index_Fixture_A.css?probe=" + token;
    let fixtureCUrl = fixtureBase + "LDM_CO240_Source_Index_Fixture_C.css?probe=" + token;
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
                detail.phase !== "deleted-source-scan" ||
                !Number.isSafeInteger(detail.sheetID)) return;
            diagnostics.push(detail);
            if(diagnostics.length > 20) diagnostics.splice(0,diagnostics.length-20);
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
            test:"CO240 pending Identity Snapshot Root-local Source Index",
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
            controlStyle.id = "ldm-co240-control-style-" + token;
            controlStyle.textContent =
                ".ldm-co240-subtree-target, .ldm-co240-nested-target, .ldm-co240-subtree-control { color: rgb(0, 128, 0); }";
            (document.head || document.documentElement).appendChild(controlStyle);

            host = document.createElement("div");
            host.id = "ldm-co240-host-" + token;
            target = document.createElement("div");
            target.className = "ldm-co240-subtree-target";
            nested = document.createElement("span");
            nested.className = "ldm-co240-nested-target";
            nested.textContent = "CO240 nested import target";
            target.append(nested);
            control = document.createElement("div");
            control.className = "ldm-co240-subtree-control";
            control.textContent = "CO240 unlayered control";
            sibling = document.createElement("div");
            sibling.className = "ldm-co240-sibling-target";
            sibling.textContent = "CO240 sibling import target";
            host.append(target,control,sibling);
            (document.body || document.documentElement).append(host);

            style = document.createElement("style");
            style.id = "ldm-co240-style-" + token;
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
                    targetColor === controlColor ||
                    nestedColor === controlColor ||
                    siblingColor === "rgb(12, 34, 56)") return null;
                return {targetColor,nestedColor,controlColor,siblingColor};
            },"initial nested and sibling Import Output");
            report.initialColors = initial;
            report.checks.initialNestedImportsApplied =
                initial.targetColor !== initial.controlColor &&
                initial.nestedColor !== initial.controlColor;
            report.checks.initialSiblingImportApplied =
                initial.siblingColor !== "rgb(12, 34, 56)";

            if(style.sheet?.cssRules?.length !== 2) throw new Error("Expected two Root @import rules before deletion");
            style.sheet.deleteRule(0);

            let diagnostic = await waitFor(() => diagnostics[0] || null,"Root-local deleted Source scan diagnostic");
            report.diagnostic = diagnostic;
            let scanned = diagnostic.scannedSourceDetails || [];
            let rootSource = scanned.find(source =>
                source.sourceType === "cssom" && source.parentSourceKey === null
            );
            let sourceA = scanned.find(source =>
                source.href?.includes("LDM_CO240_Source_Index_Fixture_A.css")
            );
            let sourceB = scanned.find(source =>
                source.href?.includes("LDM_CO240_Source_Index_Fixture_B.css")
            );
            let sourceC = scanned.find(source =>
                source.href?.includes("LDM_CO240_Source_Index_Fixture_C.css")
            );
            report.checks.rootIndexContainsRootAndThreeImports =
                !!rootSource && !!sourceA && !!sourceB && !!sourceC;
            report.checks.scannedOnlyRootIndexSources =
                diagnostic.rootIndexSourceCount === 4 &&
                diagnostic.rootIndexSourceKeys?.length === 4 &&
                diagnostic.sourceIndexLookupCount === 4 &&
                scanned.length === 4 &&
                scanned.every(source => source.rootSheetID === diagnostic.sheetID);
            report.checks.parserImportParentChainCorrect =
                sourceA?.sourceType === "parser-import" &&
                sourceB?.sourceType === "parser-import" &&
                sourceC?.sourceType === "parser-import" &&
                sourceA?.parentSourceKey === rootSource?.sourceKey &&
                sourceB?.parentSourceKey === sourceA?.sourceKey &&
                sourceC?.parentSourceKey === rootSource?.sourceKey;
            let deletedImports = diagnostic.deletedImportSourceDetails || [];
            report.checks.deletedImportDetectionIsCorrect =
                deletedImports.length === 1 &&
                deletedImports[0].href?.includes("LDM_CO240_Source_Index_Fixture_A.css") &&
                !deletedImports.some(source =>
                    source.href?.includes("LDM_CO240_Source_Index_Fixture_C.css")
                ) &&
                diagnostic.hasDeletedLayerEvent === false;
            report.checks.rootIndexLookupIsScoped =
                diagnostic.rootIndexSourceCount < diagnostic.globalSourceCount &&
                diagnostic.sourceIndexLookupCount === diagnostic.rootIndexSourceCount;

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
                    !rules[0]?.href?.includes("LDM_CO240_Source_Index_Fixture_C.css")) return null;
                return {targetColor,nestedColor,controlColor,siblingColor,remainingImport:rules[0].href};
            },"deleted Import subtree Output and preserved sibling");
            report.afterColors = after;
            report.checks.deletedSubtreeOutputRemoved =
                after.targetColor === after.controlColor &&
                after.nestedColor === after.controlColor;
            report.checks.siblingImportAndOutputSurvived =
                after.siblingColor === initial.siblingColor;
            report.checks.rootCSSOMSiblingImportSurvived = !!after.remainingImport;
            report.checks.globalSourceCountExceedsRootIndex =
                diagnostic.globalSourceCount > diagnostic.rootIndexSourceCount;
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
            window.__LDM_CO240_PENDING_IDENTITY_ROOT_SOURCE_INDEX_PROBE__ = api;
            console.log("[LDM CO240 PENDING IDENTITY ROOT SOURCE INDEX PROBE]",report);
            console.log(report.pass
                ? "[LDM CO240 PENDING IDENTITY ROOT SOURCE INDEX PROBE] ALL PASS"
                : "[LDM CO240 PENDING IDENTITY ROOT SOURCE INDEX PROBE] HAS FAILURES");
            return report;
        }
    })();

    window.__LDM_CO240_PENDING_IDENTITY_ROOT_SOURCE_INDEX_PROBE__ = api;
    console.log("[LDM CO240 PENDING IDENTITY ROOT SOURCE INDEX PROBE] START",{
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