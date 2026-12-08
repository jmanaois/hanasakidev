// Items listed on /store. The Worker serves these (with live request counts) at /api/items.
//
// id:          stable slug; requests are stored against it, so don't rename once live
// price:       display price in USD (whole dollars or cents, e.g. 45 or 12.5)
// image:       optional path under public/, e.g. /assets/store/my-item.webp
// target:      group-buy goal in total units; omit for a plain "request to buy" item
// stock:       optional cap on total units requested; the form closes when it is reached
// maxPerOrder: most units one request can ask for (default 5)
// options:     optional variants (color, size, …); the buyer must pick one
// closes:      optional last day to request, YYYY-MM-DD (Pacific time, end of day)
// status:      'open' | 'closed' | 'hidden'
export const items = [
  {
    id: 'example-group-buy',
    name: 'example group buy item',
    description: 'replace this with a real item in store/items.js. requests count toward the group-buy goal.',
    price: 40,
    target: 20,
    maxPerOrder: 3,
    options: ['option a', 'option b'],
    closes: '2027-01-31',
    status: 'open',
  },
  {
    id: 'example-single-item',
    name: 'example one-off item',
    description: 'a single item with limited stock. replace or remove before going live.',
    price: 25,
    stock: 2,
    maxPerOrder: 1,
    status: 'open',
  },
];

export const regions = ['united states', 'canada', 'other'];
