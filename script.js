// =========================================================================
// HELPERS & STATE GLOBAL
// =========================================================================
const $ = (id) => document.getElementById(id);
const getStore = (k, fb) => JSON.parse(localStorage.getItem(k)) || fb;
const setStore = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const setText = (id, v) => { const el = $(id); if (el) el.innerText = v; };
const toggleShow = (id, show, disp = "block") => { const el = $(id); if (el) el.style.display = show ? disp : "none"; };
const formatTgl = (d) => d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

const ubahStokAdmin = (judul, delta) => {
  const kat = getStore("katalogBukuAdmin", []);
  const idx = kat.findIndex((b) => b.judul.toLowerCase() === judul.toLowerCase());
  if (idx !== -1) { kat[idx].stok = Math.max(0, Number(kat[idx].stok) + delta); setStore("katalogBukuAdmin", kat); }
};

const gabungUnik = (awal, listApi) => {
  const hasil = [...awal];
  (listApi || []).forEach((b) => {
    const t = (b.title || b.judul || "").toLowerCase();
    if (!hasil.some((x) => (x.judul || x.title || "").toLowerCase() === t)) hasil.push(b);
  });
  return hasil;
};

let katalogBukuList = [], bukuAktif = { home: null, rekom: null }, daftarBukuMenungguGlobal = [], tempBukuDiulas = {};

// =========================================================================
// INISIALISASI HALAMAN USER
// =========================================================================
document.addEventListener("DOMContentLoaded", () => {
  const user = localStorage.getItem("perpusUser") || "Pembaca@perpus.com";
  const nama = user.split("@")[0];

  if (getStore("daftarAnggotaPerpus", []).find((u) => [u.email, u.nama].some((v) => v.toLowerCase() === user.toLowerCase() || v.toLowerCase() === nama.toLowerCase()))?.status === "Banned") {
    alert("Akun Anda telah dibanned oleh Admin Perpustakaan.");
    localStorage.removeItem("perpusUser");
    return window.location.assign("../index.html");
  }

  document.querySelectorAll(".user-details h4").forEach((el) => (el.innerText = nama));
  tampilkanPeringatanTeguranUser();

  const searchInp = $("searchInput");
  const doSearch = () => {
    const kw = searchInp?.value.trim();
    if (kw) document.body.id === "page-home" ? cariBukuAPI(kw) : (window.location.href = `Halamanutama.html?cari=${encodeURIComponent(kw)}`);
  };
  searchInp?.addEventListener("keyup", (e) => e.key === "Enter" && doSearch());
  $("btnSearchTopbar")?.addEventListener("click", doSearch);

  const routes = {
    "page-home": () => {
      const kw = new URLSearchParams(window.location.search).get("cari");
      if (kw) { if (searchInp) searchInp.value = kw; cariBukuAPI(kw); }
      muatRakHome("https://openlibrary.org/search.json?q=popular+fiction&limit=8", "populer-awal", "populer-extra", "Populer", true);
      muatRakHome("https://openlibrary.org/search.json?q=science&limit=8", "terbaru-awal", "terbaru-extra", "Sains", false);
    },
    "page-rekomendasi": muatBukuRekomendasi,
    "page-pinjaman": renderHalamanPinjaman,
    "page-ulasan": renderHalamanUlasan
  };
  routes[document.body.id]?.();
});

// =========================================================================
// BANNER PERINGATAN TEGURAN DARI ADMIN
// =========================================================================
function tampilkanPeringatanTeguranUser() {
  const user = (localStorage.getItem("perpusUser") || "").toLowerCase();
  if (!user) return;
  const list = getStore("peringatanTeguranUser", []).filter((t) => !t.dibaca && (t.email === user || t.peminjam.toLowerCase() === user.split("@")[0]));
  $("containerBannerTeguran")?.remove();
  if (!list.length) return;

  const wrap = document.createElement("div");
  wrap.id = "containerBannerTeguran";
  wrap.className = "mb-4 d-flex flex-column gap-2";
  wrap.innerHTML = list.map((t) => `
    <div class="alert border-0 shadow-sm rounded-4 d-flex flex-wrap justify-content-between align-items-center gap-3 mb-0 p-3 px-4" style="background:#FEE2E2;color:#991B1B;border-left:5px solid #DC2626 !important;">
      <div class="d-flex align-items-center gap-3">
        <div class="rounded-circle d-flex align-items-center justify-content-center bg-danger text-white flex-shrink-0" style="width:40px;height:40px;"><i class="bi bi-exclamation-triangle-fill fs-5"></i></div>
        <div><div class="fw-bold small text-uppercase">Peringatan Pengembalian Buku • ${t.waktu}</div><div class="small mt-1">${t.pesan}</div></div>
      </div>
      <button type="button" class="btn btn-sm btn-danger rounded-pill px-3 fw-semibold" onclick="tutupTeguranUser(${t.id})">Saya Mengerti</button>
    </div>`).join("");
  (document.querySelector(".content-area") || document.querySelector("main") || document.body).prepend(wrap);
}

function tutupTeguranUser(id) {
  const list = getStore("peringatanTeguranUser", []);
  const item = list.find((t) => t.id === id);
  if (item) { item.dibaca = true; setStore("peringatanTeguranUser", list); }
  tampilkanPeringatanTeguranUser();
}

// =========================================================================
// KATALOG BUKU, KARTU & DETAIL SINOPSIS API
// =========================================================================
function buatHTMLKartuBuku(buku, genreDef, fnDetail) {
  const judul = buku.title || buku.judul || "Judul Tidak Diketahui";
  const penulis = buku.author_name ? buku.author_name.join(", ") : (buku.penulis || "Penulis Tidak Diketahui");
  const genres = buku.subject?.length ? buku.subject.slice(0, 4) : [buku.genre || genreDef];
  const tahun = buku.first_publish_year ? `Terbit ${buku.first_publish_year}` : (buku.rak ? `${buku.rak} • Koleksi Perpustakaan` : "Koleksi Perpustakaan");
  const cover = buku.cover_i ? `https://covers.openlibrary.org/b/id/${buku.cover_i}-M.jpg` : (buku.cover || "");
  const adminB = getStore("katalogBukuAdmin", []).find((b) => b.judul.toLowerCase() === judul.toLowerCase());
  const stok = adminB ? Number(adminB.stok) : (buku.stok !== undefined ? Number(buku.stok) : 5);

  const idx = katalogBukuList.push({
    key: buku.key || "", judul, penulis, genres, tahun, cover, stok,
    kalimatPertama: Array.isArray(buku.first_sentence) ? buku.first_sentence[0] : (buku.first_sentence || "")
  }) - 1;

  const imgBox = cover
    ? `<div class="w-100 rounded-3 mb-3 d-flex align-items-center justify-content-center overflow-hidden" style="height:170px;background:#EBEBEB;"><img src="${cover}" alt="${judul}" class="mw-100 mh-100 object-fit-contain" loading="lazy"></div>`
    : `<div class="slot-img-placeholder" style="height:170px;"><i class="bi bi-image fs-3 mb-1"></i><span>Foto Buku</span></div>`;

  return `
    <div class="col-12 col-sm-6 col-lg-3">
      <div class="book-slot-card d-flex flex-column justify-content-between">
        <div>${imgBox}<span class="slot-genre text-truncate">${genres[0]}</span><h6 class="slot-title text-truncate" title="${judul}">${judul}</h6><p class="slot-author text-truncate">${penulis}</p></div>
        <div class="slot-footer">
          ${stok > 0 ? `<span class="badge-tersedia">Tersedia (${stok})</span><button type="button" class="btn-pinjam-slot" onclick="${fnDetail}(${idx})">Pinjam</button>` : `<span class="badge bg-danger-subtle text-danger rounded-pill px-2 py-1" style="font-size:11px;">Stok Habis</span><button type="button" class="btn btn-sm btn-secondary rounded-pill px-3" disabled>Habis</button>`}
        </div>
      </div>
    </div>`;
}

async function muatSinopsisDanGenreAPI(data, elSin, elGenre) {
  if (!elSin) return;
  elSin.innerText = "Sedang mengambil sinopsis asli buku...";
  let sinopsis = "";

  if (data.key?.startsWith("/works/")) {
    try {
      const det = await (await fetch(`https://openlibrary.org${data.key}.json`)).json();
      sinopsis = typeof det.description === "string" ? det.description : (det.description?.value || "");
      if (det.subjects?.length && elGenre) {
        data.genres = det.subjects.slice(0, 4);
        elGenre.innerHTML = data.genres.map((g, i) => `<span class="badge ${i ? "bg-light text-dark border" : "bg-secondary"}">${g}</span>`).join("") + `<span class="badge bg-success-subtle text-success">Tersedia (${data.stok})</span>`;
      }
    } catch {}
  }
  if (!sinopsis) {
    try {
      const gb = await (await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(`intitle:${data.judul} inauthor:${data.penulis.split(",")[0]}`)}&maxResults=1`)).json();
      sinopsis = gb.items?.[0]?.volumeInfo?.description || "";
    } catch {}
  }
  elSin.innerText = sinopsis || (data.kalimatPertama ? `Kutipan pembuka buku: "${data.kalimatPertama}"` : `Buku "${data.judul}" karya ${data.penulis} membahas topik seputar ${data.genres.join(", ")}.`);
}

function tampilkanDetailBuku(idx, isRekom = false) {
  const data = katalogBukuList[idx], sec = $(isRekom ? "detailRekomSection" : "detailBukuSection");
  if (!data || !sec) return;
  bukuAktif[isRekom ? "rekom" : "home"] = data;

  setText(isRekom ? "rekomDetailTitle" : "detailTitle", data.judul);
  setText(isRekom ? "rekomDetailAuthor" : "detailAuthor", data.penulis);
  setText(isRekom ? "rekomDetailYear" : "detailYear", data.tahun);

  const gList = $(isRekom ? "rekomGenreList" : "detailGenreList");
  if (gList) gList.innerHTML = data.genres.map((g, i) => `<span class="badge ${i ? "bg-light text-dark border" : "bg-secondary"}">${g}</span>`).join("") + `<span class="badge bg-success-subtle text-success">Tersedia (${data.stok})</span>`;
  else setText(isRekom ? "rekomDetailGenre" : "detailGenre", data.genres[0]);

  const cov = isRekom ? $("rekomDetailCover") : sec.querySelector(".bg-secondary-subtle");
  if (cov) cov.innerHTML = data.cover ? `<img src="${data.cover}" class="w-100 h-100 object-fit-contain rounded-3">` : `<i class="bi bi-image fs-1"></i><small>Foto Sampul</small>`;

  toggleShow(isRekom ? "rekomMainContent" : "homeMainContent", false);
  if (!isRekom) toggleShow("searchResultSection", false);
  toggleShow(sec.id, true);
  muatSinopsisDanGenreAPI(data, $(isRekom ? "rekomDetailSinopsis" : "detailSinopsis"), gList);
}

// =========================================================================
// HOME, SEARCH & REKOMENDASI
// =========================================================================
async function muatRakHome(url, idAwal, idExtra, genreDef, gabungAdmin = false) {
  const cAwal = $(idAwal), cExtra = $(idExtra);
  if (!cAwal) return;
  cAwal.innerHTML = `<div class="col-12 text-muted small">Memuat buku...</div>`;
  let list = gabungAdmin ? getStore("katalogBukuAdmin", []) : [];
  try { list = gabungUnik(list, (await (await fetch(url)).json()).docs); } catch {}

  if (!list.length) return (cAwal.innerHTML = `<div class="col-12 text-danger small">Gagal memuat buku. Periksa koneksi internet.</div>`);
  cAwal.innerHTML = ""; if (cExtra) cExtra.innerHTML = "";
  list.forEach((b, i) => {
    const card = buatHTMLKartuBuku(b, genreDef, "bukaDetailHome");
    i < 4 ? (cAwal.innerHTML += card) : cExtra && (cExtra.innerHTML += card);
  });
}

function toggleLihatSemua(id, btn) {
  const el = $(id);
  if (!el) return;
  const show = el.style.display === "none";
  el.style.display = show ? "flex" : "none";
  btn.innerText = show ? "Tutup" : "Lihat semua";
}

const bukaDetailHome = (i) => tampilkanDetailBuku(i, false);
const bukaDetailRekom = (i) => tampilkanDetailBuku(i, true);
const tutupDetailBuku = () => { toggleShow("detailBukuSection", false); toggleShow("homeMainContent", true); };
const tutupDetailRekom = () => { toggleShow("detailRekomSection", false); toggleShow("rekomMainContent", true); };
const eksekusiPinjamAktif = (tipe, defGenre) => {
  const b = bukuAktif[tipe];
  if (b && simpanPinjamanKeStorage(b.judul, b.penulis, b.genres[0] || defGenre, b.cover)) {
    alert(`Buku "${b.judul}" berhasil dipinjam!`);
    window.location.href = "Pinjaman.html";
  }
};
const pinjamSekarang = () => eksekusiPinjamAktif("home", "Umum");
const pinjamDariRekom = () => eksekusiPinjamAktif("rekom", "Rekomendasi");

function kirimUlasan() {
  const inp = $("inputUlasan"), teks = inp?.value.trim();
  if (teks) { $("listUlasan")?.insertAdjacentHTML("afterbegin", `<div class="mb-2"><strong class="small">Pengguna</strong><p class="text-muted small mb-0">${teks}</p></div>`); inp.value = ""; }
}

async function muatBukuRekomendasi() {
  const cont = $("rekomBookContainer");
  if (!cont) return;
  cont.innerHTML = `<div class="col-12 text-center py-5 text-muted">Memuat buku rekomendasi...</div>`;
  let list = getStore("katalogBukuAdmin", []).filter((b) => b.rekom === true);
  try { list = gabungUnik(list, (await (await fetch("https://openlibrary.org/trending/now.json?limit=20")).json()).works); } catch {}
  cont.innerHTML = list.length ? list.slice(0, 20).map((b) => buatHTMLKartuBuku(b, "Rekomendasi", "bukaDetailRekom")).join("") : `<div class="col-12 text-center py-5 text-danger">Gagal memuat buku rekomendasi.</div>`;
}

async function cariBukuAPI(q) {
  const cont = $("bookContainer");
  if (!cont) return;
  toggleShow("homeMainContent", false); toggleShow("detailBukuSection", false); toggleShow("searchResultSection", true);
  setText("judulHalamanHome", `Hasil Pencarian: "${q}"`); setText("subjudulHalamanHome", "Sedang mencari buku...");
  cont.innerHTML = `<div class="col-12 text-center py-5 text-muted">Memuat buku...</div>`;

  const qLow = q.toLowerCase();
  const lokal = getStore("katalogBukuAdmin", []).filter((b) => [b.judul, b.penulis, b.genre].some((v) => v.toLowerCase().includes(qLow)));
  try {
    const hasil = gabungUnik(lokal, (await (await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=20`)).json()).docs);
    setText("subjudulHalamanHome", `Ditemukan ${hasil.length} buku untuk "${q}"`);
    cont.innerHTML = hasil.map((b) => buatHTMLKartuBuku(b, "Hasil Cari", "bukaDetailHome")).join("");
  } catch { cont.innerHTML = `<div class="col-12 text-center py-5 text-danger">Gagal terhubung ke API.</div>`; }
}

function tutupPencarian() { toggleShow("searchResultSection", false); toggleShow("homeMainContent", true); $("searchInput").value = ""; }

// =========================================================================
// STORAGE & HALAMAN PINJAMAN
// =========================================================================
function getDataRiwayatPinjam() {
  let rw = getStore("riwayatPinjaman", null);
  if (!rw) {
    rw = [
      { judul: "Bumi Manusia", penulis: "Pramoedya Ananta Toer", genre: "Sastra Klasik Indonesia", cover: "https://covers.openlibrary.org/b/id/8231990-M.jpg", tglPinjam: "01 Sep 2026", tglKembali: "14 Sep 2026", masaPinjam: "14 hari", catatan: "Tepat Waktu" },
      { judul: "Filosofi Teras", penulis: "Henry Manampiring", genre: "Pengembangan Diri", cover: "", tglPinjam: "10 Agu 2026", tglKembali: "25 Agu 2026", masaPinjam: "15 hari", catatan: "Selesai Dikembalikan" }
    ];
    setStore("riwayatPinjaman", rw);
  }
  return rw;
}

function simpanPinjamanKeStorage(judul, penulis, genre, cover = "") {
  const list = getStore("daftarPinjaman", []);
  const adminB = getStore("katalogBukuAdmin", []).find((b) => b.judul.toLowerCase() === judul.toLowerCase());
  if (adminB && Number(adminB.stok) <= 0) return alert(`Maaf, stok buku "${judul}" sedang habis!`), false;
  if (list.some((b) => b.judul === judul)) return alert(`Buku "${judul}" sudah ada di daftar pinjaman aktifmu!`), false;
  if (list.length >= 3) return alert("Kuota peminjaman maksimal 3 buku tercapai! Kembalikan buku dulu di menu Pinjaman ya bro."), false;

  const user = localStorage.getItem("perpusUser") || "Anggota Perpus", tglP = new Date(), tglT = new Date();
  tglT.setDate(tglP.getDate() + 14);
  list.push({
    kode: "#PJ-2026-" + Math.floor(100 + Math.random() * 900), peminjam: user.split("@")[0], email: user, judul, penulis, genre, cover,
    rak: adminB?.rak || ("Rak " + ["A-12", "B-04", "S-05", "C-08"][Math.floor(Math.random() * 4)]),
    stok: adminB ? Math.max(0, Number(adminB.stok) - 1) : Math.floor(2 + Math.random() * 5),
    tglPinjam: formatTgl(tglP), tglPinjamISO: tglP.toISOString(), tglTempoISO: tglT.toISOString()
  });
  setStore("daftarPinjaman", list);
  ubahStokAdmin(judul, -1);
  return true;
}

function renderHalamanPinjaman() {
  const cAktif = $("sedangDipinjamContainer"), tbody = $("riwayatTableBody");
  if (!cAktif || !tbody) return;
  const pinjam = getStore("daftarPinjaman", []), riwayat = getDataRiwayatPinjam();

  setText("countSedangDipinjam", `${pinjam.length} Buku`);
  setText("countTotalRiwayat", `${riwayat.length} Buku`);
  setText("infoKuotaPinjam", `${pinjam.length} dari 3 kuota terpakai`);
  setText("infoJumlahRiwayat", `Menampilkan ${riwayat.length} riwayat terakhir`);

  cAktif.innerHTML = pinjam.length ? pinjam.map((item, idx) => {
    const dP = new Date(item.tglPinjamISO), dT = new Date(item.tglTempoISO);
    const sisa = Math.max(0, Math.ceil((dT - new Date()) / 86400000));
    return `
      <div class="col-12 col-xl-6"><div class="loan-active-card d-flex flex-column justify-content-between">
        <div class="d-flex gap-3">
          ${item.cover ? `<img src="${item.cover}" alt="${item.judul}" class="loan-cover-thumb">` : `<div class="loan-cover-thumb"><i class="bi bi-book fs-2"></i></div>`}
          <div class="flex-grow-1 min-w-0">
            <div class="d-flex justify-content-between align-items-center mb-1"><span class="loan-code">${item.kode}</span><span class="badge-status-dipinjam">Sedang Dipinjam</span></div>
            <h5 class="fw-bold mb-1 text-truncate" style="color:#1E140C;">${item.judul}</h5><p class="text-muted small mb-2 text-truncate">${item.penulis}</p>
            <div class="d-flex justify-content-between small text-muted"><span><i class="bi bi-bookshelf me-1"></i>${item.rak}</span><span>Stok: ${item.stok} unit di rak</span></div>
            <div class="loan-date-box"><div><small>Dipinjam</small><strong>${formatTgl(dP)}</strong></div><div><small>Jatuh Tempo</small><strong style="color:#C2410C;">${formatTgl(dT)}</strong></div><div class="text-end"><small>Sisa</small><strong style="color:#C2410C;">${sisa} Hari</strong></div></div>
          </div>
        </div>
        <div class="row g-2 mt-3 pt-2">
          <div class="col-6"><button type="button" class="btn-perpanjang" onclick="perpanjangBuku(${idx})"><i class="bi bi-arrow-repeat me-1"></i> Perpanjang</button></div>
          <div class="col-6"><button type="button" class="btn-kembalikan" onclick="kembalikanBuku(${idx})"><i class="bi bi-box-arrow-in-down me-1"></i> Kembalikan</button></div>
        </div>
      </div></div>`;
  }).join("") : `<div class="col-12"><div class="bg-white border rounded-4 p-4 text-center text-muted">Belum ada buku yang sedang dipinjam.</div></div>`;

  tbody.innerHTML = riwayat.map((rw, idx) => `
    <tr>
      <td><div class="d-flex align-items-center gap-3">${rw.cover ? `<img src="${rw.cover}" class="riwayat-mini-cover" alt="${rw.judul}">` : `<div class="riwayat-mini-cover"><i class="bi bi-book"></i></div>`}<div><strong class="d-block" style="color:#1E140C;">${rw.judul}</strong><small class="text-muted">${rw.penulis}</small></div></div></td>
      <td>${rw.tglPinjam}</td><td>${rw.tglKembali}</td><td><span class="badge-selesai-kembali">Selesai Dikembalikan</span></td>
      <td class="small text-success"><i class="bi bi-check-circle me-1"></i>${rw.catatan}</td>
      <td class="text-end"><button type="button" class="btn-pinjam-lagi" onclick="pinjamLagiDariRiwayat(${idx})"><i class="bi bi-arrow-repeat me-1"></i> Pinjam Lagi</button></td>
    </tr>`).join("");
}

function perpanjangBuku(i) {
  const list = getStore("daftarPinjaman", []);
  if (!list[i]) return;
  const t = new Date(list[i].tglTempoISO); t.setDate(t.getDate() + 7); list[i].tglTempoISO = t.toISOString();
  setStore("daftarPinjaman", list); alert(`Masa pinjam "${list[i].judul}" diperpanjang 7 hari!`); renderHalamanPinjaman();
}

function kembalikanBuku(i) {
  const pinjam = getStore("daftarPinjaman", []), riwayat = getDataRiwayatPinjam(), b = pinjam[i];
  if (!b) return;
  riwayat.unshift({ judul: b.judul, penulis: b.penulis, genre: b.genre || "Koleksi Umum", cover: b.cover, tglPinjam: formatTgl(new Date(b.tglPinjamISO)), tglKembali: formatTgl(new Date()), masaPinjam: "14 hari", catatan: "Tepat Waktu" });
  ubahStokAdmin(b.judul, 1); pinjam.splice(i, 1);
  setStore("daftarPinjaman", pinjam); setStore("riwayatPinjaman", riwayat);
  alert(`Buku "${b.judul}" telah dikembalikan! Sekarang kamu bisa mengulasnya di menu Ulasan.`); renderHalamanPinjaman();
}

const pinjamLagiDariRiwayat = (i) => { const b = getDataRiwayatPinjam()[i]; if (b && simpanPinjamanKeStorage(b.judul, b.penulis, b.genre || "Umum", b.cover)) renderHalamanPinjaman(); };

// =========================================================================
// HALAMAN ULASAN
// =========================================================================
function getDataUlasanTertulis() {
  let u = getStore("daftarUlasanUser", null);
  if (!u) {
    u = [{ judul: "Filosofi Teras", penulis: "Henry Manampiring", genre: "Pengembangan Diri", cover: "", periodePinjam: "10 Agu – 25 Agu 2026", statusKembali: "Dikembalikan Tepat Waktu", tglDiulas: "28 Agu 2026", isiUlasan: "Buku ini sangat aplikatif dan membuka sudut pandang baru tentang stoisisme dalam menghadapi overthinking sehari-hari. Gaya bahasanya santai dan sangat direkomendasikan!" }];
    setStore("daftarUlasanUser", u);
  }
  return u;
}

function renderHalamanUlasan() {
  const cTunggu = $("menungguUlasanContainer"), cRiwayat = $("riwayatUlasanContainer");
  if (!cTunggu || !cRiwayat) return;
  const ulasan = getDataUlasanTertulis();
  daftarBukuMenungguGlobal = getDataRiwayatPinjam().filter((b) => !ulasan.some((u) => u.judul.toLowerCase() === b.judul.toLowerCase()));

  setText("countMenungguUlasan", `${daftarBukuMenungguGlobal.length} Buku Perlu Tindakan`);
  setText("countRiwayatUlasan", `Menampilkan ${ulasan.length} ulasan`);

  cTunggu.innerHTML = daftarBukuMenungguGlobal.length ? daftarBukuMenungguGlobal.map((b, i) => `
    <div class="col-12 col-xl-6"><div class="review-wait-card">
      <div class="d-flex align-items-center gap-3 min-w-0">
        <div class="review-cover-wrapper">${b.cover ? `<img src="${b.cover}" alt="${b.judul}">` : `<i class="bi bi-book fs-2"></i>`}<span class="badge-selesai-overlay">Selesai</span></div>
        <div class="min-w-0"><span class="review-category-label text-truncate">${b.genre || "Koleksi Umum"}</span><h5 class="fw-bold mb-1 text-truncate" style="color:#1E140C;">${b.judul}</h5><p class="text-muted small mb-2 text-truncate">${b.penulis}</p><div class="small text-muted d-flex flex-column gap-1"><span><i class="bi bi-calendar-check me-1"></i>Dikembalikan: ${b.tglKembali}</span><span><i class="bi bi-clock me-1"></i>Masa Pinjam: ${b.masaPinjam || "14 hari"}</span></div></div>
      </div>
      <button type="button" class="btn-tulis-ulasan" onclick="bukaModalUlasanBaru(${i})"><i class="bi bi-pencil-square me-1"></i> Tulis Ulasan</button>
    </div></div>`).join("") : `<div class="col-12"><div class="bg-white border rounded-4 p-4 text-center text-muted">Semua buku yang dikembalikan sudah diulas! Kembalikan buku di halaman <strong>Pinjaman</strong> untuk menambah ulasan baru.</div></div>`;

  cRiwayat.innerHTML = ulasan.length ? ulasan.map((item, i) => `
    <div class="review-written-card">
      <div class="review-written-header">
        <div class="d-flex align-items-center gap-3">${item.cover ? `<img src="${item.cover}" class="review-mini-thumb" alt="${item.judul}">` : `<div class="review-mini-thumb"><i class="bi bi-book fs-5"></i></div>`}<div><span class="review-category-label">${item.genre || "Koleksi Umum"}</span><h5 class="fw-bold mb-0" style="color:#1E140C;">${item.judul}</h5><small class="text-muted">${item.penulis}</small></div></div>
        <span class="text-muted small fw-semibold">Diulas pada ${item.tglDiulas}</span>
      </div>
      <div class="d-flex flex-wrap gap-2 mt-3"><span class="pill-meta-info"><i class="bi bi-calendar3"></i> Dipinjam: ${item.periodePinjam}</span><span class="pill-meta-success"><i class="bi bi-check-circle"></i> ${item.statusKembali}</span></div>
      <div class="review-quote-box">“${item.isiUlasan}”</div>
      <div class="d-flex justify-content-end gap-3 mt-3 pt-2 border-top"><button type="button" class="btn-aksi-ulasan btn-edit-ulasan" onclick="bukaModalEditUlasan(${i})"><i class="bi bi-pencil me-1"></i> Edit Ulasan</button><button type="button" class="btn-aksi-ulasan btn-hapus-ulasan" onclick="hapusUlasanBuku(${i})"><i class="bi bi-trash me-1"></i> Hapus</button></div>
    </div>`).join("") : `<div class="bg-white border rounded-4 p-4 text-center text-muted">Belum ada ulasan yang ditulis.</div>`;
}

function isiFormModalUlasan(mode, idx, data, isi = "") {
  $("modalModeUlasan").value = mode; $("modalIndexTarget").value = idx;
  setText("modalUlasanGenre", data.genre || "Koleksi Umum"); setText("modalUlasanJudul", data.judul); setText("modalUlasanPenulis", data.penulis);
  $("textareaIsiUlasan").value = isi; toggleShow("modalTulisUlasan", true, "flex");
}
const bukaModalUlasanBaru = (i) => { const b = daftarBukuMenungguGlobal[i]; if (b) { tempBukuDiulas = { judul: b.judul, penulis: b.penulis, genre: b.genre || "Koleksi Umum", cover: b.cover || "", periodePinjam: `${b.tglPinjam} – ${b.tglKembali}` }; isiFormModalUlasan("baru", "-1", tempBukuDiulas); } };
const bukaModalEditUlasan = (i) => { const t = getDataUlasanTertulis()[i]; if (t) isiFormModalUlasan("edit", i, t, t.isiUlasan); };
const tutupModalUlasan = () => toggleShow("modalTulisUlasan", false);

function simpanUlasanBuku() {
  const isi = $("textareaIsiUlasan").value.trim();
  if (!isi) return alert("Tuliskan isi ulasan terlebih dahulu!");
  const mode = $("modalModeUlasan").value, idx = parseInt($("modalIndexTarget").value, 10), ulasan = getDataUlasanTertulis();
  mode === "edit" && ulasan[idx] ? Object.assign(ulasan[idx], { isiUlasan: isi, tglDiulas: formatTgl(new Date()) }) : ulasan.unshift({ ...tempBukuDiulas, statusKembali: "Dikembalikan Tepat Waktu", tglDiulas: formatTgl(new Date()), isiUlasan: isi });
  setStore("daftarUlasanUser", ulasan); tutupModalUlasan(); renderHalamanUlasan();
}

function hapusUlasanBuku(i) {
  if (!confirm("Yakin ingin menghapus ulasan ini?")) return;
  const u = getDataUlasanTertulis(); u.splice(i, 1); setStore("daftarUlasanUser", u); renderHalamanUlasan();
}
