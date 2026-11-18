/**
 * Paleta de cores do GameDex — extraída do protótipo do Figma.
 *
 * O protótipo é MONOCROMÁTICO: fundo quase preto, cards em cinza-escuro com
 * borda sutil e o "destaque" é o cinza-claro (botões primários, segmentos
 * selecionados, botão "+" da barra inferior), sempre com texto escuro.
 * Estrelas e ícones também são claros — não há cor de marca.
 *
 * As telas usam APENAS os tokens semânticos de `colors`.
 */

/** Escala de cinzas do protótipo (do mais escuro ao mais claro). */
const neutral = {
  950: '#111111', // texto sobre botões claros
  900: '#161616', // fundo das telas
  850: '#1A1A1A', // barra inferior
  800: '#1F1F1F', // cards, inputs, segmentos não selecionados
  750: '#262626', // placeholders de capa, superfícies elevadas
  700: '#2E2E2E', // bordas
  600: '#3A3A3A', // bordas fortes / divisores
  500: '#5C5C5C',
  400: '#8A8A8A', // texto apagado, ícones inativos
  300: '#A8A8A8', // texto secundário
  200: '#D4D4D4', // botão claro pressionado
  100: '#E6E6E6', // botão primário / segmento selecionado
  50: '#F5F5F5', // texto principal
} as const;

export const colors = {
  // Fundos
  background: neutral[900],
  surface: neutral[800],
  surfaceAlt: neutral[750],
  tabBar: neutral[850],

  // Bordas
  border: neutral[700],
  borderStrong: neutral[600],

  // Texto
  textPrimary: neutral[50],
  textSecondary: neutral[300],
  textMuted: neutral[400],

  // Ações (o "primário" do protótipo é claro com texto escuro)
  primary: neutral[100],
  primaryPressed: neutral[200],
  onPrimary: neutral[950],

  // Ícones
  icon: neutral[50],
  iconMuted: neutral[400],
  placeholderIcon: neutral[400],

  // Elementos específicos
  star: neutral[50],
  badgeBackground: 'rgba(17, 17, 17, 0.85)', // selo "★ 4,7" sobre a capa
  overlay: 'rgba(0, 0, 0, 0.6)',
  backdrop: 'rgba(0, 0, 0, 0.55)', // fundo atrás de bottom sheets

  // Feedback (usado com parcimônia: o protótipo não tem cores de status)
  danger: '#EF4444',

  transparent: 'transparent',
} as const;

export type ColorToken = keyof typeof colors;
