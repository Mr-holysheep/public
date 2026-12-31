(() => {
    if(window.__LDM_CO533R1_SHADOW_ROOT_ALIAS_DEMAND_PROBE_ACTIVE__) {
        alert("CO533 R1 Probe 已在執行中。");
        return;
    }
    window.__LDM_CO533R1_SHADOW_ROOT_ALIAS_DEMAND_PROBE_ACTIVE__ = true;

    let expectedBuild = "LDM-CONTENT-20261231-CO532";
    let positiveHostClass = "ldm-co533-positive-host";
    let emptyHostClass = "ldm-co533-empty-host";
    let buildRequestId = "CO533R1_BUILD_" + Date.now();
    let receivedBuild = null;
    let requestSequence = 0;
    let pendingRequestId = null;
    let pendingRescanResolve = null;
    let pendingRescanTimeout = null;
    let diagnosticEvents = [];
    let seenEventIDs = new Set();
    let definitionStyle = null;
    let mutationStyle = null;
    let positiveHost = null;
    let emptyHost = null;
    let completed = false;
    let outerTimeout = null;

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
        let relevant = item.kind === "document-sheet-snapshot-updated" ||
            item.kind === "alias-demand-refresh-state" &&
            [positiveHostClass, emptyHostClass].includes(item.root?.hostClassName);
        if(!relevant) return;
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
        if(!item || item.buildId !== expectedBuild) return;
        addDiagnosticEvent(item);
        if(item.kind === "rescan-completed" &&
            Array.isArray(item.requestIds) &&
            item.requestIds.includes(pendingRequestId)) {
            let resolve = pendingRescanResolve;
            pendingRescanResolve = null;
            pendingRequestId = null;
            if(pendingRescanTimeout !== null) clearTimeout(pendingRescanTimeout);
            pendingRescanTimeout = null;
            resolve?.(item);
        }
    }

    function wait(milliseconds) {
        return new Promise(resolve => setTimeout(resolve, milliseconds));
    }

    function requestRescan() {
        let requestId = "CO533R1_RESCAN_" + Date.now() + "_" + (++requestSequence);
        pendingRequestId = requestId;
        return new Promise((resolve, reject) => {
            pendingRescanResolve = resolve;
            pendingRescanTimeout = setTimeout(() => {
                pendingRescanResolve = null;
                pendingRequestId = null;
                pendingRescanTimeout = null;
                reject(new Error("指定 rescan 未在 8 秒內完成。"));
            }, 8000);
            window.dispatchEvent(new CustomEvent("ldm-shadow-root-diagnostic-rescan-v1-request", {
                detail: JSON.stringify({
                    protocol: 1,
                    requestId,
                    buildId: receivedBuild
                }),
                bubbles: false,
                composed: false
            }));
        });
    }

    function latestRefreshState(hostClassName) {
        let states = diagnosticEvents.filter(item =>
            item.kind === "alias-demand-refresh-state" &&
            item.root?.hostClassName === hostClassName
        );
        states.sort((a,b) => (a.eventId || 0) - (b.eventId || 0));
        return states.at(-1) || null;
    }

    function mappingHasRealDemand(state) {
        let mapping = state?.root?.mapping;
        if(!mapping || mapping.hasAliasMappingDemand !== true) return false;
        return (mapping.useSiteRefCount || 0) > 0 ||
            (mapping.deferredUseSiteRefCount || 0) > 0 ||
            (mapping.variableNameCount || 0) > 0 ||
            (mapping.definitionRefCount || 0) > 0 ||
            (mapping.demandedVariableNameCount || 0) > 0 ||
            (mapping.demandedDefinitionRefCount || 0) > 0;
    }

    function mappingIsEmpty(state) {
        let mapping = state?.root?.mapping;
        if(!mapping || mapping.hasAliasMappingDemand !== false) return false;
        return (mapping.useSiteRefCount || 0) === 0 &&
            (mapping.deferredUseSiteRefCount || 0) === 0 &&
            (mapping.variableNameCount || 0) === 0 &&
            (mapping.definitionRefCount || 0) === 0 &&
            (mapping.demandedVariableNameCount || 0) === 0 &&
            (mapping.demandedDefinitionRefCount || 0) === 0;
    }

    function createRootHost(hostClassName, styleText, targetClassName) {
        let host = document.createElement("div");
        host.className = hostClassName;
        host.style.cssText = "position:fixed;left:-12000px;top:0;width:2px;height:2px;overflow:hidden;";
        document.body.append(host);
        let root = host.attachShadow({ mode: "open" });
        let style = document.createElement("style");
        style.textContent = styleText;
        let target = document.createElement("span");
        target.className = targetClassName;
        target.textContent = "CO533";
        root.append(style, target);
        return { host, root };
    }

    function buildReport(scanResult, preMutationStates, mutationSheetId) {
        let orderedEvents = diagnosticEvents.slice().sort((a,b) =>
            (a.eventId || 0) - (b.eventId || 0)
        );
        let snapshotUpdates = orderedEvents.filter(item =>
            item.kind === "document-sheet-snapshot-updated"
        );
        let mutationUpdate = snapshotUpdates.filter(item =>
            (item.addedSheets || []).some(sheet => sheet.ownerNodeId === mutationSheetId)
        ).at(-1) || null;
        let positiveBefore = preMutationStates?.positive || null;
        let emptyBefore = preMutationStates?.empty || null;
        let positiveRootId = positiveBefore?.root?.diagnosticRootId || null;
        let emptyRootId = emptyBefore?.root?.diagnosticRootId || null;
        let candidates = mutationUpdate?.invalidationImpact?.candidateRootDetails || [];
        let positiveCandidate = candidates.find(item =>
            item.diagnosticRootId === positiveRootId
        ) || null;
        let emptyCandidate = candidates.find(item =>
            item.diagnosticRootId === emptyRootId
        ) || null;
        let positiveAfter = latestRefreshState(positiveHostClass);
        let emptyAfter = latestRefreshState(emptyHostClass);
        let positiveRevisionBefore = positiveBefore?.root?.inheritanceRevision ?? null;
        let positiveRevisionAfter = positiveAfter?.root?.inheritanceRevision ?? null;
        let emptyRevisionBefore = emptyBefore?.root?.inheritanceRevision ?? null;
        let emptyRevisionAfter = emptyAfter?.root?.inheritanceRevision ?? null;
        let positiveDecisionPass = positiveCandidate?.mappingReady === true &&
            positiveCandidate?.mappingShapeReady === true &&
            positiveCandidate?.hasAliasMappingDemand === true &&
            positiveCandidate?.invalidated === true &&
            positiveCandidate?.invalidationReason === "alias-demand";
        let emptyDecisionPass = emptyCandidate?.mappingReady === true &&
            emptyCandidate?.mappingShapeReady === true &&
            emptyCandidate?.hasAliasMappingDemand === false &&
            emptyCandidate?.invalidated === false &&
            emptyCandidate?.invalidationReason === "no-alias-demand";
        let revisionPass = Number.isSafeInteger(positiveRevisionBefore) &&
            Number.isSafeInteger(positiveRevisionAfter) &&
            positiveRevisionAfter > positiveRevisionBefore &&
            Number.isSafeInteger(emptyRevisionBefore) &&
            Number.isSafeInteger(emptyRevisionAfter) &&
            emptyRevisionAfter === emptyRevisionBefore;
        let positiveDemandPass = mappingHasRealDemand(positiveBefore);
        let emptyMappingPass = mappingIsEmpty(emptyBefore);
        let pass = !!mutationUpdate && positiveDemandPass && emptyMappingPass &&
            positiveDecisionPass && emptyDecisionPass && revisionPass;
        let snapshotImpactText = snapshotUpdates.map(item => {
            let impact = item.invalidationImpact || {};
            let lines = [
                "Snapshot e" + item.eventId +
                " rev=" + item.previousSnapshotRevision + "->" + item.currentSnapshotRevision +
                " candidates=" + impact.candidateRootCount +
                " invalidated=" + impact.invalidatedRootCount +
                " skipped=[" + (impact.skippedNoAliasDemandRootIds || []).join(",") + "]"
            ];
            for(let candidate of impact.candidateRootDetails || []) {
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
                    " defs=" + candidate.definitionRefCount
                );
            }
            return lines.join("\n");
        }).join("\n");
        let mappingStateText = orderedEvents.filter(item =>
            item.kind === "alias-demand-refresh-state"
        ).map(item =>
            "Mapping e" + item.eventId +
            " scan=" + item.scanId +
            " hostClass=" + item.root?.hostClassName +
            " root=" + item.root?.diagnosticRootId +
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
            relevantEventCount: diagnosticEvents.length,
            historyLimitReached: false,
            positiveHostClass: positiveHostClass,
            emptyHostClass: emptyHostClass,
            positiveRootId,
            emptyRootId,
            mutationSheetId,
            observedPositiveStates: orderedEvents.filter(item =>
                item.kind === "alias-demand-refresh-state" &&
                item.root?.hostClassName === positiveHostClass
            ),
            observedEmptyStates: orderedEvents.filter(item =>
                item.kind === "alias-demand-refresh-state" &&
                item.root?.hostClassName === emptyHostClass
            ),
            preMutationStates: {
                positive: positiveBefore,
                empty: emptyBefore
            },
            mutationUpdate,
            positiveCandidate,
            emptyCandidate,
            postMutationStates: {
                positive: positiveAfter,
                empty: emptyAfter
            },
            checks: {
                positiveMappingHasRealDemand: positiveDemandPass,
                emptyMappingIsReadyAndEmpty: emptyMappingPass,
                positiveCandidatePreservedInvalidation: positiveDecisionPass,
                emptyCandidateSkippedInvalidation: emptyDecisionPass,
                inheritanceRevisionChangedOnlyForPositiveRoot: revisionPass
            },
            pass,
            snapshotImpactText,
            mappingStateText,
            rescanResult: scanResult
        };
    }

    function removeTestNodes() {
        positiveHost?.remove();
        emptyHost?.remove();
        definitionStyle?.remove();
        mutationStyle?.remove();
    }

    function cleanup() {
        if(outerTimeout !== null) clearTimeout(outerTimeout);
        if(pendingRescanTimeout !== null) clearTimeout(pendingRescanTimeout);
        window.removeEventListener("ldm-content-build-id-response-v1-event", onBuildResponse);
        window.removeEventListener("ldm-shadow-root-diagnostic-v1-event", onDiagnosticEvent);
        window.__LDM_CO533R1_SHADOW_ROOT_ALIAS_DEMAND_PROBE_ACTIVE__ = false;
    }

    function finish(scanResult, preMutationStates = null, mutationSheetId = null, error = null) {
        if(completed) return;
        completed = true;
        cleanup();
        let report = buildReport(scanResult, preMutationStates, mutationSheetId);
        report.error = error ? String(error) : null;
        window.__LDM_CO533R1_SHADOW_ROOT_ALIAS_DEMAND_REPORT__ = report;
        console.log("[LDM CO533 R1 ShadowRoot Alias Demand Invalidation Probe]", report);
        console.log("[LDM CO533 R1 Snapshot Invalidation Decisions]\n" + report.snapshotImpactText);
        console.log("[LDM CO533 R1 Mapping State Timeline]\n" + report.mappingStateText);
        if(report.pass) alert("CO533 R1 PASS：有 Alias demand 的 Root 保留失效，空 Mapping Root 被略過。");
        else alert("CO533 R1 NOT PASS：請查看 Console 的 CO533 R1 報告與檢查欄位。");
        removeTestNodes();
    }

    async function run() {
        window.addEventListener("ldm-content-build-id-response-v1-event", onBuildResponse);
        window.addEventListener("ldm-shadow-root-diagnostic-v1-event", onDiagnosticEvent);
        window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
            detail: buildRequestId,
            bubbles: false,
            composed: false
        }));
        await wait(700);
        if(receivedBuild !== expectedBuild) {
            finish(null, null, null, new Error(
                "Content Build 不符。Expected: " + expectedBuild +
                "；Received: " + (receivedBuild || "無回應")
            ));
            return;
        }
        if(!document.head || !document.body) {
            finish(null, null, null, new Error("Document head/body 尚未就緒。"));
            return;
        }
        if(document.querySelector("." + positiveHostClass) ||
            document.querySelector("." + emptyHostClass) ||
            document.getElementById("ldm-co533-demand-definition-style") ||
            document.getElementById("ldm-co533-snapshot-mutation-style")) {
            finish(null, null, null, new Error("CO533 測試節點已存在，請重新載入測試頁後再執行。"));
            return;
        }

        definitionStyle = document.createElement("style");
        definitionStyle.id = "ldm-co533-demand-definition-style";
        definitionStyle.textContent = ":root { --ldm-co533-demand-color: rgb(88, 122, 166); }";
        document.head.append(definitionStyle);
        let positive = createRootHost(
            positiveHostClass,
            ".ldm-co533-positive { color: var(--ldm-co533-demand-color, #e5e5e5); }",
            "ldm-co533-positive"
        );
        positiveHost = positive.host;
        let empty = createRootHost(
            emptyHostClass,
            ".ldm-co533-empty { display: block; }",
            "ldm-co533-empty"
        );
        emptyHost = empty.host;

        let preMutationStates = null;
        for(let attempt = 0; attempt < 12; attempt++) {
            await wait(450);
            await requestRescan();
            let positiveState = latestRefreshState(positiveHostClass);
            let emptyState = latestRefreshState(emptyHostClass);
            if(mappingHasRealDemand(positiveState) && mappingIsEmpty(emptyState) &&
                positiveState.root?.inheritanceChainLength === 1 &&
                emptyState.root?.inheritanceChainLength === 1) {
                preMutationStates = {
                    positive: positiveState,
                    empty: emptyState
                };
                break;
            }
        }
        if(!preMutationStates) {
            finish(null, null, null, new Error(
                "12 次 rescan 後仍未同時取得正向 demand Mapping 與空 Mapping control。請檢查 observedPositiveStates／observedEmptyStates：若兩者都是空陣列，代表測試 ShadowRoot 沒有進入 LDM Root registry；若只有正向 Root 有狀態但 counts 為 0，則是測試 CSS 尚未形成可辨識的 Alias use-site。"
            ));
            return;
        }

        mutationStyle = document.createElement("style");
        mutationStyle.id = "ldm-co533-snapshot-mutation-style";
        mutationStyle.textContent = ":root { --ldm-co533-snapshot-marker: 1; }";
        document.head.append(mutationStyle);

        let lastScanResult = null;
        for(let attempt = 0; attempt < 5; attempt++) {
            await wait(550);
            lastScanResult = await requestRescan();
            let mutationUpdate = diagnosticEvents.find(item =>
                item.kind === "document-sheet-snapshot-updated" &&
                (item.addedSheets || []).some(sheet =>
                    sheet.ownerNodeId === mutationStyle.id
                )
            );
            if(mutationUpdate) break;
        }
        await wait(500);
        lastScanResult = await requestRescan();
        finish(lastScanResult, preMutationStates, mutationStyle.id);
    }

    outerTimeout = setTimeout(() => finish(null, null, null, new Error("CO533 R1 Probe 超過 30 秒。")), 30000);
    run().catch(error => finish(null, null, null, error));
})();