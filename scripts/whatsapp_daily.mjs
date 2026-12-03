// Resumo diário no WhatsApp via CallMeBot (grátis, só texto).
// O texto começa com o link da página do cartão (hoje.html), que tem og:image,
// para o WhatsApp mostrar a miniatura do cartão na conversa.
// Roda depois da publicação do site: espera a página do dia ficar no ar e envia.
// Uso: node scripts/whatsapp_daily.mjs <whatsapp.txt> [--dry]
import fs from 'node:fs';

const file = process.argv[2] || 'output/whatsapp.txt';
const dry = process.argv.includes('--dry');
const phone = (process.env.WHATSAPP_PHONE || '').replace(/[^\d+]/g, '');
const apikey = process.env.WHATSAPP_APIKEY || '';

if (!dry && (!phone || !apikey)) {
  console.log('WhatsApp não configurado (faltam WHATSAPP_PHONE/WHATSAPP_APIKEY). Pulando.');
  process.exit(0);
}
if (!fs.existsSync(file)) {
  console.log('Sem resumo do dia para enviar (' + file + ').');
  process.exit(0);
}

const text = fs.readFileSync(file, 'utf8').trim();
const link = text.split('\n')[0];
const day = (link.match(/[?&]d=(\d{4}-\d{2}-\d{2})/) || [])[1];

if (dry) {
  console.log(text);
  console.log('\n(modo de teste: nada enviado)');
  process.exit(0);
}

// Espera a nova versão do site ficar no ar (até ~6 min), para a prévia do link
// pegar o cartão de hoje e não o de ontem.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let live = false;
for (let i = 0; i < 24 && day; i++) {
  try {
    const r = await fetch(link, { cache: 'no-store' });
    if (r.ok && (await r.text()).includes(`name="gp-day" content="${day}"`)) { live = true; break; }
  } catch { /* tenta de novo */ }
  await sleep(15000);
}
if (!live) console.log('A página do cartão não confirmou a versão de hoje a tempo; enviando assim mesmo.');

const url = 'https://api.callmebot.com/whatsapp.php?' +
  new URLSearchParams({ phone, text, apikey }).toString();
let body = '';
for (let attempt = 1; attempt <= 3; attempt++) {
  try {
    const r = await fetch(url);
    body = (await r.text()).replace(/<[^>]+>/g, ' ');
    if (r.ok && (/queued|sent/i.test(body) || !/error|invalid/i.test(body))) {
      console.log('Resumo enviado ao WhatsApp.');
      process.exit(0);
    }
  } catch (e) {
    body = String(e);
  }
  await sleep(10000 * attempt);
}
console.error('CallMeBot recusou o envio: ' + body.replace(/\s+/g, ' ').trim().slice(0, 300));
process.exit(1);
