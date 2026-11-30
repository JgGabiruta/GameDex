/**
 * metro.config.js — Configuração do bundler do Expo (Metro).
 *
 * Igual à padrão do Expo, com um ajuste: a pasta server/ (back-end Node +
 * PostgreSQL) fica FORA do Metro. Ela não faz parte do app e tem o próprio
 * node_modules e os arquivos do banco embutido (server/.pgdata), que mudam o
 * tempo todo — vigiá-los deixaria o Metro lento e cheio de recargas à toa.
 */
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/** Escapa um caminho para usar dentro de uma RegExp. */
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Caminho absoluto de server/ como RegExp, aceitando "\" (Windows) ou "/"
 * como separador e a letra do disco em qualquer caixa ("C:" ou "c:").
 * (Sem a flag `i`: o Metro exige que todos os padrões tenham as mesmas flags.)
 */
const serverDir = path
  .resolve(__dirname, 'server')
  .split(/[\\/]/)
  .map((segment, index) =>
    index === 0 && /^[A-Za-z]:$/.test(segment)
      ? `[${segment[0].toLowerCase()}${segment[0].toUpperCase()}]:`
      : escapeRegExp(segment),
  )
  .join('[\\\\/]');

const defaultBlockList = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(defaultBlockList) ? defaultBlockList : defaultBlockList ? [defaultBlockList] : []),
  new RegExp(`^${serverDir}([\\\\/].*)?$`),
];

module.exports = config;
