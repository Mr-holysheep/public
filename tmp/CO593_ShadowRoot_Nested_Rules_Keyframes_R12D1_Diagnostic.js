// Run in the DevTools Main World Console after loading Content CO593 and MAIN MA38.
// Read-only diagnostic for the R12 initial source/output rule lookup.
console.log("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12D1] Probe started.");

let runProbe = async () => {
    let delay = ms => new Promise(resolve => setTimeout(resolve,ms));
    let waitUntil = async (callback,timeout = 900) => {
        let deadline = Date.now() + Math.min(timeout,3000);
        while(Date.now() <= deadline) {
            let result = await callback();
            if(result) return result;
            await delay(40);
        }
        return null;
    };
    let waitFrames = count => new Promise(resolve => {
        let step = remaining => {
            if(remaining <= 0) return resolve();
            requestAnimationFrame(() => step(remaining - 1));
        };
        step(count);
    });
    let progress = (stage,detail = null) => console.log("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12D1] Progress:",stage,detail);
    let report = {
        test:"CO593 ShadowRoot Nested Rules and Keyframes R12D1 Initial Context Diagnostic",
        stage:"build-handshake",
        pass:false,
        build:{},
        expectedBuild:{main:"LDM-MAIN-20270102-MA38",content:"LDM-CONTENT-20270102-CO593"},
        fixture:null,
        error:null
    };
    let requestId = "CO593-R12D1-" + Date.now().toString(36);
    let mainBuild = null;
    let contentBuild = null;
    let mainHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) mainBuild = payload;
        } catch(error) {}
    };
    let contentHandler = event => {
        if(event.target !== window || typeof event.detail !== "string") return;
        try {
            let payload = JSON.parse(event.detail);
            if(payload.requestId === requestId) contentBuild = payload;
        } catch(error) {}
    };
    window.addEventListener("ldm-main-build-id-response-v1-event",mainHandler);
    window.addEventListener("ldm-content-build-id-response-v1-event",contentHandler);
    window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event",{detail:requestId}));
    window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event",{detail:requestId}));
    let handshake = await waitUntil(() => mainBuild && contentBuild,1500);
    window.removeEventListener("ldm-main-build-id-response-v1-event",mainHandler);
    window.removeEventListener("ldm-content-build-id-response-v1-event",contentHandler);
    report.build = {main:mainBuild?.buildId || null,content:contentBuild?.buildId || null};
    if(!handshake ||
        report.build.main !== report.expectedBuild.main ||
        report.build.content !== report.expectedBuild.content) {
        let message = "LDM CO593 R12D1 Build mismatch. Expected MAIN " +
            report.expectedBuild.main + " / Content " + report.expectedBuild.content +
            "; actual MAIN " + report.build.main + " / Content " + report.build.content +
            ". Reload the extension and refresh the page.";
        report.stage = "build-mismatch";
        report.error = message;
        console.error("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12D1] Build mismatch. Probe stopped.",report);
        alert(message);
        return;
    }
    progress("build-handshake-passed",report.build);

    let hostA = document.createElement("div");
    let hostB = document.createElement("div");
    let rootA = null;
    let rootB = null;
    let sourceSheet = new CSSStyleSheet();
    let suffix = Date.now().toString(36);
    let groupClass = "ldm-co593-r12d1-group-" + suffix;
    let parentClass = "ldm-co593-r12d1-parent-" + suffix;
    let childClass = "ldm-co593-r12d1-child-" + suffix;
    let animationClass = "ldm-co593-r12d1-animation-" + suffix;
    let keyframesName = "ldmCo593R12D1_" + suffix;
    let getMarkerSheets = root => {
        let result = [];
        try {
            for(let sheet of root.adoptedStyleSheets || []) {
                let marker = sheet.cssRules?.[0]?.style
                    ?.getPropertyValue("--ldm-output-sheet-marker")?.trim() || "";
                if(marker.startsWith("ldm-output-sheet-v1-")) result.push({sheet,marker});
            }
        } catch(error) {}
        return result;
    };
    let summarizeRule = rule => {
        let item = {
            constructorName:rule?.constructor?.name || null,
            type:rule?.type ?? null,
            selectorText:typeof rule?.selectorText === "string" ? rule.selectorText : null,
            name:typeof rule?.name === "string" ? rule.name : null,
            keyText:typeof rule?.keyText === "string" ? rule.keyText : null,
            conditionText:typeof rule?.conditionText === "string" ? rule.conditionText : null,
            appendRule:typeof rule?.appendRule === "function",
            deleteRule:typeof rule?.deleteRule === "function",
            insertRule:typeof rule?.insertRule === "function",
            cssText:null,
            childCount:null,
            children:[]
        };
        try { item.cssText = typeof rule?.cssText === "string" ? rule.cssText.slice(0,900) : null; } catch(error) { item.cssText = "ERROR: " + String(error); }
        try {
            let children = rule?.cssRules;
            if(children) {
                item.childCount = children.length;
                if(item.childCount && item._depth !== 0) item.children = Array.from(children).slice(0,40).map(summarizeRule);
            }
        } catch(error) { item.childCount = "ERROR: " + String(error); }
        return item;
    };
    let summarizeSheet = sheet => {
        let rules = [];
        try { rules = Array.from(sheet.cssRules).slice(0,100).map(summarizeRule); }
        catch(error) { return {error:String(error)}; }
        return {ruleCount:sheet.cssRules.length,rules};
    };
    let collectRules = sheet => {
        let result = [];
        let visit = rules => {
            for(let rule of rules || []) {
                result.push(rule);
                try { if(rule.cssRules) visit(rule.cssRules); } catch(error) {}
            }
        };
        try { visit(sheet.cssRules); } catch(error) {}
        return result;
    };
    let cleanup = () => {
        try { hostA.remove(); } catch(error) {}
        try { hostB.remove(); } catch(error) {}
    };

    try {
        progress("before-untracked-replaceSync");
        sourceSheet.replaceSync(
            "@media all { ." + groupClass + " { color: rgb(240 20 40); } }\n" +
            "." + parentClass + " { color: rgb(230 40 60); }\n" +
            "@keyframes " + keyframesName + " { from { opacity: 0.2; } to { opacity: 0.8; } }\n" +
            "." + animationClass + " { animation: " + keyframesName + " 10000ms linear both; }"
        );
        await waitFrames(2);
        progress("pre-adoption-flush-completed",{
            sourceRuleCount:sourceSheet.cssRules.length,
            sourceRuleConstructors:Array.from(sourceSheet.cssRules).map(rule => rule.constructor?.name || null)
        });

        (document.body || document.documentElement).append(hostA,hostB);
        rootA = hostA.attachShadow({mode:"open"});
        rootB = hostB.attachShadow({mode:"open"});
        rootA.innerHTML = "<div class=\"" + groupClass + "\"></div><div class=\"" + parentClass + "\"><span class=\"" + childClass + "\"></span></div><div class=\"" + animationClass + "\"></div>";
        rootB.innerHTML = rootA.innerHTML;
        rootA.adoptedStyleSheets = [sourceSheet];
        rootB.adoptedStyleSheets = [sourceSheet];
        progress("source-adopted-by-both-roots");

        let ready = await waitUntil(() => {
            let a = getMarkerSheets(rootA);
            let b = getMarkerSheets(rootB);
            if(a.length === 1 && b.length === 1 && a[0].sheet === b[0].sheet) return {a:a[0],b:b[0]};
            return null;
        },3000);
        if(!ready) throw new Error("shared-output-not-ready");

        let outputSheet = ready.a.sheet;
        let outputRules = collectRules(outputSheet);
        let keyframesCandidates = outputRules.filter(rule => typeof rule?.name === "string");
        let parentCandidates = outputRules.filter(rule => typeof rule?.selectorText === "string" &&
            rule.selectorText.includes("." + parentClass));
        let childCandidates = outputRules.filter(rule => typeof rule?.selectorText === "string" &&
            rule.selectorText.includes("." + childClass));
        let mediaCandidates = outputRules.filter(rule => rule.constructor?.name === "CSSMediaRule" ||
            typeof rule?.conditionText === "string");
        let sourceRules = Array.from(sourceSheet.cssRules);
        report.fixture = {
            sourceAdoptedByBothRoots:
                rootA.adoptedStyleSheets.includes(sourceSheet) &&
                rootB.adoptedStyleSheets.includes(sourceSheet),
            sharedOutputIdentity:ready.a.sheet === ready.b.sheet,
            outputMarker:ready.a.marker,
            classNames:{groupClass,parentClass,childClass,animationClass,keyframesName},
            sourceSheet:summarizeSheet(sourceSheet),
            outputSheet:summarizeSheet(outputSheet),
            sourceRuleHandles:{
                media:summarizeRule(sourceRules[0]),
                parent:summarizeRule(sourceRules[1]),
                keyframes:summarizeRule(sourceRules[2]),
                animation:summarizeRule(sourceRules[3])
            },
            outputMatches:{
                media:mediaCandidates.map(summarizeRule),
                parent:parentCandidates.map(summarizeRule),
                child:childCandidates.map(summarizeRule),
                keyframes:keyframesCandidates.map(summarizeRule),
                exactKeyframesName:keyframesCandidates.filter(rule => rule.name === keyframesName).map(summarizeRule)
            },
            sourceMethodAvailability:{
                mediaInsert:typeof sourceRules[0]?.insertRule === "function",
                mediaDelete:typeof sourceRules[0]?.deleteRule === "function",
                parentInsert:typeof sourceRules[1]?.insertRule === "function",
                parentDelete:typeof sourceRules[1]?.deleteRule === "function",
                keyframesAppend:typeof sourceRules[2]?.appendRule === "function",
                keyframesDelete:typeof sourceRules[2]?.deleteRule === "function"
            },
            constructorAvailability:{
                CSSKeyframesRule:typeof CSSKeyframesRule,
                CSSKeyframeRule:typeof CSSKeyframeRule,
                mediaConstructor:sourceRules[0]?.constructor?.name || null,
                keyframesConstructor:sourceRules[2]?.constructor?.name || null
            }
        };
        report.stage = "diagnostic-completed";
        progress("initial-rule-context-diagnostics",report.fixture);
    } catch(error) {
        report.stage = "failed";
        report.error = String(error);
        console.error("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12D1] Unhandled error.",error);
    } finally {
        cleanup();
    }
    console.log("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12D1] Final report.",report);
    console.log("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12D1] Final report JSON.",JSON.stringify(report));
};
void runProbe().catch(error => console.error("[LDM CO593 ShadowRoot Nested Rules and Keyframes R12D1] Fatal error.",error));