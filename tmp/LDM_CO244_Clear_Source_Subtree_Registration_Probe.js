(() => {
    let previous = window.__LDM_CO244_CLEAR_SOURCE_SUBTREE_REGISTRATION_PROBE__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261218-CO244";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let token = Math.random().toString(36).slice(2,10);
    let propertyNames = {
        a:"--ldm-co244-a",
        b:"--ldm-co244-b",
        c:"--ldm-co244-c",
        root:"--ldm-co244-root"
    };
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let diagnosticEvent = "ldm-co244-clear-source-subtree-registration-root-local-diagnostic-v1-event";
    let diagnosticRevision = "CO244-CLEAR-SOURCE-SUBTREE-REGISTRATION-ROOT-LOCAL-DIAG-1";
    let style = null;
    let host = null;
    let target = null;
    let diagnostics = [];
    let startedAt = Date.now();
    let deadline = 0;
    let cancelled = false;
    let api = { promise:null, result:null, cleanup:null, token };

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve,ms));
    }

    function readBuildResponse(event) {
        if(event.target !== window ||
            event.currentTarget !== window ||
            event.bubbles ||
            event.composed ||
            typeof event.detail !== "string") return null;
        try {
            let detail = JSON.parse(event.detail);
            if(detail?.requestId !== token || typeof detail.buildId !== "string") return null;
            return detail.buildId;
        } catch(error) {
            return null;
        }
    }

    function onContentBuildResponse(event) {
        let buildId = readBuildResponse(event);
        if(buildId) api.actualContentBuildId = buildId;
    }

    function onMainBuildResponse(event) {
        let buildId = readBuildResponse(event);
        if(buildId) api.actualMainBuildId = buildId;
    }

    function onDiagnostic(event) {
        if(event.target !== window ||
            event.currentTarget !== window ||
            event.bubbles ||
            event.composed ||
            typeof event.detail !== "string") return;
        try {
            let detail = JSON.parse(event.detail);
            if(detail?.diagnosticRevision !== diagnosticRevision ||
                !Number.isSafeInteger(detail.sheetID) ||
                typeof detail.sourceKey !== "string") return;
            diagnostics.push(detail);
            if(diagnostics.length > 20) diagnostics.splice(0,diagnostics.length-20);
        } catch(error) {}
    }

    function readValues() {
        if(!target) return null;
        let computed = getComputedStyle(target);
        return {
            a:computed.getPropertyValue(propertyNames.a).trim(),
            b:computed.getPropertyValue(propertyNames.b).trim(),
            c:computed.getPropertyValue(propertyNames.c).trim(),
            root:computed.getPropertyValue(propertyNames.root).trim(),
            color:computed.color,
            backgroundColor:computed.backgroundColor,
            outlineColor:computed.outlineColor,
            borderTopColor:computed.borderTopColor
        };
    }

    async function waitFor(predicate,label) {
        while(!cancelled && Date.now() < deadline) {
            let value = null;
            try { value = predicate(); } catch(error) {}
            if(value) return value;
            await delay(25);
        }
        throw new Error(label + " timeout: " + JSON.stringify({
            elapsedMs:Date.now()-startedAt,
            diagnostics:diagnostics.slice(-5),
            values:readValues(),
            styleRules:style?.sheet ? [...style.sheet.cssRules].map(rule=>rule.cssText).slice(0,8) : null,
            importStates:style?.sheet ? [...style.sheet.cssRules]
                .filter(rule => rule.cssText?.startsWith("@import"))
                .map(rule => {
                    let imported = rule.styleSheet || null;
                    let importedRules = null;
                    let cssRulesError = null;
                    if(imported) {
                        try { importedRules = [...imported.cssRules].map(item => item.cssText); }
                        catch(error) { cssRulesError = String(error); }
                    }
                    return {
                        href:rule.href || null,
                        hasStyleSheet:!!imported,
                        importedHref:imported?.href || null,
                        importedRuleCount:importedRules?.length ?? null,
                        importedRules,
                        cssRulesError
                    };
                }) : null
        }));
    }

    function cleanup() {
        if(cancelled) return;
        cancelled = true;
        window.removeEventListener(contentResponseEvent,onContentBuildResponse);
        window.removeEventListener(mainResponseEvent,onMainBuildResponse);
        window.removeEventListener(diagnosticEvent,onDiagnostic);
        if(style?.isConnected) style.remove();
        if(host?.isConnected) host.remove();
    }

    api.cleanup = cleanup;
    api.promise = (async () => {
        let report = {
            test:"CO244 clearSourceSubtree Root-local Property Registration Removal",
            expectedContentBuildId,
            expectedMainBuildId,
            propertyNames,
            checks:{},
            errors:[]
        };
        try {
            window.addEventListener(contentResponseEvent,onContentBuildResponse);
            window.addEventListener(mainResponseEvent,onMainBuildResponse);
            window.addEventListener(diagnosticEvent,onDiagnostic);

            window.dispatchEvent(new CustomEvent(contentRequestEvent,{
                detail:token,
                bubbles:false,
                composed:false
            }));
            window.dispatchEvent(new CustomEvent(mainRequestEvent,{
                detail:token,
                bubbles:false,
                composed:false
            }));
            let handshakeDeadline = Date.now() + 250;
            while(!cancelled &&
                (!api.actualContentBuildId || !api.actualMainBuildId) &&
                Date.now() < handshakeDeadline) {
                await delay(10);
            }

            report.actualContentBuildId = api.actualContentBuildId || null;
            report.actualMainBuildId = api.actualMainBuildId || null;
            report.checks.contentBuildMatches = report.actualContentBuildId === expectedContentBuildId;
            report.checks.mainBuildMatches = report.actualMainBuildId === expectedMainBuildId;
            if(!report.checks.contentBuildMatches || !report.checks.mainBuildMatches) {
                let message = [
                    "LazyDarkMode Probe 版本不符，已停止測試。",
                    "預期 Content Build ID：" + expectedContentBuildId,
                    "實際 Content Build ID：" + (report.actualContentBuildId || "無回應／未載入"),
                    "預期 MAIN Build ID：" + expectedMainBuildId,
                    "實際 MAIN Build ID：" + (report.actualMainBuildId || "無回應／未載入"),
                    "請同步最新 LazyDarkMode_EXT_WIP 檔案，Reload Extension，再重新整理頁面。"
                ].join("\n");
                alert(message);
                throw new Error(message);
            }

            deadline = Date.now() + 3000;
            host = document.createElement("div");
            host.id = "ldm-co244-host-" + token;
            target = document.createElement("div");
            target.className = "ldm-co244-target-" + token;
            target.textContent = "CO244 subtree registration target";
            host.append(target);
            (document.body || document.documentElement).append(host);

            style = document.createElement("style");
            style.id = "ldm-co244-style-" + token;
            style.textContent = [
                '@import url("https://cdn.jsdelivr.net/gh/Mr-holysheep/public@cd1b01f44c0c01f5abfadaf80da6e0903b5ac40f/tmp/LDM_CO244_Source_Index_Fixture_A.css");',
                '@import url("https://cdn.jsdelivr.net/gh/Mr-holysheep/public@8e2d2fea1e04d0d7fdb6ce8724211be86db6b1fe/tmp/LDM_CO244_Source_Index_Fixture_C.css");',
                '@property ' + propertyNames.root + ' { syntax: "<color>"; inherits: true; initial-value: rgb(118, 135, 152); }',
                '.ldm-co244-target-' + token + ' { color: var(' + propertyNames.a + '); background-color: var(' + propertyNames.b + '); outline-color: var(' + propertyNames.c + '); border-top-color: var(' + propertyNames.root + '); }'
            ].join("\n");
            (document.head || document.documentElement).append(style);

            let initial = await waitFor(() => {
                let values = readValues();
                let requiredValues = [values?.a,values?.b,values?.c,values?.root];
                if(!requiredValues.every(value =>
                    typeof value === "string" &&
                    value.length > 0 &&
                    CSS.supports("color",value)
                )) return null;
                return values;
            },"initial root/import/nested-import @property registration");
            report.initial = initial;
            report.checks.allFourRegistrationsInitiallyResolve = true;

            await delay(120);
            let firstRule = style.sheet?.cssRules?.[0];
            if(!firstRule?.cssText?.startsWith("@import")) {
                throw new Error("Root stylesheet first rule is not the expected @import");
            }
            style.sheet.deleteRule(0);
            report.checks.rootImportRuleDeleted = true;

            let diagnostic = await waitFor(() => [...diagnostics].reverse().find(item =>
                item.removedRegistrationNames?.includes(propertyNames.a)
            ),"clearSourceSubtree registration diagnostic");
            report.diagnostic = diagnostic;
            let removedNames = [...(diagnostic.removedRegistrationNames || [])].sort();
            let expectedRemovedNames = [propertyNames.a,propertyNames.b].sort();
            let remainingNames = [...(diagnostic.remainingRootRegistrationNames || [])].sort();
            let expectedRemainingNames = [propertyNames.c,propertyNames.root].sort();
            report.checks.subtreeContainsOnlyImportAAndNestedB =
                diagnostic.sourceKeys?.length === 2 &&
                diagnostic.removedSourceKeys?.length === 2 &&
                diagnostic.preserveRootSource === false;
            report.checks.onlyAAndBNamedRegistrationsRemoved =
                JSON.stringify(removedNames) === JSON.stringify(expectedRemovedNames);
            report.checks.rootAndSiblingCRegistrationsRemain =
                JSON.stringify(remainingNames) === JSON.stringify(expectedRemainingNames);
            report.checks.registrationIndexCountsMatch =
                diagnostic.sourceRegistrationReferenceCount === 2 &&
                diagnostic.resolvedRegistrationCount === 2 &&
                diagnostic.removedRegistrationIDs?.length === 2;
            report.checks.removedRegistrationsAbsentFromGlobalMap =
                diagnostic.removedRegistrationIDsStillPresent?.length === 0;

            let after = await waitFor(() => {
                let values = readValues();
                if(!values ||
                    values.a !== "" ||
                    values.b !== "" ||
                    values.c !== "rgb(85, 102, 119)" ||
                    values.root !== "rgb(118, 135, 152)") return null;
                return values;
            },"computed property registry after subtree removal");
            report.after = after;
            report.checks.computedPropertiesAAndBAreUnregistered = true;
            report.checks.siblingCAndRootRemainRegistered =
                after.c === initial.c && after.root === initial.root;
            report.pass = Object.values(report.checks).every(Boolean);
        } catch(error) {
            report.error = String(error);
            report.errors.push(String(error));
        } finally {
            cleanup();
            report.cleanup = {
                removedStyle:!style?.isConnected,
                removedHost:!host?.isConnected
            };
            report.pass = report.pass === true &&
                report.cleanup.removedStyle &&
                report.cleanup.removedHost;
            api.result = report;
            window.__LDM_CO244_CLEAR_SOURCE_SUBTREE_REGISTRATION_PROBE__ = api;
            console.log("[LDM CO244 CLEAR-SOURCE-SUBTREE REGISTRATION PROBE]",report);
            console.log(report.pass
                ? "[LDM CO244 CLEAR-SOURCE-SUBTREE REGISTRATION PROBE] ALL PASS"
                : "[LDM CO244 CLEAR-SOURCE-SUBTREE REGISTRATION PROBE] HAS FAILURES");
            return report;
        }
    })();

    window.__LDM_CO244_CLEAR_SOURCE_SUBTREE_REGISTRATION_PROBE__ = api;
    console.log("[LDM CO244 CLEAR-SOURCE-SUBTREE REGISTRATION PROBE] START",{
        host:location.hostname,
        expectedContentBuildId,
        expectedMainBuildId,
        diagnosticRevision,
        handshakeTimeoutMs:250,
        testTimeoutMs:3000,
        propertyNames
    });
    return api;
})();