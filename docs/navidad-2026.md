# Campaña navideña 2026

La ambientación visual se activa del 1 de diciembre de 2026 al 6 de enero de 2027, según la fecha local del visitante. La selección vive en `src/components/ChristmasSeason.tsx`; fuera del período se usan los recursos y textos habituales. La fecha se revisa al abrir la página, al regresar a la pestaña y periódicamente mientras está abierta.

El logo navideño y la imagen de la terraza están en `public/images/marketing/`. Las luces respetan `prefers-reduced-motion`. El favicon y la referencia del icono Apple del documento usan `public/icons/icon-navidad.png` durante la temporada; su actualización y caché dependen del navegador. Los íconos ya instalados de la PWA y la imagen para compartir permanecen independientes y no cambian automáticamente.
