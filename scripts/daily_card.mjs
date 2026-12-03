// Cartão do dia: abre o painel gerado em modo cartão, tira a foto do cartão e
// gera os arquivos usados pelo Telegram e pelo WhatsApp.
// Uso direto: node scripts/daily_card.mjs   (grava em output/)
//   output/hoje.png        foto do cartão (alta resolução, para o Telegram)
//   output/hoje.jpg        foto leve do cartão (prévia do link no WhatsApp)
//   output/hoje.html       página com a foto e as tags de prévia (og:image)
//   output/whatsapp.txt    texto do resumo no formato do WhatsApp
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = process.env.SITE_URL || 'https://garmin-performance.vercel.app/performance.html';
const BASE = SITE.replace(/[^/]*$/, '');

export async function renderCard(page = path.resolve(process.env.PERFORMANCE_HTML || 'output/performance.html')) {
  if (!fs.existsSync(page)) throw new Error('performance.html não encontrado: ' + page);
  const exe = process.env.CHROME_PATH ||
    ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium',
      '/opt/pw-browsers/chromium']
      .find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
  const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
  try {
    const ctx = await browser.newContext({
      viewport: { width: 540, height: 1000 },
      deviceScaleFactor: 2,
      timezoneId: 'America/Sao_Paulo',
      locale: 'pt-BR',
      reducedMotion: 'reduce',
    });
    const tab = await ctx.newPage();
    const errors = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    await tab.goto('file://' + page + '#card');
    await tab.waitForFunction(() => window.TG, null, { timeout: 20000 });
    await tab.waitForTimeout(400);
    const tg = await tab.evaluate(() => window.TG);
    const card = await tab.$('#tgcard');
    const png = await card.screenshot({ type: 'png' });
    // Versão leve para a prévia do WhatsApp (que ignora imagens grandes).
    const ctxSmall = await browser.newContext({
      viewport: { width: 540, height: 1000 }, deviceScaleFactor: 1,
      timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce',
    });
    const t2 = await ctxSmall.newPage();
    await t2.goto('file://' + page + '#card');
    await t2.waitForFunction(() => window.TG, null, { timeout: 20000 });
    await t2.waitForTimeout(400);
    const jpg = await (await t2.$('#tgcard')).screenshot({ type: 'jpeg', quality: 82 });
    if (errors.length) console.log('Avisos da página:', errors.slice(0, 3).join(' | '));
    return { caption: tg.caption, score: tg.score, png, jpg };
  } finally {
    await browser.close();
  }
}

// Legenda do Telegram (HTML) -> formatação do WhatsApp (*negrito*, _itálico_).
export function toWhatsApp(html) {
  return String(html)
    .replace(/<b>\s*/g, '*').replace(/\s*<\/b>/g, '*')
    .replace(/<i>\s*/g, '_').replace(/\s*<\/i>/g, '_')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function todayBRT() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

export function cardPage({ caption, day }) {
  const lines = toWhatsApp(caption).replace(/[*_]/g, '').split('\n').filter(Boolean);
  const title = 'Resumo do dia · ' + day.split('-').reverse().slice(0, 2).join('/');
  const desc = lines.slice(1, 3).join(' · ');
  const img = BASE + 'hoje.jpg?d=' + day;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="robots" content="noindex">
<meta name="gp-day" content="${day}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:url" content="${esc(BASE + 'hoje.html?d=' + day)}">
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;gap:16px;padding:20px 12px;background:#0a0f1c;color:#e6ecf7;font:16px/1.4 system-ui,sans-serif;text-align:center}
img{width:100%;max-width:540px;border-radius:18px}
a{display:inline-block;padding:12px 20px;border-radius:12px;background:#22d3c5;color:#06101f;font-weight:700;text-decoration:none}
</style>
</head>
<body>
<img src="hoje.png?d=${day}" alt="${esc(title)}">
<a href="performance.html#hoje">📲 Abrir o painel</a>
</body>
</html>
`;
}

export function whatsappText({ caption, day }) {
  const text = toWhatsApp(caption);
  return `${BASE}hoje.html?d=${day}\n\n${text}\n\n📲 Painel: ${SITE}#hoje`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.env.OUTPUT_DIR || 'output';
  const r = await renderCard();
  const day = todayBRT();
  fs.writeFileSync(path.join(out, 'hoje.png'), r.png);
  fs.writeFileSync(path.join(out, 'hoje.jpg'), r.jpg);
  fs.writeFileSync(path.join(out, 'hoje.html'), cardPage({ caption: r.caption, day }));
  fs.writeFileSync(path.join(out, 'whatsapp.txt'), whatsappText({ caption: r.caption, day }));
  console.log(`Cartão do dia gerado (${day}, prontidão ${r.score}, jpg ${Math.round(r.jpg.length / 1024)} KB).`);
}
