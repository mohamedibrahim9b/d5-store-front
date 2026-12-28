export const STATUS = [
  ['new', 'جديد'],
  ['awaiting_confirm', 'بانتظار التأكيد'],
  ['confirmed', 'مؤكد'],
  ['assigned', 'مع المندوب'],
  ['out_for_delivery', 'في الطريق'],
  ['delivered', 'تم التسليم'],
  ['cancelled', 'ملغي'],
  ['returned', 'مرتجع'],
];
export const STATUS_AR = Object.fromEntries(STATUS);
export const STATUS_TONE = {
  new: '',
  awaiting_confirm: 'blue',
  confirmed: 'blue',
  assigned: 'blue',
  out_for_delivery: 'blue',
  delivered: 'green',
  cancelled: 'red',
  returned: 'red',
};
export const NEXT_STATUS = {
  new: ['awaiting_confirm', 'cancelled'],
  awaiting_confirm: ['confirmed', 'cancelled'],
  confirmed: ['assigned', 'out_for_delivery', 'cancelled'],
  assigned: ['out_for_delivery', 'delivered', 'returned', 'cancelled'],
  out_for_delivery: ['delivered', 'returned', 'cancelled'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};
