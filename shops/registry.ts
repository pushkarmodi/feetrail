import type { Sector } from '../src/types.js';
export interface ShopMeta { id: string; name: string; sector: Sector; tech: string; control: boolean; }
export const SHOPS: ShopMeta[] = [
  { id: 'tpl-fashion', name: 'Northline Apparel', sector: 'retail', tech: 'Shopify-like template markup', control: false },
  { id: 'tpl-gadgets', name: 'Voltbox Gadgets', sector: 'retail', tech: 'Shopify-like template markup', control: false },
  { id: 'html-books', name: 'Paperleaf Books', sector: 'retail', tech: 'Plain HTML multi-page', control: false },
  { id: 'react-spa', name: 'Pixel Prints', sector: 'retail', tech: 'React single-page app', control: false },
  { id: 'hotel', name: 'Harbourview Hotel', sector: 'lodging', tech: 'Custom JS date picker', control: false },
  { id: 'tickets', name: 'Stagelight Live', sector: 'tickets', tech: 'SVG seat map', control: false },
  { id: 'subscription', name: 'Notely Pro', sector: 'subscription', tech: 'Plain HTML, pre-ticked add-on', control: false },
  { id: 'iframe', name: 'Lumen Lamps', sector: 'retail', tech: 'Payment step in an iframe', control: false },
  { id: 'currency', name: 'Globo Gear', sector: 'retail', tech: 'Currency switches USD to EUR', control: false },
  { id: 'control-html', name: 'Honest Hardware', sector: 'retail', tech: 'Plain HTML (compliant control)', control: true },
  { id: 'control-react', name: 'Clearfare Tours', sector: 'tickets', tech: 'React SPA (compliant control)', control: true },
  { id: 'control-hotel', name: 'Greenlane Inn', sector: 'lodging', tech: 'Native date inputs (compliant control)', control: true },
];
