// ==UserScript==
// @name         全域影片延遲載入（逐網站開關）
// @namespace    https://example.local/global-video-lazyload
// @version      0.4.7
// @description  Hls.js 延遲載入、排除縮圖預覽；一般播放器與 Plyr 均以 no-CORS 圖片圖層顯示封面；可逐網域開關。
// @match        *://*/*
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

    // Network-level manifest deferral. Only HLS/DASH playlists are held; media segments and ordinary API calls pass through.
    const pendingNetworkByVideo = new WeakMap();
    const pendingNetworkRecords = new Set();
    const pendingXHRByObject = new WeakMap();
    const xhrRequestInfo = new WeakMap();
    const knownVideoRefs = new Set();
    const knownVideoRefByElement = new WeakMap();
    const videoRequestTokens = new WeakMap();
    const networkReleasedVideos = new WeakSet();
    const hlsInstanceVideos = new WeakMap();
    const pendingHlsByVideo = new WeakMap();
    const pendingHlsRecords = new Set();
    const patchedHlsConstructors = new WeakSet();
    const bypassHlsLoadSource = new WeakSet();
    let hlsGlobalHookInstalled = false;
    let hlsDiscoveryStartedAt = 0;
    let hlsDiscoveryTimer = null;
    let hlsScriptLoadSeen = false;
    let hlsFinalDiagnosticLogged = false;
    let networkHooksInstalled = false;
    let loaderTimerHooksInstalled = false;
    const loaderTimerRecords = new Map();
    const recentLoaderTimerRecords = [];
    const MAX_RECENT_LOADER_TIMERS = 80;
    const PLYR_POSTER_FORCE_CLASS = 'vll-poster-force-visible';
    const PLYR_POSTER_STYLE_ID = 'vll-poster-fallback-style';
    const posterBoundVideos = new WeakSet();
    const posterImageByVideo = new WeakMap();
    const posterImageEventsBound = new WeakSet();
    let posterFallbackStyleInstalled = false;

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
        fetch: window.fetch,
        xhrOpen: typeof XMLHttpRequest !== 'undefined' ? XMLHttpRequest.prototype.open : null,
        xhrSend: typeof XMLHttpRequest !== 'undefined' ? XMLHttpRequest.prototype.send : null,
        xhrAbort: typeof XMLHttpRequest !== 'undefined' ? XMLHttpRequest.prototype.abort : null,
        documentCreateElement: typeof Document !== 'undefined' ? Document.prototype.createElement : null,
        setTimeout: window.setTimeout,
        clearTimeout: window.clearTimeout,
    };

    function isVideo(element) {
        const VideoConstructor = pageWindow.HTMLVideoElement || HTMLVideoElement;
        return typeof VideoConstructor !== 'undefined' && element instanceof VideoConstructor;
    }

    function isSource(element) {
        const SourceConstructor = pageWindow.HTMLSourceElement || HTMLSourceElement;
        return typeof SourceConstructor !== 'undefined' && element instanceof SourceConstructor;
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


    function installPlyrPosterFallbackStyle() {
        if (posterFallbackStyleInstalled || pageDocument.getElementById(PLYR_POSTER_STYLE_ID)) {
            posterFallbackStyleInstalled = true;
            return;
        }

        const style = pageDocument.createElement('style');
        style.id = PLYR_POSTER_STYLE_ID;
        style.textContent = '.plyr.' + PLYR_POSTER_FORCE_CLASS + ' .plyr__poster {' +
            'display:block !important;visibility:visible !important;opacity:1 !important;}';

        const parent = pageDocument.head || pageDocument.documentElement || pageDocument.body;
        if (parent) {
            parent.appendChild(style);
            posterFallbackStyleInstalled = true;
        }
    }

    function getVideoPosterURL(video) {
        if (!isVideo(video)) return '';
        const value = video.getAttribute('data-poster') || video.getAttribute('poster') || '';
        return value ? absoluteURL(video, value) : '';
    }

    function ensureNativeVideoPoster(video, posterURL) {
        // 保留網站自行設定的原生 poster；本腳本只補 data-poster 的情況。
        if (native.getAttribute.call(video, 'poster')) return false;

        const wrapper = video.parentElement;
        if (!wrapper) return false;

        const computedPosition = pageWindow.getComputedStyle
            ? pageWindow.getComputedStyle(wrapper).position
            : wrapper.style.position;
        if (!computedPosition || computedPosition === 'static') {
            wrapper.style.position = 'relative';
        }

        let image = posterImageByVideo.get(video);
        if (!image || !image.isConnected || image.parentElement !== wrapper) {
            image = wrapper.querySelector(':scope > .vll-native-poster-image');
            if (!image) {
                image = pageDocument.createElement('img');
                image.className = 'vll-native-poster-image';
                image.alt = '';
                image.draggable = false;
                image.setAttribute('aria-hidden', 'true');
                image.setAttribute('loading', 'eager');
                image.setAttribute('decoding', 'async');

                // 刻意不設定 crossorigin：使用一般圖片載入（no-CORS），
                // 與網站原本沒有 crossorigin 的 image preload 保持一致。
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

                wrapper.appendChild(image);
            }
            posterImageByVideo.set(video, image);
        }

        if (!posterImageEventsBound.has(image)) {
            posterImageEventsBound.add(image);
            image.addEventListener('load', () => {
                const loadedURL = image.currentSrc || image.src;
                if (image.dataset.vllLoadedLoggedURL !== loadedURL) {
                    image.dataset.vllLoadedLoggedURL = loadedURL;
                    console.debug('[Video Lazy Load] 一般播放器封面圖片已載入', loadedURL);
                }
                updatePlyrPosterVisibility(video);
            });
            image.addEventListener('error', () => {
                console.warn('[Video Lazy Load] 一般播放器封面圖片載入失敗', image.currentSrc || image.src);
            });
        }

        if (image.dataset.vllPosterUrl !== posterURL) {
            image.dataset.vllPosterUrl = posterURL;
            image.src = posterURL;
        }

        // SPA 導航時可能沿用已載入的圖片節點；補記已完成的載入狀態。
        if (image.complete && image.naturalWidth > 0) {
            const loadedURL = image.currentSrc || image.src;
            if (image.dataset.vllLoadedLoggedURL !== loadedURL) {
                image.dataset.vllLoadedLoggedURL = loadedURL;
                console.debug('[Video Lazy Load] 一般播放器封面圖片已載入', loadedURL);
            }
        }

        bindPlyrPosterEvents(video);
        updatePlyrPosterVisibility(video);
        console.debug('[Video Lazy Load] 已使用一般圖片圖層顯示封面', posterURL);
        return true;
    }

    function updatePlyrPosterVisibility(video) {
        if (!isVideo(video)) return;
        const container = video.closest('.plyr');
        const shouldShow = video.paused && !video.ended && video.currentTime <= 0;

        if (container) {
            if (shouldShow) {
                container.classList.add(PLYR_POSTER_FORCE_CLASS);
            } else {
                container.classList.remove(PLYR_POSTER_FORCE_CLASS);
            }
        }

        const posterImage = posterImageByVideo.get(video);
        if (posterImage) {
            posterImage.style.setProperty('display', shouldShow ? 'block' : 'none', 'important');
            posterImage.setAttribute('aria-hidden', shouldShow ? 'false' : 'true');
        }
    }

    function bindPlyrPosterEvents(video) {
        if (posterBoundVideos.has(video)) return;
        posterBoundVideos.add(video);

        // Playback state removes the fallback override; restore it only when paused at the beginning.
        video.addEventListener('play', () => updatePlyrPosterVisibility(video), true);
        video.addEventListener('playing', () => updatePlyrPosterVisibility(video), true);
        video.addEventListener('timeupdate', () => updatePlyrPosterVisibility(video), true);
        video.addEventListener('pause', () => updatePlyrPosterVisibility(video), true);
        video.addEventListener('emptied', () => updatePlyrPosterVisibility(video), true);
        video.addEventListener('seeking', () => updatePlyrPosterVisibility(video), true);
    }


    function ensurePlyrPosterImage(video, wrapper, posterURL) {
        let image = posterImageByVideo.get(video);

        if (!image || !image.isConnected) {
            image = wrapper.querySelector('.vll-plyr-poster-image');
            if (!image) {
                image = pageDocument.createElement('img');
                image.className = 'vll-plyr-poster-image';
                image.alt = '';
                image.draggable = false;
                image.setAttribute('aria-hidden', 'true');
                image.setAttribute('loading', 'eager');
                image.setAttribute('decoding', 'async');

                // Keep the image inside the video wrapper, above the video but below the player controls.
                const computedPosition = pageWindow.getComputedStyle
                    ? pageWindow.getComputedStyle(wrapper).position
                    : wrapper.style.position;
                if (!computedPosition || computedPosition === 'static') {
                    wrapper.style.position = 'relative';
                }

                image.style.setProperty('position', 'absolute', 'important');
                image.style.setProperty('inset', '0', 'important');
                image.style.setProperty('width', '100%', 'important');
                image.style.setProperty('height', '100%', 'important');
                image.style.setProperty('object-fit', 'contain', 'important');
                image.style.setProperty('object-position', 'center', 'important');
                image.style.setProperty('z-index', '2', 'important');
                image.style.setProperty('pointer-events', 'none', 'important');
                image.style.setProperty('background', 'transparent', 'important');

                image.addEventListener('load', () => {
                    console.debug('[Video Lazy Load] Plyr 封面圖片已載入', image.currentSrc || image.src);
                    updatePlyrPosterVisibility(video);
                }, { once: true });

                image.addEventListener('error', () => {
                    console.warn('[Video Lazy Load] Plyr 封面圖片載入失敗', image.currentSrc || image.src);
                }, { once: true });

                // Place it after the existing poster overlay so it is not covered by Plyr's empty poster layer.
                wrapper.appendChild(image);
            }

            posterImageByVideo.set(video, image);
        }

        if (image.dataset.vllPosterUrl !== posterURL) {
            image.dataset.vllPosterUrl = posterURL;
            image.src = posterURL;
        }

        updatePlyrPosterVisibility(video);
        return image;
    }

    function ensureVideoPoster(video) {
        if (!enabled || !isVideo(video) || isThumbnailPreview(video)) return false;

        const posterURL = getVideoPosterURL(video);
        if (!posterURL) return false;

        const container = video.closest('.plyr');
        // 非 Plyr 播放器不建立自製覆蓋層，改用 HTMLVideoElement 原生 poster。
        // 這可涵蓋像 MissAV 目前這種只有 video.player + data-poster 的 DOM。
        if (!container) return ensureNativeVideoPoster(video, posterURL);

        let poster = container.querySelector('.plyr__poster');
        if (!poster) {
            const wrapper = container.querySelector('.plyr__video-wrapper') || container;
            poster = pageDocument.createElement('div');
            poster.className = 'plyr__poster';
            wrapper.appendChild(poster);
        }

        poster.removeAttribute('hidden');

        const escapedURL = posterURL.replace(/\\/g, '%5C').replace(/"/g, '%22');
        const currentBackground = poster.style.backgroundImage;
        if (!currentBackground || currentBackground === 'none') {
            poster.style.backgroundImage = 'url("' + escapedURL + '")';
        }

        if (!poster.style.backgroundPosition) poster.style.backgroundPosition = 'center';
        if (!poster.style.backgroundRepeat) poster.style.backgroundRepeat = 'no-repeat';
        if (!poster.style.backgroundSize) poster.style.backgroundSize = 'contain';

        const wrapper = container.querySelector('.plyr__video-wrapper') || container;
        ensurePlyrPosterImage(video, wrapper, posterURL);

        installPlyrPosterFallbackStyle();
        bindPlyrPosterEvents(video);
        updatePlyrPosterVisibility(video);
        return true;
    }

    function ensureVideoPostersInNode(node) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE) return;

        const players = new Set();
        if (node.matches && node.matches('.plyr')) players.add(node);

        const parentPlayer = node.closest ? node.closest('.plyr') : null;
        if (parentPlayer) players.add(parentPlayer);

        if (node.querySelectorAll) {
            for (const player of node.querySelectorAll('.plyr')) players.add(player);
        }

        for (const player of players) {
            for (const video of player.querySelectorAll('video')) {
                ensureVideoPoster(video);
            }
        }
    }

    function shouldDefer(element) {
        if (!enabled) return false;

        if (isVideo(element)) {
            rememberVideo(element);
            return !releasedVideos.has(element) && !isThumbnailPreview(element);
        }

        if (isSource(element)) {
            const owner = getOwnerVideo(element);
            if (owner) return !releasedVideos.has(owner) && !isThumbnailPreview(owner);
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
        if (!isVideo(video) || isThumbnailPreview(video)) return;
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
            if (isThumbnailPreview(owner)) flushElement(source);
            else {
                captureExistingSrc(source);
                observeVideo(owner);
            }
        } else if (source.isConnected && hasPending(source)) {
            // source 最後被放進 audio 或 picture，而非 video：不應阻止它。
            flushElement(source);
        }
    }

    function scanVideo(video, lateEnable = false) {
        if (!isVideo(video)) return;
        rememberVideo(video);
        ensureVideoPoster(video);

        // 預覽影片維持網站原本的行為；若先前在 detached 狀態被暫存，插入後立即還原。
        if (isThumbnailPreview(video)) {
            flushElement(video);
            for (const source of video.querySelectorAll('source')) flushElement(source);
            return;
        }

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


    const PREVIEW_HINT = /(?:thumbnail|thumb(?:nail)?|teaser|recommend(?:ation)?|related|suggest(?:ion)?|hover[-_\s]?preview|preview[-_\s]?(?:video|clip|media)|(?:video|clip)[-_\s]?preview|(?:^|[\s_-])preview(?:$|[\s_-]))/i;

    function rememberVideo(video) {
        if (!isVideo(video) || knownVideoRefByElement.has(video) || typeof WeakRef !== 'function') return;
        const ref = new WeakRef(video);
        knownVideoRefByElement.set(video, ref);
        knownVideoRefs.add(ref);
    }

    function isThumbnailPreview(video) {
        if (!isVideo(video)) return false;

        let node = video;
        let depth = 0;
        while (node && node.nodeType === Node.ELEMENT_NODE && depth < 8) {
            const identity = String(node.id || '') + ' ' + String(node.className || '');
            if (PREVIEW_HINT.test(identity)) return true;
            if (node.hasAttribute && (
                node.hasAttribute('data-preview') ||
                node.hasAttribute('data-thumbnail') ||
                node.hasAttribute('data-thumb') ||
                node.hasAttribute('data-teaser')
            )) return true;
            const aria = node.getAttribute && node.getAttribute('aria-label');
            if (aria && /thumbnail|preview|teaser/i.test(aria)) return true;
            node = node.parentElement;
            depth++;
        }

        const rect = video.getBoundingClientRect ? video.getBoundingClientRect() : null;
        if (rect && rect.width > 0 && rect.height > 0 && rect.width <= 220 && rect.height <= 125 && !video.controls) {
            return true;
        }

        // Muted, looping, autoplaying videos without controls are commonly hover/background previews.
        if (video.muted && video.loop && video.autoplay && !video.controls) return true;

        return false;
    }

    function getVideoArea(video) {
        try {
            const rect = video.getBoundingClientRect();
            return Math.max(0, rect.width) * Math.max(0, rect.height);
        } catch (_) {
            return 0;
        }
    }

    function getVideoScore(video) {
        if (!isVideo(video) || isThumbnailPreview(video)) return -Infinity;

        let score = 0;
        const ownClass = String(video.className || '');
        const parentClass = video.parentElement
            ? String(video.parentElement.className || '') + ' ' + String(video.parentElement.id || '')
            : '';
        const wrapper = video.closest
            ? video.closest('.plyr, .plyr__video-wrapper, [class*="video-player"], [id*="player"], [data-player]')
            : null;

        if (/(^|[\s_-])(player|plyr)(?=$|[\s_-])/i.test(ownClass)) score += 5;
        if (wrapper) score += 4;
        if (/(^|[\s_-])(player|plyr)(?=$|[\s_-])/i.test(parentClass)) score += 2;
        if (video.controls) score += 3;
        if (video.hasAttribute('poster') || video.hasAttribute('data-poster')) score += 2;

        const area = getVideoArea(video);
        if (area >= 160000) score += 5;
        else if (area >= 70000) score += 3;
        else if (area >= 40000) score += 1;

        if (video.closest && video.closest('main, article, [role="main"]')) score += 1;
        if (video.muted && video.loop && video.autoplay && !video.controls) score -= 3;
        return score;
    }

    function collectVideoCandidates() {
        const videos = new Set();
        try {
            for (const video of document.querySelectorAll('video')) videos.add(video);
        } catch (_) {}

        for (const ref of Array.from(knownVideoRefs)) {
            const video = ref.deref();
            if (video) videos.add(video);
            else knownVideoRefs.delete(ref);
        }

        return Array.from(videos)
            .map(video => ({ video, score: getVideoScore(video), area: getVideoArea(video) }))
            .filter(item => item.score >= 4);
    }

    function getVideoIdentityTokens(video) {
        const values = [];
        for (const name of ['poster', 'data-poster', 'src', 'data-src']) {
            const value = video.getAttribute(name);
            if (value) values.push(value);
        }

        const tokens = new Set(videoRequestTokens.get(video) || []);
        for (const value of values) {
            let decoded = String(value).toLowerCase();
            try { decoded = decodeURIComponent(decoded); } catch (_) {}
            const matches = decoded.match(/[a-z]{2,}[-_]\d{3,}|[a-z0-9]{9,}/gi) || [];
            for (const token of matches) {
                if (!/^(?:https|http|www|surrit|cloudfront|googlevideo)$/i.test(token)) {
                    tokens.add(token.toLowerCase());
                }
            }
        }
        return Array.from(tokens);
    }

    function choosePrimaryVideoForRequest(requestURL) {
        const allVideos = new Set();
        try {
            for (const video of document.querySelectorAll('video')) allVideos.add(video);
        } catch (_) {}
        for (const ref of Array.from(knownVideoRefs)) {
            const video = ref.deref();
            if (video) allVideos.add(video);
            else knownVideoRefs.delete(ref);
        }

        const candidates = Array.from(allVideos)
            .map(video => ({ video, score: getVideoScore(video), area: getVideoArea(video) }))
            .filter(item => item.score >= 4);
        if (!candidates.length) return null;

        let decodedURL = String(requestURL).toLowerCase();
        try { decodedURL = decodeURIComponent(decodedURL); } catch (_) {}

        const matchesURL = video => getVideoIdentityTokens(video).some(token => decodedURL.includes(token));
        const previewMatches = Array.from(allVideos).filter(video => isThumbnailPreview(video) && matchesURL(video));
        const matched = candidates.filter(item => matchesURL(item.video));
        if (previewMatches.length && matched.length === 0) return null;
        if (matched.length === 1) return matched[0].video;
        if (matched.length > 1) {
            matched.sort((a, b) => b.score - a.score || b.area - a.area);
            if (matched[0].score >= matched[1].score + 2 || matched[0].area >= matched[1].area * 1.7) {
                return matched[0].video;
            }
            return null;
        }

        candidates.sort((a, b) => b.score - a.score || b.area - a.area);
        if (candidates.length === 1) return candidates[0].video;

        const first = candidates[0];
        const second = candidates[1];
        if (first.score >= second.score + 2 || (first.area > 0 && first.area >= second.area * 1.7)) {
            return first.video;
        }
        return null;
    }

    function isManifestRequest(url) {
        let path = String(url || '').toLowerCase().split(/[?#]/, 1)[0];
        try { path = new URL(path, location.href).pathname.toLowerCase(); } catch (_) {}
        return /\.(?:m3u8|mpd)$/.test(path);
    }

    function getPendingNetworkList(video, create = false) {
        let list = pendingNetworkByVideo.get(video);
        if (!list && create) {
            list = [];
            pendingNetworkByVideo.set(video, list);
        }
        return list;
    }

    function hasPendingNetwork(video) {
        const list = getPendingNetworkList(video);
        return !!(list && list.some(record => record.active));
    }

    function removePendingNetworkRecord(record, keepTimeout = false) {
        if (!record || !record.active) return;
        record.active = false;
        if (!keepTimeout && record.timeoutRecord) cancelLoaderTimeout(record.timeoutRecord);
        pendingNetworkRecords.delete(record);

        if (record.signal && record.abortHandler) {
            try { record.signal.removeEventListener('abort', record.abortHandler); } catch (_) {}
        }

        const list = getPendingNetworkList(record.video);
        if (list) {
            const index = list.indexOf(record);
            if (index >= 0) list.splice(index, 1);
            if (!list.length) pendingNetworkByVideo.delete(record.video);
        }

        if (record.kind === 'xhr' && pendingXHRByObject.get(record.xhr) === record) {
            pendingXHRByObject.delete(record.xhr);
        }
    }

    function registerPendingNetworkRecord(record) {
        record.active = true;
        pendingNetworkRecords.add(record);
        getPendingNetworkList(record.video, true).push(record);
        if (record.kind === 'xhr') pendingXHRByObject.set(record.xhr, record);
    }

    function releaseNetworkRecord(record) {
        if (!record || !record.active) return;
        removePendingNetworkRecord(record, true);
        if (record.timeoutRecord) activateLoaderTimeout(record.timeoutRecord);

        if (record.kind === 'xhr') {
            try {
                if (record.xhr.readyState === XMLHttpRequest.OPENED) {
                    native.xhrSend.call(record.xhr, record.body);
                    console.debug('[Video Lazy Load] 已放行 XHR 播放清單請求（逾時計時同步啟動）');
                } else if (record.timeoutRecord) {
                    cancelLoaderTimeout(record.timeoutRecord);
                }
            } catch (error) {
                console.warn('[Video Lazy Load] XHR 播放清單放行失敗', error);
            }
            return;
        }

        try {
            const result = native.fetch.call(record.thisArg, record.input, record.init);
            Promise.resolve(result).then(record.resolve, record.reject);
            console.debug('[Video Lazy Load] 已放行 Fetch 播放清單請求');
        } catch (error) {
            record.reject(error);
        }
    }

    function releaseNetworkForVideo(video) {
        releaseHlsForVideo(video);
        const list = getPendingNetworkList(video);
        if (!list || !list.length) return;
        for (const record of list.slice()) releaseNetworkRecord(record);
    }

    function releaseAllNetworkRequests() {
        releaseAllHlsSources();
        for (const record of Array.from(pendingNetworkRecords)) releaseNetworkRecord(record);
    }

    function findPlayerVideoFromTarget(target) {
        if (!target || !target.closest) return null;

        const direct = target.closest('video');
        if (direct && !isThumbnailPreview(direct)) return direct;

        const player = target.closest('.plyr, .plyr__video-wrapper, [class*="video-player"], [id*="player"], [data-player]');
        if (!player) return null;

        const videos = Array.from(player.querySelectorAll('video'))
            .filter(video => !isThumbnailPreview(video));
        if (!videos.length) return null;

        videos.sort((a, b) => getVideoScore(b) - getVideoScore(a) || getVideoArea(b) - getVideoArea(a));
        return videos[0];
    }



    function rememberVideoRequestURL(video, url) {
        if (!isVideo(video) || !url) return;
        let set = videoRequestTokens.get(video);
        if (!set) {
            set = new Set();
            videoRequestTokens.set(video, set);
        }
        let decoded = String(url).toLowerCase();
        try { decoded = decodeURIComponent(decoded); } catch (_) {}
        const tokens = decoded.match(/[a-z]{2,}[-_]\d{3,}|[a-z0-9-]{12,}/gi) || [];
        for (const token of tokens) {
            if (!/^(?:https|http|www|surrit|cloudfront|googlevideo)$/i.test(token)) {
                set.add(token);
            }
        }
    }

    function getHlsMedia(instance) {
        const remembered = hlsInstanceVideos.get(instance);
        if (isVideo(remembered)) return remembered;

        try {
            if (isVideo(instance.media)) return instance.media;
        } catch (_) {}
        try {
            if (isVideo(instance._media)) return instance._media;
        } catch (_) {}
        return null;
    }

    function removePendingHlsRecord(record) {
        if (!record || !record.active) return;
        record.active = false;
        pendingHlsRecords.delete(record);
        const list = pendingHlsByVideo.get(record.video);
        if (list) {
            list.delete(record);
            if (!list.size) pendingHlsByVideo.delete(record.video);
        }
    }

    function queueHlsLoadSource(instance, video, originalLoadSource, args) {
        const previous = instance && instance.__vllPendingHlsRecord;
        if (previous) removePendingHlsRecord(previous);

        const record = {
            instance,
            video,
            originalLoadSource,
            args,
            active: true,
        };

        let list = pendingHlsByVideo.get(video);
        if (!list) {
            list = new Set();
            pendingHlsByVideo.set(video, list);
        }
        list.add(record);
        pendingHlsRecords.add(record);

        try {
            Object.defineProperty(instance, '__vllPendingHlsRecord', {
                configurable: true,
                value: record,
            });
        } catch (_) {
            try { instance.__vllPendingHlsRecord = record; } catch (_) {}
        }

        console.debug('[Video Lazy Load] 已暫緩 Hls.js loadSource()', args[0]);
    }

    function releaseHlsForVideo(video) {
        const list = pendingHlsByVideo.get(video);
        if (!list || !list.size) return;

        for (const record of Array.from(list)) {
            if (!record.active) continue;
            removePendingHlsRecord(record);
            networkReleasedVideos.add(video);
            rememberVideoRequestURL(video, record.args[0]);

            try {
                bypassHlsLoadSource.add(record.instance);
                record.originalLoadSource.apply(record.instance, record.args);
                console.debug('[Video Lazy Load] 使用者啟動播放，已放行 Hls.js loadSource()');
            } catch (error) {
                console.warn('[Video Lazy Load] 放行 Hls.js loadSource() 失敗', error);
            } finally {
                bypassHlsLoadSource.delete(record.instance);
                try { delete record.instance.__vllPendingHlsRecord; } catch (_) {}
            }
        }
    }

    function releaseAllHlsSources() {
        for (const record of Array.from(pendingHlsRecords)) {
            if (!record.active) continue;
            removePendingHlsRecord(record);
            networkReleasedVideos.add(record.video);
            rememberVideoRequestURL(record.video, record.args[0]);

            try {
                bypassHlsLoadSource.add(record.instance);
                record.originalLoadSource.apply(record.instance, record.args);
            } catch (error) {
                console.warn('[Video Lazy Load] 停用時放行 Hls.js loadSource() 失敗', error);
            } finally {
                bypassHlsLoadSource.delete(record.instance);
                try { delete record.instance.__vllPendingHlsRecord; } catch (_) {}
            }
        }
    }

    function patchHlsConstructor(HlsConstructor) {
        if (typeof HlsConstructor !== 'function' || !HlsConstructor.prototype) return false;
        if (patchedHlsConstructors.has(HlsConstructor)) return true;

        const prototype = HlsConstructor.prototype;
        const originalAttachMedia = prototype.attachMedia;
        const originalLoadSource = prototype.loadSource;
        if (typeof originalAttachMedia !== 'function' || typeof originalLoadSource !== 'function') {
            console.debug('[Video Lazy Load] 偵測到 Hls 全域值，但缺少 attachMedia/loadSource', {
                type: typeof HlsConstructor,
                attachMedia: typeof originalAttachMedia,
                loadSource: typeof originalLoadSource,
            });
            return false;
        }

        patchedHlsConstructors.add(HlsConstructor);

        prototype.attachMedia = function (data) {
            const result = originalAttachMedia.apply(this, arguments);
            const media = data && typeof data === 'object' && 'media' in data
                ? data.media
                : data;

            if (isVideo(media)) {
                hlsInstanceVideos.set(this, media);
                rememberVideo(media);
            }
            return result;
        };

        prototype.loadSource = function (url) {
            const args = Array.from(arguments);
            if (bypassHlsLoadSource.has(this) || !enabled || !isManifestRequest(url)) {
                return originalLoadSource.apply(this, args);
            }

            let video = getHlsMedia(this);
            if (!video) video = choosePrimaryVideoForRequest(url);

            if (!isVideo(video) || isThumbnailPreview(video)) {
                return originalLoadSource.apply(this, args);
            }

            // An attached Hls.js instance is a stronger player signal than element size/class scoring.
            const explicitlyAttached = hlsInstanceVideos.get(this) === video;
            if (!explicitlyAttached && getVideoScore(video) < 4) {
                return originalLoadSource.apply(this, args);
            }

            if (networkReleasedVideos.has(video)) {
                return originalLoadSource.apply(this, args);
            }

            queueHlsLoadSource(this, video, originalLoadSource, args);
            return;
        };

        console.info('[Video Lazy Load] 已掛接 Hls.js API 攔截器', {
            version: HlsConstructor.version || HlsConstructor.VERSION || 'unknown',
        });
        return true;
    }

    function describeHlsGlobal() {
        let value;
        let descriptor;
        try {
            value = pageWindow.Hls;
            descriptor = Object.getOwnPropertyDescriptor(pageWindow, 'Hls');
        } catch (error) {
            return { readError: String(error) };
        }

        const prototype = value && (typeof value === 'function' ? value.prototype : value.default && value.default.prototype);
        let userscriptWorldHls;
        try { userscriptWorldHls = window.Hls; } catch (_) {}
        let sandboxMode = 'unavailable';
        try { sandboxMode = typeof GM_info !== 'undefined' ? GM_info.sandboxMode : 'GM_info unavailable'; } catch (_) {}

        return {
            sandboxMode,
            sameWindowObject: window === pageWindow,
            userscriptWorldHlsType: typeof userscriptWorldHls,
            typeofWindowHls: typeof value,
            hasValue: !!value,
            version: value && (value.version || value.VERSION || (value.default && (value.default.version || value.default.VERSION))) || null,
            descriptor: descriptor ? {
                configurable: descriptor.configurable,
                enumerable: descriptor.enumerable,
                hasGetter: typeof descriptor.get === 'function',
                hasSetter: typeof descriptor.set === 'function',
                valueType: typeof descriptor.value,
            } : null,
            defaultType: value && typeof value.default,
            prototypeType: prototype && typeof prototype,
            attachMediaType: prototype && typeof prototype.attachMedia,
            loadSourceType: prototype && typeof prototype.loadSource,
            keys: value && typeof value === 'object' ? Object.keys(value).slice(0, 15) : null,
        };
    }

    function tryPatchCurrentHls(source = 'discovery') {
        let candidates = [];
        try {
            const value = pageWindow.Hls;
            if (value) candidates.push(value);
            if (value && value.default) candidates.push(value.default);
        } catch (_) {}

        for (const candidate of candidates) {
            if (patchHlsConstructor(candidate)) {
                if (hlsDiscoveryTimer !== null) {
                    native.clearTimeout.call(window, hlsDiscoveryTimer);
                    hlsDiscoveryTimer = null;
                }
                console.info('[Video Lazy Load] Hls.js API 已就緒', { source });
                return true;
            }
        }
        return false;
    }

    function scheduleHlsDiscovery() {
        if (tryPatchCurrentHls('poll')) return;

        if (performance.now() - hlsDiscoveryStartedAt >= 60000) {
            hlsDiscoveryTimer = null;
            if (!hlsFinalDiagnosticLogged) {
                hlsFinalDiagnosticLogged = true;
                console.warn('[Video Lazy Load][診斷] 60 秒內未能掛接 Hls.js', {
                    scriptLoadSeen: hlsScriptLoadSeen,
                    global: describeHlsGlobal(),
                });
            }
            return;
        }

        hlsDiscoveryTimer = native.setTimeout.call(window, scheduleHlsDiscovery, 50);
    }

    function installHlsGlobalHook() {
        if (hlsGlobalHookInstalled) return;
        hlsGlobalHookInstalled = true;
        hlsDiscoveryStartedAt = performance.now();

        const descriptor = Object.getOwnPropertyDescriptor(pageWindow, 'Hls');
        let currentValue;
        try { currentValue = pageWindow.Hls; } catch (_) {}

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
            } catch (error) {
                console.warn('[Video Lazy Load] 安裝 Hls.js 全域 setter 失敗，改用載入事件偵測', error);
            }
        } else if (!currentValue) {
            console.info('[Video Lazy Load] window.Hls 已存在不可設定的空全域屬性，啟用載入事件與輪詢偵測');
        }

        console.info('[Video Lazy Load][診斷] Hls.js 掛接監視已啟動', {
            initialGlobal: describeHlsGlobal(),
            scriptDescriptorConfigurable: !descriptor || descriptor.configurable !== false,
        });

        // The load event fires after an external script executes. This catches UMD globals
        // declared as non-configurable window properties before the library assigns its constructor.
        pageDocument.addEventListener('load', event => {
            const target = event.target;
            const ScriptElement = pageWindow.HTMLScriptElement || HTMLScriptElement;
            if (!(target instanceof ScriptElement)) return;
            const src = String(target.src || target.getAttribute('src') || '');
            if (/hls(?:\.min)?\.js(?:[?#]|$)/i.test(src)) {
                hlsScriptLoadSeen = true;
                console.info('[Video Lazy Load][診斷] 偵測到 Hls.js script load 事件', {
                    src,
                    global: describeHlsGlobal(),
                });
                tryPatchCurrentHls('script-load:' + src);
            }
        }, true);

        // Polling is a fallback for dynamic script loaders and cases where window.Hls cannot be redefined.
        // Use the captured native timer to avoid interacting with the generic timeout wrapper.
        if (!tryPatchCurrentHls('initial')) {
            scheduleHlsDiscovery();
        }
    }

    function getCallerStackKey(skipInternalFrames = 0) {
        const lines = String(new Error().stack || '').split('\n').slice(2 + skipInternalFrames, 6 + skipInternalFrames);
        return lines.map(line => line
            .trim()
            .replace(/:\d+:\d+\)?$/, ')')
            .replace(/:\d+\)?$/, ')')
        ).join('\n');
    }

    function removeLoaderTimerRecord(record) {
        if (!record) return;
        if (loaderTimerRecords.get(record.id) === record) {
            loaderTimerRecords.delete(record.id);
        }
        const index = recentLoaderTimerRecords.indexOf(record);
        if (index >= 0) recentLoaderTimerRecords.splice(index, 1);
    }

    function makeLoaderTimerCallback(record) {
        return function (...args) {
            removeLoaderTimerRecord(record);
            if (record.cancelled) return;
            return record.callback.apply(this, args);
        };
    }

    function cancelLoaderTimeout(record) {
        if (!record || record.cancelled) return;
        record.cancelled = true;
        if (record.nativeId !== null) {
            try { native.clearTimeout.call(window, record.nativeId); } catch (_) {}
            record.nativeId = null;
        }
        removeLoaderTimerRecord(record);
    }

    function activateLoaderTimeout(record) {
        if (!record || record.cancelled || !record.paused) return;
        record.nativeId = native.setTimeout.call(
            window,
            makeLoaderTimerCallback(record),
            record.delay,
            ...record.args
        );
        record.paused = false;
    }

    function claimLoaderTimeoutForCurrentRequest() {
        const stackKey = getCallerStackKey(2);
        const now = performance.now();

        for (let i = recentLoaderTimerRecords.length - 1; i >= 0; i--) {
            const record = recentLoaderTimerRecords[i];
            if (!record || record.cancelled || record.claimed || record.paused) continue;
            if (now - record.createdAt > 250) continue;
            if (!record.stackKey || record.stackKey !== stackKey) continue;

            record.claimed = true;
            record.paused = true;
            try { native.clearTimeout.call(window, record.nativeId); } catch (_) {}
            record.nativeId = null;
            return record;
        }
        return null;
    }

    function installLoaderTimerHooks() {
        if (loaderTimerHooksInstalled || !native.setTimeout || !native.clearTimeout) return;
        loaderTimerHooksInstalled = true;

        // Track timers from the same caller stack as a manifest XHR; do not rely on minifiable Function.name.
        window.setTimeout = function (callback, delay, ...args) {
            if (!enabled || typeof callback !== 'function') {
                return native.setTimeout.call(this, callback, delay, ...args);
            }

            const record = {
                id: null,
                nativeId: null,
                callback,
                delay: Math.max(0, Number(delay) || 0),
                args,
                stackKey: getCallerStackKey(1),
                createdAt: performance.now(),
                claimed: false,
                paused: false,
                cancelled: false,
            };

            const id = native.setTimeout.call(
                this,
                makeLoaderTimerCallback(record),
                delay,
                ...args
            );
            record.id = id;
            record.nativeId = id;
            loaderTimerRecords.set(id, record);
            recentLoaderTimerRecords.push(record);

            while (recentLoaderTimerRecords.length > MAX_RECENT_LOADER_TIMERS) {
                const oldest = recentLoaderTimerRecords.shift();
                if (oldest && !oldest.claimed) removeLoaderTimerRecord(oldest);
            }

            return id;
        };

        window.clearTimeout = function (id) {
            const record = loaderTimerRecords.get(id);
            if (record) {
                if (record.nativeId !== null) {
                    try { native.clearTimeout.call(this, record.nativeId); } catch (_) {}
                    record.nativeId = null;
                }
                record.cancelled = true;
                removeLoaderTimerRecord(record);
                return;
            }
            return native.clearTimeout.call(this, id);
        };
    }

    function installNetworkHooks() {
        if (networkHooksInstalled) return;
        networkHooksInstalled = true;
        installHlsGlobalHook();
        installLoaderTimerHooks();

        // Track detached videos created by scripts; HLS libraries may request a manifest before appendChild completes.
        if (native.documentCreateElement) {
            Document.prototype.createElement = function (name) {
                const element = native.documentCreateElement.apply(this, arguments);
                if (String(name).toLowerCase() === 'video') rememberVideo(element);
                return element;
            };
        }

        if (native.fetch) {
            window.fetch = function (input, init) {
                if (!enabled) return native.fetch.apply(this, arguments);

                const requestObject = typeof Request !== 'undefined' && input instanceof Request ? input : null;
                const requestURL = requestObject ? requestObject.url : String(input);
                if (!isManifestRequest(requestURL)) {
                    return native.fetch.apply(this, arguments);
                }

                const video = choosePrimaryVideoForRequest(requestURL);
                if (video && networkReleasedVideos.has(video)) {
                    return native.fetch.apply(this, arguments);
                }
                if (!video) {
                    console.info('[Video Lazy Load] m3u8/Fetch 未暫緩：無法辨識主要播放器', requestURL);
                    return native.fetch.apply(this, arguments);
                }

                const signal = (init && init.signal) || (requestObject && requestObject.signal) || null;
                if (signal && signal.aborted) return native.fetch.apply(this, arguments);

                const timeoutRecord = null;

                const savedInit = init && typeof init === 'object' ? Object.assign({}, init) : init;

                return new Promise((resolve, reject) => {
                    const record = {
                        kind: 'fetch',
                        video,
                        input,
                        init: savedInit,
                        thisArg: this,
                        resolve,
                        reject,
                        signal,
                        timeoutRecord,
                        abortHandler: null,
                        active: true,
                    };

                    if (signal && typeof signal.addEventListener === 'function') {
                        record.abortHandler = () => {
                            removePendingNetworkRecord(record);
                            reject(signal.reason !== undefined
                                ? signal.reason
                                : new DOMException('The operation was aborted.', 'AbortError'));
                        };
                        signal.addEventListener('abort', record.abortHandler, { once: true });
                    }

                    registerPendingNetworkRecord(record);
                    console.debug('[Video Lazy Load] 暫緩 Fetch 播放清單請求');
                });
            };
        }

        if (native.xhrOpen && native.xhrSend) {
            XMLHttpRequest.prototype.open = function (method, url, async) {
                const previous = pendingXHRByObject.get(this);
                if (previous) removePendingNetworkRecord(previous);

                const result = native.xhrOpen.apply(this, arguments);
                xhrRequestInfo.set(this, {
                    method: String(method || 'GET').toUpperCase(),
                    url: String(url),
                    async: async !== false,
                });
                return result;
            };

            XMLHttpRequest.prototype.send = function (body) {
                const info = xhrRequestInfo.get(this);
                if (enabled && info && info.async && isManifestRequest(info.url)) {
                    const video = choosePrimaryVideoForRequest(info.url);
                    if (video && networkReleasedVideos.has(video)) {
                        return native.xhrSend.apply(this, arguments);
                    }
                    if (video) {
                        const timeoutRecord = claimLoaderTimeoutForCurrentRequest();
                        if (timeoutRecord) {
                            const record = { kind: 'xhr', video, xhr: this, body, timeoutRecord, active: true };
                            registerPendingNetworkRecord(record);
                            console.debug('[Video Lazy Load] 暫緩 XHR 播放清單請求（已配對同一呼叫堆疊的計時器）');
                            return;
                        }
                        console.warn('[Video Lazy Load][診斷] m3u8/XHR 未暫緩：未找到同一呼叫堆疊的計時器', {
                            url: info.url,
                            xhrCallerStack: getCallerStackKey(2),
                            recentTimerCount: recentLoaderTimerRecords.length,
                            recentTimers: recentLoaderTimerRecords.slice(-12).map(record => ({
                                ageMs: Math.round(performance.now() - record.createdAt),
                                delayMs: record.delay,
                                claimed: record.claimed,
                                paused: record.paused,
                                cancelled: record.cancelled,
                                stackKey: record.stackKey,
                            })),
                        });
                    } else {
                        console.info('[Video Lazy Load] m3u8/XHR 未暫緩：無法辨識主要播放器', info.url);
                    }
                }
                return native.xhrSend.apply(this, arguments);
            };

            if (native.xhrAbort) {
                XMLHttpRequest.prototype.abort = function () {
                    const record = pendingXHRByObject.get(this);
                    if (record) removePendingNetworkRecord(record);
                    return native.xhrAbort.apply(this, arguments);
                };
            }
        }

        document.addEventListener('pointerdown', event => {
            const video = findPlayerVideoFromTarget(event.target);
            if (!video) return;
            releaseNetworkForVideo(video);
            if (hasDeferredMedia(video)) releaseVideo(video);
        }, true);
    }

    function installHooks() {
        if (hooksInstalled) return;
        hooksInstalled = true;
        installNetworkHooks();

        // 網站在 hover 預覽或使用者按下播放時呼叫 play()：先還原延遲來源，
        // 再於同一個呼叫堆疊執行原生 play，避免網站的第一次播放請求落空。
        if (native.mediaPlay) {
            HTMLMediaElement.prototype.play = function (...args) {
                if (isVideo(this) && !isThumbnailPreview(this)) {
                    releaseNetworkForVideo(this);
                    if (hasDeferredMedia(this)) releaseVideo(this);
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
        installPlyrPosterFallbackStyle();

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
                } else if (
                    record.type === 'attributes' &&
                    record.attributeName === 'data-poster' &&
                    isVideo(record.target)
                ) {
                    ensureVideoPoster(record.target);
                }

                for (const node of record.addedNodes || []) {
                    scanNode(node, lateEnable);
                    ensureVideoPostersInNode(node);
                }
            }
        });

        try {
            observer.observe(document, {
                subtree: true,
                childList: true,
                attributes: true,
                attributeFilter: ['src', 'data-poster'],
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

        releaseAllNetworkRequests();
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
        } else {
            stopWatchingAndRelease();
        }
    }

    updateMenu();

    if (enabled) {
        startWatching(false);
    } else {
    }
})();