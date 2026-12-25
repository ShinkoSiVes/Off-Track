import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vite';

// Phones only allow the camera, microphone and motion sensors over HTTPS.
export default defineConfig({
  plugins: [basicSsl()],
});
