import { layout, type Site } from '../util.js';

const spa = (id: string, cfg: object, brand: string): Site => ({
  id,
  render(path) {
    if (path !== '/') return undefined;
    return layout(brand, `<div id="root"></div><script>window.__SHOP=${JSON.stringify(cfg)}</script><script src="/_assets/spa.js"></script>`, { brand });
  },
});

export const reactSpa = spa('react-spa', { brand: 'Pixel Prints', product: 'Poster print A2', price: 30, cur: '$', fee: 4, feeIncluded: false }, 'Pixel Prints');
export const controlReact = spa('control-react', { brand: 'Clearfare Tours', product: 'City walking tour', price: 80, cur: '$', fee: 6, feeIncluded: true }, 'Clearfare Tours');
