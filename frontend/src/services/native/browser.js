import { Browser } from '@capacitor/browser'

/** Página por cima do app, com botão de fechar: a tela de baixo não perde nada. */
export const openOver = url => Browser.open({ url })
