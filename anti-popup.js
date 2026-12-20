// ==UserScript==
// @name         anti-popup
// @namespace    http://tampermonkey.net/
// @version      2026-12-21
// @description  try to take over the world!
// @author       You
// @match        http*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    "use strict";

    const ALLOW_MARKER = "EEE";

    // ==========================================
    // 1. window.open 攔截
    // ==========================================

    const nativeOpen = window.open;

    window.open = function (url, ...args) {

        // 必須帶有 EEE 才允許開啟
        if (args.at(-1) !== ALLOW_MARKER) {
            console.warn("[Popup Block] 已阻擋 window.open：", url);
            return null;
        }

        // 移除通行標記，還原原始參數
        args.pop();

        return Reflect.apply(nativeOpen, window, [url, ...args]);
    };


    // ==========================================
    // 2. 判斷是否為新視窗目標
    // ==========================================

    function shouldBlockTarget(target) {

        const t = (target || "").trim().toLowerCase();

        if (!t || t === "_self" || t === "_unfencedtop") {
            return false;
        }

        // 防止 iframe 將頂層或父頁面導向其他網址
        if (t === "_top") return window.top !== window;
        if (t === "_parent") return window.parent !== window;

        // _blank 及其他具名視窗全部阻擋
        return true;
    }


    function cancelEvent(e, message, url) {
        e.preventDefault();
        e.stopImmediatePropagation();

        console.warn("[Popup Block] " + message, url || "");
    }


    // ==========================================
    // 3. HTML 連結攔截
    // ==========================================

    function checkLink(e) {

        const node = e.target instanceof Element
            ? e.target
            : e.target?.parentElement;

        const link = node?.closest("a[href], area[href]");

        if (!link || link.hasAttribute("download")) return;

        const target = link.getAttribute("target");

        // 阻擋新視窗及命名視窗
        if (shouldBlockTarget(target) && !e.isTrusted) {
            cancelEvent(e, "已阻擋連結新視窗：", link.href);
            return;
        }

        // 備援：阻擋 JavaScript 模擬點擊外部連結
        if (!e.isTrusted) {
            try {
                const url = new URL(link.href, location.href);

                if (
                    ["http:", "https:"].includes(url.protocol) &&
                    url.origin !== location.origin
                ) {
                    cancelEvent(e, "已阻擋模擬點擊外部連結：", url.href);
                }
            } catch {}
        }
    }

    document.addEventListener("click", checkLink, true);
    document.addEventListener("auxclick", checkLink, true);


    // ==========================================
    // 4. 阻止廣告程式改寫超連結
    // ==========================================

    const AD_REDIRECT_HOSTS = new Set([
        "acquaintjokinglyscoring.com"
    ]);

    function isBlockedAdURL(value) {
        try {
            const url = new URL(String(value), document.baseURI);
            return ["http:", "https:"].includes(url.protocol) &&
                AD_REDIRECT_HOSTS.has(url.hostname.toLowerCase());
        } catch {
            return false;
        }
    }

    function warnBlockedHref(element, value, method) {
        console.warn(
            "[Popup Block] 已阻止廣告程式改寫 href：",
            method,
            value,
            "原始連結維持：",
            element.getAttribute("href")
        );
    }

    // 攔截 jQuery .attr("href", ...) 及原生 setAttribute("href", ...)
    const nativeSetAttribute = Element.prototype.setAttribute;

    Element.prototype.setAttribute = function (name, value) {
        if (
            (this instanceof HTMLAnchorElement || this instanceof HTMLAreaElement) &&
            String(name).toLowerCase() === "href" &&
            isBlockedAdURL(value)
        ) {
            warnBlockedHref(this, value, "setAttribute");
            return;
        }

        return Reflect.apply(nativeSetAttribute, this, [name, value]);
    };

    // 攔截直接指定 a.href / area.href 的情況
    function protectHrefProperty(proto) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, "href");

        if (!descriptor?.get || !descriptor?.set || !descriptor.configurable) {
            return;
        }

        Object.defineProperty(proto, "href", {
            configurable: descriptor.configurable,
            enumerable: descriptor.enumerable,
            get: descriptor.get,
            set(value) {
                if (isBlockedAdURL(value)) {
                    warnBlockedHref(this, value, "href setter");
                    return;
                }

                return Reflect.apply(descriptor.set, this, [value]);
            }
        });
    }

    protectHrefProperty(HTMLAnchorElement.prototype);
    protectHrefProperty(HTMLAreaElement.prototype);

    // 備援：在 click capture 階段記錄原始 href，供診斷使用
    const originalHrefs = new WeakMap();

    document.addEventListener("click", function (e) {
        const node = e.target instanceof Element
            ? e.target
            : e.target?.parentElement;
        const link = node?.closest("a[href], area[href]");

        if (link && !link.hasAttribute("download")) {
            originalHrefs.set(link, link.getAttribute("href"));
        }
    }, true);


    // ==========================================
    // 5. HTML 表單攔截
    // ==========================================

    document.addEventListener("submit", function (e) {

        const form = e.target;
        const target =
            e.submitter?.getAttribute("formtarget") ??
            form.getAttribute("target");

        if (shouldBlockTarget(target)) {
            cancelEvent(e, "已阻擋表單新視窗：", form.action);
        }

    }, true);


    // 攔截直接呼叫 form.submit()
    const nativeSubmit = HTMLFormElement.prototype.submit;

    HTMLFormElement.prototype.submit = function (...args) {

        if (shouldBlockTarget(this.getAttribute("target"))) {
            console.warn("[Popup Block] 已阻擋 form.submit()：", this.action);
            return;
        }

        return Reflect.apply(nativeSubmit, this, args);
    };


    // ==========================================
    // 6. 原頁面自動跳轉攔截
    // ==========================================

    if (window.navigation?.addEventListener) {

        navigation.addEventListener("navigate", function (e) {

            // 不處理不可取消的導向
            if (!e.cancelable) return;

            // 保留正常下載
            if (e.downloadRequest != null) return;

            // 只攔截非使用者主動發起的導向
            if (
                e.userInitiated ||
                navigator.userActivation?.isActive
            ) return;

            try {
                const target = new URL(e.destination.url);

                // 僅處理 HTTP / HTTPS
                if (!["http:", "https:"].includes(target.protocol)) return;

                // 同源導向放行
                if (target.origin === location.origin) return;

                // 阻擋跨網域自動跳轉
                e.preventDefault();

                console.warn(
                    "[Popup Block] 已阻擋原頁面自動跳轉：",
                    target.href
                );

            } catch {}

        });

    } else {
        console.warn(
            "[Popup Block] 此瀏覽器不支援 Navigation API，無法完整攔截原頁面自動跳轉。"
        );
    }

})();
