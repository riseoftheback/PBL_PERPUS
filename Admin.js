// =========================================================================
// DATA AWAL & STATE GLOBAL
// =========================================================================
const DATA_AWAL_BUKU = [
  { judul: "Bumi Manusia", penulis: "Pramoedya Ananta Toer", isbn: "978-979-97312-3-4", rak: "Rak A-04", genre: "Sastra Klasik", stok: 14, rekom: true, cover: "https://covers.openlibrary.org/b/id/8231990-M.jpg" },
  { judul: "Atomic Habits", penulis: "James Clear", isbn: "978-602-06-3317-6", rak: "Rak B-12", genre: "Pengembangan Diri", stok: 22, rekom: true, cover: "https://covers.openlibrary.org/b/id/10521270-M.jpg" },
  { judul: "Laut Bercerita", penulis: "Leila S. Chudori", isbn: "978-602-424-694-5", rak: "Rak A-09", genre: "Fiksi Sejarah", stok: 3, rekom: true, cover: "https://covers.openlibrary.org/b/id/12625989-M.jpg" },
  { judul: "Filosofi Teras", penulis: "Henry Manampiring", isbn: "978-602-412-518-9", rak: "Rak C-03", genre: "Filsafat", stok: 18, rekom: false, cover: "https://covers.openlibrary.org/b/id/11442442-M.jpg" },
  { judul: "Laskar Pelangi", penulis: "Andrea Hirata", isbn: "978-979-3062-79-2", rak: "Rak A-02", genre: "Sastra Klasik", stok: 11, rekom: false, cover: "https://covers.openlibrary.org/b/id/8235116-M.jpg" }
];
const GENRE_AWAL = ["Sastra Klasik", "Pengembangan Diri", "Fiksi Sejarah", "Filsafat", "Teknologi", "Novel"];

const getStorage = (key, fallback) => JSON.parse(localStorage.getItem(key)) || fallback;
const setText = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
const unduhCSV = (filename, header, rows) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([header + "\n" + rows.join("\n")], { type: "text/csv;charset=utf-8;" }));
  link.download = filename;
  link.click();
};

let katalogAdmin = getStorage("katalogBukuAdmin", DATA_AWAL_BUKU);
let daftarGenre = getStorage("daftarGenreAdmin", GENRE_AWAL);
let daftarAnggotaAdmin = getStorage("daftarAnggotaPerpus", []);
let bukuHasilFetchOL = null, modalOLInstance = null, modalTambahUserInst = null;
let filterStatusUserAktif = "semua", tabReportAktif = "siap";

// =========================================================================
// INISIALISASI HALAMAN (SATU PINTU)
// =========================================================================
document.addEventListener("DOMContentLoaded", () => {
  const dataAdmin = localStorage.getItem("perpusAdmin") || localStorage.getItem("perpusUser") || "Rasya";
  setText("namaAdminCard", dataAdmin.includes("@") ? dataAdmin.split("@")[0] : dataAdmin);

  const pageId = document.body.id;
  const topSearch = document.getElementById("searchInput");

  // Halaman 1: Manajemen Buku (Admin.html)
  if (!pageId || pageId === "page-books") {
    if (topSearch) topSearch.addEventListener("input", () => { document.getElementById("filterCariBuku").value = topSearch.value; renderTabelBuku(); });
    const mOL = document.getElementById("modalOpenLibrary");
    if (mOL && typeof bootstrap !== "undefined") modalOLInstance = new bootstrap.Modal(mOL);
    simpanDanRenderSemua();
  }

  // Halaman 2: Manajemen Pengguna (Usermanage.html)
  if (pageId === "page-usermanage") {
    sinkronkanUserLoginKeDaftar();
    if (topSearch) topSearch.addEventListener("input", () => { document.getElementById("filterCariUser").value = topSearch.value; renderTabelPengguna(); });
    const mUser = document.getElementById("modalTambahAnggota");
    if (mUser && typeof bootstrap !== "undefined") modalTambahUserInst = new bootstrap.Modal(mUser);
    simpanDanRenderPengguna();
  }

  // Halaman 3: Laporan Peminjaman (PinjamanReport.html)
  if (pageId === "page-report") {
    if (topSearch) topSearch.addEventListener("input", () => { document.getElementById("inputFilterReport").value = topSearch.value; renderTabLaporanAktif(); });
    renderTabLaporanAktif();
  }
});

// =========================================================================
// 1. MODUL MANAJEMEN BUKU & KATALOG
// =========================================================================
function simpanDanRenderSemua() {
  localStorage.setItem("katalogBukuAdmin", JSON.stringify(katalogAdmin));
  localStorage.setItem("daftarGenreAdmin", JSON.stringify(daftarGenre));

  setText("statTotalJudul", katalogAdmin.length);
  setText("statTotalStok", katalogAdmin.reduce((s, b) => s + Number(b.stok), 0));
  setText("statTotalRekom", katalogAdmin.filter((b) => b.rekom).length);
  setText("statStokMenipis", katalogAdmin.filter((b) => b.stok <= 5).length);

  renderDropdownGenre();
  renderTabelBuku();
  renderManajemenRekomendasi();
  renderManajemenGenre();
}

function renderDropdownGenre() {
  const fSel = document.getElementById("filterGenre"), mSel = document.getElementById("prevSelectGenre");
  if (fSel) fSel.innerHTML = `<option value="">Semua Genre</option>` + daftarGenre.map((g) => `<option value="${g}" ${g === fSel.value ? "selected" : ""}>${g}</option>`).join("");
  if (mSel) mSel.innerHTML = daftarGenre.map((g) => `<option value="${g}">${g}</option>`).join("");
}

function renderTabelBuku() {
  const tbody = document.getElementById("tbodyDaftarBuku");
  if (!tbody) return;
  const q = (document.getElementById("filterCariBuku")?.value || "").toLowerCase();
  const gen = document.getElementById("filterGenre")?.value || "";
  const st = document.getElementById("filterStatusStok")?.value || "";

  tbody.innerHTML = katalogAdmin.map((b, idx) => {
    if (!(b.judul.toLowerCase().includes(q) || b.penulis.toLowerCase().includes(q) || b.isbn.toLowerCase().includes(q))) return "";
    if ((gen && b.genre !== gen) || (st && (st === "menipis" ? b.stok > 5 : b.stok <= 5))) return "";

    const badge = b.stok <= 5 ? `<span class="badge rounded-pill bg-danger-subtle text-danger">Menipis</span>` : `<span class="badge rounded-pill bg-success-subtle text-success">Tersedia</span>`;
    const cover = b.cover ? `<img src="${b.cover}" class="book-mini-cover" alt="${b.judul}">` : `<div class="book-mini-cover d-flex align-items-center justify-content-center text-muted"><i class="bi bi-book"></i></div>`;

    return `
      <tr>
        <td><div class="d-flex align-items-center gap-3">${cover}<div><div class="fw-bold small" style="color:#1E140C;">${b.judul}</div><div class="text-muted" style="font-size:12px;">${b.penulis}</div><div class="text-muted" style="font-size:11px;">ISBN ${b.isbn} • ${b.rak}</div></div></div></td>
        <td><span class="badge rounded-pill px-3 py-2" style="background-color:#F5EFE8; color:#6B4423;">${b.genre}</span></td>
        <td><div class="d-flex align-items-center gap-2"><div class="btn-group btn-group-sm border rounded-pill bg-light"><button type="button" class="btn btn-sm border-0" onclick="ubahStok(${idx}, -1)">-</button><span class="px-2 py-1 fw-bold small">${b.stok}</span><button type="button" class="btn btn-sm border-0" onclick="ubahStok(${idx}, 1)">+</button></div>${badge}</div></td>
        <td><div class="form-check form-switch"><input class="form-check-input" type="checkbox" ${b.rekom ? "checked" : ""} onchange="toggleRekom(${idx})"></div></td>
        <td class="text-end"><button class="btn btn-sm btn-outline-danger rounded-3" onclick="hapusBuku(${idx})"><i class="bi bi-trash"></i></button></td>
      </tr>`;
  }).join("");
}

function renderManajemenRekomendasi() {
  const container = document.getElementById("listRekomendasiContainer");
  if (!container) return;
  const rekom = katalogAdmin.map((b, idx) => ({ ...b, idx })).filter((b) => b.rekom);
  setText("badgeJumlahRekom", `${rekom.length} Aktif`);

  container.innerHTML = rekom.length ? rekom.map((b, i) => `
    <div class="d-flex align-items-center justify-content-between p-2 px-3 rounded-3" style="background-color:#FAF7F2;">
      <div class="d-flex align-items-center gap-3"><span class="badge rounded-circle text-white d-flex align-items-center justify-content-center" style="width:26px;height:26px;background-color:#6B4423;">${i + 1}</span><div><div class="fw-bold small" style="color:#1E140C;">${b.judul}</div><small class="text-muted">${b.penulis} • ${b.genre}</small></div></div>
      <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill px-3" style="font-size:11px;" onclick="toggleRekom(${b.idx})">Hapus dari Rekomendasi</button>
    </div>`).join("") : `<div class="text-muted small py-3 text-center">Belum ada buku rekomendasi aktif.</div>`;
}

function renderManajemenGenre() {
  const container = document.getElementById("listGenreContainer");
  if (!container) return;
  container.innerHTML = daftarGenre.map((g, i) => {
    const jml = katalogAdmin.filter((b) => b.genre.toLowerCase() === g.toLowerCase()).length;
    return `<div class="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-pill border bg-light small"><span class="fw-semibold" style="color:#1E140C;">${g}</span><span class="badge rounded-pill" style="background-color:#F5EFE8; color:#6B4423;">${jml}</span><button type="button" class="btn-close" style="font-size:9px;" onclick="hapusGenre(${i})"></button></div>`;
  }).join("");
}

function tambahGenreBaru(e) {
  e.preventDefault();
  const inp = document.getElementById("inputGenreBaru"), nama = inp.value.trim();
  if (!nama || daftarGenre.some((g) => g.toLowerCase() === nama.toLowerCase())) return alert("Genre kosong atau sudah ada!");
  daftarGenre.push(nama); inp.value = ""; simpanDanRenderSemua();
}
function hapusGenre(i) { if (confirm(`Hapus genre "${daftarGenre[i]}"?`)) { daftarGenre.splice(i, 1); simpanDanRenderSemua(); } }
function ubahStok(idx, delta) { katalogAdmin[idx].stok = Math.max(0, Number(katalogAdmin[idx].stok) + delta); simpanDanRenderSemua(); }
function toggleRekom(idx) { katalogAdmin[idx].rekom = !katalogAdmin[idx].rekom; simpanDanRenderSemua(); }
function hapusBuku(idx) { if (confirm(`Hapus buku "${katalogAdmin[idx].judul}"?`)) { katalogAdmin.splice(idx, 1); simpanDanRenderSemua(); } }
function eksporKatalogCSV() { unduhCSV("Katalog_Perpus_Kece.csv", "Judul,Penulis,ISBN,Rak,Genre,Stok,Rekomendasi", katalogAdmin.map((b) => `"${b.judul}","${b.penulis}","${b.isbn}","${b.rak}","${b.genre}",${b.stok},${b.rekom ? "Ya" : "Tidak"}`)); }

function bukaModalOpenLibrary() {
  bukuHasilFetchOL = null;
  document.getElementById("inputUrlOL").value = "";
  document.getElementById("pesanStatusOL").innerHTML = "";
  document.getElementById("previewBoxOL").classList.add("d-none");
  document.getElementById("btnSimpanBukuOL").disabled = true;
  modalOLInstance?.show();
}

async function tarikDataOpenLibrary() {
  const match = document.getElementById("inputUrlOL").value.trim().match(/openlibrary\.org\/(works|books)\/(OL[0-9A-Z]+)/i);
  const statusEl = document.getElementById("pesanStatusOL"), btn = document.getElementById("btnTarikData"), box = document.getElementById("previewBoxOL");
  if (!match) { statusEl.innerHTML = `<span class="text-danger">URL Open Library tidak valid.</span>`; return box.classList.add("d-none"); }

  btn.disabled = true; btn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Menarik...`;
  try {
    const res = await fetch(`https://openlibrary.org/${match[1].toLowerCase()}/${match[2].toUpperCase()}.json`);
    if (!res.ok) throw new Error();
    const data = await res.json();

    let penulis = "Penulis Tidak Diketahui";
    const authKey = data.authors?.[0]?.author?.key || data.authors?.[0]?.key;
    if (authKey) { const rA = await fetch(`https://openlibrary.org${authKey}.json`); if (rA.ok) penulis = (await rA.json()).name || penulis; }

    let sinopsis = typeof data.description === "string" ? data.description : (data.description?.value || "Deskripsi dari Open Library.");
    if (sinopsis.length > 180) sinopsis = sinopsis.slice(0, 177) + "...";

    const isbn = data.isbn_13?.[0] || data.isbn_10?.[0] || `OL-${match[2].toUpperCase()}`;
    const coverId = data.covers?.find((c) => c > 0);
    const cover = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : "https://placehold.co/110x160/EFEAE4/6B4423?text=No+Cover";

    bukuHasilFetchOL = { judul: data.title || "Tanpa Judul", penulis, isbn, cover };
    setText("prevOlId", `ID: ${match[2].toUpperCase()}`);
    document.getElementById("prevCover").src = cover;
    setText("prevJudul", bukuHasilFetchOL.judul);
    setText("prevPenulis", `oleh ${penulis}`);
    setText("prevSinopsis", sinopsis);
    setText("prevIsbn", `ISBN: ${isbn}`);
    setText("prevPenerbit", `${data.first_publish_date || "Katalog OL"} • ${data.publishers?.[0] || "Open Library"}`);
    setText("prevHalaman", data.number_of_pages ? `${data.number_of_pages} Halaman` : "Edisi Standar");

    statusEl.innerHTML = ""; box.classList.remove("d-none");
    document.getElementById("btnSimpanBukuOL").disabled = false;
  } catch {
    statusEl.innerHTML = `<span class="text-danger">Gagal menarik data dari Open Library.</span>`; box.classList.add("d-none");
  } finally {
    btn.disabled = false; btn.innerHTML = `<i class="bi bi-arrow-repeat me-1"></i> Tarik Data`;
  }
}

function simpanBukuDariOL() {
  if (!bukuHasilFetchOL) return;
  katalogAdmin.unshift({
    ...bukuHasilFetchOL,
    genre: document.getElementById("prevSelectGenre").value || "Umum",
    rak: document.getElementById("prevInputRak").value.trim() || "Rak A-01",
    stok: parseInt(document.getElementById("prevInputStok").value, 10) || 1,
    rekom: document.getElementById("prevCheckRekom").checked
  });
  modalOLInstance?.hide(); simpanDanRenderSemua();
}

// =========================================================================
// 2. MODUL MANAJEMEN PENGGUNA (SINKRON LOGIN + DETAIL + BAN)
// =========================================================================
const tglHariIni = () => new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
const inisialNama = (n) => { const p = n.trim().split(/\s+/); return p.length >= 2 ? (p[0][0] + p[1][0]).toUpperCase() : n.slice(0, 2).toUpperCase(); };

function sinkronkanUserLoginKeDaftar() {
  const user = localStorage.getItem("perpusUser");
  if (!user) return;
  const pinjam = getStorage("daftarPinjaman", []), riwayat = getStorage("riwayatPinjaman", []);
  const infoPinjam = pinjam.length ? `${pinjam.length} Buku Dipinjam (${pinjam[0].judul})` : "Tidak meminjam";
  const idx = daftarAnggotaAdmin.findIndex((u) => u.email.toLowerCase() === user.toLowerCase() || u.nama.toLowerCase() === user.toLowerCase());

  if (idx !== -1) {
    if (daftarAnggotaAdmin[idx].status !== "Banned") daftarAnggotaAdmin[idx].status = "Online";
    Object.assign(daftarAnggotaAdmin[idx], { pinjamanText: infoPinjam, bukuDipinjam: pinjam, riwayatBuku: riwayat, tglGabung: daftarAnggotaAdmin[idx].tglGabung || tglHariIni() });
  } else {
    daftarAnggotaAdmin.unshift({
      nama: user.includes("@") ? user.split("@")[0] : user, email: user, peran: user.endsWith(".ac.id") ? "Mahasiswa" : "Umum",
      status: "Online", tglGabung: tglHariIni(), pinjamanText: infoPinjam, bukuDipinjam: pinjam, riwayatBuku: riwayat
    });
  }
}

function simpanDanRenderPengguna() {
  localStorage.setItem("daftarAnggotaPerpus", JSON.stringify(daftarAnggotaAdmin));
  const online = daftarAnggotaAdmin.filter((u) => u.status === "Online").length;
  const aktif = daftarAnggotaAdmin.filter((u) => u.status === "Aktif" || u.status === "Online").length;
  const baru = daftarAnggotaAdmin.filter((u) => u.status === "Baru").length;
  const banned = daftarAnggotaAdmin.filter((u) => u.status === "Banned").length;

  setText("statUserOnline", online); setText("statUserAktif", aktif); setText("statUserBaru", baru); setText("statUserTerlambat", banned);
  setText("tabCountSemua", daftarAnggotaAdmin.length); setText("tabCountOnline", online); setText("tabCountBaru", baru); setText("tabCountBanned", banned);
  renderTabelPengguna();
}

function setFilterStatusUser(key, btn) {
  filterStatusUserAktif = key;
  document.querySelectorAll("#filterTabStatusUser button").forEach((b) => { b.style.cssText = ""; b.classList.add("btn-light"); });
  btn.classList.remove("btn-light"); btn.style.cssText = "background-color:#6B4423; color:#FFF;";
  renderTabelPengguna();
}

function renderTabelPengguna() {
  const tbody = document.getElementById("tbodyDaftarPengguna");
  if (!tbody) return;
  const q = (document.getElementById("filterCariUser")?.value || "").toLowerCase();
  const peran = document.getElementById("filterPeranUser")?.value || "";

  tbody.innerHTML = daftarAnggotaAdmin.map((u, idx) => {
    if (!(u.nama.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) || (peran && u.peran !== peran)) return "";
    if (filterStatusUserAktif !== "semua" && u.status.toLowerCase() !== filterStatusUserAktif) return "";

    const badgeMap = {
      Online: `<span class="badge rounded-pill px-3 py-1" style="background-color:#DCFCE7; color:#15803D;">● Online</span>`,
      Banned: `<span class="badge rounded-pill px-3 py-1" style="background-color:#FEE2E2; color:#DC2626;">● Dibanned</span>`,
      Baru: `<span class="badge rounded-pill px-3 py-1" style="background-color:#FDF3E7; color:#B45309;">Baru</span>`
    };
    const badge = badgeMap[u.status] || `<span class="badge rounded-pill bg-light text-secondary border px-3 py-1">Aktif</span>`;

    return `
      <tr>
        <td><div class="d-flex align-items-center gap-3"><div class="rounded-circle d-flex align-items-center justify-content-center fw-bold small" style="width:40px;height:40px;background-color:#F5EFE8;color:#6B4423;flex-shrink:0;">${inisialNama(u.nama)}</div><div><div class="fw-bold small" style="color:#1E140C;">${u.nama}</div><div class="text-muted" style="font-size:12px;">${u.email}</div></div></div></td>
        <td class="small">${u.peran}</td>
        <td>${badge}</td>
        <td class="small ${u.pinjamanText === 'Tidak meminjam' ? 'text-muted' : 'text-dark fw-semibold'}">${u.pinjamanText}</td>
        <td class="text-end"><button class="btn btn-sm btn-light border rounded-pill px-3 fw-semibold" onclick="bukaDetailAnggota(${idx})">Detail</button></td>
      </tr>`;
  }).join("");
}

function bukaDetailAnggota(idx) {
  const u = daftarAnggotaAdmin[idx];
  if (!u) return;
  document.getElementById("userListSection").classList.add("d-none");
  document.getElementById("detailAnggotaSection").classList.remove("d-none");

  setText("detInisial", inisialNama(u.nama)); setText("detNama", u.nama); setText("detPeran", u.peran);
  setText("detEmail", u.email); setText("detTglGabung", u.tglGabung || tglHariIni());

  const isBanned = u.status === "Banned";
  document.getElementById("detBadgeStatus").innerHTML = isBanned ? `<span class="badge rounded-pill bg-danger-subtle text-danger">● Dibanned</span>` : `<span class="badge rounded-pill bg-success-subtle text-success">● ${u.status}</span>`;
  document.getElementById("bannerBanned").classList.toggle("d-none", !isBanned);

  const btnBan = document.getElementById("btnToggleBanAnggota");
  btnBan.className = `btn ${isBanned ? "btn-success" : "btn-danger"} rounded-3 px-3 py-2 small fw-semibold`;
  btnBan.innerHTML = isBanned ? `<i class="bi bi-check-circle me-1"></i> Buka Ban Anggota` : `<i class="bi bi-slash-circle me-1"></i> Ban Anggota`;
  btnBan.onclick = () => {
    if (!isBanned && !confirm(`Yakin ingin mem-ban "${u.nama}"?`)) return;
    daftarAnggotaAdmin[idx].status = isBanned ? "Aktif" : "Banned";
    simpanDanRenderPengguna(); bukaDetailAnggota(idx);
  };

  document.getElementById("btnHapusAnggotaDet").onclick = () => {
    if (!confirm(`Hapus permanen "${u.nama}"?`)) return;
    daftarAnggotaAdmin.splice(idx, 1); tutupDetailAnggota(); simpanDanRenderPengguna();
  };

  const pinjam = u.bukuDipinjam || [], riwayat = u.riwayatBuku || [];
  setText("detJumlahPinjamAktif", `${pinjam.length} Buku`);
  document.getElementById("detListPinjamAktif").innerHTML = pinjam.length
    ? pinjam.map((b) => `<div class="p-3 rounded-3 border d-flex justify-content-between align-items-center" style="background-color:#FAF7F2;"><div><div class="fw-bold small">${b.judul}</div><small class="text-muted">${b.penulis} • ${b.rak || "Rak Umum"}</small></div><span class="badge bg-warning-subtle text-dark">Dipinjam</span></div>`).join("")
    : `<div class="text-muted small py-3 text-center">Tidak ada buku yang sedang dipinjam.</div>`;

  setText("detJumlahRiwayat", `${riwayat.length} Selesai`);
  document.getElementById("detListRiwayat").innerHTML = riwayat.length
    ? riwayat.map((r) => `<div class="p-2 px-3 rounded-3 border d-flex justify-content-between align-items-center"><div><div class="fw-semibold small">${r.judul}</div><small class="text-muted">Dikembalikan: ${r.tglKembali}</small></div><span class="badge bg-success-subtle text-success">Selesai</span></div>`).join("")
    : `<div class="text-muted small py-3 text-center">Belum ada riwayat peminjaman.</div>`;
}

function tutupDetailAnggota() { document.getElementById("detailAnggotaSection").classList.add("d-none"); document.getElementById("userListSection").classList.remove("d-none"); }
function bukaModalTambahAnggota() { document.querySelector("#modalTambahAnggota form").reset(); modalTambahUserInst?.show(); }
function simpanAnggotaBaru(e) {
  e.preventDefault();
  daftarAnggotaAdmin.unshift({
    nama: document.getElementById("inputNamaAnggota").value.trim(), email: document.getElementById("inputEmailAnggota").value.trim(),
    peran: document.getElementById("inputPeranAnggota").value, status: document.getElementById("inputStatusAnggota").value,
    tglGabung: tglHariIni(), pinjamanText: "Tidak meminjam", bukuDipinjam: [], riwayatBuku: []
  });
  modalTambahUserInst?.hide(); simpanDanRenderPengguna();
}
function eksporPenggunaCSV() { unduhCSV("Daftar_Anggota_Perpus_Kece.csv", "Nama,Email,Peran,Status,Bergabung Sejak,Pinjaman", daftarAnggotaAdmin.map((u) => `"${u.nama}","${u.email}","${u.peran}","${u.status}","${u.tglGabung || '-'}","${u.pinjamanText}"`)); }

// =========================================================================
// 3. MODUL LAPORAN PEMINJAMAN, KETERLAMBATAN & ULASAN PEMBACA
// =========================================================================
function pilihTabReport(namaTab) {
  tabReportAktif = namaTab;
  const mapBtn = { terlambat: "btnTabTerlambat", siap: "btnTabSiap", selesai: "btnTabSelesai" };
  Object.entries(mapBtn).forEach(([key, id]) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    const aktif = key === namaTab;
    btn.classList.toggle("btn-light", !aktif);
    btn.style.cssText = aktif ? "background-color:#F5EFE8; color:#462B1A;" : "";
  });
  renderTabLaporanAktif();
}

function toggleBarFilterReport() { document.getElementById("barFilterReport")?.classList.toggle("d-none"); }
function resetFilterReport() {
  ["inputFilterReport", "searchInput", "cariPeminjamInput"].forEach((id) => { const el = document.getElementById(id); if (el) el.value = ""; });
  renderTabLaporanAktif();
}

function renderTabLaporanAktif() {
  const katalog = getStorage("katalogBukuAdmin", DATA_AWAL_BUKU);
  const pinjamanAktif = getStorage("daftarPinjaman", []);
  const riwayatSelesai = getStorage("riwayatPinjaman", []);
  const ulasanUser = getStorage("daftarUlasanUser", []);
  const q = ((document.getElementById("cariPeminjamInput")?.value || "") || (document.getElementById("inputFilterReport")?.value || "")).toLowerCase();

  const totalSiap = katalog.reduce((s, b) => s + Number(b.stok), 0);
  setText("badgeReportTerlambat", pinjamanAktif.length);
  setText("badgeReportSiap", totalSiap.toLocaleString("id-ID"));
  setText("badgeReportSelesai", riwayatSelesai.length);
  setText("statReportSiap", `${totalSiap.toLocaleString("id-ID")} Buku`);
  setText("statReportKembali", `${riwayatSelesai.length} Buku`);
  setText("statReportUlasan", `${ulasanUser.length} Ulasan`);

  const wrapTable = document.getElementById("wrapperTableReport"), wrapCards = document.getElementById("wrapperCardsSelesaiReport");
  const thead = document.getElementById("theadReport"), tbody = document.getElementById("tbodyReport");
  const iconBox = document.getElementById("reportCardIconBox"), icon = document.getElementById("reportCardIcon");
  const boxSearchPeminjam = document.getElementById("boxSearchPeminjam"), countInfo = document.getElementById("reportCountInfo");
  if (!thead || !tbody) return;

  wrapTable?.classList.toggle("d-none", tabReportAktif === "selesai");
  wrapCards?.classList.toggle("d-none", tabReportAktif !== "selesai");
  boxSearchPeminjam?.classList.toggle("d-none", tabReportAktif !== "terlambat");
  countInfo?.classList.toggle("d-none", tabReportAktif === "terlambat");

  // TAB 1: BUKU SIAP DIPINJAM
  if (tabReportAktif === "siap") {
    setText("topPillBadge", "SIRKULASI & KOLEKSI");
    setText("topPageTitle", "Laporan Sirkulasi & Koleksi Buku");
    setText("topPageSubtitle", "Pantau ketersediaan buku yang siap dipinjam di rak dan kesiapan stok fisik perpustakaan.");
    if (iconBox) iconBox.style.cssText = "background-color:#F5EFE8; color:#6B4423;";
    icon.className = "bi bi-book fs-5";
    setText("reportCardTitle", "Daftar Buku Siap Dipinjam");
    setText("reportCardSubtitle", "Stok fisik saat ini yang berada di rak dan siap diambil peminjam");

    thead.innerHTML = `<tr><th>Judul Buku & Penulis</th><th>Kategori / Genre</th><th>Lokasi Rak</th><th>Stok Tersedia</th><th class="text-end">Status Koleksi</th></tr>`;
    const hasil = katalog.filter((b) => Number(b.stok) > 0 && [b.judul, b.penulis, b.rak || ""].some((v) => v.toLowerCase().includes(q)));
    setText("reportCountInfo", `${hasil.length} Koleksi Ditampilkan`);

    tbody.innerHTML = hasil.map((b) => `
      <tr>
        <td><div class="fw-bold small" style="color:#1E140C;">${b.judul}</div><div class="text-muted" style="font-size:12px;">${b.penulis}</div></td>
        <td><span class="badge rounded-pill px-3 py-2 fw-normal" style="background-color:#F5EFE8; color:#462B1A;">${b.genre || "Umum"}</span></td>
        <td class="small text-muted"><i class="bi bi-geo-alt me-1"></i>${b.rak || "Rak A-01"}</td>
        <td class="fw-bold small">${b.stok} Eksemplar</td>
        <td class="text-end"><span class="badge rounded-pill px-3 py-1" style="background-color:#DCFCE7; color:#15803D;">● Tersedia di Rak</span></td>
      </tr>`).join("");
  }

  // TAB 2: PINJAMAN AKTIF & KETERLAMBATAN (TANPA KOLOM DENDA + KIRIM TEGURAN KE USER)
  else if (tabReportAktif === "terlambat") {
    setText("topPillBadge", "MONITORING SIRKULASI");
    setText("topPageTitle", "Daftar Keterlambatan & Peminjaman Aktif");
    setText("topPageSubtitle", "Membutuhkan tindakan teguran dan konfirmasi status sirkulasi fisik.");
    if (iconBox) iconBox.style.cssText = "background-color:#FEE2E2; color:#DC2626;";
    icon.className = "bi bi-record-circle-fill fs-5";
    setText("reportCardTitle", "Daftar Keterlambatan Pengembalian Buku");
    setText("reportCardSubtitle", "Membutuhkan tindakan teguran dan konfirmasi status sirkulasi fisik.");

    thead.innerHTML = `<tr style="background-color:#FAF7F2;"><th>PEMINJAM</th><th>BUKU DIPINJAM</th><th>TGL PINJAM</th><th>TENGGAT</th><th>KETERLAMBATAN</th><th class="text-end">AKSI</th></tr>`;

    const userLogin = localStorage.getItem("perpusUser") || "Anggota Perpus";
    const namaDef = userLogin.includes("@") ? userLogin.split("@")[0] : userLogin;
    const filterSt = document.getElementById("filterStatusPinjam")?.value || "semua";

    const hasil = pinjamanAktif.map((p, idx) => {
      const dTempo = new Date(p.tglTempoISO);
      const selisihHari = Math.ceil((dTempo - new Date()) / 86400000);
      const telatHari = selisihHari < 0 ? Math.abs(selisihHari) : 0;
      return { ...p, idx, peminjam: p.peminjam || namaDef, email: p.email || userLogin, dTempo, selisihHari, telatHari };
    }).filter((item) => {
      const cocokQ = [item.peminjam, item.email, item.judul, item.penulis].some((v) => v.toLowerCase().includes(q));
      const cocokSt = filterSt === "semua" || (filterSt === "terlambat" && item.telatHari > 0) || (filterSt === "aktif" && item.telatHari === 0);
      return cocokQ && cocokSt;
    });

    tbody.innerHTML = hasil.length ? hasil.map((item) => {
      const tglPinjamStr = item.tglPinjam || new Date(item.dTempo.getTime() - 7 * 86400000).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
      const tenggatStr = item.dTempo.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

      const badgeTelat = item.telatHari > 0
        ? `<span class="badge rounded-pill px-3 py-1 fw-semibold" style="background-color:#FEE2E2; color:#DC2626;"><i class="bi bi-alarm me-1"></i>${item.telatHari} Hari</span>`
        : `<span class="badge rounded-pill px-3 py-1 fw-semibold" style="background-color:#DCFCE7; color:#15803D;">Sisa ${item.selisihHari} Hari</span>`;

      return `
        <tr>
          <td>
            <div class="d-flex align-items-center gap-3">
              <div class="rounded-circle d-flex align-items-center justify-content-center fw-bold small" style="width:40px;height:40px;background-color:#F5EFE8;color:#6B4423;flex-shrink:0;">${inisialNama(item.peminjam)}</div>
              <div>
                <div class="fw-bold small" style="color:#1E140C;">${item.peminjam}</div>
                <div class="text-muted" style="font-size:11px;">${item.email} • ID: ${item.kode || "LIB-0982"}</div>
              </div>
            </div>
          </td>
          <td>
            <div class="fw-bold small" style="color:#1E140C;">${item.judul}</div>
            <div class="text-muted" style="font-size:11px;">${item.penulis} • ${item.rak || "Rak S-04"}</div>
          </td>
          <td class="small text-muted">${tglPinjamStr}</td>
          <td class="small text-muted">${tenggatStr}</td>
          <td>${badgeTelat}</td>
          <td class="text-end">
            <div class="d-inline-flex gap-2">
              <button type="button" class="btn btn-sm text-white rounded-pill px-3 fw-semibold" style="background-color:#7A542E;" onclick="ingatkanPeminjamReport('${item.peminjam}', '${item.email}', '${item.judul}')">
                <i class="bi bi-envelope me-1"></i> Ingatkan
              </button>
              <button type="button" class="btn btn-sm btn-light border rounded-pill px-3 fw-semibold" onclick="konfirmasiKembaliAdmin(${item.idx})">
                <i class="bi bi-check-circle me-1"></i> Kembali
              </button>
            </div>
          </td>
        </tr>`;
    }).join("") : `<tr><td colspan="6" class="text-center text-muted py-4 small">Tidak ada peminjaman aktif atau keterlambatan pengembalian saat ini.</td></tr>`;
  }

  // TAB 3: BUKU SELESAI DIPINJAM & ULASAN PEMBACA
  else if (tabReportAktif === "selesai") {
    setText("topPillBadge", "RIWAYAT & ULASAN");
    setText("topPageTitle", "Buku Selesai Dipinjam & Ulasan Pembaca");
    setText("topPageSubtitle", "Pengembalian buku terbaru lengkap dengan catatan dan ulasan murni teks tanpa rating bintang.");
    if (iconBox) iconBox.style.cssText = "background-color:#F5EFE8; color:#6B4423;";
    icon.className = "bi bi-journal-check fs-5";
    setText("reportCardTitle", "Buku Selesai Dipinjam & Ulasan Pembaca");
    setText("reportCardSubtitle", "Pengembalian buku terbaru lengkap dengan catatan dan ulasan murni teks tanpa rating bintang");

    const user = localStorage.getItem("perpusUser") || "Anggota Perpus";
    const namaDef = user.includes("@") ? user.split("@")[0] : user;
    const peranDef = getStorage("daftarAnggotaPerpus", []).find((u) => u.email.toLowerCase() === user.toLowerCase())?.peran || "Mahasiswa";

    const kartu = riwayatSelesai.map((r) => {
      const uMatch = ulasanUser.find((u) => u.judul.toLowerCase() === r.judul.toLowerCase());
      return { peminjam: r.peminjam || namaDef, peran: r.peran || peranDef, judul: r.judul, penulis: r.penulis, tglKembali: r.tglKembali, tepatWaktu: !(r.catatan || "").toLowerCase().includes("terlambat"), ulasan: uMatch ? uMatch.isiUlasan : "Buku dikembalikan dalam kondisi baik dan rapi." };
    });

    ulasanUser.forEach((u) => {
      if (!kartu.some((k) => k.judul.toLowerCase() === u.judul.toLowerCase())) {
        kartu.unshift({ peminjam: namaDef, peran: peranDef, judul: u.judul, penulis: u.penulis, tglKembali: u.tglDiulas || "Baru saja", tepatWaktu: true, ulasan: u.isiUlasan });
      }
    });

    const hasil = kartu.filter((k) => [k.judul, k.penulis, k.peminjam, k.ulasan].some((v) => v.toLowerCase().includes(q)));
    setText("reportCountInfo", `${hasil.length} Ulasan Terbaru`);

    wrapCards.innerHTML = hasil.length ? hasil.map((item) => `
      <div class="border rounded-4 p-3 p-md-4 bg-white">
        <div class="row g-3 align-items-center">
          <div class="col-12 col-lg-5">
            <div class="d-flex align-items-center gap-2 mb-1"><span class="fw-bold" style="color:#1E140C;font-size:15px;">${item.peminjam}</span><span class="badge rounded-2 bg-light text-secondary border fw-semibold" style="font-size:11px;">${item.peran}</span></div>
            <div class="small mb-2"><i class="bi bi-book me-1" style="color:#6B4423;"></i><span class="fw-semibold" style="color:#6B4423;">${item.judul}</span> <span class="text-muted">(${item.penulis})</span></div>
            <div class="d-flex align-items-center gap-2 small text-muted"><span>Tgl Kembali: ${item.tglKembali}</span><span class="badge rounded-pill px-3 py-1 fw-semibold" style="background-color:#F5EFE8; color:#6B4423;">${item.tepatWaktu ? "Tepat Waktu" : "Terlambat"}</span></div>
          </div>
          <div class="col-12 col-lg-7">
            <div class="p-3 rounded-4" style="background-color:#FAF6F1;">
              <div class="fw-bold text-uppercase mb-1 d-flex align-items-center gap-2" style="font-size:11px;color:#5C4938;letter-spacing:0.5px;"><i class="bi bi-text-left fs-6"></i> ULASAN PEMBACA</div>
              <p class="fst-italic mb-0 small" style="color:#1E140C;line-height:1.55;">“${item.ulasan}”</p>
            </div>
          </div>
        </div>
      </div>`).join("") : `<div class="text-center text-muted py-4 small">Belum ada riwayat buku selesai dipinjam atau ulasan pembaca.</div>`;
  }
}

function ingatkanPeminjamReport(nama, email, judul) {
  const daftarTeguran = getStorage("peringatanTeguranUser", []);
  daftarTeguran.unshift({
    id: Date.now(),
    peminjam: nama,
    email: (email || "").toLowerCase(),
    judul: judul,
    pesan: `Admin mengingatkan Anda untuk segera mengembalikan buku "${judul}" yang sedang dipinjam.`,
    waktu: new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }),
    dibaca: false
  });
  localStorage.setItem("peringatanTeguranUser", JSON.stringify(daftarTeguran));
  alert(`Teguran untuk buku "${judul}" telah dikirimkan ke dashboard ${nama}!`);
}

function konfirmasiKembaliAdmin(idx) {
  const pinjamanAktif = getStorage("daftarPinjaman", []);
  const riwayatSelesai = getStorage("riwayatPinjaman", []);
  const katalog = getStorage("katalogBukuAdmin", DATA_AWAL_BUKU);
  const buku = pinjamanAktif[idx];
  if (!buku || !confirm(`Konfirmasi buku "${buku.judul}" sudah dikembalikan?`)) return;

  pinjamanAktif.splice(idx, 1);
  riwayatSelesai.unshift({ ...buku, tglKembali: tglHariIni(), catatan: "Dikonfirmasi Admin" });

  const idxKat = katalog.findIndex((k) => k.judul.toLowerCase() === buku.judul.toLowerCase());
  if (idxKat !== -1) katalog[idxKat].stok = Number(katalog[idxKat].stok) + 1;

  localStorage.setItem("daftarPinjaman", JSON.stringify(pinjamanAktif));
  localStorage.setItem("riwayatPinjaman", JSON.stringify(riwayatSelesai));
  localStorage.setItem("katalogBukuAdmin", JSON.stringify(katalog));
  renderTabLaporanAktif();
}

function eksporRekapSirkulasiCSV() {
  const siap = getStorage("katalogBukuAdmin", DATA_AWAL_BUKU).filter((b) => Number(b.stok) > 0);
  unduhCSV("Laporan_Sirkulasi_Perpus_Kece.csv", "Judul Buku,Penulis,Genre,Lokasi Rak,Stok Tersedia,Status", siap.map((b) => `"${b.judul}","${b.penulis}","${b.genre || 'Umum'}","${b.rak || 'Rak A-01'}",${b.stok},"Tersedia di Rak"`));
}