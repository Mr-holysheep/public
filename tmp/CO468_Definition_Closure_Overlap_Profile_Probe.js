(() => {
    let report = {
        test: "CO468 Definition Closure Phase-local Overlap Profile",
        expectedContentBuildId: "LDM-CONTENT-20261228-CO468",
        expectedMainBuildId: "LDM-MAIN-20261227-MA31",
        contentBuildId: null,
        mainBuildId: null,
        executionContext: "unknown",
        stage: "build-handshake",
        pass: false,
        error: null,
        initialProfile: null,
        mutationProfiles: []
    };

    function queryBuildId(queryEventName, responseEventName) {
        let requestId = "CO467-" + Date.now() + "-" + Math.random().toString(36).slice(2);
        let response = null;
        function onResponse(event) {
            if(event.target !== window || event.currentTarget !== window ||
                typeof event.detail !== "string") return;
            let detail;
            try { detail = JSON.parse(event.detail); } catch(error) { return; }
            if(detail?.requestId === requestId) response = detail;
        }
        window.addEventListener(responseEventName, onResponse);
        try {
            window.dispatchEvent(new CustomEvent(queryEventName, {
                detail: requestId,
                bubbles: false,
                composed: false
            }));
        } finally {
            window.removeEventListener(responseEventName, onResponse);
        }
        return response;
    }

    try {
        let contentHandshake = queryBuildId(
            "ldm-content-build-id-query-v1-event",
            "ldm-content-build-id-response-v1-event"
        );
        let mainHandshake = queryBuildId(
            "ldm-main-build-id-query-v1-event",
            "ldm-main-build-id-response-v1-event"
        );

        report.contentBuildId = contentHandshake?.buildId || null;
        report.mainBuildId = mainHandshake?.buildId || null;

        if(report.contentBuildId !== report.expectedContentBuildId ||
            report.mainBuildId !== report.expectedMainBuildId) {
            report.error = "build-handshake-mismatch";
            alert(
                "LDM Build handshake mismatch.\n" +
                "Expected Content: " + report.expectedContentBuildId + "\n" +
                "Actual Content: " + (report.contentBuildId || "no response") + "\n" +
                "Expected MAIN: " + report.expectedMainBuildId + "\n" +
                "Actual MAIN: " + (report.mainBuildId || "no response")
            );
            console.log(report);
            return report;
        }

        let instances = globalThis.__LDM_OUTPUT_LIFECYCLE_DIAG_INSTANCES__;
        report.executionContext = Array.isArray(instances)
            ? "content-isolated-world"
            : "page-or-other-world";

        if(!Array.isArray(instances)) {
            report.error = "content-diagnostic-context-unavailable";
            alert(
                "Build handshake PASS: Content CO467 / MAIN MA31.\n" +
                "請將 Probe 改在 DevTools 的 Content Isolated World Console 執行。\n" +
                "目前執行環境無法讀取 Content 專屬 Alias Profile。"
            );
            console.log(report);
            return report;
        }

        let diagnostic = [...instances].reverse().find(item =>
            item?.buildId === report.contentBuildId
        );
        if(!diagnostic) {
            report.error = "content-diagnostic-instance-unavailable";
            alert(
                "Build handshake PASS: Content CO467 / MAIN MA31.\n" +
                "但目前 Content Isolated World 找不到對應的 CO467 Diagnostic Instance。"
            );
            console.log(report);
            return report;
        }

        report.stage = "collecting";
        report.stage = "collecting";
        let initialProfile = diagnostic.lastAliasMappingProfile || null;
        let closureProfiles = initialProfile?.dependencyClosureProfile || null;
        report.initialProfile = initialProfile ? {
            timestamp: initialProfile.timestamp || null,
            aliasPhaseTimings: initialProfile.aliasPhaseTimings || null,
            mergeProfile: initialProfile.mergeProfile || null
        } : null;
        report.closureOverlap = {
            color: closureProfiles?.color || null,
            nonColor: closureProfiles?.nonColor || null
        };
        let hasOverlapFields = profile => [
            "traversedNameCount",
            "uniqueVisitedNameCount",
            "repeatedVisitedNameCount",
            "overlapNameCount",
            "candidateDefinitionVisitCount",
            "repeatedCandidateDefinitionVisitCount",
            "candidateDefinitionVisitCountWithoutNameOverlap"
        ].every(key => Number.isFinite(profile?.[key]));
        report.pass = hasOverlapFields(report.closureOverlap.color) &&
            hasOverlapFields(report.closureOverlap.nonColor);
        report.stage = "completed";
        if(!report.pass) report.error = "closure-overlap-profile-unavailable";

    } catch(error) {
        report.error = String(error?.stack || error);
        report.stage = "failed";
    }

    console.log(report);
    return report;
})();