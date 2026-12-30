// Kas tersedia = saldo kas dikurangi PO tunai yang sudah disetujui tetapi jurnalnya belum diposting
const getCash = (t) =>
  t.one(`
    WITH kas AS (SELECT saldo FROM v_saldo_akun WHERE kode = '1101'),
    rencana AS (
      SELECT COALESCE(SUM(v.total), 0)::BIGINT AS total
        FROM purchase_orders p JOIN v_total_po v ON v.id = p.id
       WHERE p.metode_bayar = 'tunai' AND p.status IN ('disetujui','dikirim','diterima')
         AND NOT EXISTS (SELECT 1 FROM journals j
                          WHERE j.po_id = p.id AND j.jenis = 'penerimaan' AND j.status = 'diposting')
    )
    SELECT COALESCE((SELECT saldo FROM kas), 0)::BIGINT AS "saldoKas",
           rencana.total AS "rencanaPengeluaran",
           (COALESCE((SELECT saldo FROM kas), 0) - rencana.total)::BIGINT AS tersedia
      FROM rencana
  `);

module.exports = { getCash };
