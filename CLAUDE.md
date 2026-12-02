# Reservas Excursiones Islandia

Proyecto de portfolio para candidaturas a Hefring Marine (Product Engineer) y Asana (Development Infrastructure). Todos los datos son ficticios.

## Estructura
- web/: React + TypeScript + Vite + Tailwind v4 + TanStack Query + React Router
- api/: Express + TypeScript + Zod + node:sqlite (migraciones con PRAGMA user_version)
- Demo pública: GitHub Pages, con una API simulada en el navegador (web/src/demo)

## Comandos (en web/ y en api/)
npm run format, npm run lint, npm run test, npm run build
Web demo: npm run build:demo

## Reglas
- La web está en inglés; mis explicaciones, en español
- Nunca datos personales reales, credenciales ni afirmaciones falsas (certificaciones, reseñas, contactos)
- Colores solo con los tokens del tema (text-ink, bg-surface, etc.), nunca slate-/emerald-/red-
- Antes de dar algo por hecho: format, lint, test y build en verde
- Pasarela de pago: al final, simulada primero; nunca pedir número de tarjeta
- Un cambio por commit, con mensaje claro; no subir .env ni bases de datos
