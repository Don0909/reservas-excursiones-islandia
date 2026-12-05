# Reservas Excursiones Islandia

Proyecto de portfolio para candidaturas a Hefring Marine (Product Engineer) y Asana (Development Infrastructure). Todos los datos son ficticios.

## Estructura
- web/: React + TypeScript + Vite + Tailwind v4 + TanStack Query + React Router
- api/: Express + TypeScript + Zod + node:sqlite (migraciones con PRAGMA user_version)
- mobile/: app del guía con Expo + React Native + Expo Router; importa tipos y el backend de demo de web/src (alias @web)
- Demo pública: GitHub Pages, con una API simulada en el navegador (web/src/demo); la app del guía se publica en /guide

## Comandos
- web/ y api/: npm run format, npm run lint, npm run test, npm run build
- Web demo: npm run build:demo
- mobile/: npm run format, npm run lint, npm run typecheck, npm run test, npm run build:web; añadir paquetes con npx expo install
- El .gitignore de la raíz ignora cualquier carpeta data/: no usar ese nombre en el código

## Reglas
- La web está en inglés; mis explicaciones, en español
- Nunca datos personales reales, credenciales ni afirmaciones falsas (certificaciones, reseñas, contactos)
- Colores solo con los tokens del tema (text-ink, bg-surface, etc.), nunca slate-/emerald-/red-
- Antes de dar algo por hecho: format, lint, test y build en verde
- Pasarela de pago: al final, simulada primero; nunca pedir número de tarjeta
- Un cambio por commit, con mensaje claro; no subir .env ni bases de datos
