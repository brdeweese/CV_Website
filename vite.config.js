import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The site is served from the root of brdeweese.com (see public/CNAME), so
// built asset URLs resolve at https://brdeweese.com/. It was '/CV_Website/'
// while the site lived at brdeweese.github.io/CV_Website/, which is why every
// in-app path is built from import.meta.env.BASE_URL rather than written out:
// the router basename and the /labs and /files links all follow this one line.
// scripts/check-labs.mjs keeps its own copy of it.
export default defineConfig({
  plugins: [react()],
  base: '/',
})
