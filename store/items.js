// Items listed on /store. The Worker serves these (with live request counts) at /api/items.
//
// id:          stable slug; requests are stored against it, so don't rename once live
// price:       display price in USD (whole dollars or cents, e.g. 45 or 12.5)
// image:       optional path under public/, e.g. /assets/store/my-item.webp
// photos:      optional [{ file, alt }] shown after the image, on the card and in the full-size viewer; each file needs
//              public/assets/store/photos/<file>.webp and a 960px-wide copy in photos/thumbs/ (same name)
// artist:      optional { name, url }; shown as a linked "art by …" line
// note:        optional smaller text under the description
// target:      group-buy goal in total units; omit for a plain "request to buy" item
// stock:       optional cap on total units requested; the form closes when it is reached
// maxPerOrder: most units one request can ask for (default 5)
// options:     optional variants (color, size, …); the buyer must pick one
// closes:      optional last day to request, YYYY-MM-DD (Pacific time, end of day)
// stage:       optional 'en-route' (not with me yet) | 'on-hand' (ready to ship); shown as a label
// eta:         optional arrival for en-route items, e.g. 'january'; shown as "en route · arrives january"
// status:      'open' | 'closed' | 'hidden'

const artists = {
  malvar: { name: 'malvar', url: 'https://x.com/malvar0_0' },
  leemook: { name: 'leemook chan', url: 'https://x.com/LeeMook01' },
  vsentong: { name: 'vsentong', url: 'https://x.com/vsentong' },
  reo: { name: 'reo', url: 'https://x.com/reoviae' },
};

// Shown under every deskmat.
const atCost = "sold at cost: these are extra mats from a production run, and the artist has given permission to sell them at zero profit. no money is made from the art. if you post your mat on social media, please credit the artist.";

export const items = [
  {
    id: 'autofister-deskmat',
    image: '/assets/store/autofister-deskmat.webp',
    photos: [
      { file: 'autofister-1', alt: 'autofister deskmat laid out on a desk below a monitor shelf' },
      { file: 'autofister-2', alt: 'close-up of the artwork and stitched edge on the autofister deskmat' },
      { file: 'autofister-3', alt: 'autofister deskmat from above with a blue and white keyboard on it' },
      { file: 'autofister-4', alt: 'corner of a blue and white keyboard resting on the autofister deskmat' },
    ],
    name: 'autofister deskmat',
    description: '900 × 400 × 4 mm, rough-textured surface.',
    artist: artists.malvar,
    note: atCost,
    price: 13,
    stock: 30,
    reserved: 17, // claimed outside the site; leaves 13 to request here
    stage: 'en-route',
    eta: 'january',
    status: 'open',
  },
  {
    id: 'biboo-deskmat',
    image: '/assets/store/biboo-deskmat.webp',
    photos: [
      { file: 'biboo-1', alt: 'biboo deskmat laid out on a white desk' },
    ],
    name: 'biboo deskmat',
    description: '900 × 400 × 4 mm, smooth-textured surface.',
    artist: artists.reo,
    note: atCost,
    price: 10,
    stock: 4,
    stage: 'on-hand',
    status: 'open',
  },
  {
    id: 'riona-deskmat',
    image: '/assets/store/riona-deskmat.webp',
    name: 'riona deskmat',
    description: '900 × 400 × 4 mm, smooth-textured surface.',
    artist: artists.malvar,
    note: atCost,
    price: 10,
    stock: 2,
    stage: 'on-hand',
    status: 'open',
  },
  {
    id: 'shiori-deskmat',
    image: '/assets/store/shiori-deskmat.webp',
    photos: [
      { file: 'shiori-1', alt: 'shiori deskmat laid out on a white desk' },
    ],
    name: 'shiori deskmat',
    description: '900 × 400 × 4 mm, smooth-textured surface.',
    artist: artists.vsentong,
    note: atCost,
    price: 10,
    stock: 2,
    stage: 'on-hand',
    status: 'open',
  },
  {
    id: 'azki-deskmat',
    image: '/assets/store/azki-deskmat.webp',
    name: 'azki deskmat',
    description: '900 × 400 × 4 mm, smooth-textured surface.',
    artist: artists.leemook,
    note: atCost,
    price: 10,
    stock: 2,
    stage: 'on-hand',
    status: 'open',
  },
  {
    id: 'summer-ayame-deskmat',
    image: '/assets/store/summer-ayame-deskmat.webp',
    photos: [
      { file: 'summer-ayame-1', alt: 'summer ayame deskmat laid out on a white desk' },
    ],
    name: 'summer ayame deskmat',
    description: '900 × 400 × 4 mm, smooth-textured surface.',
    artist: artists.malvar,
    note: atCost,
    price: 10,
    stock: 2,
    stage: 'on-hand',
    status: 'open',
  },
];

export const regions = ['united states', 'canada', 'other'];
