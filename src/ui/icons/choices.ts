/** The icons the habit form offers, by what they are for. Each has a drawing in drawings.ts. */
const ICONS = {
  body: '🏃 💪 🚴 🏊 ⚽ 🏀 🎾 ⛰️ 🧘 🌬️ 😴 🛏️ ⏰ 🌙 💊 🦷 🚿 🧴 🔋',
  food: '💧 🥗 🥦 🥕 🍎 🍌 🍊 🍇 🍚 🥚 🍳 🐟 🍞 🥛 🍵 ☕',
  mind: '📚 📖 ✍️ 📝 📓 🧠 🎯 🎧 🎓 🌐 🎨 🎸 🎹 🎵 📷 ♟️ 🧩 💻 🧪 💡 🔎 📈 🐸',
  life: '🌱 🌳 🪴 🌿 🌸 ☀️ 🌅 🌧️ 🧹 🧺 🧼 👕 🗑️ 🛒 🏡 🔨 🐶 🐱 🐾 💼 📅 ✉️ 🚗 🚌 ✈️ 🔑 💰 🐷 🧾 ⏳',
  people: '🙏 🤝 💬 📞 👶 🎁 🎉 🕌 🛕 ⛪ 📿 🕯️ ⭐ 🏆 🔥 🕊️ 🧭',
  less: '📵 🚭 📱 📺 🎮 🎬 🥤 🍔 🍕 🍪 🍬 🍫 🍺 🍷 🧂 💳 🚫',
};
export const ICON_GROUPS = Object.entries(ICONS).map(([id, list]) => ({ id, emojis: list.split(' ') }));
