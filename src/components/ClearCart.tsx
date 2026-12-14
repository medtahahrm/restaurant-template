'use client'
import { useEffect } from 'react'

// Shown after a successful online payment: the order exists, so the saved cart is emptied
export default function ClearCart() {
  useEffect(() => {
    try {
      localStorage.removeItem('resto-cart-v1')
    } catch {}
  }, [])
  return null
}
