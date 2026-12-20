/*!
 * JavaScript Cookie v2.0.2
 * https://github.com/js-cookie/js-cookie
 *
 * Copyright 2006, 2015 Klaus Hartl
 * Released under the MIT license
 */
! function (a) {
    if ("function" == typeof define && define.amd) define(a);
    else if ("object" == typeof exports) module.exports = a();
    else {
        var b = window.Cookies,
            c = window.Cookies = a(window.jQuery);
        c.noConflict = function () {
            return window.Cookies = b, c
        }
    }
  }(function () {
    function a() {
        for (var a = 0, b = {}; a < arguments.length; a++) {
            var c = arguments[a];
            for (var d in c) b[d] = c[d]
        }
        return b
    }
  
    function b(c) {
        function d(b, e, f) {
            var g;
            if (arguments.length > 1) {
                if (f = a({
                        path: "/"
                    }, d.defaults, f), "number" == typeof f.expires) {
                    var h = new Date;
                    h.setMilliseconds(h.getMilliseconds() + 864e5 * f.expires), f.expires = h
                }
                try {
                    g = JSON.stringify(e), /^[\{\[]/.test(g) && (e = g)
                } catch (a) {}
                return e = encodeURIComponent(String(e)), e = e.replace(/%(23|24|26|2B|3A|3C|3E|3D|2F|3F|40|5B|5D|5E|60|7B|7D|7C)/g, decodeURIComponent), b = encodeURIComponent(String(b)), b = b.replace(/%(23|24|26|2B|5E|60|7C)/g, decodeURIComponent), b = b.replace(/[\(\)]/g, escape), document.cookie = [b, "=", e, f.expires && "; expires=" + f.expires.toUTCString(), f.path && "; path=" + f.path, f.domain && "; domain=" + f.domain, f.secure ? "; secure" : ""].join("")
            }
            b || (g = {});
            for (var i = document.cookie ? document.cookie.split("; ") : [], j = /(%[0-9A-Z]{2})+/g, k = 0; k < i.length; k++) {
                var l = i[k].split("="),
                    m = l[0].replace(j, decodeURIComponent),
                    n = l.slice(1).join("=");
                if ('"' === n.charAt(0) && (n = n.slice(1, -1)), n = c && c(n, m) || n.replace(j, decodeURIComponent), this.json) try {
                    n = JSON.parse(n)
                } catch (a) {}
                if (b === m) {
                    g = n;
                    break
                }
                b || (g[m] = n)
            }
            return g
        }
        return d.get = d.set = d, d.getJSON = function () {
            return d.apply({
                json: !0
            }, [].slice.call(arguments))
        }, d.defaults = {}, d.remove = function (b, c) {
            d(b, "", a(c, {
                expires: -1
            }))
        }, d.withConverter = b, d
    }
    return b()
  });
$(document).ready(function(){
    if ($("body").hasClass("video-page")) {
        var e = $.cookie("fake_player_adv");
        null != e && "3" != e && "undefined" != e || ($(".html-player").addClass("open-tool"), $(".fake-player").addClass("open-tool"), $(".fake-player-wrap").addClass("show-fake"), $(".fake-player-wrap").on("click", function () {
            $(this).hasClass("show-fake") && ($(".pop-fade").addClass("open-tool"), $(".fake-player").removeClass("open-tool"), $(".pop-adv").addClass("open-tool"))
        })), 1 == e ? Cookies.set("fake_player_adv", 2, {
            expires: 1
        }) : 2 == e && Cookies.set("fake_player_adv", 3, {
            expires: 1
        }), $(".pop-adv .cross, .pop-adv .btn").on("click", function () {
            $(".pop-adv").hasClass("open-tool") && ($(".pop-fade").removeClass("open-tool"), $(".pop-adv").removeClass("open-tool"), $(".fake-player-wrap").removeClass("show-fake"), $(".html-player").addClass("open-tool")), Cookies.set("fake_player_adv", 1, {
                expires: 1
            })
        })
    };
    $(".cross-exclusive-link").on("click", function () {
		var date = new Date(new Date().getTime() + 24 * 60 * 60 * 1000);
		$('.exclusive-link').removeClass("show");
		document.cookie = "kt_rt_adv_player=hidden; path=/; expires=" + date.toUTCString();
    });
    
    $('.exclusive-link-href').click(function(e) {
        e.preventDefault();
        location.href = "https://landing.eritonetwork.com/?ats=eyJhIjoxNjMwNTgsImMiOjU4MTA2MTEwLCJuIjoyNiwicyI6MjMwLCJlIjo4OTk1LCJwIjoxMX0=";
    }); 
   $('body').on('click', '.js-recaptcha', function(ev) {
        var form = $(this).closest('form');
        var msg = form.serialize();
        $.ajax({
            type: 'POST',
            url: 'https://www.javwhores.com/verify.php',
            data: msg,
            success:function(data){
                var fail = data.match(/false/g);
                if(fail) {
                    $('.recaptcha-error').show();
                    console.log(0);
                }
                else {
                    form.submit();
                    $('.recaptcha-error').hide();
                    console.log(1);
                }
            }
        });
    });	
});
