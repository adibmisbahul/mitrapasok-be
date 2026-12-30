-- Akun wajib untuk jurnal. Aman dijalankan berulang.
INSERT INTO accounts (kode, nama, tipe) VALUES
  ('1101','Kas','aset'),
  ('1201','Persediaan Bahan Baku','aset'),
  ('2101','Utang Usaha','utang'),
  ('3101','Modal Pemilik','modal')
ON CONFLICT (kode) DO NOTHING;
