# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default tseslint.config({
  extends: [
    // Remove ...tseslint.configs.recommended and replace with this
    ...tseslint.configs.recommendedTypeChecked,
    // Alternatively, use this for stricter rules
    ...tseslint.configs.strictTypeChecked,
    // Optionally, add this for stylistic rules
    ...tseslint.configs.stylisticTypeChecked,
  ],
  languageOptions: {
    // other options...
    parserOptions: {
      project: ['./tsconfig.node.json', './tsconfig.app.json'],
      tsconfigRootDir: import.meta.dirname,
    },
  },
})
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default tseslint.config({
  plugins: {
    // Add the react-x and react-dom plugins
    'react-x': reactX,
    'react-dom': reactDom,
  },
  rules: {
    // other rules...
    // Enable its recommended typescript rules
    ...reactX.configs['recommended-typescript'].rules,
    ...reactDom.configs.recommended.rules,
  },
})
```

## Importar catálogo PDF

Administración → Importar catálogo PDF. Todo se procesa en el navegador, sin IA ni servicios externos: `src/lib/catalogo/leerPdf.ts` extrae texto, fotos y aplica OCR (Tesseract) si el texto viene dibujado; `src/lib/catalogo/interpretar.ts` lo convierte en campos con reglas. `scripts/copiar-ocr.mjs` copia el lector a `public/lector` antes de cada build. Los precios y el stock se cargan por Excel desde Inventario.

## Consulta de RUC (opcional)
Al escribir una cédula o RUC en el CRM se buscan los datos primero entre los clientes registrados y, si es un RUC, en el catastro del SRI mediante la función `supabase/functions/consultar-ruc`, que usa [Tribufy](https://tribufy.cloud/api-catastro).
Para activarla: desplegar la función (`supabase functions deploy consultar-ruc`) y guardar la clave como secreto `TRIBUFY_API_KEY` en Supabase → Edge Functions → Secrets. Sin la clave, solo busca en el CRM.
