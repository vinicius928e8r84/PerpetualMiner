'use strict';

FimDoVideo.ligar({
  video: document.getElementById('video'),
  lerLegenda: () => document.getElementById('legenda').textContent,
  servidor: location.protocol === 'file:' ? null : '',
});
