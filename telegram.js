// Webhook bot Telegram untuk Monster Hunt (Vercel serverless function).
// /start  -> banner + sapaan + tombol Play (Mini App) + tombol Share
// /help   -> cara singkat
//
// Environment variable di Vercel:
//   BOT_TOKEN       token dari BotFather (wajib)
//   WEBHOOK_SECRET  string acak 1-256 karakter: huruf, angka, _ atau - (wajib)
//   GAME_URL        opsional, default https://pixel-hunt-pi.vercel.app/
//
// File banner.png harus ada di root project (sejajar index.html).

const GAME_URL = process.env.GAME_URL || 'https://pixel-hunt-pi.vercel.app/';
const BANNER_URL = new URL('banner.png', GAME_URL).toString();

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

let botUsername = null;
async function getBotUsername() {
  if (!botUsername) botUsername = (await tg('getMe', {})).username;
  return botUsername;
}

async function startKeyboard() {
  const rows = [[{ text: '▶ Play Monster Hunt', web_app: { url: GAME_URL } }]];
  try {
    const link = `https://t.me/${await getBotUsername()}`;
    const share = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Come hunt monsters with me in Monster Hunt 🔥')}`;
    rows.push([{ text: '📣 Share with friends', url: share }]);
  } catch (e) {
    console.error('getMe failed:', e.message);
  }
  return { inline_keyboard: rows };
}

const START_CAPTION =
  '<b>🔥 MONSTER HUNT</b>\n' +
  '<i>Hunt. Craft. Survive.</i>\n\n' +
  '⚔️ Turn-based monster battles\n' +
  '🛠 Craft, upgrade and enchant your gear\n' +
  '🎫 10 free hunt tickets every day\n' +
  '☁️ Progress saved to your Telegram account\n\n' +
  'Ready, hunter? Tap Play 👇';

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
        const reply_markup = await startKeyboard();
        try {
          await tg('sendPhoto', {
            chat_id: msg.chat.id, photo: BANNER_URL,
            caption: START_CAPTION, parse_mode: 'HTML', reply_markup,
          });
        } catch (e) {
          console.error('sendPhoto failed, fallback to text:', e.message);
          await tg('sendMessage', {
            chat_id: msg.chat.id, text: START_CAPTION, parse_mode: 'HTML', reply_markup,
          });
        }
      } else if (cmd === '/help') {
        await tg('sendMessage', {
          chat_id: msg.chat.id,
          text: '<b>How to play</b>\nTap <b>Play</b> to open the game. Take a quest, hunt the monster, collect materials, then craft better gear at the Blacksmith.\n\nYour progress is saved to your Telegram account automatically.',
          parse_mode: 'HTML',
          reply_markup: { inline_keyboard: [[{ text: '▶ Play', web_app: { url: GAME_URL } }]] },
        });
      }
    }
  } catch (e) {
    console.error('telegram webhook error:', e.message);
  }

  // Selalu 200 supaya Telegram tidak mengirim ulang update yang sama
  return res.status(200).send('ok');
};
