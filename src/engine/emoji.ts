export const EMOJI_MAP: Record<string, string> = {
  rocket: '🚀', fire: '🔥', star: '⭐', sparkles: '✨', check: '✔️', white_check_mark: '✅',
  x: '❌', warning: '⚠️', info: 'ℹ️', bulb: '💡', zap: '⚡', heart: '❤️',
  thumbsup: '👍', '+1': '👍', thumbsdown: '👎', '-1': '👎', clap: '👏', wave: '👋',
  tada: '🎉', trophy: '🏆', medal: '🏅', target: '🎯', dart: '🎯', compass: '🧭',
  book: '📖', books: '📚', memo: '📝', pencil: '✏️', pen: '🖊️', notebook: '📓',
  page_facing_up: '📄', folder: '📁', file_folder: '📂', calendar: '📅', clock: '🕒',
  hourglass: '⏳', bell: '🔔', pin: '📌', pushpin: '📌', paperclip: '📎', link: '🔗',
  lock: '🔒', unlock: '🔓', key: '🔑', shield: '🛡️', mag: '🔍', gear: '⚙️',
  wrench: '🔧', hammer: '🔨', nut_and_bolt: '🔩', tools: '🛠️', microchip: '💻', laptop: '💻',
  computer: '🖥️', keyboard: '⌨️', globe: '🌍', globe_with_meridians: '🌐', world: '🌎',
  sun: '☀️', moon: '🌙', cloud: '☁️', rain: '🌧️', snow: '❄️', rainbow: '🌈',
  coffee: '☕', tea: '🍵', pizza: '🍕', apple: '🍎', leaf: '🍃', tree: '🌲',
  flower: '🌸', earth_americas: '🌎', earth_europe_africa: '🌍', earth_asia: '🌏',
  chart_with_upwards_trend: '📈', chart_with_downwards_trend: '📉', bar_chart: '📊',
  clipboard: '📋', package: '📦', inbox: '📥', outbox: '📤', email: '✉️', mail: '📧',
  speech_balloon: '💬', thought_balloon: '💭', question: '❓', exclamation: '❗',
  heavy_plus_sign: '➕', heavy_minus_sign: '➖', arrow_right: '→', arrow_left: '←',
  arrow_up: '↑', arrow_down: '↓', left_right_arrow: '↔', recycle: '♻️', infinity: '∞',
  bug: '🐛', construction: '🚧', stop_sign: '🛑', no_entry: '⛔', red_circle: '🔴',
  yellow_circle: '🟡', green_circle: '🟢', blue_circle: '🔵', purple_circle: '🟣',
  white_circle: '⚪', black_circle: '⚫', diamond: '◆', crown: '👑', gem: '💎',
  moneybag: '💰', credit_card: '💳', bank: '🏦', building: '🏢', house: '🏠',
  airplane: '✈️', car: '🚗', train: '🚆', bike: '🚲', ship: '🚢', anchor: '⚓',
  music: '🎵', headphones: '🎧', microphone: '🎤', camera: '📷', film: '🎬', tv: '📺',
  palette: '🎨', microscope: '🔬', telescope: '🔭', test_tube: '🧪', alembic: '⚗️',
  dna: '🧬', atom: '⚛️', abacus: '🧮', ruler: '📐', triangular_ruler: '📐',
  bookmark: '🔖', label: '🏷️', megaphone: '📣', speaker: '🔊', mute: '🔇',
  smile: '😊', grin: '😁', wink: '😉', thinking: '🤔', sunglasses: '😎',
  mindblown: '🤯', eyes: '👀', brain: '🧠', robot: '🤖', alien: '👽', ghost: '👻',
  cat: '🐱', dog: '🐶', owl: '🦉', fox: '🦊', bear: '🐻', lion: '🦁',
  uz: '🇺🇿', us: '🇺🇸', gb: '🇬🇧', ru: '🇷🇺', tr: '🇹🇷', sa: '🇸🇦', cn: '🇨🇳', jp: '🇯🇵', kr: '🇰🇷',
  one: '1️⃣', two: '2️⃣', three: '3️⃣', four: '4️⃣', five: '5️⃣', hundred: '💯',
};

export function resolveEmoji(shortcode: string): string | null {
  const key = shortcode.toLowerCase().trim();
  return EMOJI_MAP[key] ?? null;
}

export function listEmojiShortcodes(): string[] {
  return Object.keys(EMOJI_MAP);
}
