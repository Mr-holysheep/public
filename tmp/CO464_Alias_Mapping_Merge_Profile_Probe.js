(() => {
    let report = {
        test: "CO464 Alias Mapping Merge Subphase Profile",
        expectedBuildId: "LDM-CONTENT-20261228-CO464",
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
            alert("CO464 Build mismatch. Expected " + report.expectedBuildId + ", got " + (report.buildId || "unavailable"));
            console.log(report);
            return report;
        }

        let initialProfile = diagnostic.lastAliasMappingProfile || null;
        if(initialProfile?.mergeProfile) report.initialProfile = initialProfile;

        report.mutationProfiles = (diagnostic.events || [])
            .filter(item =>
                item.stage === "cssom-local-mutation-batch-processing-completed" &&
                item.aliasRefresh?.mergeProfile
            )
            .slice(-4)
            .map(item => ({
                timestamp: item.timestamp,
                batchId: item.batchId,
                ok: item.aliasRefresh.ok,
                mergeProfile: item.aliasRefresh.mergeProfile,
                aliasPhaseTimings: item.aliasRefresh.aliasPhaseTimings,
                dependencyClosureProfile: item.aliasRefresh.dependencyClosureProfile
            }));

        report.pass = !!report.initialProfile || report.mutationProfiles.length > 0;
        report.stage = "completed";
        if(!report.pass) report.error = "merge-profile-not-yet-generated";
    } catch(error) {
        report.error = String(error?.stack || error);
        report.stage = "failed";
    }

    console.log(report);
    return report;
})();