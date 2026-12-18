(() => {
    let previous = window.__LDM_CO253_RESET_SUPPORT_ORDER_DIAG__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261218-CO253";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let parserStylesheetUrl = "https://cdn.jsdelivr.net/gh/Mr-holysheep/public@016496c435acb8949013c77519e60cee18dd3154/tmp/LDM_CO253_Reset_Support_Parser_Fixture.css";
    let token = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    let prefix = "ldm-co253-rsd-" + token;
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let startedAt = Date.now();
    let cancelled = false;
    let root = null;
    let styleNode = null;
    let linkNode = null;
    let api = { promise: null, result: null, cleanup: null, token };
    let workerCases = [
        ["bg-after", "background-clip background"],
        ["border-after", "border-image-source border-image-slice border"],
        ["outline-before", "outline-width outline-style outline"],
        ["outline-after", "outline outline-width outline-style"],
        ["border-longhands", "border-block-start-width border-inline-end-style"]
    ];
    let cssomCases = [
        ["bg-after", "background-clip background"],
        ["border-after", "border-image-source border-image-slice border"],
        ["outline-before", "outline-width outline-style outline"],
        ["outline-after", "outline outline-width outline-style"],
        ["border-longhands", "border-block-start-width border-inline-end-style"]
    ];
    let cssomRules = [];
    let actualContentBuildId = null;
    let actualMainBuildId = null;

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function onBuildResponse(event) {
        if(event.target !== window || event.currentTarget !== window || event.bubbles || event.composed || typeof event.detail !== "string") return;
        try {
            let detail = JSON.parse(event.detail);
            if(detail?.requestId !== token || typeof detail.buildId !== "string") return;
            if(event.type === contentResponseEvent) actualContentBuildId = detail.buildId;
            if(event.type === mainResponseEvent) actualMainBuildId = detail.buildId;
        } catch(error) {}
    }

    function isOutputSheet(sheet) {
        try {
            let rule = sheet.cssRules?.[0];
            if(!rule?.style || typeof rule.selectorText !== "string") return false;
            let start = ':not(*)[data-ldm-output-sheet="';
            if(!rule.selectorText.startsWith(start) || !rule.selectorText.endsWith('"]')) return false;
            let marker = rule.selectorText.slice(start.length, -2);
            return /^ldm-output-sheet-v1-[a-z0-9-]+$/.test(marker) &&
                rule.style.getPropertyValue("--ldm-output-sheet-marker").trim() === marker;
        } catch(error) {
            return false;
        }
    }

    function readStyle(style) {
        let declarations = [];
        if(!style) return declarations;
        for(let i = 0; i < style.length; i++) {
            let property = style.item(i);
            declarations.push({
                property,
                value: style.getPropertyValue(property),
                priority: style.getPropertyPriority(property)
            });
        }
        return declarations;
    }

    function collectOutputRules() {
        let result = [];
        let adopted = [];
        try { adopted = Array.from(document.adoptedStyleSheets || []); } catch(error) {}
        let visited = 0;
        function walk(rules, sheetIndex, path) {
            for(let i = 0; i < (rules?.length || 0); i++) {
                if(++visited > 20000) return;
                let rule = rules[i];
                if(typeof rule.selectorText === "string" && rule.style) {
                    result.push({
                        sheetIndex,
                        path: path.concat(i),
                        selector: rule.selectorText,
                        declarations: readStyle(rule.style),
                        cssText: rule.style.cssText
                    });
                }
                try {
                    if(rule.cssRules?.length) walk(rule.cssRules, sheetIndex, path.concat(i));
                } catch(error) {}
            }
        }
        for(let i = 0; i < adopted.length; i++) {
            if(!isOutputSheet(adopted[i])) continue;
            try { walk(adopted[i].cssRules, i, []); } catch(error) {}
        }
        return result;
    }

    function findRules(output, selector) {
        return output.filter(item => item.selector.split(",").some(part => part.includes(selector)));
    }

    function selectDeclarations(entries, propertyList) {
        let wanted = new Set(propertyList.split(/\s+/));
        return entries.filter(item => wanted.has(item.property));
    }

    function sourceSnapshot() {
        let result = [];
        try {
            for(let rule of Array.from(styleNode.sheet.cssRules)) {
                if(!rule.style || !rule.selectorText) continue;
                result.push({
                    selector: rule.selectorText,
                    cssText: rule.style.cssText,
                    declarations: readStyle(rule.style)
                });
            }
        } catch(error) {
            result.push({ error: error.name + ": " + error.message });
        }
        return result;
    }

    function computedSnapshot(cases) {
        return cases.map(item => {
            let element = document.getElementById(item[0]);
            let computed = getComputedStyle(element);
            let properties = item[1].split(/\s+/);
            let values = {};
            for(let property of properties) values[property] = computed.getPropertyValue(property);
            return { elementId: item[0], values };
        });
    }

    function removeNodes() {
        if(linkNode?.isConnected) linkNode.remove();
        if(styleNode?.isConnected) styleNode.remove();
        if(root?.isConnected) root.remove();
    }

    function cleanup() {
        if(cancelled) return;
        cancelled = true;
        window.removeEventListener(contentResponseEvent, onBuildResponse);
        window.removeEventListener(mainResponseEvent, onBuildResponse);
        removeNodes();
    }

    api.cleanup = cleanup;
    api.promise = (async () => {
        let report = {
            test: "CO253 Reset Support Order Diagnostic",
            expectedContentBuildId,
            expectedMainBuildId,
            host: location.hostname,
            startedAt: new Date(startedAt).toISOString()
        };
        try {
            window.addEventListener(contentResponseEvent, onBuildResponse);
            window.addEventListener(mainResponseEvent, onBuildResponse);
            window.dispatchEvent(new CustomEvent(contentRequestEvent, { detail: token }));
            window.dispatchEvent(new CustomEvent(mainRequestEvent, { detail: token }));
            let handshakeDeadline = Date.now() + 1200;
            while(!cancelled && (!actualContentBuildId || !actualMainBuildId) && Date.now() < handshakeDeadline) await delay(25);
            report.actualContentBuildId = actualContentBuildId;
            report.actualMainBuildId = actualMainBuildId;
            if(actualContentBuildId !== expectedContentBuildId || actualMainBuildId !== expectedMainBuildId) {
                throw new Error("Build ID mismatch. Expected CO253 / MA15.");
            }

            root = document.createElement("div");
            root.id = prefix + "-root";
            root.style.cssText = "position:fixed!important;left:-20000px!important;top:0!important;width:1px!important;height:1px!important;overflow:hidden!important;pointer-events:none!important;";
            (document.body || document.documentElement).appendChild(root);

            let cssomPrefix = prefix + "-";
            for(let item of workerCases) {
                let node = document.createElement("div");
                node.id = "ldm-co253-rs-worker-" + item[0];
                node.className = node.id;
                root.appendChild(node);
            }
            for(let item of cssomCases) {
                let node = document.createElement("div");
                node.id = cssomPrefix + item[0];
                root.appendChild(node);
            }

            let assetUrl = new URL("./LDM_CO253_Reset_Support_Parser_Fixture.svg", parserStylesheetUrl).href;
            let urlValue = 'url("' + assetUrl + '")';
            let cssomPrefixSelector = "#" + cssomPrefix;
            let rules = [
                [cssomPrefix + "bg-after", "background:linear-gradient(45deg, #203040, #8090a0); background-clip:text;"],
                [cssomPrefix + "border-after", "border:3px solid #304050; border-image-source:" + urlValue + "; border-image-slice:22; border-image-width:3;"],
                [cssomPrefix + "outline-before", "outline-width:9px; outline-style:dashed; outline:2px solid #405060;"],
                [cssomPrefix + "outline-after", "outline:2px solid #405060; outline-width:9px; outline-style:dashed;"],
                [cssomPrefix + "border-longhands", "border:2px solid #304050; border-block:4px dashed #607080; border-inline:6px solid #708090; border-block-width:5px 6px; border-inline-style:dashed; border-block-start-width:8px; border-inline-end-style:double;"]
            ];
            styleNode = document.createElement("style");
            styleNode.id = prefix + "-style";
            styleNode.textContent = rules.map(item => "#" + item[0] + "{" + item[1] + "}").join("\n");
            (document.head || document.documentElement).appendChild(styleNode);
            report.cssomSourceRuleCount = styleNode.sheet?.cssRules?.length || 0;
            report.cssomSelectorsValid = Array.from(styleNode.sheet?.cssRules || []).every(rule => rule.selectorText === "#" + rule.selectorText.slice(1) && rule.selectorText.startsWith("#"));
            report.cssomTargetElementsPresent = rules.every(item => !!document.getElementById(item[0]));
            report.cssomSourceRules = sourceSnapshot();

            linkNode = document.createElement("link");
            linkNode.rel = "stylesheet";
            linkNode.href = parserStylesheetUrl;
            let loadResult = await new Promise(resolve => {
                let settled = false;
                let timer = setTimeout(() => {
                    if(settled) return;
                    settled = true;
                    resolve("timeout");
                }, 2800);
                linkNode.addEventListener("load", () => {
                    if(settled) return;
                    settled = true;
                    clearTimeout(timer);
                    resolve("loaded");
                }, { once: true });
                linkNode.addEventListener("error", () => {
                    if(settled) return;
                    settled = true;
                    clearTimeout(timer);
                    resolve("error");
                }, { once: true });
                (document.head || document.documentElement).appendChild(linkNode);
            });
            report.parserStylesheetLoad = loadResult;
            try {
                report.parserCssRulesReadable = !!linkNode.sheet.cssRules;
            } catch(error) {
                report.parserCssRulesReadable = false;
                report.parserCssRulesError = error.name;
            }

            let selectors = workerCases.map(item => ".ldm-co253-rs-worker-" + item[0]).concat(cssomCases.map(item => "#" + cssomPrefix + item[0]));
            let output = [];
            let outputDeadline = Date.now() + 3000;
            while(!cancelled && Date.now() < outputDeadline) {
                output = collectOutputRules();
                if(selectors.every(selector => findRules(output, selector).length > 0)) break;
                await delay(50);
            }
            report.outputRuleCount = output.length;
            report.outputCases = [];
            for(let item of workerCases) {
                let selector = ".ldm-co253-rs-worker-" + item[0];
                let matches = findRules(output, selector);
                report.outputCases.push({
                    source: "parser-worker",
                    case: item[0],
                    rules: matches.map(rule => ({
                        selector: rule.selector,
                        declarations: selectDeclarations(rule.declarations, item[1]),
                        fullOrder: rule.declarations.map(value => value.property)
                    }))
                });
            }
            for(let item of cssomCases) {
                let selector = "#" + cssomPrefix + item[0];
                let matches = findRules(output, selector);
                report.outputCases.push({
                    source: "cssom",
                    case: item[0],
                    rules: matches.map(rule => ({
                        selector: rule.selector,
                        declarations: selectDeclarations(rule.declarations, item[1]),
                        fullOrder: rule.declarations.map(value => value.property)
                    }))
                });
            }
            report.computed = computedSnapshot(workerCases.map(item => ["ldm-co253-rs-worker-" + item[0], item[1]]).concat(cssomCases.map(item => [cssomPrefix + item[0], item[1]])));
        } catch(error) {
            report.error = String(error);
        } finally {
            window.removeEventListener(contentResponseEvent, onBuildResponse);
            window.removeEventListener(mainResponseEvent, onBuildResponse);
            removeNodes();
            report.elapsedMs = Date.now() - startedAt;
            api.result = report;
            window.__LDM_CO253_RESET_SUPPORT_ORDER_DIAG__ = api;
            console.log("[LDM CO253 RESET SUPPORT ORDER DIAGNOSTIC]", report);
        }
        return report;
    })();

    window.__LDM_CO253_RESET_SUPPORT_ORDER_DIAG__ = api;
    console.log("[LDM CO253 RESET SUPPORT ORDER DIAGNOSTIC] START", {
        host: location.hostname,
        expectedContentBuildId,
        expectedMainBuildId,
        timeoutMs: 1200 + 2800 + 3000
    });
    return api;
})();