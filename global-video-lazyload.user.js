// ==UserScript==
// @name         全域影片延遲載入（逐網站開關）
// @namespace    https://example.local/global-video-lazyload
// @version      0.1.2
// @description  暫緩一般 HTML5 video/source 的 src，影片接近視窗時才放行；可逐網域啟用/停用。
// @match        *://*/*
// @run-at       document-start
// @sandbox      raw
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// ==/UserScript==

(() => {
    'use strict';

    const hostname = location.hostname || 'unknown-host';
    const storageKey = `globalVideoLazyLoad.enabled:${hostname}`;
    const DEFAULT_ENABLED = false;
    const ROOT_MARGIN = '450px 0px';

    let enabled = GM_getValue(storageKey, DEFAULT_ENABLED);
    let menuCommandId = null;
    let observer = null;
    let intersectionObserver = null;
    let hooksInstalled = false;

    let deferredAttributes = new WeakMap();
    let releasedVideos = new WeakSet();

    // 用 WeakRef 保存待放行元素，避免使用者動態建立後又丟棄的元素被永久引用。
    const pendingRefs = new Set();
    const pendingRefByElement = new WeakMap();
    const pendingStrongFallback = new Set();

    const elementProto = Element.prototype;
    const native = {
        setAttribute: elementProto.setAttribute,
        setAttributeNS: elementProto.setAttributeNS,
        getAttribute: elementProto.getAttribute,
        hasAttribute: elementProto.hasAttribute,
        removeAttribute: elementProto.removeAttribute,
        videoLoad: typeof HTMLMediaElement !== 'undefined'
            ? HTMLMediaElement.prototype.load
            : null,
        videoSrc: typeof HTMLMediaElement !== 'undefined'
            ? Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')
            : null,
        sourceSrc: typeof HTMLSourceElement !== 'undefined'
            ? Object.getOwnPropertyDescriptor(HTMLSourceElement.prototype, 'src')
            : null,
        mediaPlay: typeof HTMLMediaElement !== 'undefined'
            ? HTMLMediaElement.prototype.play
            : null,
    };

    function isVideo(element) {
        return typeof HTMLVideoElement !== 'undefined' && element instanceof HTMLVideoElement;
    }

    function isSource(element) {
        return typeof HTMLSourceElement !== 'undefined' && element instanceof HTMLSourceElement;
    }

    // MissAV 的正片播放器由 Plyr 包裝；不要因播放器一開始就在視窗內就提前放行。
    // 正片等到網站真正呼叫 play() 時才載入，片單 .thumbnail 預覽不套用這條規則。
    function isMissAVMainPlayer(video) {
        return isVideo(video) && /(^|\\.)missav\\.(?:ai|ws)$/i.test(hostname)
            && !!video.closest('.plyr') && !video.closest('.thumbnail');
    }

    function getOwnerVideo(element) {
        if (isVideo(element)) return element;
        if (isSource(element)) return element.closest('video');
        return null;
    }

    function getDeferredMap(element, create = false) {
        let map = deferredAttributes.get(element);
        if (!map && create) {
            map = new Map();
            deferredAttributes.set(element, map);
        }
        return map;
    }

    function trackPending(element) {
        if (typeof WeakRef === 'function') {
            if (!pendingRefByElement.has(element)) {
                const ref = new WeakRef(element);
                pendingRefByElement.set(element, ref);
                pendingRefs.add(ref);
            }
        } else {
            pendingStrongFallback.add(element);
        }
    }

    function untrackPending(element) {
        const ref = pendingRefByElement.get(element);
        if (ref) {
            pendingRefs.delete(ref);
            pendingRefByElement.delete(element);
        }
        pendingStrongFallback.delete(element);
    }

    function hasPending(element) {
        const map = getDeferredMap(element);
        return !!(map && map.has('src'));
    }

    function hasDeferredMedia(video) {
        if (hasPending(video)) return true;
        return Array.from(video.querySelectorAll('source')).some(source => hasPending(source));
    }

    function shouldDefer(element) {
        if (!enabled) return false;

        if (isVideo(element)) {
            return !releasedVideos.has(element);
        }

        if (isSource(element)) {
            const owner = getOwnerVideo(element);
            if (owner) return !releasedVideos.has(owner);
            // source 尚未掛入 DOM 時先暫存；插入後再判斷它屬於 video 還是 audio/picture。
            return !element.isConnected;
        }

        return false;
    }

    function absoluteURL(element, value) {
        try {
            return new URL(value, element.baseURI).href;
        } catch (_) {
            return value;
        }
    }

    function deferSrc(element, value) {
        const stringValue = String(value);
        const map = getDeferredMap(element, true);
        map.set('src', stringValue);
        trackPending(element);
    }

    function clearDeferredSrc(element) {
        const map = getDeferredMap(element);
        if (!map) return;
        map.delete('src');
        if (map.size === 0) {
            deferredAttributes.delete(element);
            untrackPending(element);
        }
    }

    function captureExistingSrc(element) {
        if (!shouldDefer(element)) return false;
        const value = native.getAttribute.call(element, 'src');
        if (value === null || value === '') return false;

        deferSrc(element, value);
        native.removeAttribute.call(element, 'src');
        return true;
    }

    function flushElement(element) {
        const map = getDeferredMap(element);
        if (!map || !map.has('src')) return false;

        const value = map.get('src');
        clearDeferredSrc(element);

        // 空字串不還原成 src=""，避免意外請求目前頁面本身。
        if (value !== '') {
            native.setAttribute.call(element, 'src', value);
        }
        return value !== '';
    }

    function observeVideo(video) {
        if (!isVideo(video)) return;
        // MissAV 正片不因為已在視窗內而提早載入，改由 play() 觸發放行。
        if (isMissAVMainPlayer(video)) return;
        if (!intersectionObserver) {
            // 舊環境沒有 IntersectionObserver 時採取安全退化：直接放行，避免影片永遠無法載入。
            releaseVideo(video);
            return;
        }
        try {
            intersectionObserver.observe(video);
        } catch (_) {
            // 某些特殊 DOM 狀態下 observe 可能失敗，不影響其他影片。
        }
    }

    function processSource(source) {
        if (!isSource(source)) return;
        const owner = getOwnerVideo(source);

        if (owner) {
            captureExistingSrc(source);
            observeVideo(owner);
        } else if (source.isConnected && hasPending(source)) {
            // source 最後被放進 audio 或 picture，而非 video：不應阻止它。
            flushElement(source);
        }
    }

    function scanVideo(video, lateEnable = false) {
        if (!isVideo(video)) return;

        // 使用者在頁面載入後才手動開啟功能時，不回頭干擾已經開始載入/播放的影片。
        if (lateEnable && video.readyState > 0) {
            releasedVideos.add(video);
            return;
        }

        captureExistingSrc(video);
        for (const source of video.querySelectorAll('source')) {
            captureExistingSrc(source);
        }
        observeVideo(video);
    }

    function scanNode(node, lateEnable = false) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE) return;

        if (isVideo(node)) scanVideo(node, lateEnable);
        else if (isSource(node)) processSource(node);

        if (node.querySelectorAll) {
            for (const video of node.querySelectorAll('video')) scanVideo(video, lateEnable);
            for (const source of node.querySelectorAll('source')) processSource(source);
        }
    }

    function releaseVideo(video) {
        if (!isVideo(video) || releasedVideos.has(video)) return;
        releasedVideos.add(video);

        let hadVideoSrc = flushElement(video);
        let hadChildSource = false;

        for (const source of video.querySelectorAll('source')) {
            if (flushElement(source)) hadChildSource = true;
        }

        // video 自己有 src 時，設定 src 已會啟動載入；只有 source 子元素才補一次 load()。
        if (!hadVideoSrc && hadChildSource && native.videoLoad) {
            try {
                native.videoLoad.call(video);
            } catch (_) {
                // 不讓單一播放器錯誤影響其他頁面元素。
            }
        }

        if (intersectionObserver) {
            try { intersectionObserver.unobserve(video); } catch (_) {}
        }
    }

    function releaseAllPending() {
        const videosToLoad = new Set();
        const videosWithDirectSrc = new Set();

        const flushOne = (element) => {
            if (!element) return;
            const owner = getOwnerVideo(element);
            if (owner) {
                releasedVideos.add(owner);
                if (isVideo(element)) videosWithDirectSrc.add(owner);
                else videosToLoad.add(owner);
            }
            flushElement(element);
        };

        if (typeof WeakRef === 'function') {
            for (const ref of Array.from(pendingRefs)) {
                const element = ref.deref();
                if (element) flushOne(element);
                else pendingRefs.delete(ref);
            }
        } else {
            for (const element of Array.from(pendingStrongFallback)) flushOne(element);
        }

        for (const video of videosToLoad) {
            if (!videosWithDirectSrc.has(video) && native.videoLoad) {
                try { native.videoLoad.call(video); } catch (_) {}
            }
        }
    }

    function installHooks() {
        if (hooksInstalled) return;
        hooksInstalled = true;

        // 網站在 hover 預覽或使用者按下播放時呼叫 play()：先還原延遲來源，
        // 再於同一個呼叫堆疊執行原生 play，避免網站的第一次播放請求落空。
        if (native.mediaPlay) {
            HTMLMediaElement.prototype.play = function (...args) {
                if (isVideo(this) && hasDeferredMedia(this)) {
                    releaseVideo(this);
                }
                return native.mediaPlay.apply(this, args);
            };
        }

        // 攔截 video.src 與 source.src 的 JavaScript property setter。
        if (native.videoSrc && native.videoSrc.configurable) {
            Object.defineProperty(HTMLMediaElement.prototype, 'src', {
                configurable: true,
                enumerable: native.videoSrc.enumerable,
                get() {
                    if (isVideo(this)) {
                        const map = getDeferredMap(this);
                        if (map && map.has('src')) return absoluteURL(this, map.get('src'));
                    }
                    return native.videoSrc.get.call(this);
                },
                set(value) {
                    if (isVideo(this) && shouldDefer(this)) {
                        const stringValue = String(value);
                        if (stringValue === '') {
                            clearDeferredSrc(this);
                            native.removeAttribute.call(this, 'src');
                        } else {
                            deferSrc(this, stringValue);
                        }
                        return;
                    }
                    return native.videoSrc.set.call(this, value);
                },
            });
        }

        if (native.sourceSrc && native.sourceSrc.configurable) {
            Object.defineProperty(HTMLSourceElement.prototype, 'src', {
                configurable: true,
                enumerable: native.sourceSrc.enumerable,
                get() {
                    const map = getDeferredMap(this);
                    if (map && map.has('src')) return absoluteURL(this, map.get('src'));
                    return native.sourceSrc.get.call(this);
                },
                set(value) {
                    if (shouldDefer(this)) {
                        const stringValue = String(value);
                        if (stringValue === '') {
                            clearDeferredSrc(this);
                            native.removeAttribute.call(this, 'src');
                        } else {
                            deferSrc(this, stringValue);
                        }
                        return;
                    }
                    return native.sourceSrc.set.call(this, value);
                },
            });
        }

        // 攔截 setAttribute，涵蓋多數網站透過 DOM API 設定 src 的情況。
        elementProto.setAttribute = function (name, value) {
            const attrName = String(name).toLowerCase();
            if ((isVideo(this) || isSource(this)) && attrName === 'src' && shouldDefer(this)) {
                const stringValue = String(value);
                if (stringValue === '') {
                    clearDeferredSrc(this);
                    native.removeAttribute.call(this, 'src');
                } else {
                    deferSrc(this, stringValue);
                }
                return;
            }
            return native.setAttribute.call(this, name, value);
        };

        elementProto.setAttributeNS = function (namespace, qualifiedName, value) {
            const attrName = String(qualifiedName).toLowerCase();
            if ((namespace === null || namespace === '') &&
                (isVideo(this) || isSource(this)) && attrName === 'src' && shouldDefer(this)) {
                const stringValue = String(value);
                if (stringValue === '') {
                    clearDeferredSrc(this);
                    native.removeAttribute.call(this, 'src');
                } else {
                    deferSrc(this, stringValue);
                }
                return;
            }
            return native.setAttributeNS.call(this, namespace, qualifiedName, value);
        };

        // 讓一般讀取程式仍能讀到暫存的 src，而不是誤以為元素沒有來源。
        elementProto.getAttribute = function (name) {
            if (String(name).toLowerCase() === 'src' && (isVideo(this) || isSource(this))) {
                const map = getDeferredMap(this);
                if (map && map.has('src')) return map.get('src');
            }
            return native.getAttribute.call(this, name);
        };

        elementProto.hasAttribute = function (name) {
            if (String(name).toLowerCase() === 'src' && (isVideo(this) || isSource(this))) {
                const map = getDeferredMap(this);
                if (map && map.has('src')) return true;
            }
            return native.hasAttribute.call(this, name);
        };

        elementProto.removeAttribute = function (name) {
            if (String(name).toLowerCase() === 'src' && (isVideo(this) || isSource(this))) {
                clearDeferredSrc(this);
            }
            return native.removeAttribute.call(this, name);
        };
    }

    function startWatching(lateEnable = false) {
        installHooks();

        if (observer) observer.disconnect();
        if (intersectionObserver) intersectionObserver.disconnect();

        intersectionObserver = typeof IntersectionObserver === 'function'
            ? new IntersectionObserver((entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) releaseVideo(entry.target);
                }
            }, { root: null, rootMargin: ROOT_MARGIN, threshold: 0 })
            : null;

        observer = new MutationObserver((records) => {
            for (const record of records) {
                if (record.type === 'attributes' && record.attributeName === 'src') {
                    const target = record.target;
                    if ((isVideo(target) || isSource(target)) && shouldDefer(target)) {
                        captureExistingSrc(target);
                        const owner = getOwnerVideo(target);
                        if (owner) observeVideo(owner);
                    } else if (isSource(target)) {
                        processSource(target);
                    }
                }

                for (const node of record.addedNodes || []) scanNode(node, lateEnable);
            }
        });

        try {
            observer.observe(document, {
                subtree: true,
                childList: true,
                attributes: true,
                attributeFilter: ['src'],
            });
        } catch (_) {
            // document 尚未可觀察時，稍後再由 DOMContentLoaded 前的節點變化接手。
        }

        // 接手已存在的節點；document-start 時通常還沒有影片。
        for (const video of document.querySelectorAll('video')) scanVideo(video, lateEnable);
        for (const source of document.querySelectorAll('source')) processSource(source);
    }

    function stopWatchingAndRelease() {
        if (observer) observer.disconnect();
        if (intersectionObserver) intersectionObserver.disconnect();
        observer = null;
        intersectionObserver = null;

        releaseAllPending();

        // 已放行的媒體不會被重新「卸載」；之後重新啟用時，新的掃描會重新判斷。
        releasedVideos = new WeakSet();
    }

    function updateMenu() {
        if (menuCommandId !== null && typeof GM_unregisterMenuCommand === 'function') {
            try { GM_unregisterMenuCommand(menuCommandId); } catch (_) {}
        }

        if (typeof GM_registerMenuCommand === 'function') {
            const label = enabled
                ? `影片 Lazy Load：停用此網站（${hostname}）`
                : `影片 Lazy Load：啟用此網站（${hostname}）`;
            menuCommandId = GM_registerMenuCommand(label, toggleForThisSite);
        }
    }

    function toggleForThisSite() {
        enabled = !enabled;
        GM_setValue(storageKey, enabled);
        updateMenu();

        if (enabled) {
            startWatching(true);
            console.info(`[Video Lazy Load] ${hostname}: 已啟用（只攔截尚未開始載入的影片）`);
        } else {
            stopWatchingAndRelease();
            console.info(`[Video Lazy Load] ${hostname}: 已停用，已放行暫存中的影片`);
        }
    }

    updateMenu();

    if (enabled) {
        startWatching(false);
        console.info(`[Video Lazy Load] ${hostname}: 已啟用，距離視窗 ${ROOT_MARGIN} 內放行影片`);
    } else {
        console.info(`[Video Lazy Load] ${hostname}: 已停用`);
    }
})();