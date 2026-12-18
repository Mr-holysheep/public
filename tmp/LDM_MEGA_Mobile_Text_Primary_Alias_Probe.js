(() => {
    let previous = window.__LDM_MEGA_MOBILE_TEXT_PRIMARY_ALIAS_PROBE__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261218-CO251";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let token = Math.random().toString(36).slice(2,10);
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let diagnosticRequestEvent = "ldm-mega-mobile-text-primary-alias-diagnostic-v1-query-event";
    let diagnosticResponseEvent = "ldm-mega-mobile-text-primary-alias-diagnostic-v1-response-event";
    let diagnosticRevision = "MEGA-MOBILE-TEXT-PRIMARY-ALIAS-DIAG-1";
    let startedAt = Date.now();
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

    function readDiagnosticResponse(event) {
        if(event.target !== window ||
            event.currentTarget !== window ||
            event.bubbles ||
            event.composed ||
            typeof event.detail !== "string") return null;
        try {
            let detail = JSON.parse(event.detail);
            return detail?.requestId === token &&
                detail.diagnosticRevision === diagnosticRevision
                ? detail
                : null;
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

    function onDiagnosticResponse(event) {
        let detail = readDiagnosticResponse(event);
        if(detail) api.diagnostic = detail;
    }

    function cleanup() {
        if(cancelled) return;
        cancelled = true;
        window.removeEventListener(contentResponseEvent,onContentBuildResponse);
        window.removeEventListener(mainResponseEvent,onMainBuildResponse);
        window.removeEventListener(diagnosticResponseEvent,onDiagnosticResponse);
    }

    api.cleanup = cleanup;
    api.promise = (async () => {
        let report = {
            test:"MEGA --mobile-text-primary Alias Path Snapshot",
            diagnosticRevision,
            expectedContentBuildId,
            expectedMainBuildId,
            host:location.hostname,
            checks:{},
            errors:[]
        };
        try {
            window.addEventListener(contentResponseEvent,onContentBuildResponse);
            window.addEventListener(mainResponseEvent,onMainBuildResponse);
            window.addEventListener(diagnosticResponseEvent,onDiagnosticResponse);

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

            let handshakeDeadline = Date.now() + 500;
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
                throw new Error("LazyDarkMode Build ID mismatch; sync CO251 / Reload Extension / refresh MEGA.");
            }

            window.dispatchEvent(new CustomEvent(diagnosticRequestEvent,{
                detail:token,
                bubbles:false,
                composed:false
            }));
            let diagnosticDeadline = Date.now() + 3000;
            while(!cancelled && !api.diagnostic && Date.now() < diagnosticDeadline) {
                await delay(20);
            }
            if(!api.diagnostic) throw new Error("MEGA alias diagnostic response timeout.");

            report.diagnostic = api.diagnostic;
            report.checks.diagnosticReceived = true;
            report.checks.noDiagnosticError = !api.diagnostic.error;
            report.findings = {
                targetSelectorFound: (api.diagnostic.search?.selectorMatchedCandidateCount || 0) > 0,
                targetDeclarationFound: (api.diagnostic.search?.candidateCount || 0) > 0,
                candidateCount: api.diagnostic.search?.candidateCount || 0,
                selectorMatchedCandidateCount: api.diagnostic.search?.selectorMatchedCandidateCount || 0
            };
            report.pass = report.checks.contentBuildMatches &&
                report.checks.mainBuildMatches &&
                report.checks.diagnosticReceived &&
                report.checks.noDiagnosticError;
        } catch(error) {
            report.error = String(error);
            report.errors.push(String(error));
        } finally {
            cleanup();
            report.elapsedMs = Date.now() - startedAt;
            api.result = report;
            window.__LDM_MEGA_MOBILE_TEXT_PRIMARY_ALIAS_PROBE__ = api;
            console.log("[LDM MEGA MOBILE TEXT PRIMARY ALIAS PROBE]",report);
            console.log("[LDM MEGA MOBILE TEXT PRIMARY ALIAS PROBE] " + (report.pass ? "DIAGNOSTIC READY" : "HAS FAILURES"));
            return report;
        }
    })();

    window.__LDM_MEGA_MOBILE_TEXT_PRIMARY_ALIAS_PROBE__ = api;
    console.log("[LDM MEGA MOBILE TEXT PRIMARY ALIAS PROBE] START",{
        host:location.hostname,
        expectedContentBuildId,
        expectedMainBuildId,
        diagnosticRevision,
        timeoutMs:3000
    });
    return api;
})();