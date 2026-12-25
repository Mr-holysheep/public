// Run in the DevTools Main World Console with Content CO379 and MAIN MA24.
(async () => {
    let waitUntil = async (callback, timeout = 3000, interval = 35) => {
        timeout = Math.min(Math.max(timeout, 0), 3000);
        let deadline = Date.now() + timeout;
        while(Date.now() <= deadline) {
            let value = callback();
            if(value) return value;
            await new Promise(resolve => setTimeout(resolve, interval));
        }
        return null;
    };
    let waitUntilStable = async (callback, timeout = 3000, quietMs = 250) => {
        timeout = Math.min(Math.max(timeout, 0), 3000);
        let deadline = Date.now() + timeout;
        let previous = null;
        let stableSince = 0;
        let stableSampleCount = 0;
        while(Date.now() <= deadline) {
            let current = callback();
            if(!current) {
                previous = null;
                stableSince = 0;
                stableSampleCount = 0;
            } else if(previous &&
                current.firstSheet === previous.firstSheet &&
                current.secondSheet === previous.secondSheet &&
                current.firstMedia === previous.firstMedia &&
                current.secondMedia === previous.secondMedia &&
                current.firstRule === previous.firstRule &&
                current.secondRule === previous.secondRule &&
                current.firstMediaText === previous.firstMediaText &&
                current.secondMediaText === previous.secondMediaText &&
                current.firstCssText === previous.firstCssText &&
                current.secondCssText === previous.secondCssText) {
                stableSampleCount++;
                if(Date.now() - stableSince >= quietMs) {
                    return { ...current, stableForMs: Date.now() - stableSince, stableSampleCount };
                }
            } else {
                previous = current;
                stableSince = Date.now();
                stableSampleCount = 1;
            }
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let report = {
        test: "CO383 Shared Application Import Media Match Boundary Rule-level Output Update",
        build: { main: null, content: null },
        expectedBuild: {
            main: "LDM-MAIN-20261224-MA24",
            content: "LDM-CONTENT-20261224-CO379"
        },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let suffix = Date.now().toString(36);
    let targetSelector = ".ldm-co377-shared-application-target";
    let styleElement = document.createElement("style");
    let targetElement = document.createElement("div");
    let firstImport = null;
    let secondImport = null;
    let firstMediaList = null;
    let sourceSheet = null;
    let sourceSheetID = null;
    let dirtyBatches = [];
    let activationEventCount = 0;
    let dirtyBatchListenerInstalled = false;
    let activationListenerInstalled = false;
    let cleanup = () => {
        if(dirtyBatchListenerInstalled) {
            window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
            dirtyBatchListenerInstalled = false;
        }
        if(activationListenerInstalled) {
            window.removeEventListener("ldm-sheet-activation-v1-event", activationListener);
            activationListenerInstalled = false;
        }
        styleElement.remove();
        targetElement.remove();
    };
    let state = { report, styleElement, targetElement, cleanup };
    let previous = globalThis.__LDM_CO383_SHARED_APPLICATION_DELETE_MEDIUM_PROBE__;
    if(typeof previous?.cleanup === "function") previous.cleanup();
    globalThis.__LDM_CO383_SHARED_APPLICATION_DELETE_MEDIUM_PROBE__ = state;
    let finish = () => {
        report.finishedAt = Date.now();
        cleanup();
        console.log("[LDM CO383 SHARED APPLICATION MEDIA MATCH BOUNDARY]", report);
        console.log(report.pass
            ? "[LDM CO383 SHARED APPLICATION MEDIA MATCH BOUNDARY] ALL PASS"
            : "[LDM CO383 SHARED APPLICATION MEDIA MATCH BOUNDARY] HAS FAILURES");
        return report;
    };
    let dirtyBatchListener = event => {
        if(event.target !== window || event.bubbles || event.composed ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.channel !== "ldm-sheet-dirty-v1" ||
                payload.type !== "sheet-dirty-batch") return;
            let entries = [];
            for(let entry of payload.entries || []) {
                let mutations = (entry.ruleMutations || []).filter(mutation =>
                    mutation.kind === "metadata" && mutation.field === "mediaText"
                );
                if(!mutations.length) continue;
                entries.push({
                    sheetID: entry.sheetID ?? null,
                    structureChanged: entry.structureChanged,
                    fullReplacement: entry.fullReplacement,
                    ruleMutations: mutations.map(mutation => ({
                        kind: mutation.kind,
                        field: mutation.field,
                        ruleID: mutation.ruleID ?? null,
                        previousValue: clipText(mutation.previousValue),
                        nextValue: clipText(mutation.nextValue)
                    }))
                });
            }
            if(entries.length) dirtyBatches.push({ batchId: payload.batchId, entries });
        } catch(error) {}
    };
    let activationListener = event => {
        if(event.target !== window || event.bubbles || event.composed ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.channel === "ldm-sheet-activation-v1" &&
                payload.type === "activation-changed") activationEventCount++;
        } catch(error) {}
    };
    let getOutputSheets = () => {
        let result = [];
        let seen = new Set();
        let candidates = [];
        try {
            for(let sheet of Array.from(document.styleSheets || [])) candidates.push(sheet);
        } catch(error) {}
        try {
            for(let sheet of Array.from(document.adoptedStyleSheets || [])) candidates.push(sheet);
        } catch(error) {}
        for(let sheet of candidates) {
            if(seen.has(sheet)) continue;
            seen.add(sheet);
            try {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) result.push(sheet);
            } catch(error) {}
        }
        return result;
    };
    let collectRuleRecords = (rules, ancestors = [], output = []) => {
        for(let rule of Array.from(rules || [])) {
            output.push({ rule, ancestors });
            let nested = null;
            try { nested = rule.cssRules || null; } catch(error) {}
            if(nested?.length) collectRuleRecords(nested, [...ancestors, rule], output);
        }
        return output;
    };
    let getOutputSnapshot = () => {
        let matches = [];
        let sheets = getOutputSheets();
        for(let sheet of sheets) {
            let records = [];
            try { records = collectRuleRecords(sheet.cssRules || []); } catch(error) {}
            for(let record of records) {
                if(record.rule?.selectorText !== targetSelector ||
                    !record.rule.style?.getPropertyValue("color")) continue;
                let mediaAncestors = record.ancestors.filter(rule =>
                    rule?.constructor?.name === "CSSMediaRule"
                );
                if(mediaAncestors.length !== 1) continue;
                let mediaRule = mediaAncestors[0];
                let mediaText = mediaRule.media?.mediaText?.trim() || mediaRule.conditionText || "";
                matches.push({
                    sheet,
                    mediaRule,
                    childRule: record.rule,
                    mediaText,
                    childCssText: record.rule.cssText
                });
            }
        }
        let first = matches[0] || null;
        let second = matches[1] || null;
        if(matches.length !== 2 ||
            !first || !second ||
            ![expectedInitialFirstMediaText, expectedFirstMediaText].includes(first.mediaText) ||
            second.mediaText !== "print") return null;
        return {
            sheets,
            firstSheet: first.sheet,
            secondSheet: second.sheet,
            firstMedia: first.mediaRule,
            secondMedia: second.mediaRule,
            firstRule: first.childRule,
            secondRule: second.childRule,
            firstMediaText: first.mediaText,
            secondMediaText: second.mediaText,
            firstCssText: first.childCssText,
            secondCssText: second.childCssText,
            targetColor: getComputedStyle(targetElement).color
        };
    };
    let diagnosticSequence = 0;
    let requestContentSnapshot = async (applicationSnapshot = true) => {
        let requestId = "CO383-APP-DIAG-" + (++diagnosticSequence) + "-" + suffix;
        let response = null;
        let handler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) response = payload;
            } catch(error) {}
        };
        window.addEventListener("ldm-content-lifecycle-diagnostic-response-v1-event", handler);
        let query = {
            requestId,
            applicationSnapshot,
            sheetID: sourceSheetID,
            ownerNodeId: styleElement.id,
            targetSelector,
            targetProperties: ["color"]
        };
        window.dispatchEvent(new CustomEvent("ldm-content-lifecycle-diagnostic-query-v1-event", {
            detail: JSON.stringify(query),
            bubbles: false,
            composed: false
        }));
        let result = await waitUntil(() => response, 500, 25);
        window.removeEventListener("ldm-content-lifecycle-diagnostic-response-v1-event", handler);
        return result;
    };
    let getApplicationMatches = snapshot =>
        snapshot?.applicationSnapshot?.matches || [];
    let findColorApplication = snapshot =>
        getApplicationMatches(snapshot).find(item => item.property === "color") || null;
    let clipText = (value, maxLength = 180) =>
        typeof value === "string" ? value.slice(0, maxLength) : null;
    let summarizePath = path => Array.isArray(path)
        ? path.slice(0, 12).map(value => clipText(String(value), 160))
        : null;
    let summarizeApplications = applications => (applications || []).map(application => ({
        applicationId: application.applicationId ?? null,
        sourceType: application.sourceType ?? null,
        sourceKey: clipText(application.sourceKey),
        parentSourceKey: clipText(application.parentSourceKey),
        importRuleID: application.importRuleID ?? null,
        importRuleIndex: application.importRuleIndex ?? null,
        importRulePath: summarizePath(application.importRulePath),
        importOrder: application.importOrder ?? null,
        importAtPath: summarizePath(application.importAtPath),
        ruleID: application.ruleID ?? null,
        atPath: summarizePath(application.atPath),
        positionKey: clipText(application.positionKey)
    }));
    let summarizeLifecycleEvent = event => ({
        stage: event?.stage || null,
        batchId: event?.batchId || null,
        ok: typeof event?.ok === "boolean" ? event.ok : null,
        reason: clipText(event?.reason || event?.error || event?.message)
    });
    let summarizeSyncDiagnostics = diagnostics => (diagnostics || []).map(item => ({
        sheetID: item.sheetID ?? null,
        stableAliasMappingDependencySync: item.stableAliasMappingDependencySync === true,
        incrementalResult: item.incrementalResult ? {
            supported: item.incrementalResult.supported === true,
            ok: item.incrementalResult.ok === true,
            queuedRebuild: item.incrementalResult.queuedRebuild === true,
            error: clipText(item.incrementalResult.error)
        } : null,
        finalResult: item.finalResult ? {
            ok: item.finalResult.ok === true,
            queuedRebuild: item.finalResult.queuedRebuild === true,
            error: clipText(item.finalResult.error)
        } : null
    }));
    let summarizeSnapshot = snapshot => ({
        available: snapshot?.available === true,
        buildId: snapshot?.buildId || null,
        sheetID: snapshot?.applicationSnapshot?.sheetID ?? null,
        matches: getApplicationMatches(snapshot).map(item => ({
            declarationId: item.declarationId ?? null,
            property: item.property ?? null,
            selector: clipText(item.selector),
            applicationCount: item.applicationCount ?? item.applications?.length ?? 0,
            applications: summarizeApplications(item.applications)
        })),
        events: (snapshot?.events || []).slice(-12).map(summarizeLifecycleEvent)
    });
    let summarizeOutput = output => output ? {
        sheetCount: output.sheets.length,
        firstMediaText: output.firstMediaText,
        secondMediaText: output.secondMediaText,
        firstCssText: clipText(output.firstCssText),
        secondCssText: clipText(output.secondCssText),
        targetColor: output.targetColor,
        firstAndSecondShareSheet: output.firstSheet === output.secondSheet
    } : null;
    let waitForMutationBatch = async batchId => {
        let deadline = Date.now() + 3000;
        while(Date.now() <= deadline) {
            let snapshot = await requestContentSnapshot(true);
            let events = (snapshot?.events || []).filter(item => item.batchId === batchId);
            let failed = events.find(item =>
                item.stage === "cssom-local-mutation-batch-processing-failed"
            ) || null;
            let completed = events.find(item =>
                item.stage === "cssom-local-mutation-batch-processing-completed"
            ) || null;
            let ready = events.find(item =>
                item.stage === "cssom-local-mutation-batch-processing-ready"
            ) || null;
            if(failed || completed) return { snapshot, events, failed, completed, ready };
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let expectedInitialFirstMediaText = "screen";
    let expectedFirstMediaText = "print";
    let firstImportRuleIndex = null;
    let secondImportRuleIndex = null;
    let sourceRuleIdentityBefore = null;
    let sourceSheetRuleCount = null;
    let initialOutput = null;
    let initialApplicationSnapshot = null;
    let initialApplicationMatches = null;
    let initialColorApplication = null;
    let activationStart = 0;
    let stage2Batch = null;
    let finalOutput = null;
    let finalApplicationSnapshot = null;
    let finalColorApplication = null;
    let mutationEntry = null;
    let targetDeclarationRef = null;
    let targetApplicationIDs = [];
    try {
        report.stage = "build-handshake";
        if(!document.head || !document.body) throw new Error("Document head or body is unavailable.");
        let requestId = "CO383-BUILD-" + suffix;
        let mainResponse = null;
        let contentResponse = null;
        let mainHandler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) mainResponse = payload;
            } catch(error) {}
        };
        let contentHandler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) contentResponse = payload;
            } catch(error) {}
        };
        window.addEventListener("ldm-main-build-id-response-v1-event", mainHandler);
        window.addEventListener("ldm-content-build-id-response-v1-event", contentHandler);
        window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event", {
            detail: requestId, bubbles: false, composed: false
        }));
        window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
            detail: requestId, bubbles: false, composed: false
        }));
        let handshake = await waitUntil(() => mainResponse && contentResponse, 1000);
        window.removeEventListener("ldm-main-build-id-response-v1-event", mainHandler);
        window.removeEventListener("ldm-content-build-id-response-v1-event", contentHandler);
        report.build = {
            main: mainResponse?.buildId || "(no response)",
            content: contentResponse?.buildId || "(no response)"
        };
        report.checks.buildIdsMatch = !!handshake &&
            report.build.main === report.expectedBuild.main &&
            report.build.content === report.expectedBuild.content;
        if(!report.checks.buildIdsMatch) {
            report.error = "Build ID mismatch";
            alert(
                "[LDM CO383 Shared Application Media Match Boundary] Build ID mismatch.\n" +
                "Expected Content: " + report.expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + report.expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main + "\n" +
                "Load Content CO379 and MAIN MA24, refresh the page, then run the probe again."
            );
            return finish();
        }

        report.stage = "fixture-support";
        let styleText =
            '@import url("https://raw.githubusercontent.com/Mr-holysheep/public/3af335fb52cc4baf3bd73bc852af795d8e5fab68/tmp/CO377_Shared_Application_Import_Fixture.css") screen;\n' +
            '@import url("https://raw.githubusercontent.com/Mr-holysheep/public/3af335fb52cc4baf3bd73bc852af795d8e5fab68/tmp/CO377_Shared_Application_Import_Fixture.css") print;';
        styleElement.id = "ldm-co377-shared-application-" + suffix;
        styleElement.textContent = styleText;
        targetElement.className = targetSelector.slice(1);
        targetElement.textContent = "Shared Application target";
        targetElement.style.cssText = "display:block; position:fixed; left:-10000px; top:0;";
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
        dirtyBatchListenerInstalled = true;
        window.addEventListener("ldm-sheet-activation-v1-event", activationListener);
        activationListenerInstalled = true;
        document.head.append(styleElement);
        document.body.append(targetElement);
        sourceSheet = styleElement.sheet;
        if(!sourceSheet || sourceSheet.cssRules.length !== 2 ||
            sourceSheet.cssRules[0]?.type !== 3 ||
            sourceSheet.cssRules[1]?.type !== 3) {
            throw new Error("The fixture did not create exactly two CSSImportRule entries.");
        }
        firstImport = sourceSheet.cssRules[0];
        secondImport = sourceSheet.cssRules[1];
        firstImportRuleIndex = 0;
        secondImportRuleIndex = 1;
        firstMediaList = firstImport.media;
        sourceRuleIdentityBefore = firstImport;
        sourceSheetRuleCount = sourceSheet.cssRules.length;
        state.sourceSheet = sourceSheet;
        state.firstImport = firstImport;
        state.secondImport = secondImport;
        state.targetSelector = targetSelector;
        report.stage = "initial-output";
        let initialStable = await waitUntilStable(getOutputSnapshot, 3000, 250);
        if(!initialStable) throw new Error("The two imported Application Output MediaRules did not appear and stabilize.");
        initialOutput = initialStable;
        sourceSheetID = null;
        initialApplicationSnapshot = await requestContentSnapshot(true);
        if(initialApplicationSnapshot?.available !== true ||
            initialApplicationSnapshot.buildId !== report.expectedBuild.content ||
            !Number.isSafeInteger(initialApplicationSnapshot.applicationSnapshot?.sheetID)) {
            throw new Error("Content Application snapshot diagnostic did not resolve the CO383 source Sheet.");
        }
        sourceSheetID = initialApplicationSnapshot.applicationSnapshot.sheetID;
        initialApplicationMatches = getApplicationMatches(initialApplicationSnapshot);
        initialColorApplication = findColorApplication(initialApplicationSnapshot);
        if(!initialColorApplication) throw new Error("The imported target Color Declaration was not found.");
        let applications = initialColorApplication.applications || [];
        targetDeclarationRef = sourceSheetID + ":" + initialColorApplication.declarationId;
        targetApplicationIDs = applications.map(application => application.applicationId);
        report.initial = {
            sourceSheetID,
            sourceHref: firstImport.href,
            firstImportMediaText: firstMediaList.mediaText.trim(),
            secondImportMediaText: secondImport.media.mediaText.trim(),
            outputMediaTexts: [initialOutput.firstMediaText, initialOutput.secondMediaText],
            outputSheetCount: initialOutput.sheets.length,
            outputSheetIdentityShared: initialOutput.firstSheet === initialOutput.secondSheet,
            declarationId: initialColorApplication.declarationId,
            property: initialColorApplication.property,
            selector: initialColorApplication.selector,
            applicationCount: initialColorApplication.applicationCount,
            applications: summarizeApplications(applications)
        };
        report.checks = {
            buildIdsMatch: report.checks.buildIdsMatch === true,
            fixtureHasTwoImportRules: sourceSheetRuleCount === 2,
            importMediaGetterWrapped:
                typeof Object.getOwnPropertyDescriptor(CSSImportRule.prototype, "media")?.get === "function" &&
                Object.getOwnPropertyDescriptor(CSSImportRule.prototype, "media").get
                    .toString().includes("mediaListOwnerByObject"),
            sourceImportIdentitiesCaptured: firstImport === sourceRuleIdentityBefore &&
                firstImport === sourceSheet.cssRules[firstImportRuleIndex] &&
                secondImport === sourceSheet.cssRules[secondImportRuleIndex],
            twoOutputMediaContextsCreated:
                initialOutput.firstMediaText === expectedInitialFirstMediaText &&
                initialOutput.secondMediaText === "print",
            oneSharedDeclarationFound: initialColorApplication.applicationCount === 2,
            applicationIdsAreNonNullAndUnique:
                applications.length === 2 &&
                applications.every(application => Number.isSafeInteger(application.applicationId)) &&
                new Set(applications.map(application => application.applicationId)).size === 2,
            applicationsHaveDistinctImportSources:
                applications.length === 2 &&
                new Set(applications.map(application => application.sourceKey)).size === 2 &&
                applications.every(application => Number.isSafeInteger(application.importRuleIndex)) &&
                new Set(applications.map(application => application.importRuleIndex)).size === 2 &&
                applications.every(application => Array.isArray(application.importRulePath)),
            bothApplicationsAreParserImports:
                applications.length === 2 &&
                applications.every(application => application.sourceType === "parser-import"),
            applicationMediaPathsAreIsolated:
                applications.length === 2 &&
                applications.some(application =>
                    application.atPath.includes("@media screen, print") &&
                    application.importAtPath.includes("@media screen, print")
                ) &&
                applications.some(application =>
                    application.atPath.includes("@media print") &&
                    application.importAtPath.includes("@media print")
                ),
            applicationsMatchImportRuleLocations:
                applications.length === 2 &&
                applications.some(application =>
                    application.importRuleIndex === firstImportRuleIndex &&
                    application.atPath.includes("@media screen, print")
                ) &&
                applications.some(application =>
                    application.importRuleIndex === secondImportRuleIndex &&
                    application.atPath.includes("@media print")
                ),
            initialOutputSheetIdentityShared:
                initialOutput.firstSheet === initialOutput.secondSheet
        };
        if(!Object.values(report.checks).every(value => value === true)) {
            throw new Error("The fixture did not create two real shared Application occurrences.");
        }

        report.stage = "application-media-mutation";
        report.mutationMethod = "CSSImportRule.media.mediaText = \"print\"";
        report.initial.expectedUpdatedMediaText = expectedFirstMediaText;
        report.initial.mediaTextSetterAvailable = typeof Object.getOwnPropertyDescriptor(MediaList.prototype, "mediaText")?.set === "function";
        if(!report.initial.mediaTextSetterAvailable) throw new Error("MediaList.mediaText setter is unavailable.");
        activationStart = activationEventCount;
        let dirtyBatchStartIndex = dirtyBatches.length;
        firstMediaList.mediaText = "print";
        let mediaBatch = await waitUntil(() => {
            let payload = dirtyBatches.slice(dirtyBatchStartIndex).find(item =>
                (item.entries || []).some(entry =>
                    entry.ruleMutations?.some(mutation =>
                        mutation.kind === "metadata" && mutation.field === "mediaText"
                    )
                )
            );
            if(!payload) return null;
            let entry = payload.entries.find(item =>
                item.ruleMutations?.some(mutation =>
                    mutation.kind === "metadata" && mutation.field === "mediaText"
                )
            );
            let mutation = entry?.ruleMutations?.find(item =>
                item.kind === "metadata" && item.field === "mediaText"
            );
            return { payload, entry, mutation };
        }, 3000);
        if(!mediaBatch) throw new Error("The shared Application Import mutation did not produce a MAIN metadata Dirty Batch.");
        mutationEntry = mediaBatch.entry;
        if(mutationEntry.sheetID !== sourceSheetID ||
            mutationEntry.ruleMutations.filter(item =>
                item.kind === "metadata" && item.field === "mediaText"
            ).length !== 1) {
            throw new Error("The Import metadata Dirty Batch did not identify exactly the target Source Sheet/Rule.");
        }
        stage2Batch = await waitForMutationBatch(mediaBatch.payload.batchId);
        if(!stage2Batch) throw new Error("Content did not complete the shared Application mutation batch.");
        finalApplicationSnapshot = stage2Batch.snapshot;
        finalColorApplication = findColorApplication(finalApplicationSnapshot);
        let finalApplications = finalColorApplication?.applications || [];
        finalOutput = await waitUntilStable(() => {
            let snapshot = getOutputSnapshot();
            return snapshot &&
                snapshot.firstMediaText === expectedFirstMediaText &&
                snapshot.secondMediaText === "print"
                ? snapshot
                : null;
        }, 3000, 200);
        report.stage2 = {
            batchId: mediaBatch.payload.batchId,
            mutation: {
                kind: mediaBatch.mutation.kind,
                field: mediaBatch.mutation.field,
                ruleID: mediaBatch.mutation.ruleID ?? null,
                previousValue: clipText(mediaBatch.mutation.previousValue),
                nextValue: clipText(mediaBatch.mutation.nextValue)
            },
            dirtyBatchEntry: {
                sheetID: mutationEntry.sheetID,
                structureChanged: mutationEntry.structureChanged,
                fullReplacement: mutationEntry.fullReplacement,
                ruleMutations: mutationEntry.ruleMutations
            },
            lifecycleEvents: stage2Batch.events.map(summarizeLifecycleEvent),
            failed: stage2Batch.failed ? summarizeLifecycleEvent(stage2Batch.failed) : null,
            completed: stage2Batch.completed ? {
                ok: stage2Batch.completed.ok === true
            } : null,
            finalApplicationCount: finalColorApplication?.applicationCount ?? null,
            finalApplications: summarizeApplications(finalApplications),
            output: finalOutput ? {
                firstMediaText: finalOutput.firstMediaText,
                secondMediaText: finalOutput.secondMediaText
            } : null,
            activationEventCountDelta: activationEventCount - activationStart,
            documentOutputSyncDiagnostics: summarizeSyncDiagnostics(
                stage2Batch.completed?.documentOutputSyncDiagnostics
            )
        };
        let finalApplicationById = new Map(finalApplications.map(application => [
            application.applicationId,
            application
        ]));
        let firstInitialApplication = applications.find(application =>
            application.atPath.includes("@media screen, print")
        ) || null;
        let secondInitialApplication = applications.find(application =>
            application.atPath.includes("@media print")
        ) || null;
        let firstFinalApplication = firstInitialApplication
            ? finalApplicationById.get(firstInitialApplication.applicationId) || null
            : null;
        let secondFinalApplication = secondInitialApplication
            ? finalApplicationById.get(secondInitialApplication.applicationId) || null
            : null;
        let syncDiagnostic = stage2Batch.completed?.documentOutputSyncDiagnostics?.find(item =>
            item.sheetID === sourceSheetID
        ) || null;
        report.checks = {
            ...report.checks,
            dirtyBatchObserved: true,
            dirtyBatchNotStructural: mutationEntry.structureChanged === false,
            dirtyBatchNotFullReplacement: mutationEntry.fullReplacement === false,
            onlyTargetImportRuleMutated:
                mutationEntry.ruleMutations.filter(item =>
                    item.kind === "metadata" && item.field === "mediaText"
                ).length === 1 &&
                mutationEntry.ruleMutations.find(item =>
                    item.kind === "metadata" && item.field === "mediaText"
                )?.ruleID === mediaBatch.mutation.ruleID,
            sourceFirstImportConditionUpdated:
                firstMediaList.mediaText.trim() === expectedFirstMediaText,
            sourceSecondImportConditionUnchanged:
                secondImport.media.mediaText.trim() === "print",
            batchCompleted: stage2Batch.completed?.ok === true,
            batchDidNotFail: !stage2Batch.failed,
            finalApplicationIdsPreserved:
                finalApplications.length === 2 &&
                targetApplicationIDs.every(id => finalApplicationById.has(id)),
            firstApplicationPathUpdated:
                !!firstFinalApplication &&
                firstFinalApplication.atPath.includes("@media " + expectedFirstMediaText),
            secondApplicationPathUnchanged:
                !!secondFinalApplication &&
                secondFinalApplication.atPath.includes("@media print"),
            firstOutputMediaConditionUpdated:
                !!finalOutput && finalOutput.firstMediaText === expectedFirstMediaText,
            secondOutputMediaConditionUnchanged:
                !!finalOutput && finalOutput.secondMediaText === "print",
            firstOutputMediaRuleIdentityPreserved:
                !!finalOutput && finalOutput.firstMedia === initialOutput.firstMedia,
            secondOutputMediaRuleIdentityPreserved:
                !!finalOutput && finalOutput.secondMedia === initialOutput.secondMedia,
            firstOutputChildRuleIdentityPreserved:
                !!finalOutput && finalOutput.firstRule === initialOutput.firstRule,
            secondOutputChildRuleIdentityPreserved:
                !!finalOutput && finalOutput.secondRule === initialOutput.secondRule,
            outputSheetIdentityPreserved:
                !!finalOutput &&
                finalOutput.firstSheet === initialOutput.firstSheet &&
                finalOutput.secondSheet === initialOutput.secondSheet,
            childCssTextPreserved:
                !!finalOutput &&
                finalOutput.firstCssText === initialOutput.firstCssText &&
                finalOutput.secondCssText === initialOutput.secondCssText,
            computedColorChanged:
                !!finalOutput && finalOutput.targetColor !== initialOutput.targetColor,
            noActivationFallback: activationEventCount === activationStart,
            stableAliasMappingDependencySync:
                syncDiagnostic?.stableAliasMappingDependencySync === true,
            documentRuleLevelSyncSupported:
                syncDiagnostic?.incrementalResult?.supported === true &&
                syncDiagnostic?.incrementalResult?.ok === true &&
                syncDiagnostic?.finalResult?.ok === true &&
                syncDiagnostic?.finalResult?.queuedRebuild === false
        };
        if(!Object.values(report.checks).every(value => value === true)) {
            throw new Error("Shared Application media match-boundary checks did not all pass.");
        }
        report.stage = "completed";
        report.pass = true;
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2600) : null
        };
        report.failureSnapshot = {
            sourceSheetID,
            sourceSheetRuleCount,
            firstImportMediaText: firstMediaList?.mediaText?.trim() || null,
            secondImportMediaText: secondImport?.media?.mediaText?.trim() || null,
            output: summarizeOutput(getOutputSnapshot()),
            initialApplicationSnapshot: summarizeSnapshot(initialApplicationSnapshot),
            finalApplicationSnapshot: summarizeSnapshot(finalApplicationSnapshot),
            dirtyBatchCount: dirtyBatches.length,
            activationEventCount,
            lifecycleEvents: (stage2Batch?.events || []).map(summarizeLifecycleEvent)
        };
    }
    state.report = report;
    return finish();
})();