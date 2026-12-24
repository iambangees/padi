/* Padi custom SVG icons — 24px grid, 1.8 stroke, rounded caps. Zero emoji UI. */
(function () {
  "use strict";
  var P = {
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    chat: '<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
    flip: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 3v4h-4"/>',
    music: '<path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
    dance: '<circle cx="13" cy="4.5" r="1.8"/><path d="M13 7l-3 4 2.5 3L11 20M10 11l-4 1M13 7l3.5 2 3-1M12.5 14l3.5 2 1 4"/>',
    wave: '<path d="M7 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5v-1a1.5 1.5 0 0 1 3 0V10m0-6a1.5 1.5 0 0 1 3 0v7m0-4a1.5 1.5 0 0 1 3 0v5a8 8 0 0 1-8 8h-1a8 8 0 0 1-6.4-3.2L3 13.6A1.8 1.8 0 0 1 6 11.4L7 13"/>',
    jump: '<path d="M12 19V6M6 11l6-6 6 6"/><path d="M5 21h14"/>',
    spin: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2"/><path d="M20 4v5h-5M4 20v-5h5"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
    laugh: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2.5 4 2.5 4-2.5 4-2.5M8.5 9.5h.01M15.5 9.5h.01"/>',
    fish: '<path d="M3 12c3-4 7-6 10-6 4 0 7 3 8 6-1 3-4 6-8 6-3 0-7-2-10-6z"/><circle cx="16.5" cy="10.5" r=".6" fill="currentColor"/><path d="M3 12l-1-4m1 4l-1 4"/>',
    bath: '<path d="M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-2z"/><path d="M6 12V6a2 2 0 0 1 4 0M8 21l-1 1.5M16 21l1 1.5"/><circle cx="15" cy="8" r="1.6"/><circle cx="18.5" cy="10" r="1.2"/>',
    camera: '<path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="14" r="3.5"/>',
    heart: '<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>',
    bolt: '<path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5L13 2z"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M15 9.2c-.7-1-4.8-1.2-4.8 1 0 2.7 5.6 1.3 5.6 3.8 0 2.2-4.1 2-4.8 1"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z"/>',
    shirt: '<path d="M8 4L3.5 7.5 6 11l2-1v10h8V10l2 1 2.5-3.5L16 4a4 4 0 0 1-8 0z"/>',
    home: '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>',
    send: '<path d="M21 3L10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3z"/>',
    play: '<path d="M7 4.5v15l13-7.5-13-7.5z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    download: '<path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M4 20h16"/>',
    volume: '<path d="M4 10v4h3.5L12 18V6L7.5 10H4z"/><path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10"/>',
    volumeOff: '<path d="M4 10v4h3.5L12 18V6L7.5 10H4z"/><path d="M16 9.5l5 5m0-5l-5 5"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z"/>',
    paw: '<circle cx="7" cy="8" r="1.8"/><circle cx="12" cy="5.8" r="1.9"/><circle cx="17" cy="8" r="1.8"/><path d="M12 11c3 0 5.5 2.4 5.5 5 0 1.9-1.5 3-3.4 3-1.3 0-2.9-.6-4.2 0-1.9 0-3.4-1.1-3.4-3 0-2.6 2.5-5 5.5-5z"/>',
    cap: '<path d="M4 15a8 8 0 0 1 16 0z"/><path d="M2.5 15h19M12 7V5"/>',
    glasses: '<circle cx="7" cy="14" r="3.2"/><circle cx="17" cy="14" r="3.2"/><path d="M10.2 14h3.6M3.8 13L2 10.5M20.2 13L22 10.5"/>',
    check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    drop: '<path d="M12 3.5s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2L19 19M19 5l-1.8 1.8M6.8 17.2L5 19"/>',
    leaf: '<path d="M5 19C5 10 12 4 20 4c0 8-6 15-15 15z"/><path d="M5 19c3-6 7-10 12-12"/>',
    sliders: '<path d="M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11M20 17h-1"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/>',
    waveform: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/>',
    replay: '<path d="M4 10a8 8 0 1 1-1 6"/><path d="M3 4v6h6"/><path d="M10 9.5l5 2.5-5 2.5z"/>',
    footprints: '<path d="M8 4.5c1.6 0 2.7 1.8 2.7 4S9.6 12.5 8 12.5 5.3 10.7 5.3 8.5 6.4 4.5 8 4.5z"/><path d="M6.2 15.5c1.4.2 2.3 1.4 2.1 2.7-.2 1.2-1.3 2-2.6 1.8-1.4-.2-2.3-1.4-2.1-2.7.2-1.2 1.3-2 2.6-1.8z"/><path d="M16.5 10.5c1.6 0 2.7 1.8 2.7 4s-1.1 4-2.7 4-2.7-1.8-2.7-4 1.1-4 2.7-4z"/><path d="M14.7 21.2c1.4.2 2.3 1.2 2.1 2.4" opacity="0"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>',
    bed: '<path d="M3 18v-8M3 14h18v4M3 16h18M6.5 14v-2.5h4V14"/><circle cx="8" cy="10" r="1.6"/>',
    faceJoy: '<circle cx="12" cy="12" r="9"/><path d="M7 10.2c.7-1.1 2.3-1.1 3 0M14 10.2c.7-1.1 2.3-1.1 3 0"/><path d="M7.5 14.5c1.2 1.8 2.8 2.7 4.5 2.7s3.3-.9 4.5-2.7"/>',
    faceLove: '<circle cx="12" cy="12" r="9"/><path d="M8.5 11.8S6.6 10.3 6.6 8.8a1.15 1.15 0 0 1 1.9-.8 1.15 1.15 0 0 1 1.9.8c0 1.5-1.9 3-1.9 3zM15.5 11.8s-1.9-1.5-1.9-3a1.15 1.15 0 0 1 1.9-.8 1.15 1.15 0 0 1 1.9.8c0 1.5-1.9 3-1.9 3z"/><path d="M8.5 15.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8"/>',
    faceSurprise: '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.3"/><circle cx="15.5" cy="10" r="1.3"/><path d="M6.5 6.8c.8-.6 1.8-.7 2.7-.3M14.8 6.5c.9-.4 1.9-.3 2.7.3"/><circle cx="12" cy="15.8" r="1.9"/>',
    faceCurious: '<circle cx="12" cy="12" r="9"/><path d="M6.8 7.2c.9-.5 2-.5 2.9.1M14.6 6.6c.9-.4 1.9-.2 2.6.5"/><circle cx="8.7" cy="10.6" r=".7" fill="currentColor"/><circle cx="15.3" cy="10.6" r=".7" fill="currentColor"/><circle cx="12.8" cy="15.6" r="1.4"/>',
    faceWink: '<circle cx="12" cy="12" r="9"/><path d="M6.8 10.3h3.4"/><circle cx="15.3" cy="10.2" r=".8" fill="currentColor"/><path d="M7.8 14.3c1.3 1.4 2.8 2.1 4.2 2.1 1 0 2-.4 2.9-1.1"/><path d="M13.4 16.2v2.1a1.6 1.6 0 0 0 3.2 0v-2.6"/>',
    faceShy: '<circle cx="12" cy="12" r="9"/><path d="M7 10.8c.6.7 1.7.8 2.5.2M14.5 11c.8.6 1.9.5 2.5-.2"/><path d="M9.8 15.6c.7.6 1.5.9 2.2.9s1.5-.3 2.2-.9"/><path d="M5.6 13.6l1.7.7M18.4 13.6l-1.7.7"/>',
    faceProud: '<circle cx="12" cy="12" r="9"/><path d="M8.5 8.2l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2.7-1.5zM15.5 8.2l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2.7-1.5z"/><path d="M8 15.6c1.2 1.2 2.6 1.8 4 1.8s2.8-.6 4-1.8"/>',
    faceContent: '<circle cx="12" cy="12" r="9"/><path d="M7.2 10.4c.6.6 1.6.7 2.3.1M14.5 10.5c.7.6 1.7.5 2.3-.1"/><path d="M8.8 14.8c1 .9 2.1 1.3 3.2 1.3s2.2-.4 3.2-1.3"/>',
    faceSleepy: '<circle cx="12" cy="12" r="9"/><path d="M6.8 10.6h3.4M13.8 10.6h3.4"/><circle cx="12" cy="15.8" r="1.5"/><path d="M17.5 4.5h3l-3 3h3"/>',
    faceSad: '<circle cx="12" cy="12" r="9"/><path d="M6.6 8.2l3 1.4M17.4 8.2l-3 1.4"/><circle cx="8.7" cy="11.4" r=".7" fill="currentColor"/><circle cx="15.3" cy="11.4" r=".7" fill="currentColor"/><path d="M8.3 17.3c1.1-1.2 2.4-1.8 3.7-1.8s2.6.6 3.7 1.8"/><path d="M6.2 13.2c-.7 1-.7 1.9 0 2.5.7-.6.7-1.5 0-2.5z"/>',
    faceWorried: '<circle cx="12" cy="12" r="9"/><path d="M6.8 8.6l3 1.2M17.2 8.6l-3 1.2"/><circle cx="8.7" cy="11.6" r=".7" fill="currentColor"/><circle cx="15.3" cy="11.6" r=".7" fill="currentColor"/><path d="M8.8 16.6c1-.7 2.1-1 3.2-1s2.2.3 3.2 1"/><path d="M18.6 11.5c-.8 1.1-.8 2.1 0 2.8.8-.7.8-1.7 0-2.8z"/>',
    faceGrumpy: '<circle cx="12" cy="12" r="9"/><path d="M6.6 7.8l3.4 1.8M17.4 7.8L14 9.6"/><path d="M7 12h3.2M13.8 12H17"/><path d="M8.6 16.8h6.8"/>',
    gamepad: '<path d="M7.5 8h9a5 5 0 0 1 4.9 6.1l-.7 2.6a2.6 2.6 0 0 1-4.4 1.1L14.6 16H9.4l-1.7 1.8a2.6 2.6 0 0 1-4.4-1.1l-.7-2.6A5 5 0 0 1 7.5 8z"/><path d="M8 11v3M6.5 12.5h3"/><circle cx="15.8" cy="11.2" r=".7" fill="currentColor"/><circle cx="18" cy="13.4" r=".7" fill="currentColor"/>',
    basket: '<path d="M5 11h14l-1.6 8.2a2 2 0 0 1-2 1.6H8.6a2 2 0 0 1-2-1.6L5 11z"/><path d="M3.5 11h17M9 11l2.2-6.5a1.4 1.4 0 0 1 2.6 0L16 11M9.5 14.5v3M12 14.5v3M14.5 14.5v3"/>',
    cards: '<rect x="4" y="6" width="11" height="15" rx="2"/><path d="M8 6V4.8A1.8 1.8 0 0 1 9.8 3h8.4A1.8 1.8 0 0 1 20 4.8v10.4a1.8 1.8 0 0 1-1.8 1.8H15"/><path d="M9.5 10.2s-1.8-1.4-1.8-2.9a1.1 1.1 0 0 1 1.8-.8 1.1 1.1 0 0 1 1.8.8c0 1.5-1.8 2.9-1.8 2.9z"/>',
    trophy: '<path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0V4z"/><path d="M7.5 5.5H4.8a2.7 2.7 0 0 0 2.9 4.2M16.5 5.5h2.7a2.7 2.7 0 0 1-2.9 4.2M12 13.5V17M8.5 20.5h7M10 17h4l.7 3.5H9.3L10 17z"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.8 1.8M9.5 2.8h5M12 2.8V6"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.2"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    flame: '<path d="M12 3s5.5 4.6 5.5 9.5A5.5 5.5 0 0 1 12 18a5.5 5.5 0 0 1-5.5-5.5C6.5 8.8 9 6.6 9.8 4.6c.7 1.6 1.8 2.7 3.2 3.4C12.6 6.2 12.2 4.6 12 3z"/><path d="M9.8 21h4.4"/>',
    brain: '<path d="M9.5 4.5A3.2 3.2 0 0 0 6 7.6c-1.7.6-2.6 2.2-2.2 4-.9 1.5-.5 3.5.9 4.5.2 1.9 1.9 3.2 3.8 3 .4.6 1 .9 1.7.9V5.4c-.2-.5-.4-.8-.7-.9z"/><path d="M14.5 4.5A3.2 3.2 0 0 1 18 7.6c1.7.6 2.6 2.2 2.2 4 .9 1.5.5 3.5-.9 4.5-.2 1.9-1.9 3.2-3.8 3-.4.6-1 .9-1.7.9V5.4c.2-.5.4-.8.7-.9z"/><path d="M7.5 9.5c.8-.4 1.7-.3 2.4.3M16.5 9.5c-.8-.4-1.7-.3-2.4.3M7.8 14.8c.7.5 1.6.6 2.4.2M16.2 14.8c-.7.5-1.6.6-2.4.2"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7V4.5z"/><path d="M5 19.5A1.5 1.5 0 0 1 6.5 18H19v3H6.5A1.5 1.5 0 0 1 5 19.5z"/><path d="M9 7.5h6"/>',
    trash: '<path d="M4.5 6h15M9.5 6V4.2A1.2 1.2 0 0 1 10.7 3h2.6a1.2 1.2 0 0 1 1.2 1.2V6M6.5 6l.8 13.2A1.8 1.8 0 0 0 9.1 21h5.8a1.8 1.8 0 0 0 1.8-1.8L17.5 6"/><path d="M10 10.5v6M14 10.5v6"/>',
    pin: '<path d="M12 21s-6.5-5.4-6.5-10.4A6.5 6.5 0 0 1 12 4a6.5 6.5 0 0 1 6.5 6.6C18.5 15.6 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.3"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.9-.9 1.9-1.9 0-.8-.6-1.3-.6-2.1 0-.9.8-1.6 1.8-1.6H17a4.5 4.5 0 0 0 4.5-4.5C21.5 6.2 17.2 3.5 12 3.5z"/><circle cx="7.5" cy="10" r="1" fill="currentColor"/><circle cx="11" cy="7" r="1" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor"/>',
    cake: '<path d="M4 21h16M5 21v-6.5A1.5 1.5 0 0 1 6.5 13h11A1.5 1.5 0 0 1 19 14.5V21"/><path d="M5 17c1.6 1.2 3.2 1.2 4.7 0s3.1-1.2 4.6 0 3.1 1.2 4.7 0"/><path d="M12 13V9.5"/><path d="M12 9.5c-1.1-1-1.1-2.4 0-3.5 1.1 1.1 1.1 2.5 0 3.5z"/>',
    users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 20c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9.5" r="2.6"/><path d="M16.2 15.2c2.3.2 3.9 1.8 4.4 4.3"/>'
  };
  function icon(name, size) {
    size = size || 22;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true" focusable="false">' + (P[name] || P.paw) + "</svg>";
  }
  function hydrate(scope) {
    (scope || document).querySelectorAll("[data-icon]").forEach(function (el) {
      el.innerHTML = icon(el.getAttribute("data-icon"), parseInt(el.getAttribute("data-size") || "22", 10));
    });
  }
  window.PadiIcons = { icon: icon, hydrate: hydrate, names: Object.keys(P) };
})();
