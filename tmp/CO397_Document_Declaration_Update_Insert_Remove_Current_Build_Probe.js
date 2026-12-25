// Run in the DevTools Main World Console after the page and LDM have settled.
(async () => {
    let waitUntil = async (callback, timeout = 3000) => {
        timeout = Math.min(Math.max(timeout, 0), 3000);
        let deadline = Date.now() + timeout;
        while(Date.now() <= deadline) {
            let result = callback();
            if(result) return result;
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        return null;
    };
    let requestId = "CO397-DOCUMENT-OUTPUT-RULE-LEVEL-" + Date.now();
    let mainBuildResponse = null;
    let contentBuildResponse = null;
    let mainBuildHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) mainBuildResponse = payload;
        } catch(error) {}
    };
    let contentBuildHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) contentBuildResponse = payload;
        } catch(error) {}
    };
    window.addEventListener("ldm-main-build-id-response-v1-event", mainBuildHandler);
    window.addEventListener("ldm-content-build-id-response-v1-event", contentBuildHandler);
    window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event", {
        detail: requestId,
        bubbles: false,
        composed: false
    }));
    window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
        detail: requestId,
        bubbles: false,
        composed: false
    }));
    let handshakeReady = await waitUntil(
        () => mainBuildResponse && contentBuildResponse,
        1000
    );
    window.removeEventListener("ldm-main-build-id-response-v1-event", mainBuildHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event", contentBuildHandler);

    let actualMainBuildId = mainBuildResponse?.buildId || "(no response)";
    let actualContentBuildId = contentBuildResponse?.buildId || "(no response)";
    if(!handshakeReady ||
        actualMainBuildId !== "LDM-MAIN-20261224-MA24" ||
        actualContentBuildId !== "LDM-CONTENT-20261225-CO394") {
        alert(
            "[LDM CO397 Document Output Rule-level] Build ID mismatch.\n" +
            "Expected Content: LDM-CONTENT-20261225-CO394\n" +
            "Actual Content: " + actualContentBuildId + "\n" +
            "Expected MAIN: LDM-MAIN-20261224-MA24\n" +
            "Actual MAIN: " + actualMainBuildId + "\n" +
            "Reload the extension and refresh the page, then run the probe again."
        );
        return;
    }

    if(!document.head || !document.body) {
        console.error("[LDM CO397 Document Output Rule-level] Document fixture host unavailable.");
        return;
    }

    let previousProbe = globalThis.__LDM_CO397_DOCUMENT_OUTPUT_RULE_LEVEL_PROBE__;
    if(typeof previousProbe?.cleanup === "function") previousProbe.cleanup();

    let suffix = Date.now().toString(36);
    let selectorA = ".co327-rule-target-a-" + suffix;
    let selectorB = ".co327-rule-target-b-" + suffix;
    let selectorC = ".co327-rule-target-c-" + suffix;
    let style = document.createElement("style");
    style.setAttribute("data-ldm-co327-output-rule-level", suffix);
    style.textContent = [
        selectorA + " { color: rgb(210 35 45); }",
        selectorB + " { background-color: rgb(35 85 145); }",
        selectorC + " { border-color: rgb(125 95 35); }"
    ].join("\n");

    let targetA = document.createElement("span");
    let targetB = document.createElement("span");
    let targetC = document.createElement("span");
    targetA.className = selectorA.slice(1);
    targetB.className = selectorB.slice(1);
    targetC.className = selectorC.slice(1);
    targetA.textContent = "CO397 target A";
    targetB.textContent = "CO397 target B";
    targetC.textContent = "CO397 target C";
    let sourceSheet = null;
    let before = null;
    let after = null;
    let mutationTelemetry = null;
    let mutationTelemetryHandler = null;
    let report = {
        test: "CO397 Document Output Rule-level Incremental Update",
        build: {
            main: actualMainBuildId,
            content: actualContentBuildId
        },
        suffix,
        pass: false,
        checks: {},
        before: null,
        after: null,
        mutation: null,
        error: null
    };
    let cleanup = () => {
        if(mutationTelemetryHandler) {
            window.removeEventListener(
                "ldm-sheet-dirty-v1-event",
                mutationTelemetryHandler
            );
        }
        style.remove();
        targetA.remove();
        targetB.remove();
        targetC.remove();
    };
    globalThis.__LDM_CO397_DOCUMENT_OUTPUT_RULE_LEVEL_PROBE__ = {
        suffix,
        style,
        targets: [targetA, targetB, targetC],
        sourceSheet: null,
        report,
        cleanup
    };

    let isOutputSheet = sheet => {
        try {
            return sheet.cssRules?.[0]?.style
                ?.getPropertyValue("--ldm-output-sheet-marker")
                ?.trim()
                .startsWith("ldm-output-sheet-v1-") === true;
        } catch(error) {
            return false;
        }
    };
    let getOutputSheets = () =>
        Array.from(document.adoptedStyleSheets || []).filter(isOutputSheet);
    let findOutputRules = (selector, property) => {
        let matches = [];
        let walk = (rules, sheet, path) => {
            for(let index = 0; index < (rules?.length || 0); index++) {
                let rule = rules[index];
                if(rule?.style &&
                    rule.selectorText === selector &&
                    rule.style.getPropertyValue(property) !== "") {
                    matches.push({
                        sheet,
                        rule,
                        path: [...path, index],
                        cssText: rule.cssText,
                        value: rule.style.getPropertyValue(property),
                        priority: rule.style.getPropertyPriority(property)
                    });
                }
                if(rule?.cssRules?.length) {
                    walk(rule.cssRules, sheet, [...path, index]);
                }
            }
        };
        for(let sheet of getOutputSheets()) {
            try { walk(sheet.cssRules, sheet, []); } catch(error) {}
        }
        return matches;
    };
    let getOneOutputRule = (selector, property) => {
        let matches = findOutputRules(selector, property);
        return matches.length === 1 ? matches[0] : null;
    };
    let isSingleStyleDirtyBatch = payload => {
        let entry = payload?.entries?.[0];
        let mutation = entry?.ruleMutations?.[0];
        return payload?.channel === "ldm-sheet-dirty-v1" &&
            payload?.protocol === 1 &&
            payload?.type === "sheet-dirty-batch" &&
            payload.entries.length === 1 &&
            entry.structureChanged === false &&
            entry.fullReplacement === false &&
            entry.ruleMutations?.length === 1 &&
            mutation.kind === "declaration" &&
            mutation.field === "style";
    };

    try {
        document.head.appendChild(style);
        document.body.append(targetA, targetB, targetC);
        sourceSheet = style.sheet;
        globalThis.__LDM_CO397_DOCUMENT_OUTPUT_RULE_LEVEL_PROBE__.sourceSheet = sourceSheet;
        if(!sourceSheet || sourceSheet.cssRules.length !== 3) {
            throw new Error("Three-rule Source fixture was not created.");
        }

        before = await waitUntil(() => {
            let a = getOneOutputRule(selectorA, "color");
            let b = getOneOutputRule(selectorB, "background-color");
            let c = getOneOutputRule(selectorC, "border-color");
            if(!a || !b || !c) return null;
            return { a, b, c, outputSheets: getOutputSheets() };
        }, 3000);
        if(!before) throw new Error("Initial Output Rule mappings did not settle.");

        let beforeSourceColor = sourceSheet.cssRules[0].style.getPropertyValue("color");
        let beforeComputedColor = getComputedStyle(targetA).color;
        let beforeComputedBackground = getComputedStyle(targetB).backgroundColor;
        let beforeComputedBorder = getComputedStyle(targetC).borderTopColor;

        mutationTelemetryHandler = event => {
            if(event.target !== window ||
                event.currentTarget !== window ||
                event.bubbles ||
                event.composed ||
                typeof event.detail !== "string") return;
            try {
                let payload = JSON.parse(event.detail);
                let entries = payload?.entries || [];
                if(payload?.channel !== "ldm-sheet-dirty-v1" ||
                    payload.protocol !== 1 ||
                    payload.type !== "sheet-dirty-batch" ||
                    entries.length !== 1) return;
                let entry = entries[0];
                if(entry.structureChanged !== false ||
                    entry.fullReplacement !== false ||
                    entry.ruleMutations?.length !== 1 ||
                    entry.ruleMutations[0].kind !== "declaration" ||
                    entry.ruleMutations[0].field !== "style") return;
                mutationTelemetry = payload;
            } catch(error) {}
        };
        window.addEventListener("ldm-sheet-dirty-v1-event", mutationTelemetryHandler);
        sourceSheet.cssRules[0].style.setProperty("color", "rgb(25 175 220)");

        after = await waitUntil(() => {
            let a = getOneOutputRule(selectorA, "color");
            let b = getOneOutputRule(selectorB, "background-color");
            let c = getOneOutputRule(selectorC, "border-color");
            if(!mutationTelemetry || !a || !b || !c || a.value === before.a.value) return null;
            return { a, b, c, outputSheets: getOutputSheets() };
        }, 3000);
        if(!after) throw new Error("Rule-level Update did not settle.");

        let afterUpdate = after;
        let updateTelemetry = mutationTelemetry;

        mutationTelemetry = null;
        sourceSheet.cssRules[0].style.setProperty(
            "outline-color",
            "rgb(45 190 125)"
        );
        let afterInsert = await waitUntil(() => {
            let outline = getOneOutputRule(selectorA, "outline-color");
            if(!isSingleStyleDirtyBatch(mutationTelemetry) || !outline) return null;
            return {
                outline,
                a: getOneOutputRule(selectorA, "color"),
                b: getOneOutputRule(selectorB, "background-color"),
                c: getOneOutputRule(selectorC, "border-color"),
                outputSheets: getOutputSheets()
            };
        }, 3000);
        let insertTelemetry = mutationTelemetry;
        if(!afterInsert) throw new Error("Rule-level Insert did not settle.");

        mutationTelemetry = null;
        sourceSheet.cssRules[0].style.removeProperty("outline-color");
        let afterRemove = await waitUntil(() => {
            let outline = findOutputRules(selectorA, "outline-color");
            let a = getOneOutputRule(selectorA, "color");
            let b = getOneOutputRule(selectorB, "background-color");
            let c = getOneOutputRule(selectorC, "border-color");
            if(!isSingleStyleDirtyBatch(mutationTelemetry) ||
                outline.length !== 0 || !a || !b || !c) return null;
            return { a, b, c, outputSheets: getOutputSheets() };
        }, 3000);
        let removeTelemetry = mutationTelemetry;
        if(!afterRemove) throw new Error("Rule-level Remove did not settle.");

        window.removeEventListener(
            "ldm-sheet-dirty-v1-event",
            mutationTelemetryHandler
        );

        let afterComputedColor = getComputedStyle(targetA).color;
        let afterComputedBackground = getComputedStyle(targetB).backgroundColor;
        let afterComputedBorder = getComputedStyle(targetC).borderTopColor;

        report.before = {
            outputSheetCount: before.outputSheets.length,
            outputRuleA: before.a.cssText,
            outputRuleB: before.b.cssText,
            outputRuleC: before.c.cssText,
            computed: {
                color: beforeComputedColor,
                background: beforeComputedBackground,
                border: beforeComputedBorder
            }
        };
        report.after = afterRemove ? {
            outputSheetCount: afterRemove.outputSheets.length,
            outputRuleA: afterRemove.a.cssText,
            outputRuleB: afterRemove.b.cssText,
            outputRuleC: afterRemove.c.cssText,
            computed: {
                color: afterComputedColor,
                background: afterComputedBackground,
                border: afterComputedBorder
            }
        } : null;
        report.insert = afterInsert ? {
            outputRuleA: afterInsert.a?.cssText || null,
            insertedRule: afterInsert.outline.cssText,
            telemetry: insertTelemetry
        } : null;
        report.remove = afterRemove ? {
            outlineRuleCountAfterRemoval: findOutputRules(selectorA, "outline-color").length,
            telemetry: removeTelemetry
        } : null;
        let afterSourceColor = sourceSheet.cssRules[0].style.getPropertyValue("color");
        report.mutation = {
            sourceColorBefore: beforeSourceColor,
            sourceColorAfter: afterSourceColor,
            outputColorBefore: before.a.value,
            outputColorAfter: afterUpdate.a.value,
            telemetry: updateTelemetry,
            insertTelemetry,
            removeTelemetry
        };

        report.checks = {
            initialOutputRuleMappingsUnique: !!before.a && !!before.b && !!before.c,
            sourceMutationApplied: afterSourceColor !== beforeSourceColor && afterSourceColor !== "",
            targetOutputRuleIdentityPreserved: !!after && after.a.rule === before.a.rule,
            targetOutputRuleStyleChanged: !!after && after.a.value !== before.a.value,
            unaffectedOutputRuleBIdentityPreserved: !!after && after.b.rule === before.b.rule,
            unaffectedOutputRuleCIdentityPreserved: !!after && after.c.rule === before.c.rule,
            unaffectedOutputRuleBStyleUnchanged: !!after && after.b.cssText === before.b.cssText,
            unaffectedOutputRuleCStyleUnchanged: !!after && after.c.cssText === before.c.cssText,
            outputSheetIdentityPreserved: !!afterRemove &&
                afterRemove.outputSheets.length === before.outputSheets.length &&
                before.outputSheets.every((sheet, index) => sheet === afterRemove.outputSheets[index]),
            updateDirtyBatchIsSingleNonStructuralStyleMutation: isSingleStyleDirtyBatch(updateTelemetry),
            insertDirtyBatchIsSingleNonStructuralStyleMutation: isSingleStyleDirtyBatch(insertTelemetry),
            removeDirtyBatchIsSingleNonStructuralStyleMutation: isSingleStyleDirtyBatch(removeTelemetry),
            mutationTargetsRemainOnSameSourceRule: !!updateTelemetry && !!insertTelemetry && !!removeTelemetry &&
                updateTelemetry.entries[0].sheetID === insertTelemetry.entries[0].sheetID &&
                updateTelemetry.entries[0].sheetID === removeTelemetry.entries[0].sheetID &&
                updateTelemetry.entries[0].ruleMutations[0].ruleID === insertTelemetry.entries[0].ruleMutations[0].ruleID &&
                updateTelemetry.entries[0].ruleMutations[0].ruleID === removeTelemetry.entries[0].ruleMutations[0].ruleID,
            insertedOutputRuleIdentityPreservedUntilRemove: !!afterInsert?.outline &&
                !findOutputRules(selectorA, "outline-color").length,
            unaffectedOutputRulesRemainUnchangedThroughAllStages: !!afterRemove &&
                afterRemove.b.rule === before.b.rule &&
                afterRemove.c.rule === before.c.rule &&
                afterRemove.b.cssText === before.b.cssText &&
                afterRemove.c.cssText === before.c.cssText,
            originalTargetRuleIdentityPreservedThroughAllStages: !!afterRemove &&
                afterRemove.a.rule === before.a.rule,
            computedColorChangedAfterDeclarationUpdate: afterComputedColor !== beforeComputedColor,
            computedOutlineColorRemovedAfterDeclarationRemoval: getComputedStyle(targetA).outlineColor !== "rgb(45, 190, 125)"
        };
    } catch(error) {
        report.error = String(error);
    }

    report.pass = Object.keys(report.checks).length > 0 &&
        Object.values(report.checks).every(Boolean);
    cleanup();
    console.log("[LDM CO397 DOCUMENT OUTPUT RULE-LEVEL]", report);
    console.log(report.pass
        ? "[LDM CO397 DOCUMENT OUTPUT RULE-LEVEL] ALL PASS"
        : "[LDM CO397 DOCUMENT OUTPUT RULE-LEVEL] HAS FAILURES");
})();