// Vercel giriş noktası. PDF işleyicisi, derleyicinin pakete alması için burada anılır.
import 'pdfjs-dist/legacy/build/pdf.worker.mjs';
export { default } from '../sunucu.js';
