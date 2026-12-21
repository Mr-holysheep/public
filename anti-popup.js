// ==UserScript==
// @name         anti-popup
// @namespace    http://tampermonkey.net/
// @version      2026-12-21-4
// @description  try to take over the world!
// @author       You
// @match        *://*/*
// @run-at       document-start
// @sandbox      raw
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
    // 原生中鍵開啟保護
    // ==========================================

    // 網站的廣告程式可能攔截 auxclick，再自行 window.open 與導向原分頁。
    // 只停止網站 JavaScript 接收真正的中鍵連結事件，不取消瀏覽器預設動作。
    window.addEventListener("auxclick", function (e) {
        if (!e.isTrusted || e.button !== 1) return;

        const node = e.target instanceof Element
            ? e.target
            : e.target?.parentElement;

        const link = typeof e.composedPath === "function"
            ? e.composedPath().find(node =>
                node instanceof HTMLAnchorElement ||
                node instanceof HTMLAreaElement
            )
            : node?.closest("a[href], area[href]");

        if (!link || link.hasAttribute("download")) return;

        e.stopImmediatePropagation();

        console.info(
            "[Popup Block] 已阻止網站接管中鍵事件，保留瀏覽器原生開啟：",
            link.href
        );
    }, true);


    // ==========================================
    // 4. 阻止點擊期間劫持連結目的地
    // ==========================================

    // 記錄目前正在處理的連結點擊。
    // 網頁在該次點擊期間若試圖改寫同一連結的 href，且目的地不同，就拒絕修改。
    let activeLinkClick = null;

    const nativeGetAttribute = Element.prototype.getAttribute;
    const nativeSetAttribute = Element.prototype.setAttribute;
    const nativeSetAttributeNS = Element.prototype.setAttributeNS;

    function getLinkFromEvent(e) {
        if (typeof e.composedPath === "function") {
            for (const node of e.composedPath()) {
                if (
                    node instanceof HTMLAnchorElement ||
                    node instanceof HTMLAreaElement
                ) {
                    return node;
                }
            }
        }

        const node = e.target instanceof Element
            ? e.target
            : e.target?.parentElement;

        return node?.closest("a[href], area[href]") || null;
    }

    function resolveHref(value) {
        try {
            return new URL(String(value), document.baseURI).href;
        } catch {
            return String(value);
        }
    }

    function beginLinkClick(e) {
        const link = getLinkFromEvent(e);
        if (!link || link.hasAttribute("download")) return;

        const originalHref = Reflect.apply(
            nativeGetAttribute,
            link,
            ["href"]
        );

        if (originalHref === null) return;

        const state = {
            event: e,
            link,
            originalHref,
            originalURL: resolveHref(originalHref)
        };

        activeLinkClick = state;

        // 備援清理：即使頁面阻止事件冒泡，也不留下過期狀態。
        setTimeout(() => {
            if (activeLinkClick === state) {
                activeLinkClick = null;
            }
        }, 0);
    }

    function endLinkClick(e) {
        if (activeLinkClick?.event === e) {
            activeLinkClick = null;
        }
    }

    document.addEventListener("click", beginLinkClick, true);
    document.addEventListener("click", endLinkClick, false);
    document.addEventListener("auxclick", beginLinkClick, true);
    document.addEventListener("auxclick", endLinkClick, false);

    function shouldBlockHrefMutation(element, value, method) {
        const state = activeLinkClick;

        if (!state || state.link !== element) return false;

        const nextURL = resolveHref(value);

        // 同一目的地不算劫持，允許網站做無害的格式調整。
        if (nextURL === state.originalURL) return false;

        console.warn(
            "[Popup Block] 已阻止點擊期間改寫連結目的地：",
            {
                method,
                element,
                originalHref: state.originalHref,
                attemptedHref: value,
                attemptedURL: nextURL
            }
        );

        return true;
    }

    // 攔截 jQuery .attr("href", ...)、setAttribute("href", ...)。
    Element.prototype.setAttribute = function (name, value) {
        if (
            String(name).toLowerCase() === "href" &&
            (
                this instanceof HTMLAnchorElement ||
                this instanceof HTMLAreaElement
            ) &&
            shouldBlockHrefMutation(this, value, "setAttribute")
        ) {
            return;
        }

        return Reflect.apply(nativeSetAttribute, this, [name, value]);
    };

    // 也涵蓋 setAttributeNS("...", "href", ...)。
    Element.prototype.setAttributeNS = function (namespace, name, value) {
        const localName = String(name).toLowerCase().split(":").pop();

        if (
            localName === "href" &&
            (
                this instanceof HTMLAnchorElement ||
                this instanceof HTMLAreaElement
            ) &&
            shouldBlockHrefMutation(this, value, "setAttributeNS")
        ) {
            return;
        }

        return Reflect.apply(
            nativeSetAttributeNS,
            this,
            [namespace, name, value]
        );
    };

    // 攔截直接指定 anchor.href / area.href。
    function protectHrefProperty(proto) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, "href");

        if (
            !descriptor?.get ||
            !descriptor?.set ||
            !descriptor.configurable
        ) {
            return;
        }

        Object.defineProperty(proto, "href", {
            configurable: descriptor.configurable,
            enumerable: descriptor.enumerable,
            get: descriptor.get,
            set(value) {
                if (shouldBlockHrefMutation(this, value, "href setter")) {
                    return;
                }

                return Reflect.apply(descriptor.set, this, [value]);
            }
        });
    }

    protectHrefProperty(HTMLAnchorElement.prototype);
    protectHrefProperty(HTMLAreaElement.prototype);

    // 可從頁面 DevTools Console 檢查是否真的執行在主世界。
    Object.defineProperty(window, "__antiPopupMainWorldReady", {
        configurable: true,
        value: true
    });

    console.info("[Popup Block] 主世界連結劫持防護已啟動。");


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
