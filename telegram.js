// Webhook bot Telegram untuk Monster Hunt (Vercel serverless function).
// Membalas /start dan /help dengan tombol yang membuka game sebagai Mini App.
//
// Environment variable di Vercel (Project Settings -> Environment Variables):
//   BOT_TOKEN       token dari BotFather (wajib)
//   WEBHOOK_SECRET  string acak 1-256 karakter: huruf, angka, _ atau - (wajib)
//   GAME_URL        opsional, default https://pixel-hunt-pi.vercel.app/

const GAME_URL = process.env.GAME_URL || 'https://pixel-hunt-pi.vercel.app/';

async function tg(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`${method}: ${data.description}`);
  return data.result;
}

function playKeyboard(text) {
  return { inline_keyboard: [[{ text, web_app: { url: GAME_URL } }]] };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('ok');

  // Pastikan request benar-benar dari Telegram
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret || req.headers['x-telegram-bot-api-secret-token'] !== secret) {
    return res.status(401).send('unauthorized');
  }

  try {
    const msg = req.body && req.body.message;
    if (msg && msg.chat && msg.chat.type === 'private' && typeof msg.text === 'string') {
      const cmd = msg.text.trim().split(/[\s@]/)[0].toLowerCase();

      if (cmd === '/start') {
        await tg('sendMessage', {
          chat_id: msg.chat.id,
          text: '🔥 Welcome, hunter!\n\nHunt monsters, craft gear, and survive in Monster Hunt.\nTap the button below to play.',
          reply_markup: playKeyboard('▶ Play Monster Hunt'),
        });
      } else if (cmd === '/help') {
        await tg('sendMessage', {
          chat_id: msg.chat.id,
          text: 'Tap Play to open the game. Your progress is saved to your Telegram account automatically.',
          reply_markup: playKeyboard('▶ Play'),
        });
      }
    }
  } catch (e) {
    console.error('telegram webhook error:', e.message);
  }

  // Selalu 200 supaya Telegram tidak mengirim ulang update yang sama
  return res.status(200).send('ok');
};
