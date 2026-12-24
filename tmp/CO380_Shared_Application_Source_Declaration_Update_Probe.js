// Run in the DevTools Main World Console with Content CO379 and MAIN MA24. CO380 tests a direct declaration mutation in a shared parser-import Application.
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
    let targetSelector = ".ldm-co380-shared-application-source-target";
    let initialSourceColor = "rgb(36, 74, 112)";
    let nextSourceColor = "rgb(190, 80, 40)";
    let report = {
        test: "CO380 Shared Application Source Declaration Update",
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
    let importedSheet = null;
    let secondImportedSheet = null;
    let sourceRule = null;
    let sourceRuleCssRules = [];
    let sourceRuleAccessError = null;
    let sourceColorBefore = null;
    let batchResult = null;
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
    let prior = globalThis.__LDM_CO380_SHARED_APPLICATION_SOURCE_DECLARATION_PROBE__;
    if(typeof prior?.cleanup === "function") prior.cleanup();
    globalThis.__LDM_CO380_SHARED_APPLICATION_SOURCE_DECLARATION_PROBE__ = { report, cleanup };
    let finish = () => {
        report.finishedAt = Date.now();
        cleanup();
        console.log("[LDM CO380 SHARED APPLICATION SOURCE DECLARATION]", report);
        console.log(report.pass
            ? "[LDM CO380 SHARED APPLICATION SOURCE DECLARATION] ALL PASS"
            : "[LDM CO380 SHARED APPLICATION SOURCE DECLARATION] HAS FAILURES");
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
                if(record.rule?.selectorText !== targetSelector ||
                    !record.rule.style?.getPropertyValue("color")) continue;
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
                    colorValue: record.rule.style.getPropertyValue("color")
                });
            }
        }
        let first = matches.filter(item => item.mediaText === "screen");
        let second = matches.filter(item => item.mediaText === "print");
        if(first.length !== 1 || second.length !== 1) return null;
        return {
            sheets,
            firstSheet: first[0].sheet,
            secondSheet: second[0].sheet,
            firstMedia: first[0].mediaRule,
            secondMedia: second[0].mediaRule,
            firstRule: first[0].childRule,
            secondRule: second[0].childRule,
            firstMediaText: first[0].mediaText,
            secondMediaText: second[0].mediaText,
            firstCssText: first[0].childCssText,
            secondCssText: second[0].childCssText,
            firstColorValue: first[0].colorValue,
            secondColorValue: second[0].colorValue,
            targetColor: getComputedStyle(targetElement).color
        };
    };
    let requestContentSnapshot = async () => {
        let requestId = "CO380-ALIAS-DIAG-" + (++diagnosticSequence) + "-" + suffix;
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
        let requestId = "CO380-BUILD-" + suffix;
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
                "[LDM CO380 Shared Application Source Declaration] Build ID mismatch.\n" +
                "Expected Content: " + report.expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + report.expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main + "\n" +
                "Load Content CO379 and MAIN MA24, refresh the page, then run the probe again."
            );
            return finish();
        }

        report.stage = "fixture-setup";
        styleElement.id = "ldm-co380-shared-application-" + suffix;
        styleElement.textContent =
            '@import url("https://raw.githubusercontent.com/Mr-holysheep/public/c438955029bb7324dfc695b8c05a8d9d93212961/tmp/CO380_Shared_Application_Source_Declaration_Update_Fixture.css") screen;\n' +
            '@import url("https://raw.githubusercontent.com/Mr-holysheep/public/c438955029bb7324dfc695b8c05a8d9d93212961/tmp/CO380_Shared_Application_Source_Declaration_Update_Fixture.css") print;';
        targetElement.className = targetSelector.slice(1);
        targetElement.textContent = "CO380 Shared Application Source Declaration target";
        targetElement.style.cssText = "display:block; position:fixed; left:-10000px; top:0;";
        window.addEventListener("ldm-sheet-dirty-v1-event", dirtyBatchListener);
        window.addEventListener("ldm-sheet-activation-v1-event", activationListener);
        listenersInstalled = true;
        document.head.append(styleElement);
        document.body.append(targetElement);
        sourceSheet = styleElement.sheet;
        if(!sourceSheet || sourceSheet.cssRules.length !== 2 ||
            sourceSheet.cssRules[0]?.type !== 3 ||
            sourceSheet.cssRules[1]?.type !== 3) {
            throw new Error("Fixture did not create exactly two ImportRules.");
        }
        firstImport = sourceSheet.cssRules[0];
        secondImport = sourceSheet.cssRules[1];
        report.stage = "initial-output";
        let initialOutput = await waitUntilStable(getOutputSnapshot, 3000, 250);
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
            fixtureHasTwoImportRules: sourceSheet.cssRules.length === 2,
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

        report.stage = "source-cssom-access";
        try {
            importedSheet = firstImport.styleSheet;
            secondImportedSheet = secondImport.styleSheet;
            sourceRuleCssRules = Array.from(importedSheet?.cssRules || []);
            sourceRule = sourceRuleCssRules.find(rule => rule?.selectorText === targetSelector) || null;
        } catch(error) {
            sourceRuleAccessError = String(error);
            throw new Error("Imported parser resource CSSOM is not readable: " + sourceRuleAccessError);
        }
        if(!importedSheet || !sourceRule) {
            throw new Error("The first ImportRule did not expose the target CSSStyleRule.");
        }
        sourceColorBefore = sourceRule.style.getPropertyValue("color").trim();
        report.initial.sourceRule = {
            cssRulesLength: sourceRuleCssRules.length,
            href: importedSheet.href || null,
            secondHref: secondImportedSheet?.href || null,
            importSheetsShareObject: importedSheet === secondImportedSheet,
            selectorText: sourceRule.selectorText,
            cssText: clip(sourceRule.cssText),
            colorValue: sourceColorBefore
        };
        report.checks.sourceImportedStylesheetAccessible = true;
        report.checks.sourceTargetRuleFound = true;
        if(sourceColorBefore !== initialSourceColor) {
            throw new Error("The imported source declaration did not start with the expected color.");
        }

        report.stage = "shared-application-source-declaration-update";
        let activationStart = activationEventCount;
        let dirtyBatchStart = dirtyBatches.length;
        sourceRule.style.setProperty("color", nextSourceColor);
        let dirtyBatch = await waitUntil(() => dirtyBatches.slice(dirtyBatchStart).find(item =>
            item.sheetID === sourceSheetID && item.ruleMutations.length
        ), 3000);
        if(!dirtyBatch) throw new Error("The source declaration mutation did not produce a MAIN Dirty Batch for the fixture Sheet.");
        batchResult = await waitForBatch(dirtyBatch.batchId);
        if(!batchResult) throw new Error("Content did not complete the shared Application source declaration mutation batch.");
        let finalSnapshot = batchResult.snapshot;
        let finalColorApplication = findColorApplication(finalSnapshot);
        let finalApplications = finalColorApplication?.applications || [];
        let finalOutput = await waitUntilStable(() => {
            let output = getOutputSnapshot();
            return output &&
                output.firstMediaText === "screen" &&
                output.secondMediaText === "print"
                ? output
                : null;
        }, 3000, 200);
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
            sourceColorValue: sourceRule.style.getPropertyValue("color").trim(),
            sourceRuleCssText: clip(sourceRule.cssText),
            importedSheetHref: importedSheet.href || null,
            secondImportedSheetSameObject: importedSheet === secondImportedSheet,
            finalApplications: summarizeApplications(finalApplications),
            output: finalOutput ? {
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
            dirtyBatchNotStructural: dirtyBatch.structureChanged === false,
            dirtyBatchNotFullReplacement: dirtyBatch.fullReplacement === false,
            dirtyBatchContainsDeclarationStyleMutation: dirtyBatch.ruleMutations.some(mutation =>
                mutation.kind === "declaration" && mutation.field === "style"
            ),
            batchCompleted: batchResult.completed?.ok === true,
            batchDidNotFail: !batchResult.failed,
            sourceDeclarationUpdated: sourceRule.style.getPropertyValue("color").trim() === nextSourceColor,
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
            outputMediaConditionsUnchanged:
                !!finalOutput &&
                finalOutput.firstMediaText === "screen" &&
                finalOutput.secondMediaText === "print",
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
            firstSharedApplicationOutputUpdated:
                !!finalOutput && finalOutput.firstColorValue !== initialOutput.firstColorValue,
            secondSharedApplicationOutputUpdated:
                !!finalOutput && finalOutput.secondColorValue !== initialOutput.secondColorValue,
            directRuleLevelSyncPassed:
                directSyncDiagnostic?.incrementalResult?.supported === true &&
                directSyncDiagnostic?.incrementalResult?.ok === true &&
                directSyncDiagnostic?.incrementalResult?.targetCount >= 2 &&
                directSyncDiagnostic?.incrementalResult?.updatedRuleCount >= 2 &&
                directSyncDiagnostic?.finalResult?.ok === true &&
                directSyncDiagnostic?.finalResult?.queuedRebuild !== true,
            computedColorChanged:
                !!finalOutput && finalOutput.targetColor !== initialOutput.targetColor,
            noActivationFallback: activationEventCount === activationStart
        };
        if(!Object.values(report.checks).every(value => value === true)) {
            throw new Error("Shared Application source Declaration Update checks did not all pass.");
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
        try {
            let output = getOutputSnapshot();
            report.failureSnapshot = {
                sourceSheetID,
                sourceRuleCount: sourceSheet?.cssRules?.length ?? null,
                sourceColorValue: sourceRule?.style?.getPropertyValue("color")?.trim() || null,
                sourceRuleCssText: sourceRule ? clip(sourceRule.cssText) : null,
                sourceRuleAccessError,
                importedSheetHref: importedSheet?.href || null,
                importedSheetAccessible: !!importedSheet,
                output: output ? {
                    firstMediaText: output.firstMediaText,
                    secondMediaText: output.secondMediaText,
                    computedColor: output.targetColor
                } : null,
                dirtyBatchCount: dirtyBatches.length,
                activationEventCount,
                batchCompleted: batchResult?.completed?.ok === true,
                batchFailed: !!batchResult?.failed,
                aliasRefresh: batchResult?.completed?.aliasRefresh ? {
                    ok: batchResult.completed.aliasRefresh.ok === true,
                    handledSheetIDs: batchResult.completed.aliasRefresh.handledSheetIDs || [],
                    rebuiltSheetIDs: batchResult.completed.aliasRefresh.rebuiltSheetIDs || [],
                    failedSheetIDs: batchResult.completed.aliasRefresh.failedSheetIDs || [],
                    syncDiagnostics: summarizeAliasSync(batchResult.completed.aliasRefresh.syncDiagnostics),
                    failures: (batchResult.completed.aliasRefresh.failures || []).slice(0, 4)
                } : null
            };
        } catch(snapshotError) {
            report.failureSnapshotError = String(snapshotError);
        }
    }
    globalThis.__LDM_CO380_SHARED_APPLICATION_SOURCE_DECLARATION_PROBE__.report = report;
    return finish();
})();