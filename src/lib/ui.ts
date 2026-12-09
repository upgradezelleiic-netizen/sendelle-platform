export const CAT_STYLE: Record<string, [string, string]> = {
  flowers: ['#c2446a', '#7a1f3d'], cakes: ['#c7803f', '#7b3f1a'], chocolates: ['#8a4a2f', '#40190f'], hampers: ['#a8613d', '#5b2a18'],
  beauty: ['#b3578f', '#5e1f4a'], jewelry: ['#b89349', '#6b4d17'], custom: ['#a0455a', '#521628'], plush: ['#c98e6b', '#7a4630'],
  balloons: ['#d0608a', '#80254b'], baby: ['#6e9bb5', '#2f566e'], home: ['#7c6a8f', '#3a2c52'],
};
export const thumbStyle = (cat: string) => { const [a, b] = CAT_STYLE[cat] ?? ['#5e1527', '#2f0912']; return { background: `linear-gradient(135deg,${a},${b})` }; };
