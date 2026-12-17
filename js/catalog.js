/**
 * Data resmi lineup, harga OTR Palembang, dan pilihan warna berdasarkan brosur PT Wahana Wirawan Palembang.
 */
export const JEEP_MODELS = {
  'wrangler-4d': {
    id: 'wrangler-4d',
    name: 'Rubicon Wrangler 4 Door',
    shortName: 'Wrangler 4-Door',
    priceBW: 2459000000,
    priceOther: 2471000000
  },
  'wrangler-2d': {
    id: 'wrangler-2d',
    name: 'Rubicon Wrangler 2 Door',
    shortName: 'Wrangler 2-Door',
    priceBW: 2309000000,
    priceOther: 2321000000
  },
  gladiator: {
    id: 'gladiator',
    name: 'Rubicon Gladiator',
    shortName: 'Gladiator Rubicon',
    priceBW: 2649000000,
    priceOther: 2661000000
  }
};

export const JEEP_COLORS = [
  { code: 'PW7', name: 'Bright White', tier: 'bw', tierLabel: 'Black & White (Standard)', cssClass: 'swatch-pw7' },
  { code: 'PX8', name: 'Black', tier: 'bw', tierLabel: 'Black & White (Standard)', cssClass: 'swatch-px8' },
  { code: 'PAU', name: 'Granite Crystal', tier: 'other', tierLabel: 'Other Color (+Rp 12 Juta)', cssClass: 'swatch-pau' },
  { code: 'PGG', name: 'Sarge', tier: 'other', tierLabel: 'Other Color (+Rp 12 Juta)', cssClass: 'swatch-pgg' },
  { code: 'PRC', name: 'Firecracker Red', tier: 'other', tierLabel: 'Other Color (+Rp 12 Juta)', cssClass: 'swatch-prc' },
  { code: 'PBJ', name: 'Hydro Blue', tier: 'other', tierLabel: 'Other Color (+Rp 12 Juta)', cssClass: 'swatch-pbj' },
  { code: 'PSE', name: 'Silver Zynith', tier: 'other', tierLabel: 'Other Color (+Rp 12 Juta)', cssClass: 'swatch-pse' },
  { code: 'PJB', name: 'High Velocity', tier: 'other', tierLabel: 'Other Color (+Rp 12 Juta)', cssClass: 'swatch-pjb' },
  { code: 'PGP', name: 'Earl', tier: 'other', tierLabel: 'Other Color (+Rp 12 Juta)', cssClass: 'swatch-pgp' },
  { code: 'PDS', name: 'Anvil', tier: 'other', tierLabel: 'Other Color (+Rp 12 Juta)', cssClass: 'swatch-pds' },
  { code: 'PHP', name: 'Tuscadero', tier: 'other', tierLabel: 'Other Color (+Rp 12 Juta)', cssClass: 'swatch-php' }
];

export const HERO_SPOTLIGHTS = {
  wrangler4: {
    unitId: 'wrangler-4d',
    colorCode: 'PRC',
    image: './assets/images/wrangler-rubicon-firecracker-red.jpg',
    alt: 'Jeep Wrangler Rubicon 4 Door Firecracker Red di Showroom Indomobil Palembang',
    title: 'Jeep Wrangler Rubicon 4-Door',
    desc: 'SUV ikonik 4x4 Trail Rated dengan kabin 4 pintu lapang, siap menaklukkan jalanan kota Palembang maupun medan off-road Sumatera.',
    priceBW: 2459000000,
    priceOther: 2471000000
  },
  sarge: {
    unitId: 'wrangler-4d',
    colorCode: 'PGG',
    image: './assets/images/wrangler-rubicon-sarge-night.jpg',
    alt: 'Jeep Wrangler Rubicon Sarge Green di Showroom Indomobil Palembang',
    title: 'Jeep Wrangler Rubicon Sarge',
    desc: 'Varian warna ikonik Sarge Green dengan karakter militer klasik, lengkap dengan garansi resmi 3 tahun / 100.000 km Indomobil.',
    priceBW: 2459000000,
    priceOther: 2471000000
  },
  gladiator: {
    unitId: 'gladiator',
    colorCode: 'PW7',
    image: './assets/images/gladiator-overland-front.jpg',
    alt: 'Jeep Gladiator Rubicon Bright White Overland di Showroom Indomobil Palembang',
    title: 'Jeep Gladiator Rubicon',
    desc: 'Pickup double-cabin 4x4 paling tangguh dari Jeep, siap untuk setup ekspedisi overland, towing, maupun kendaraan prestise Anda.',
    priceBW: 2649000000,
    priceOther: 2661000000
  }
};
