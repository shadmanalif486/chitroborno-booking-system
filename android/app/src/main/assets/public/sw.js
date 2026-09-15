/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-5a5d9309'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();

  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "index.html",
    "revision": "74eb87edd67c284a285e6153dfdb563a"
  }, {
    "url": "googleb24c104a57b2d7bb.html",
    "revision": "c017d3ff89084a9ed43afda0fcd1c5a4"
  }, {
    "url": "assets/web-D_dm2kRU.js",
    "revision": null
  }, {
    "url": "assets/web-BVuyG_wd.js",
    "revision": null
  }, {
    "url": "assets/tslib.es6-BGZun7z2.js",
    "revision": null
  }, {
    "url": "assets/storageService-DoCBwZxJ.js",
    "revision": null
  }, {
    "url": "assets/react-vendor-C1niELAi.js",
    "revision": null
  }, {
    "url": "assets/packages-PIwWRJoo.js",
    "revision": null
  }, {
    "url": "assets/lucide-icons-CbZJ2TCc.js",
    "revision": null
  }, {
    "url": "assets/index-Di-1wrnJ.js",
    "revision": null
  }, {
    "url": "assets/index-DKo0cHBN.css",
    "revision": null
  }, {
    "url": "assets/framer-motion-JcImgd3u.js",
    "revision": null
  }, {
    "url": "assets/firebase-vendor-DW5Rwp5E.js",
    "revision": null
  }, {
    "url": "assets/Photos-BpGUiVof.js",
    "revision": null
  }, {
    "url": "assets/Packages-BlNrZPHk.js",
    "revision": null
  }, {
    "url": "assets/Home-DeJkvAD-.js",
    "revision": null
  }, {
    "url": "assets/FindMyPhotos-CKp4j45E.js",
    "revision": null
  }, {
    "url": "assets/Films-0xN_jISg.js",
    "revision": null
  }, {
    "url": "assets/DriveGallery-diNgRjj5.js",
    "revision": null
  }, {
    "url": "assets/BookingApp-DQ0qIcpy.js",
    "revision": null
  }, {
    "url": "assets/Booking-bFqs90mK.js",
    "revision": null
  }, {
    "url": "assets/Admin-DUnbb1w7.js",
    "revision": null
  }, {
    "url": "assets/About-C1PGp1av.js",
    "revision": null
  }, {
    "url": "logo.png",
    "revision": "8f1a03cd80791c25612d9a89c193a282"
  }, {
    "url": "manifest.webmanifest",
    "revision": "ef094bd480f74ee596418a8b401d8ce3"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));

}));
