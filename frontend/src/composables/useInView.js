import { onBeforeUnmount, onMounted, ref } from 'vue'
import { prefersReducedMotion } from '../utils/motion.js'

/**
 * Fica `true` quando o elemento entra na tela pela primeira vez (gráfico que
 * cresce à vista, não lá embaixo). Com movimento reduzido, já começa assim.
 *
 *   const { target, inView } = useInView()
 */
export function useInView() {
  const target = ref(null)
  const inView = ref(false)
  let observer = null

  onMounted(() => {
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      inView.value = true
      return
    }
    observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      inView.value = true
      observer.disconnect()
    }, { threshold: 0.15 })
    if (target.value) observer.observe(target.value)
  })
  onBeforeUnmount(() => observer?.disconnect())

  return { target, inView }
}
