'use client'
import Link from 'next/link'
import { ArrowRight, Laptop } from 'lucide-react'
import { useUser } from '@/lib/use-user'

export function GuestProfileIntro() {
  const { user, ready } = useUser()
  if (!ready || user) return null
  return <section className="guest-profile-intro" aria-labelledby="guest-profile-title">
    <div className="guest-profile-copy">
      <p className="guest-profile-label">TU ESPACIO EN SABOR GLOBAL</p>
      <h1 id="guest-profile-title">Tu espacio culinario.</h1>
      <p>Guarda tus recetas favoritas, organiza tus comidas y cuéntanos qué te gusta cocinar.</p>
      <div className="guest-profile-local"><Laptop size={18}/><span>Tus preferencias se guardan en este navegador.</span></div>
      <div className="guest-profile-actions"><Link href="/login">Iniciar sesión <ArrowRight size={17}/></Link><a href="#preferencias-perfil">Personalizar mi perfil</a></div>
    </div>
    <div className="guest-profile-image"><img src="/pasta-carbonara-single-serving.jpg" alt=""/></div>
  </section>
}
