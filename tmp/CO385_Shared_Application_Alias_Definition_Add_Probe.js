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
    let targetSelector = ".ldm-co385-shared-application-alias-target";
    let variableName = "--ldm-co385-shared-application-color";
    let nextVariableValue = "rgb(36, 74, 112)";
    let baseRootColor = "rgb(24, 48, 72)";
    let report = {
        test: "CO385 Shared Application Alias Definition Add",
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
    let dirtyBatches = [];
    let activationEventCount = 0;
    let diagnosticSequence = 0;
    let listenersInstalled = false;
    let batchResult = null;
    let initialFirstRule = null;
    let initialSecondRule = null;
    let initialRootRule = null;
    let initialRootSheet = null;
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
    let prior = globalThis.__LDM_CO385_SHARED_APPLICATION_ALIAS_ADD_PROBE__;
    if(typeof prior?.cleanup === "function") prior.cleanup();
    globalThis.__LDM_CO385_SHARED_APPLICATION_ALIAS_ADD_PROBE__ = { report, cleanup };
    let finish = () => {
        report.finishedAt = Date.now();
        cleanup();
        console.log("[LDM CO385 SHARED APPLICATION ALIAS ADD]", report);
        console.log(report.pass
            ? "[LDM CO385 SHARED APPLICATION ALIAS ADD] ALL PASS"
            : "[LDM CO385 SHARED APPLICATION ALIAS ADD] HAS FAILURES");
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
                    ruleMutations: entry.ruleMutations.slice(0, 4).map(mutation => ({
                        kind: mutation.kind ?? null,
                        field: mutation.field ?? null,
                        ruleID: mutation.ruleID ?? null,
                        propertyName: mutation.propertyName ?? mutation.property ?? mutation.name ?? null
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
    let getOutputSheetForSource = () => {
        if(!Number.isSafeInteger(sourceSheetID)) return null;
        let suffix = "-" + sourceSheetID.toString(36);
        return getOutputSheets().find(sheet => {
            try {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                return marker.endsWith(suffix);
            } catch(error) {
                return false;
            }
        }) || null;
    };
    let getRootOutput = () => {
        let sheet = getOutputSheetForSource();
        if(!sheet) return null;
        let records = [];
        try { records = collectRules(sheet.cssRules || []); } catch(error) {}
        let match = records.find(record =>
            record.rule?.selectorText === ":root" &&
            !!record.rule.style?.getPropertyValue("color")
        );
        let aliasOutputs = records.filter(record =>
            record.rule?.selectorText === ":root" &&
            !!record.rule.style?.getPropertyValue(variableName).trim()
        ).map(record => ({
            rule: record.rule,
            value: record.rule.style.getPropertyValue(variableName).trim()
        }));
        return match ? {
            sheet,
            rule: match.rule,
            colorValue: match.rule.style.getPropertyValue("color").trim(),
            aliasOutputs
        } : null;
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
        let requestId = "CO385-ALIAS-ADD-DIAG-" + (++diagnosticSequence) + "-" + suffix;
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
        let requestId = "CO385-BUILD-" + suffix;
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
                "[LDM CO385 Shared Application Alias Add] Build ID mismatch.\n" +
                "Expected Content: " + report.expectedBuild.content + "\n" +
                "Actual Content: " + report.build.content + "\n" +
                "Expected MAIN: " + report.expectedBuild.main + "\n" +
                "Actual MAIN: " + report.build.main + "\n" +
                "Load Content CO379 and MAIN MA24, refresh the page, then run the probe again."
            );
            return finish();
        }

        report.stage = "fixture-setup";
        styleElement.id = "ldm-co385-shared-application-" + suffix;
        styleElement.textContent =
            '@import url("https://raw.githubusercontent.com/Mr-holysheep/public/163c25fe69b410c45f2ab068ad6344b8cc6db8cf/tmp/CO385_Shared_Application_Alias_Definition_Add_Fixture.css") screen;\n' +
            '@import url("https://raw.githubusercontent.com/Mr-holysheep/public/163c25fe69b410c45f2ab068ad6344b8cc6db8cf/tmp/CO385_Shared_Application_Alias_Definition_Add_Fixture.css") print;\n' +
            ':root { color: ' + baseRootColor + '; }';
        targetElement.className = targetSelector.slice(1);
        targetElement.textContent = "CO385 Shared Application Alias target";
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
            throw new Error("Fixture did not create two ImportRules followed by the root color rule.");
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
        if(!initialOutput) throw new Error("The two shared Application use-site Output rules did not appear and stabilize.");
        let initialSnapshot = await requestContentSnapshot();
        if(initialSnapshot?.available !== true ||
            initialSnapshot.buildId !== report.expectedBuild.content ||
            !Number.isSafeInteger(initialSnapshot.applicationSnapshot?.sheetID)) {
            throw new Error("Content Application snapshot diagnostic did not resolve the fixture Source Sheet.");
        }
        sourceSheetID = initialSnapshot.applicationSnapshot.sheetID;
        let initialRootOutput = await waitUntil(() => getRootOutput(), 3000);
        if(!initialRootOutput) throw new Error("The fixture root color Output rule did not appear.");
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
                targetRuleCount: initialOutput.targetRuleCount,
                firstMediaText: initialOutput.firstMediaText,
                secondMediaText: initialOutput.secondMediaText,
                firstCssText: clip(initialOutput.firstCssText),
                secondCssText: clip(initialOutput.secondCssText),
                computedColor: initialOutput.targetColor,
                rootColorValue: initialRootOutput.colorValue,
                rootOutputSheetMarker: initialRootOutput.sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || null
            }
        };
        report.checks = {
            ...report.checks,
            initialAliasDefinitionAbsent:
                variableRule.style.getPropertyValue(variableName).trim() === "" &&
                initialRootOutput.aliasOutputs.length === 0,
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
            applicationPathsAreScreenAndPrint: !!firstApplication && !!secondApplication,
            sharedUseSiteOutputsAlreadyExist:
                initialOutput.targetRuleCount === 2 &&
                initialOutput.firstMediaText === "screen" &&
                initialOutput.secondMediaText === "print" &&
                !!initialOutput.firstRule && !!initialOutput.secondRule,
            rootOutputRuleAlreadyExists: initialRootOutput.rule.selectorText === ":root" &&
                initialRootOutput.colorValue !== ""
        };
        if(!Object.values(report.checks).every(value => value === true)) {
            throw new Error("Initial shared Application alias-definition-add fixture assertions failed.");
        }

        report.stage = "application-alias-definition-add-mutation";
        let activationStart = activationEventCount;
        let dirtyBatchStart = dirtyBatches.length;
        let initialComputedColor = initialOutput.targetColor;
        initialFirstRule = initialOutput.firstRule;
        initialSecondRule = initialOutput.secondRule;
        initialRootRule = initialRootOutput.rule;
        initialRootSheet = initialRootOutput.sheet;
        variableRule.style.setProperty(variableName, nextVariableValue);
        let dirtyBatch = await waitUntil(() => dirtyBatches.slice(dirtyBatchStart).find(item =>
            item.sheetID === sourceSheetID && item.ruleMutations.length
        ), 3000);
        if(!dirtyBatch) throw new Error("The root custom-property addition did not produce a MAIN Dirty Batch for the fixture Sheet.");
        batchResult = await waitForBatch(dirtyBatch.batchId);
        if(!batchResult) throw new Error("Content did not complete the shared Application alias-definition-add batch.");
        let finalSnapshot = batchResult.snapshot;
        let finalColorApplication = findColorApplication(finalSnapshot);
        let finalApplications = finalColorApplication?.applications || [];
        let finalOutput = await waitUntilStable(() => {
            let snapshot = getOutputSnapshot();
            return snapshot.targetRuleCount === 2 &&
                snapshot.firstMediaText === "screen" &&
                snapshot.secondMediaText === "print"
                ? snapshot
                : null;
        }, 3000, 250);
        let finalRootOutput = getRootOutput();
        let aliasRefresh = batchResult.completed?.aliasRefresh || null;
        let aliasSyncDiagnostic = aliasRefresh?.syncDiagnostics?.find(item =>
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
                outputSheetCount: finalOutput.sheets.length,
                bothApplicationsShareOutputSheet: finalOutput.firstSheet === finalOutput.secondSheet
            } : null,
            rootOutput: finalRootOutput ? {
                colorValue: finalRootOutput.colorValue,
                aliasOutputCount: finalRootOutput.aliasOutputs.length,
                aliasValues: finalRootOutput.aliasOutputs.slice(0, 2).map(item => clip(item.value)),
                rootRuleIdentityPreserved: finalRootOutput.rule === initialRootRule,
                rootSheetIdentityPreserved: finalRootOutput.sheet === initialRootSheet
            } : null,
            activationEventCountDelta: activationEventCount - activationStart,
            aliasRefresh: aliasRefresh ? {
                ok: aliasRefresh.ok === true,
                handledSheetIDs: aliasRefresh.handledSheetIDs || [],
                rebuiltSheetIDs: aliasRefresh.rebuiltSheetIDs || [],
                failedSheetIDs: aliasRefresh.failedSheetIDs || [],
                targetCount: aliasRefresh.targetCount ?? null,
                updatedRuleCount: aliasRefresh.updatedRuleCount ?? null,
                insertedRuleCount: aliasRefresh.insertedRuleCount ?? null,
                removedRuleCount: aliasRefresh.removedRuleCount ?? null,
                failures: (aliasRefresh.failures || []).slice(0, 4)
            } : null,
            aliasSyncDiagnostics: summarizeAliasSync(aliasRefresh?.syncDiagnostics)
        };
        report.checks = {
            ...report.checks,
            exactlyOneSourceDirtyBatch: dirtyBatches.slice(dirtyBatchStart)
                .filter(item => item.sheetID === sourceSheetID).length === 1,
            dirtyBatchIsDeclarationStyleMutation:
                dirtyBatch.ruleMutations.length === 1 &&
                dirtyBatch.ruleMutations[0].kind === "declaration" &&
                dirtyBatch.ruleMutations[0].field === "style",
            dirtyBatchNotStructural: dirtyBatch.structureChanged === false,
            dirtyBatchNotFullReplacement: dirtyBatch.fullReplacement === false,
            batchCompleted: batchResult.completed?.ok === true,
            batchDidNotFail: !batchResult.failed,
            sourceAliasDefinitionAdded:
                variableRule.style.getPropertyValue(variableName).trim() === nextVariableValue,
            finalApplicationIdsPreserved:
                finalApplications.length === 2 &&
                applicationIDs.every(id => finalById.has(id)),
            firstApplicationPathPreserved:
                finalApplications.some(application =>
                    application.applicationId === firstApplication.applicationId &&
                    application.atPath.includes("@media screen")
                ),
            secondApplicationPathPreserved:
                finalApplications.some(application =>
                    application.applicationId === secondApplication.applicationId &&
                    application.atPath.includes("@media print")
                ),
            bothSharedApplicationUseOutputsPreserved:
                !!finalOutput && finalOutput.targetRuleCount === 2 &&
                finalOutput.firstMediaText === "screen" &&
                finalOutput.secondMediaText === "print" &&
                finalOutput.firstRule === initialFirstRule &&
                finalOutput.secondRule === initialSecondRule,
            aliasDefinitionOutputAddedToSourceSheet:
                !!finalRootOutput &&
                finalRootOutput.aliasOutputs.length === 1 &&
                finalRootOutput.aliasOutputs[0].value !== "" &&
                finalRootOutput.sheet === initialRootSheet &&
                finalRootOutput.rule === initialRootRule,
            bothApplicationsShareOneOutputSheet:
                !!finalOutput && finalOutput.firstSheet === finalOutput.secondSheet,
            computedColorChanged:
                !!finalOutput && finalOutput.targetColor !== initialComputedColor,
            aliasRefreshTargetsSharedApplications:
                aliasSyncDiagnostic?.directTargetCount >= 3 &&
                aliasSyncDiagnostic?.result?.targetCount >= 3,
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
            throw new Error("Shared Application alias Definition Add checks did not all pass.");
        }
        report.stage = "completed";
        report.pass = true;
    } catch(error) {
        report.failedStage = report.stage;
        report.error = String(error);
        let currentOutput = getOutputSnapshot();
        let currentRootOutput = getRootOutput();
        report.errorDetails = {
            name: error?.name || "Error",
            message: String(error?.message || error),
            stack: typeof error?.stack === "string" ? error.stack.slice(0, 1800) : null
        };
        report.failureSnapshot = {
            sourceSheetID,
            sourceRuleCount: sourceSheet?.cssRules?.length ?? null,
            variableValue: variableRule?.style?.getPropertyValue(variableName).trim() || null,
            output: currentOutput ? {
                targetRuleCount: currentOutput.targetRuleCount,
                firstMediaText: currentOutput.firstMediaText,
                secondMediaText: currentOutput.secondMediaText,
                computedColor: currentOutput.targetColor
            } : null,
            rootOutput: currentRootOutput ? {
                aliasOutputCount: currentRootOutput.aliasOutputs.length,
                aliasValues: currentRootOutput.aliasOutputs.slice(0, 2).map(item => clip(item.value)),
                rootRuleIdentityPreserved: currentRootOutput.rule === initialRootRule
            } : null,
            dirtyBatchCount: dirtyBatches.length,
            aliasRefresh: batchResult?.completed?.aliasRefresh ? {
                ok: batchResult.completed.aliasRefresh.ok === true,
                rebuiltSheetIDs: batchResult.completed.aliasRefresh.rebuiltSheetIDs || [],
                failedSheetIDs: batchResult.completed.aliasRefresh.failedSheetIDs || [],
                syncDiagnostics: summarizeAliasSync(batchResult.completed.aliasRefresh.syncDiagnostics),
                failures: (batchResult.completed.aliasRefresh.failures || []).slice(0, 4)
            } : null
        };
    }
    globalThis.__LDM_CO385_SHARED_APPLICATION_ALIAS_ADD_PROBE__.report = report;
    return finish();
})();