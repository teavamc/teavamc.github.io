'use strict';
const target = new URL('/contributions/', location.origin);
target.search = location.search;
target.hash = location.hash;
location.replace(target.href);
