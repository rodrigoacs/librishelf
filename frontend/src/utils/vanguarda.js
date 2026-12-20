/**
 * Bloco da Vanguarda na landing: o número vem do servidor
 * (GET /plan/vanguarda → { slotsLeft }). 0 = acabou e o bloco some; null =
 * aberta sem limite (aparece sem o número). Servidor fora do ar ou resposta
 * estranha: o bloco não aparece (melhor nada do que prometer vaga que não há).
 * → { visible, slotsLeft }
 */
export async function loadVanguarda(fetchSlots) {
  try {
    const { slotsLeft } = (await fetchSlots()) ?? {}
    if (slotsLeft === null) return { visible: true, slotsLeft: null }
    if (Number.isInteger(slotsLeft) && slotsLeft > 0) return { visible: true, slotsLeft }
  } catch {
    // fora do ar: some
  }
  return { visible: false, slotsLeft: 0 }
}
