(() => {
    let previous = window.__LDM_CO253_RESET_SUPPORT_PROBE__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261218-CO253";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let parserStylesheetUrl = "https://cdn.jsdelivr.net/gh/Mr-holysheep/public@016496c435acb8949013c77519e60cee18dd3154/tmp/LDM_CO253_Reset_Support_Parser_Fixture.css";
    let parserAssetUrl = new URL("./LDM_CO253_Reset_Support_Parser_Fixture.svg", parserStylesheetUrl).href;
    let token = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    let prefix = "ldm-co253-reset-" + token;
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let startedAt = Date.now();
    let cancelled = false;
    let styleNode = null;
    let linkNode = null;
    let fixtureRoot = null;
    let api = { promise: null, result: null, cleanup: null, token };
    let workerClasses = [
        "ldm-co253-rs-worker-bg-before",
        "ldm-co253-rs-worker-bg-after",
        "ldm-co253-rs-worker-bg-longhands",
        "ldm-co253-rs-worker-border-before",
        "ldm-co253-rs-worker-border-after",
        "ldm-co253-rs-worker-border-image-shorthand",
        "ldm-co253-rs-worker-border-longhands",
        "ldm-co253-rs-worker-outline-before",
        "ldm-co253-rs-worker-outline-after",
        "ldm-co253-rs-worker-vendor",
        "ldm-co253-rs-worker-raw-var",
        "ldm-co253-rs-worker-url"
    ];
    let cssomRules = [];
    let declarationCases = [];
    let orderCases = [];
    let computedCases = [];

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function readBuildId(event) {
        if(event.target !== window ||
            event.currentTarget !== window ||
            event.bubbles ||
            event.composed ||
            typeof event.detail !== "string") return null;
        try {
            let detail = JSON.parse(event.detail);
            return detail?.requestId === token && typeof detail.buildId === "string"
                ? detail.buildId
                : null;
        } catch(error) {
            return null;
        }
    }

    function onContentBuildResponse(event) {
        let value = readBuildId(event);
        if(value) api.actualContentBuildId = value;
    }

    function onMainBuildResponse(event) {
        let value = readBuildId(event);
        if(value) api.actualMainBuildId = value;
    }

    function supports(property, value) {
        try {
            return typeof CSS !== "undefined" && CSS.supports(property, value);
        } catch(error) {
            return false;
        }
    }

    function compactCss(value) {
        return String(value || "")
            .toLowerCase()
            .replace(/\\s+/g, " ")
            .replace(/\\s*([,()/])\\s*/g, "$1")
            .trim();
    }

    function isOutputSheet(sheet) {
        try {
            let first = sheet.cssRules?.[0];
            if(!first || typeof first.selectorText !== "string" || !first.style) return false;
            let prefixText = ':not(*)[data-ldm-output-sheet="';
            let selector = first.selectorText;
            if(!selector.startsWith(prefixText) || !selector.endsWith('"]')) return false;
            let marker = selector.slice(prefixText.length, -2);
            return /^ldm-output-sheet-v1-[a-z0-9-]+$/.test(marker) &&
                first.style.getPropertyValue("--ldm-output-sheet-marker").trim() === marker;
        } catch(error) {
            return false;
        }
    }

    function collectOutputRules() {
        let result = [];
        let sheets = [];
        let visitedRules = 0;

        function walk(rules, sheetIndex, path) {
            for(let i = 0; i < (rules?.length || 0); i++) {
                if(++visitedRules > 30000) return;
                let rule = rules[i];
                if(typeof rule.selectorText === "string" && rule.style) {
                    result.push({ rule, sheetIndex, path: path.concat(i), order: result.length });
                }
                try {
                    if(rule.cssRules?.length) walk(rule.cssRules, sheetIndex, path.concat(i));
                } catch(error) {}
            }
        }

        let adopted = [];
        try { adopted = Array.from(document.adoptedStyleSheets || []); } catch(error) {}
        for(let i = 0; i < adopted.length; i++) {
            let sheet = adopted[i];
            if(!isOutputSheet(sheet)) continue;
            sheets.push(sheet);
            try { walk(sheet.cssRules, sheets.length - 1, []); } catch(error) {}
        }
        return { rules: result, sheets };
    }

    function selectorMatches(rule, selector) {
        return typeof rule?.selectorText === "string" &&
            rule.selectorText.split(",").some(part => part.includes(selector));
    }

    function findOutputValues(output, selector, propertyNames) {
        let matches = [];
        for(let item of output.rules) {
            if(!selectorMatches(item.rule, selector)) continue;
            for(let property of propertyNames) {
                let value = item.rule.style.getPropertyValue(property);
                if(value !== "") {
                    matches.push({
                        property,
                        value,
                        priority: item.rule.style.getPropertyPriority(property),
                        order: item.order,
                        selectorText: item.rule.selectorText
                    });
                }
            }
        }
        return matches;
    }

    function firstOutputOrder(output, selector, propertyNames) {
        let matches = findOutputValues(output, selector, propertyNames);
        return matches.length ? Math.min(...matches.map(item => item.order)) : null;
    }

    function addDeclarationCase(source, selector, property, expected, supportValue, options = {}) {
        declarationCases.push({
            source,
            selector,
            property,
            expected,
            supportValue: supportValue || expected,
            mode: options.mode || "exact",
            aliases: options.aliases || [property],
            mandatory: options.mandatory === true,
            priority: options.priority || "",
            generatedAliasMustBeAbsent: options.generatedAliasMustBeAbsent === true
        });
    }

    function addOrderCase(source, selector, before, after, label) {
        orderCases.push({ source, selector, before, after, label });
    }

    function addComputedCase(source, elementId, property, expected, mode = "exact") {
        computedCases.push({ source, elementId, property, expected, mode });
    }

    function buildCssomRule(selector, declarations) {
        let parts = [];
        for(let declaration of declarations) {
            if(supports(declaration[0], declaration[1])) {
                parts.push(declaration[0] + ": " + declaration[1] + (declaration[2] ? " !important" : "") + ";");
            }
        }
        return parts.length ? selector + " { " + parts.join(" ") + " }" : "";
    }

    function createCssomFixture() {
        let cssomPrefix = prefix + "-cssom-";
        let urlValue = 'url("./LDM_CO253_Reset_Support_Parser_Fixture.svg")';
        let rules = [
            ["bg-before", [
                ["background-clip", "text"],
                ["background-blend-mode", "multiply"],
                ["background", "linear-gradient(45deg, #203040, #8090a0) center / 40px 40px no-repeat"]
            ]],
            ["bg-after", [
                ["background", "linear-gradient(45deg, #203040, #8090a0) center / 40px 40px no-repeat"],
                ["background-clip", "text"],
                ["background-blend-mode", "screen"]
            ]],
            ["bg-longhands", [
                ["background-attachment", "fixed"],
                ["background-origin", "content-box"],
                ["background-position", "12px 34px"],
                ["background-position-x", "right"],
                ["background-position-y", "bottom"],
                ["background-repeat", "space round"],
                ["background-repeat-x", "repeat"],
                ["background-repeat-y", "no-repeat"],
                ["background-size", "17px 19px", true]
            ]],
            ["border-before", [
                ["border-image-source", urlValue],
                ["border-image-slice", "20"],
                ["border-image-width", "2"],
                ["border-image-outset", "1"],
                ["border-image-repeat", "round"],
                ["border", "3px solid #304050"]
            ]],
            ["border-after", [
                ["border", "3px solid #304050"],
                ["border-image-source", urlValue],
                ["border-image-slice", "22"],
                ["border-image-width", "3"],
                ["border-image-outset", "2"],
                ["border-image-repeat", "repeat"]
            ]],
            ["border-image-shorthand", [
                ["border-image", "linear-gradient(45deg, #203040, #8090a0) 20 / 5px / 2px round"]
            ]],
            ["border-longhands", [
                ["border", "2px solid #304050"],
                ["border-width", "3px 4px"],
                ["border-style", "dashed dotted"],
                ["border-top-width", "9px"],
                ["border-left-style", "double"],
                ["border-block", "4px dashed #607080"],
                ["border-inline", "6px solid #708090"],
                ["border-block-width", "5px 6px"],
                ["border-inline-style", "dashed"],
                ["border-block-start-width", "8px"],
                ["border-inline-end-style", "double"]
            ]],
            ["outline-before", [
                ["outline-width", "9px"],
                ["outline-style", "dashed"],
                ["outline", "2px solid #405060"]
            ]],
            ["outline-after", [
                ["outline", "2px solid #405060"],
                ["outline-width", "9px"],
                ["outline-style", "dashed"]
            ]],
            ["vendor", [
                ["-webkit-background-clip", "text"],
                ["-webkit-background-origin", "content-box"],
                ["background", "linear-gradient(45deg, #203040, #8090a0)"]
            ]],
            ["raw-var", [
                ["--co253-clip-mode-" + token, "content-box"],
                ["background-clip", "var(--co253-clip-mode-" + token + ", padding-box)"]
            ]],
            ["url", [
                ["background-image", urlValue],
                ["border-image-source", urlValue],
                ["border-image-slice", "20"]
            ]]
        ];

        for(let item of rules) {
            let selector = "#" + cssomPrefix + item[0];
            let ruleText = buildCssomRule(selector, item[1]);
            if(ruleText) cssomRules.push(ruleText);
            let node = document.createElement("div");
            node.id = cssomPrefix + item[0];
            fixtureRoot.appendChild(node);
        }

        styleNode = document.createElement("style");
        styleNode.id = prefix + "-cssom-style";
        styleNode.textContent = cssomRules.join("\\n");
        (document.head || document.documentElement).appendChild(styleNode);

        return cssomPrefix;
    }

    function createWorkerFixtureElements() {
        for(let className of workerClasses) {
            let node = document.createElement("div");
            node.id = className;
            node.className = className;
            fixtureRoot.appendChild(node);
        }
    }

    function addAllDeclarationExpectations(cssomPrefix) {
        function addBoth(suffix, property, expected, supportValue, options = {}) {
            let cssomExpected = options.cssomExpected || expected;
            let cssomOptions = Object.assign({}, options);
            delete cssomOptions.cssomExpected;
            addDeclarationCase("parser-worker", ".ldm-co253-rs-worker-" + suffix, property, expected, supportValue, options);
            addDeclarationCase("cssom", "#" + cssomPrefix + suffix, property, cssomExpected, supportValue, cssomOptions);
        }

        addBoth("bg-before", "background-clip", "text", "text", { mandatory: true });
        addBoth("bg-before", "background-blend-mode", "multiply", "multiply", { mandatory: true });
        addBoth("bg-before", "background", "linear-gradient", "linear-gradient(45deg, #203040, #8090a0) center / 40px 40px no-repeat", { mode: "contains", mandatory: true });
        addBoth("bg-after", "background", "linear-gradient", "linear-gradient(45deg, #203040, #8090a0) center / 40px 40px no-repeat", { mode: "contains", mandatory: true });
        addBoth("bg-after", "background-clip", "text", "text", { mandatory: true });
        addBoth("bg-after", "background-blend-mode", "screen", "screen", { mandatory: true });

        for(let item of [
            ["background-attachment", "fixed"],
            ["background-origin", "content-box"],
            ["background-position", "12px 34px"],
            ["background-position-x", "right"],
            ["background-position-y", "bottom"],
            ["background-repeat", "space round"],
            ["background-repeat-x", "repeat"],
            ["background-repeat-y", "no-repeat"],
            ["background-size", "17px 19px"]
        ]) {
            addBoth("bg-longhands", item[0], item[1], item[1], {
                priority: item[0] === "background-size" ? "important" : ""
            });
        }

        for(let state of ["before", "after"]) {
            let selector = "border-" + state;
            let imageValue = parserAssetUrl;
            for(let item of [
                ["border-image-source", imageValue, 'url("./LDM_CO253_Reset_Support_Parser_Fixture.svg")', "url"],
                ["border-image-slice", state === "before" ? "20" : "22", state === "before" ? "20" : "22"],
                ["border-image-width", state === "before" ? "2" : "3", state === "before" ? "2" : "3"],
                ["border-image-outset", state === "before" ? "1" : "2", state === "before" ? "1" : "2"],
                ["border-image-repeat", state === "before" ? "round" : "repeat", state === "before" ? "round" : "repeat"]
            ]) {
                addBoth(selector, item[0], item[1], item[2], {
                    mode: item[3] === "url" ? "url" : "exact",
                    mandatory: item[0] === "border-image-source" || item[0] === "border-image-slice",
                    cssomExpected: item[3] === "url"
                        ? new URL("./LDM_CO253_Reset_Support_Parser_Fixture.svg", document.baseURI).href
                        : item[1]
                });
            }
        }

        addBoth("border-image-shorthand", "border-image", "linear-gradient", "linear-gradient(45deg, #203040, #8090a0) 20 / 5px / 2px round", { mode: "contains", mandatory: true });
        for(let item of [
            ["border-width", "3px 4px"],
            ["border-style", "dashed dotted"],
            ["border-top-width", "9px"],
            ["border-left-style", "double"],
            ["border-block", "dashed"],
            ["border-inline", "solid"],
            ["border-block-width", "5px 6px"],
            ["border-inline-style", "dashed"],
            ["border-block-start-width", "8px"],
            ["border-inline-end-style", "double"]
        ]) {
            addBoth("border-longhands", item[0], item[1], item[1], {
                mode: item[0] === "border-block" || item[0] === "border-inline" ? "contains" : "exact"
            });
        }

        for(let state of ["before", "after"]) {
            addBoth("outline-" + state, "outline-width", state === "before" ? "9px" : "9px", "9px");
            addBoth("outline-" + state, "outline-style", "dashed", "dashed");
            addBoth("outline-" + state, "outline", "2px solid", "2px solid #405060", { mode: "contains", mandatory: true });
        }

        addBoth("vendor", "-webkit-background-clip", "text", "text", {
            aliases: ["-webkit-background-clip", "background-clip"]
        });
        addBoth("vendor", "-webkit-background-origin", "content-box", "content-box", {
            aliases: ["-webkit-background-origin", "background-origin"]
        });

        let rawVarName = "--co253-clip-mode-" + token;
        addBoth("raw-var", "background-clip", "var(" + rawVarName + ", padding-box)", "var(" + rawVarName + ", padding-box)", {
            mode: "exact",
            generatedAliasMustBeAbsent: true,
            mandatory: true
        });

        for(let item of [
            ["background-image", parserAssetUrl, 'url("./LDM_CO253_Reset_Support_Parser_Fixture.svg")'],
            ["border-image-source", parserAssetUrl, 'url("./LDM_CO253_Reset_Support_Parser_Fixture.svg")']
        ]) {
            addBoth("url", item[0], item[1], item[2], {
                mode: "url",
                mandatory: true,
                cssomExpected: new URL("./LDM_CO253_Reset_Support_Parser_Fixture.svg", document.baseURI).href
            });
        }
    }

    function addOrderExpectations(cssomPrefix) {
        function addBoth(suffix, before, after, label) {
            addOrderCase("parser-worker", ".ldm-co253-rs-worker-" + suffix, before, after, label);
            addOrderCase("cssom", "#" + cssomPrefix + suffix, before, after, label);
        }

        addBoth("bg-before", ["background-clip", "background-blend-mode"], "background", "Background Longhand before Shorthand");
        addBoth("bg-after", "background", ["background-clip", "background-blend-mode"], "Background Longhand after Shorthand");
        addBoth("border-before", ["border-image-source", "border-image-slice", "border-image-width", "border-image-outset", "border-image-repeat"], "border", "Border Image members before Border Shorthand");
        addBoth("border-after", "border", ["border-image-source", "border-image-slice", "border-image-width", "border-image-outset", "border-image-repeat"], "Border Image members after Border Shorthand");
        addBoth("outline-before", ["outline-width", "outline-style"], "outline", "Outline Longhand before Shorthand");
        addBoth("outline-after", "outline", ["outline-width", "outline-style"], "Outline Longhand after Shorthand");
    }

    function addComputedExpectations(cssomPrefix) {
        function addBoth(suffix, property, expected, mode = "exact", cssomExpected = expected) {
            addComputedCase("parser-worker", "ldm-co253-rs-worker-" + suffix, property, expected, mode);
            addComputedCase("cssom", cssomPrefix + suffix, property, cssomExpected, mode);
        }

        addBoth("bg-before", "background-clip", "border-box");
        addBoth("bg-before", "background-blend-mode", "normal");
        addBoth("bg-after", "background-clip", "text");
        addBoth("bg-after", "background-blend-mode", "screen");
        addBoth("border-before", "border-image-source", "none");
        addBoth("border-before", "border-image-slice", "100%");
        addBoth("border-after", "border-image-source", parserAssetUrl, "contains",
            new URL("./LDM_CO253_Reset_Support_Parser_Fixture.svg", document.baseURI).href);
        addBoth("border-after", "border-image-slice", "22");
        addBoth("outline-before", "outline-width", "2px");
        addBoth("outline-before", "outline-style", "solid");
        addBoth("outline-after", "outline-width", "9px");
        addBoth("outline-after", "outline-style", "dashed");
        addBoth("border-longhands", "border-block-start-width", "8px");
        addBoth("border-longhands", "border-inline-end-style", "double");
    }

    function createFixtures() {
        fixtureRoot = document.createElement("div");
        fixtureRoot.id = prefix + "-fixtures";
        fixtureRoot.style.cssText = "position:fixed!important;left:-20000px!important;top:0!important;width:1px!important;height:1px!important;overflow:hidden!important;pointer-events:none!important;";
        (document.body || document.documentElement).appendChild(fixtureRoot);

        createWorkerFixtureElements();
        let cssomPrefix = createCssomFixture();
        linkNode = document.createElement("link");
        linkNode.rel = "stylesheet";
        linkNode.href = parserStylesheetUrl;
        linkNode.id = prefix + "-parser-link";
        api.stylesheetLoadPromise = new Promise(resolve => {
            let settled = false;
            let timeoutId = setTimeout(() => {
                if(settled) return;
                settled = true;
                resolve({ status: "timeout" });
            }, 5000);
            linkNode.addEventListener("load", () => {
                if(settled) return;
                settled = true;
                clearTimeout(timeoutId);
                resolve({ status: "loaded" });
            }, { once: true });
            linkNode.addEventListener("error", () => {
                if(settled) return;
                settled = true;
                clearTimeout(timeoutId);
                resolve({ status: "error" });
            }, { once: true });
        });
        (document.head || document.documentElement).appendChild(linkNode);

        addAllDeclarationExpectations(cssomPrefix);
        addOrderExpectations(cssomPrefix);
        addComputedExpectations(cssomPrefix);
        return cssomPrefix;
    }

    function evaluateDeclarationCase(output, test) {
        let supported = supports(test.property, test.supportValue);
        if(!supported) {
            return {
                source: test.source,
                selector: test.selector,
                property: test.property,
                status: test.mandatory ? "FAIL" : "SKIP",
                reason: "browser-does-not-support-property-value",
                pass: !test.mandatory
            };
        }

        let matches = findOutputValues(output, test.selector, test.aliases);
        let match = matches.find(item => {
            if(test.mode === "contains") {
                return compactCss(item.value).includes(compactCss(test.expected));
            }
            if(test.mode === "url") return item.value.includes(test.expected);
            return compactCss(item.value) === compactCss(test.expected);
        });
        let generatedAliasFound = matches.some(item => /--ldm-[a-z0-9]+-(?:nc-)?v\\d+/i.test(item.value));
        let priorityMatch = !test.priority || matches.some(item => item.priority === test.priority);
        let checks = {
            outputDeclarationFound: !!match,
            valueMatches: !!match,
            priorityMatches: priorityMatch,
            resetValueHasNoGeneratedAlias: !test.generatedAliasMustBeAbsent || !generatedAliasFound
        };
        let pass = Object.values(checks).every(Boolean);
        return {
            source: test.source,
            selector: test.selector,
            property: test.property,
            expected: test.expected,
            actualValues: matches.map(item => ({
                property: item.property,
                value: item.value,
                priority: item.priority,
                order: item.order
            })),
            checks,
            pass,
            status: pass ? "PASS" : "FAIL"
        };
    }

    function evaluateOrderCase(output, test) {
        function indexOfProperty(property) {
            let values = findOutputValues(output, test.selector, [property]);
            return values.length ? Math.min(...values.map(item => item.order)) : null;
        }

        let beforeProperties = Array.isArray(test.before) ? test.before : [test.before];
        let afterProperties = Array.isArray(test.after) ? test.after : [test.after];
        let beforeIndices = beforeProperties.map(indexOfProperty);
        let afterIndices = afterProperties.map(indexOfProperty);
        let missing = beforeIndices.concat(afterIndices).some(value => value === null);
        let maxBefore = beforeIndices.length ? Math.max(...beforeIndices.filter(Number.isFinite)) : null;
        let minAfter = afterIndices.length ? Math.min(...afterIndices.filter(Number.isFinite)) : null;
        let pass = !missing && maxBefore < minAfter;
        return {
            source: test.source,
            selector: test.selector,
            case: test.label,
            before: beforeProperties.map((property, index) => ({ property, order: beforeIndices[index] })),
            after: afterProperties.map((property, index) => ({ property, order: afterIndices[index] })),
            pass,
            status: pass ? "PASS" : "FAIL"
        };
    }

    function evaluateComputedCase(test) {
        let element = document.getElementById(test.elementId);
        if(!element) return { source: test.source, elementId: test.elementId, property: test.property, pass: false, status: "FAIL", reason: "fixture-element-missing" };
        let actual = getComputedStyle(element).getPropertyValue(test.property);
        let pass = test.mode === "contains"
            ? actual.includes(test.expected)
            : compactCss(actual) === compactCss(test.expected);
        return {
            source: test.source,
            elementId: test.elementId,
            property: test.property,
            expected: test.expected,
            actual,
            pass,
            status: pass ? "PASS" : "FAIL"
        };
    }

    function readCrossOriginCssomState() {
        let state = { sheetAvailable: !!linkNode?.sheet, cssRulesReadable: false, cssRulesError: null };
        try {
            state.cssRulesReadable = !!linkNode.sheet.cssRules;
        } catch(error) {
            state.cssRulesError = error.name + ": " + error.message;
        }
        return state;
    }

    function removeNodes() {
        if(linkNode?.isConnected) linkNode.remove();
        if(styleNode?.isConnected) styleNode.remove();
        if(fixtureRoot?.isConnected) fixtureRoot.remove();
    }

    function cleanupListeners() {
        window.removeEventListener(contentResponseEvent, onContentBuildResponse);
        window.removeEventListener(mainResponseEvent, onMainBuildResponse);
    }

    function cleanup() {
        if(cancelled) return;
        cancelled = true;
        cleanupListeners();
        removeNodes();
    }

    async function removeFixtureAndWait() {
        removeNodes();
        let deadline = Date.now() + 2500;
        while(Date.now() < deadline) {
            let output = collectOutputRules();
            let remains = output.rules.some(item =>
                item.rule.selectorText.includes(prefix + "-") ||
                workerClasses.some(name => item.rule.selectorText.includes(name))
            );
            if(!remains) return true;
            await delay(40);
        }
        return false;
    }

    api.cleanup = cleanup;
    api.promise = (async () => {
        let report = {
            test: "CO253 Reset Support Property Runtime Probe",
            expectedContentBuildId,
            expectedMainBuildId,
            parserStylesheetUrl,
            parserAssetUrl,
            host: location.hostname,
            startedAt: new Date(startedAt).toISOString(),
            declarationCases: [],
            orderCases: [],
            computedCases: [],
            errors: [],
            checks: {}
        };

        try {
            window.addEventListener(contentResponseEvent, onContentBuildResponse);
            window.addEventListener(mainResponseEvent, onMainBuildResponse);
            window.dispatchEvent(new CustomEvent(contentRequestEvent, {
                detail: token,
                bubbles: false,
                composed: false
            }));
            window.dispatchEvent(new CustomEvent(mainRequestEvent, {
                detail: token,
                bubbles: false,
                composed: false
            }));

            let handshakeDeadline = Date.now() + 1200;
            while(!cancelled &&
                (!api.actualContentBuildId || !api.actualMainBuildId) &&
                Date.now() < handshakeDeadline) {
                await delay(20);
            }

            report.actualContentBuildId = api.actualContentBuildId || null;
            report.actualMainBuildId = api.actualMainBuildId || null;
            report.checks.contentBuildMatches = report.actualContentBuildId === expectedContentBuildId;
            report.checks.mainBuildMatches = report.actualMainBuildId === expectedMainBuildId;
            if(!report.checks.contentBuildMatches || !report.checks.mainBuildMatches) {
                throw new Error("Build ID mismatch. Expected CO253 Content / MA15 MAIN; no fixture was inserted.");
            }

            let cssomPrefix = createFixtures();
            let loadResult = await api.stylesheetLoadPromise;
            report.parserStylesheetLoad = loadResult;
            report.crossOriginCssom = readCrossOriginCssomState();
            report.checks.parserStylesheetLoaded = loadResult.status === "loaded";
            report.checks.parserStylesheetCrossOriginBlocked =
                report.crossOriginCssom.cssRulesError?.startsWith("SecurityError") === true;
            if(!report.checks.parserStylesheetLoaded) {
                throw new Error("Cross-origin Parser Worker fixture stylesheet did not load.");
            }
            if(!report.checks.parserStylesheetCrossOriginBlocked) {
                throw new Error("Fixture stylesheet is not CSSOM-blocked; Parser Worker path is not isolated.");
            }

            let requiredCases = declarationCases.filter(test => test.mandatory && supports(test.property, test.supportValue));
            let deadline = Date.now() + 6500;
            let output = { rules: [], sheets: [] };
            let missingRequired = [];
            while(!cancelled && Date.now() < deadline) {
                output = collectOutputRules();
                missingRequired = requiredCases.filter(test =>
                    !findOutputValues(output, test.selector, test.aliases).length
                );
                if(!missingRequired.length) break;
                await delay(60);
            }

            report.outputSheetCount = output.sheets.length;
            report.outputRuleCount = output.rules.length;
            report.missingRequiredDeclarations = missingRequired.map(test => ({
                source: test.source,
                selector: test.selector,
                property: test.property
            }));
            report.checks.outputSheetsDetected = output.sheets.length > 0;
            report.checks.requiredDeclarationsBuilt = missingRequired.length === 0;
            if(!report.checks.outputSheetsDetected || !report.checks.requiredDeclarationsBuilt) {
                throw new Error("Required CO253 Output declarations did not finish building.");
            }

            report.declarationCases = declarationCases.map(test => evaluateDeclarationCase(output, test));
            report.orderCases = orderCases.map(test => evaluateOrderCase(output, test));
            report.computedCases = computedCases.map(test => evaluateComputedCase(test));
            report.checks.allDeclarationCasesPassed = report.declarationCases.every(test => test.pass);
            report.checks.allOrderCasesPassed = report.orderCases.every(test => test.pass);
            report.checks.allComputedCasesPassed = report.computedCases.every(test => test.pass);

            report.skippedDeclarationCount = report.declarationCases.filter(test => test.status === "SKIP").length;
            report.summary = {
                declarationPass: report.declarationCases.filter(test => test.status === "PASS").length,
                declarationFail: report.declarationCases.filter(test => test.status === "FAIL").length,
                declarationSkip: report.skippedDeclarationCount,
                declarationTotal: report.declarationCases.length,
                orderPass: report.orderCases.filter(test => test.pass).length,
                orderFail: report.orderCases.filter(test => !test.pass).length,
                orderTotal: report.orderCases.length,
                computedPass: report.computedCases.filter(test => test.pass).length,
                computedFail: report.computedCases.filter(test => !test.pass).length,
                computedTotal: report.computedCases.length
            };
            report.pass = Object.values(report.checks).every(Boolean);
        } catch(error) {
            report.error = String(error);
            report.errors.push(String(error));
        } finally {
            cleanupListeners();
            report.cleanupVerified = await removeFixtureAndWait();
            report.elapsedMs = Date.now() - startedAt;
            report.pass = report.pass === true && report.cleanupVerified === true;
            api.result = report;
            window.__LDM_CO253_RESET_SUPPORT_PROBE__ = api;
            console.log("[LDM CO253 RESET SUPPORT PROBE]", report);
            console.table(report.declarationCases.map(item => ({
                source: item.source,
                selector: item.selector,
                property: item.property,
                status: item.status,
                actual: item.actualValues?.map(value => value.value).join(" | ") || item.reason || ""
            })));
            console.table(report.orderCases.map(item => ({
                source: item.source,
                case: item.case,
                pass: item.pass,
                before: JSON.stringify(item.before),
                after: JSON.stringify(item.after)
            })));
            console.table(report.computedCases.map(item => ({
                source: item.source,
                element: item.elementId,
                property: item.property,
                pass: item.pass,
                expected: item.expected,
                actual: item.actual
            })));
            console.log("[LDM CO253 RESET SUPPORT PROBE] " + (report.pass ? "ALL PASS" : "HAS FAILURES"));
            return report;
        }
    })();

    window.__LDM_CO253_RESET_SUPPORT_PROBE__ = api;
    console.log("[LDM CO253 RESET SUPPORT PROBE] START", {
        host: location.hostname,
        expectedContentBuildId,
        expectedMainBuildId,
        parserStylesheetUrl,
        cssomCaseCount: 11,
        timeoutMs: 5000 + 6500
    });
    return api;
})();
