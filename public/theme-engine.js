/**
 * Keepsake theme + tone engine.
 * Shared, dependency-free data module used by the composer (for live preview)
 * and the delivery page (for the arrival sequence + rest-state card).
 *
 * theme  = broad relationship (drives icon + copy defaults)
 * tone   = emotional register within that relationship (drives palette,
 *          motion character, ambient effect, seal color, and pacing)
 */
(function (global) {

  const ICONS = {
    love: '<path d="M12 20.5s-7.6-4.6-10-9.3C.4 7.7 2.2 4 5.8 4c2 0 3.6 1.1 4.5 2.7C11.2 5.1 12.8 4 14.8 4c3.6 0 5.4 3.7 3.8 7.2-2.4 4.7-10 9.3-10 9.3z"/>',
    family: '<path d="M12 3l2 4 4 .6-3 3 .8 4.2L12 12.8 8.2 14.8 9 10.6l-3-3L10 7z"/><circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M7 18h10"/>',
    friendship: '<circle cx="8" cy="9" r="3.2"/><circle cx="17" cy="10.5" r="2.6"/><path d="M3 19c.5-3.2 2.6-5 5-5s4.3 1.7 5 4.6M13.5 19c.3-2.4 1.8-4 4-4s3.7 1.4 4 3.6"/>'
  };

  // Seal wax color per broad theme (kept simple/consistent within a theme).
  const SEAL_COLORS = {
    love:       { light: '#E8B7C4', mid: '#C4536F', deep: '#7A2E42' },
    family:     { light: '#CFE3C6', mid: '#5F8B62', deep: '#31502F' },
    friendship: { light: '#BFE0EC', mid: '#4F7C93', deep: '#2A4A5B' }
  };

  const TONES = {
    'love-romantic': {
      theme: 'love', label: 'Romantic',
      palette: { bgFrom: '#3B1E3F', bgTo: '#6B2D52', accent: '#F5A8C4', accent2: '#FFD5E0', textOnDark: '#FCEAF1' },
      motion: { ease: 'cubic-bezier(.3,.7,.4,1)', character: 'slow, drifting, weightless' },
      ambient: { kind: 'particles', shape: 'heart', color: '#F5A8C4', count: 22, speed: 0.18, direction: 'up' },
      pacing: { sequenceMs: 4200 }
    },
    'love-motherly': {
      theme: 'love', label: 'Motherly',
      palette: { bgFrom: '#4A2E28', bgTo: '#7A4A2E', accent: '#F2B77E', accent2: '#FFE1B0', textOnDark: '#FDF0DE' },
      motion: { ease: 'cubic-bezier(.25,.8,.35,1)', character: 'unhurried, soft, falling' },
      ambient: { kind: 'particles', shape: 'petal', color: '#F2B77E', count: 18, speed: 0.12, direction: 'down' },
      pacing: { sequenceMs: 4600 }
    },
    'love-fatherly': {
      theme: 'love', label: 'Fatherly',
      palette: { bgFrom: '#1B3040', bgTo: '#2E5C6E', accent: '#6FD4CB', accent2: '#F2C879', textOnDark: '#EAFBF9' },
      motion: { ease: 'cubic-bezier(.3,.6,.3,1)', character: 'steady, grounded, unhurried' },
      ambient: { kind: 'particles', shape: 'spark', color: '#F2C879', count: 14, speed: 0.1, direction: 'up' },
      pacing: { sequenceMs: 3600 }
    },
    'love-gratitude': {
      theme: 'love', label: 'Gratitude',
      palette: { bgFrom: '#3D2B12', bgTo: '#785522', accent: '#F5C94D', accent2: '#FFE9A8', textOnDark: '#FDF3DC' },
      motion: { ease: 'cubic-bezier(.3,.7,.4,1)', character: 'warm, glowing, steady' },
      ambient: { kind: 'glow', color: '#F5C94D', pulseMs: 3200 },
      pacing: { sequenceMs: 3800 }
    },
    'friendship-playful': {
      theme: 'friendship', label: 'Playful',
      palette: { bgFrom: '#123A52', bgTo: '#1E7A87', accent: '#5FE0C7', accent2: '#FFD866', textOnDark: '#EAFFFB' },
      motion: { ease: 'cubic-bezier(.34,1.56,.64,1)', character: 'quick, bouncy, bright' },
      ambient: { kind: 'particles', shape: 'confetti', color: '#5FE0C7', count: 34, speed: 0.35, direction: 'down' },
      pacing: { sequenceMs: 2500 }
    },
    'friendship-nostalgic': {
      theme: 'friendship', label: 'Nostalgic',
      palette: { bgFrom: '#332F22', bgTo: '#6B6038', accent: '#E0C179', accent2: '#E8A6A6', textOnDark: '#F7F1DE' },
      motion: { ease: 'cubic-bezier(.3,.7,.4,1)', character: 'slow, hazy, settling' },
      ambient: { kind: 'particles', shape: 'circle', color: '#E0C179', count: 24, speed: 0.08, direction: 'up' },
      pacing: { sequenceMs: 3600 }
    },
    'family-celebratory': {
      theme: 'family', label: 'Celebratory',
      palette: { bgFrom: '#3A2010', bgTo: '#8A4515', accent: '#FFA84D', accent2: '#FF6F91', textOnDark: '#FFF0DE' },
      motion: { ease: 'cubic-bezier(.34,1.4,.64,1)', character: 'bright, quick, bursting' },
      ambient: { kind: 'particles', shape: 'confetti', color: '#FFA84D', count: 30, speed: 0.3, direction: 'down' },
      pacing: { sequenceMs: 3000 }
    },
    'family-comforting': {
      theme: 'family', label: 'Comforting',
      palette: { bgFrom: '#341F14', bgTo: '#6B3B1E', accent: '#F0965A', accent2: '#FFCB8E', textOnDark: '#FBE9DA' },
      motion: { ease: 'cubic-bezier(.3,.7,.4,1)', character: 'warm, flickering, slow' },
      ambient: { kind: 'glow', color: '#F0965A', pulseMs: 2600 },
      pacing: { sequenceMs: 4000 }
    }
  };

  const THEME_TONES = {
    love: ['romantic', 'motherly', 'fatherly', 'gratitude'],
    family: ['celebratory', 'comforting'],
    friendship: ['playful', 'nostalgic']
  };

  function getTone(theme, tone) {
    const key = `${theme}-${tone}`;
    return TONES[key] || TONES[`${theme}-${THEME_TONES[theme] ? THEME_TONES[theme][0] : 'romantic'}`] || TONES['love-romantic'];
  }

  function defaultToneFor(theme) {
    return THEME_TONES[theme] ? THEME_TONES[theme][0] : 'romantic';
  }

  global.KeepsakeThemeEngine = {
    ICONS,
    SEAL_COLORS,
    TONES,
    THEME_TONES,
    getTone,
    defaultToneFor
  };

})(window);
