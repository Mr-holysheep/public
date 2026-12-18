(() => {
    let previous = window.__LDM_CO252_COLOR_FUNCTION_VARIABLE_PROBE__;
    if(previous?.cleanup) previous.cleanup();

    let expectedContentBuildId = "LDM-CONTENT-20261218-CO252";
    let expectedMainBuildId = "LDM-MAIN-202612172247-MA15";
    let token = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    let prefix = "ldm-co252-probe-" + token;
    let contentRequestEvent = "ldm-content-build-id-query-v1-event";
    let contentResponseEvent = "ldm-content-build-id-response-v1-event";
    let mainRequestEvent = "ldm-main-build-id-query-v1-event";
    let mainResponseEvent = "ldm-main-build-id-response-v1-event";
    let startedAt = Date.now();
    let cancelled = false;
    let styleNode = null;
    let fixtureRoot = null;
    let api = { promise: null, result: null, cleanup: null, token };

    let names = {
        comma: "--" + prefix + "-channels-comma",
        space: "--" + prefix + "-channels-space",
        alpha: "--" + prefix + "-alpha",
        red: "--" + prefix + "-red",
        green: "--" + prefix + "-green",
        blue: "--" + prefix + "-blue",
        hsl: "--" + prefix + "-hsl",
        h: "--" + prefix + "-h",
        s: "--" + prefix + "-s",
        l: "--" + prefix + "-l",
        oklch: "--" + prefix + "-oklch",
        mixA: "--" + prefix + "-mix-a",
        mixB: "--" + prefix + "-mix-b",
        relative: "--" + prefix + "-relative-base",
        missing: "--" + prefix + "-missing-channel"
    };

    let cases = [
        { id: "definition-rgb-single-comma-vector", mode: "definition", value: "rgb(var(" + names.comma + "))", aliasUse: true, aliasDefinition: true, compare: "rgb" },
        { id: "definition-rgb-single-space-vector", mode: "definition", value: "rgb(var(" + names.space + "))", aliasUse: true, aliasDefinition: true, compare: "rgb" },
        { id: "definition-rgb-vector-fallback", mode: "definition", value: "rgb(var(" + names.missing + ", 48 50 51))", aliasUse: true, aliasDefinition: true, compare: "rgb" },
        { id: "definition-rgb-space-alpha-slash", mode: "definition", value: "rgb(var(" + names.space + ") / var(" + names.alpha + ", 1))", aliasUse: true, aliasDefinition: true, compare: "alpha", alphaName: names.alpha },
        { id: "definition-rgba-comma-alpha", mode: "definition", value: "rgba(var(" + names.comma + "), var(" + names.alpha + ", 1))", aliasUse: true, aliasDefinition: true, compare: "alpha", alphaName: names.alpha },
        { id: "definition-rgba-slash-alpha", mode: "definition", value: "rgba(var(" + names.space + ") / var(" + names.alpha + ", 1))", aliasUse: true, aliasDefinition: true, compare: "alpha", alphaName: names.alpha },
        { id: "definition-rgb-tuple-fallback-alpha", mode: "definition", value: "rgb(var(" + names.missing + ", 48 50 51) / var(" + names.alpha + ", 1))", aliasUse: true, aliasDefinition: true, compare: "alpha", alphaName: names.alpha },
        { id: "definition-literal-alpha-legacy-comma", mode: "definition", value: "rgba(48, 50, 51, var(" + names.alpha + ", 1))", aliasUse: true, aliasDefinition: true, compare: "alpha", alphaName: names.alpha },
        { id: "definition-literal-alpha-modern-slash", mode: "definition", value: "rgb(48 50 51 / var(" + names.alpha + ", 1))", aliasUse: true, aliasDefinition: true, compare: "alpha", alphaName: names.alpha },
        { id: "direct-rgb-vector-variable", mode: "direct", value: "rgb(var(" + names.space + "))", aliasUse: true, aliasDefinition: false, compare: "rgb" },
        { id: "direct-literal-alpha-legacy-comma", mode: "direct", value: "rgba(48, 50, 51, var(" + names.alpha + ", 1))", aliasUse: false, aliasDefinition: false, compare: "alpha", alphaName: names.alpha },
        { id: "direct-literal-alpha-modern-slash", mode: "direct", value: "rgb(48 50 51 / var(" + names.alpha + ", 1))", aliasUse: false, aliasDefinition: false, compare: "alpha", alphaName: names.alpha },
        { id: "nested-custom-property-chain", mode: "nested", value: "rgba(48, 50, 51, var(" + names.alpha + ", 1))", aliasUse: true, aliasDefinition: true, compare: "alpha", alphaName: names.alpha },
        { id: "noncolor-background-alpha-definition", mode: "definition", property: "background-color", value: "rgba(48, 50, 51, var(" + names.alpha + ", 1))", aliasUse: true, aliasDefinition: true, compare: "alpha-background", alphaName: names.alpha },
        { id: "definition-hsl-single-variable", mode: "definition", value: "hsl(var(" + names.hsl + "))", aliasUse: true, aliasDefinition: true, compare: "hsl" },
        { id: "definition-oklch-single-variable", mode: "definition", value: "oklch(var(" + names.oklch + "))", aliasUse: true, aliasDefinition: true, compare: "oklch" },
        { id: "direct-color-mix-multiple-variables", mode: "direct", value: "color-mix(in srgb, var(" + names.mixA + ") 50%, var(" + names.mixB + ") 50%)", aliasUse: true, aliasDefinition: false, compare: "mix" },
        { id: "direct-relative-rgb-from-variable", mode: "direct", value: "rgb(from var(" + names.relative + ") r g b)", aliasUse: true, aliasDefinition: false, compare: "relative" },
        { id: "unsupported-definition-rgb-three-channels", mode: "definition", value: "rgb(var(" + names.red + "), var(" + names.green + "), var(" + names.blue + "))", aliasUse: false, aliasDefinition: false, compare: "raw", rawValue: true },
        { id: "unsupported-definition-rgba-four-channels", mode: "definition", value: "rgba(var(" + names.red + "), var(" + names.green + "), var(" + names.blue + "), var(" + names.alpha + "))", aliasUse: false, aliasDefinition: false, compare: "raw-alpha", rawValue: true },
        { id: "unsupported-definition-rgb-three-channel-fallbacks", mode: "definition", value: "rgb(var(" + names.red + ", 48), var(" + names.green + ", 50), var(" + names.blue + ", 51))", aliasUse: false, aliasDefinition: false, compare: "raw", rawValue: true },
        { id: "unsupported-definition-hsl-three-channels", mode: "definition", value: "hsl(var(" + names.h + "), var(" + names.s + "), var(" + names.l + "))", aliasUse: false, aliasDefinition: false, compare: "raw-hsl", rawValue: true },
        { id: "unsupported-direct-rgb-three-channels", mode: "direct", value: "rgb(var(" + names.red + "), var(" + names.green + "), var(" + names.blue + "))", aliasUse: false, aliasDefinition: false, compare: "raw", rawValue: true },
        { id: "unsupported-direct-rgba-four-channels", mode: "direct", value: "rgba(var(" + names.red + "), var(" + names.green + "), var(" + names.blue + "), var(" + names.alpha + "))", aliasUse: false, aliasDefinition: false, compare: "raw-alpha", rawValue: true },
        { id: "unsupported-direct-hsl-three-channels", mode: "direct", value: "hsl(var(" + names.h + "), var(" + names.s + "), var(" + names.l + "))", aliasUse: false, aliasDefinition: false, compare: "raw-hsl", rawValue: true }
    ];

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

    function cleanupNodes() {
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
        cleanupNodes();
    }

    function parseComputedColor(value) {
        if(typeof value !== "string") return null;
        let match = value.match(/^rgba?\((.*)\)$/i);
        let isSrgb = false;
        if(!match) {
            match = value.match(/^color\(srgb\s+([^)]*)\)$/i);
            isSrgb = !!match;
        }
        if(!match) return null;
        let numbers = match[1].match(/[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?/gi);
        if(!numbers || numbers.length < 3) return null;
        let channels = [
            Number(numbers[0]),
            Number(numbers[1]),
            Number(numbers[2])
        ];
        if(isSrgb) channels = channels.map(value => value * 255);
        return [
            channels[0],
            channels[1],
            channels[2],
            !isSrgb && numbers.length > 3 ? Number(numbers[3]) : 1
        ];
    }

    function sameColor(actual, expected) {
        if(!actual || !expected) return false;
        return Math.abs(actual[0] - expected[0]) <= 1.5 &&
            Math.abs(actual[1] - expected[1]) <= 1.5 &&
            Math.abs(actual[2] - expected[2]) <= 1.5 &&
            Math.abs(actual[3] - expected[3]) <= 0.02;
    }

    function compactCss(value) {
        return String(value || "")
            .toLowerCase()
            .replace(/\s+/g, " ")
            .replace(/\s*([,()/])\s*/g, "$1")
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
                    result.push({ rule, sheetIndex, path: path.concat(i) });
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

    function findRulesById(output, id) {
        let marker = "#" + id;
        return output.rules.filter(item =>
            item.rule.selectorText.split(",").some(part => part.includes(marker))
        ).map(item => item.rule);
    }

    function isGeneratedAliasName(name) {
        return /^--ldm-[a-z0-9]+-(?:nc-)?v\d+$/i.test(name);
    }

    function containsGeneratedAliasReference(value) {
        return /--ldm-[a-z0-9]+-(?:nc-)?v\d+/i.test(String(value || ""));
    }

    function readRuleStyles(rules) {
        let propertyValues = {};
        let aliasDefinitions = new Map();
        for(let rule of rules) {
            for(let i = 0; i < rule.style.length; i++) {
                let name = rule.style.item(i);
                let value = rule.style.getPropertyValue(name);
                if(!propertyValues[name]) propertyValues[name] = [];
                propertyValues[name].push(value);
                if(isGeneratedAliasName(name)) {
                    aliasDefinitions.set(name + "\u0000" + value, { name, value });
                }
            }
        }
        return {
            propertyValues,
            aliasDefinitions: [...aliasDefinitions.values()]
        };
    }

    function buildStyleText() {
        let lines = [];
        lines.push(":root {");
        lines.push("  " + names.comma + ": 48, 50, 51;");
        lines.push("  " + names.space + ": 48 50 51;");
        lines.push("  " + names.alpha + ": 0.65;");
        lines.push("  " + names.red + ": 48;");
        lines.push("  " + names.green + ": 50;");
        lines.push("  " + names.blue + ": 51;");
        lines.push("  " + names.hsl + ": 210, 12%, 20%;");
        lines.push("  " + names.h + ": 210;");
        lines.push("  " + names.s + ": 12%;");
        lines.push("  " + names.l + ": 20%;");
        lines.push("  " + names.oklch + ": 0.55 0.06 250;");
        lines.push("  " + names.mixA + ": #303233;");
        lines.push("  " + names.mixB + ": #607080;");
        lines.push("  " + names.relative + ": #303233;");
        lines.push("}");
        lines.push("#" + prefix + "-base-rgb { color: #303233; }");
        lines.push("#" + prefix + "-base-alpha { color: rgba(48, 50, 51, 0.65); }");
        lines.push("#" + prefix + "-base-alpha-background { background-color: rgba(48, 50, 51, 0.65); }");
        lines.push("#" + prefix + "-base-hsl { color: hsl(210, 12%, 20%); }");
        lines.push("#" + prefix + "-base-oklch { color: oklch(0.55 0.06 250); }");
        lines.push("#" + prefix + "-base-mix { color: color-mix(in srgb, #303233 50%, #607080 50%); }");
        lines.push("#" + prefix + "-base-relative { color: rgb(from #303233 r g b); }");

        for(let test of cases) {
            test.elementId = prefix + "-" + test.id;
            let selector = "#" + test.elementId;
            let property = test.property || "color";
            if(test.mode === "definition") {
                test.variableName = "--" + prefix + "-" + test.id + "-value";
                lines.push(selector + " { " + test.variableName + ": " + test.value + "; " +
                    property + ": var(" + test.variableName + "); }");
            } else if(test.mode === "nested") {
                test.innerVariableName = "--" + prefix + "-" + test.id + "-inner";
                test.variableName = "--" + prefix + "-" + test.id + "-outer";
                lines.push(selector + " { " + test.innerVariableName + ": " + test.value + "; " +
                    test.variableName + ": var(" + test.innerVariableName + "); color: var(" +
                    test.variableName + "); }");
            } else {
                lines.push(selector + " { " + property + ": " + test.value + "; }");
            }
        }
        return lines.join("\n");
    }

    function getBaselineColors() {
        let root = document.getElementById(prefix + "-fixtures");
        if(!root) return null;
        let ids = {
            rgb: prefix + "-base-rgb",
            alpha: prefix + "-base-alpha",
            "alpha-background": prefix + "-base-alpha-background",
            hsl: prefix + "-base-hsl",
            oklch: prefix + "-base-oklch",
            mix: prefix + "-base-mix",
            relative: prefix + "-base-relative"
        };
        let output = {};
        for(let key of Object.keys(ids)) {
            let element = document.getElementById(ids[key]);
            if(!element) continue;
            let property = key === "alpha-background" ? "background-color" : "color";
            let computed = getComputedStyle(element).getPropertyValue(property);
            output[key] = parseComputedColor(computed);
            output[key + "Text"] = compactCss(computed);
        }
        return output;
    }

    function buildCaseResult(test, rules, baselines) {
        let property = test.property || "color";
        let styleInfo = readRuleStyles(rules);
        let propertyValues = styleInfo.propertyValues[property] || [];
        let outputValue = test.aliasUse
            ? propertyValues.find(containsGeneratedAliasReference) || propertyValues[0] || ""
            : propertyValues.find(value => !containsGeneratedAliasReference(value)) ||
                propertyValues[0] || "";
        let aliasUse = containsGeneratedAliasReference(outputValue);
        let hasAliasDefinition = styleInfo.aliasDefinitions.length > 0;
        let element = document.getElementById(test.elementId);
        let computed = element
            ? getComputedStyle(element).getPropertyValue(property)
            : "";
        let computedColor = parseComputedColor(computed);
        let expectedColor = null;

        if(test.compare === "raw") expectedColor = [48, 50, 51, 1];
        else if(test.compare === "raw-alpha") expectedColor = [48, 50, 51, 0.65];
        else if(test.compare === "raw-hsl") expectedColor = [45, 51, 57, 1];
        else if(test.compare === "alpha-background") expectedColor = baselines["alpha-background"];
        else if(test.compare === "relative") expectedColor = baselines.rgb;
        else expectedColor = baselines[test.compare];

        let computedMatch = test.compare === "mix"
            ? !!baselines.mixText && compactCss(computed) === baselines.mixText
            : sameColor(computedColor, expectedColor);
        let aliasUseMatch = aliasUse === test.aliasUse;
        let aliasDefinitionMatch = test.aliasDefinition === undefined ||
            hasAliasDefinition === test.aliasDefinition;
        let alphaPreserved = test.alphaName
            ? styleInfo.aliasDefinitions.some(item =>
                item.value.toLowerCase().includes("var(" + test.alphaName.toLowerCase())
            ) || outputValue.toLowerCase().includes("var(" + test.alphaName.toLowerCase())
            : null;
        let alphaPreservedMatch = !test.alphaName || alphaPreserved === true;
        let sourceDefinitionOutputCount = test.variableName
            ? (styleInfo.propertyValues[test.variableName] || []).length
            : 0;
        let variableValuePreserved = null;
        if(test.rawValue && test.mode === "definition") {
            variableValuePreserved = sourceDefinitionOutputCount === 0 &&
                styleInfo.aliasDefinitions.length === 0 &&
                compactCss(outputValue) === compactCss("var(" + test.variableName + ")");
        } else if(test.rawValue && test.mode === "direct") {
            variableValuePreserved = compactCss(outputValue) === compactCss(test.value);
        }

        let checks = {
            outputRuleFound: rules.length > 0,
            aliasUseMatchesExpectation: aliasUseMatch,
            aliasDefinitionMatchesExpectation: aliasDefinitionMatch,
            alphaVariablePreserved: alphaPreservedMatch,
            rawUnsupportedValuePreserved: !test.rawValue || variableValuePreserved === true,
            computedColorMatchesExpectation: computedMatch
        };
        let pass = Object.values(checks).every(Boolean);

        return {
            id: test.id,
            type: test.mode,
            property,
            sourceValue: test.value,
            outputValue,
            outputValueCandidates: propertyValues,
            matchedRuleCount: rules.length,
            aliasUse,
            aliasDefinitionCount: styleInfo.aliasDefinitions.length,
            aliasDefinitions: styleInfo.aliasDefinitions,
            sourceDefinitionOutputCount,
            computed,
            expectedComputed: expectedColor,
            checks,
            pass
        };
    }

    function createFixtures() {
        styleNode = document.createElement("style");
        styleNode.id = prefix + "-style";
        styleNode.textContent = buildStyleText();

        fixtureRoot = document.createElement("div");
        fixtureRoot.id = prefix + "-fixtures";
        fixtureRoot.style.cssText = "position:fixed!important;left:-20000px!important;top:0!important;width:1px!important;height:1px!important;overflow:hidden!important;pointer-events:none!important;";

        let baselineIds = [
            prefix + "-base-rgb",
            prefix + "-base-alpha",
            prefix + "-base-alpha-background",
            prefix + "-base-hsl",
            prefix + "-base-oklch",
            prefix + "-base-mix",
            prefix + "-base-relative"
        ];
        for(let id of baselineIds) {
            let node = document.createElement("div");
            node.id = id;
            fixtureRoot.appendChild(node);
        }
        for(let test of cases) {
            let node = document.createElement("div");
            node.id = test.elementId;
            fixtureRoot.appendChild(node);
        }
        (document.head || document.documentElement).appendChild(styleNode);
        (document.body || document.documentElement).appendChild(fixtureRoot);
    }

    function removeFixtureAndWait() {
        cleanupNodes();
        let deadline = Date.now() + 2500;
        return (async () => {
            while(Date.now() < deadline) {
                let output = collectOutputRules();
                let remains = output.rules.some(item =>
                    item.rule.selectorText.includes(prefix + "-")
                );
                if(!remains) return true;
                await delay(40);
            }
            return false;
        })();
    }

    api.cleanup = cleanup;
    api.promise = (async () => {
        let report = {
            test: "CO252 CSS Color Function Variable Structure Runtime Probe",
            expectedContentBuildId,
            expectedMainBuildId,
            host: location.hostname,
            caseCount: cases.length,
            startedAt: new Date(startedAt).toISOString(),
            checks: {},
            cases: [],
            errors: []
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

            let handshakeDeadline = Date.now() + 1000;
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
                throw new Error("Build ID mismatch. Expected CO252 Content / MA15 MAIN; no fixture was inserted.");
            }

            createFixtures();

            let deadline = Date.now() + 7000;
            let output = { rules: [], sheets: [] };
            let missingIds = [];
            while(!cancelled && Date.now() < deadline) {
                output = collectOutputRules();
                missingIds = cases
                    .map(test => test.elementId)
                    .filter(id => !findRulesById(output, id).length);
                let baselineIds = [
                    prefix + "-base-rgb",
                    prefix + "-base-alpha",
                    prefix + "-base-alpha-background",
                    prefix + "-base-hsl",
                    prefix + "-base-oklch",
                    prefix + "-base-mix",
                    prefix + "-base-relative"
                ];
                let missingBaselines = baselineIds.filter(id => !findRulesById(output, id).length);
                if(!missingIds.length && !missingBaselines.length) break;
                await delay(50);
            }

            report.checks.outputSheetsDetected = output.sheets.length > 0;
            report.checks.allCaseRulesBuilt = missingIds.length === 0;
            report.missingCaseRuleIds = missingIds;
            report.outputSheetCount = output.sheets.length;
            report.outputRuleCount = output.rules.length;
            if(!report.checks.outputSheetsDetected || !report.checks.allCaseRulesBuilt) {
                throw new Error("CO252 Output rules did not finish building before timeout.");
            }

            let baselines = getBaselineColors();
            report.baselines = baselines;
            report.cases = cases.map(test => {
                let rules = findRulesById(output, test.elementId);
                return buildCaseResult(test, rules, baselines);
            });
            report.summary = {
                passCount: report.cases.filter(item => item.pass).length,
                failCount: report.cases.filter(item => !item.pass).length,
                total: report.cases.length
            };
            report.checks.allCasesPassed = report.summary.failCount === 0;
            report.pass = Object.values(report.checks).every(Boolean) && report.checks.allCasesPassed;
        } catch(error) {
            report.error = String(error);
            report.errors.push(String(error));
        } finally {
            cleanupListeners();
            report.cleanupVerified = await removeFixtureAndWait();
            report.elapsedMs = Date.now() - startedAt;
            report.pass = report.pass === true && report.cleanupVerified === true;
            api.result = report;
            window.__LDM_CO252_COLOR_FUNCTION_VARIABLE_PROBE__ = api;
            console.log("[LDM CO252 COLOR FUNCTION VARIABLE PROBE]", report);
            console.table(report.cases.map(item => ({
                case: item.id,
                pass: item.pass,
                aliasUse: item.aliasUse,
                aliasDefinitions: item.aliasDefinitionCount,
                output: item.outputValue,
                computed: item.computed
            })));
            console.log("[LDM CO252 COLOR FUNCTION VARIABLE PROBE] " +
                (report.pass ? "ALL PASS" : "HAS FAILURES"));
            return report;
        }
    })();

    window.__LDM_CO252_COLOR_FUNCTION_VARIABLE_PROBE__ = api;
    console.log("[LDM CO252 COLOR FUNCTION VARIABLE PROBE] START", {
        host: location.hostname,
        expectedContentBuildId,
        expectedMainBuildId,
        cases: cases.length,
        timeoutMs: 7000
    });
    return api;
})();