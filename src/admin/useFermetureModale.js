import { useRef } from 'react'

function dansArrierePlan(event) {
  if (event.target !== event.currentTarget) return false
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom
}

export default function useFermetureModale(fermer) {
  const origine = useRef(false)
  return {
    onPointerDown(event) {
      origine.current = event.isPrimary && event.button === 0 && dansArrierePlan(event)
    },
    onPointerCancel() { origine.current = false },
    onClick(event) {
      const clicExterieur = origine.current && dansArrierePlan(event)
      origine.current = false
      if (!clicExterieur) return
      event.stopPropagation()
      fermer()
    },
    onCancel(event) {
      event.preventDefault()
      event.stopPropagation()
      fermer()
    }
  }
}
