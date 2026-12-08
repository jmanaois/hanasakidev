// Items listed on /store. The Worker serves these (with live request counts) at /api/items.
//
// id:          stable slug; requests are stored against it, so don't rename once live
// price:       display price in USD (whole dollars or cents, e.g. 45 or 12.5)
// image:       optional path under public/, e.g. /assets/store/my-item.webp
// note:        optional smaller text under the description
// target:      group-buy goal in total units; omit for a plain "request to buy" item
// stock:       optional cap on total units requested; the form closes when it is reached
// maxPerOrder: most units one request can ask for (default 5)
// options:     optional variants (color, size, …); the buyer must pick one
// closes:      optional last day to request, YYYY-MM-DD (Pacific time, end of day)
// status:      'open' | 'closed' | 'hidden'

// Shown under every deskmat.
const atCost = "sold at cost: these are extra mats from a production run, and the artist has given permission to sell them at zero profit. no money is made from the art. if you post your mat on social media, please credit the artist.";

export const items = [
  {
    id: 'autofister-deskmat',
    image: '/assets/store/autofister-deskmat.webp',
    name: 'autofister deskmat',
    description: '900 × 400 × 4 mm, rough-textured surface. art by malvar.',
    note: atCost,
    price: 13,
    stock: 14,
    status: 'open',
  },
  {
    id: 'biboo-deskmat',
    image: '/assets/store/biboo-deskmat.webp',
    name: 'biboo deskmat',
    description: '900 × 400 × 4 mm, smooth-textured surface. art by reo.',
    note: atCost,
    price: 10,
    stock: 3,
    status: 'open',
  },
  {
    id: 'riona-deskmat',
    image: '/assets/store/riona-deskmat.webp',
    name: 'riona deskmat',
    description: '900 × 400 × 4 mm, smooth-textured surface. art by malvar.',
    note: atCost,
    price: 10,
    stock: 2,
    status: 'open',
  },
  {
    id: 'shiori-deskmat',
    image: '/assets/store/shiori-deskmat.webp',
    name: 'shiori deskmat',
    description: '900 × 400 × 4 mm, smooth-textured surface. art by vsentong.',
    note: atCost,
    price: 10,
    stock: 1,
    status: 'open',
  },
  {
    id: 'azki-deskmat',
    image: '/assets/store/azki-deskmat.webp',
    name: 'azki deskmat',
    description: '900 × 400 × 4 mm, smooth-textured surface. art by leemook chan.',
    note: atCost,
    price: 10,
    stock: 2,
    status: 'open',
  },
  {
    id: 'summer-ayame-deskmat',
    image: '/assets/store/summer-ayame-deskmat.webp',
    name: 'summer ayame deskmat',
    description: '900 × 400 × 4 mm, smooth-textured surface. art by malvar.',
    note: atCost,
    price: 10,
    stock: 2,
    status: 'open',
  },
];

export const regions = ['united states', 'canada', 'other'];
