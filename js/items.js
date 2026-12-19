// Catalogo del negozio. Prezzi in pesciolini.
export const SHOP = [
  { id: 'life', cat: 'life', icon: '❤', price: 30 },
  { id: 'shield', cat: 'boost', icon: '🛡', price: 40 },
  { id: 'magnet', cat: 'boost', icon: '🔔', price: 50 },
  { id: 'cloud', cat: 'boost', icon: '☁', price: 80 },
  { id: 'orange', cat: 'fur', icon: '🟠', price: 0 },
  { id: 'black', cat: 'fur', icon: '🐈‍⬛', price: 60 },
  { id: 'white', cat: 'fur', icon: '⚪', price: 60 },
  { id: 'grey', cat: 'fur', icon: '🩶', price: 100 },
  { id: 'calico', cat: 'fur', icon: '🎨', price: 150 },
  { id: 'none', cat: 'acc', icon: '∅', price: 0 },
  { id: 'scarf', cat: 'acc', icon: '🧣', price: 80 },
  { id: 'bell', cat: 'acc', icon: '🔔', price: 50 },
  { id: 'headband', cat: 'acc', icon: '🎌', price: 120 },
  { id: 'bow', cat: 'acc', icon: '🎀', price: 80 }
];

export const FUR = {
  orange: { body: 0xf29b4b, dark: 0xd9772a, belly: 0xffe2bf },
  black:  { body: 0x2b2b33, dark: 0x16161c, belly: 0x4a4a55 },
  white:  { body: 0xf5f2ea, dark: 0xd8d2c4, belly: 0xffffff },
  grey:   { body: 0x9aa0a8, dark: 0x6a7078, belly: 0xd5d8dc },
  calico: { body: 0xf7f1e6, dark: 0xe08a3c, belly: 0xffffff, patch: 0x2b2b33 }
};

export const BOOSTS = {
  cloud: { duration: 8, key: '1' },
  magnet: { duration: 12, key: '2' }
};
