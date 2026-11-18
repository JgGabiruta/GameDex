/**
 * Ponto único de importação dos componentes:
 *   import { GameCard, Header, ReviewCard, StarRating } from '../components';
 *
 * Componentes visuais reutilizáveis do protótipo:
 *  - GameCard     → card de jogo (capa, título, nota média) — grid / poster / row
 *  - StarRating   → exibidor e seletor de estrelas (0,5 a 5,0) + RatingBadge
 *  - ReviewCard   → card de atividade/resenha do feed (avatar, plataforma, estrelas, texto)
 *  - Header       → cabeçalho padrão (título grande, subtítulo, ações)
 * e os blocos de base: botões, campos, layout, mídia e seleção.
 */
export * from './buttons';
export * from './forms';
export * from './GameCard';
export * from './Header';
export * from './icons';
export * from './layout';
export * from './media';
export * from './ReviewCard';
export * from './selection';
export * from './StarRating';
