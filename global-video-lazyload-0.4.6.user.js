// ==UserScript==
// @name         MissAV 影片延遲載入
// @namespace    https://example.local/missav-video-lazyload
// @version      0.4.10
// @description  MissAV 專用：延遲 Hls.js 主影片播放清單，並以一般圖片圖層顯示封面。
// @match        *://missav.ai/*
// @match        *://www.missav.ai/*
// @run-at       document-start
// @sandbox      raw
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        unsafeWindow
// ==/UserScript==

(() => {
    'use strict';

    const pageWindow = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const pageDocument = pageWindow.document || document;
    const storageKey = 'missAvVideoLazyLoad.enabled';
    const DEFAULT_ENABLED = false;
    const MAIN_VIDEO_SELECTOR = 'video.player';

    let enabled = GM_getValue(storageKey, DEFAULT_ENABLED);
    let menuCommandId = null;
    let observer = null;
    let hlsHookInstalled = false;
    let hlsDiscoveryTimer = null;
    let hlsDiscoveryStartedAt = 0;
    let eventHooksInstalled = false;

    const nativeSetTimeout = pageWindow.setTimeout.bind(pageWindow);
    const nativeClearTimeout = pageWindow.clearTimeout.bind(pageWindow);

    const hlsInstanceVideos = new WeakMap();
    const pendingHlsByInstance = new WeakMap();
    const pendingHlsByVideo = new WeakMap();
    const pendingHlsRecords = new Set();
    const patchedHlsConstructors = new WeakSet();
    const bypassHlsLoadSource = new WeakSet();
    const releasedVideos = new WeakSet();

    const posterImageByVideo = new WeakMap();
    const posterImageEventsBound = new WeakSet();
    const posterBoundVideos = new WeakSet();
    const managedPosterImages = new Set();
    const playbackWatchTimers = new WeakMap();

    function isMainVideo(video) {
        const VideoConstructor = pageWindow.HTMLVideoElement;
        return !!(
            VideoConstructor &&
            video instanceof VideoConstructor &&
            video.matches(MAIN_VIDEO_SELECTOR) &&
            !video.classList.contains('preview')
        );
    }

    function getMainVideos() {
        return Array.from(pageDocument.querySelectorAll(MAIN_VIDEO_SELECTOR))
            .filter(isMainVideo);
    }

    function getPosterURL(video) {
        const value = video.getAttribute('data-poster') || video.getAttribute('poster') || '';
        if (!value) return '';
        try {
            return new URL(value, video.baseURI).href;
        } catch (_) {
            return value;
        }
    }

    function updatePosterVisibility(video) {
        const image = posterImageByVideo.get(video);
        if (!image) return;

        const shouldShow = video.paused && !video.ended && video.currentTime <= 0;
        image.style.setProperty('display', shouldShow ? 'block' : 'none', 'important');
        image.setAttribute('aria-hidden', shouldShow ? 'false' : 'true');
    }

    function bindPosterEvents(video) {
        if (posterBoundVideos.has(video)) return;
        posterBoundVideos.add(video);

        const update = () => updatePosterVisibility(video);
        video.addEventListener('play', update, true);
        video.addEventListener('playing', update, true);
        video.addEventListener('timeupdate', update, true);
        video.addEventListener('pause', update, true);
        video.addEventListener('emptied', update, true);
        video.addEventListener('seeking', update, true);
        video.addEventListener('ended', update, true);
        video.addEventListener('loadeddata', update, true);
        video.addEventListener('canplay', update, true);
    }

    // 某些播放器會延後切換媒體狀態；在使用者要求播放後短暫輪詢，
    // 確認影片真的開始播放／時間軸前進，再隱藏封面。
    function watchForPlayback(video) {
        if (!isMainVideo(video)) return;

        const previousTimer = playbackWatchTimers.get(video);
        if (previousTimer !== undefined) {
            nativeClearTimeout(previousTimer);
            playbackWatchTimers.delete(video);
        }

        const startedAt = performance.now();

        const check = () => {
            const image = posterImageByVideo.get(video);
            if (!image || !image.isConnected) {
                playbackWatchTimers.delete(video);
                return;
            }

            if (!video.paused || video.currentTime > 0.05) {
                updatePosterVisibility(video);
                playbackWatchTimers.delete(video);
                return;
            }

            if (performance.now() - startedAt >= 30000) {
                playbackWatchTimers.delete(video);
                return;
            }

            playbackWatchTimers.set(video, nativeSetTimeout(check, 100));
        };

        playbackWatchTimers.set(video, nativeSetTimeout(check, 80));
    }

    function logPosterLoaded(image) {
        const loadedURL = image.currentSrc || image.src;
        if (!loadedURL || image.dataset.vllLoadedLoggedURL === loadedURL) return;
        image.dataset.vllLoadedLoggedURL = loadedURL;
        console.debug('[Video Lazy Load] MissAV 封面圖片已載入', loadedURL);
    }

    function ensurePoster(video) {
        if (!enabled || !isMainVideo(video)) return false;

        const posterURL = getPosterURL(video);
        if (!posterURL || !video.parentElement) return false;

        const wrapper = video.parentElement;
        const position = pageWindow.getComputedStyle
            ? pageWindow.getComputedStyle(wrapper).position
            : wrapper.style.position;

        if (!position || position === 'static') {
            wrapper.style.position = 'relative';
        }

        let image = posterImageByVideo.get(video);

        // Plyr 初始化時可能重新包裝 video，將既有封面留在舊容器。
        // 優先搬移已管理的圖片，不另外建立第二張。
        if (!image || !image.isConnected) {
            image = wrapper.querySelector(':scope > .vll-missav-poster-image');
        }

        if (!image) {
            image = pageDocument.createElement('img');
            image.className = 'vll-missav-poster-image';
            image.alt = '';
            image.draggable = false;
            image.setAttribute('aria-hidden', 'true');
            image.setAttribute('loading', 'eager');
            image.setAttribute('decoding', 'async');

            // 不設定 crossorigin，使用一般 no-CORS 圖片請求。
            image.removeAttribute('crossorigin');
            image.style.setProperty('position', 'absolute', 'important');
            image.style.setProperty('inset', '0', 'important');
            image.style.setProperty('width', '100%', 'important');
            image.style.setProperty('height', '100%', 'important');
            image.style.setProperty('object-fit', 'contain', 'important');
            image.style.setProperty('object-position', 'center', 'important');
            image.style.setProperty('z-index', '2', 'important');
            image.style.setProperty('pointer-events', 'none', 'important');
            image.style.setProperty('background', 'transparent', 'important');
        }

        // 確保封面和目前的主影片位於同一個容器。
        if (image.parentElement !== wrapper) {
            wrapper.appendChild(image);
        }

        // MissAV 主播放器只有一個 video.player；清除先前初始化殘留的重複圖層。
        for (const duplicate of pageDocument.querySelectorAll('.vll-missav-poster-image')) {
            if (duplicate !== image) duplicate.remove();
        }

        if (!managedPosterImages.has(image)) {
            managedPosterImages.add(image);
        }
        posterImageByVideo.set(video, image);

        if (!posterImageEventsBound.has(image)) {
            posterImageEventsBound.add(image);
            image.addEventListener('load', () => {
                logPosterLoaded(image);
                updatePosterVisibility(video);
            });
            image.addEventListener('error', () => {
                console.warn('[Video Lazy Load] MissAV 封面圖片載入失敗', image.currentSrc || image.src);
            });
        }

        if (image.dataset.vllPosterUrl !== posterURL) {
            image.dataset.vllPosterUrl = posterURL;
            image.dataset.vllLoadedLoggedURL = '';
            image.src = posterURL;
        }

        if (image.complete && image.naturalWidth > 0) {
            logPosterLoaded(image);
        }

        bindPosterEvents(video);
        updatePosterVisibility(video);
        return true;
    }

    function scanNode(node) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE) return;

        if (isMainVideo(node)) ensurePoster(node);

        if (node.querySelectorAll) {
            for (const video of node.querySelectorAll(MAIN_VIDEO_SELECTOR)) {
                ensurePoster(video);
            }
        }
    }

    function startPosterObserver() {
        if (observer) observer.disconnect();

        observer = new MutationObserver(records => {
            for (const record of records) {
                if (
                    record.type === 'attributes' &&
                    record.attributeName === 'data-poster' &&
                    isMainVideo(record.target)
                ) {
                    ensurePoster(record.target);
                }

                for (const node of record.addedNodes || []) {
                    scanNode(node);
                }
            }
        });

        observer.observe(pageDocument, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['data-poster'],
        });

        for (const video of getMainVideos()) ensurePoster(video);
    }

    function isHlsManifest(url) {
        try {
            return /\.m3u8$/i.test(new URL(String(url), pageWindow.location.href).pathname);
        } catch (_) {
            return /\.m3u8(?:[?#]|$)/i.test(String(url));
        }
    }

    function getAttachedVideo(instance) {
        const attached = hlsInstanceVideos.get(instance);
        if (isMainVideo(attached)) return attached;

        // MissAV 主播放器使用 video.player；清單 preview 使用 video.preview。
        return getMainVideos()[0] || null;
    }

    function removePendingHlsRecord(record) {
        if (!record || !record.active) return;
        record.active = false;
        pendingHlsRecords.delete(record);

        if (pendingHlsByInstance.get(record.instance) === record) {
            pendingHlsByInstance.delete(record.instance);
        }

        if (record.video) {
            const list = pendingHlsByVideo.get(record.video);
            if (list) {
                list.delete(record);
                if (!list.size) pendingHlsByVideo.delete(record.video);
            }
        }
    }

    function queueHlsLoadSource(instance, video, originalLoadSource, args) {
        const previous = pendingHlsByInstance.get(instance);
        if (previous) removePendingHlsRecord(previous);

        const record = {
            instance,
            video,
            originalLoadSource,
            args,
            active: true,
        };

        pendingHlsByInstance.set(instance, record);
        pendingHlsRecords.add(record);

        let list = pendingHlsByVideo.get(video);
        if (!list) {
            list = new Set();
            pendingHlsByVideo.set(video, list);
        }
        list.add(record);

        console.debug('[Video Lazy Load] MissAV 已暫緩主影片 Hls.js 播放清單', args[0]);
    }

    function releaseHlsForVideo(video) {
        const list = pendingHlsByVideo.get(video);
        if (!list || !list.size) return;

        releasedVideos.add(video);

        for (const record of Array.from(list)) {
            if (!record.active) continue;
            removePendingHlsRecord(record);

            try {
                bypassHlsLoadSource.add(record.instance);
                record.originalLoadSource.apply(record.instance, record.args);
                console.debug('[Video Lazy Load] MissAV 使用者啟動播放，已放行 Hls.js');
            } catch (error) {
                console.warn('[Video Lazy Load] MissAV 放行 Hls.js 播放清單失敗', error);
            } finally {
                bypassHlsLoadSource.delete(record.instance);
            }
        }
    }

    function releaseAllPendingHls() {
        for (const record of Array.from(pendingHlsRecords)) {
            if (!record.active) continue;
            removePendingHlsRecord(record);

            try {
                bypassHlsLoadSource.add(record.instance);
                record.originalLoadSource.apply(record.instance, record.args);
            } catch (error) {
                console.warn('[Video Lazy Load] 停用時放行 MissAV Hls.js 失敗', error);
            } finally {
                bypassHlsLoadSource.delete(record.instance);
            }
        }
    }

    function patchHlsConstructor(HlsConstructor) {
        if (
            typeof HlsConstructor !== 'function' ||
            !HlsConstructor.prototype ||
            patchedHlsConstructors.has(HlsConstructor)
        ) {
            return false;
        }

        const prototype = HlsConstructor.prototype;
        const originalAttachMedia = prototype.attachMedia;
        const originalLoadSource = prototype.loadSource;

        if (typeof originalAttachMedia !== 'function' || typeof originalLoadSource !== 'function') {
            return false;
        }

        patchedHlsConstructors.add(HlsConstructor);

        prototype.attachMedia = function (data) {
            const result = originalAttachMedia.apply(this, arguments);
            const media = data && typeof data === 'object' && 'media' in data
                ? data.media
                : data;

            if (isMainVideo(media)) {
                hlsInstanceVideos.set(this, media);
            }
            return result;
        };

        prototype.loadSource = function (url) {
            const args = Array.from(arguments);

            if (
                bypassHlsLoadSource.has(this) ||
                !enabled ||
                !isHlsManifest(url)
            ) {
                return originalLoadSource.apply(this, args);
            }

            const video = getAttachedVideo(this);
            if (!isMainVideo(video) || releasedVideos.has(video)) {
                return originalLoadSource.apply(this, args);
            }

            queueHlsLoadSource(this, video, originalLoadSource, args);
            return undefined;
        };

        console.info('[Video Lazy Load] 已掛接 MissAV Hls.js 攔截器', {
            version: HlsConstructor.version || HlsConstructor.VERSION || 'unknown',
        });
        return true;
    }

    function tryPatchCurrentHls() {
        let value;
        try {
            value = pageWindow.Hls;
        } catch (_) {
            return false;
        }

        if (!value) return false;

        const candidates = [value];
        if (value.default) candidates.push(value.default);

        for (const candidate of candidates) {
            if (patchHlsConstructor(candidate)) {
                if (hlsDiscoveryTimer !== null) {
                    nativeClearTimeout(hlsDiscoveryTimer);
                    hlsDiscoveryTimer = null;
                }
                return true;
            }
        }
        return false;
    }

    function scheduleHlsDiscovery() {
        if (tryPatchCurrentHls()) return;

        if (performance.now() - hlsDiscoveryStartedAt >= 60000) {
            hlsDiscoveryTimer = null;
            console.warn('[Video Lazy Load] 60 秒內未找到 MissAV Hls.js 全域物件');
            return;
        }

        hlsDiscoveryTimer = nativeSetTimeout(scheduleHlsDiscovery, 50);
    }

    function installHlsHook() {
        if (hlsHookInstalled) return;
        hlsHookInstalled = true;
        hlsDiscoveryStartedAt = performance.now();

        let currentValue;
        let descriptor;
        try {
            descriptor = Object.getOwnPropertyDescriptor(pageWindow, 'Hls');
            currentValue = pageWindow.Hls;
        } catch (_) {}

        if (currentValue) patchHlsConstructor(currentValue);

        if (!descriptor || descriptor.configurable !== false) {
            try {
                Object.defineProperty(pageWindow, 'Hls', {
                    configurable: true,
                    enumerable: descriptor ? descriptor.enumerable : true,
                    get() {
                        return currentValue;
                    },
                    set(value) {
                        currentValue = value;
                        patchHlsConstructor(value);
                    },
                });
            } catch (_) {
                // 以 script load 事件和輪詢作為備援。
            }
        }

        pageDocument.addEventListener('load', event => {
            const ScriptElement = pageWindow.HTMLScriptElement;
            if (!ScriptElement || !(event.target instanceof ScriptElement)) return;

            const src = String(event.target.src || event.target.getAttribute('src') || '');
            if (/hls(?:\.min)?\.js(?:[?#]|$)/i.test(src)) {
                tryPatchCurrentHls();
            }
        }, true);

        if (!tryPatchCurrentHls()) {
            scheduleHlsDiscovery();
        }
    }

    function findMainVideoFromTarget(target) {
        if (!target) return null;

        const element = target.nodeType === Node.ELEMENT_NODE
            ? target
            : target.parentElement;
        if (!element) return null;

        const direct = element.closest(MAIN_VIDEO_SELECTOR);
        if (isMainVideo(direct)) return direct;

        // MissAV 播放器的播放控制區與 video.player 位於同一個直接容器。
        for (const video of getMainVideos()) {
            const wrapper = video.parentElement;
            if (wrapper && wrapper.contains(element)) return video;
        }
        return null;
    }

    function installPlayerEvents() {
        if (eventHooksInstalled) return;
        eventHooksInstalled = true;

        pageDocument.addEventListener('pointerdown', event => {
            if (!enabled) return;
            const video = findMainVideoFromTarget(event.target);
            if (video) {
                releaseHlsForVideo(video);
                watchForPlayback(video);
            }
        }, true);

        pageDocument.addEventListener('keydown', event => {
            if (!enabled || (event.key !== 'Enter' && event.key !== ' ')) return;
            const video = findMainVideoFromTarget(event.target);
            if (video) {
                releaseHlsForVideo(video);
                watchForPlayback(video);
            }
        }, true);
    }

    function startWatching() {
        installHlsHook();
        installPlayerEvents();
        startPosterObserver();
    }

    function removeManagedPosters() {
        for (const image of Array.from(managedPosterImages)) {
            if (image.isConnected) image.remove();
            managedPosterImages.delete(image);
        }
    }

    function stopWatching() {
        if (observer) observer.disconnect();
        observer = null;

        // 停用功能時放行尚未執行的清單，避免播放器被永久卡住。
        releaseAllPendingHls();
        removeManagedPosters();
    }

    function updateMenu() {
        if (menuCommandId !== null && typeof GM_unregisterMenuCommand === 'function') {
            try {
                GM_unregisterMenuCommand(menuCommandId);
            } catch (_) {}
        }

        if (typeof GM_registerMenuCommand === 'function') {
            const label = enabled
                ? 'MissAV 影片 Lazy Load：停用'
                : 'MissAV 影片 Lazy Load：啟用';
            menuCommandId = GM_registerMenuCommand(label, toggleForMissAV);
        }
    }

    function toggleForMissAV() {
        enabled = !enabled;
        GM_setValue(storageKey, enabled);
        updateMenu();

        if (enabled) {
            startWatching();
        } else {
            stopWatching();
        }
    }

    updateMenu();

    if (enabled) {
        startWatching();
    }
})();