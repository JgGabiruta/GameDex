/**
 * Espaçamentos, raios e medidas — extraídos do protótipo do Figma (frame 375pt).
 */

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radius = {
  xs: 4, // selo de nota
  sm: 6, // miniaturas de capa
  md: 8, // capas, segmentos
  lg: 10, // inputs, botões
  xl: 12, // cards
  pill: 999,
} as const;

export const layout = {
  /** Margem lateral padrão das telas. */
  screenPadding: spacing.lg,
  /** Altura dos inputs, selects e botões grandes. */
  controlHeight: 48,
  /** Altura dos botões de segmento (Seguindo / Para você) e dos chips. */
  segmentHeight: 32,
  /** Altura de botões pequenos ("Atualizar progresso", "Editar"). */
  smallButtonHeight: 32,
  /** Altura mínima de toque recomendada (acessibilidade). */
  touchTarget: 44,

  // Barra inferior
  tabBarHeight: 64,
  /** Botão "+" central da barra inferior (quadrado arredondado claro). */
  tabBarActionSize: 44,
  tabBarIndicatorWidth: 18,
  tabBarIndicatorHeight: 3,

  // Capas (largura x altura)
  /** Capas da variante 'row' do GameCard. */
  rowCover: {
    sm: { width: 40, height: 54 }, // listas compactas ("Escolher jogo", "Seu diário")
    md: { width: 48, height: 66 }, // "Último registro", jogo do "Registrar jogo"
    lg: { width: 56, height: 76 }, // "Continue jogando"
  },
  /** Capa do card do feed (ReviewCard 'feed'). */
  feedCover: { width: 64, height: 88 },
  coverThumb: { width: 32, height: 44 }, // miniaturas dos cards de lista
  /** Tamanhos das estrelas de exibição (protótipo: estrelas pequenas). */
  starSm: 12,
  starMd: 14,
  /** Card de jogo da grade do Explorar (paisagem). */
  gridCardAspectRatio: 1.45,
  /** Capa dos favoritos do perfil (retrato). */
  favoriteAspectRatio: 0.8,
  /** Proporção das capas verticais da Steam (600x900). */
  coverAspectRatio: 2 / 3,

  // Avatares
  avatarSm: 32,
  avatarMd: 40,
  avatarLg: 64,
} as const;

export type SpacingToken = keyof typeof spacing;
