// =========================================================================
// BAGIAN 1: DATA AWAL (SEED DATA), HELPERS & STATE GLOBAL
// =========================================================================

// Data katalog buku default jika memori browser (localStorage) masih kosong
const DATA_AWAL_BUKU = [
  { judul: "Bumi Manusia", penulis: "Pramoedya Ananta Toer", isbn: "978-979-97312-3-4", rak: "Rak A-04", genre: "Sastra Klasik", stok: 14, rekom: true, cover: "https://covers.openlibrary.org/b/id/8231990-M.jpg" },
  { judul: "Atomic Habits", penulis: "James Clear", isbn: "978-602-06-3317-6", rak: "Rak B-12", genre: "Pengembangan Diri", stok: 22, rekom: true, cover: "https://covers.openlibrary.org/b/id/10521270-M.jpg" },
  { judul: "Laut Bercerita", penulis: "Leila S. Chudori", isbn: "978-602-424-694-5", rak: "Rak A-09", genre: "Fiksi Sejarah", stok: 3, rekom: true, cover: "https://covers.openlibrary.org/b/id/12625989-M.jpg" },
  { judul: "Filosofi Teras", penulis: "Henry Manampiring", isbn: "978-602-412-518-9", rak: "Rak C-03", genre: "Filsafat", stok: 18, rekom: false, cover: "https://covers.openlibrary.org/b/id/11442442-M.jpg" },
  { judul: "Laskar Pelangi", penulis: "Andrea Hirata", isbn: "978-979-3062-79-2", rak: "Rak A-02", genre: "Sastra Klasik", stok: 11, rekom: false, cover: "https://covers.openlibrary.org/b/id/8235116-M.jpg" }
];
const GENRE_AWAL = ["Sastra Klasik", "Pengembangan Diri", "Fiksi Sejarah", "Filsafat", "Teknologi", "Novel"];

// Fungsi pembantu singkat (helper) untuk mempersingkat manipulasi HTML & localStorage
const $ = (id) => document.getElementById(id); // Singkatan document.getElementById
const getStorage = (k, fb) => JSON.parse(localStorage.getItem(k)) || fb; // Baca data JSON dari localStorage
const setStorage = (k, v) => localStorage.setItem(k, JSON.stringify(v)); // Simpan data ke localStorage dalam bentuk JSON
const setText = (id, v) => { const el = $(id); if (el) el.innerText = v; }; // Ubah teks HTML secara aman
const toggleShow = (id, show) => $(id)?.classList.toggle("d-none", !show); // Tampilkan/sembunyikan elemen Bootstrap
const tglHariIni = () => new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
const inisialNama = (n) => { const p = n.trim().split(/\s+/); return p.length >= 2 ? (p[0][0] + p[1][0]).toUpperCase() : n.slice(0, 2).toUpperCase(); };

// Membungkus array data menjadi file .csv lalu mengunduhnya otomatis ke laptop
const unduhCSV = (file, head, rows) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([head + "\n" + rows.join("\n")], { type: "text/csv;charset=utf-8;" }));
  a.download = file; a.click();
};

// State global yang menyimpan data aktif selama dashboard Admin dibuka
let katalogAdmin = getStorage("katalogBukuAdmin", DATA_AWAL_BUKU);
let daftarGenre = getStorage("daftarGenreAdmin", GENRE_AWAL);
let daftarAnggotaAdmin = getStorage("daftarAnggotaPerpus", []);
let bukuHasilFetchOL = null, modalOLInstance = null, modalTambahUserInst = null;
let filterStatusUserAktif = "semua", tabReportAktif = "siap";

// =========================================================================
// BAGIAN 2: ROUTING & INISIALISASI HALAMAN (1 FILE JS UNTUK 3 HALAMAN HTML)
// =========================================================================
document.addEventListener("DOMContentLoaded", () => {
  // Menampilkan nama admin yang sedang login di kartu profil pojok kiri bawah
  const admin = localStorage.getItem("perpusAdmin") || localStorage.getItem("perpusUser") || "Rasya";
  setText("namaAdminCard", admin.split("@")[0]);

  // Helper untuk menghubungkan kolom search atas dengan filter tabel masing-masing halaman
  const bindSearch = (targetId, fn) => $("searchInput")?.addEventListener("input", (e) => { if ($(targetId)) $(targetId).value = e.target.value; fn(); });
  const initModal = (id) => ($(id) && typeof bootstrap !== "undefined" ? new bootstrap.Modal($(id)) : null);

  // Pemetaan (routing) berdasarkan id pada tag <body> agar fungsi yang jalan sesuai halamannya
  const routes = {
    "page-books": () => { bindSearch("filterCariBuku", renderTabelBuku); modalOLInstance = initModal("modalOpenLibrary"); simpanDanRenderSemua(); },
    "page-usermanage": () => { sinkronkanUserLoginKeDaftar(); bindSearch("filterCariUser", renderTabelPengguna); modalTambahUserInst = initModal("modalTambahAnggota"); simpanDanRenderPengguna(); },
    "page-report": () => { bindSearch("inputFilterReport", renderTabLaporanAktif); renderTabLaporanAktif(); }
  };
  (routes[document.body.id] || routes["page-books"])();
});

// =========================================================================
// BAGIAN 3: MODUL MANAJEMEN BUKU, GENRE & OPEN LIBRARY API (Admin.html)
// =========================================================================

// Menyimpan katalog & genre ke localStorage sekaligus memperbarui 4 kartu statistik atas
function simpanDanRenderSemua() {
  setStorage("katalogBukuAdmin", katalogAdmin); setStorage("daftarGenreAdmin", daftarGenre);
  setText("statTotalJudul", katalogAdmin.length);
  setText("statTotalStok", katalogAdmin.reduce((s, b) => s + Number(b.stok), 0));
  setText("statTotalRekom", katalogAdmin.filter((b) => b.rekom).length);
  setText("statStokMenipis", katalogAdmin.filter((b) => b.stok <= 5).length);
  renderDropdownGenre(); renderTabelBuku(); renderManajemenRekomendasi(); renderManajemenGenre();
}

// Mengisi pilihan genre pada dropdown filter tabel & modal tambah buku
function renderDropdownGenre() {
  const fSel = $("filterGenre"), mSel = $("prevSelectGenre");
  if (fSel) fSel.innerHTML = `<option value="">Semua Genre</option>` + daftarGenre.map((g) => `<option value="${g}" ${g === fSel.value ? "selected" : ""}>${g}</option>`).join("");
  if (mSel) mSel.innerHTML = daftarGenre.map((g) => `<option value="${g}">${g}</option>`).join("");
}

// Merender baris tabel katalog buku sesuai pencarian, filter genre, dan status stok
function renderTabelBuku() {
  const tbody = $("tbodyDaftarBuku"); if (!tbody) return;
  const q = ($("filterCariBuku")?.value || "").toLowerCase(), gen = $("filterGenre")?.value || "", st = $("filterStatusStok")?.value || "";

  tbody.innerHTML = katalogAdmin.map((b, idx) => {
    if (![b.judul, b.penulis, b.isbn].some((v) => v.toLowerCase().includes(q))) return "";
    if ((gen && b.genre !== gen) || (st && (st === "menipis" ? b.stok > 5 : b.stok <= 5))) return "";
    const badge = b.stok <= 5 ? `<span class="badge rounded-pill bg-danger-subtle text-danger">Menipis</span>` : `<span class="badge rounded-pill bg-success-subtle text-success">Tersedia</span>`;
    const cover = b.cover ? `<img src="${b.cover}" class="book-mini-cover" alt="${b.judul}">` : `<div class="book-mini-cover d-flex align-items-center justify-content-center text-muted"><i class="bi bi-book"></i></div>`;
    return `
      <tr>
        <td><div class="d-flex align-items-center gap-3">${cover}<div><div class="fw-bold small" style="color:#1E140C;">${b.judul}</div><div class="text-muted" style="font-size:12px;">${b.penulis}</div><div class="text-muted" style="font-size:11px;">ISBN ${b.isbn} • ${b.rak}</div></div></div></td>
        <td><span class="badge rounded-pill px-3 py-2" style="background:#F5EFE8;color:#6B4423;">${b.genre}</span></td>
        <td><div class="d-flex align-items-center gap-2"><div class="btn-group btn-group-sm border rounded-pill bg-light"><button type="button" class="btn btn-sm border-0" onclick="ubahStok(${idx},-1)">-</button><span class="px-2 py-1 fw-bold small">${b.stok}</span><button type="button" class="btn btn-sm border-0" onclick="ubahStok(${idx},1)">+</button></div>${badge}</div></td>
        <td><div class="form-check form-switch"><input class="form-check-input" type="checkbox" ${b.rekom ? "checked" : ""} onchange="toggleRekom(${idx})"></div></td>
        <td class="text-end"><button class="btn btn-sm btn-outline-danger rounded-3" onclick="hapusBuku(${idx})"><i class="bi bi-trash"></i></button></td>
      </tr>`;
  }).join("");
}

// Menampilkan daftar buku yang switch rekomendasinya aktif (sinkron ke halaman Rekomendasi user)
function renderManajemenRekomendasi() {
  const cont = $("listRekomendasiContainer"); if (!cont) return;
  const rekom = katalogAdmin.map((b, idx) => ({ ...b, idx })).filter((b) => b.rekom);
  setText("badgeJumlahRekom", `${rekom.length} Aktif`);
  cont.innerHTML = rekom.length ? rekom.map((b, i) => `
    <div class="d-flex align-items-center justify-content-between p-2 px-3 rounded-3" style="background:#FAF7F2;">
      <div class="d-flex align-items-center gap-3"><span class="badge rounded-circle text-white d-flex align-items-center justify-content-center" style="width:26px;height:26px;background:#6B4423;">${i + 1}</span><div><div class="fw-bold small" style="color:#1E140C;">${b.judul}</div><small class="text-muted">${b.penulis} • ${b.genre}</small></div></div>
      <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill px-3" style="font-size:11px;" onclick="toggleRekom(${b.idx})">Hapus dari Rekomendasi</button>
    </div>`).join("") : `<div class="text-muted small py-3 text-center">Belum ada buku rekomendasi aktif.</div>`;
}

// Merender pill daftar genre beserta jumlah buku di tiap genre
function renderManajemenGenre() {
  const cont = $("listGenreContainer"); if (!cont) return;
  cont.innerHTML = daftarGenre.map((g, i) => {
    const jml = katalogAdmin.filter((b) => b.genre.toLowerCase() === g.toLowerCase()).length;
    return `<div class="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-pill border bg-light small"><span class="fw-semibold" style="color:#1E140C;">${g}</span><span class="badge rounded-pill" style="background:#F5EFE8;color:#6B4423;">${jml}</span><button type="button" class="btn-close" style="font-size:9px;" onclick="hapusGenre(${i})"></button></div>`;
  }).join("");
}

// Aksi CRUD katalog: tambah/hapus genre, ubah stok (+/-), toggle rekomendasi, hapus buku & ekspor CSV
function tambahGenreBaru(e) {
  e.preventDefault();
  const inp = $("inputGenreBaru"), nama = inp.value.trim();
  if (!nama || daftarGenre.some((g) => g.toLowerCase() === nama.toLowerCase())) return alert("Genre kosong atau sudah ada!");
  daftarGenre.push(nama); inp.value = ""; simpanDanRenderSemua();
}
const hapusGenre = (i) => { if (confirm(`Hapus genre "${daftarGenre[i]}"?`)) { daftarGenre.splice(i, 1); simpanDanRenderSemua(); } };
const ubahStok = (i, d) => { katalogAdmin[i].stok = Math.max(0, Number(katalogAdmin[i].stok) + d); simpanDanRenderSemua(); };
const toggleRekom = (i) => { katalogAdmin[i].rekom = !katalogAdmin[i].rekom; simpanDanRenderSemua(); };
const hapusBuku = (i) => { if (confirm(`Hapus buku "${katalogAdmin[i].judul}"?`)) { katalogAdmin.splice(i, 1); simpanDanRenderSemua(); } };
const eksporKatalogCSV = () => unduhCSV("Katalog_Perpus_Kece.csv", "Judul,Penulis,ISBN,Rak,Genre,Stok,Rekomendasi", katalogAdmin.map((b) => `"${b.judul}","${b.penulis}","${b.isbn}","${b.rak}","${b.genre}",${b.stok},${b.rekom ? "Ya" : "Tidak"}`));

function bukaModalOpenLibrary() {
  bukuHasilFetchOL = null; $("inputUrlOL").value = ""; $("pesanStatusOL").innerHTML = "";
  toggleShow("previewBoxOL", false); $("btnSimpanBukuOL").disabled = true; modalOLInstance?.show();
}

// Menarik metadata buku dalam format JSON dari Open Library API lewat URL yang ditempel Admin
async function tarikDataOpenLibrary() {
  // Mengambil tipe (works/books) dan kode ID buku (misal: OL15626917W) dari URL menggunakan Regex
  const match = $("inputUrlOL").value.trim().match(/openlibrary\.org\/(works|books)\/(OL[0-9A-Z]+)/i);
  const stEl = $("pesanStatusOL"), btn = $("btnTarikData");
  if (!match) { stEl.innerHTML = `<span class="text-danger">URL Open Library tidak valid.</span>`; return toggleShow("previewBoxOL", false); }

  btn.disabled = true; btn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Menarik...`;
  try {
    // Request endpoint .json buku dari server Open Library
    const res = await fetch(`https://openlibrary.org/${match[1].toLowerCase()}/${match[2].toUpperCase()}.json`);
    if (!res.ok) throw new Error();
    const data = await res.json();

    // Request terpisah ke endpoint author untuk mengambil nama asli penulis
    let penulis = "Penulis Tidak Diketahui";
    const authKey = data.authors?.[0]?.author?.key || data.authors?.[0]?.key;
    if (authKey) { const rA = await fetch(`https://openlibrary.org${authKey}.json`); if (rA.ok) penulis = (await rA.json()).name || penulis; }

    let sinopsis = typeof data.description === "string" ? data.description : (data.description?.value || "Deskripsi dari Open Library.");
    if (sinopsis.length > 180) sinopsis = sinopsis.slice(0, 177) + "...";

    const isbn = data.isbn_13?.[0] || data.isbn_10?.[0] || `OL-${match[2].toUpperCase()}`;
    const coverId = data.covers?.find((c) => c > 0);
    const cover = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : "https://placehold.co/110x160/EFEAE4/6B4423?text=No+Cover";

    // Menyimpan hasil fetch sementara ke variabel global & menampilkannya di kotak preview modal
    bukuHasilFetchOL = { judul: data.title || "Tanpa Judul", penulis, isbn, cover };
    setText("prevOlId", `ID: ${match[2].toUpperCase()}`); $("prevCover").src = cover;
    setText("prevJudul", bukuHasilFetchOL.judul); setText("prevPenulis", `oleh ${penulis}`);
    setText("prevSinopsis", sinopsis); setText("prevIsbn", `ISBN: ${isbn}`);
    setText("prevPenerbit", `${data.first_publish_date || "Katalog OL"} • ${data.publishers?.[0] || "Open Library"}`);
    setText("prevHalaman", data.number_of_pages ? `${data.number_of_pages} Halaman` : "Edisi Standar");

    stEl.innerHTML = ""; toggleShow("previewBoxOL", true); $("btnSimpanBukuOL").disabled = false;
  } catch { stEl.innerHTML = `<span class="text-danger">Gagal menarik data dari Open Library.</span>`; toggleShow("previewBoxOL", false); }
  finally { btn.disabled = false; btn.innerHTML = `<i class="bi bi-arrow-repeat me-1"></i> Tarik Data`; }
}

// Menggabungkan hasil fetch API dengan input rak, stok & genre dari Admin lalu menyimpannya ke katalog
function simpanBukuDariOL() {
  if (!bukuHasilFetchOL) return;
  katalogAdmin.unshift({
    ...bukuHasilFetchOL, genre: $("prevSelectGenre").value || "Umum",
    rak: $("prevInputRak").value.trim() || "Rak A-01", stok: parseInt($("prevInputStok").value, 10) || 1, rekom: $("prevCheckRekom").checked
  });
  modalOLInstance?.hide(); simpanDanRenderSemua();
}

// =========================================================================
// BAGIAN 4: MODUL MANAJEMEN PENGGUNA & MODERASI BAN (Usermanage.html)
// =========================================================================

// Menyinkronkan user yang login di sisi pembaca (perpusUser) & daftar pinjamannya ke database Admin
function sinkronkanUserLoginKeDaftar() {
  const user = localStorage.getItem("perpusUser"); if (!user) return;
  const pinjam = getStorage("daftarPinjaman", []), riwayat = getStorage("riwayatPinjaman", []);
  const info = pinjam.length ? `${pinjam.length} Buku Dipinjam (${pinjam[0].judul})` : "Tidak meminjam";
  const idx = daftarAnggotaAdmin.findIndex((u) => [u.email, u.nama].some((v) => v.toLowerCase() === user.toLowerCase()));

  if (idx !== -1) {
    if (daftarAnggotaAdmin[idx].status !== "Banned") daftarAnggotaAdmin[idx].status = "Online";
    Object.assign(daftarAnggotaAdmin[idx], { pinjamanText: info, bukuDipinjam: pinjam, riwayatBuku: riwayat, tglGabung: daftarAnggotaAdmin[idx].tglGabung || tglHariIni() });
  } else {
    daftarAnggotaAdmin.unshift({ nama: user.split("@")[0], email: user, peran: user.endsWith(".ac.id") ? "Mahasiswa" : "Umum", status: "Online", tglGabung: tglHariIni(), pinjamanText: info, bukuDipinjam: pinjam, riwayatBuku: riwayat });
  }
}

// Menyimpan daftar anggota & memperbarui angka statistik status (Online, Aktif, Baru, Dibanned)
function simpanDanRenderPengguna() {
  setStorage("daftarAnggotaPerpus", daftarAnggotaAdmin);
  const cnt = (fn) => daftarAnggotaAdmin.filter(fn).length;
  const online = cnt((u) => u.status === "Online"), baru = cnt((u) => u.status === "Baru"), banned = cnt((u) => u.status === "Banned");
  setText("statUserOnline", online); setText("statUserAktif", cnt((u) => u.status === "Aktif" || u.status === "Online"));
  setText("statUserBaru", baru); setText("statUserTerlambat", banned);
  setText("tabCountSemua", daftarAnggotaAdmin.length); setText("tabCountOnline", online); setText("tabCountBaru", baru); setText("tabCountBanned", banned);
  renderTabelPengguna();
}

function setFilterStatusUser(key, btn) {
  filterStatusUserAktif = key;
  document.querySelectorAll("#filterTabStatusUser button").forEach((b) => { b.style.cssText = ""; b.classList.add("btn-light"); });
  btn.classList.remove("btn-light"); btn.style.cssText = "background:#6B4423;color:#FFF;"; renderTabelPengguna();
}

// Merender tabel anggota sesuai tab status, peran, dan kata kunci pencarian
function renderTabelPengguna() {
  const tbody = $("tbodyDaftarPengguna"); if (!tbody) return;
  const q = ($("filterCariUser")?.value || "").toLowerCase(), peran = $("filterPeranUser")?.value || "";
  const badges = { Online: `background:#DCFCE7;color:#15803D;">● Online`, Banned: `background:#FEE2E2;color:#DC2626;">● Dibanned`, Baru: `background:#FDF3E7;color:#B45309;">Baru` };

  tbody.innerHTML = daftarAnggotaAdmin.map((u, idx) => {
    if (![u.nama, u.email].some((v) => v.toLowerCase().includes(q)) || (peran && u.peran !== peran)) return "";
    if (filterStatusUserAktif !== "semua" && u.status.toLowerCase() !== filterStatusUserAktif) return "";
    const badge = badges[u.status] ? `<span class="badge rounded-pill px-3 py-1" style="${badges[u.status]}</span>` : `<span class="badge rounded-pill bg-light text-secondary border px-3 py-1">Aktif</span>`;
    return `
      <tr>
        <td><div class="d-flex align-items-center gap-3"><div class="rounded-circle d-flex align-items-center justify-content-center fw-bold small" style="width:40px;height:40px;background:#F5EFE8;color:#6B4423;flex-shrink:0;">${inisialNama(u.nama)}</div><div><div class="fw-bold small" style="color:#1E140C;">${u.nama}</div><div class="text-muted" style="font-size:12px;">${u.email}</div></div></div></td>
        <td class="small">${u.peran}</td><td>${badge}</td>
        <td class="small ${u.pinjamanText === 'Tidak meminjam' ? 'text-muted' : 'text-dark fw-semibold'}">${u.pinjamanText}</td>
        <td class="text-end"><button class="btn btn-sm btn-light border rounded-pill px-3 fw-semibold" onclick="bukaDetailAnggota(${idx})">Detail</button></td>
      </tr>`;
  }).join("");
}

// Membuka halaman detail anggota: memantau pinjaman, riwayat, serta aksi Ban / Hapus akun
function bukaDetailAnggota(idx) {
  const u = daftarAnggotaAdmin[idx]; if (!u) return;
  toggleShow("userListSection", false); toggleShow("detailAnggotaSection", true);
  setText("detInisial", inisialNama(u.nama)); setText("detNama", u.nama); setText("detPeran", u.peran);
  setText("detEmail", u.email); setText("detTglGabung", u.tglGabung || tglHariIni());

  const ban = u.status === "Banned";
  $("detBadgeStatus").innerHTML = ban ? `<span class="badge rounded-pill bg-danger-subtle text-danger">● Dibanned</span>` : `<span class="badge rounded-pill bg-success-subtle text-success">● ${u.status}</span>`;
  toggleShow("bannerBanned", ban);

  // Tombol Ban/Buka Ban: status "Banned" otomatis memblokir user saat membuka halaman pembaca
  const btnBan = $("btnToggleBanAnggota");
  btnBan.className = `btn ${ban ? "btn-success" : "btn-danger"} rounded-3 px-3 py-2 small fw-semibold`;
  btnBan.innerHTML = ban ? `<i class="bi bi-check-circle me-1"></i> Buka Ban Anggota` : `<i class="bi bi-slash-circle me-1"></i> Ban Anggota`;
  btnBan.onclick = () => { if (!ban && !confirm(`Yakin ingin mem-ban "${u.nama}"?`)) return; daftarAnggotaAdmin[idx].status = ban ? "Aktif" : "Banned"; simpanDanRenderPengguna(); bukaDetailAnggota(idx); };
  $("btnHapusAnggotaDet").onclick = () => { if (confirm(`Hapus permanen "${u.nama}"?`)) { daftarAnggotaAdmin.splice(idx, 1); tutupDetailAnggota(); simpanDanRenderPengguna(); } };

  const pinjam = u.bukuDipinjam || [], riwayat = u.riwayatBuku || [];
  setText("detJumlahPinjamAktif", `${pinjam.length} Buku`);
  $("detListPinjamAktif").innerHTML = pinjam.length ? pinjam.map((b) => `<div class="p-3 rounded-3 border d-flex justify-content-between align-items-center" style="background:#FAF7F2;"><div><div class="fw-bold small">${b.judul}</div><small class="text-muted">${b.penulis} • ${b.rak || "Rak Umum"}</small></div><span class="badge bg-warning-subtle text-dark">Dipinjam</span></div>`).join("") : `<div class="text-muted small py-3 text-center">Tidak ada buku yang sedang dipinjam.</div>`;
  setText("detJumlahRiwayat", `${riwayat.length} Selesai`);
  $("detListRiwayat").innerHTML = riwayat.length ? riwayat.map((r) => `<div class="p-2 px-3 rounded-3 border d-flex justify-content-between align-items-center"><div><div class="fw-semibold small">${r.judul}</div><small class="text-muted">Dikembalikan: ${r.tglKembali}</small></div><span class="badge bg-success-subtle text-success">Selesai</span></div>`).join("") : `<div class="text-muted small py-3 text-center">Belum ada riwayat peminjaman.</div>`;
}

const tutupDetailAnggota = () => { toggleShow("detailAnggotaSection", false); toggleShow("userListSection", true); };
const bukaModalTambahAnggota = () => { document.querySelector("#modalTambahAnggota form").reset(); modalTambahUserInst?.show(); };
function simpanAnggotaBaru(e) {
  e.preventDefault();
  daftarAnggotaAdmin.unshift({ nama: $("inputNamaAnggota").value.trim(), email: $("inputEmailAnggota").value.trim(), peran: $("inputPeranAnggota").value, status: $("inputStatusAnggota").value, tglGabung: tglHariIni(), pinjamanText: "Tidak meminjam", bukuDipinjam: [], riwayatBuku: [] });
  modalTambahUserInst?.hide(); simpanDanRenderPengguna();
}
const eksporPenggunaCSV = () => unduhCSV("Daftar_Anggota_Perpus_Kece.csv", "Nama,Email,Peran,Status,Bergabung Sejak,Pinjaman", daftarAnggotaAdmin.map((u) => `"${u.nama}","${u.email}","${u.peran}","${u.status}","${u.tglGabung || '-'}","${u.pinjamanText}"`));

// =========================================================================
// BAGIAN 5: MODUL LAPORAN SIRKULASI, TEGURAN & ULASAN (PinjamanReport.html)
// =========================================================================

// Mengganti tab aktif antara 'terlambat', 'siap', dan 'selesai'
function pilihTabReport(namaTab) {
  tabReportAktif = namaTab;
  Object.entries({ terlambat: "btnTabTerlambat", siap: "btnTabSiap", selesai: "btnTabSelesai" }).forEach(([k, id]) => {
    const btn = $(id); if (!btn) return;
    btn.classList.toggle("btn-light", k !== namaTab);
    btn.style.cssText = k === namaTab ? "background:#F5EFE8;color:#462B1A;" : "";
  });
  renderTabLaporanAktif();
}
const toggleBarFilterReport = () => $("barFilterReport")?.classList.toggle("d-none");
const resetFilterReport = () => { ["inputFilterReport", "searchInput", "cariPeminjamInput"].forEach((id) => { if ($(id)) $(id).value = ""; }); renderTabLaporanAktif(); };

// Merender isi laporan secara dinamis berdasarkan tab yang dipilih
function renderTabLaporanAktif() {
  const katalog = getStorage("katalogBukuAdmin", DATA_AWAL_BUKU), pinjamAktif = getStorage("daftarPinjaman", []);
  const riwayat = getStorage("riwayatPinjaman", []), ulasan = getStorage("daftarUlasanUser", []);
  const q = (($("cariPeminjamInput")?.value || "") || ($("inputFilterReport")?.value || "")).toLowerCase();
  const totalSiap = katalog.reduce((s, b) => s + Number(b.stok), 0);

  // Perbarui angka badge pada 3 tab dan 3 kartu statistik laporan
  setText("badgeReportTerlambat", pinjamAktif.length); setText("badgeReportSiap", totalSiap.toLocaleString("id-ID")); setText("badgeReportSelesai", riwayat.length);
  setText("statReportSiap", `${totalSiap.toLocaleString("id-ID")} Buku`); setText("statReportKembali", `${riwayat.length} Buku`); setText("statReportUlasan", `${ulasan.length} Ulasan`);

  const thead = $("theadReport"), tbody = $("tbodyReport"); if (!thead || !tbody) return;
  toggleShow("wrapperTableReport", tabReportAktif !== "selesai"); toggleShow("wrapperCardsSelesaiReport", tabReportAktif === "selesai");
  toggleShow("boxSearchPeminjam", tabReportAktif === "terlambat"); toggleShow("reportCountInfo", tabReportAktif !== "terlambat");

  // Helper untuk mengubah judul, subjudul, dan ikon header kartu laporan sesuai tab aktif
  const setHeader = (pill, title, sub, bg, ico, cTitle, cSub) => {
    setText("topPillBadge", pill); setText("topPageTitle", title); setText("topPageSubtitle", sub);
    if ($("reportCardIconBox")) $("reportCardIconBox").style.cssText = bg;
    if ($("reportCardIcon")) $("reportCardIcon").className = ico;
    setText("reportCardTitle", cTitle); setText("reportCardSubtitle", cSub);
  };

  // TAB 1: Daftar buku yang stoknya tersedia dan siap dipinjam di rak
  if (tabReportAktif === "siap") {
    setHeader("SIRKULASI & KOLEKSI", "Laporan Sirkulasi & Koleksi Buku", "Pantau ketersediaan buku yang siap dipinjam di rak dan kesiapan stok fisik perpustakaan.", "background:#F5EFE8;color:#6B4423;", "bi bi-book fs-5", "Daftar Buku Siap Dipinjam", "Stok fisik saat ini yang berada di rak dan siap diambil peminjam");
    thead.innerHTML = `<tr><th>Judul Buku & Penulis</th><th>Kategori / Genre</th><th>Lokasi Rak</th><th>Stok Tersedia</th><th class="text-end">Status Koleksi</th></tr>`;
    const hasil = katalog.filter((b) => Number(b.stok) > 0 && [b.judul, b.penulis, b.rak || ""].some((v) => v.toLowerCase().includes(q)));
    setText("reportCountInfo", `${hasil.length} Koleksi Ditampilkan`);
    tbody.innerHTML = hasil.map((b) => `<tr><td><div class="fw-bold small" style="color:#1E140C;">${b.judul}</div><div class="text-muted" style="font-size:12px;">${b.penulis}</div></td><td><span class="badge rounded-pill px-3 py-2 fw-normal" style="background:#F5EFE8;color:#462B1A;">${b.genre || "Umum"}</span></td><td class="small text-muted"><i class="bi bi-geo-alt me-1"></i>${b.rak || "Rak A-01"}</td><td class="fw-bold small">${b.stok} Eksemplar</td><td class="text-end"><span class="badge rounded-pill px-3 py-1" style="background:#DCFCE7;color:#15803D;">● Tersedia di Rak</span></td></tr>`).join("");
  }
  // TAB 2: Daftar buku sedang dipinjam, hitung selisih hari jatuh tempo, kirim teguran & konfirmasi kembali
  else if (tabReportAktif === "terlambat") {
    setHeader("MONITORING SIRKULASI", "Daftar Keterlambatan & Peminjaman Aktif", "Membutuhkan tindakan teguran dan konfirmasi status sirkulasi fisik.", "background:#FEE2E2;color:#DC2626;", "bi bi-record-circle-fill fs-5", "Daftar Keterlambatan Pengembalian Buku", "Membutuhkan tindakan teguran dan konfirmasi status sirkulasi fisik.");
    thead.innerHTML = `<tr style="background:#FAF7F2;"><th>PEMINJAM</th><th>BUKU DIPINJAM</th><th>TGL PINJAM</th><th>TENGGAT</th><th>KETERLAMBATAN</th><th class="text-end">AKSI</th></tr>`;

    const uLog = localStorage.getItem("perpusUser") || "Anggota Perpus", fSt = $("filterStatusPinjam")?.value || "semua";
    const hasil = pinjamAktif.map((p, idx) => {
      const dT = new Date(p.tglTempoISO), selisih = Math.ceil((dT - new Date()) / 86400000);
      return { ...p, idx, peminjam: p.peminjam || uLog.split("@")[0], email: p.email || uLog, dT, selisih, telat: selisih < 0 ? Math.abs(selisih) : 0 };
    }).filter((x) => [x.peminjam, x.email, x.judul, x.penulis].some((v) => v.toLowerCase().includes(q)) && (fSt === "semua" || (fSt === "terlambat" && x.telat > 0) || (fSt === "aktif" && x.telat === 0)));

    tbody.innerHTML = hasil.length ? hasil.map((x) => {
      const tP = x.tglPinjam || new Date(x.dT.getTime() - 7 * 86400000).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
      const tT = x.dT.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
      const bTelat = x.telat > 0 ? `<span class="badge rounded-pill px-3 py-1 fw-semibold" style="background:#FEE2E2;color:#DC2626;"><i class="bi bi-alarm me-1"></i>${x.telat} Hari</span>` : `<span class="badge rounded-pill px-3 py-1 fw-semibold" style="background:#DCFCE7;color:#15803D;">Sisa ${x.selisih} Hari</span>`;
      return `<tr><td><div class="d-flex align-items-center gap-3"><div class="rounded-circle d-flex align-items-center justify-content-center fw-bold small" style="width:40px;height:40px;background:#F5EFE8;color:#6B4423;flex-shrink:0;">${inisialNama(x.peminjam)}</div><div><div class="fw-bold small" style="color:#1E140C;">${x.peminjam}</div><div class="text-muted" style="font-size:11px;">${x.email} • ID: ${x.kode || "LIB-0982"}</div></div></div></td><td><div class="fw-bold small" style="color:#1E140C;">${x.judul}</div><div class="text-muted" style="font-size:11px;">${x.penulis} • ${x.rak || "Rak S-04"}</div></td><td class="small text-muted">${tP}</td><td class="small text-muted">${tT}</td><td>${bTelat}</td><td class="text-end"><div class="d-inline-flex gap-2"><button type="button" class="btn btn-sm text-white rounded-pill px-3 fw-semibold" style="background:#7A542E;" onclick="ingatkanPeminjamReport('${x.peminjam}','${x.email}','${x.judul}')"><i class="bi bi-envelope me-1"></i> Ingatkan</button><button type="button" class="btn btn-sm btn-light border rounded-pill px-3 fw-semibold" onclick="konfirmasiKembaliAdmin(${x.idx})"><i class="bi bi-check-circle me-1"></i> Kembali</button></div></td></tr>`;
    }).join("") : `<tr><td colspan="6" class="text-center text-muted py-4 small">Tidak ada peminjaman aktif atau keterlambatan pengembalian saat ini.</td></tr>`;
  }
  // TAB 3: Daftar buku selesai dipinjam yang digabungkan dengan ulasan teks dari pembaca
  else {
    setHeader("RIWAYAT & ULASAN", "Buku Selesai Dipinjam & Ulasan Pembaca", "Pengembalian buku terbaru lengkap dengan catatan dan ulasan murni teks tanpa rating bintang.", "background:#F5EFE8;color:#6B4423;", "bi bi-journal-check fs-5", "Buku Selesai Dipinjam & Ulasan Pembaca", "Pengembalian buku terbaru lengkap dengan catatan dan ulasan murni teks tanpa rating bintang");
    const uLog = localStorage.getItem("perpusUser") || "Anggota Perpus", nDef = uLog.split("@")[0];
    const pDef = getStorage("daftarAnggotaPerpus", []).find((u) => u.email.toLowerCase() === uLog.toLowerCase())?.peran || "Mahasiswa";

    const kartu = riwayat.map((r) => {
      const m = ulasan.find((u) => u.judul.toLowerCase() === r.judul.toLowerCase());
      return { peminjam: r.peminjam || nDef, peran: r.peran || pDef, judul: r.judul, penulis: r.penulis, tglKembali: r.tglKembali, tepatWaktu: !(r.catatan || "").toLowerCase().includes("terlambat"), ulasan: m ? m.isiUlasan : "Buku dikembalikan dalam kondisi baik dan rapi." };
    });
    ulasan.forEach((u) => { if (!kartu.some((k) => k.judul.toLowerCase() === u.judul.toLowerCase())) kartu.unshift({ peminjam: nDef, peran: pDef, judul: u.judul, penulis: u.penulis, tglKembali: u.tglDiulas || "Baru saja", tepatWaktu: true, ulasan: u.isiUlasan }); });

    const hasil = kartu.filter((k) => [k.judul, k.penulis, k.peminjam, k.ulasan].some((v) => v.toLowerCase().includes(q)));
    setText("reportCountInfo", `${hasil.length} Ulasan Terbaru`);
    $("wrapperCardsSelesaiReport").innerHTML = hasil.length ? hasil.map((x) => `
      <div class="border rounded-4 p-3 p-md-4 bg-white"><div class="row g-3 align-items-center">
        <div class="col-12 col-lg-5"><div class="d-flex align-items-center gap-2 mb-1"><span class="fw-bold" style="color:#1E140C;font-size:15px;">${x.peminjam}</span><span class="badge rounded-2 bg-light text-secondary border fw-semibold" style="font-size:11px;">${x.peran}</span></div><div class="small mb-2"><i class="bi bi-book me-1" style="color:#6B4423;"></i><span class="fw-semibold" style="color:#6B4423;">${x.judul}</span> <span class="text-muted">(${x.penulis})</span></div><div class="d-flex align-items-center gap-2 small text-muted"><span>Tgl Kembali: ${x.tglKembali}</span><span class="badge rounded-pill px-3 py-1 fw-semibold" style="background:#F5EFE8;color:#6B4423;">${x.tepatWaktu ? "Tepat Waktu" : "Terlambat"}</span></div></div>
        <div class="col-12 col-lg-7"><div class="p-3 rounded-4" style="background:#FAF6F1;"><div class="fw-bold text-uppercase mb-1 d-flex align-items-center gap-2" style="font-size:11px;color:#5C4938;letter-spacing:0.5px;"><i class="bi bi-text-left fs-6"></i> ULASAN PEMBACA</div><p class="fst-italic mb-0 small" style="color:#1E140C;line-height:1.55;">“${x.ulasan}”</p></div></div>
      </div></div>`).join("") : `<div class="text-center text-muted py-4 small">Belum ada riwayat buku selesai dipinjam atau ulasan pembaca.</div>`;
  }
}

// Mengirim notifikasi teguran ke localStorage agar muncul sebagai banner merah di dashboard user
function ingatkanPeminjamReport(nama, email, judul) {
  const list = getStorage("peringatanTeguranUser", []);
  list.unshift({ id: Date.now(), peminjam: nama, email: (email || "").toLowerCase(), judul, pesan: `Admin mengingatkan Anda untuk segera mengembalikan buku "${judul}" yang sedang dipinjam.`, waktu: new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }), dibaca: false });
  setStorage("peringatanTeguranUser", list); alert(`Teguran untuk buku "${judul}" telah dikirimkan ke dashboard ${nama}!`);
}

// Mengonfirmasi buku sudah dikembalikan: hapus dari pinjaman aktif, masuk riwayat, & tambah stok (+1)
function konfirmasiKembaliAdmin(idx) {
  const pinjam = getStorage("daftarPinjaman", []), riwayat = getStorage("riwayatPinjaman", []), kat = getStorage("katalogBukuAdmin", DATA_AWAL_BUKU);
  const buku = pinjam[idx]; if (!buku || !confirm(`Konfirmasi buku "${buku.judul}" sudah dikembalikan?`)) return;
  pinjam.splice(idx, 1); riwayat.unshift({ ...buku, tglKembali: tglHariIni(), catatan: "Dikonfirmasi Admin" });
  const kIdx = kat.findIndex((k) => k.judul.toLowerCase() === buku.judul.toLowerCase());
  if (kIdx !== -1) kat[kIdx].stok = Number(kat[kIdx].stok) + 1;
  setStorage("daftarPinjaman", pinjam); setStorage("riwayatPinjaman", riwayat); setStorage("katalogBukuAdmin", kat); renderTabLaporanAktif();
}

const eksporRekapSirkulasiCSV = () => unduhCSV("Laporan_Sirkulasi_Perpus_Kece.csv", "Judul Buku,Penulis,Genre,Lokasi Rak,Stok Tersedia,Status", getStorage("katalogBukuAdmin", DATA_AWAL_BUKU).filter((b) => Number(b.stok) > 0).map((b) => `"${b.judul}","${b.penulis}","${b.genre || 'Umum'}","${b.rak || 'Rak A-01'}",${b.stok},"Tersedia di Rak"`));
