const { z } = require('zod');

const uuid = z.string().uuid('ID tidak valid');
const metodeBayar = z.enum(['tunai', 'tempo']);
const items = z
  .array(z.object({ productId: uuid, qty: z.number().int().positive().max(1000000) }))
  .min(1)
  .max(50)
  .refine((list) => new Set(list.map((i) => i.productId)).size === list.length, 'Produk tidak boleh ganda');

module.exports = { z, uuid, metodeBayar, items, id: (req) => uuid.parse(req.params.id) };
