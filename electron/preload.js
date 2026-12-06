'use strict';

const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('festforgeDesktop', {
  isDesktopApp: true,
  platform: process.platform,
});
