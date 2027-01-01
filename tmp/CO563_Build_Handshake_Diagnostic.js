// Run in the DevTools Main World Console.
console.log("[LDM CO563] Build handshake diagnostic started.");
(() => {
    let requestId = "CO563-HANDSHAKE-DIAG-" + Date.now();
    let mainResponse = null;
    let contentResponse = null;
    let parse = value => {
        try { return JSON.parse(value); } catch(error) { return { raw: String(value), parseError: String(error) }; }
    };
    let onMain = event => {
        mainResponse = {
            targetIsWindow: event.target === window,
            currentTargetIsWindow: event.currentTarget === window,
            bubbles: event.bubbles,
            composed: event.composed,
            detail: parse(event.detail)
        };
        console.log("[LDM CO563] MAIN handshake response received.", mainResponse);
    };
    let onContent = event => {
        contentResponse = {
            targetIsWindow: event.target === window,
            currentTargetIsWindow: event.currentTarget === window,
            bubbles: event.bubbles,
            composed: event.composed,
            detail: parse(event.detail)
        };
        console.log("[LDM CO563] CONTENT handshake response received.", contentResponse);
    };
    let onError = event => console.error("[LDM CO563] Window error during diagnostic.", event.message, event.error);
    let onRejection = event => console.error("[LDM CO563] Unhandled rejection during diagnostic.", event.reason);
    window.addEventListener("ldm-main-build-id-response-v1-event", onMain);
    window.addEventListener("ldm-content-build-id-response-v1-event", onContent);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    let mainDispatchResult = false;
    let contentDispatchResult = false;
    let dispatchError = null;
    try {
        mainDispatchResult = window.dispatchEvent(new CustomEvent("ldm-main-build-id-query-v1-event", {
            detail: requestId,
            bubbles: false,
            composed: false
        }));
        contentDispatchResult = window.dispatchEvent(new CustomEvent("ldm-content-build-id-query-v1-event", {
            detail: requestId,
            bubbles: false,
            composed: false
        }));
    } catch(error) {
        dispatchError = String(error);
    }
    console.log("[LDM CO563] Handshake queries dispatched.", {
        requestId,
        mainDispatchResult,
        contentDispatchResult,
        dispatchError,
        readyState: document.readyState,
        adoptedStyleSheetsSupported: "adoptedStyleSheets" in document
    });
    setTimeout(() => {
        window.removeEventListener("ldm-main-build-id-response-v1-event", onMain);
        window.removeEventListener("ldm-content-build-id-response-v1-event", onContent);
        window.removeEventListener("error", onError);
        window.removeEventListener("unhandledrejection", onRejection);
        let report = {
            test: "CO563 Build Handshake Diagnostic",
            requestId,
            mainResponded: !!mainResponse,
            contentResponded: !!contentResponse,
            mainResponse,
            contentResponse,
            mainDispatchResult,
            contentDispatchResult,
            dispatchError,
            readyState: document.readyState
        };
        console.log("[LDM CO563] Handshake diagnostic final report.", report);
        console.log("[LDM CO563] Handshake diagnostic final report JSON.", JSON.stringify(report));
    }, 1000);
})();
