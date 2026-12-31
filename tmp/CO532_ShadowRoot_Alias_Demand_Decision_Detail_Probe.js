(() => {
    if(window.__LDM_CO532_SHADOW_ROOT_DIAGNOSTIC_PROBE_ACTIVE__) {
        alert("CO532 Probe 已在執行中。");
        return;
    }
    window.__LDM_CO532_SHADOW_ROOT_DIAGNOSTIC_PROBE_ACTIVE__ = true;

    let expectedBuild = "LDM-CONTENT-20261231-CO532";
    let buildRequestId = "CO532_BUILD_" + Date.now();
    let receivedBuild = null;
    let requestId = "CO532_RESCAN_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
    let diagnosticEvents = [];
    let seenEventIDs = new Set();
    let completed = false;
    let timeoutID = null;

    function parseDetail(event) {
        if(typeof event.detail !== "string") return null;
        try { return JSON.parse(event.detail); } catch(error) { return null; }
    }

    function addDiagnosticEvent(item) {
        if(!item || item.buildId !== expectedBuild) return;
        if(item.kind === "diagnostic-history" && Array.isArray(item.events)) {
            for(let historicalEvent of item.events) addDiagnosticEvent(historicalEvent);
            return;
        }
        if(!Number.isSafeInteger(item.eventId)) return;
        let key = item.buildId + ":" + item.eventId;
        if(seenEventIDs.has(key)) return;
        seenEventIDs.add(key);
        diagnosticEvents.push(item);
    }

    function onBuildResponse(event) {
        let payload = parseDetail(event);
        if(payload?.requestId !== buildRequestId) return;
        receivedBuild = payload.buildId || null;
    }

    function onDiagnosticEvent(event) {
        let item = parseDetail(event);
        if(!item) return;
        addDiagnosticEvent(item);
        if(item.kind === "rescan-completed" &&
            Array.isArray(item.requestIds) &&
            item.requestIds.includes(requestId)) {
            finish(true, item);
        }
    }

    function buildReport(scanResult) {
        let orderedEvents = diagnosticEvents.slice().sort((a,b) =>
            (a.eventId || 0) - (b.eventId || 0)
        );
        let latestStatesByRoot = new Map();
        let allRefreshStates = orderedEvents.filter(item =>
            item.kind === "alias-demand-refresh-state"
        );
        for(let item of allRefreshStates) {
            let rootID = item.root?.diagnosticRootId || "unknown";
            let existing = latestStatesByRoot.get(rootID);
            if(!existing || (item.scanId || 0) >= (existing.scanId || 0)) {
                latestStatesByRoot.set(rootID, item);
            }
        }
        let snapshotUpdates = orderedEvents.filter(item =>
            item.kind === "document-sheet-snapshot-updated"
        );
        let rootLayerEvents = orderedEvents.filter(item =>
            item.kind === "root-layer-tree-dirty"
        );
        let snapshotImpactText = snapshotUpdates.flatMap(item => {
            let impact = item.invalidationImpact || {};
            let candidates = Array.isArray(impact.candidateRootDetails)
                ? impact.candidateRootDetails
                : [];
            let lines = [
                "Snapshot e" + item.eventId +
                " rev=" + item.previousSnapshotRevision + "->" + item.currentSnapshotRevision +
                " candidates=" + impact.candidateRootCount +
                " invalidated=" + impact.invalidatedRootCount +
                " skipped=[" + (impact.skippedNoAliasDemandRootIds || []).join(",") + "]"
            ];
            for(let candidate of candidates) {
                lines.push(
                    "  root=" + candidate.diagnosticRootId +
                    " hostId=" + (candidate.hostId || "") +
                    " ready=" + candidate.mappingReady +
                    " shape=" + candidate.mappingShapeReady +
                    " demand=" + candidate.hasAliasMappingDemand +
                    " invalidated=" + candidate.invalidated +
                    " reason=" + candidate.invalidationReason +
                    " uses=" + candidate.useSiteRefCount +
                    " deferred=" + candidate.deferredUseSiteRefCount +
                    " vars=" + candidate.variableNameCount +
                    " defs=" + candidate.definitionRefCount +
                    " demandedVars=" + candidate.demandedVariableNameCount +
                    " demandedDefs=" + candidate.demandedDefinitionRefCount
                );
            }
            return lines;
        }).join("\n");
        let rootLayerDecisionText = rootLayerEvents.flatMap(item => {
            let roots = Array.isArray(item.invalidatedRoots) ? item.invalidatedRoots : [];
            if(!roots.length) return ["RootDirty e" + item.eventId + " reason=" + item.reason + " roots=none"];
            return roots.map(root =>
                "RootDirty e" + item.eventId +
                " reason=" + item.reason +
                " root=" + root.diagnosticRootId +
                " demand=" + root.hasAliasMappingDemand +
                " invalidated=" + root.invalidated +
                " revision=" + root.inheritanceRevision + "->" + root.nextInheritanceRevision
            );
        }).join("\n");
        let mappingStateText = allRefreshStates.map(item =>
            "Mapping e" + item.eventId +
            " scan=" + item.scanId +
            " root=" + (item.root?.diagnosticRootId || "unknown") +
            " rev=" + item.root?.inheritanceRevision +
            " stale=" + item.mappingWasStale +
            " replaced=" + item.mappingReplaced +
            " cacheHit=" + item.publicationResult?.cacheHit +
            " demand=" + item.root?.mapping?.hasAliasMappingDemand +
            " uses=" + item.root?.mapping?.useSiteRefCount +
            " deferred=" + item.root?.mapping?.deferredUseSiteRefCount +
            " vars=" + item.root?.mapping?.variableNameCount +
            " defs=" + item.root?.mapping?.definitionRefCount
        ).join("\n");
        return {
            buildId: receivedBuild,
            requestId,
            historyEventCount: diagnosticEvents.length,
            historyLimitReached: diagnosticEvents.length >= 80,
            documentSheetSnapshotUpdates: snapshotUpdates,
            rootLayerTreeDirtyEvents: rootLayerEvents,
            sourceStatusCompletedEvents: orderedEvents.filter(item =>
                item.kind === "source-status-completed"
            ),
            aliasDemandRefreshStates: allRefreshStates,
            latestRootStates: [...latestStatesByRoot.values()],
            snapshotImpactText,
            rootLayerDecisionText,
            mappingStateText,
            rescanResult: scanResult
        };
    }

    function cleanup() {
        if(timeoutID !== null) clearTimeout(timeoutID);
        window.removeEventListener("ldm-content-build-id-response-v1-event", onBuildResponse);
        window.removeEventListener("ldm-shadow-root-diagnostic-v1-event", onDiagnosticEvent);
        window.__LDM_CO532_SHADOW_ROOT_DIAGNOSTIC_PROBE_ACTIVE__ = false;
    }

    function finish(pass, scanResult = null) {
        if(completed) return;
        completed = true;
        cleanup();
        if(!pass) {
            alert("CO532 Probe 未收到指定重掃完成事件。請確認頁面仍在運作，並檢查 Console 是否有版本或執行錯誤。");
            return;
        }
        let report = buildReport(scanResult);
        window.__LDM_CO532_SHADOW_ROOT_DIAGNOSTIC_REPORT__ = report;
        console.log("[LDM CO532 ShadowRoot Decision Detail Probe]", report);
        console.log("[LDM CO532 Snapshot Invalidation Decisions]\n" + report.snapshotImpactText);
        console.log("[LDM CO532 Root Layer Invalidation Decisions]\n" + report.rootLayerDecisionText);
        console.log("[LDM CO532 Mapping State Timeline]\n" + report.mappingStateText);
    }

    async function run() {
        window.addEventListener("ldm-content-build-id-response-v1-event", onBuildResponse);
        window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
            detail: buildRequestId,
            bubbles: false,
            composed: false
        }));
        await new Promise(resolve => setTimeout(resolve, 700));
        if(receivedBuild !== expectedBuild) {
            cleanup();
            alert("Content Build 不符。Expected: " + expectedBuild + "；Received: " + (receivedBuild || "無回應"));
            return;
        }

        window.addEventListener("ldm-shadow-root-diagnostic-v1-event", onDiagnosticEvent);
        timeoutID = setTimeout(() => finish(false), 8000);
        window.dispatchEvent(new CustomEvent("ldm-shadow-root-diagnostic-rescan-v1-request", {
            detail: JSON.stringify({
                protocol: 1,
                requestId,
                buildId: receivedBuild
            }),
            bubbles: false,
            composed: false
        }));
    }

    run().catch(error => {
        cleanup();
        alert("CO532 Probe 執行錯誤：" + String(error));
    });
})();
