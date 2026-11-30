import type {
  CardFinish,
  CardFrame,
  CardPattern,
  EmptyStampStyle,
  StampIconKey,
  StampShape,
} from '../components/WalletCardPreview';

export interface RandomCardDesign {
  bgColor: string;
  accentColor: string;
  stampIcon: StampIconKey;
  stampShape: StampShape;
  pattern: CardPattern;
  finish: CardFinish;
  frame: CardFrame;
  emptyStampStyle: EmptyStampStyle;
  emptyBorderDashed: boolean;
}

export interface RandomDemoPass extends RandomCardDesign {
  businessCategory: string;
  businessName: string;
  branchName: string;
  maxStamps: number;
  stamps: number;
  rewardTitle: string;
  midpointRewardEnabled: boolean;
  midpointRewardTitle: string;
  badgeText: string;
  code: string;
}

interface DemoBusinessType {
  category: string;
  names: string[];
  branches: string[];
  rewards: string[];
  midpointRewards: string[];
}

const RANDOM_BGS = [
  '#16181D',
  '#232730',
  '#2B1B17',
  '#3A2318',
  '#132A22',
  '#1E2918',
  '#10213A',
  '#33121E',
  '#1E293B',
  '#EFECE6',
  '#F7F7F5',
  '#FFFFFF',
];
const RANDOM_ACCENTS = [
  '#F2541B',
  '#D97706',
  '#CA8A04',
  '#65A30D',
  '#15803D',
  '#0D9488',
  '#0284C7',
  '#2563EB',
  '#DB2777',
  '#E11D48',
];
const RANDOM_ICONS: StampIconKey[] = [
  'coffee',
  'star',
  'flame',
  'award',
  'gift',
  'heart',
  'crown',
  'zap',
  'cupSoda',
  'utensils',
  'iceCream',
  'cake',
  'shoppingBag',
  'gem',
  'leaf',
  'smile',
];
const RANDOM_SHAPES: StampShape[] = [
  'rounded',
  'circle',
  'squircle',
  'square',
  'diamond',
  'pill',
];
const RANDOM_PATTERNS: CardPattern[] = [
  'none',
  'dots',
  'grid',
  'diagonal',
  'waves',
];
const RANDOM_FINISHES: CardFinish[] = [
  'matte',
  'metallic',
  'glossy',
  'brushed',
  'silk',
  'carbon',
  'holographic',
];
const RANDOM_FRAMES: CardFrame[] = ['soft', 'outline', 'accent', 'none'];
const RANDOM_EMPTY_STYLES: EmptyStampStyle[] = ['numbers', 'dots', 'clean'];
const RANDOM_STAMP_TOTALS = [4, 5, 6, 8, 10, 12, 15, 20];
const RANDOM_BADGES = ['EJEMPLO', 'FAVORITO', 'CLIENTE FRECUENTE', 'DEMO'];
const DEMO_BUSINESS_TYPES: DemoBusinessType[] = [
  {
    category: 'Cafetería',
    names: ['Café Aurora', 'Taza Nómada', 'Café Brújula'],
    branches: ['Sucursal Centro', 'Sucursal Plaza', 'Sucursal Norte'],
    rewards: ['Una bebida de tu elección', 'Café mediano de cortesía', 'Bebida especial gratis'],
    midpointRewards: ['Leche vegetal sin costo', 'Tamaño grande sin costo', 'Galleta de cortesía'],
  },
  {
    category: 'Panadería o repostería',
    names: ['Miga Dorada', 'Horno de Miel', 'La Espiga'],
    branches: ['Sucursal Centro', 'Sucursal Jardines', 'Sucursal Mercado'],
    rewards: ['Una pieza de pan dulce', 'Postre individual gratis', 'Caja de galletas de cortesía'],
    midpointRewards: ['Una concha de cortesía', 'Galleta artesanal gratis', 'Descuento en un postre'],
  },
  {
    category: 'Restaurante o comida',
    names: ['Sazón del Patio', 'El Buen Comal', 'Mesa Norte'],
    branches: ['Sucursal Centro', 'Sucursal Alameda', 'Sucursal Río'],
    rewards: ['Un platillo seleccionado', 'Entrada de cortesía', 'Comida para una persona'],
    midpointRewards: ['Bebida de cortesía', 'Postre individual gratis', 'Entrada sin costo'],
  },
  {
    category: 'Tienda o comercio',
    names: ['Mercadito Nube', 'Tienda Raíz', 'Casa Mercado'],
    branches: ['Sucursal Centro', 'Sucursal Plaza', 'Sucursal Norte'],
    rewards: ['10% de descuento en tu compra', 'Producto de cortesía', '$50 de descuento en tu compra'],
    midpointRewards: ['5% de descuento en tu compra', 'Envío gratis', 'Accesorio de cortesía'],
  },
  {
    category: 'Otro',
    names: ['Estudio Aurora', 'Servicios Luna', 'Taller Buen Día'],
    branches: ['Sucursal Centro', 'Sucursal Principal', 'Sucursal Norte'],
    rewards: ['Un servicio de cortesía', 'Descuento en tu próxima visita', 'Beneficio especial'],
    midpointRewards: ['Mejora de servicio sin costo', 'Descuento en tu próxima visita', 'Beneficio de cortesía'],
  },
];

function pickRandom<T>(values: T[]): T {
  return values[Math.floor(Math.random() * values.length)];
}

export function createRandomCardDesign(): RandomCardDesign {
  return {
    bgColor: pickRandom(RANDOM_BGS),
    accentColor: pickRandom(RANDOM_ACCENTS),
    stampIcon: pickRandom(RANDOM_ICONS),
    stampShape: pickRandom(RANDOM_SHAPES),
    pattern: pickRandom(RANDOM_PATTERNS),
    finish: pickRandom(RANDOM_FINISHES),
    frame: pickRandom(RANDOM_FRAMES),
    emptyStampStyle: pickRandom(RANDOM_EMPTY_STYLES),
    emptyBorderDashed: Math.random() > 0.5,
  };
}

export function createRandomDemoPass(): RandomDemoPass {
  const business = pickRandom(DEMO_BUSINESS_TYPES);
  const maxStamps = pickRandom(RANDOM_STAMP_TOTALS);
  return {
    ...createRandomCardDesign(),
    businessCategory: business.category,
    businessName: pickRandom(business.names),
    branchName: pickRandom(business.branches),
    maxStamps,
    stamps: Math.floor(Math.random() * (maxStamps + 1)),
    rewardTitle: pickRandom(business.rewards),
    midpointRewardEnabled: Math.random() > 0.5,
    midpointRewardTitle: pickRandom(business.midpointRewards),
    badgeText: pickRandom(RANDOM_BADGES),
    code: `DEMO-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
  };
}
