(() => {
    let previous = window.__LDM_CO246_PENDING_IDENTITY_DELETED_RULE_REGISTRATION_PROBE__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261218-CO246";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let propertyName = "--ldm-co246-registration-probe";
    let token = Math.random().toString(36).slice(2,10);
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let diagnosticEvent = "ldm-co246-pending-identity-deleted-rule-registration-root-local-diagnostic-v1-event";
    let diagnosticRevision = "CO246-PENDING-IDENTITY-DELETED-RULE-REGISTRATION-ROOT-LOCAL-DIAG-1";
    let host = null;
    let target = null;
    let style = null;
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
                !Number.isSafeInteger(detail.sheetID)) return;
            diagnostics.push(detail);
            if(diagnostics.length > 10) diagnostics.splice(0,diagnostics.length-10);
        } catch(error) {}
    }

    function readValue() {
        if(!target) return "";
        try {
            return getComputedStyle(target).getPropertyValue(propertyName).trim();
        } catch(error) {
            return "";
        }
    }

    function hasLdmOutputRule() {
        if(!target) return false;
        let sheets = [];
        try { sheets = Array.from(document.adoptedStyleSheets || []); } catch(error) {}
        for(let sheet of sheets) {
            try {
                let rules = sheet.cssRules;
                if(!rules?.length ||
                    !rules[0]?.style?.getPropertyValue("--ldm-output-sheet-marker").trim().startsWith("ldm-output-sheet-v1-")) continue;
                for(let rule of rules) {
                    if(rule?.selectorText?.includes("#" + target.id) &&
                        rule.style?.getPropertyValue("color")) return true;
                }
            } catch(error) {}
        }
        return false;
    }

    function waitFor(predicate,label) {
        return (async () => {
            while(!cancelled && Date.now() < deadline) {
                let value = null;
                try { value = predicate(); } catch(error) {}
                if(value) return value;
                await delay(20);
            }
            throw new Error(label + " timeout: " + JSON.stringify({
                elapsedMs:Date.now()-startedAt,
                currentValue:readValue(),
                diagnostics:diagnostics.slice(-3),
                styleRules:style?.sheet ? [...style.sheet.cssRules].map(rule => rule.cssText).slice(0,8) : null
            }));
        })();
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
            test:"CO246 processPendingPositionKeyIdentitySnapshot Root-local deleted Rule Registration removal",
            expectedContentBuildId,
            expectedMainBuildId,
            propertyName,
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

            deadline = Date.now() + 4000;
            host = document.createElement("div");
            host.id = "ldm-co246-host-" + token;
            target = document.createElement("div");
            target.id = "ldm-co246-target-" + token;
            target.textContent = "CO246 Property Registration target";
            host.append(target);

            style = document.createElement("style");
            style.id = "ldm-co246-style-" + token;
            style.textContent = [
                '@property ' + propertyName + ' { syntax: "<length>"; inherits: false; initial-value: 11px; }',
                '#ldm-co246-host-' + token + ' { ' + propertyName + ': 22px; }',
                '#ldm-co246-target-' + token + ' { display: block; color: rgb(17, 34, 51) !important; }'
            ].join("\n");

            (document.body || document.documentElement).append(host);
            (document.head || document.documentElement).append(style);

            let initialValue = await waitFor(() => {
                let value = readValue();
                return value === "11px" ? value : null;
            },"initial registered non-inheriting custom property value");
            report.initialValue = initialValue;
            report.checks.initialRegisteredValue = initialValue === "11px";

            await waitFor(() => hasLdmOutputRule(),"LDM output rule for the injected target selector");
            report.checks.initialLdmOutputReady = true;
            await delay(100);
            let propertyRule = style.sheet?.cssRules?.[0];
            report.propertyRule = propertyRule ? {
                constructorName:propertyRule.constructor?.name || null,
                name:propertyRule.name || null,
                cssText:propertyRule.cssText
            } : null;
            report.checks.propertyRuleLocated =
                propertyRule?.constructor?.name === "CSSPropertyRule" &&
                propertyRule.name === propertyName;
            if(!report.checks.propertyRuleLocated) {
                throw new Error("The injected @property rule was not found at CSSOM index 0");
            }

            style.sheet.deleteRule(0);
            report.checks.cssomDeleteCalled = true;

            let diagnostic = await waitFor(() => [...diagnostics].reverse().find(item =>
                item.removedRegistrationNames?.includes(propertyName)
            ),"Root-local deleted Rule Registration diagnostic");
            report.diagnostic = diagnostic;

            let matchingDetails = (diagnostic.removedRegistrationDetails || []).filter(item =>
                item.name === propertyName
            );
            report.checks.deletedRuleIdentityObserved = diagnostic.deletedRuleIDCount >= 1;
            report.checks.rootLocalRegistrationReferencesResolved =
                diagnostic.sourceRegistrationReferenceCount >= 1 &&
                diagnostic.resolvedRegistrationCount >= 1;
            report.checks.exactRegistrationRemoved =
                matchingDetails.length === 1 &&
                Number.isSafeInteger(matchingDetails[0].registrationId) &&
                typeof matchingDetails[0].ruleID === "string" &&
                matchingDetails[0].ruleID.length > 0 &&
                matchingDetails[0].sheetID === diagnostic.sheetID;
            report.checks.registrationMapEntryDeleted =
                diagnostic.removedRegistrationIDsStillPresent?.length === 0;
            report.checks.globalMapDeltaMatches =
                diagnostic.globalRegistrationCountBefore -
                    diagnostic.globalRegistrationCountAfter ===
                diagnostic.removedRegistrationIDs?.length;
            report.afterValue = await waitFor(() => {
                let value = readValue();
                return value === "22px" ? value : null;
            },"unregistered custom property inheritance after deletion");
            report.checks.customPropertyRegistrationActuallyRemoved = report.afterValue === "22px";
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
            window.__LDM_CO246_PENDING_IDENTITY_DELETED_RULE_REGISTRATION_PROBE__ = api;
            console.log("[LDM CO246 PENDING-IDENTITY DELETED-RULE REGISTRATION PROBE]",report);
            console.log(report.pass
                ? "[LDM CO246 PENDING-IDENTITY DELETED-RULE REGISTRATION PROBE] ALL PASS"
                : "[LDM CO246 PENDING-IDENTITY DELETED-RULE REGISTRATION PROBE] HAS FAILURES");
            return report;
        }
    })();

    window.__LDM_CO246_PENDING_IDENTITY_DELETED_RULE_REGISTRATION_PROBE__ = api;
    console.log("[LDM CO246 PENDING-IDENTITY DELETED-RULE REGISTRATION PROBE] START",{
        host:location.hostname,
        expectedContentBuildId,
        expectedMainBuildId,
        diagnosticRevision,
        handshakeTimeoutMs:250,
        testTimeoutMs:4000,
        propertyName
    });
    return api;
})();
