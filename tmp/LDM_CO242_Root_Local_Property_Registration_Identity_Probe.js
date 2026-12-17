(() => {
    let previous = window.__LDM_CO242_ROOT_LOCAL_PROPERTY_REGISTRATION_IDENTITY_PROBE__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261218-CO242";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let token = Math.random().toString(36).slice(2,10);
    let propertyName = "--ldm-co242-probe-" + token;
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let diagnosticEvent = "ldm-co242-root-local-property-registration-identity-diagnostic-v1-event";
    let diagnosticRevision = "CO242-ROOT-LOCAL-PROPERTY-REGISTRATION-IDENTITY-DIAG-1";
    let controlStyle = null;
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
                !Number.isSafeInteger(detail.sheetID)) return;
            diagnostics.push(detail);
            if(diagnostics.length > 30) diagnostics.splice(0,diagnostics.length-30);
        } catch(error) {}
    }

    async function waitFor(predicate,label) {
        while(!cancelled && Date.now() < deadline) {
            let value = null;
            try { value = predicate(); } catch(error) {}
            if(value) return value;
            await delay(20);
        }
        throw new Error(label + " timeout: " + JSON.stringify({
            elapsedMs:Date.now()-startedAt,
            diagnosticCount:diagnostics.length,
            latestDiagnostics:diagnostics.slice(-3),
            styleRules:style?.sheet ? [...style.sheet.cssRules].map(rule=>rule.cssText).slice(0,5) : null,
            targetColor:target ? getComputedStyle(target).color : null
        }));
    }

    function cleanup() {
        if(cancelled) return;
        cancelled = true;
        window.removeEventListener(contentResponseEvent,onContentBuildResponse);
        window.removeEventListener(mainResponseEvent,onMainBuildResponse);
        window.removeEventListener(diagnosticEvent,onDiagnostic);
        if(style?.isConnected) style.remove();
        if(controlStyle?.isConnected) controlStyle.remove();
        if(host?.isConnected) host.remove();
    }

    api.cleanup = cleanup;
    api.promise = (async () => {
        let report = {
            test:"CO242 Root-local Property Registration Identity Update",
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

            let actualContentBuildId = api.actualContentBuildId || null;
            let actualMainBuildId = api.actualMainBuildId || null;
            report.actualContentBuildId = actualContentBuildId;
            report.actualMainBuildId = actualMainBuildId;
            report.checks.contentBuildMatches = actualContentBuildId === expectedContentBuildId;
            report.checks.mainBuildMatches = actualMainBuildId === expectedMainBuildId;
            if(!report.checks.contentBuildMatches || !report.checks.mainBuildMatches) {
                let message = [
                    "LazyDarkMode Probe 版本不符，已停止測試。",
                    "預期 Content Build ID：" + expectedContentBuildId,
                    "實際 Content Build ID：" + (actualContentBuildId || "無回應／未載入"),
                    "預期 MAIN Build ID：" + expectedMainBuildId,
                    "實際 MAIN Build ID：" + (actualMainBuildId || "無回應／未載入"),
                    "請同步最新 LazyDarkMode_EXT_WIP 檔案，Reload Extension，再重新整理頁面。"
                ].join("\n");
                alert(message);
                throw new Error(message);
            }

            deadline = Date.now() + 3000;
            controlStyle = document.createElement("style");
            controlStyle.id = "ldm-co242-control-style-" + token;
            controlStyle.textContent = ".ldm-co242-probe-target-" + token + " { color: rgb(95, 198, 88); }";
            (document.head || document.documentElement).append(controlStyle);

            host = document.createElement("div");
            host.id = "ldm-co242-host-" + token;
            target = document.createElement("div");
            target.className = "ldm-co242-probe-target-" + token;
            target.textContent = "CO242 Property Registration identity target";
            host.append(target);
            (document.body || document.documentElement).append(host);

            style = document.createElement("style");
            style.id = "ldm-co242-style-" + token;
            style.textContent =
                "@property " + propertyName + " { syntax: \"<color>\"; inherits: false; initial-value: rgb(37, 105, 222); }\n" +
                ".ldm-co242-probe-target-" + token + " { color: var(" + propertyName + "); }\n";
            (document.head || document.documentElement).append(style);

            let initial = await waitFor(() => {
                let rules = style.sheet?.cssRules;
                if(rules?.length !== 2 ||
                    !rules[0]?.cssText?.startsWith("@property") ||
                    getComputedStyle(target).color !== "rgb(37, 105, 222)") return null;
                return {
                    propertyRuleIndex:0,
                    ruleCount:rules.length,
                    computedColor:getComputedStyle(target).color
                };
            },"CSS @property registration and initial computed style");
            report.initial = initial;
            report.checks.propertyRuleWasParsed = true;
            report.checks.initialComputedColorCorrect = initial.computedColor === "rgb(37, 105, 222)";

            await delay(150);
            style.sheet.insertRule(
                ".ldm-co242-shift-" + token + "-0 { color: rgb(1, 2, 3); }",
                0
            );

            let diagnostic = null;
            let mutationCount = 1;
            let propertyRuleIndex = 1;
            while(!cancelled && Date.now() < deadline && mutationCount <= 12) {
                propertyRuleIndex = [...style.sheet.cssRules].findIndex(rule =>
                    rule.cssText?.startsWith("@property")
                );
                diagnostic = [...diagnostics].reverse().find(item =>
                    item.registrationDetails?.some(registration =>
                        registration.name === propertyName &&
                        registration.sourceKey &&
                        registration.ruleID &&
                        registration.ruleIndex === propertyRuleIndex
                    )
                ) || null;
                if(diagnostic && propertyRuleIndex > 0) break;
                style.sheet.insertRule(
                    ".ldm-co242-shift-" + token + "-" + mutationCount + " { color: rgb(1, 2, 3); }",
                    0
                );
                mutationCount++;
                await delay(120);
            }
            report.mutationCount = mutationCount;
            report.propertyRuleIndex = propertyRuleIndex;
            if(!diagnostic) throw new Error("Root-local registration identity after Rule index shift timeout");
            report.checks.propertyRuleMovedInCSSOM =
                style.sheet.cssRules[propertyRuleIndex]?.cssText?.startsWith("@property") === true;

            report.diagnostic = diagnostic;
            let registration = diagnostic.registrationDetails.find(item =>
                item.name === propertyName
            );
            report.registration = registration;
            report.checks.registrationFoundThroughSourceIndex =
                diagnostic.rootSourceCount >= 1 &&
                diagnostic.rootRegistrationReferenceCount >= 1 &&
                diagnostic.resolvedRegistrationCount >= 1 &&
                diagnostic.registrationDetails.some(item=>item.name===propertyName);
            report.checks.registrationReferenceIndexConsistent =
                diagnostic.rootRegistrationReferenceCount === diagnostic.resolvedRegistrationCount;
            report.checks.registrationRemainsInCorrectRoot =
                diagnostic.rootRegistrationReferenceCount <= diagnostic.globalRegistrationCount &&
                registration.sourceKey === "sheet:" + diagnostic.sheetID;
            report.checks.registrationRuleIdentityUpdated =
                registration.ruleIndex === propertyRuleIndex &&
                Array.isArray(registration.rulePath) &&
                registration.rulePath.length === 0;
            report.checks.globalMapStillContainsRegistration =
                diagnostic.globalRegistrationCount >= diagnostic.resolvedRegistrationCount;
            let computedStyleAfterMutation = getComputedStyle(target).color;
            let registeredPropertyAfterMutation = getComputedStyle(target)
                .getPropertyValue(propertyName).trim();
            report.computedStyleAfterMutation = computedStyleAfterMutation;
            report.registeredPropertyAfterMutation = registeredPropertyAfterMutation;
            report.checks.computedStyleStillResolves =
                typeof CSS !== "undefined" &&
                CSS.supports("color", computedStyleAfterMutation);
            report.checks.registeredPropertyStillResolves =
                registeredPropertyAfterMutation.length > 0 &&
                CSS.supports("color", registeredPropertyAfterMutation);
            report.pass = Object.values(report.checks).every(Boolean);
        } catch(error) {
            report.error = String(error);
            report.errors.push(String(error));
        } finally {
            cleanup();
            report.cleanup = {
                removedStyle:!style?.isConnected,
                removedControlStyle:!controlStyle?.isConnected,
                removedHost:!host?.isConnected
            };
            report.pass = report.pass === true &&
                report.cleanup.removedStyle &&
                report.cleanup.removedControlStyle &&
                report.cleanup.removedHost;
            api.result = report;
            window.__LDM_CO242_ROOT_LOCAL_PROPERTY_REGISTRATION_IDENTITY_PROBE__ = api;
            console.log("[LDM CO242 ROOT-LOCAL PROPERTY REGISTRATION IDENTITY PROBE]",report);
            console.log(report.pass
                ? "[LDM CO242 ROOT-LOCAL PROPERTY REGISTRATION IDENTITY PROBE] ALL PASS"
                : "[LDM CO242 ROOT-LOCAL PROPERTY REGISTRATION IDENTITY PROBE] HAS FAILURES");
            return report;
        }
    })();

    window.__LDM_CO242_ROOT_LOCAL_PROPERTY_REGISTRATION_IDENTITY_PROBE__ = api;
    console.log("[LDM CO242 ROOT-LOCAL PROPERTY REGISTRATION IDENTITY PROBE] START",{
        host:location.hostname,
        expectedContentBuildId,
        expectedMainBuildId,
        diagnosticRevision,
        handshakeTimeoutMs:250,
        testTimeoutMs:3000,
        propertyName
    });
    return api;
})();