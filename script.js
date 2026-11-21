// =========================================================================
// HELPERS & STATE GLOBAL
// =========================================================================
const getStore = (key, fallback) => JSON.parse(localStorage.getItem(key)) || fallback;
const setStore = (key, val) => localStorage.setItem(key, JSON.stringify(val));
const setText = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
const formatTgl = (d) => d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

const getKatalogAdmin = () => getStore("katalogBukuAdmin", []);
const ubahStokKatalogAdmin = (judul, delta) => {
  const katalog = getKatalogAdmin();
  const idx = katalog.findIndex((b) => b.judul.toLowerCase() === judul.toLowerCase());
  if (idx !== -1) {
    katalog[idx].stok = Math.max(0, Number(katalog[idx].stok) + delta);
    setStore("katalogBukuAdmin", katalog);
  }
};

let katalogBukuList = [];
let bukuAktifHome = null, bukuAktifRekom = null;
let daftarBukuMenungguGlobal = [], tempBukuDiulas = {};

// =========================================================================
// INISIALISASI HALAMAN USER
// =========================================================================
document.addEventListener("DOMContentLoaded", () => {
  const userLogin = localStorage.getItem("perpusUser") || "Pembaca@perpus.com";
  const namaDisplay = userLogin.split("@")[0];

  // Cek apakah akun dibanned oleh Admin
  const akun = getStore("daftarAnggotaPerpus", []).find(
    (u) => u.email.toLowerCase() === userLogin.toLowerCase() || u.nama.toLowerCase() === namaDisplay.toLowerCase()
  );
  if (akun?.status === "Banned") {
    alert("Akun Anda telah dibanned oleh Admin Perpustakaan.");
    localStorage.removeItem("perpusUser");
    return window.location.assign("../index.html");
  }

  document.querySelectorAll(".user-details h4").forEach((el) => (el.innerText = namaDisplay));
  tampilkanPeringatanTeguranUser();

  // Search bar global
  const searchInput = document.getElementById("searchInput");
  const jalankanPencarian = () => {
    const kw = searchInput?.value.trim();
    if (!kw) return;
    document.body.id === "page-home" ? cariBukuAPI(kw) : (window.location.href = `Halamanutama.html?cari=${encodeURIComponent(kw)}`);
  };
  searchInput?.addEventListener("keyup", (e) => e.key === "Enter" && jalankanPencarian());
  document.getElementById("btnSearchTopbar")?.addEventListener("click", jalankanPencarian);

  // Routing otomatis per halaman
  const pageId = document.body.id;
  if (pageId === "page-home") {
    const kwUrl = new URLSearchParams(window.location.search).get("cari");
    if (kwUrl) { if (searchInput) searchInput.value = kwUrl; cariBukuAPI(kwUrl); }
    muatRakHome("https://openlibrary.org/search.json?q=popular+fiction&limit=8", "populer-awal", "populer-extra", "Populer", true);
    muatRakHome("https://openlibrary.org/search.json?q=science&limit=8", "terbaru-awal", "terbaru-extra", "Sains", false);
  } else if (pageId === "page-rekomendasi") {
    muatBukuRekomendasi();
  } else if (pageId === "page-pinjaman") {
    renderHalamanPinjaman();
  } else if (pageId === "page-ulasan") {
    renderHalamanUlasan();
  }
});

// =========================================================================
// BANNER PERINGATAN TEGURAN DARI ADMIN (REAL-TIME)
// =========================================================================
function tampilkanPeringatanTeguranUser() {
  const userLogin = (localStorage.getItem("perpusUser") || "").toLowerCase();
  if (!userLogin) return;

  const namaLogin = userLogin.split("@")[0];
  const teguranSaya = getStore("peringatanTeguranUser", []).filter(
    (t) => !t.dibaca && (t.email === userLogin || t.peminjam.toLowerCase() === namaLogin)
  );

  document.getElementById("containerBannerTeguran")?.remove();
  if (!teguranSaya.length) return;

  const target = document.querySelector(".content-area") || document.querySelector("main") || document.body;
  const wrapper = document.createElement("div");
  wrapper.id = "containerBannerTeguran";
  wrapper.className = "mb-4 d-flex flex-column gap-2";

  wrapper.innerHTML = teguranSaya.map((t) => `
    <div class="alert border-0 shadow-sm rounded-4 d-flex flex-wrap justify-content-between align-items-center gap-3 mb-0 p-3 px-4" style="background-color:#FEE2E2; color:#991B1B; border-left:5px solid #DC2626 !important;">
      <div class="d-flex align-items-center gap-3">
        <div class="rounded-circle d-flex align-items-center justify-content-center bg-danger text-white flex-shrink-0" style="width:40px;height:40px;">
          <i class="bi bi-exclamation-triangle-fill fs-5"></i>
        </div>
        <div>
          <div class="fw-bold small text-uppercase" style="letter-spacing:0.5px;">Peringatan Pengembalian Buku • ${t.waktu}</div>
          <div class="small mt-1">${t.pesan}</div>
        </div>
      </div>
      <button type="button" class="btn btn-sm btn-danger rounded-pill px-3 fw-semibold" onclick="tutupTeguranUser(${t.id})">Saya Mengerti</button>
    </div>`).join("");

  target.prepend(wrapper);
}

function tutupTeguranUser(idTeguran) {
  const daftar = getStore("peringatanTeguranUser", []);
  const idx = daftar.findIndex((t) => t.id === idTeguran);
  if (idx !== -1) {
    daftar[idx].dibaca = true;
    setStore("peringatanTeguranUser", daftar);
  }
  tampilkanPeringatanTeguranUser();
}

// =========================================================================
// KATALOG BUKU, KARTU & DETAIL SINOPSIS API
// =========================================================================
function buatHTMLKartuBuku(buku, genreDefault, fungsiDetail) {
  const judul = buku.title || buku.judul || "Judul Tidak Diketahui";
  const penulis = buku.author_name ? buku.author_name.join(", ") : (buku.penulis || "Penulis Tidak Diketahui");
  const genres = buku.subject?.length ? buku.subject.slice(0, 4) : [buku.genre || genreDefault];
  const tahun = buku.first_publish_year ? `Terbit ${buku.first_publish_year}` : (buku.rak ? `${buku.rak} • Koleksi Perpustakaan` : "Koleksi Perpustakaan");
  const cover = buku.cover_i ? `https://covers.openlibrary.org/b/id/${buku.cover_i}-M.jpg` : (buku.cover || "");

  const bukuAdmin = getKatalogAdmin().find((b) => b.judul.toLowerCase() === judul.toLowerCase());
  const stok = bukuAdmin ? Number(bukuAdmin.stok) : (buku.stok !== undefined ? Number(buku.stok) : 5);

  const idx = katalogBukuList.push({
    key: buku.key || "", judul, penulis, genres, tahun, cover, stok,
    kalimatPertama: buku.first_sentence ? (Array.isArray(buku.first_sentence) ? buku.first_sentence[0] : buku.first_sentence) : ""
  }) - 1;

  const gambarHTML = cover
    ? `<div class="w-100 rounded-3 mb-3 d-flex align-items-center justify-content-center overflow-hidden" style="height:170px; background-color:#EBEBEB;"><img src="${cover}" alt="${judul}" class="mw-100 mh-100 object-fit-contain" loading="lazy"></div>`
    : `<div class="slot-img-placeholder" style="height:170px;"><i class="bi bi-image fs-3 mb-1"></i><span>Foto Buku</span></div>`;

  return `
    <div class="col-12 col-sm-6 col-lg-3">
      <div class="book-slot-card d-flex flex-column justify-content-between">
        <div>
          ${gambarHTML}
          <span class="slot-genre text-truncate">${genres[0]}</span>
          <h6 class="slot-title text-truncate" title="${judul}">${judul}</h6>
          <p class="slot-author text-truncate">${penulis}</p>
        </div>
        <div class="slot-footer">
          ${stok > 0 ? `<span class="badge-tersedia">Tersedia (${stok})</span>` : `<span class="badge bg-danger-subtle text-danger rounded-pill px-2 py-1" style="font-size:11px;">Stok Habis</span>`}
          ${stok > 0 ? `<button type="button" class="btn-pinjam-slot" onclick="${fungsiDetail}(${idx})">Pinjam</button>` : `<button type="button" class="btn btn-sm btn-secondary rounded-pill px-3" disabled>Habis</button>`}
        </div>
      </div>
    </div>`;
}

async function muatSinopsisDanGenreAPI(dataBuku, elSinopsis, elGenreList) {
  if (!elSinopsis) return;
  elSinopsis.innerText = "Sedang mengambil sinopsis asli buku...";
  let sinopsis = "";

  if (dataBuku.key?.startsWith("/works/")) {
    try {
      const detail = await (await fetch(`https://openlibrary.org${dataBuku.key}.json`)).json();
      sinopsis = typeof detail.description === "string" ? detail.description : (detail.description?.value || "");
      if (detail.subjects?.length && elGenreList) {
        dataBuku.genres = detail.subjects.slice(0, 4);
        elGenreList.innerHTML = dataBuku.genres.map((g, i) => `<span class="badge ${i === 0 ? "bg-secondary" : "bg-light text-dark border"}">${g}</span>`).join("") + `<span class="badge bg-success-subtle text-success">Tersedia (${dataBuku.stok})</span>`;
      }
    } catch {}
  }

  if (!sinopsis) {
    try {
      const qGB = encodeURIComponent(`intitle:${dataBuku.judul} inauthor:${dataBuku.penulis.split(",")[0]}`);
      const dataGB = await (await fetch(`https://www.googleapis.com/books/v1/volumes?q=${qGB}&maxResults=1`)).json();
      sinopsis = dataGB.items?.[0]?.volumeInfo?.description || "";
    } catch {}
  }

  elSinopsis.innerText = sinopsis || (dataBuku.kalimatPertama ? `Kutipan pembuka buku: "${dataBuku.kalimatPertama}"` : `Buku "${dataBuku.judul}" karya ${dataBuku.penulis} membahas topik seputar ${dataBuku.genres.join(", ")}.`);
}

function tampilkanDetailBuku(idx, isRekom = false) {
  const data = katalogBukuList[idx];
  const prefix = isRekom ? "rekom" : "detail";
  const section = document.getElementById(isRekom ? "detailRekomSection" : "detailBukuSection");
  if (!data || !section) return;

  isRekom ? (bukuAktifRekom = data) : (bukuAktifHome = data);
  setText(isRekom ? "rekomDetailTitle" : "detailTitle", data.judul);
  setText(isRekom ? "rekomDetailAuthor" : "detailAuthor", data.penulis);
  setText(isRekom ? "rekomDetailYear" : "detailYear", data.tahun);

  const genreList = document.getElementById(isRekom ? "rekomGenreList" : "detailGenreList");
  if (genreList) {
    genreList.innerHTML = data.genres.map((g, i) => `<span class="badge ${i === 0 ? "bg-secondary" : "bg-light text-dark border"}">${g}</span>`).join("") + `<span class="badge bg-success-subtle text-success">Tersedia (${data.stok})</span>`;
  } else {
    setText(isRekom ? "rekomDetailGenre" : "detailGenre", data.genres[0]);
  }

  const coverBox = isRekom ? document.getElementById("rekomDetailCover") : section.querySelector(".bg-secondary-subtle");
  if (coverBox) coverBox.innerHTML = data.cover ? `<img src="${data.cover}" class="w-100 h-100 object-fit-contain rounded-3">` : `<i class="bi bi-image fs-1"></i><small>Foto Sampul</small>`;

  document.getElementById(isRekom ? "rekomMainContent" : "homeMainContent").style.display = "none";
  if (!isRekom) document.getElementById("searchResultSection").style.display = "none";
  section.style.display = "block";

  muatSinopsisDanGenreAPI(data, document.getElementById(isRekom ? "rekomDetailSinopsis" : "detailSinopsis"), genreList);
}

// =========================================================================
// HOME, SEARCH & REKOMENDASI
// =========================================================================
async function muatRakHome(apiUrl, idAwal, idExtra, genreDefault, gabungAdmin = false) {
  const cAwal = document.getElementById(idAwal), cExtra = document.getElementById(idExtra);
  if (!cAwal) return;
  cAwal.innerHTML = `<div class="col-12 text-muted small">Memuat buku...</div>`;

  let gabungan = gabungAdmin ? [...getKatalogAdmin()] : [];
  try {
    const data = await (await fetch(apiUrl)).json();
    (data.docs || []).forEach((bApi) => {
      if (!gabungan.some((b) => (b.judul || b.title || "").toLowerCase() === (bApi.title || "").toLowerCase())) gabungan.push(bApi);
    });
  } catch {}

  if (!gabungan.length) {
    cAwal.innerHTML = `<div class="col-12 text-danger small">Gagal memuat buku. Periksa koneksi internet.</div>`;
    return;
  }

  cAwal.innerHTML = "";
  if (cExtra) cExtra.innerHTML = "";
  gabungan.forEach((buku, i) => {
    const kartu = buatHTMLKartuBuku(buku, genreDefault, "bukaDetailHome");
    i < 4 ? (cAwal.innerHTML += kartu) : cExtra && (cExtra.innerHTML += kartu);
  });
}

function toggleLihatSemua(idContainer, tombol) {
  const el = document.getElementById(idContainer);
  if (!el) return;
  const hidden = el.style.display === "none";
  el.style.display = hidden ? "flex" : "none";
  tombol.innerText = hidden ? "Tutup" : "Lihat semua";
}

const bukaDetailHome = (idx) => tampilkanDetailBuku(idx, false);
const tutupDetailBuku = () => { document.getElementById("detailBukuSection").style.display = "none"; document.getElementById("homeMainContent").style.display = "block"; };
const pinjamSekarang = () => bukuAktifHome && simpanPinjamanKeStorage(bukuAktifHome.judul, bukuAktifHome.penulis, bukuAktifHome.genres[0] || "Umum", bukuAktifHome.cover) && (alert(`Buku "${bukuAktifHome.judul}" berhasil dipinjam!`), (window.location.href = "Pinjaman.html"));

function kirimUlasan() {
  const inp = document.getElementById("inputUlasan"), teks = inp?.value.trim();
  if (!teks) return;
  document.getElementById("listUlasan")?.insertAdjacentHTML("afterbegin", `<div class="mb-2"><strong class="small">Pengguna</strong><p class="text-muted small mb-0">${teks}</p></div>`);
  inp.value = "";
}

async function muatBukuRekomendasi() {
  const container = document.getElementById("rekomBookContainer");
  if (!container) return;
  container.innerHTML = `<div class="col-12 text-center py-5 text-muted">Memuat buku rekomendasi...</div>`;

  let gabungan = getKatalogAdmin().filter((b) => b.rekom === true);
  try {
    const data = await (await fetch("https://openlibrary.org/trending/now.json?limit=20")).json();
    (data.works || []).forEach((bApi) => {
      if (!gabungan.some((b) => (b.judul || b.title || "").toLowerCase() === (bApi.title || "").toLowerCase())) gabungan.push(bApi);
    });
  } catch {}

  container.innerHTML = gabungan.length
    ? gabungan.slice(0, 20).map((b) => buatHTMLKartuBuku(b, "Rekomendasi", "bukaDetailRekom")).join("")
    : `<div class="col-12 text-center py-5 text-danger">Gagal memuat buku rekomendasi.</div>`;
}

const bukaDetailRekom = (idx) => tampilkanDetailBuku(idx, true);
const tutupDetailRekom = () => { document.getElementById("detailRekomSection").style.display = "none"; document.getElementById("rekomMainContent").style.display = "block"; };
const pinjamDariRekom = () => bukuAktifRekom && simpanPinjamanKeStorage(bukuAktifRekom.judul, bukuAktifRekom.penulis, bukuAktifRekom.genres[0] || "Rekomendasi", bukuAktifRekom.cover) && (alert(`Buku "${bukuAktifRekom.judul}" berhasil dipinjam!`), (window.location.href = "Pinjaman.html"));

async function cariBukuAPI(query) {
  const container = document.getElementById("bookContainer");
  if (!container) return;

  document.getElementById("homeMainContent").style.display = "none";
  const det = document.getElementById("detailBukuSection");
  if (det) det.style.display = "none";
  document.getElementById("searchResultSection").style.display = "block";

  setText("judulHalamanHome", `Hasil Pencarian: "${query}"`);
  setText("subjudulHalamanHome", "Sedang mencari buku...");
  container.innerHTML = `<div class="col-12 text-center py-5 text-muted">Memuat buku...</div>`;

  const qLow = query.toLowerCase();
  let gabungan = getKatalogAdmin().filter((b) => [b.judul, b.penulis, b.genre].some((v) => v.toLowerCase().includes(qLow)));

  try {
    const data = await (await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=20`)).json();
    (data.docs || []).forEach((bApi) => {
      if (!gabungan.some((b) => (b.judul || b.title || "").toLowerCase() === (bApi.title || "").toLowerCase())) gabungan.push(bApi);
    });
    setText("subjudulHalamanHome", `Ditemukan ${gabungan.length} buku untuk "${query}"`);
    container.innerHTML = gabungan.map((b) => buatHTMLKartuBuku(b, "Hasil Cari", "bukaDetailHome")).join("");
  } catch {
    container.innerHTML = `<div class="col-12 text-center py-5 text-danger">Gagal terhubung ke API.</div>`;
  }
}

function tutupPencarian() {
  document.getElementById("searchResultSection").style.display = "none";
  document.getElementById("homeMainContent").style.display = "block";
  document.getElementById("searchInput").value = "";
}

// =========================================================================
// STORAGE & HALAMAN PINJAMAN
// =========================================================================
function getDataRiwayatPinjam() {
  let riwayat = getStore("riwayatPinjaman", null);
  if (!riwayat) {
    riwayat = [
      { judul: "Bumi Manusia", penulis: "Pramoedya Ananta Toer", genre: "Sastra Klasik Indonesia", cover: "https://covers.openlibrary.org/b/id/8231990-M.jpg", tglPinjam: "01 Sep 2026", tglKembali: "14 Sep 2026", masaPinjam: "14 hari", catatan: "Tepat Waktu" },
      { judul: "Filosofi Teras", penulis: "Henry Manampiring", genre: "Pengembangan Diri", cover: "", tglPinjam: "10 Agu 2026", tglKembali: "25 Agu 2026", masaPinjam: "15 hari", catatan: "Selesai Dikembalikan" }
    ];
    setStore("riwayatPinjaman", riwayat);
  }
  return riwayat;
}

function simpanPinjamanKeStorage(judul, penulis, genre, cover = "") {
  const daftarPinjam = getStore("daftarPinjaman", []);
  const bukuAdmin = getKatalogAdmin().find((b) => b.judul.toLowerCase() === judul.toLowerCase());

  if (bukuAdmin && Number(bukuAdmin.stok) <= 0) return alert(`Maaf, stok buku "${judul}" sedang habis!`), false;
  if (daftarPinjam.some((b) => b.judul === judul)) return alert(`Buku "${judul}" sudah ada di daftar pinjaman aktifmu!`), false;
  if (daftarPinjam.length >= 3) return alert("Kuota peminjaman maksimal 3 buku tercapai! Kembalikan buku dulu di menu Pinjaman ya bro."), false;

  const userLogin = localStorage.getItem("perpusUser") || "Anggota Perpus";
  const tglPinjam = new Date(), tglTempo = new Date();
  tglTempo.setDate(tglPinjam.getDate() + 14);

  daftarPinjam.push({
    kode: "#PJ-2026-" + Math.floor(100 + Math.random() * 900),
    peminjam: userLogin.split("@")[0],
    email: userLogin,
    judul, penulis, genre, cover,
    rak: bukuAdmin?.rak || ("Rak " + ["A-12", "B-04", "S-05", "C-08"][Math.floor(Math.random() * 4)]),
    stok: bukuAdmin ? Math.max(0, Number(bukuAdmin.stok) - 1) : Math.floor(2 + Math.random() * 5),
    tglPinjam: formatTgl(tglPinjam),
    tglPinjamISO: tglPinjam.toISOString(),
    tglTempoISO: tglTempo.toISOString()
  });

  setStore("daftarPinjaman", daftarPinjam);
  ubahStokKatalogAdmin(judul, -1);
  return true;
}

function renderHalamanPinjaman() {
  const cAktif = document.getElementById("sedangDipinjamContainer"), tbody = document.getElementById("riwayatTableBody");
  if (!cAktif || !tbody) return;

  const daftarPinjam = getStore("daftarPinjaman", []), daftarRiwayat = getDataRiwayatPinjam();
  setText("countSedangDipinjam", `${daftarPinjam.length} Buku`);
  setText("countTotalRiwayat", `${daftarRiwayat.length} Buku`);
  setText("infoKuotaPinjam", `${daftarPinjam.length} dari 3 kuota terpakai`);
  setText("infoJumlahRiwayat", `Menampilkan ${daftarRiwayat.length} riwayat terakhir`);

  cAktif.innerHTML = daftarPinjam.length ? daftarPinjam.map((item, idx) => {
    const dPinjam = new Date(item.tglPinjamISO), dTempo = new Date(item.tglTempoISO);
    const sisaHari = Math.max(0, Math.ceil((dTempo - new Date()) / 86400000));
    const coverHTML = item.cover ? `<img src="${item.cover}" alt="${item.judul}" class="loan-cover-thumb">` : `<div class="loan-cover-thumb"><i class="bi bi-book fs-2"></i></div>`;

    return `
      <div class="col-12 col-xl-6">
        <div class="loan-active-card d-flex flex-column justify-content-between">
          <div class="d-flex gap-3">
            ${coverHTML}
            <div class="flex-grow-1 min-w-0">
              <div class="d-flex justify-content-between align-items-center mb-1"><span class="loan-code">${item.kode}</span><span class="badge-status-dipinjam">Sedang Dipinjam</span></div>
              <h5 class="fw-bold mb-1 text-truncate" style="color:#1E140C;">${item.judul}</h5>
              <p class="text-muted small mb-2 text-truncate">${item.penulis}</p>
              <div class="d-flex justify-content-between small text-muted"><span><i class="bi bi-bookshelf me-1"></i>${item.rak}</span><span>Stok: ${item.stok} unit di rak</span></div>
              <div class="loan-date-box">
                <div><small>Dipinjam</small><strong>${formatTgl(dPinjam)}</strong></div>
                <div><small>Jatuh Tempo</small><strong style="color:#C2410C;">${formatTgl(dTempo)}</strong></div>
                <div class="text-end"><small>Sisa</small><strong style="color:#C2410C;">${sisaHari} Hari</strong></div>
              </div>
            </div>
          </div>
          <div class="row g-2 mt-3 pt-2">
            <div class="col-6"><button type="button" class="btn-perpanjang" onclick="perpanjangBuku(${idx})"><i class="bi bi-arrow-repeat me-1"></i> Perpanjang</button></div>
            <div class="col-6"><button type="button" class="btn-kembalikan" onclick="kembalikanBuku(${idx})"><i class="bi bi-box-arrow-in-down me-1"></i> Kembalikan</button></div>
          </div>
        </div>
      </div>`;
  }).join("") : `<div class="col-12"><div class="bg-white border rounded-4 p-4 text-center text-muted">Belum ada buku yang sedang dipinjam.</div></div>`;

  tbody.innerHTML = daftarRiwayat.map((rw, idx) => `
    <tr>
      <td><div class="d-flex align-items-center gap-3">${rw.cover ? `<img src="${rw.cover}" class="riwayat-mini-cover" alt="${rw.judul}">` : `<div class="riwayat-mini-cover"><i class="bi bi-book"></i></div>`}<div><strong class="d-block" style="color:#1E140C;">${rw.judul}</strong><small class="text-muted">${rw.penulis}</small></div></div></td>
      <td>${rw.tglPinjam}</td>
      <td>${rw.tglKembali}</td>
      <td><span class="badge-selesai-kembali">Selesai Dikembalikan</span></td>
      <td class="small text-success"><i class="bi bi-check-circle me-1"></i>${rw.catatan}</td>
      <td class="text-end"><button type="button" class="btn-pinjam-lagi" onclick="pinjamLagiDariRiwayat(${idx})"><i class="bi bi-arrow-repeat me-1"></i> Pinjam Lagi</button></td>
    </tr>`).join("");
}

function perpanjangBuku(index) {
  const daftar = getStore("daftarPinjaman", []);
  if (!daftar[index]) return;
  const tempo = new Date(daftar[index].tglTempoISO);
  tempo.setDate(tempo.getDate() + 7);
  daftar[index].tglTempoISO = tempo.toISOString();
  setStore("daftarPinjaman", daftar);
  alert(`Masa pinjam "${daftar[index].judul}" diperpanjang 7 hari!`);
  renderHalamanPinjaman();
}

function kembalikanBuku(index) {
  const daftarPinjam = getStore("daftarPinjaman", []), daftarRiwayat = getDataRiwayatPinjam();
  const buku = daftarPinjam[index];
  if (!buku) return;

  daftarRiwayat.unshift({
    judul: buku.judul, penulis: buku.penulis, genre: buku.genre || "Koleksi Umum", cover: buku.cover,
    tglPinjam: formatTgl(new Date(buku.tglPinjamISO)), tglKembali: formatTgl(new Date()), masaPinjam: "14 hari", catatan: "Tepat Waktu"
  });

  ubahStokKatalogAdmin(buku.judul, 1);
  daftarPinjam.splice(index, 1);
  setStore("daftarPinjaman", daftarPinjam);
  setStore("riwayatPinjaman", daftarRiwayat);
  alert(`Buku "${buku.judul}" telah dikembalikan! Sekarang kamu bisa mengulasnya di menu Ulasan.`);
  renderHalamanPinjaman();
}

function pinjamLagiDariRiwayat(index) {
  const buku = getDataRiwayatPinjam()[index];
  if (buku && simpanPinjamanKeStorage(buku.judul, buku.penulis, buku.genre || "Umum", buku.cover)) renderHalamanPinjaman();
}

// =========================================================================
// HALAMAN ULASAN
// =========================================================================
function getDataUlasanTertulis() {
  let ulasan = getStore("daftarUlasanUser", null);
  if (!ulasan) {
    ulasan = [{
      judul: "Filosofi Teras", penulis: "Henry Manampiring", genre: "Pengembangan Diri", cover: "",
      periodePinjam: "10 Agu – 25 Agu 2026", statusKembali: "Dikembalikan Tepat Waktu", tglDiulas: "28 Agu 2026",
      isiUlasan: "Buku ini sangat aplikatif dan membuka sudut pandang baru tentang stoisisme dalam menghadapi overthinking sehari-hari. Gaya bahasanya santai dan sangat direkomendasikan!"
    }];
    setStore("daftarUlasanUser", ulasan);
  }
  return ulasan;
}

function renderHalamanUlasan() {
  const cMenunggu = document.getElementById("menungguUlasanContainer"), cRiwayat = document.getElementById("riwayatUlasanContainer");
  if (!cMenunggu || !cRiwayat) return;

  const ulasanTertulis = getDataUlasanTertulis();
  daftarBukuMenungguGlobal = getDataRiwayatPinjam().filter((b) => !ulasanTertulis.some((u) => u.judul.toLowerCase() === b.judul.toLowerCase()));

  setText("countMenungguUlasan", `${daftarBukuMenungguGlobal.length} Buku Perlu Tindakan`);
  setText("countRiwayatUlasan", `Menampilkan ${ulasanTertulis.length} ulasan`);

  cMenunggu.innerHTML = daftarBukuMenungguGlobal.length ? daftarBukuMenungguGlobal.map((buku, idx) => `
    <div class="col-12 col-xl-6">
      <div class="review-wait-card">
        <div class="d-flex align-items-center gap-3 min-w-0">
          <div class="review-cover-wrapper">${buku.cover ? `<img src="${buku.cover}" alt="${buku.judul}">` : `<i class="bi bi-book fs-2"></i>`}<span class="badge-selesai-overlay">Selesai</span></div>
          <div class="min-w-0">
            <span class="review-category-label text-truncate">${buku.genre || "Koleksi Umum"}</span>
            <h5 class="fw-bold mb-1 text-truncate" style="color:#1E140C;">${buku.judul}</h5>
            <p class="text-muted small mb-2 text-truncate">${buku.penulis}</p>
            <div class="small text-muted d-flex flex-column gap-1">
              <span><i class="bi bi-calendar-check me-1"></i>Dikembalikan: ${buku.tglKembali}</span>
              <span><i class="bi bi-clock me-1"></i>Masa Pinjam: ${buku.masaPinjam || "14 hari"}</span>
            </div>
          </div>
        </div>
        <button type="button" class="btn-tulis-ulasan" onclick="bukaModalUlasanBaru(${idx})"><i class="bi bi-pencil-square me-1"></i> Tulis Ulasan</button>
      </div>
    </div>`).join("") : `<div class="col-12"><div class="bg-white border rounded-4 p-4 text-center text-muted">Semua buku yang dikembalikan sudah diulas! Kembalikan buku di halaman <strong>Pinjaman</strong> untuk menambah ulasan baru.</div></div>`;

  cRiwayat.innerHTML = ulasanTertulis.length ? ulasanTertulis.map((item, idx) => `
    <div class="review-written-card">
      <div class="review-written-header">
        <div class="d-flex align-items-center gap-3">
          ${item.cover ? `<img src="${item.cover}" class="review-mini-thumb" alt="${item.judul}">` : `<div class="review-mini-thumb"><i class="bi bi-book fs-5"></i></div>`}
          <div><span class="review-category-label">${item.genre || "Koleksi Umum"}</span><h5 class="fw-bold mb-0" style="color:#1E140C;">${item.judul}</h5><small class="text-muted">${item.penulis}</small></div>
        </div>
        <span class="text-muted small fw-semibold">Diulas pada ${item.tglDiulas}</span>
      </div>
      <div class="d-flex flex-wrap gap-2 mt-3">
        <span class="pill-meta-info"><i class="bi bi-calendar3"></i> Dipinjam: ${item.periodePinjam}</span>
        <span class="pill-meta-success"><i class="bi bi-check-circle"></i> ${item.statusKembali}</span>
      </div>
      <div class="review-quote-box">“${item.isiUlasan}”</div>
      <div class="d-flex justify-content-end gap-3 mt-3 pt-2 border-top">
        <button type="button" class="btn-aksi-ulasan btn-edit-ulasan" onclick="bukaModalEditUlasan(${idx})"><i class="bi bi-pencil me-1"></i> Edit Ulasan</button>
        <button type="button" class="btn-aksi-ulasan btn-hapus-ulasan" onclick="hapusUlasanBuku(${idx})"><i class="bi bi-trash me-1"></i> Hapus</button>
      </div>
    </div>`).join("") : `<div class="bg-white border rounded-4 p-4 text-center text-muted">Belum ada ulasan yang ditulis.</div>`;
}

function isiFormModalUlasan(mode, idx, data, isi = "") {
  document.getElementById("modalModeUlasan").value = mode;
  document.getElementById("modalIndexTarget").value = idx;
  setText("modalUlasanGenre", data.genre || "Koleksi Umum");
  setText("modalUlasanJudul", data.judul);
  setText("modalUlasanPenulis", data.penulis);
  document.getElementById("textareaIsiUlasan").value = isi;
  document.getElementById("modalTulisUlasan").style.display = "flex";
}

function bukaModalUlasanBaru(index) {
  const b = daftarBukuMenungguGlobal[index];
  if (!b) return;
  tempBukuDiulas = { judul: b.judul, penulis: b.penulis, genre: b.genre || "Koleksi Umum", cover: b.cover || "", periodePinjam: `${b.tglPinjam} – ${b.tglKembali}` };
  isiFormModalUlasan("baru", "-1", tempBukuDiulas);
}

function bukaModalEditUlasan(index) {
  const target = getDataUlasanTertulis()[index];
  if (target) isiFormModalUlasan("edit", index, target, target.isiUlasan);
}

const tutupModalUlasan = () => (document.getElementById("modalTulisUlasan").style.display = "none");

function simpanUlasanBuku() {
  const isi = document.getElementById("textareaIsiUlasan").value.trim();
  if (!isi) return alert("Tuliskan isi ulasan terlebih dahulu!");

  const mode = document.getElementById("modalModeUlasan").value;
  const idx = parseInt(document.getElementById("modalIndexTarget").value, 10);
  const ulasan = getDataUlasanTertulis();

  if (mode === "edit" && ulasan[idx]) {
    Object.assign(ulasan[idx], { isiUlasan: isi, tglDiulas: formatTgl(new Date()) });
  } else {
    ulasan.unshift({ ...tempBukuDiulas, statusKembali: "Dikembalikan Tepat Waktu", tglDiulas: formatTgl(new Date()), isiUlasan: isi });
  }

  setStore("daftarUlasanUser", ulasan);
  tutupModalUlasan();
  renderHalamanUlasan();
}

function hapusUlasanBuku(index) {
  if (!confirm("Yakin ingin menghapus ulasan ini?")) return;
  const ulasan = getDataUlasanTertulis();
  ulasan.splice(index, 1);
  setStore("daftarUlasanUser", ulasan);
  renderHalamanUlasan();
}