// Ported 1:1 from the web app's CSS :root variables.
export const colors = {
  bg: '#080810',
  surface: '#10101c',
  card: '#16162a',
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.2)',
  accent: '#e63c64',
  accent2: '#f5a623',
  match: '#00d4a0',
  text: '#f2f2f5',
  muted: '#55556a',
  // gradient helpers (RN has no CSS gradients without a lib; we approximate
  // gradient text/buttons with solid accent colors + expo-linear-gradient where used)
  gradStart: '#e63c64',
  gradEnd: '#f5a623',
};

export const radius = 20;

// Font family keys registered via expo-font / @expo-google-fonts.
export const fonts = {
  display: 'BebasNeue_400Regular', // headlines / logo  (Bebas Neue)
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodyLight: 'DMSans_300Light',
};
