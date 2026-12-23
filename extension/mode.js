'use strict';
if (location.protocol === 'chrome-extension:' && location.hash!=='#wide') {
  document.documentElement.classList.add('popup');
}
