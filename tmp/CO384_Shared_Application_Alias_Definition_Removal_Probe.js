// Run in the DevTools Main World Console with Content CO379 and MAIN MA24.
(async () => {
    let waitUntil = async (callback, timeout = 3000, interval = 35) => {
        let deadline = Date.now() + Math.min(Math.max(timeout, 0), 3000);
        while(Date.now() <= deadline) {
            let value = callback();
            if(value) return value;
            await new Promise(resolve => setTimeout(resolve, interval));
        }
        return null;
    };
    let waitUntilStable = async (callback, timeout = 3000, quietMs = 250) => {
        let deadline = Date.now() + Math.min(Math.max(timeout, 0), 3000);
        let previous = null;
        let stableSince = 0;
        while(Date.now() <= deadline) {
            let current = callback();
            if(!current) {
                previous = null;
                stableSince = 0;
            } else if(previous &&
                current.targetRuleCount === previous.targetRuleCount &&
                current.firstSheet === previous.firstSheet &&
                current.secondSheet === previous.secondSheet &&
                current.firstMedia === previous.firstMedia &&
                current.secondMedia === previous.secondMedia &&
                current.firstRule === previous.firstRule &&
                current.secondRule === previous.secondRule &&
                current.firstCssText === previous.firstCssText &&
                current.secondCssText === previous.secondCssText &&
                current.firstColorValue === previous.firstColorValue &&
                current.secondColorValue === previous.secondColorValue &&
                current.targetColor === previous.targetColor) {
                if(Date.now() - stableSince >= quietMs) return current;
            } else {
                previous = current;
                stableSince = Date.now();
            }
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let suffix = Date.now().toString(36);
    let targetSelector = ".ldm-co384-shared-application-alias-target";
    let variableName = "--ldm-co384-shared-application-color";
    let initialVariableValue = "rgb(36, 74, 112)";
        let report = {
        test: "CO384 Shared Application Alias Definition Removal",
        expectedBuild: {
            content: "LDM-CONTENT-20261224-CO379",
            main: "LDM-MAIN-20261224-MA24"
        },
        build: { content: null, main: null },
        stage: "build-handshake",
        pass: false,
        checks: {},
        error: null
    };
    let styleElement = document.createElement("style");
    let targetElement = document.createElement("div");
    let sourceSheet = null;
    let sourceSheetID = null;
    let variableRule = null;
    let firstImport = null;
    let secondImport = null;
    let firstOutput = null;
    let secondOutput = null;
    let dirtyBatches = [];
    let activationEventCount = 0;
    let diagnosticSequence = 0;
    let listenersInstalled = false;
    let clip = value => typeof value === "string" ? value.slice(0, 180) : null;
    let cleanup = () => {
        if(listenersInstalled) {
            window.removeEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
            window.removeEventListener("ldm-sheet-activation-v1-event", activationListener);
            listenersInstalled = false;
        }
        styleElement.remove();
        targetElement.remove();
    };
    let prior = globalThis.__LDM_CO384_SHARED_APPLICATION_ALIAS_REMOVAL_PROBE__;
    if(typeof prior?.cleanup === "function") prior.cleanup();
    globalThis.__LDM_CO384_SHARED_APPLICATION_ALIAS_REMOVAL_PROBE__ = { report, cleanup };
    let finish = () => {
        report.finishedAt = Date.now();
        cleanup();
        console.log("[LDM CO384 SHARED APPLICATION ALIAS REMOVAL]", report);
        console.log(report.pass
            ? "[LDM CO384 SHARED APPLICATION ALIAS REMOVAL] ALL PASS"
            : "[LDM CO384 SHARED APPLICATION ALIAS REMOVAL] HAS FAILURES");
        return report;
    };
    let dirtyBatchListener = event => {
        if(event.target !== window || event.bubbles || event.composed ||
            typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload?.channel !== "ldm-sheet-dirty-v1" ||
                payload.type !== "sheet-dirty-batch") return;
            for(let entry of payload.entries || []) {
                if(!Array.isArray(entry.ruleMutations) || !entry.ruleMutations.length) continue;
                dirtyBatches.push({
                    batchId: payload.batchId,
                    sheetID: entry.sheetID ?? null,
                    structureChanged: entry.structureChanged,
                    fullReplacement: entry.fullReplacement,
                    ruleMutations: entry.ruleMutations.slice(0, 8).map(mutation => ({
                        kind: mutation.kind ?? null,
                        field: mutation.field ?? null,
                        ruleID: mutation.ruleID ?? null,
                        propertyName: mutation.propertyName ?? mutation.property ?? mutation.name ?? null,
                        previousValue: clip(mutation.previousValue ?? mutation.oldValue),
                        nextValue: clip(mutation.nextValue ?? mutation.value)
                    }))
                });
            }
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
        try { candidates.push(...Array.from(document.styleSheets || [])); } catch(error) {}
        try { candidates.push(...Array.from(document.adoptedStyleSheets || [])); } catch(error) {}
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
    let collectRules = (rules, ancestors = [], output = []) => {
        for(let rule of Array.from(rules || [])) {
            output.push({ rule, ancestors });
            let nested = null;
            try { nested = rule.cssRules || null; } catch(error) {}
            if(nested?.length) collectRules(nested, [...ancestors, rule], output);
        }
        return output;
    };
    let getOutputSnapshot = () => {
        let matches = [];
        let sheets = getOutputSheets();
        for(let sheet of sheets) {
            let records = [];
            try { records = collectRules(sheet.cssRules || []); } catch(error) {}
            for(let record of records) {
                if(record.rule?.selectorText !== targetSelector) continue;
                let mediaAncestors = record.ancestors.filter(rule =>
                    rule?.constructor?.name === "CSSMediaRule"
                );
                if(mediaAncestors.length !== 1) continue;
                let mediaRule = mediaAncestors[0];
                matches.push({
                    sheet,
                    mediaRule,
                    childRule: record.rule,
                    mediaText: mediaRule.media?.mediaText?.trim() || mediaRule.conditionText || "",
                    childCssText: record.rule.cssText,
                    colorValue: record.rule.style?.getPropertyValue("color") || ""
                });
            }
        }
        let first = matches.filter(item => item.mediaText === "screen");
        let second = matches.filter(item => item.mediaText === "print");
        return {
            sheets,
            targetRuleCount: matches.length,
            firstSheet: first[0]?.sheet || null,
            secondSheet: second[0]?.sheet || null,
            firstMedia: first[0]?.mediaRule || null,
            secondMedia: second[0]?.mediaRule || null,
            firstRule: first[0]?.childRule || null,
            secondRule: second[0]?.childRule || null,
            firstMediaText: first[0]?.mediaText || null,
            secondMediaText: second[0]?.mediaText || null,
            firstCssText: first[0]?.childCssText || null,
            secondCssText: second[0]?.childCssText || null,
            firstColorValue: first[0]?.colorValue || "",
            secondColorValue: second[0]?.colorValue || "",
            targetColor: getComputedStyle(targetElement).color
        };
    };
    let requestContentSnapshot = async () => {
        let requestId = "CO384-ALIAS-REMOVE-DIAG-" + (++diagnosticSequence) + "-" + suffix;
        let response = null;
        let handler = event => {
            if(event.target !== window || typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                if(payload.requestId === requestId) response = payload;
            } catch(error) {}
        };
        window.addEventListener("ldm-content-lifecycle-diagnostic-response-v1-event", handler);
        window.dispatchEvent(new CustomEvent("ldm-content-lifecycle-diagnostic-query-v1-event", {
            detail: JSON.stringify({
                requestId,
                applicationSnapshot: true,
                sheetID: sourceSheetID,
                ownerNodeId: styleElement.id,
                targetSelector,
                targetProperties: ["color"]
            }),
            bubbles: false,
            composed: false
        }));
        let result = await waitUntil(() => response, 500, 25);
        window.removeEventListener("ldm-content-lifecycle-diagnostic-response-v1-event", handler);
        return result;
    };
    let getApplicationMatches = snapshot => snapshot?.applicationSnapshot?.matches || [];
    let findColorApplication = snapshot =>
        getApplicationMatches(snapshot).find(item => item.property === "color") || null;
    let summarizeApplications = applications => (applications || []).map(application => ({
        applicationId: application.applicationId ?? null,
        sourceType: application.sourceType ?? null,
        sourceKey: clip(application.sourceKey),
        importRuleIndex: application.importRuleIndex ?? null,
        atPath: Array.isArray(application.atPath) ? application.atPath.slice(0, 8) : null,
        positionKey: clip(application.positionKey)
    }));
    let summarizeEvent = event => ({
        stage: event?.stage || null,
        batchId: event?.batchId || null,
        ok: typeof event?.ok === "boolean" ? event.ok : null,
        reason: clip(event?.reason || event?.error || event?.message)
    });
    let summarizeSync = diagnostics => (diagnostics || [])
        .filter(item => item && typeof item === "object")
        .map(item => ({
        sheetID: item.sheetID ?? null,
        stableAliasMappingDependencySync: item.stableAliasMappingDependencySync === true,
        incrementalResult: item.incrementalResult ? {
            supported: item.incrementalResult.supported === true,
            ok: item.incrementalResult.ok === true,
            queuedRebuild: item.incrementalResult.queuedRebuild === true,
            targetCount: item.incrementalResult.targetCount ?? null,
            updatedRuleCount: item.incrementalResult.updatedRuleCount ?? null,
            insertedRuleCount: item.incrementalResult.insertedRuleCount ?? null,
            removedRuleCount: item.incrementalResult.removedRuleCount ?? null,
            error: clip(item.incrementalResult.error)
        } : null,
        finalResult: item.finalResult ? {
            ok: item.finalResult.ok === true,
            queuedRebuild: item.finalResult.queuedRebuild === true,
            error: clip(item.finalResult.error)
        } : null
    }));
    let summarizeAliasSync = diagnostics => (diagnostics || [])
        .filter(item => item && typeof item === "object")
        .map(item => ({
            sheetID: item.sheetID ?? null,
            directTargetCount: item.directTargetCount ?? null,
            modified: item.modified ?? null,
            added: item.added ?? null,
            removed: item.removed ?? null,
            sheetRebuiltAfterUnsupportedSync: item.sheetRebuiltAfterUnsupportedSync === true,
            result: item.result ? {
                ok: item.result.ok === true,
                supported: item.result.supported === true,
                reason: clip(item.result.reason),
                targetCount: item.result.targetCount ?? null,
                updatedRuleCount: item.result.updatedRuleCount ?? null,
                insertedRuleCount: item.result.insertedRuleCount ?? null,
                removedRuleCount: item.result.removedRuleCount ?? null
            } : null
        }));
    let waitForBatch = async batchId => {
        let deadline = Date.now() + 3000;
        while(Date.now() <= deadline) {
            let snapshot = await requestContentSnapshot();
            let events = (snapshot?.events || []).filter(item => item.batchId === batchId);
            let failed = events.find(item =>
                item.stage === "cssom-local-mutation-batch-processing-failed"
            ) || null;
            let completed = events.find(item =>
                item.stage === "cssom-local-mutation-batch-processing-completed"
            ) || null;
            if(failed || completed) return { snapshot, events, failed, completed };
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    try {
        if(!document.head || !document.body) throw new Error("Document head or body is unavailable.");
        let requestId = "CO384-BUILD-" + suffix;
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
                "[LDM CO379 Shared Application Alias] Build ID mismatch.\n" +
                "Expected Content: " + report.expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + report.expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main + "\n" +
                "Load Content CO379 and MAIN MA24, refresh the page, then run the probe again."
            );
            return finish();
        }

        report.stage = "fixture-setup";
        styleElement.id = "ldm-co384-shared-application-" + suffix;
        styleElement.textContent =
            '@import url("https://raw.githubusercontent.com/Mr-holysheep/public/c8393c83019d764bfc37f89712675c3aeebbcf4b/tmp/CO384_Shared_Application_Alias_Definition_Removal_Fixture.css") screen;\n' +
            '@import url("https://raw.githubusercontent.com/Mr-holysheep/public/c8393c83019d764bfc37f89712675c3aeebbcf4b/tmp/CO384_Shared_Application_Alias_Definition_Removal_Fixture.css") print;\n' +
            ':root { --ldm-co384-shared-application-color: rgb(36, 74, 112); }';
        targetElement.className = targetSelector.slice(1);
        targetElement.textContent = "CO384 Shared Application Alias target";
        targetElement.style.cssText = "display:block; position:fixed; left:-10000px; top:0;";
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
        window.addEventListener("ldm-sheet-activation-v1-event", activationListener);
        listenersInstalled = true;
        document.head.append(styleElement);
        document.body.append(targetElement);
        sourceSheet = styleElement.sheet;
        if(!sourceSheet || sourceSheet.cssRules.length !== 3 ||
            sourceSheet.cssRules[0]?.type !== 3 ||
            sourceSheet.cssRules[1]?.type !== 3 ||
            sourceSheet.cssRules[2]?.type !== 1 ||
            sourceSheet.cssRules[2]?.selectorText !== ":root") {
            throw new Error("Fixture did not create two ImportRules followed by the root variable rule.");
        }
        firstImport = sourceSheet.cssRules[0];
        secondImport = sourceSheet.cssRules[1];
        variableRule = sourceSheet.cssRules[2];
        report.stage = "initial-output";
        let initialOutput = await waitUntilStable(() => {
            let snapshot = getOutputSnapshot();
            return snapshot.targetRuleCount === 2 &&
                snapshot.firstMediaText === "screen" &&
                snapshot.secondMediaText === "print"
                ? snapshot
                : null;
        }, 3000, 250);
        if(!initialOutput) throw new Error("The two shared Application Output rules did not appear and stabilize.");
        let initialSnapshot = await requestContentSnapshot();
        if(initialSnapshot?.available !== true ||
            initialSnapshot.buildId !== report.expectedBuild.content ||
            !Number.isSafeInteger(initialSnapshot.applicationSnapshot?.sheetID)) {
            throw new Error("Content Application snapshot diagnostic did not resolve the fixture Source Sheet.");
        }
        sourceSheetID = initialSnapshot.applicationSnapshot.sheetID;
        let initialColorApplication = findColorApplication(initialSnapshot);
        if(!initialColorApplication) throw new Error("The shared target Color Declaration was not found.");
        let applications = initialColorApplication.applications || [];
        let applicationIDs = applications.map(application => application.applicationId);
        let firstApplication = applications.find(application => application.atPath?.includes("@media screen"));
        let secondApplication = applications.find(application => application.atPath?.includes("@media print"));
        report.initial = {
            sourceSheetID,
            sourceRuleCount: sourceSheet.cssRules.length,
            variableName,
            variableValue: variableRule.style.getPropertyValue(variableName).trim(),
            declarationId: initialColorApplication.declarationId,
            applicationCount: initialColorApplication.applicationCount,
            applications: summarizeApplications(applications),
            output: {
                firstMediaText: initialOutput.firstMediaText,
                secondMediaText: initialOutput.secondMediaText,
                firstColorValue: clip(initialOutput.firstColorValue),
                secondColorValue: clip(initialOutput.secondColorValue),
                computedColor: initialOutput.targetColor,
                outputSheetCount: initialOutput.sheets.length,
                outputSheetIdentityShared: initialOutput.firstSheet === initialOutput.secondSheet
            }
        };
        report.checks = {
            ...report.checks,
            initialAliasDefinitionPresent:
                variableRule.style.getPropertyValue(variableName).trim() === initialVariableValue,
            fixtureHasTwoImportRulesAndRootStyle: sourceSheet.cssRules.length === 3,
            oneSharedDeclarationFound: initialColorApplication.applicationCount === 2,
            applicationIdsAreNonNullAndUnique:
                applications.length === 2 &&
                applications.every(application => Number.isSafeInteger(application.applicationId)) &&
                new Set(applicationIDs).size === 2,
            bothApplicationsAreParserImports:
                applications.length === 2 &&
                applications.every(application => application.sourceType === "parser-import"),
            applicationsHaveDistinctImportSources:
                applications.length === 2 &&
                new Set(applications.map(application => application.sourceKey)).size === 2 &&
                new Set(applications.map(application => application.importRuleIndex)).size === 2,
            applicationPathsAreScreenAndPrint:
                !!firstApplication && !!secondApplication,
            initialOutputMediaContextsCreated:
                initialOutput.firstMediaText === "screen" &&
                initialOutput.secondMediaText === "print",
            initialOutputSheetIdentityShared:
                initialOutput.firstSheet === initialOutput.secondSheet
        };
        if(!Object.values(report.checks).every(value => value === true)) {
            throw new Error("Fixture did not produce the expected two shared Application occurrences.");
        }

        report.stage = "application-alias-definition-removal-mutation";
        let activationStart = activationEventCount;
        let dirtyBatchStart = dirtyBatches.length;
        variableRule.style.removeProperty(variableName);
        let dirtyBatch = await waitUntil(() => dirtyBatches.slice(dirtyBatchStart).find(item =>
            item.sheetID === sourceSheetID && item.ruleMutations.length
        ), 3000);
        if(!dirtyBatch) throw new Error("The root custom-property mutation did not produce a MAIN Dirty Batch for the fixture Sheet.");
        let batchResult = await waitForBatch(dirtyBatch.batchId);
        if(!batchResult) throw new Error("Content did not complete the shared Application alias mutation batch.");
        let finalSnapshot = batchResult.snapshot;
        let finalColorApplication = findColorApplication(finalSnapshot);
        let finalApplications = finalColorApplication?.applications || [];
        let finalOutput = await waitUntilStable(getOutputSnapshot, 3000, 200);
        let aliasRefresh = batchResult.completed?.aliasRefresh || null;
        let aliasSyncDiagnostic = aliasRefresh?.syncDiagnostics?.find(item =>
            item && item.sheetID === sourceSheetID
        ) || null;
        let directSyncDiagnostic = batchResult.completed?.documentOutputSyncDiagnostics?.find(item =>
            item && item.sheetID === sourceSheetID
        ) || null;
        let finalById = new Map(finalApplications.map(application => [
            application.applicationId,
            application
        ]));
        report.stage2 = {
            batchId: dirtyBatch.batchId,
            dirtyBatchEntry: {
                sheetID: dirtyBatch.sheetID,
                structureChanged: dirtyBatch.structureChanged,
                fullReplacement: dirtyBatch.fullReplacement,
                ruleMutations: dirtyBatch.ruleMutations
            },
            lifecycleEvents: batchResult.events.map(summarizeEvent),
            failed: batchResult.failed ? summarizeEvent(batchResult.failed) : null,
            completed: batchResult.completed ? { ok: batchResult.completed.ok === true } : null,
            variableValue: variableRule.style.getPropertyValue(variableName).trim(),
            finalApplications: summarizeApplications(finalApplications),
            output: finalOutput ? {
                targetRuleCount: finalOutput.targetRuleCount,
                firstMediaText: finalOutput.firstMediaText,
                secondMediaText: finalOutput.secondMediaText,
                firstColorValue: clip(finalOutput.firstColorValue),
                secondColorValue: clip(finalOutput.secondColorValue),
                computedColor: finalOutput.targetColor,
                firstCssText: clip(finalOutput.firstCssText),
                secondCssText: clip(finalOutput.secondCssText),
                outputSheetCount: finalOutput.sheets.length
            } : null,
            activationEventCountDelta: activationEventCount - activationStart,
            aliasRefresh: aliasRefresh ? {
                ok: aliasRefresh.ok === true,
                skipped: aliasRefresh.skipped === true,
                handledSheetIDs: aliasRefresh.handledSheetIDs || [],
                rebuiltSheetIDs: aliasRefresh.rebuiltSheetIDs || [],
                failedSheetIDs: aliasRefresh.failedSheetIDs || [],
                targetCount: aliasRefresh.targetCount ?? null,
                updatedRuleCount: aliasRefresh.updatedRuleCount ?? null,
                failures: (aliasRefresh.failures || []).slice(0, 4)
            } : null,
            aliasSyncDiagnostics: summarizeAliasSync(aliasRefresh?.syncDiagnostics),
            documentOutputSyncDiagnostics: summarizeSync(
                directSyncDiagnostic ? [directSyncDiagnostic] : []
            )
        };
        report.checks = {
            ...report.checks,
            dirtyBatchObserved: true,
            dirtyBatchHasOneDeclarationStyleMutation:
                dirtyBatch.ruleMutations.length === 1 &&
                dirtyBatch.ruleMutations[0].kind === "declaration" &&
                dirtyBatch.ruleMutations[0].field === "style",
            dirtyBatchNotStructural: dirtyBatch.structureChanged === false,
            dirtyBatchNotFullReplacement: dirtyBatch.fullReplacement === false,
            batchCompleted: batchResult.completed?.ok === true,
            batchDidNotFail: !batchResult.failed,
            sourceAliasDefinitionRemoved:
                variableRule.style.getPropertyValue(variableName).trim() === "",
            sourceImportConditionsUnchanged:
                firstImport.media.mediaText.trim() === "screen" &&
                secondImport.media.mediaText.trim() === "print",
            finalApplicationIdsPreserved:
                finalApplications.length === 2 &&
                applicationIDs.every(id => finalById.has(id)),
            firstApplicationPathUnchanged:
                finalApplications.some(application =>
                    application.applicationId === firstApplication.applicationId &&
                    application.atPath.includes("@media screen")
                ),
            secondApplicationPathUnchanged:
                finalApplications.some(application =>
                    application.applicationId === secondApplication.applicationId &&
                    application.atPath.includes("@media print")
                ),
            bothSharedApplicationUseOutputsPreserved:
                !!finalOutput && finalOutput.targetRuleCount === 2 &&
                finalOutput.firstMediaText === "screen" &&
                finalOutput.secondMediaText === "print" &&
                finalOutput.firstRule === initialOutput.firstRule &&
                finalOutput.secondRule === initialOutput.secondRule &&
                finalOutput.firstCssText === initialOutput.firstCssText &&
                finalOutput.secondCssText === initialOutput.secondCssText &&
                finalOutput.firstColorValue === initialOutput.firstColorValue &&
                finalOutput.secondColorValue === initialOutput.secondColorValue,
            aliasDefinitionOutputRemoved:
                aliasSyncDiagnostic?.removed === 1 &&
                aliasSyncDiagnostic?.directTargetCount === 3 &&
                aliasSyncDiagnostic?.modified === 2 &&
                aliasRefresh?.updatedRuleCount === 2 &&
                aliasRefresh?.targetCount === 3,
            outputSheetIdentityPreserved:
                !!finalOutput &&
                finalOutput.sheets.includes(initialOutput.firstSheet),
            computedColorChanged:
                !!finalOutput && finalOutput.targetColor !== initialOutput.targetColor,
            noActivationFallback: activationEventCount === activationStart,
            aliasRefreshCompletedWithoutRebuild:
                aliasRefresh?.ok === true &&
                aliasRefresh.rebuiltSheetIDs?.length === 0 &&
                aliasRefresh.failedSheetIDs?.length === 0 &&
                aliasRefresh.failures?.length === 0 &&
                aliasSyncDiagnostic?.result?.supported === true &&
                aliasSyncDiagnostic?.result?.ok === true &&
                aliasSyncDiagnostic?.sheetRebuiltAfterUnsupportedSync !== true
        };
        if(!Object.values(report.checks).every(value => value === true)) {
            throw new Error("Shared Application alias Definition Removal checks did not all pass.");
        }
        report.stage = "completed";
        report.pass = true;
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 2200) : null
        };
        report.failureSnapshot = {
            sourceSheetID,
            sourceRuleCount: sourceSheet?.cssRules?.length ?? null,
            variableValue: variableRule?.style?.getPropertyValue(variableName)?.trim() || null,
            output: getOutputSnapshot() ? {
                targetRuleCount: getOutputSnapshot().targetRuleCount,
                firstMediaText: getOutputSnapshot().firstMediaText,
                secondMediaText: getOutputSnapshot().secondMediaText,
                computedColor: getOutputSnapshot().targetColor
            } : null,
            dirtyBatchCount: dirtyBatches.length,
            activationEventCount,
            aliasRefresh: batchResult?.completed?.aliasRefresh ? {
                ok: batchResult.completed.aliasRefresh.ok === true,
                handledSheetIDs: batchResult.completed.aliasRefresh.handledSheetIDs || [],
                rebuiltSheetIDs: batchResult.completed.aliasRefresh.rebuiltSheetIDs || [],
                failedSheetIDs: batchResult.completed.aliasRefresh.failedSheetIDs || [],
                syncDiagnostics: summarizeAliasSync(batchResult.completed.aliasRefresh.syncDiagnostics),
                failures: (batchResult.completed.aliasRefresh.failures || []).slice(0, 4)
            } : null
        };
    }
    globalThis.__LDM_CO384_SHARED_APPLICATION_ALIAS_REMOVAL_PROBE__.report = report;
    return finish();
})();