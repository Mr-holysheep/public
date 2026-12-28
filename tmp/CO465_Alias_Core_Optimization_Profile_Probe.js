(() => {
    let report = {
        test: "CO465 Alias Core Optimization Profile",
        expectedContentBuildId: "LDM-CONTENT-20261228-CO465",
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
        let requestId = "CO465-" + Date.now() + "-" + Math.random().toString(36).slice(2);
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
                "Build handshake PASS: Content CO465 / MAIN MA31.\n" +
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
                "Build handshake PASS: Content CO465 / MAIN MA31.\n" +
                "但目前 Content Isolated World 找不到對應的 CO465 Diagnostic Instance。"
            );
            console.log(report);
            return report;
        }

        report.stage = "collecting";
        let initialProfile = diagnostic.lastAliasMappingProfile || null;
        if(initialProfile) report.initialProfile = initialProfile;

        report.mutationProfiles = (diagnostic.events || [])
            .filter(item =>
                item.stage === "cssom-local-mutation-batch-processing-completed" &&
                item.aliasRefresh?.aliasPhaseTimings
            )
            .slice(-4)
            .map(item => ({
                timestamp: item.timestamp,
                batchId: item.batchId,
                ok: item.aliasRefresh.ok,
                dependencyClosureRefreshTargetCount: item.aliasRefresh.dependencyClosureRefreshTargetCount,
                dependencyClosureReusedCount: item.aliasRefresh.dependencyClosureReusedCount,
                dependencyClosureRecomputedCount: item.aliasRefresh.dependencyClosureRecomputedCount,
                dependencyClosureReuseEnabled: item.aliasRefresh.dependencyClosureReuseEnabled,
                aliasPhaseTimings: item.aliasRefresh.aliasPhaseTimings,
                dependencyClosureProfile: item.aliasRefresh.dependencyClosureProfile,
                mergeProfile: item.aliasRefresh.mergeProfile,
                outputSheetCount: item.aliasRefresh.outputSheetCount,
                updatedInlineElementCount: item.aliasRefresh.updatedInlineElementIDs?.length || 0,
                failures: item.aliasRefresh.failures || []
            }));

        report.pass = !!report.initialProfile || report.mutationProfiles.length > 0;
        report.stage = "completed";
        if(!report.pass) report.error = "alias-profile-not-yet-generated";
    } catch(error) {
        report.error = String(error?.stack || error);
        report.stage = "failed";
    }

    console.log(report);
    return report;
})();