(() => {
    let previous = window.__LDM_CO235_PARSER_LAYER_SOURCE_INDEX_PROBE__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261217-CO235";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let token = Math.random().toString(36).slice(2,10);
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let parserDiagnosticEvent = "ldm-co235-parser-layer-source-index-diagnostic-v1-event";
    let diagnosticRevision = "CO235-PARSER-LAYER-SOURCE-INDEX-DIAG-1";
    let targetClass = "ldm-co235-parser-layer-target";
    let controlClass = "ldm-co235-parser-control";
    let sidecarClass = "ldm-co235-parser-sidecar";
    let fixtureBase = "https://raw.githubusercontent.com/Mr-holysheep/public/main/tmp/";
    let fixtureAUrl = fixtureBase + "LDM_CO235_Parser_Layer_Event_Fixture_A.css?probe=" + token;
    let fixtureBUrl = fixtureBase + "LDM_CO235_Parser_Layer_Event_Fixture_B.css?probe=" + token;
    let style = null;
    let controlStyle = null;
    let host = null;
    let target = null;
    let control = null;
    let sidecar = null;
    let parserDiagnostics = [];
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

    function onParserLayerDiagnostic(event) {
        if(event.target !== window ||
            event.currentTarget !== window ||
            event.bubbles ||
            event.composed ||
            typeof event.detail !== "string") return;
        try {
            let detail = JSON.parse(event.detail);
            if(detail?.diagnosticRevision !== diagnosticRevision ||
                !Number.isSafeInteger(detail.rootSheetID)) return;
            parserDiagnostics.push(detail);
            if(parserDiagnostics.length > 40) parserDiagnostics.splice(0,parserDiagnostics.length-40);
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
            parserDiagnosticCount:parserDiagnostics.length,
            latestDiagnostics:parserDiagnostics.slice(-4)
        }));
    }

    function cleanup() {
        if(cancelled) return;
        cancelled = true;
        window.removeEventListener(contentResponseEvent,onContentBuildResponse);
        window.removeEventListener(mainResponseEvent,onMainBuildResponse);
        window.removeEventListener(parserDiagnosticEvent,onParserLayerDiagnostic);
        if(style?.isConnected) style.remove();
        if(controlStyle?.isConnected) controlStyle.remove();
        if(host?.isConnected) host.remove();
    }

    api.cleanup = cleanup;
    api.promise = (async () => {
        let report = {
            test:"CO235 adoptParserLayerEvents Root-local Source Index",
            expectedContentBuildId,
            expectedMainBuildId,
            fixtureAUrl,
            fixtureBUrl,
            checks:{},
            errors:[]
        };
        try {
            window.addEventListener(contentResponseEvent,onContentBuildResponse);
            window.addEventListener(mainResponseEvent,onMainBuildResponse);
            window.addEventListener(parserDiagnosticEvent,onParserLayerDiagnostic);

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
                ].join("\\n");
                alert(message);
                throw new Error(message);
            }

            deadline = Date.now() + 3000;
            controlStyle = document.createElement("style");
            controlStyle.id = "ldm-co235-control-style-" + token;
            controlStyle.textContent =
                "." + targetClass + ", ." + controlClass + " { color: rgb(0, 128, 0); }";
            (document.head || document.documentElement).appendChild(controlStyle);

            host = document.createElement("div");
            host.id = "ldm-co235-host-" + token;
            target = document.createElement("div");
            target.className = targetClass;
            target.textContent = "CO235 Parser Layer target";
            control = document.createElement("div");
            control.className = controlClass;
            control.textContent = "CO235 unlayered control";
            sidecar = document.createElement("div");
            sidecar.className = sidecarClass;
            sidecar.textContent = "CO235 second Parser Import sidecar";
            host.append(target,control,sidecar);
            (document.body || document.documentElement).append(host);

            style = document.createElement("style");
            style.id = "ldm-co235-style-" + token;
            style.textContent =
                '@import url("' + fixtureAUrl + '");\n' +
                '@import url("' + fixtureBUrl + '");\n';
            (document.head || document.documentElement).appendChild(style);

            let rootRulesReady = await waitFor(() => {
                let rules = style.sheet?.cssRules;
                return rules?.length === 2 ? rules : null;
            },"Root CSSOM Import rules");

            let fixtureDiagnostics = await waitFor(() => {
                let eventA = parserDiagnostics.find(item =>
                    item.sourceMapRootSourceHref?.includes("LDM_CO235_Parser_Layer_Event_Fixture_A.css")
                );
                let eventB = parserDiagnostics.find(item =>
                    item.sourceMapRootSourceHref?.includes("LDM_CO235_Parser_Layer_Event_Fixture_B.css")
                );
                return eventA && eventB ? { eventA,eventB } : null;
            },"both cross-origin Parser Import adoptions");

            let eventA = fixtureDiagnostics.eventA;
            let eventB = fixtureDiagnostics.eventB;
            report.parserDiagnostics = { eventA,eventB };
            report.checks.firstImportUsedParserFallback =
                eventA.sourceMapRootSourceType === "parser-import";
            report.checks.secondImportUsedParserFallback =
                eventB.sourceMapRootSourceType === "parser-import";
            report.checks.firstParserImportProducedLayerEvent =
                eventA.adoptedEventCount >= 1;
            report.checks.secondParserImportHadNoLayerEvent =
                eventB.adoptedEventCount === 0;
            report.checks.rootLayerFlagSetByFirstParserImport =
                eventA.rootHasLayerEvents === true;
            report.checks.rootLayerFlagSurvivedSecondParserImport =
                eventB.rootHasLayerEvents === true;
            report.checks.rootIndexContainsBothParserSources =
                eventB.rootSourceIndexCount >= 3;
            report.checks.rootIndexLookupIsScoped =
                eventB.rootSourceIndexLookupCount > 0 &&
                eventB.rootSourceIndexLookupCount <= eventB.rootSourceIndexCount &&
                eventB.rootSourceIndexCount < eventB.globalSourceCount;

            let colors = await waitFor(() => {
                let targetColor = getComputedStyle(target).color;
                let controlColor = getComputedStyle(control).color;
                let sidecarColor = getComputedStyle(sidecar).color;
                if(!targetColor || !controlColor || !sidecarColor ||
                    targetColor === "rgb(255, 0, 0)" ||
                    targetColor !== controlColor ||
                    sidecarColor === "rgb(12, 34, 56)") return null;
                return {targetColor,controlColor,sidecarColor};
            },"preserved Parser Layer cascade and second Import Output");
            report.computedColors = colors;
            report.checks.layeredImportRemainsBelowEarlierUnlayeredRule =
                colors.targetColor === colors.controlColor;
            report.checks.secondParserImportDeclarationWasOutput =
                colors.sidecarColor !== "rgb(12, 34, 56)";
            report.checks.rootCSSOMImportRulesReady = rootRulesReady.length === 2;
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
            window.__LDM_CO235_PARSER_LAYER_SOURCE_INDEX_PROBE__ = api;
            console.log("[LDM CO235 PARSER LAYER SOURCE INDEX PROBE]",report);
            console.log(report.pass
                ? "[LDM CO235 PARSER LAYER SOURCE INDEX PROBE] ALL PASS"
                : "[LDM CO235 PARSER LAYER SOURCE INDEX PROBE] HAS FAILURES");
            return report;
        }
    })();

    window.__LDM_CO235_PARSER_LAYER_SOURCE_INDEX_PROBE__ = api;
    console.log("[LDM CO235 PARSER LAYER SOURCE INDEX PROBE] START",{
        host:location.hostname,
        expectedContentBuildId,
        expectedMainBuildId,
        diagnosticRevision,
        handshakeTimeoutMs:250,
        testTimeoutMs:3000,
        fixtureAUrl,
        fixtureBUrl
    });
    return api;
})();
