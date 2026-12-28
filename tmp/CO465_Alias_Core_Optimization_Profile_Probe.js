(() => {
    let report = {
        test: "CO465 Alias Core Optimization Profile",
        expectedBuildId: "LDM-CONTENT-20261228-CO465",
        buildId: null,
        stage: "collecting",
        pass: false,
        error: null,
        initialProfile: null,
        mutationProfiles: []
    };

    try {
        let instances = globalThis.__LDM_OUTPUT_LIFECYCLE_DIAG_INSTANCES__;
        let diagnostic = Array.isArray(instances) ? instances.at(-1) : null;
        report.buildId = diagnostic?.buildId || null;

        if(!diagnostic || diagnostic.buildId !== report.expectedBuildId) {
            report.error = "content-build-mismatch";
            alert("CO465 Build mismatch. Expected " + report.expectedBuildId + ", got " + (report.buildId || "unavailable"));
            console.log(report);
            return report;
        }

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